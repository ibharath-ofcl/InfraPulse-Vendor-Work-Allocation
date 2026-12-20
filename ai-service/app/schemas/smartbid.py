from typing import List, Optional
from pydantic import BaseModel, Field


class ExtractedBoqLine(BaseModel):
    item_number: str
    description: str
    category: str = "CIVIL_INFRASTRUCTURE"
    unit: str
    quantity: float
    estimated_unit_price: Optional[float] = None
    source_line: int
    confidence: float


class ExtractedClause(BaseModel):
    clause_id: str
    title: str
    requirement_text: str
    source_reference: str
    confidence: float


class BoqExtractResponse(BaseModel):
    extraction_status: str
    manual_review_required: bool
    source_file_name: Optional[str] = None
    extraction_method: Optional[str] = None
    extracted_boq_items: List[ExtractedBoqLine] = Field(default_factory=list)
    extracted_clauses: List[ExtractedClause] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)
    limitations: str


class BidProfileInput(BaseModel):
    bid_id: str
    bid_number: str
    contractor_name: str
    quoted_total: Optional[float] = None
    estimated_budget: Optional[float] = None
    proposed_duration_days: Optional[int] = None
    expected_duration_days: Optional[int] = None
    relevant_experience_years: int = 0
    methodology_length: int = 0
    has_safety_plan: bool = False
    has_quality_plan: bool = False
    resource_shortages: List[str] = Field(default_factory=list)
    resource_conflicts: List[str] = Field(default_factory=list)
    anomaly_flags: List[str] = Field(default_factory=list)
    boq_outlier_items: List[str] = Field(default_factory=list)


class BidAnalyzeRequest(BaseModel):
    tender_number: str
    tender_title: str
    evaluation_policy: str
    financial_opened: bool = False
    bids: List[BidProfileInput] = Field(default_factory=list)


class BidInsightItem(BaseModel):
    bid_id: str
    bid_number: str
    contractor_name: str
    summary: str
    strengths_cited: List[str] = Field(default_factory=list)
    gaps_or_warnings_cited: List[str] = Field(default_factory=list)
    source_references: List[str] = Field(default_factory=list)


class BidAnalyzeResponse(BaseModel):
    source: str
    provider_note: str
    manual_review_required: bool
    evidence_grounded_findings: List[str] = Field(default_factory=list)
    per_bid_insights: List[BidInsightItem] = Field(default_factory=list)
