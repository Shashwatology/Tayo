"""
TAYO Human-in-the-Loop Outreach Review & Approval API v1
Provides endpoints for drafting customized correspondence, inspecting fact citations,
editing message bodies, and executing strict HumanApprovalGate decisions.
AUTO_SEND remains permanently locked to false.

Every route needs a valid session token. The user is always the one named by
the token: a user id sent in the query or the body is not read. A draft or a
match that belongs to another user is answered with 404.
"""

import json
import logging
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..access import owned_draft, owned_match
from ..agents.outreach.approval_gate import HumanApprovalGate
from ..agents.outreach.drafter import OutreachDraftAgent
from ..database import get_db
from ..models import OutreachApproval, OutreachDraft, User
from ..rate_limit import AI_REQUESTS, paid_call_limiter
from ..schemas import OutreachApprovalResponse, TAYOBaseSchema
from .v1_auth import get_current_user

logger = logging.getLogger("tayo.routers.outreach")

router = APIRouter(
    prefix="/api/v1/outreach",
    tags=["Outreach & Human Approval Gate"],
    dependencies=[Depends(get_current_user)],
)

VALID_APPROVAL_DECISIONS = {"APPROVED", "REJECTED"}


# ==============================================================================
# SCHEMAS
# ==============================================================================

class GenerateDraftRequest(BaseModel):
    match_id: str


class EditDraftRequest(BaseModel):
    subject: str | None = None
    body: str | None = None


class ApproveDraftRequest(BaseModel):
    decision: str = "APPROVED"  # APPROVED or REJECTED
    notes: str | None = None


class OutreachDraftDetailResponse(TAYOBaseSchema):
    id: str
    user_id: str
    match_id: str | None = None
    opportunity_id: int | None = None
    opportunity_title: str | None = None
    opportunity_institution: str | None = None
    recipient_email: str
    recipient_name: str
    subject: str
    body: str
    outreach_type: str = "PROFESSOR"
    personalization_score: float = 0.0
    factuality_score: float = 0.0
    evidence_score: float = 0.0
    citations: list[Any] = []
    evidence_used: list[str] = []
    auto_send_enforced: bool = True
    approved_by: str | None = None
    approved_at: Any = None
    status: str = "DRAFTED"
    created_at: Any = None
    approval: OutreachApprovalResponse | None = None


# ==============================================================================
# HELPERS
# ==============================================================================

def _draft_detail(d: OutreachDraft) -> OutreachDraftDetailResponse:
    """Build the full response for a draft the caller has already been shown to own."""
    match = d.match
    opp = match.opportunity if match else None

    citations = []
    if d.evidence_citations_json:
        try:
            citations = json.loads(d.evidence_citations_json)
        except Exception:
            citations = []

    approval_resp = OutreachApprovalResponse.model_validate(d.approval) if d.approval else None
    review = d.approval if d.approval and d.approval.decision in VALID_APPROVAL_DECISIONS else None

    return OutreachDraftDetailResponse(
        id=d.id,
        user_id=d.user_id,
        match_id=d.match_id,
        opportunity_id=opp.id if opp else None,
        opportunity_title=opp.title if opp else None,
        opportunity_institution=(opp.institution or opp.institution_name) if opp else None,
        recipient_email=d.recipient_email,
        recipient_name=d.recipient_name,
        subject=d.subject,
        body=d.body,
        outreach_type=d.outreach_type,
        personalization_score=round(d.personalization_score, 2),
        factuality_score=round(d.factuality_score, 2),
        evidence_score=round(d.evidence_score, 2),
        citations=citations,
        evidence_used=[c if isinstance(c, str) else str(c.get("claim", c)) for c in citations],
        auto_send_enforced=True,
        approved_by=review.user_id if review else None,
        approved_at=(review.decided_at or review.created_at) if review else None,
        status=d.status,
        created_at=d.created_at,
        approval=approval_resp,
    )


# ==============================================================================
# ENDPOINTS
# ==============================================================================

