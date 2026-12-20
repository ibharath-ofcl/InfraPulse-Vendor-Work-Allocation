import logging
import os
import re
from typing import Any, List, Optional, Tuple
import cv2
import numpy as np

from app.worker_kyc.config import WorkerKycSettings
from app.worker_kyc.schemas.requests import DocumentCategory
from app.worker_kyc.schemas.responses import OcrStageResult, StageStatus
from app.worker_kyc.utils.privacy import mask_document_reference, mask_name_summary
from app.worker_kyc.utils.thresholds import DEFAULT_THRESHOLDS

logger = logging.getLogger("infrapulse.worker_kyc.ocr")

_PAN_PATTERN = re.compile(r"\b([A-Z]{5}[0-9]{4}[A-Z])\b")
_AADHAAR_PATTERN = re.compile(r"\b(\d{4}[\s-]?\d{4}[\s-]?\d{4})\b")
_VOTER_ID_PATTERN = re.compile(r"\b([A-Z]{3}[0-9]{7})\b")
_PASSPORT_PATTERN = re.compile(r"\b([A-Z][0-9]{7})\b")
_DL_PATTERN = re.compile(r"\b([A-Z]{2}[- ]?[0-9]{2}[- ]?(?:19|20)[0-9]{2}[- ]?[0-9]{6,7})\b")


