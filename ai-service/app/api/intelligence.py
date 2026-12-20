import time
from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.core.config import get_ai_settings
from app.core.runtime import InferenceTimeoutError, read_upload_bounded, run_offloaded
from app.schemas.intelligence import (
    DefectComparisonRequest,
    DefectComparisonResponse,
    DocumentExtractionResponse,
)
from app.services.contract_document_extractor import (
    EXTRACTOR_VERSION,
    extract_requirements_from_text,
)
from app.services.defect_intelligence_service import evaluate_defect_recurrence
from app.services.pdf_text_extractor import extract_text_from_pdf_bytes

router = APIRouter(prefix="/api/v1/intelligence", tags=["InfraPulse Intelligence Suite"])


def _process_contract_bytes_or_text(
    *,
    content: Optional[bytes],
    text_content: Optional[str],
    filename: str,
) -> DocumentExtractionResponse:
    started = time.time()
    if content is not None:
        is_pdf = filename.lower().endswith(".pdf") or content.lstrip().startswith(b"%PDF")
        if is_pdf:
            pdf_outcome = extract_text_from_pdf_bytes(content)
            if not pdf_outcome.has_extractable_text:
                duration_ms = int((time.time() - started) * 1000)
                return DocumentExtractionResponse(
                    status="MANUAL_REVIEW_REQUIRED",
                    document_name=filename,
                    detected_contract_type="UNKNOWN_SCANNED_OR_BINARY_PDF",
                    total_requirements_extracted=0,
                    extracted_text_preview=(
                        "Uploaded PDF contains no extractable text layer; optical OCR or human manual review is required."
                    ),
                    requirements=[],
                    extraction_duration_ms=duration_ms,
                    extractor_version=EXTRACTOR_VERSION,
                    extraction_method=pdf_outcome.extraction_method,
                    manual_review_required=True,
                    warnings=pdf_outcome.warnings,
                )
            return extract_requirements_from_text(
                pdf_outcome.extracted_text,
                filename=filename,
                extraction_method=pdf_outcome.extraction_method,
                warnings=pdf_outcome.warnings,
            )

        try:
            raw_text = content.decode("utf-8")
        except UnicodeDecodeError:
            duration_ms = int((time.time() - started) * 1000)
            return DocumentExtractionResponse(
                status="MANUAL_REVIEW_REQUIRED",
                document_name=filename,
                detected_contract_type="UNREADABLE_BINARY_DOCUMENT",
                total_requirements_extracted=0,
                extracted_text_preview="Uploaded file is binary or non-UTF-8; manual document review required.",
                requirements=[],
                extraction_duration_ms=duration_ms,
                extractor_version=EXTRACTOR_VERSION,
                extraction_method="BINARY_REJECTED",
                manual_review_required=True,
                warnings=[
                    "Uploaded document could not be decoded as UTF-8 text or searchable PDF."
                ],
            )
        extraction_method = "TEXT_UPLOAD"
    else:
        raw_text = text_content or ""
        extraction_method = "PLAIN_TEXT"

    if not raw_text.strip():
        raise ValueError("Document contains no readable text.")

    return extract_requirements_from_text(
        raw_text,
        filename=filename,
        extraction_method=extraction_method,
    )


@router.post("/extract-contract-requirements", response_model=DocumentExtractionResponse)
async def extract_contract_requirements(
    file: Optional[UploadFile] = File(None),
    text_content: Optional[str] = Form(None),
):
    """
    Parses infrastructure contracts, BOQ specifications, and searchable PDFs
    on the bounded worker pool to extract structured measurable requirements.
    """
    settings = get_ai_settings()
    filename = "manual_text_input.txt"
    content: Optional[bytes] = None

    if file is not None:
        filename = file.filename or "contract.pdf"
        content = await read_upload_bounded(
            file,
            settings.max_document_upload_bytes,
            empty_detail="Document contains no readable text.",
            oversized_label="Document",
        )
    elif text_content:
        if len(text_content.encode("utf-8")) > settings.max_document_upload_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"Document text exceeds maximum {settings.max_document_upload_bytes} byte limit.",
            )
    else:
        raise HTTPException(
            status_code=400,
            detail="Either a document file or text_content must be provided.",
        )

    try:
        return await run_offloaded(
            _process_contract_bytes_or_text,
            content=content,
            text_content=text_content,
            filename=filename,
            timeout_seconds=settings.inference_timeout_seconds,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except InferenceTimeoutError as exc:
        raise HTTPException(status_code=504, detail=str(exc)) from exc
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Document extraction failure: {str(exc)}") from exc


@router.post("/compare-defects", response_model=DefectComparisonResponse)
async def compare_defects(request: DefectComparisonRequest):
    """
    Evaluates candidate historical defects against a reference defect offloaded
    from the FastAPI asyncio event loop.
    """
    settings = get_ai_settings()
    try:
        return await run_offloaded(
            evaluate_defect_recurrence,
            request,
            timeout_seconds=settings.inference_timeout_seconds,
        )
    except InferenceTimeoutError as exc:
        raise HTTPException(status_code=504, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Defect comparison error: {str(exc)}") from exc


@router.get("/health")
def intelligence_health():
    return {
        "status": "UP",
        "module": "InfraPulse Intelligence Suite AI Engine",
        "pdf_text_extraction": "ENABLED_OFFLINE_STREAM_PARSER",
        "capabilities": [
            "Contract Requirements Extraction",
            "Defect Recurrence & Spatial Proximity Comparison",
            "Predictive Risk Support",
        ],
    }
