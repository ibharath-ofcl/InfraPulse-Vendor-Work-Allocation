from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class DocumentCategory(str, Enum):
    PAN = "PAN"
    AADHAAR_OFFLINE = "AADHAAR_OFFLINE"
    DRIVING_LICENSE = "DRIVING_LICENSE"
    VOTER_ID = "VOTER_ID"
    PASSPORT = "PASSPORT"
    GOVT_ID = "GOVT_ID"


class LivenessChallengeType(str, Enum):
    BLINK = "BLINK"
    TURN_LEFT = "TURN_LEFT"
    TURN_RIGHT = "TURN_RIGHT"
    LOOK_CENTER = "LOOK_CENTER"


class WorkerKycVerifyMetadata(BaseModel):
    """Metadata bound to a single Spring-Boot-authenticated KYC verification request."""

    session_id: str = Field(..., min_length=1, max_length=100)
    worker_id: str = Field(..., min_length=1, max_length=100)
    worker_code: str = Field(..., min_length=1, max_length=100)
    document_type: DocumentCategory = DocumentCategory.GOVT_ID
    challenge_id: str = Field(..., min_length=1, max_length=100)
    challenge_type: LivenessChallengeType = LivenessChallengeType.LOOK_CENTER
    expected_worker_name: Optional[str] = Field(default=None, max_length=255)
