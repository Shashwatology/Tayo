"""
TAYO Matching, Gap Analysis & Action Planning REST APIs v1
Provides endpoints for calculating fit, retrieving explainable match breakdowns,
inspecting skill gaps, and managing sequential action plans.
"""

import logging
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..agents.matching.action_planner import ActionPlannerAgent
from ..agents.matching.gap_analyzer import GapAnalysisAgent
from ..agents.matching.matcher import MatchingEngineAgent
from ..database import get_db
from ..models import ActionPlan, GapAnalysis, Match, Opportunity, Profile, User
from ..schemas import ActionPlanResponse, GapAnalysisResponse, TAYOBaseSchema
from ..security import decode_access_token

logger = logging.getLogger("tayo.routers.matches")

router = APIRouter(prefix="/api/v1", tags=["Matching & Decision Engine"])
security_bearer = HTTPBearer(auto_error=False)


# ==============================================================================
# SCHEMAS
# ==============================================================================

class CalculateMatchRequest(BaseModel):
    opportunity_id: int
    user_id: str | None = None


class FitScoresSchema(BaseModel):
    overall: float = 0.0
    skill_fit: float = 0.0
    research_fit: float = 0.0
    eligibility_fit: float = 0.0


class MatchListItem(TAYOBaseSchema):
    id: str
    opportunity_id: int
    user_id: str
    overall_score: float
    research_fit: float
    skill_fit: float
    eligibility_fit: float
    fit_scores: FitScoresSchema | None = None
    status: str = "MATCHED"
    why_matched: str
    opportunity_title: str | None = None
    opportunity_institution: str | None = None
    opportunity_type: str | None = None
    opportunity_url: str | None = None
    created_at: Any = None


class MatchEvidenceItem(BaseModel):
    id: str
    dimension: str
    claim: str
    score_weight: float


class MatchDetailResponse(TAYOBaseSchema):
    id: str
    user_id: str
    opportunity_id: int
    overall_score: float
    research_fit: float
    skill_fit: float
    eligibility_fit: float
    fit_scores: FitScoresSchema | None = None
    location_fit: float
    funding_fit: float
    timing_fit: float
    experience_fit: float
    why_matched: str
    why_not_matched: str
    created_at: Any
    opportunity_title: str | None = None
    opportunity_institution: str | None = None
    opportunity_url: str | None = None
    opportunity_type: str | None = None
    evidence: list[MatchEvidenceItem] = []
    gap_analysis: GapAnalysisResponse | None = None
    action_plans: list[ActionPlanResponse] = []


class UpdateActionStatusRequest(BaseModel):
    status: str  # PENDING, IN_PROGRESS, COMPLETED, DISMISSED


# ==============================================================================
# HELPERS
# ==============================================================================

def resolve_target_user_id(
    auth_header: HTTPAuthorizationCredentials | None,
    explicit_user_id: str | None,
    db: Session,
) -> str:
    if explicit_user_id and explicit_user_id != "undefined":
        return explicit_user_id
    if auth_header and auth_header.credentials:
        payload = decode_access_token(auth_header.credentials)
        if payload and "sub" in payload:
            return payload["sub"]
    shashwat = db.query(User).filter(User.id == "user_shashwat_upadhyay").first()
    return str(shashwat.id) if shashwat else "usr_default_demo_01"


# ==============================================================================
# ENDPOINTS
# ==============================================================================

@router.get("/matches", response_model=list[MatchListItem])
def list_matches(
    user_id: str | None = Query(None, description="Optional user ID filter"),
    auth_header: Annotated[HTTPAuthorizationCredentials | None, Depends(security_bearer)] = None,
    db: Session = Depends(get_db),
):
    """
    List calculated matches for the authenticated user with opportunity summaries.
    """
    target_user_id = resolve_target_user_id(auth_header, user_id, db)
    matches = (
        db.query(Match)
        .filter(Match.user_id == target_user_id)
        .order_by(Match.overall_score.desc())
        .all()
    )

    items = []
    for m in matches:
        opp = m.opportunity
        items.append(
            MatchListItem(
                id=m.id,
                opportunity_id=m.opportunity_id,
                user_id=m.user_id,
                overall_score=round(m.overall_score, 2),
                research_fit=round(m.research_fit, 2),
                skill_fit=round(m.skill_fit, 2),
                eligibility_fit=round(m.eligibility_fit, 2),
                fit_scores=FitScoresSchema(
                    overall=round(m.overall_score, 2),
                    skill_fit=round(m.skill_fit, 2),
                    research_fit=round(m.research_fit, 2),
                    eligibility_fit=round(m.eligibility_fit, 2),
                ),
                status="MATCHED",
                why_matched=m.why_matched,
                opportunity_title=opp.title if opp else "Opportunity",
                opportunity_institution=(opp.institution or opp.institution_name) if opp else None,
                opportunity_type=opp.opportunity_type if opp else None,
                opportunity_url=opp.url if opp else None,
                created_at=m.created_at,
            )
        )
    return items


