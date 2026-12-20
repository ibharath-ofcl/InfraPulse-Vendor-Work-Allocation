import asyncio
from concurrent.futures import ThreadPoolExecutor
from functools import partial
import threading
from typing import Any, Callable, Dict, TypeVar
from fastapi import HTTPException, UploadFile

from app.core.config import get_ai_settings

T = TypeVar("T")

_EXECUTOR_LOCK = threading.Lock()
_EXECUTOR: ThreadPoolExecutor | None = None
_EXECUTOR_MAX_WORKERS: int = 0


class InferenceTimeoutError(TimeoutError):
    """Raised when CPU-bound AI inference exceeds INFERENCE_TIMEOUT_SECONDS."""


def get_inference_executor() -> ThreadPoolExecutor:
    """Return a shared bounded ThreadPoolExecutor sized from AI service config."""
    global _EXECUTOR, _EXECUTOR_MAX_WORKERS
    desired_workers = get_ai_settings().threadpool_size
    with _EXECUTOR_LOCK:
        if _EXECUTOR is None or _EXECUTOR_MAX_WORKERS != desired_workers:
            if _EXECUTOR is not None:
                _EXECUTOR.shutdown(wait=False)
            _EXECUTOR = ThreadPoolExecutor(
                max_workers=desired_workers,
                thread_name_prefix="infrapulse-ai",
            )
            _EXECUTOR_MAX_WORKERS = desired_workers
        return _EXECUTOR


def shutdown_inference_executor() -> None:
    """Cleanly shut down the shared AI worker threadpool on service exit."""
    global _EXECUTOR, _EXECUTOR_MAX_WORKERS
    with _EXECUTOR_LOCK:
        if _EXECUTOR is not None:
            _EXECUTOR.shutdown(wait=False)
            _EXECUTOR = None
            _EXECUTOR_MAX_WORKERS = 0


def get_runtime_metrics() -> Dict[str, Any]:
    settings = get_ai_settings()
    return {
        "workers_configured": settings.workers,
        "threadpool_max_workers": settings.threadpool_size,
        "max_image_upload_bytes": settings.max_image_upload_bytes,
        "max_document_upload_bytes": settings.max_document_upload_bytes,
        "inference_timeout_seconds": settings.inference_timeout_seconds,
        "environment": settings.environment,
        "executor_initialized": _EXECUTOR is not None,
    }


async def run_offloaded(
    func: Callable[..., T],
    *args: Any,
    timeout_seconds: float | None = None,
    **kwargs: Any,
) -> T:
    """
    Execute synchronous CPU-bound AI/CV/PDF work off the FastAPI asyncio event loop
    inside a bounded threadpool and enforce INFERENCE_TIMEOUT_SECONDS.
    """
    effective_timeout = (
        timeout_seconds
        if timeout_seconds is not None
        else get_ai_settings().inference_timeout_seconds
    )
    loop = asyncio.get_running_loop()
    executor = get_inference_executor()
    callable_fn = partial(func, *args, **kwargs)
    try:
        return await asyncio.wait_for(
            loop.run_in_executor(executor, callable_fn),
            timeout=effective_timeout,
        )
    except (asyncio.TimeoutError, TimeoutError) as exc:
        raise InferenceTimeoutError(
            f"AI processing exceeded configured {effective_timeout:.1f}s timeout."
        ) from exc


async def read_upload_bounded(
    upload: UploadFile,
    max_bytes: int,
    *,
    empty_detail: str = "Empty file received.",
    oversized_label: str = "Uploaded file",
    chunk_size: int = 262144,
) -> bytes:
    """
    Stream-read an uploaded file with early 413 cutoff before buffering excessive payloads.
    """
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await upload.read(chunk_size)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"{oversized_label} exceeds maximum {max_bytes} byte limit.",
            )
        chunks.append(chunk)

    content = b"".join(chunks)
    if len(content) == 0:
        raise HTTPException(status_code=400, detail=empty_detail)
    return content
