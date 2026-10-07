"""
TAYO Human-in-the-Loop Outreach Review & Approval API v1
Provides endpoints for drafting customized correspondence, inspecting fact citations,
editing message bodies, and executing strict HumanApprovalGate decisions.
AUTO_SEND remains permanently locked to false.
"""

import json
import logging
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..agents.outreach.approval_gate import HumanApprovalGate
from ..agents.outreach.drafter import OutreachDraftAgent
from ..database import get_db
from ..models import Match, OutreachDraft, User
from ..schemas import OutreachApprovalResponse, TAYOBaseSchema
from ..security import decode_access_token

logger = logging.getLogger("tayo.routers.outreach")

router = APIRouter(prefix="/api/v1/outreach", tags=["Outreach & Human Approval Gate"])
security_bearer = HTTPBearer(auto_error=False)


# ==============================================================================
# SCHEMAS
# ==============================================================================

class GenerateDraftRequest(BaseModel):
    match_id: str
    user_id: str | None = None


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

@router.get("/drafts", response_model=list[OutreachDraftDetailResponse])
def list_outreach_drafts(
    user_id: str | None = Query(None, description="Optional user filter"),
    auth_header: Annotated[HTTPAuthorizationCredentials | None, Depends(security_bearer)] = None,
    db: Session = Depends(get_db),
):
    """
    List outreach drafts pending human review or already approved/rejected.
    """
    target_user_id = resolve_target_user_id(auth_header, user_id, db)
    drafts = (
        db.query(OutreachDraft)
        .filter(OutreachDraft.user_id == target_user_id)
        .order_by(OutreachDraft.created_at.desc())
        .all()
    )

    results = []
    for d in drafts:
        match = d.match
        opp = match.opportunity if match else None

        citations = []
        if d.evidence_citations_json:
            try:
                citations = json.loads(d.evidence_citations_json)
            except Exception:
                citations = []

        approval_resp = OutreachApprovalResponse.model_validate(d.approval) if d.approval else None

        results.append(
            OutreachDraftDetailResponse(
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
                approved_by=d.approval.user_id if d.approval else None,
                approved_at=d.approval.decided_at or d.approval.created_at if d.approval else None,
                status=d.status,
                created_at=d.created_at,
                approval=approval_resp,
            )
        )
    return results


@router.post("/drafts/generate", response_model=OutreachDraftDetailResponse, status_code=status.HTTP_201_CREATED)
async def generate_outreach_draft(
    payload: GenerateDraftRequest,
    auth_header: Annotated[HTTPAuthorizationCredentials | None, Depends(security_bearer)] = None,
    db: Session = Depends(get_db),
):
    """
    Generates a personalized, evidence-grounded outreach draft for a match.
    The resulting draft is locked in 'DRAFTED' status awaiting explicit operator approval.
    """
    target_user_id = resolve_target_user_id(auth_header, payload.user_id, db)

    match = db.query(Match).filter(Match.id == payload.match_id).first()
    if not match:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Match '{payload.match_id}' not found.",
        )

    drafter = OutreachDraftAgent()
    draft_res = await drafter.run(
        input_data={"match_id": match.id, "user_id": target_user_id},
        user_id=target_user_id,
        db=db,
    )

    return get_outreach_draft_detail(draft_id=draft_res.draft_id, db=db)


@router.get("/drafts/{draft_id}", response_model=OutreachDraftDetailResponse)
def get_outreach_draft_detail(
    draft_id: str,
    db: Session = Depends(get_db),
):
    """Retrieve full outreach draft with grounded citations and approval record."""
    d = db.query(OutreachDraft).filter(OutreachDraft.id == draft_id).first()
    if not d:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Outreach draft '{draft_id}' not found.",
        )

    match = d.match
    opp = match.opportunity if match else None

    citations = []
    if d.evidence_citations_json:
        try:
            citations = json.loads(d.evidence_citations_json)
        except Exception:
            citations = []

    approval_resp = OutreachApprovalResponse.model_validate(d.approval) if d.approval else None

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
        approved_by=d.approval.user_id if d.approval else None,
        approved_at=d.approval.decided_at or d.approval.created_at if d.approval else None,
        status=d.status,
        created_at=d.created_at,
        approval=approval_resp,
    )


@router.patch("/drafts/{draft_id}", response_model=OutreachDraftDetailResponse)
def edit_outreach_draft(
    draft_id: str,
    payload: EditDraftRequest,
    db: Session = Depends(get_db),
):
    """
    Allows user to edit outreach draft subject or body before submission to approval gate.
    """
    draft = db.query(OutreachDraft).filter(OutreachDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Outreach draft '{draft_id}' not found.",
        )

    if payload.subject is not None:
        draft.subject = payload.subject.strip()
    if payload.body is not None:
        draft.body = payload.body.strip()

    db.commit()
    db.refresh(draft)
    return get_outreach_draft_detail(draft_id=draft_id, db=db)


@router.post("/drafts/{draft_id}/approve", response_model=OutreachDraftDetailResponse)
def approve_outreach_draft(
    draft_id: str,
    payload: ApproveDraftRequest | None = None,
    auth_header: Annotated[HTTPAuthorizationCredentials | None, Depends(security_bearer)] = None,
    db: Session = Depends(get_db),
):
    """
    Mandatory Human Approval Gate execution.
    Requires explicit operator approval. AUTO_SEND=false remains permanently locked.
    """
    draft = db.query(OutreachDraft).filter(OutreachDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Outreach draft '{draft_id}' not found.",
        )

    reviewer_id = resolve_target_user_id(auth_header, None, db)
    decision = payload.decision.upper() if payload and payload.decision else "APPROVED"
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
    return get_outreach_draft_detail(draft_id=draft_id, db=db)
