from dataclasses import dataclass, field
import io
import re
from typing import List
import zlib


@dataclass
class PdfExtractionOutcome:
    """Result of extracting an embedded text layer from a PDF byte stream."""

    has_extractable_text: bool
    extracted_text: str
    extraction_method: str
    page_count_estimate: int
    is_encrypted: bool = False
    is_scanned_or_binary: bool = False
    warnings: List[str] = field(default_factory=list)


_ENCRYPT_DICT_RE = re.compile(rb"/Encrypt(?:\s+\d+\s+\d+\s+R|\s*<<)")
_PAGE_MARKER_RE = re.compile(rb"/Type\s*/Page(?![a-zA-Z])")
_IMAGE_STREAM_RE = re.compile(rb"/Subtype\s*/Image\b|/FontFile[23]?\b")
_STREAM_BLOCK_RE = re.compile(rb"(<<.{0,2048}?>>)?\s*stream\r?\n(.*?)\r?\n?endstream", re.DOTALL)
_BT_ET_RE = re.compile(rb"\bBT\b(.*?)\bET\b", re.DOTALL)
_HEX_BYTES_RE = re.compile(r"[^0-9A-Fa-f]")


def _decode_pdf_bytes(raw: bytes) -> str:
    if raw.startswith(b"\xfe\xff"):
        return raw[2:].decode("utf-16-be", errors="ignore")
    if raw.startswith(b"\xff\xfe"):
        return raw[2:].decode("utf-16-le", errors="ignore")
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return raw.decode("cp1252", errors="ignore")


def _unescape_pdf_literal(segment: bytes) -> str:
    out = bytearray()
    i = 0
    n = len(segment)
    escapes = {
        ord("n"): ord("\n"),
        ord("r"): ord("\r"),
        ord("t"): ord("\t"),
        ord("b"): ord("\b"),
        ord("f"): ord("\f"),
        ord("("): ord("("),
        ord(")"): ord(")"),
        ord("\\"): ord("\\"),
    }
    while i < n:
        ch = segment[i]
        if ch == ord("\\") and i + 1 < n:
            nxt = segment[i + 1]
            if nxt in escapes:
                out.append(escapes[nxt])
                i += 2
                continue
            if nxt in (ord("\r"), ord("\n")):
                i += 2
                if nxt == ord("\r") and i < n and segment[i] == ord("\n"):
                    i += 1
                continue
            if ord("0") <= nxt <= ord("7"):
                oct_digits = bytes([nxt])
                j = i + 2
                while j < min(n, i + 4) and ord("0") <= segment[j] <= ord("7"):
                    oct_digits += bytes([segment[j]])
                    j += 1
                out.append(int(oct_digits, 8) & 0xFF)
                i = j
                continue
            out.append(nxt)
            i += 2
        else:
            out.append(ch)
            i += 1
    return _decode_pdf_bytes(bytes(out))


def _decode_hex_token(hex_raw: bytes) -> str:
    cleaned = _HEX_BYTES_RE.sub("", hex_raw.decode("ascii", errors="ignore"))
    if not cleaned:
        return ""
    if len(cleaned) % 2 == 1:
        cleaned += "0"
    try:
        return _decode_pdf_bytes(bytes.fromhex(cleaned))
    except ValueError:
        return ""


