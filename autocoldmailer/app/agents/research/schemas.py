"""
TAYO Research & Verification Schemas
"""

from datetime import UTC, datetime

from pydantic import BaseModel, Field


class ResearchInput(BaseModel):
    opportunity_id: int


class ResearchFindings(BaseModel):
    opportunity_id: int
    organization_name: str
    lab_name: str | None = None
    pi_name: str | None = None
    research_topics: list[str] = Field(default_factory=list)
    recent_publications: list[str] = Field(default_factory=list)
    funding_sources: list[str] = Field(default_factory=list)
    findings_summary: str
    uncertainties: list[str] = Field(default_factory=list)
    contradictions: list[str] = Field(default_factory=list)
    confidence: float = 1.0


class VerificationInput(BaseModel):
    opportunity_id: int


class VerificationResult(BaseModel):
    opportunity_id: int
    target_attribute: str
    verification_status: str  # VERIFIED, PARTIALLY_VERIFIED, UNVERIFIED, CONTRADICTED, EXPIRED
    evidence_url: str | None = None
    verification_notes: str
    contradicting_evidence: str | None = None
    verified_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class VerificationSummary(BaseModel):
    opportunity_id: int
    overall_verification_status: str
    results: list[VerificationResult] = Field(default_factory=list)
