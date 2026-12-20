import logging
import os
from dataclasses import dataclass
from typing import Any, List, Optional, Tuple
import cv2
import numpy as np

from app.worker_kyc.config import WorkerKycSettings
from app.worker_kyc.schemas.responses import FaceMatchStageResult, FaceMatchTier, StageStatus
from app.worker_kyc.utils.thresholds import DEFAULT_THRESHOLDS

logger = logging.getLogger("infrapulse.worker_kyc.face")


@dataclass
class DetectedFaceRegion:
    bbox: Tuple[int, int, int, int]
    confidence: float
    aligned_crop_bgr: np.ndarray


class FaceVerificationService:
    """
    Documented, fail-closed CPU-first face detection and embedding comparator.

    Design improvements over khatter05/videokyc:
      - Rejects missing faces (0 faces) and ambiguous multi-face frames (>1 face) cleanly
        instead of silently selecting faces[0].
      - Never retains or leaks raw facial biometric embeddings in responses or logs.
      - Uses OpenCV YuNet + SFace ONNX or InceptionResNet/FaceNet embeddings when
        preloaded locally, returning REQUIRES_MANUAL_REVIEW + UNABLE_TO_DETERMINE cleanly
        when biometric models are unavailable.
    """

    def __init__(self, settings: WorkerKycSettings):
        self.settings = settings
        self._detector: Any = None
        self._recognizer: Any = None
        self._detector_kind: str = "UNINITIALIZED"
        self.model_name: str = "UNAVAILABLE"
        self.model_version: str = settings.model_version

    def initialize(self) -> None:
        """Loads OpenCV YuNet/SFace ONNX or optional FaceNet runtime once during startup."""
        yunet_path = os.path.join(self.settings.model_dir, "face_detection_yunet_2023mar.onnx")
        sface_path = os.path.join(self.settings.model_dir, "face_recognition_sface_2021dec.onnx")

        if os.path.isfile(yunet_path) and os.path.isfile(sface_path):
            try:
                self._detector = cv2.FaceDetectorYN.create(
                    yunet_path, "", (320, 320), score_threshold=0.75, nms_threshold=0.3, top_k=10
                )
                self._recognizer = cv2.FaceRecognizerSF.create(sface_path, "")
                self._detector_kind = "OPENCV_YUNET"
                self.model_name = "opencv-yunet-2023mar+sface-2021dec"
                self.model_version = "2023.03"
                logger.info("Loaded OpenCV YuNet + SFace CPU biometric engines from %s", self.settings.model_dir)
                return
            except Exception as exc:
                logger.warning("Failed initializing YuNet/SFace ONNX models: %s", exc)

        facenet_onnx = os.path.join(self.settings.model_dir, "facenet_inceptionresnetv1.onnx")
        if os.path.isfile(yunet_path) and os.path.isfile(facenet_onnx):
            try:
                import onnxruntime as ort  # type: ignore

                self._detector = cv2.FaceDetectorYN.create(
                    yunet_path, "", (320, 320), score_threshold=0.75, nms_threshold=0.3, top_k=10
                )
                self._recognizer = ort.InferenceSession(facenet_onnx, providers=["CPUExecutionProvider"])
                self._detector_kind = "OPENCV_YUNET"
                self.model_name = "opencv-yunet+facenet-onnx-cpu"
                self.model_version = "1.0.0"
                logger.info("Loaded OpenCV YuNet + FaceNet ONNX CPU engine from %s", self.settings.model_dir)
                return
            except Exception as exc:
                logger.warning("Failed initializing FaceNet ONNX runtime: %s", exc)

        self._detector = None
        self._recognizer = None
        self._detector_kind = "MODEL_UNAVAILABLE"
        self.model_name = "MODEL_UNAVAILABLE"
        logger.info("No local face detection/embedding ONNX weights found in %s; face verification will route to manual review.", self.settings.model_dir)

    def inject_engines_for_testing(
        self,
        detector: Any,
        recognizer: Any,
        model_name: str = "facenet-calibrated-test",
        model_version: str = "1.0.0",
    ) -> None:
        self._detector = detector
        self._recognizer = recognizer
        self._detector_kind = "INJECTED"
        self.model_name = model_name
        self.model_version = model_version

    @property
    def is_ready(self) -> bool:
        return self._detector is not None and self._recognizer is not None

    def detect_faces(self, image_bgr: np.ndarray, padding: float = 0.25) -> List[DetectedFaceRegion]:
        if self._detector is None:
            return []

        h, w = image_bgr.shape[:2]
        if self._detector_kind == "OPENCV_YUNET":
            self._detector.setInputSize((w, h))
            _, raw_faces = self._detector.detect(image_bgr)
            if raw_faces is None or len(raw_faces) == 0:
                return []
            regions: List[DetectedFaceRegion] = []
            for row in raw_faces:
                x, y, bw, bh = int(row[0]), int(row[1]), int(row[2]), int(row[3])
                conf = float(row[-1])
                if bw < 24 or bh < 24:
                    continue
                pad_x = int(bw * padding)
                pad_y = int(bh * padding)
                x1, y1 = max(0, x - pad_x), max(0, y - pad_y)
                x2, y2 = min(w, x + bw + pad_x), min(h, y + bh + pad_y)
                crop = image_bgr[y1:y2, x1:x2]
                if crop.size == 0:
                    continue
                regions.append(DetectedFaceRegion((x1, y1, x2 - x1, y2 - y1), conf, cv2.resize(crop, (160, 160))))
            return regions

        # Pluggable callable detector interface for tests or alternate runtimes
        detected = self._detector.detect(image_bgr)
        return detected if detected is not None else []

    def compute_similarity(self, id_face: DetectedFaceRegion, live_face: DetectedFaceRegion) -> float:
        """Computes normalized [0.0, 1.0] cosine similarity without persisting embeddings."""
        if self._detector_kind == "OPENCV_YUNET" and hasattr(self._recognizer, "feature"):
            feat_id = self._recognizer.feature(cv2.resize(id_face.aligned_crop_bgr, (112, 112)))
            feat_live = self._recognizer.feature(cv2.resize(live_face.aligned_crop_bgr, (112, 112)))
            v1 = feat_id.flatten().astype(np.float32)
            v2 = feat_live.flatten().astype(np.float32)
        elif self._detector_kind == "OPENCV_YUNET" and hasattr(self._recognizer, "run"):
            # FaceNet InceptionResNetV1 expects normalized RGB (1, 160, 160, 3) or NCHW depending on export
            def _prep(img_bgr: np.ndarray) -> np.ndarray:
                rgb = cv2.cvtColor(cv2.resize(img_bgr, (160, 160)), cv2.COLOR_BGR2RGB).astype(np.float32)
                mean, std = rgb.mean(), max(rgb.std(), 1e-6)
                norm = (rgb - mean) / std
                return np.transpose(norm, (2, 0, 1))[None, ...].astype(np.float32)

            inp_name = self._recognizer.get_inputs()[0].name
            v1 = np.array(self._recognizer.run(None, {inp_name: _prep(id_face.aligned_crop_bgr)})[0]).flatten().astype(np.float32)
            v2 = np.array(self._recognizer.run(None, {inp_name: _prep(live_face.aligned_crop_bgr)})[0]).flatten().astype(np.float32)
        else:
            v1 = np.asarray(self._recognizer.embed(id_face.aligned_crop_bgr), dtype=np.float32).flatten()
            v2 = np.asarray(self._recognizer.embed(live_face.aligned_crop_bgr), dtype=np.float32).flatten()

        norm1 = float(np.linalg.norm(v1))
        norm2 = float(np.linalg.norm(v2))
        if norm1 == 0.0 or norm2 == 0.0:
            return 0.0
        cos_sim = float(np.dot(v1, v2) / (norm1 * norm2))
        normalized = max(0.0, min(1.0, (cos_sim + 1.0) / 2.0))
        return round(normalized, 4)

    def verify_face_match(
        self, id_bgr: np.ndarray, live_bgr: np.ndarray
    ) -> FaceMatchStageResult:
        strong_thresh = self.settings.face_match_threshold
        weak_thresh = self.settings.face_weak_match_threshold

        if not self.is_ready:
            return FaceMatchStageResult(
                status=StageStatus.REQUIRES_MANUAL_REVIEW,
                match_tier=FaceMatchTier.UNABLE_TO_DETERMINE,
                similarity_score=None,
                threshold_used=strong_thresh,
                weak_threshold_used=weak_thresh,
                id_faces_detected=0,
                live_faces_detected=0,
                model_name=self.model_name,
                model_version=self.model_version,
                model_available=False,
                notes=["Biometric face-embedding model unavailable on this node; manual verification required."],
            )

        id_faces = self.detect_faces(id_bgr, padding=0.25)
        live_faces = self.detect_faces(live_bgr, padding=0.20)

        notes: List[str] = []
        if len(id_faces) == 0:
            notes.append("No usable face detected on the submitted identity document photograph.")
            return FaceMatchStageResult(
                status=StageStatus.FAILED,
                match_tier=FaceMatchTier.UNABLE_TO_DETERMINE,
                similarity_score=None,
                threshold_used=strong_thresh,
                weak_threshold_used=weak_thresh,
                id_faces_detected=0,
                live_faces_detected=len(live_faces),
                model_name=self.model_name,
                model_version=self.model_version,
                model_available=True,
                notes=notes,
            )

        if len(id_faces) > 1:
            notes.append(f"Multiple faces ({len(id_faces)}) detected on identity document frame; rejected as ambiguous.")
            return FaceMatchStageResult(
                status=StageStatus.REQUIRES_MANUAL_REVIEW,
                match_tier=FaceMatchTier.UNABLE_TO_DETERMINE,
                similarity_score=None,
                threshold_used=strong_thresh,
                weak_threshold_used=weak_thresh,
                id_faces_detected=len(id_faces),
                live_faces_detected=len(live_faces),
                model_name=self.model_name,
                model_version=self.model_version,
                model_available=True,
                notes=notes,
            )

        if len(live_faces) == 0:
            notes.append("No usable face detected in the live selfie capture.")
            return FaceMatchStageResult(
                status=StageStatus.FAILED,
                match_tier=FaceMatchTier.UNABLE_TO_DETERMINE,
                similarity_score=None,
                threshold_used=strong_thresh,
                weak_threshold_used=weak_thresh,
                id_faces_detected=1,
                live_faces_detected=0,
                model_name=self.model_name,
                model_version=self.model_version,
                model_available=True,
                notes=notes,
            )

        if len(live_faces) > 1:
            notes.append(f"Multiple people ({len(live_faces)} faces) visible in live capture; only single worker allowed.")
            return FaceMatchStageResult(
                status=StageStatus.FAILED,
                match_tier=FaceMatchTier.UNABLE_TO_DETERMINE,
                similarity_score=None,
                threshold_used=strong_thresh,
                weak_threshold_used=weak_thresh,
                id_faces_detected=1,
                live_faces_detected=len(live_faces),
                model_name=self.model_name,
                model_version=self.model_version,
                model_available=True,
                notes=notes,
            )

        similarity = self.compute_similarity(id_faces[0], live_faces[0])
        if similarity >= strong_thresh:
            tier = FaceMatchTier.STRONG_MATCH
            status = StageStatus.PASSED
            notes.append(f"Strong match achieved (score={similarity:.4f} >= threshold={strong_thresh:.2f}).")
        elif similarity >= weak_thresh:
            tier = FaceMatchTier.WEAK_MATCH
            status = StageStatus.REQUIRES_MANUAL_REVIEW
            notes.append(
                f"Borderline similarity ({similarity:.4f} between {weak_thresh:.2f} and {strong_thresh:.2f}); routed to supervisor manual review."
            )
        else:
            tier = FaceMatchTier.NO_MATCH
            status = StageStatus.FAILED
            notes.append(f"Face mismatch (score={similarity:.4f} < {weak_thresh:.2f}).")

        return FaceMatchStageResult(
            status=status,
            match_tier=tier,
            similarity_score=similarity,
            threshold_used=strong_thresh,
            weak_threshold_used=weak_thresh,
            id_faces_detected=1,
            live_faces_detected=1,
            model_name=self.model_name,
            model_version=self.model_version,
            model_available=True,
            notes=notes,
        )