@router.post("/matches/calculate", response_model=MatchDetailResponse)
async def calculate_match(
    payload: CalculateMatchRequest,
    auth_header: Annotated[HTTPAuthorizationCredentials | None, Depends(security_bearer)] = None,
    db: Session = Depends(get_db),
):
    """
    Computes an evidence-grounded fit score between candidate profile and opportunity.
    Automatically runs Gap Analysis and Action Planning pipelines.
    """
    target_user_id = resolve_target_user_id(auth_header, payload.user_id, db)

    opp = db.query(Opportunity).filter(Opportunity.id == payload.opportunity_id).first()
    if not opp:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Opportunity ID '{payload.opportunity_id}' not found.",
        )

    profile = db.query(Profile).filter(Profile.user_id == target_user_id).first()
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User does not have an active profile. Please upload a CV first.",
        )

    # 1. Matching Engine Agent
    matcher = MatchingEngineAgent()
    match_breakdown = await matcher.run(
        input_data={"user_id": target_user_id, "opportunity_id": opp.id},
        user_id=target_user_id,
        db=db,
    )

    # 2. Gap Analysis Agent
    gap_agent = GapAnalysisAgent()
    await gap_agent.run(
        input_data={"match_id": match_breakdown.match_id},
        user_id=target_user_id,
        db=db,
    )

    # 3. Action Planner Agent
    planner = ActionPlannerAgent()
    await planner.run(
        input_data={"match_id": match_breakdown.match_id, "user_id": target_user_id},
        user_id=target_user_id,
        db=db,
    )

    # Return refreshed match record
    return get_match_detail(match_id=match_breakdown.match_id, db=db)


@router.get("/matches/{match_id}", response_model=MatchDetailResponse)
def get_match_detail(
    match_id: str,
    db: Session = Depends(get_db),
):
    """
    Retrieve full multi-dimensional match breakdown with citations,
    gap analysis, and sequential action plans.
    """
    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Match '{match_id}' not found.",
        )

    opp = match.opportunity
    gap = match.gap_analysis
    actions = match.action_plans

    evidence_items = [
        MatchEvidenceItem(
            id=e.id,
            dimension=e.dimension,
            claim=e.claim,
            score_weight=e.score_weight,
        )
        for e in match.evidence
    ]

    gap_resp = GapAnalysisResponse.model_validate(gap) if gap else None
    action_resps = [ActionPlanResponse.model_validate(a) for a in actions]

    return MatchDetailResponse(
        id=match.id,
        user_id=match.user_id,
        opportunity_id=match.opportunity_id,
        overall_score=round(match.overall_score, 2),
        research_fit=round(match.research_fit, 2),
        skill_fit=round(match.skill_fit, 2),
        eligibility_fit=round(match.eligibility_fit, 2),
        fit_scores=FitScoresSchema(
            overall=round(match.overall_score, 2),
            skill_fit=round(match.skill_fit, 2),
            research_fit=round(match.research_fit, 2),
            eligibility_fit=round(match.eligibility_fit, 2),
        ),
        location_fit=round(match.location_fit, 2),
        funding_fit=round(match.funding_fit, 2),
        timing_fit=round(match.timing_fit, 2),
        experience_fit=round(match.experience_fit, 2),
        why_matched=match.why_matched,
        why_not_matched=match.why_not_matched,
        created_at=match.created_at,
        opportunity_title=opp.title if opp else None,
        opportunity_institution=(opp.institution or opp.institution_name) if opp else None,
        opportunity_url=opp.url if opp else None,
        opportunity_type=opp.opportunity_type if opp else None,
        evidence=evidence_items,
        gap_analysis=gap_resp,
        action_plans=action_resps,
    )


@router.get("/matches/{match_id}/gaps", response_model=GapAnalysisResponse)
def get_match_gaps(
    match_id: str,
    db: Session = Depends(get_db),
):
    """Retrieve grounded gap analysis for a specific match."""
    gap = db.query(GapAnalysis).filter(GapAnalysis.match_id == match_id).first()
    if not gap:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Gap analysis for match '{match_id}' not found.",
        )
    return GapAnalysisResponse.model_validate(gap)


@router.get("/matches/{match_id}/action-plan", response_model=list[ActionPlanResponse])
def get_match_action_plan(
    match_id: str,
    db: Session = Depends(get_db),
):
    """Retrieve actionable steps for bridging gaps in a specific match."""
    actions = (
        db.query(ActionPlan)
        .filter(ActionPlan.match_id == match_id)
        .order_by(ActionPlan.created_at.asc())
        .all()
    )
    return [ActionPlanResponse.model_validate(a) for a in actions]


@router.patch("/action-plans/{plan_id}", response_model=ActionPlanResponse)
def update_action_plan_status(
    plan_id: str,
    payload: UpdateActionStatusRequest,
    db: Session = Depends(get_db),
):
    """Update execution status of an individual action plan step (e.g. COMPLETED)."""
    action = db.query(ActionPlan).filter(ActionPlan.id == plan_id).first()
    if not action:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Action plan '{plan_id}' not found.",
        )

    valid_statuses = {"PENDING", "IN_PROGRESS", "COMPLETED", "DISMISSED"}
    if payload.status.upper() not in valid_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status '{payload.status}'. Valid statuses: {sorted(valid_statuses)}",
        )

    action.status = payload.status.upper()
    db.commit()
    db.refresh(action)
    return ActionPlanResponse.model_validate(action)
