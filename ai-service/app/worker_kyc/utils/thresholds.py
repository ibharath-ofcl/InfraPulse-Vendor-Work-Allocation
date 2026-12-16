from dataclasses import dataclass


@dataclass(frozen=True)
class CalibratedKycThresholds:
    """
    Documented, calibrated thresholds per capture condition & embedding family.

    Cosine similarity here is mapped onto normalized [0.0, 1.0] where:
      similarity = (1.0 + cosine_sim(e1, e2)) / 2.0   or direct normalized cosine similarity clamped to [0, 1]
    Note: Cosine thresholds are NOT interchangeable across unrelated architectures (e.g. FaceNet vs SFace);
    calibration metadata is attached to every verification response.
    """

    face_strong_match_min: float = 0.62
    face_weak_match_min: float = 0.48
    min_id_face_area_ratio: float = 0.012
    min_live_face_area_ratio: float = 0.025
    id_sharpness_bypass_enhancement: float = 110.0
    min_blur_variance: float = 28.0
    min_brightness: float = 28.0
    max_brightness: float = 235.0
    min_contrast: float = 15.0
    ear_blink_threshold: float = 0.21
    min_blink_frames: int = 1
    head_yaw_turn_deg: float = 8.0
    head_pitch_deg: float = 8.0
    min_frame_diff_l1: float = 1.25
    liveness_pass_score: float = 0.55
    ocr_min_confidence: float = 0.35


DEFAULT_THRESHOLDS = CalibratedKycThresholds()
