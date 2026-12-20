from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.core.config import get_ai_settings
from app.core.runtime import InferenceTimeoutError, read_upload_bounded, run_offloaded
from app.schemas.inference import DetectionResponse, FullAnalysisResponse, QualityAnalysisResponse
from app.services.inference_pipeline import (
    run_detection_only,
    run_full_analysis,
    run_quality_only,
)

router = APIRouter(prefix="/api/v1/inference", tags=["Computer Vision Inference"])

ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}


async def validate_and_read_image(file: UploadFile) -> bytes:
    mime = (file.content_type or "").lower().split(";")[0].strip()
    if mime not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported media type: '{file.content_type}'. Supported: JPEG, PNG, WebP.",
        )
    max_bytes = get_ai_settings().max_image_upload_bytes
    return await read_upload_bounded(
        file,
        max_bytes,
        empty_detail="Empty image file received.",
        oversized_label="Image file",
    )


@router.post("/image-quality", response_model=QualityAnalysisResponse)
async def assess_quality(file: UploadFile = File(...)):
    """
    Perform technical image quality checks offloaded onto the bounded worker pool:
    Laplacian blur variance, mean brightness, RMS contrast, and resolution.
    """
    try:
        content = await validate_and_read_image(file)
        return await run_offloaded(
            run_quality_only,
            content,
            timeout_seconds=get_ai_settings().inference_timeout_seconds,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except InferenceTimeoutError as exc:
        raise HTTPException(status_code=504, detail=str(exc)) from exc
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Inference failure: {str(exc)}") from exc


@router.post("/detect", response_model=DetectionResponse)
async def detect_objects(file: UploadFile = File(...)):
    """
    Execute visual detection pipeline offloaded onto the bounded worker pool.
    Returns detected defects, confidence scores, and normalized bounding boxes.
    """
    try:
        content = await validate_and_read_image(file)
        return await run_offloaded(
            run_detection_only,
            content,
            timeout_seconds=get_ai_settings().inference_timeout_seconds,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except InferenceTimeoutError as exc:
        raise HTTPException(status_code=504, detail=str(exc)) from exc
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Inference failure: {str(exc)}") from exc


@router.post("/analyze", response_model=FullAnalysisResponse)
async def analyze_full_evidence(
    file: UploadFile = File(...),
    evidence_id: Optional[str] = Form(None),
):
    """
    Execute full computer vision analysis pipeline offloaded onto the bounded worker pool:
    decoding, image quality assessment, feature/defect detection, and model metadata attachment.
    """
    try:
        content = await validate_and_read_image(file)
        return await run_offloaded(
            run_full_analysis,
            content,
            evidence_id=evidence_id,
            timeout_seconds=get_ai_settings().inference_timeout_seconds,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except InferenceTimeoutError as exc:
        raise HTTPException(status_code=504, detail=str(exc)) from exc
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Analysis pipeline error: {str(exc)}") from exc