@router.get("/drafts", response_model=list[OutreachDraftDetailResponse])
def list_outreach_drafts(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Session = Depends(get_db),
):
    """
    List the caller's outreach drafts pending human review or already approved/rejected.
    """
    drafts = (
        db.query(OutreachDraft)
        .filter(OutreachDraft.user_id == current_user.id)
        .order_by(OutreachDraft.created_at.desc())
        .all()
    )
    return [_draft_detail(d) for d in drafts]


@router.post("/drafts/generate", response_model=OutreachDraftDetailResponse, status_code=status.HTTP_201_CREATED)
async def generate_outreach_draft(
    payload: GenerateDraftRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Session = Depends(get_db),
):
    """
    Generates a personalized, evidence-grounded outreach draft for one of the caller's matches.
    The resulting draft is locked in 'DRAFTED' status awaiting explicit operator approval.
    """
    # Only the owner of the match may draft from it.
    match = owned_match(db, payload.match_id, current_user)
    match_id = str(match.id)
    target_user_id = str(current_user.id)

    # Drafting can call a language model: count it against the caller's allowance.
    paid_call_limiter.enforce(db, current_user, AI_REQUESTS, "outreach_draft_generate")

    drafter = OutreachDraftAgent()
    draft_res = await drafter.run(
        input_data={"match_id": match_id, "user_id": target_user_id},
        user_id=target_user_id,
        db=db,
    )

    return _draft_detail(owned_draft(db, draft_res.draft_id, current_user))


@router.get("/drafts/{draft_id}", response_model=OutreachDraftDetailResponse)
def get_outreach_draft_detail(
    draft_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Session = Depends(get_db),
):
    """Retrieve one of the caller's outreach drafts with grounded citations and approval record."""
    return _draft_detail(owned_draft(db, draft_id, current_user))


@router.patch("/drafts/{draft_id}", response_model=OutreachDraftDetailResponse)
def edit_outreach_draft(
    draft_id: str,
    payload: EditDraftRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Session = Depends(get_db),
):
    """
    Allows the owner to edit an outreach draft subject or body before submission to approval gate.
    """
    draft = owned_draft(db, draft_id, current_user)

    changes = {
        getattr(OutreachDraft, field): value.strip()
        for field, value in payload.model_dump(exclude_none=True).items()
    }
    if changes:
        changed = db.query(OutreachDraft).filter(
            OutreachDraft.id == draft.id,
            OutreachDraft.user_id == current_user.id,
            or_(*(column != value for column, value in changes.items())),
        ).update({**changes, OutreachDraft.status: "DRAFTED"})
        if changed:
            db.query(OutreachApproval).filter(
                OutreachApproval.draft_id == draft.id,
                OutreachApproval.decision.in_(VALID_APPROVAL_DECISIONS),
            ).update({OutreachApproval.decision: "MODIFIED", OutreachApproval.decided_at: None})
        db.commit()
        db.refresh(draft)
    return _draft_detail(draft)


@router.post("/drafts/{draft_id}/approve", response_model=OutreachDraftDetailResponse)
def approve_outreach_draft(
    draft_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    payload: ApproveDraftRequest | None = None,
    db: Session = Depends(get_db),
):
    """
    Mandatory Human Approval Gate execution.
    Only the owner of the draft can approve or reject it. AUTO_SEND=false remains permanently locked.
    """
    draft = owned_draft(db, draft_id, current_user)

    reviewer_id = str(current_user.id)
    decision = payload.decision.upper() if payload and payload.decision else "APPROVED"
    if decision not in VALID_APPROVAL_DECISIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid decision '{payload.decision if payload else decision}'. Valid decisions: {sorted(VALID_APPROVAL_DECISIONS)}",
        )
    notes = payload.notes if payload else "Approved by user via TAYO Human Approval Gate."

    gate = HumanApprovalGate()
    gate.approve_draft(
        draft_id=draft.id,
        reviewer_id=reviewer_id,
        decision=decision,
        review_notes=notes,
        db=db,
    )

    db.refresh(draft)
    logger.info(f"Draft '{draft.id}' decision '{decision}' recorded by reviewer '{reviewer_id}'. AUTO_SEND=false enforced.")
    return _draft_detail(draft)
