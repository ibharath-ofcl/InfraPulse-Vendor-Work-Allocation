from typing import Optional
from fastapi import APIRouter, File, Form, UploadFile

from app.schemas.smartbid import BidAnalyzeRequest, BidAnalyzeResponse, BoqExtractResponse
from app.services.smartbid_intelligence_service import analyze_bids_grounded, extract_boq_and_clauses

router = APIRouter(prefix="/api/v1/smartbid", tags=["SmartBid AI Intelligence"])


@router.post("/extract-tender-boq", response_model=BoqExtractResponse)
async def extract_tender_boq(
    text_content: Optional[str] = Form(default=None),
    file: Optional[UploadFile] = File(default=None),
):
    raw_bytes = None
    filename = None
    if file is not None:
        raw_bytes = await file.read()
        filename = file.filename
    return extract_boq_and_clauses(text_content=text_content, raw_bytes=raw_bytes, filename=filename)


@router.post("/analyze-bids", response_model=BidAnalyzeResponse)
async def analyze_bids(request: BidAnalyzeRequest):
    return analyze_bids_grounded(request)
