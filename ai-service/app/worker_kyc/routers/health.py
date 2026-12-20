from fastapi import APIRouter, Request, status
from fastapi.responses import JSONResponse

from app.worker_kyc.config import get_worker_kyc_settings
from app.worker_kyc.schemas.responses import WorkerKycHealthResponse
from app.worker_kyc.services.verification import WorkerKycVerificationOrchestrator

router = APIRouter(tags=["WorkerTrust Video KYC Health"])


def _resolve_orchestrator(request: Request) -> WorkerKycVerificationOrchestrator:
    orch = getattr(request.app.state, "worker_kyc_orchestrator", None)
    if orch is None:
        orch = WorkerKycVerificationOrchestrator(get_worker_kyc_settings())
        orch.startup()
        request.app.state.worker_kyc_orchestrator = orch
    return orch


@router.get("/health", response_model=WorkerKycHealthResponse)
def get_health(request: Request) -> WorkerKycHealthResponse:
    """Liveness endpoint for container healthchecks."""
    return _resolve_orchestrator(request).health_summary()


@router.get("/ready")
def get_readiness(request: Request):
    """Readiness check verifying configuration and pipeline availability."""
    summary = _resolve_orchestrator(request).health_summary()
    if not summary.enabled:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"ready": False, "reason": "WORKER_KYC_ENABLED is false", "details": summary.model_dump()},
        )
    return {
        "ready": True,
        "cpu_only": summary.cpu_only,
        "ocr_ready": summary.ocr_ready,
        "face_ready": summary.face_ready,
        "liveness_ready": summary.liveness_ready,
        "liveness_model_loaded": summary.liveness_model_loaded,
        "inference_mode": summary.inference_mode,
        "degraded_components": summary.degraded_components,
        "details": summary.model_dump(),
    }
