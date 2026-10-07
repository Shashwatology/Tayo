"""
TAYO Opportunity Discovery Schemas
Pydantic contracts for candidate representation, provenance grounding, and discovery metrics.
"""

from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class CandidateEvidence(BaseModel):
    """Fact-level citation grounding an extracted attribute."""
    model_config = ConfigDict(from_attributes=True)

    attribute_name: str
    raw_excerpt: str
    confidence: float = 1.0


class CandidateRequirement(BaseModel):
    """Normalized prerequisite for an opportunity."""
    model_config = ConfigDict(from_attributes=True)

    requirement_type: str = "REQUIRED"  # REQUIRED or OPTIONAL
    skill_or_credential: str
    description: str | None = None
    importance_weight: float = 1.0


class CandidateFunding(BaseModel):
    """Structured funding and stipend details."""
    model_config = ConfigDict(from_attributes=True)

    is_funded: bool = False
    funding_type: str = "UNKNOWN"  # STIPEND, SALARY, SCHOLARSHIP, GRANT, UNPAID, UNKNOWN
    currency: str = "USD"
    amount_min: float | None = None
    amount_max: float | None = None
    source_url: str | None = None
    raw_excerpt: str | None = None


class OpportunityCandidate(BaseModel):
    """
    Normalized candidate opportunity discovered from a public source.
    Preserves strict provenance, evidence excerpts, and explicit unknowns.
    """
    model_config = ConfigDict(from_attributes=True)

    external_id: str | None = None
    title: str
    organization: str
    institution: str | None = None
    department: str | None = None
    opportunity_type: str = "RESEARCH_INTERNSHIP"
    description: str | None = None
    url: str
    application_url: str | None = None
    deadline: datetime | None = None
    start_date: datetime | None = None
    end_date: datetime | None = None
    research_area: str | None = None
    location_text: str | None = None
    is_remote: bool = False
    eligibility: list[str] = Field(default_factory=list)
    funding: CandidateFunding | None = None
    requirements: list[CandidateRequirement] = Field(default_factory=list)
    evidence: list[CandidateEvidence] = Field(default_factory=list)
    source_url: str
    source_title: str | None = None
    source_domain: str
    source_type: str  # LAB_PORTAL, FELLOWSHIP_PORTAL, FACULTY_PAGE, DIRECTORY
    confidence: float = 1.0
    raw_data: dict[str, Any] = Field(default_factory=dict)


class ClassificationResult(BaseModel):
    """Opportunity category classification with reasoning and evidence."""
    model_config = ConfigDict(from_attributes=True)

    category: str
    confidence: float = 1.0
    reasoning: str
    evidence_excerpt: str | None = None


class DiscoveryRunSummary(BaseModel):
    """Execution telemetry and metrics for an opportunity discovery run."""
    model_config = ConfigDict(from_attributes=True)

    execution_id: str
    started_at: datetime
    completed_at: datetime | None = None
    sources_processed: list[str] = Field(default_factory=list)
    candidates_found: int = 0
    candidates_normalized: int = 0
    candidates_deduplicated: int = 0
    candidates_stored: int = 0
    errors: list[dict[str, Any]] = Field(default_factory=list)
    ai_calls_made: int = 0
    total_latency_ms: int = 0
    status: str = "COMPLETED"  # COMPLETED, PARTIAL_FAILURE, FAILED


class OpportunityFilterParams(BaseModel):
    """Query parameters for searching and filtering opportunities."""
    model_config = ConfigDict(from_attributes=True)

    query: str | None = None
    opportunity_type: str | None = None
    status: str | None = None
    freshness: str | None = None
    research_area: str | None = None
    is_remote: bool | None = None
    organization_id: str | None = None
    page: int = 1
    page_size: int = 20


class DiscoveryTriggerRequest(BaseModel):
    """Request payload to manually or via n8n trigger a discovery run."""
    model_config = ConfigDict(from_attributes=True)

    source_ids: list[str] | None = None
    force_refresh: bool = False
