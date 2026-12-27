from typing import List, Optional
from pydantic import BaseModel, Field, field_validator


class GroundedFacilityContext(BaseModel):
    id: str
    facility_code: str
    name: str
    category: str
    ownership_type: str = "UNKNOWN"
    locality: Optional[str] = None
    district: Optional[str] = None
    distance_km: Optional[float] = None
    price_range_label: Optional[str] = None
    verification_status: str = "UNVERIFIED"
    operating_hours: Optional[str] = None
    contact_phone: Optional[str] = None
    emergency_phone: Optional[str] = None
    availability_confirmed_by_provider: bool = False


class GroundedSchemeContext(BaseModel):
    id: str
    scheme_code: str
    scheme_name: str
    government_level: str
    state_name: Optional[str] = None
    category: str
    short_summary: str
    financial_assistance_summary: Optional[str] = None
    eligibility_summary: str
    required_documents: List[str] = Field(default_factory=list)
    official_website_url: str
    helpline_number: Optional[str] = None
    scheme_status: str = "ACTIVE"
    eligibility_tier: Optional[str] = None
    rule_explanation: Optional[str] = None


class WelfareAssistantRequest(BaseModel):
    query_text: str = Field(..., min_length=1, max_length=1000)
    language_code: str = Field(default="en", max_length=16)
    worker_first_name: Optional[str] = None
    assigned_site_label: Optional[str] = None
    assigned_site_state: Optional[str] = None
    facilities: List[GroundedFacilityContext] = Field(default_factory=list, max_length=50)
    schemes: List[GroundedSchemeContext] = Field(default_factory=list, max_length=50)

    @field_validator("query_text")
    @classmethod
    def reject_blank_query(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("query_text must not be empty or whitespace only.")
        return stripped


class AssistantSuggestedAction(BaseModel):
    label: str
    action_type: str  # INTERNAL_ROUTE | OFFICIAL_HTTPS_URL | PHONE_CALL
    target: str


class WelfareAssistantResponse(BaseModel):
    detected_intent: str
    grounding_mode: str = "AI_SERVICE_GROUNDED"
    language_code: str
    answer_text: str
    cited_facility_ids: List[str] = Field(default_factory=list)
    cited_scheme_ids: List[str] = Field(default_factory=list)
    suggested_actions: List[AssistantSuggestedAction] = Field(default_factory=list)
    follow_up_prompts: List[str] = Field(default_factory=list)
    grounding_disclaimer: str
