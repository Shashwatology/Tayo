"""
TAYO Human-Gated Outreach Schemas
"""

from pydantic import BaseModel, Field


class OutreachInput(BaseModel):
    match_id: str
    user_id: str


class OutreachDraftResult(BaseModel):
    draft_id: str
    recipient_name: str
    recipient_email: str
    subject: str
    body: str
    outreach_type: str = "PROFESSOR"
    personalization_score: float = 0.90
    factuality_score: float = 1.0
    spam_risk_score: float = 0.05
    evidence_score: float = 0.95
    status: str = "DRAFTED"
    citations: list[str] = Field(default_factory=list)


class HumanApprovalDecision(BaseModel):
    draft_id: str
    reviewer_id: str
    decision: str  # APPROVED, REJECTED
    review_notes: str | None = None