class OcrExtractionService:
    """
    Privacy-conscious ID text extractor using EasyOCR when installed and initialized.
    Always masks raw document numbers prior to returning results and labels all output
    as OCR extraction only (never claiming UIDAI or tax-database verification).
    """

    def __init__(self, settings: WorkerKycSettings):
        self.settings = settings
        self._reader: Any = None
        self.backend_name: str = "UNINITIALIZED"

    def initialize(self) -> None:
        """Loads EasyOCR once on startup when installed cleanly and models are permitted."""
        try:
            import easyocr  # type: ignore

            model_storage = os.path.join(self.settings.model_dir, "easyocr")
            has_cached_weights = os.path.isdir(model_storage) and len(os.listdir(model_storage)) > 0
            if not has_cached_weights and not self.settings.allow_runtime_model_downloads:
                self._reader = None
                self.backend_name = "EASYOCR_WEIGHTS_NOT_PRELOADED"
                logger.info("EasyOCR installed but local weights not found in %s; downloads disabled.", model_storage)
                return

            os.makedirs(model_storage, exist_ok=True)
            self._reader = easyocr.Reader(
                ["en"],
                gpu=not self.settings.cpu_only,
                model_storage_directory=model_storage,
                download_enabled=self.settings.allow_runtime_model_downloads,
                verbose=False,
            )
            self.backend_name = "EASYOCR_CPU" if self.settings.cpu_only else "EASYOCR_AUTO"
            logger.info("Initialized EasyOCR backend (%s).", self.backend_name)
        except ImportError:
            self._reader = None
            self.backend_name = "EASYOCR_NOT_INSTALLED"
            logger.info("EasyOCR package not installed; OCR stage will route to manual review.")
        except Exception as exc:
            self._reader = None
            self.backend_name = "EASYOCR_LOAD_ERROR"
            logger.warning("EasyOCR initialization skipped cleanly: %s", exc)

    def inject_reader_for_testing(self, reader: Any, backend_name: str = "EASYOCR_INJECTED") -> None:
        self._reader = reader
        self.backend_name = backend_name

    @property
    def is_ready(self) -> bool:
        return self._reader is not None

    @staticmethod
    def preprocess_for_ocr(image_bgr: np.ndarray) -> np.ndarray:
        gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
        return cv2.adaptiveThreshold(
            gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 31, 2
        )

    @staticmethod
    def _extract_reference_and_validate(
        lines: List[str], document_type: DocumentCategory
    ) -> Tuple[Optional[str], Optional[str], Optional[bool]]:
        joined_upper = " ".join(lines).upper()
        raw_ref: Optional[str] = None
        format_valid: Optional[bool] = None

        if document_type == DocumentCategory.PAN:
            m = _PAN_PATTERN.search(joined_upper)
            if m:
                raw_ref = m.group(1)
                format_valid = True
        elif document_type == DocumentCategory.AADHAAR_OFFLINE:
            m = _AADHAAR_PATTERN.search(joined_upper)
            if m:
                raw_ref = m.group(1)
                format_valid = True
        elif document_type == DocumentCategory.VOTER_ID:
            m = _VOTER_ID_PATTERN.search(joined_upper)
            if m:
                raw_ref = m.group(1)
                format_valid = True
        elif document_type == DocumentCategory.PASSPORT:
            m = _PASSPORT_PATTERN.search(joined_upper)
            if m:
                raw_ref = m.group(1)
                format_valid = True
        elif document_type == DocumentCategory.DRIVING_LICENSE:
            m = _DL_PATTERN.search(joined_upper)
            if m:
                raw_ref = m.group(1)
                format_valid = True
        else:
            for pattern in (_PAN_PATTERN, _AADHAAR_PATTERN, _VOTER_ID_PATTERN, _PASSPORT_PATTERN, _DL_PATTERN):
                m = pattern.search(joined_upper)
                if m:
                    raw_ref = m.group(1)
                    format_valid = True
                    break

        extracted_name: Optional[str] = None
        for idx, line in enumerate(lines):
            lower = line.strip().lower()
            if "name" in lower and "father" not in lower and idx + 1 < len(lines):
                candidate = lines[idx + 1].strip()
                if len(candidate) >= 3 and not re.search(r"\d{4}", candidate):
                    extracted_name = candidate
                    break

        masked_ref = mask_document_reference(raw_ref, document_type.value) if raw_ref else None
        masked_name = mask_name_summary(extracted_name)
        return masked_ref, masked_name, format_valid

    def extract_id_fields(
        self, image_bgr: np.ndarray, document_type: DocumentCategory
    ) -> OcrStageResult:
        """Runs EasyOCR and immediately masks document identifiers and names."""
        if self._reader is None:
            return OcrStageResult(
                status=StageStatus.NOT_SUPPORTED,
                backend_used=self.backend_name,
                document_type=document_type.value,
                notes=[
                    f"OCR model unavailable ({self.backend_name}); visual ID document requires authorized manual inspection."
                ],
            )

        try:
            thresholded = self.preprocess_for_ocr(image_bgr)
            raw_detections = self._reader.readtext(thresholded, detail=1)
            if not raw_detections:
                # Retry cleanly on un-thresholded color image for glossy/hologram ID cards
                raw_detections = self._reader.readtext(image_bgr, detail=1)

            lines: List[str] = []
            confidences: List[float] = []
            for item in raw_detections:
                if isinstance(item, str):
                    lines.append(item)
                    confidences.append(0.75)
                elif isinstance(item, (list, tuple)):
                    if len(item) >= 2:
                        lines.append(str(item[1]))
                    if len(item) >= 3 and isinstance(item[2], (int, float)):
                        confidences.append(float(item[2]))

            if not lines:
                return OcrStageResult(
                    status=StageStatus.INCONCLUSIVE,
                    backend_used=self.backend_name,
                    document_type=document_type.value,
                    confidence=0.0,
                    notes=["No legible printed text tokens extracted from submitted ID card image."],
                )

            mean_conf = round(sum(confidences) / max(1, len(confidences)), 4) if confidences else 0.5
            masked_ref, masked_name, format_valid = self._extract_reference_and_validate(lines, document_type)

            if format_valid and mean_conf >= DEFAULT_THRESHOLDS.ocr_min_confidence:
                return OcrStageResult(
                    status=StageStatus.PASSED,
                    backend_used=self.backend_name,
                    document_type=document_type.value,
                    masked_document_reference=masked_ref,
                    extracted_name_masked=masked_name,
                    format_valid=True,
                    confidence=mean_conf,
                    notes=[f"Matched expected format for {document_type.value} and applied privacy masking."],
                )

            if masked_ref is None:
                return OcrStageResult(
                    status=StageStatus.REQUIRES_MANUAL_REVIEW,
                    backend_used=self.backend_name,
                    document_type=document_type.value,
                    extracted_name_masked=masked_name,
                    format_valid=False,
                    confidence=mean_conf,
                    notes=[
                        f"Document text detected, but a valid {document_type.value} identifier format could not be verified automatically."
                    ],
                )

            return OcrStageResult(
                status=StageStatus.INCONCLUSIVE,
                backend_used=self.backend_name,
                document_type=document_type.value,
                masked_document_reference=masked_ref,
                extracted_name_masked=masked_name,
                format_valid=format_valid,
                confidence=mean_conf,
                notes=["Low OCR confidence; route document verification to supervisor manual review."],
            )
        except Exception as exc:
            logger.warning("OCR extraction encountered failure cleanly handled: %s", exc)
            return OcrStageResult(
                status=StageStatus.REQUIRES_MANUAL_REVIEW,
                backend_used=self.backend_name,
                document_type=document_type.value,
                notes=["OCR processing failed gracefully; flagged for manual review."],
            )
