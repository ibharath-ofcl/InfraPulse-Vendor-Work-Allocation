import logging
import os
from dataclasses import dataclass
from typing import List, Optional, Tuple
import cv2
import numpy as np

from app.worker_kyc.config import WorkerKycSettings
from app.worker_kyc.schemas.responses import ImageEnhancementStageResult, StageStatus
from app.worker_kyc.utils.thresholds import DEFAULT_THRESHOLDS

logger = logging.getLogger("infrapulse.worker_kyc.enhancement")


@dataclass
class EnhancementOutput:
    image_for_ocr: np.ndarray
    id_region_bgr: np.ndarray
    result: ImageEnhancementStageResult


class ImageEnhancementService:
    """
    Replaces runtime TF Hub ESRGAN fetching from khatter05/videokyc with:
      1. Edge-based ID card bounding-box localization.
      2. Optional local ESRGAN inference (when enabled and local weights exist on disk).
      3. CPU-first OpenCV CLAHE + unsharp sharpening fallback triggered only when
         Laplacian sharpness or contrast is borderline, bypassing crisp images cleanly.
    """

    def __init__(self, settings: WorkerKycSettings):
        self.settings = settings
        self._esrgan_model = None
        self._esrgan_available = False

    def load_optional_esrgan(self) -> None:
        """Loads pre-cached local ESRGAN weights without downloading from remote hubs."""
        if not self.settings.enable_esrgan:
            self._esrgan_model = None
            self._esrgan_available = False
            return

        candidate_dir = os.path.join(self.settings.model_dir, "esrgan")
        if os.path.isdir(candidate_dir) and any(
            fname.endswith((".pb", ".onnx", ".savedmodel")) or fname == "saved_model.pb"
            for fname in os.listdir(candidate_dir)
        ):
            try:
                import tensorflow as tf  # optional runtime package

                self._esrgan_model = tf.saved_model.load(candidate_dir)
                self._esrgan_available = True
                logger.info("Loaded local ESRGAN weights from %s", candidate_dir)
                return
            except Exception as exc:
                logger.warning("Local ESRGAN unavailable (%s); using CPU enhancement fallback.", exc)

        self._esrgan_model = None
        self._esrgan_available = False

    def detect_id_card_region(self, image_bgr: np.ndarray) -> Tuple[np.ndarray, bool]:
        """Detects the dominant rectangular ID card contour when clearly distinguishable."""
        try:
            height, width = image_bgr.shape[:2]
            image_area = float(width * height)
            gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
            blurred = cv2.GaussianBlur(gray, (5, 5), 0)
            edges = cv2.Canny(blurred, 50, 150)
            contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            if not contours:
                return image_bgr, False

            contours = sorted(contours, key=cv2.contourArea, reverse=True)
            for contour in contours[:5]:
                area = cv2.contourArea(contour)
                if area < image_area * 0.18:
                    continue
                peri = cv2.arcLength(contour, True)
                approx = cv2.approxPolyDP(contour, 0.03 * peri, True)
                if len(approx) >= 4:
                    x, y, w, h = cv2.boundingRect(approx)
                    if w >= 120 and h >= 80:
                        pad = 8
                        x1 = max(0, x - pad)
                        y1 = max(0, y - pad)
                        x2 = min(width, x + w + pad)
                        y2 = min(height, y + h + pad)
                        return image_bgr[y1:y2, x1:x2].copy(), True
        except Exception:
            pass
        return image_bgr, False

    @staticmethod
    def _measure_sharpness(image_bgr: np.ndarray) -> float:
        gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
        return float(cv2.Laplacian(gray, cv2.CV_64F).var())

    @staticmethod
    def _cpu_enhance_for_ocr(image_bgr: np.ndarray) -> np.ndarray:
        """Applies illumination-balanced CLAHE on L-channel plus light unsharp masking."""
        upscaled = image_bgr
        h, w = image_bgr.shape[:2]
        if w < 900:
            upscaled = cv2.resize(image_bgr, None, fx=1.5, fy=1.5, interpolation=cv2.INTER_CUBIC)

        lab = cv2.cvtColor(upscaled, cv2.COLOR_BGR2LAB)
        l_ch, a_ch, b_ch = cv2.split(lab)
        clahe = cv2.createCLAHE(clipLimit=2.2, tileGridSize=(8, 8))
        cl = clahe.apply(l_ch)
        merged = cv2.merge((cl, a_ch, b_ch))
        contrast_bgr = cv2.cvtColor(merged, cv2.COLOR_LAB2BGR)

        gaussian = cv2.GaussianBlur(contrast_bgr, (0, 0), 1.5)
        sharpened = cv2.addWeighted(contrast_bgr, 1.35, gaussian, -0.35, 0)
        return sharpened

    def process_id_image(self, image_bgr: np.ndarray) -> EnhancementOutput:
        """Evaluates sharpness and runs ESRGAN or CPU enhancement only when beneficial."""
        notes: List[str] = []
        id_region, id_detected = self.detect_id_card_region(image_bgr)
        sharpness_before = round(self._measure_sharpness(id_region), 2)

        if id_detected:
            notes.append("Localized primary ID card boundary region.")
        else:
            notes.append("Using normalized full ID frame (no distinct card outline crop needed).")

        if sharpness_before >= DEFAULT_THRESHOLDS.id_sharpness_bypass_enhancement and not self.settings.enable_esrgan:
            notes.append("Image sharpness is already high; bypassed enhancement to preserve original strokes.")
            return EnhancementOutput(
                image_for_ocr=id_region,
                id_region_bgr=id_region,
                result=ImageEnhancementStageResult(
                    status=StageStatus.PASSED,
                    backend_used="BYPASSED_HIGH_SHARPNESS",
                    esrgan_requested=self.settings.enable_esrgan,
                    esrgan_applied=False,
                    id_region_detected=id_detected,
                    sharpness_before=sharpness_before,
                    sharpness_after=sharpness_before,
                    notes=notes,
                ),
            )

        if self.settings.enable_esrgan and self._esrgan_available and self._esrgan_model is not None:
            try:
                rgb = cv2.cvtColor(id_region, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
                inp = np.expand_dims(rgb, axis=0)
                enhanced = self._esrgan_model(inp)[0]
                enhanced_arr = (np.array(enhanced) * 255.0).clip(0, 255).astype(np.uint8)
                enhanced_bgr = cv2.cvtColor(enhanced_arr, cv2.COLOR_RGB2BGR)
                sharpness_after = round(self._measure_sharpness(enhanced_bgr), 2)
                notes.append("Applied locally cached ESRGAN super-resolution.")
                return EnhancementOutput(
                    image_for_ocr=enhanced_bgr,
                    id_region_bgr=id_region,
                    result=ImageEnhancementStageResult(
                        status=StageStatus.PASSED,
                        backend_used="ESRGAN_LOCAL",
                        esrgan_requested=True,
                        esrgan_applied=True,
                        id_region_detected=id_detected,
                        sharpness_before=sharpness_before,
                        sharpness_after=sharpness_after,
                        notes=notes,
                    ),
                )
            except Exception as exc:
                notes.append(f"Local ESRGAN execution fell back to CPU enhancer: {exc}")

        if self.settings.enable_esrgan and not self._esrgan_available:
            notes.append("ESRGAN enabled but preloaded weights absent; executed CPU fallback enhancer.")

        enhanced_cpu = self._cpu_enhance_for_ocr(id_region)
        sharpness_after = round(self._measure_sharpness(enhanced_cpu), 2)
        notes.append("Applied CPU OpenCV CLAHE contrast normalization and unsharp restoration.")

        return EnhancementOutput(
            image_for_ocr=enhanced_cpu,
            id_region_bgr=id_region,
            result=ImageEnhancementStageResult(
                status=StageStatus.PASSED,
                backend_used="CPU_CLAHE_UNSHARP_FALLBACK",
                esrgan_requested=self.settings.enable_esrgan,
                esrgan_applied=False,
                id_region_detected=id_detected,
                sharpness_before=sharpness_before,
                sharpness_after=sharpness_after,
                notes=notes,
            ),
        )
