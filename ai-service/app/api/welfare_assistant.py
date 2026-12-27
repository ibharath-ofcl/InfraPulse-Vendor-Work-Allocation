from fastapi import APIRouter, HTTPException

from app.core.config import get_ai_settings
from app.core.runtime import InferenceTimeoutError, run_offloaded
from app.schemas.welfare_assistant import (
    WelfareAssistantRequest,
    WelfareAssistantResponse,
)
from app.services.welfare_assistant_service import answer_welfare_query

router = APIRouter(
    prefix="/api/v1/worker-support/assistant",
    tags=["Worker Support Welfare Assistant"],
)


@router.post("/query", response_model=WelfareAssistantResponse)
async def query_welfare_assistant(request: WelfareAssistantRequest):
    """
    Answers worker facility and welfare queries strictly grounded in verified
    facilities and scheme data passed from the Spring Boot core service.
    """
    settings = get_ai_settings()
    try:
        return await run_offloaded(
            answer_welfare_query,
            request,
            timeout_seconds=settings.inference_timeout_seconds,
        )
    except InferenceTimeoutError as exc:
        raise HTTPException(status_code=504, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Welfare assistant error: {str(exc)}") from exc
