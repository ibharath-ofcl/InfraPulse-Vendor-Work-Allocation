import logging
from dataclasses import dataclass
from typing import Any, List, Optional, Tuple
import cv2
import numpy as np

from app.worker_kyc.config import WorkerKycSettings
from app.worker_kyc.schemas.requests import LivenessChallengeType
from app.worker_kyc.schemas.responses import LivenessStageResult, StageStatus
from app.worker_kyc.utils.thresholds import DEFAULT_THRESHOLDS

logger = logging.getLogger("infrapulse.worker_kyc.liveness")

RIGHT_EYE = [33, 160, 158, 133, 153, 144]
LEFT_EYE = [362, 385, 387, 263, 373, 380]


@dataclass
class FramePoseObservation:
    ear_avg: float
    yaw_deg: float
    pitch_deg: float
    roll_deg: float


class LivenessDetectionService:
    """
    Adapts the EAR blink + solvePnP head-pose math from khatter05/videokyc into a
    stateless multi-frame challenge-response service (no host cv2.VideoCapture).

    Crucial safeguards:
      - Rejects single static selfies (< min_selfie_frames).
      - Rejects replayed / frozen identical frames.
      - Uses MediaPipe FaceMesh when present; otherwise returns honest INCONCLUSIVE
        when an eye-blink/landmark challenge cannot be cryptographically or optically observed.
    """

    def __init__(self, settings: WorkerKycSettings):
        self.settings = settings
        self._face_mesh: Any = None
        self.backend_name: str = "UNINITIALIZED"

    def initialize(self) -> None:
        try:
            import mediapipe as mp  # type: ignore

            if hasattr(mp, "solutions") and hasattr(mp.solutions, "face_mesh"):
                self._face_mesh = mp.solutions.face_mesh.FaceMesh(
                    static_image_mode=False,
                    max_num_faces=1,
                    refine_landmarks=True,
                    min_detection_confidence=0.5,
                    min_tracking_confidence=0.5,
                )
                self.backend_name = "MEDIAPIPE_FACEMESH"
                logger.info("Initialized MediaPipe FaceMesh for challenge-response liveness.")
                return
            self.backend_name = "CPU_FRAME_SEQUENCE_FALLBACK"
            logger.info("MediaPipe solutions.face_mesh not exposed; using CPU optical-flow/frame-diversity fallback.")
        except ImportError:
            self._face_mesh = None
            self.backend_name = "CPU_FRAME_SEQUENCE_FALLBACK"
            logger.info("MediaPipe not installed; using CPU frame-sequence diversity fallback.")
        except Exception as exc:
            self._face_mesh = None
            self.backend_name = "CPU_FRAME_SEQUENCE_FALLBACK"
            logger.warning("MediaPipe initialization warning (%s); using CPU fallback.", exc)

    def inject_pose_observer_for_testing(self, observer: Any, backend_name: str = "MEDIAPIPE_TEST_OBSERVER") -> None:
        self._face_mesh = observer
        self.backend_name = backend_name

    @property
    def is_ready(self) -> bool:
        return True

    @property
    def has_landmark_model(self) -> bool:
        return self._face_mesh is not None

    @staticmethod
    def _calculate_ear(landmarks: Any, eye_indices: List[int]) -> float:
        p1, p2, p3, p4, p5, p6 = [landmarks[i] for i in eye_indices]
        v1 = float(np.linalg.norm([p2.x - p6.x, p2.y - p6.y]))
        v2 = float(np.linalg.norm([p3.x - p5.x, p3.y - p5.y]))
        horiz = max(float(np.linalg.norm([p1.x - p4.x, p1.y - p4.y])), 1e-6)
        return (v1 + v2) / (2.0 * horiz)

    @staticmethod
    def _estimate_head_pose(landmarks: Any, shape: Tuple[int, int, int]) -> Optional[Tuple[float, float, float]]:
        h, w = shape[:2]
        model_points = np.array(
            [
                (0.0, 0.0, 0.0),
                (-30.0, -30.0, -30.0),
                (30.0, -30.0, -30.0),
                (-40.0, 30.0, -30.0),
                (40.0, 30.0, -30.0),
                (0.0, -50.0, -20.0),
            ],
            dtype=np.float32,
        )
        image_points = np.array(
            [
                (landmarks[1].x * w, landmarks[1].y * h),
                (landmarks[33].x * w, landmarks[33].y * h),
                (landmarks[263].x * w, landmarks[263].y * h),
                (landmarks[61].x * w, landmarks[61].y * h),
                (landmarks[291].x * w, landmarks[291].y * h),
                (landmarks[199].x * w, landmarks[199].y * h),
            ],
            dtype=np.float32,
        )
        cam_matrix = np.array([[w, 0, w / 2.0], [0, w, h / 2.0], [0, 0, 1.0]], dtype=np.float32)
        ok, rot_vec, _ = cv2.solvePnP(model_points, image_points, cam_matrix, np.zeros((4, 1), dtype=np.float32))
        if not ok:
            return None
        rmat, _ = cv2.Rodrigues(rot_vec)
        angles, _, _, _, _, _ = cv2.RQDecomp3x3(rmat)
        return float(angles[1]), float(angles[0]), float(angles[2])

    @staticmethod
    def _measure_interframe_diversity(frames_bgr: List[np.ndarray]) -> Tuple[float, bool]:
        """Measures mean absolute intensity change across adjacent frames to catch static replays."""
        if len(frames_bgr) < 2:
            return 0.0, True
        diffs: List[float] = []
        base_h, base_w = 160, 160
        prev_gray = cv2.cvtColor(cv2.resize(frames_bgr[0], (base_w, base_h)), cv2.COLOR_BGR2GRAY)
        for frame in frames_bgr[1:]:
            curr_gray = cv2.cvtColor(cv2.resize(frame, (base_w, base_h)), cv2.COLOR_BGR2GRAY)
            diff_val = float(np.mean(cv2.absdiff(curr_gray, prev_gray)))
            diffs.append(diff_val)
            prev_gray = curr_gray
        mean_diff = sum(diffs) / max(1, len(diffs))
        duplicate_detected = all(d < DEFAULT_THRESHOLDS.min_frame_diff_l1 for d in diffs)
        return round(mean_diff, 3), duplicate_detected

    def evaluate_frames(
        self,
        frames_bgr: List[np.ndarray],
        challenge_id: str,
        challenge_type: LivenessChallengeType,
    ) -> LivenessStageResult:
        frames_received = len(frames_bgr)
        notes: List[str] = []

        if frames_received < self.settings.min_selfie_frames:
            notes.append(
                f"Received {frames_received} frame(s); minimum {self.settings.min_selfie_frames} sequential frames required (single static selfie rejected)."
            )
            return LivenessStageResult(
                status=StageStatus.INCONCLUSIVE,
                challenge_id=challenge_id,
                challenge_type=challenge_type.value,
                frames_received=frames_received,
                frames_analyzed=frames_received,
                liveness_score=0.0,
                threshold_used=self.settings.liveness_threshold,
                duplicate_frames_detected=False,
                liveness_method=self.backend_name,
                anti_spoof_model_present=False,
                notes=notes,
            )

        mean_diff, duplicate_detected = self._measure_interframe_diversity(frames_bgr)
        if duplicate_detected:
            notes.append(
                f"Adjacent selfie frames show near-zero change (mean_l1={mean_diff:.2f}); potential static photo or replay."
            )
            return LivenessStageResult(
                status=StageStatus.FAILED,
                challenge_id=challenge_id,
                challenge_type=challenge_type.value,
                frames_received=frames_received,
                frames_analyzed=frames_received,
                liveness_score=0.1,
                threshold_used=self.settings.liveness_threshold,
                blink_detected=False,
                head_movement_detected=False,
                duplicate_frames_detected=True,
                liveness_method=self.backend_name,
                anti_spoof_model_present=False,
                notes=notes,
            )

        if self._face_mesh is None:
            notes.append(
                "MediaPipe FaceMesh landmarks unavailable in lightweight runtime; verified frame diversity only, routing challenge for manual confirmation."
            )
            return LivenessStageResult(
                status=StageStatus.INCONCLUSIVE,
                challenge_id=challenge_id,
                challenge_type=challenge_type.value,
                frames_received=frames_received,
                frames_analyzed=frames_received,
                liveness_score=min(0.49, round(0.25 + min(mean_diff / 40.0, 0.24), 4)),
                threshold_used=self.settings.liveness_threshold,
                blink_detected=None,
                head_movement_detected=mean_diff >= DEFAULT_THRESHOLDS.min_frame_diff_l1,
                duplicate_frames_detected=False,
                liveness_method=self.backend_name,
                anti_spoof_model_present=False,
                notes=notes,
            )

        observations: List[FramePoseObservation] = []
        for frame in frames_bgr:
            obs = self._observe_frame(frame)
            if obs is not None:
                observations.append(obs)

        if len(observations) < 2:
            notes.append("Facial landmarks could not be tracked cleanly across multiple frames.")
            return LivenessStageResult(
                status=StageStatus.INCONCLUSIVE,
                challenge_id=challenge_id,
                challenge_type=challenge_type.value,
                frames_received=frames_received,
                frames_analyzed=len(observations),
                liveness_score=0.25,
                threshold_used=self.settings.liveness_threshold,
                duplicate_frames_detected=False,
                liveness_method=self.backend_name,
                anti_spoof_model_present=False,
                notes=notes,
            )

        min_ear = min(o.ear_avg for o in observations)
        max_ear = max(o.ear_avg for o in observations)
        blink_detected = (min_ear < DEFAULT_THRESHOLDS.ear_blink_threshold) and ((max_ear - min_ear) > 0.04)

        yaws = [o.yaw_deg for o in observations]
        pitches = [o.pitch_deg for o in observations]
        yaw_delta = round(max(yaws) - min(yaws), 2)
        pitch_delta = round(max(pitches) - min(pitches), 2)
        head_movement_detected = (
            yaw_delta >= DEFAULT_THRESHOLDS.head_yaw_turn_deg
            or pitch_delta >= DEFAULT_THRESHOLDS.head_pitch_deg
        )

        challenge_satisfied = False
        if challenge_type == LivenessChallengeType.BLINK:
            challenge_satisfied = blink_detected
        elif challenge_type == LivenessChallengeType.TURN_LEFT:
            challenge_satisfied = min(yaws) <= -DEFAULT_THRESHOLDS.head_yaw_turn_deg or yaw_delta >= DEFAULT_THRESHOLDS.head_yaw_turn_deg
        elif challenge_type == LivenessChallengeType.TURN_RIGHT:
            challenge_satisfied = max(yaws) >= DEFAULT_THRESHOLDS.head_yaw_turn_deg or yaw_delta >= DEFAULT_THRESHOLDS.head_yaw_turn_deg
        elif challenge_type == LivenessChallengeType.LOOK_CENTER:
            challenge_satisfied = any(abs(o.yaw_deg) <= 12.0 and abs(o.pitch_deg) <= 12.0 for o in observations) and not duplicate_detected

        score = 0.25
        if not duplicate_detected:
            score += 0.25
        if blink_detected:
            score += 0.25
        if head_movement_detected or challenge_type == LivenessChallengeType.LOOK_CENTER:
            score += 0.25
        if not challenge_satisfied:
            score = min(score, 0.45)
        score = round(min(1.0, score), 4)

        if challenge_satisfied and score >= self.settings.liveness_threshold:
            status = StageStatus.PASSED
            notes.append(f"Challenge '{challenge_type.value}' satisfied across {len(observations)} tracked frames.")
        elif challenge_satisfied:
            status = StageStatus.INCONCLUSIVE
            notes.append(f"Challenge motion partial (score={score:.2f} < threshold={self.settings.liveness_threshold:.2f}).")
        else:
            status = StageStatus.FAILED
            notes.append(f"Expected liveness challenge '{challenge_type.value}' was not observed in frame sequence.")

        return LivenessStageResult(
            status=status,
            challenge_id=challenge_id,
            challenge_type=challenge_type.value,
            frames_received=frames_received,
            frames_analyzed=len(observations),
            liveness_score=score,
            threshold_used=self.settings.liveness_threshold,
            blink_detected=blink_detected,
            head_movement_detected=head_movement_detected,
            estimated_yaw_delta_deg=yaw_delta,
            estimated_pitch_delta_deg=pitch_delta,
            duplicate_frames_detected=duplicate_detected,
            liveness_method=self.backend_name,
            anti_spoof_model_present=False,
            notes=notes,
        )

    def _observe_frame(self, frame_bgr: np.ndarray) -> Optional[FramePoseObservation]:
        # Test/mock observer hook
        if hasattr(self._face_mesh, "observe"):
            return self._face_mesh.observe(frame_bgr)

        rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
        results = self._face_mesh.process(rgb)
        if not results or not getattr(results, "multi_face_landmarks", None):
            return None
        landmarks = results.multi_face_landmarks[0].landmark
        ear_r = self._calculate_ear(landmarks, RIGHT_EYE)
        ear_l = self._calculate_ear(landmarks, LEFT_EYE)
        pose = self._estimate_head_pose(landmarks, frame_bgr.shape)
        if pose is None:
            return None
        yaw, pitch, roll = pose
        return FramePoseObservation(
            ear_avg=round((ear_r + ear_l) / 2.0, 4),
            yaw_deg=round(yaw, 2),
            pitch_deg=round(pitch, 2),
            roll_deg=round(roll, 2),
        )
