from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.core.config import get_ai_settings
from app.core.runtime import InferenceTimeoutError, read_upload_bounded, run_offloaded
from app.schemas.smartbid import BidAnalyzeRequest, BidAnalyzeResponse, BoqExtractResponse
from app.services.smartbid_intelligence_service import (
    analyze_bids_grounded,
    extract_boq_and_clauses,
)

router = APIRouter(prefix="/api/v1/smartbid", tags=["SmartBid AI Intelligence"])


@router.post("/extract-tender-boq", response_model=BoqExtractResponse)
async def extract_tender_boq(
    text_content: Optional[str] = Form(default=None),
    file: Optional[UploadFile] = File(default=None),
):
    settings = get_ai_settings()
    raw_bytes = None
    filename = None

    if file is not None:
        filename = file.filename
        raw_bytes = await read_upload_bounded(
            file,
            settings.max_document_upload_bytes,
            empty_detail="Empty tender document received.",
            oversized_label="Tender document",
        )
    elif text_content and len(text_content.encode("utf-8")) > settings.max_document_upload_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"Tender text exceeds maximum {settings.max_document_upload_bytes} byte limit.",
        )

    try:
        return await run_offloaded(
            extract_boq_and_clauses,
            text_content=text_content,
            raw_bytes=raw_bytes,
            filename=filename,
            timeout_seconds=settings.inference_timeout_seconds,
        )
    except InferenceTimeoutError as exc:
        raise HTTPException(status_code=504, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Tender BOQ extraction error: {str(exc)}") from exc


@router.post("/analyze-bids", response_model=BidAnalyzeResponse)
async def analyze_bids(request: BidAnalyzeRequest):
    settings = get_ai_settings()
    try:
        return await run_offloaded(
            analyze_bids_grounded,
            request,
            timeout_seconds=settings.inference_timeout_seconds,
        )
    except InferenceTimeoutError as exc:
        raise HTTPException(status_code=504, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"SmartBid analysis error: {str(exc)}") from exc
