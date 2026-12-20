from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field


class StageStatus(str, Enum):
    PASSED = "PASSED"
    FAILED = "FAILED"
    INCONCLUSIVE = "INCONCLUSIVE"
    NOT_SUPPORTED = "NOT_SUPPORTED"
    REQUIRES_MANUAL_REVIEW = "REQUIRES_MANUAL_REVIEW"


class FaceMatchTier(str, Enum):
    STRONG_MATCH = "STRONG_MATCH"
    WEAK_MATCH = "WEAK_MATCH"
    NO_MATCH = "NO_MATCH"
    UNABLE_TO_DETERMINE = "UNABLE_TO_DETERMINE"


class ImageEnhancementStageResult(BaseModel):
    status: StageStatus
    backend_used: str
    esrgan_requested: bool
    esrgan_applied: bool
    id_region_detected: bool
    sharpness_before: float
    sharpness_after: float
    notes: List[str] = Field(default_factory=list)


class OcrStageResult(BaseModel):
    status: StageStatus
    backend_used: str
    document_type: str
    masked_document_reference: Optional[str] = None
    extracted_name_masked: Optional[str] = None
    format_valid: Optional[bool] = None
    confidence: Optional[float] = None
    verification_nature: str = "OCR_EXTRACTION_ONLY"
    government_db_verified: bool = False
    disclaimer: str = (
        "OCR extracts printed characters for review only and does not prove "
        "authenticity against official UIDAI or tax databases."
    )
    notes: List[str] = Field(default_factory=list)


class FaceMatchStageResult(BaseModel):
    status: StageStatus
    match_tier: FaceMatchTier
    similarity_score: Optional[float] = None
    threshold_used: float
    weak_threshold_used: float
    id_faces_detected: int
    live_faces_detected: int
    model_name: str
    model_version: str
    similarity_metric: str = "COSINE_SIMILARITY_NORMALIZED"
    model_available: bool
    raw_embeddings_retained: bool = False
    notes: List[str] = Field(default_factory=list)


class LivenessStageResult(BaseModel):
    status: StageStatus
    challenge_id: str
    challenge_type: str
    frames_received: int
    frames_analyzed: int
    liveness_score: Optional[float] = None
    threshold_used: float
    blink_detected: Optional[bool] = None
    head_movement_detected: Optional[bool] = None
    estimated_yaw_delta_deg: Optional[float] = None
    estimated_pitch_delta_deg: Optional[float] = None
    duplicate_frames_detected: bool = False
    liveness_method: str
    anti_spoof_model_present: bool = False
    limitations: str = (
        "Browser camera frame-sequence analysis validates blink/pose challenge "
        "and frame diversity; it cannot guarantee full resistance against "
        "sophisticated deepfakes, virtual webcams, or high-resolution physical replay attacks."
    )
    notes: List[str] = Field(default_factory=list)


class PipelineStageSummary(BaseModel):
    stage: str
    status: StageStatus
    detail: str


class WorkerKycVerifyResponse(BaseModel):
    session_id: str
    worker_id: str
    worker_code: str
    overall_status: StageStatus
    model_version: str
    policy_version: str
    cpu_only_mode: bool
    processing_duration_ms: int
    temporary_files_retained: bool = False
    manual_review_recommended: bool = False
    failure_or_review_reasons: List[str] = Field(default_factory=list)
    stages: List[PipelineStageSummary] = Field(default_factory=list)
    enhancement: ImageEnhancementStageResult
    ocr: OcrStageResult
    face_match: FaceMatchStageResult
    liveness: LivenessStageResult


class WorkerKycHealthResponse(BaseModel):
    status: str
    service: str
    version: str
    enabled: bool
    cpu_only: bool
    esrgan_enabled: bool
    ocr_backend: str
    ocr_ready: bool
    face_backend: str
    face_ready: bool
    liveness_backend: str
    liveness_ready: bool
    temp_retention_seconds: int
    liveness_model_loaded: bool = False
    inference_mode: str = "FALLBACK_MANUAL_REVIEW_ONLY"
    model_dir: str = "/app/models/worker_kyc"
    model_dir_exists: bool = False
    allow_runtime_downloads: bool = False
    processing_timeout_seconds: float = 60.0
    max_image_size_mb: int = 10
    workers_configured: int = 2
    degraded_components: List[str] = Field(default_factory=list)