def _parse_bt_block_text(block: bytes) -> str:
    """
    Tokenize a PDF BT...ET content block and collect literal/hex strings shown by
    Tj, TJ, ', and \" operators while honoring positioning operators (Td/TD/T*/Tm).
    """
    tokens: List[str] = []
    i = 0
    n = len(block)

    def _read_literal(pos: int) -> tuple[str, int]:
        depth = 1
        start = pos + 1
        cur = start
        while cur < n and depth > 0:
            b = block[cur]
            if b == ord("\\"):
                cur += 2
                continue
            if b == ord("("):
                depth += 1
            elif b == ord(")"):
                depth -= 1
                if depth == 0:
                    return _unescape_pdf_literal(block[start:cur]), cur + 1
            cur += 1
        return "", cur

    while i < n:
        ch = block[i]
        if ch == ord("("):
            text, next_i = _read_literal(i)
            # Check trailing operator whitespace/skip
            rest = block[next_i : next_i + 12].lstrip()
            if rest.startswith(b"Tj") or rest.startswith(b"'") or rest.startswith(b'"'):
                tokens.append(text)
            i = next_i
            continue

        if ch == ord("<") and i + 1 < n and block[i + 1] != ord("<"):
            end_hex = block.find(b">", i + 1)
            if end_hex != -1:
                text = _decode_hex_token(block[i + 1 : end_hex])
                rest = block[end_hex + 1 : end_hex + 12].lstrip()
                if rest.startswith(b"Tj") or rest.startswith(b"'") or rest.startswith(b'"'):
                    tokens.append(text)
                i = end_hex + 1
                continue

        if ch == ord("["):
            cur = i + 1
            arr_parts: List[str] = []
            while cur < n and block[cur] != ord("]"):
                c = block[cur]
                if c == ord("("):
                    lit, cur = _read_literal(cur)
                    arr_parts.append(lit)
                elif c == ord("<") and cur + 1 < n and block[cur + 1] != ord("<"):
                    end_hex = block.find(b">", cur + 1)
                    if end_hex == -1:
                        break
                    arr_parts.append(_decode_hex_token(block[cur + 1 : end_hex]))
                    cur = end_hex + 1
                elif c in b"-0123456789.":
                    num_start = cur
                    cur += 1
                    while cur < n and block[cur] in b"0123456789.":
                        cur += 1
                    try:
                        kern = float(block[num_start:cur].decode("ascii"))
                        if kern <= -120.0 and arr_parts and not arr_parts[-1].endswith((" ", "\n")):
                            arr_parts.append(" ")
                    except ValueError:
                        pass
                else:
                    cur += 1
            if cur < n and block[cur] == ord("]"):
                cur += 1
            rest = block[cur : cur + 12].lstrip()
            if rest.startswith(b"TJ") and arr_parts:
                tokens.append("".join(arr_parts))
            i = cur
            continue

        # Detect line positioning operators Td / TD / T* / Tm
        if ch in b"T" and i + 1 < n and block[i + 1] in b"dD*m":
            prev_char = block[i - 1] if i > 0 else ord(" ")
            next_char = block[i + 2] if i + 2 < n else ord(" ")
            if prev_char in b" \r\n\t])>0123456789" and next_char in b" \r\n\t[(<":
                if tokens and not tokens[-1].endswith("\n"):
                    tokens.append("\n")
                i += 2
                continue

        i += 1

    return "".join(tokens)


def _has_meaningful_text(text: str) -> bool:
    stripped = text.strip()
    if len(stripped) < 4:
        return False
    alnum_count = sum(1 for ch in stripped if ch.isalnum())
    printable_count = sum(1 for ch in stripped if ch.isprintable() or ch in "\r\n\t")
    if alnum_count < 3:
        return False
    return (printable_count / max(1, len(stripped))) >= 0.80


