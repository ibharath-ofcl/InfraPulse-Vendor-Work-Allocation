import os
from dataclasses import dataclass
from functools import lru_cache

from app.core.config import parse_bool_env, parse_cors_policy


@dataclass(frozen=True)
class WorkerKycSettings:
    """Environment-driven runtime settings for the WorkerTrust Video KYC service."""

    enabled: bool
    service_secret: str
    require_service_secret: bool
    processing_timeout_seconds: float
    cpu_only: bool
    model_version: str
    policy_version: str
    liveness_threshold: float
    face_match_threshold: float
    face_weak_match_threshold: float
    max_image_size_mb: int
    temp_retention_seconds: int
    model_dir: str
    enable_esrgan: bool
    preload_models_on_startup: bool
    allow_runtime_model_downloads: bool
    cors_allowed_origins: tuple[str, ...]
    cors_allow_credentials: bool
    workers: int
    min_selfie_frames: int
    max_selfie_frames: int

    @property
    def max_image_bytes(self) -> int:
        return self.max_image_size_mb * 1024 * 1024


@lru_cache(maxsize=1)
def get_worker_kyc_settings() -> WorkerKycSettings:
    """Load Worker KYC runtime settings from environment variables."""
    env_mode = os.getenv("ENVIRONMENT", "development").strip().lower()
    raw_secret = os.getenv("WORKER_KYC_SERVICE_SECRET", "").strip()
    require_secret = parse_bool_env(
        os.getenv("WORKER_KYC_REQUIRE_SECRET"),
        default=(env_mode in {"production", "prod", "staging"} or bool(raw_secret)),
    )
    cors_origins, cors_allow_credentials = parse_cors_policy(
        os.getenv("CORS_ALLOWED_ORIGINS"), env_mode
    )
    workers = max(
        1,
        int(os.getenv("WORKER_KYC_WORKERS", os.getenv("AI_SERVICE_WORKERS", "2"))),
    )

    return WorkerKycSettings(
        enabled=parse_bool_env(os.getenv("WORKER_KYC_ENABLED"), True),
        service_secret=raw_secret,
        require_service_secret=require_secret,
        processing_timeout_seconds=max(5.0, float(os.getenv("WORKER_KYC_PROCESSING_TIMEOUT_SECONDS", "60"))),
        cpu_only=parse_bool_env(os.getenv("WORKER_KYC_CPU_ONLY"), True),
        model_version=os.getenv("WORKER_KYC_MODEL_VERSION", "worker-kyc-v1.0.0"),
        policy_version=os.getenv("WORKER_KYC_POLICY_VERSION", "WT-KYC-2026-V1"),
        liveness_threshold=float(os.getenv("WORKER_KYC_LIVENESS_THRESHOLD", "0.55")),
        face_match_threshold=float(os.getenv("WORKER_KYC_FACE_MATCH_THRESHOLD", "0.62")),
        face_weak_match_threshold=float(os.getenv("WORKER_KYC_FACE_WEAK_MATCH_THRESHOLD", "0.48")),
        max_image_size_mb=max(1, int(os.getenv("WORKER_KYC_MAX_IMAGE_SIZE_MB", "10"))),
        temp_retention_seconds=max(0, int(os.getenv("WORKER_KYC_TEMP_RETENTION_SECONDS", "0"))),
        model_dir=os.getenv("WORKER_KYC_MODEL_DIR", os.getenv("AI_MODEL_WEIGHTS_DIR", "/app/models/worker_kyc")),
        enable_esrgan=parse_bool_env(os.getenv("WORKER_KYC_ENABLE_ESRGAN"), False),
        preload_models_on_startup=parse_bool_env(os.getenv("WORKER_KYC_PRELOAD_MODELS"), False),
        allow_runtime_model_downloads=parse_bool_env(os.getenv("WORKER_KYC_ALLOW_RUNTIME_DOWNLOADS"), False),
        cors_allowed_origins=cors_origins,
        cors_allow_credentials=cors_allow_credentials,
        workers=workers,
        min_selfie_frames=max(2, int(os.getenv("WORKER_KYC_MIN_SELFIE_FRAMES", "3"))),
        max_selfie_frames=max(3, int(os.getenv("WORKER_KYC_MAX_SELFIE_FRAMES", "12"))),
    )


def clear_settings_cache() -> None:
    """Reset cached settings (primarily for unit tests modifying env vars)."""
    get_worker_kyc_settings.cache_clear()
