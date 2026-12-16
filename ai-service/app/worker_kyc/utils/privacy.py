import re
from typing import Dict, Optional


_AADHAAR_REGEX = re.compile(r"\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b")
_PAN_REGEX = re.compile(r"\b[A-Z]{5}[0-9]{4}[A-Z]\b")
_GENERIC_LONG_ID_REGEX = re.compile(r"\b[A-Z0-9]{7,20}\b")


def mask_aadhaar(value: str) -> str:
    digits = re.sub(r"\D", "", value or "")
    if len(digits) < 4:
        return "XXXX-XXXX-****"
    return f"XXXX-XXXX-{digits[-4:]}"


def mask_pan(value: str) -> str:
    clean = re.sub(r"[^A-Za-z0-9]", "", value or "").upper()
    if len(clean) < 5:
        return "XXXXX*****"
    return f"XX***{clean[-4:]}"


def mask_document_reference(value: Optional[str], document_type: Optional[str] = None) -> Optional[str]:
    """
    Masks sensitive government ID numbers immediately after extraction so raw PII
    never leaves the OCR adapter or reaches API responses or logs.
    """
    if not value:
        return None
    clean = value.strip()
    if not clean:
        return None

    doc = (document_type or "").upper()
    digits_only = re.sub(r"\D", "", clean)

    if doc in {"AADHAAR", "AADHAAR_OFFLINE", "AADHAR"} or (len(digits_only) == 12 and _AADHAAR_REGEX.search(clean)):
        return mask_aadhaar(clean)
    if doc == "PAN" or _PAN_REGEX.match(clean.upper()):
        return mask_pan(clean)

    visible_tail = clean[-4:] if len(clean) >= 4 else clean
    prefix_len = max(2, len(clean) - len(visible_tail))
    return ("*" * min(prefix_len, 10)) + visible_tail


def scrub_sensitive_text(text: str) -> str:
    """Scrubs potential Aadhaar/PAN strings out of free-form text or log messages."""
    if not text:
        return ""
    scrubbed = _AADHAAR_REGEX.sub(lambda m: mask_aadhaar(m.group(0)), text)
    scrubbed = _PAN_REGEX.sub(lambda m: mask_pan(m.group(0)), scrubbed)
    return scrubbed


def mask_name_summary(full_name: Optional[str]) -> Optional[str]:
    """Produces a privacy-minimized name representation (e.g., 'R*** K***')."""
    if not full_name:
        return None
    parts = [p for p in full_name.strip().split() if p]
    if not parts:
        return None
    masked_parts = [f"{p[0]}{'*' * max(2, min(len(p) - 1, 5))}" if len(p) > 1 else p for p in parts]
    return " ".join(masked_parts)


def build_safe_audit_metadata(
    session_id: str,
    worker_code: str,
    document_type: str,
    masked_reference: Optional[str],
    challenge_type: str,
) -> Dict[str, str]:
    """Constructs log-safe verification telemetry excluding raw images, embeddings, and raw IDs."""
    return {
        "session_id": session_id,
        "worker_code": worker_code,
        "document_type": document_type,
        "masked_reference": masked_reference or "NOT_EXTRACTED",
        "challenge_type": challenge_type,
    }