def extract_text_from_pdf_bytes(raw_bytes: bytes) -> PdfExtractionOutcome:
    """
    Extract readable text from a PDF document without guessing image/scanned content.

    1. Uses pypdf if optionally available in the Python environment.
    2. Otherwise decodes PDF content streams (FlateDecode or uncompressed BT...ET text operators).
    3. Rejects encrypted PDFs or scanned/image-only PDFs with empty text layers cleanly.
    """
    header_window = raw_bytes[:1024]
    if b"%PDF" not in header_window:
        return PdfExtractionOutcome(
            has_extractable_text=False,
            extracted_text="",
            extraction_method="INVALID_PDF_HEADER",
            page_count_estimate=0,
            is_scanned_or_binary=True,
            warnings=["Uploaded file does not begin with a valid %PDF header."],
        )

    page_count_estimate = max(1, len(_PAGE_MARKER_RE.findall(raw_bytes)))
    if _ENCRYPT_DICT_RE.search(raw_bytes):
        return PdfExtractionOutcome(
            has_extractable_text=False,
            extracted_text="",
            extraction_method="ENCRYPTED_PDF",
            page_count_estimate=page_count_estimate,
            is_encrypted=True,
            warnings=[
                "Uploaded PDF is encrypted or password-protected; unlock and re-upload or perform manual review."
            ],
        )

    # Optional fast-path when pypdf is installed
    try:
        import pypdf  # type: ignore

        reader = pypdf.PdfReader(io.BytesIO(raw_bytes))
        if getattr(reader, "is_encrypted", False):
            return PdfExtractionOutcome(
                has_extractable_text=False,
                extracted_text="",
                extraction_method="ENCRYPTED_PDF",
                page_count_estimate=len(reader.pages),
                is_encrypted=True,
                warnings=["Uploaded PDF is encrypted; manual review required."],
            )
        pages_text = [(page.extract_text() or "").strip() for page in reader.pages]
        joined = "\n".join(p for p in pages_text if p)
        if _has_meaningful_text(joined):
            return PdfExtractionOutcome(
                has_extractable_text=True,
                extracted_text=joined,
                extraction_method="PYPDF_TEXT_LAYER",
                page_count_estimate=max(1, len(reader.pages)),
            )
    except ImportError:
        pass
    except Exception:
        pass

    # Pure-Python PDF stream and BT...ET text-operator extraction (supports FlateDecode + plain streams)
    extracted_segments: List[str] = []
    image_stream_count = 0

    for dict_bytes, stream_bytes in _STREAM_BLOCK_RE.findall(raw_bytes):
        dict_header = dict_bytes or b""
        if _IMAGE_STREAM_RE.search(dict_header):
            image_stream_count += 1
            continue

        decoded_stream = stream_bytes
        if b"/FlateDecode" in dict_header or (len(stream_bytes) >= 2 and stream_bytes[0] == 0x78):
            try:
                decoded_stream = zlib.decompress(stream_bytes.strip(b"\r\n"))
            except zlib.error:
                try:
                    decoded_stream = zlib.decompress(stream_bytes)
                except zlib.error:
                    if b"/FlateDecode" in dict_header:
                        continue

        for bt_block in _BT_ET_RE.findall(decoded_stream):
            block_text = _parse_bt_block_text(bt_block).strip()
            if block_text:
                extracted_segments.append(block_text)

    # Handle uncompressed top-level BT...ET outside stream objects (some minimal PDFs)
    if not extracted_segments:
        for bt_block in _BT_ET_RE.findall(raw_bytes):
            block_text = _parse_bt_block_text(bt_block).strip()
            if block_text:
                extracted_segments.append(block_text)

    combined = "\n".join(seg for seg in extracted_segments if seg.strip())
    if _has_meaningful_text(combined):
        return PdfExtractionOutcome(
            has_extractable_text=True,
            extracted_text=combined,
            extraction_method="PDF_TEXT_STREAM_PARSER",
            page_count_estimate=page_count_estimate,
        )

    if image_stream_count > 0:
        warning = (
            f"Scanned or image-only PDF detected ({image_stream_count} embedded image stream(s), "
            "0 extractable text streams); optical OCR or manual review is required."
        )
    else:
        warning = (
            "Binary or compressed PDF contains no extractable text streams; "
            "automated offline parser avoids guessing unverified table cells or clauses."
        )

    return PdfExtractionOutcome(
        has_extractable_text=False,
        extracted_text="",
        extraction_method="SCANNED_OR_UNREADABLE_PDF",
        page_count_estimate=page_count_estimate,
        is_scanned_or_binary=True,
        warnings=[warning],
    )
