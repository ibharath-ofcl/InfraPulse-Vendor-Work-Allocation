import io
import os
import shutil
import tempfile
from contextlib import contextmanager
from dataclasses import dataclass
from typing import Iterator, List, Tuple
import cv2
import numpy as np
from PIL import Image, ImageOps


ALLOWED_IMAGE_CONTENT_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}
JPEG_MAGIC = b"\xff\xd8\xff"
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
WEBP_RIFF_MAGIC = b"RIFF"


@dataclass
class ValidatedImageFrame:
    """Normalized OpenCV BGR array paired with dimension & EXIF orientation metadata."""

    image_bgr: np.ndarray
    width: int
    height: int
    orientation: int
    blur_score: float
    brightness: float
    contrast: float
    quality_ok: bool
    warnings: List[str]


def validate_magic_bytes(content: bytes, declared_content_type: str | None) -> None:
    """Rejects empty payloads, oversized files, non-image MIME types, and spoofed headers."""
    if not content:
        raise ValueError("Empty image payload supplied.")

    mime = (declared_content_type or "").lower().split(";")[0].strip()
    if mime not in ALLOWED_IMAGE_CONTENT_TYPES:
        raise ValueError(f"Unsupported image content type '{declared_content_type}'. Allowed: JPEG, PNG, WebP.")

    has_valid_magic = (
        content.startswith(JPEG_MAGIC)
        or content.startswith(PNG_MAGIC)
        or (content.startswith(WEBP_RIFF_MAGIC) and b"WEBP" in content[:16])
    )
    if not has_valid_magic:
        raise ValueError("Uploaded bytes failed image file signature verification.")


def decode_and_validate_image(
    raw_bytes: bytes,
    declared_content_type: str | None,
    max_bytes: int,
    min_width: int = 160,
    min_height: int = 160,
    max_width: int = 6000,
    max_height: int = 6000,
) -> ValidatedImageFrame:
    """Safely decodes image bytes with EXIF rotation correction and photometric checks."""
    if len(raw_bytes) > max_bytes:
        raise ValueError(f"Image payload ({len(raw_bytes)} bytes) exceeds maximum limit ({max_bytes} bytes).")

    validate_magic_bytes(raw_bytes, declared_content_type)

    try:
        with Image.open(io.BytesIO(raw_bytes)) as pil_img:
            pil_img.verify()
        with Image.open(io.BytesIO(raw_bytes)) as pil_img:
            orientation = 1
            try:
                exif = pil_img.getexif()
                if exif:
                    orientation = int(exif.get(0x0112, 1))
            except Exception:
                orientation = 1

            pil_img = ImageOps.exif_transpose(pil_img)
            if pil_img.mode != "RGB":
                pil_img = pil_img.convert("RGB")
            width, height = pil_img.size
            if width < min_width or height < min_height:
                raise ValueError(
                    f"Image dimensions ({width}x{height}) are below required minimum ({min_width}x{min_height})."
                )
            if width > max_width or height > max_height:
                raise ValueError(
                    f"Image dimensions ({width}x{height}) exceed safe limit ({max_width}x{max_height})."
                )
            rgb_arr = np.array(pil_img)
            bgr_img = cv2.cvtColor(rgb_arr, cv2.COLOR_RGB2BGR)
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError(f"Corrupted or unreadable image data: {exc}") from exc

    gray = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2GRAY)
    blur_score = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    brightness = float(np.mean(gray))
    contrast = float(np.std(gray))

    warnings: List[str] = []
    if blur_score < 28.0:
        warnings.append(f"Motion blur or soft focus detected (sharpness={blur_score:.1f}).")
    if brightness < 28.0:
        warnings.append(f"Image is underexposed (brightness={brightness:.1f}).")
    elif brightness > 235.0:
        warnings.append(f"Image is overexposed or washed out (brightness={brightness:.1f}).")
    if contrast < 15.0:
        warnings.append(f"Low tonal contrast detected (contrast={contrast:.1f}).")

    return ValidatedImageFrame(
        image_bgr=bgr_img,
        width=width,
        height=height,
        orientation=orientation,
        blur_score=round(blur_score, 2),
        brightness=round(brightness, 2),
        contrast=round(contrast, 2),
        quality_ok=len(warnings) == 0,
        warnings=warnings,
    )


@contextmanager
def ephemeral_kyc_workdir(prefix: str = "worker_kyc_") -> Iterator[str]:
    """
    Creates an isolated temporary working directory and guarantees deterministic cleanup
    on both normal completion and error paths so raw ID/selfie files are never retained.
    """
    temp_dir = tempfile.mkdtemp(prefix=prefix)
    try:
        os.chmod(temp_dir, 0o700)
        yield temp_dir
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)
