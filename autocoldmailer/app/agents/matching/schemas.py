"""
TAYO Matching & Gap Analysis Schemas
"""

from typing import Any

from pydantic import BaseModel, Field


class MatchInput(BaseModel):
    user_id: str
    opportunity_id: int


class MatchBreakdown(BaseModel):
    match_id: str
    user_id: str
    opportunity_id: int
    profile_id: str | None = None
    overall_score: float
    research_fit: float = 0.0
    skill_fit: float = 0.0
    eligibility_fit: float = 1.0
    location_fit: float = 1.0
    funding_fit: float = 1.0
    timing_fit: float = 1.0
    experience_fit: float = 1.0
    why_matched: str
    why_not_matched: str
    evidence_claims: list[dict[str, Any]] = Field(default_factory=list)


class GapInput(BaseModel):
    match_id: str


class GapBreakdown(BaseModel):
    match_id: str
    gap_analysis_id: str | None = None
    user_has: list[str] = Field(default_factory=list)
    user_missing: list[str] = Field(default_factory=list)
    required: list[str] = Field(default_factory=list)
    optional: list[str] = Field(default_factory=list)
    actionable_recommendations: list[str] = Field(default_factory=list)


class ActionPlanInput(BaseModel):
    match_id: str
    user_id: str


class ActionItem(BaseModel):
    match_id: str
    user_id: str
    recommended_action: str  # APPLY, CONTACT_PI, PREPARE_PROJECT, WAIT
    priority: str = "MEDIUM"  # HIGH, MEDIUM, LOW
    reason: str
    status: str = "PENDING"


class ActionPlanSummary(BaseModel):
    match_id: str
    user_id: str
    actions: list[ActionItem] = Field(default_factory=list)
