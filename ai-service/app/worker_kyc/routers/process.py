import hmac
import logging
from typing import List, Optional
from fastapi import APIRouter, File, Form, Header, HTTPException, Request, UploadFile, status

from app.worker_kyc.config import get_worker_kyc_settings
from app.worker_kyc.schemas.requests import (
    DocumentCategory,
    LivenessChallengeType,
    WorkerKycVerifyMetadata,
)
from app.worker_kyc.schemas.responses import WorkerKycHealthResponse, WorkerKycVerifyResponse
from app.worker_kyc.services.verification import WorkerKycVerificationOrchestrator

logger = logging.getLogger("infrapulse.worker_kyc.router")

router = APIRouter(prefix="/internal/worker-kyc", tags=["Internal Worker KYC"])


def get_or_init_orchestrator(request: Request) -> WorkerKycVerificationOrchestrator:
    orch = getattr(request.app.state, "worker_kyc_orchestrator", None)
    if orch is None:
        orch = WorkerKycVerificationOrchestrator(get_worker_kyc_settings())
        orch.startup()
        request.app.state.worker_kyc_orchestrator = orch
    return orch


def _verify_internal_secret(provided_secret: Optional[str]) -> None:
    settings = get_worker_kyc_settings()
    if not settings.enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Worker KYC service is currently disabled by configuration.",
        )

    if settings.require_service_secret:
        if not settings.service_secret:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Worker KYC service secret is required but not configured.",
            )
        if not provided_secret or not hmac.compare_digest(provided_secret, settings.service_secret):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or missing internal service authentication secret.",
            )


@router.get("/health", response_model=WorkerKycHealthResponse)
def get_internal_health(request: Request) -> WorkerKycHealthResponse:
    return get_or_init_orchestrator(request).health_summary()


@router.get("/ready")
def get_internal_ready(request: Request):
    summary = get_or_init_orchestrator(request).health_summary()
    if not summary.enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Worker KYC service is disabled.",
        )
    return {
        "ready": True,
        "ocr_ready": summary.ocr_ready,
        "face_ready": summary.face_ready,
        "liveness_ready": summary.liveness_ready,
        "liveness_model_loaded": summary.liveness_model_loaded,
        "inference_mode": summary.inference_mode,
        "degraded_components": summary.degraded_components,
        "version": summary.version,
        "details": summary.model_dump(),
    }


@router.post("/verify", response_model=WorkerKycVerifyResponse)
async def verify_worker_kyc(
    request: Request,
    session_id: str = Form(...),
    worker_id: str = Form(...),
    worker_code: str = Form(...),
    document_type: DocumentCategory = Form(DocumentCategory.GOVT_ID),
    challenge_id: str = Form(...),
    challenge_type: LivenessChallengeType = Form(LivenessChallengeType.LOOK_CENTER),
    expected_worker_name: Optional[str] = Form(None),
    id_image: UploadFile = File(...),
    selfie_frames: List[UploadFile] = File(...),
    x_worker_kyc_secret: Optional[str] = Header(default=None, alias="X-Worker-KYC-Secret"),
) -> WorkerKycVerifyResponse:
    """
    Internal service-to-service endpoint called exclusively by InfraPulse Spring Boot.
    Processes ID enhancement, OCR masking, multi-frame liveness, and facial similarity.
    """
    _verify_internal_secret(x_worker_kyc_secret)
    orchestrator = get_or_init_orchestrator(request)

    metadata = WorkerKycVerifyMetadata(
        session_id=session_id.strip(),
        worker_id=worker_id.strip(),
        worker_code=worker_code.strip(),
        document_type=document_type,
        challenge_id=challenge_id.strip(),
        challenge_type=challenge_type,
        expected_worker_name=expected_worker_name,
    )

    try:
        return await orchestrator.process_verification(
            metadata=metadata,
            id_card_file=id_image,
            selfie_frame_files=selfie_frames,
        )
    except HTTPException:
        raise
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except TimeoutError as exc:
        logger.warning("Worker KYC processing exceeded timeout for session=%s", session_id)
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Video KYC verification timed out; route attempt to manual review.",
        ) from exc
    except Exception as exc:
        logger.exception("Unexpected failure inside Worker KYC pipeline for session=%s", session_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal error during KYC verification processing.",
        ) from exc
