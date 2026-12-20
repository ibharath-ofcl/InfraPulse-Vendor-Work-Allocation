from contextlib import asynccontextmanager
import logging
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.worker_kyc.config import get_worker_kyc_settings
from app.worker_kyc.routers.health import router as health_router
from app.worker_kyc.routers.process import router as process_router
from app.worker_kyc.services.verification import WorkerKycVerificationOrchestrator

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO").upper(),
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
)


@asynccontextmanager
async def lifespan(app_instance: FastAPI):
    settings = get_worker_kyc_settings()
    orchestrator = WorkerKycVerificationOrchestrator(settings)
    orchestrator.startup()
    app_instance.state.worker_kyc_orchestrator = orchestrator
    yield


def create_worker_kyc_app() -> FastAPI:
    settings = get_worker_kyc_settings()
    service_app = FastAPI(
        title="InfraPulse WorkerTrust Video KYC Service",
        description="Internal CPU-first KYC verification microservice (OCR, liveness, face match).",
        version=settings.model_version,
        lifespan=lifespan,
    )

    service_app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_allowed_origins),
        allow_credentials=settings.cors_allow_credentials,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "X-Worker-KYC-Secret", "X-Correlation-ID"],
    )

    service_app.include_router(health_router)
    service_app.include_router(process_router)
    return service_app


app = create_worker_kyc_app()

if __name__ == "__main__":
    import uvicorn

    runtime_settings = get_worker_kyc_settings()
    port = int(os.getenv("WORKER_KYC_PORT", os.getenv("PORT", "8001")))
    uvicorn.run(
        "app.worker_kyc.main:app",
        host="0.0.0.0",
        port=port,
        workers=runtime_settings.workers,
        reload=False,
    )
