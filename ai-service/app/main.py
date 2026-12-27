from contextlib import asynccontextmanager
import logging
import os
from typing import Any, Dict, List
from fastapi import FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.api.inference import router as inference_router
from app.api.intelligence import router as intelligence_router
from app.api.models import router as models_router
from app.api.smartbid import router as smartbid_router
from app.api.welfare_assistant import router as welfare_assistant_router
from app.core.config import get_ai_settings
from app.core.observability import install_observability
from app.core.runtime import (
    get_inference_executor,
    get_runtime_metrics,
    shutdown_inference_executor,
)
from app.models.model_registry import list_models
from app.worker_kyc.config import get_worker_kyc_settings
from app.worker_kyc.routers.process import router as worker_kyc_router
from app.worker_kyc.services.verification import WorkerKycVerificationOrchestrator

logger = logging.getLogger("infrapulse.ai.main")


@asynccontextmanager
async def lifespan(app_instance: FastAPI):
    settings = get_ai_settings()
    logging.basicConfig(
        level=settings.log_level.upper(),
        format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
    )
    get_inference_executor()
    kyc_orchestrator = WorkerKycVerificationOrchestrator(get_worker_kyc_settings())
    kyc_orchestrator.startup()
    app_instance.state.worker_kyc_orchestrator = kyc_orchestrator
    try:
        yield
    finally:
        shutdown_inference_executor()


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    model_loading_status: str
    available_models: List[str]
    device: str
    inference_mode: str = "CPU_OPENCV_HEURISTIC_AND_REGEX_NO_NN_WEIGHTS"
    neural_weights_loaded: bool = False
    model_weights_dir: str = "/app/models"
    model_weights_dir_exists: bool = False
    pdf_text_extraction: str = "ENABLED_OFFLINE_STREAM_PARSER"
    runtime_config: Dict[str, Any] = Field(default_factory=dict)


def create_ai_app() -> FastAPI:
    settings = get_ai_settings()
    service_app = FastAPI(
        title="InfraPulse AI Vision Service",
        description="Intelligent Infrastructure Lifecycle & Quality Assurance Platform - Computer Vision Engine",
        version="1.0.0",
        lifespan=lifespan,
    )

    service_app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_allowed_origins),
        allow_credentials=settings.cors_allow_credentials,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Worker-KYC-Secret", "X-Correlation-ID"],
    )

    @service_app.get("/health", response_model=HealthResponse)
    def get_health() -> HealthResponse:
        """Health and runtime configuration telemetry endpoint."""
        current_settings = get_ai_settings()
        models = list_models()
        weights_dir = current_settings.model_weights_dir
        dir_exists = os.path.isdir(weights_dir)
        weights_present = False
        if dir_exists:
            try:
                weights_present = any(
                    fname.endswith((".onnx", ".pt", ".pth", ".pb", ".tflite", ".safetensors"))
                    for fname in os.listdir(weights_dir)
                )
            except OSError:
                weights_present = False

        return HealthResponse(
            status="UP",
            service="InfraPulse AI Vision Service",
            version="1.0.0",
            model_loading_status="READY",
            available_models=[m.model_id for m in models],
            device="CPU",
            inference_mode=(
                "CPU_OPENCV_WITH_EXTERNAL_WEIGHTS"
                if weights_present
                else "CPU_OPENCV_HEURISTIC_AND_REGEX_NO_NN_WEIGHTS"
            ),
            neural_weights_loaded=weights_present,
            model_weights_dir=weights_dir,
            model_weights_dir_exists=dir_exists,
            runtime_config=get_runtime_metrics(),
        )

    @service_app.get("/ready")
    def get_ready():
        """Readiness probe reporting threadpool worker configuration and engine availability."""
        health = get_health()
        kyc_orch = getattr(service_app.state, "worker_kyc_orchestrator", None)
        kyc_summary = kyc_orch.health_summary().model_dump() if kyc_orch is not None else None
        payload = {
            "ready": health.status == "UP",
            "service": health.service,
            "version": health.version,
            "device": health.device,
            "inference_mode": health.inference_mode,
            "neural_weights_loaded": health.neural_weights_loaded,
            "pdf_text_extraction": health.pdf_text_extraction,
            "runtime_config": health.runtime_config,
            "worker_kyc_mounted": kyc_summary is not None,
            "worker_kyc": kyc_summary,
        }
        return JSONResponse(status_code=status.HTTP_200_OK, content=payload)

    @service_app.get("/")
    def get_root():
        return {
            "service": "InfraPulse AI Vision Service",
            "version": "1.0.0",
            "docs": "/docs",
            "health": "/health",
            "ready": "/ready",
            "models": "/api/v1/models",
        }

    service_app.include_router(models_router)
    service_app.include_router(inference_router)
    service_app.include_router(intelligence_router)
    service_app.include_router(smartbid_router)
    service_app.include_router(welfare_assistant_router)
    service_app.include_router(worker_kyc_router)

    def _ai_service_gauges() -> Dict[str, float]:
        cfg = get_ai_settings()
        return {
            "infrapulse_ai_workers_configured": float(cfg.workers),
            "infrapulse_ai_threadpool_max_workers": float(cfg.threadpool_size),
            "infrapulse_ai_inference_timeout_seconds": float(cfg.inference_timeout_seconds),
            "infrapulse_ai_max_image_upload_bytes": float(cfg.max_image_upload_bytes),
        }

    install_observability(service_app, "infrapulse-ai-service", extra_gauges_fn=_ai_service_gauges)
    return service_app


app = create_ai_app()

if __name__ == "__main__":
    import uvicorn

    runtime_settings = get_ai_settings()
    reload_enabled = runtime_settings.environment == "development"
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=runtime_settings.port,
        workers=1 if reload_enabled else runtime_settings.workers,
        reload=reload_enabled,
        log_level=runtime_settings.log_level,
    )
