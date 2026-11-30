"""
TAYO Real-World Application Outcome Tracking REST API
Master Engineering Directive V16.0

Allows authenticated students to record and monitor tangible career milestones:
APPLIED, INTERVIEW, OFFER, REJECTED, NO_REPLY.
Enforces strict category validation, audit logs, and local event tracking.
"""

import json
import logging
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..access import visible_opportunity
from ..analytics.local_tracker import local_tracker
from ..database import get_db
from ..models import ApplicationOutcome, AuditLog, User
from ..schemas import ApplicationOutcomeCreate, ApplicationOutcomeResponse
from .v1_auth import get_current_user

logger = logging.getLogger("tayo.routers.outcomes")

router = APIRouter(
    prefix="/api/v1/outcomes",
    tags=["Outcome Intelligence"],
    dependencies=[Depends(get_current_user)],
)

VALID_OUTCOME_STATUSES = {
    "APPLIED",
    "INTERVIEW",
    "OFFER",
    "REJECTED",
    "NO_REPLY",
}


@router.post("", response_model=ApplicationOutcomeResponse, status_code=status.HTTP_201_CREATED)
def record_application_outcome(
    payload: ApplicationOutcomeCreate,
    user: Annotated[User, Depends(get_current_user)],
    db: Session = Depends(get_db),
):
    """
    Records a tangible, verified real-world outcome reported by a student.
    Enforces valid statuses: APPLIED, INTERVIEW, OFFER, REJECTED, NO_REPLY.
    """
    norm_status = payload.outcome_status.strip().upper()
    if norm_status not in VALID_OUTCOME_STATUSES:
        raise HTTPException(
            status_code=422,
            detail=f"Invalid outcome status '{payload.outcome_status}'. Must be one of: {sorted(list(VALID_OUTCOME_STATUSES))}",
        )

    # Optional: fill in the organization and role from an opportunity the caller may see.
    # An opportunity that belongs to another user answers 404, like one that does not exist.
    org_name = payload.organization_name
    role_title = payload.role_title
    if payload.opportunity_id:
        opp = visible_opportunity(db, payload.opportunity_id, user)
        org_name = org_name or opp.institution or opp.institution_name
        role_title = role_title or opp.title

    now = datetime.now(UTC)
    outcome = ApplicationOutcome(
        user_id=user.id,
        opportunity_id=payload.opportunity_id,
        outcome_status=norm_status,
        organization_name=org_name,
        role_title=role_title,
        notes=payload.notes,
        applied_at=payload.applied_at or now,
    )
    db.add(outcome)
    db.flush()

    # Track in local product analytics (metadata only, zero secrets)
    local_tracker.track_event(
        event_name="outcome_recorded",
        user_id=user.id,
        properties={
            "outcome_status": norm_status,
            "opportunity_id": payload.opportunity_id,
            "has_notes": bool(payload.notes),
        },
    )

    # Record security audit log
    audit_entry = AuditLog(
        user_id=user.id,
        action="RECORD_APPLICATION_OUTCOME",
        entity_type="APPLICATION_OUTCOME",
        entity_id=outcome.id,
        payload_json=json.dumps({
            "outcome_status": norm_status,
            "opportunity_id": payload.opportunity_id,
        }),
    )
    db.add(audit_entry)
    db.commit()
    db.refresh(outcome)

    logger.info(f"Outcome '{norm_status}' recorded for user '{user.id}' on opportunity {payload.opportunity_id}.")
    return outcome


@router.get("", response_model=list[ApplicationOutcomeResponse])
def list_application_outcomes(
    user: Annotated[User, Depends(get_current_user)],
    status_filter: str | None = Query(None, description="Optional filter by status"),
    db: Session = Depends(get_db),
):
    """
    Returns application outcome records for the authenticated user.
    """
    query = db.query(ApplicationOutcome).filter(ApplicationOutcome.user_id == user.id)
    if status_filter:
        norm_filter = status_filter.strip().upper()
        query = query.filter(ApplicationOutcome.outcome_status == norm_filter)

    return query.order_by(ApplicationOutcome.created_at.desc()).all()
