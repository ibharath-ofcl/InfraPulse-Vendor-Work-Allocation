import logging
import os
from dataclasses import dataclass
from functools import lru_cache

logger = logging.getLogger("infrapulse.ai.config")

DEFAULT_DEV_ORIGINS: tuple[str, ...] = (
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8080",
    "http://127.0.0.1:8080",
    "http://backend:8080",
)


def parse_bool_env(value: str | None, default: bool) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def parse_cors_policy(raw_origins: str | None, environment: str) -> tuple[tuple[str, ...], bool]:
    """
    Parse and harden CORS origins.

    - Strips whitespace and ignores empty entries.
    - Removes wildcards ('*') in production/staging so wildcard origins cannot leak.
    - Guarantees allow_credentials=False whenever a wildcard origin is configured.
    """
    env = (environment or "development").strip().lower()
    is_strict = env in {"production", "prod", "staging"}

    if not raw_origins or not raw_origins.strip():
        return (() if is_strict else DEFAULT_DEV_ORIGINS), (not is_strict)

    cleaned = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
    if is_strict:
        non_wildcard = tuple(origin for origin in cleaned if origin != "*")
        if len(non_wildcard) != len(cleaned):
            logger.warning(
                "Dropped wildcard '*' from CORS_ALLOWED_ORIGINS in '%s' environment.", env
            )
        return non_wildcard, bool(non_wildcard)

    if "*" in cleaned:
        return ("*",), False
    return tuple(cleaned), True


@dataclass(frozen=True)
class AiServiceSettings:
    """Environment-driven runtime settings for the InfraPulse AI service."""

    port: int
    environment: str
    workers: int
    threadpool_size: int
    log_level: str
    model_weights_dir: str
    max_image_upload_bytes: int
    max_document_upload_bytes: int
    inference_timeout_seconds: float
    cors_allowed_origins: tuple[str, ...]
    cors_allow_credentials: bool


@lru_cache(maxsize=1)
def get_ai_settings() -> AiServiceSettings:
    environment = os.getenv("ENVIRONMENT", "development").strip().lower()
    workers = max(1, int(os.getenv("AI_SERVICE_WORKERS", "4")))
    default_pool = max(4, min(32, workers * 2))
    threadpool_size = max(2, min(64, int(os.getenv("AI_WORKER_THREADPOOL_SIZE", str(default_pool)))))

    max_image_upload_bytes = max(1024, int(os.getenv("MAX_IMAGE_UPLOAD_BYTES", str(10 * 1024 * 1024))))
    max_document_upload_bytes = max(
        1024, int(os.getenv("MAX_DOCUMENT_UPLOAD_BYTES", str(25 * 1024 * 1024)))
    )
    inference_timeout_seconds = max(0.05, float(os.getenv("INFERENCE_TIMEOUT_SECONDS", "30")))

    cors_origins, cors_credentials = parse_cors_policy(
        os.getenv("CORS_ALLOWED_ORIGINS"), environment
    )

    return AiServiceSettings(
        port=int(os.getenv("PORT", "8000")),
        environment=environment,
        workers=workers,
        threadpool_size=threadpool_size,
        log_level=os.getenv("LOG_LEVEL", "info").strip().lower(),
        model_weights_dir=os.getenv("AI_MODEL_WEIGHTS_DIR", "/app/models").strip() or "/app/models",
        max_image_upload_bytes=max_image_upload_bytes,
        max_document_upload_bytes=max_document_upload_bytes,
        inference_timeout_seconds=inference_timeout_seconds,
        cors_allowed_origins=cors_origins,
        cors_allow_credentials=cors_credentials,
    )


def clear_ai_settings_cache() -> None:
    """Reset cached settings (used by tests after modifying environment variables)."""
    get_ai_settings.cache_clear()
