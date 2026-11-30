"""
TAYO Beta Feedback REST API
Master Engineering Directive V15.0

Lightweight, grounded feedback collection for the 10-user beta cohort.
Enforces category validation and audit logging without leaking PII.

Every route needs a valid session token. Feedback is recorded for the caller,
and a user can list only their own feedback; an operator account sees all of it.
"""

import json
import logging
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..analytics.local_tracker import local_tracker
from ..database import get_db
from ..models import AuditLog, User
from .v1_auth import get_current_user

logger = logging.getLogger("tayo.routers.feedback")

router = APIRouter(
    prefix="/api/v1/feedback",
    tags=["Beta Feedback"],
    dependencies=[Depends(get_current_user)],
)

FEEDBACK_CATEGORIES = {
    "confusing",
    "inaccurate",
    "irrelevant",
    "missing_opportunity",
    "useful",
    "highly_useful",
    "bug",
    "feature_request",
}


class SubmitFeedbackRequest(BaseModel):
    category: str = Field(..., description="Feedback category (e.g., confusing, inaccurate, useful, bug)")
    comment: str | None = Field(None, max_length=1500, description="Optional qualitative student feedback")
    rating: int | None = Field(None, ge=1, le=5, description="Optional numerical score 1 to 5")
    opportunity_id: str | None = Field(None, description="Optional opportunity ID referenced")
    context: str | None = Field("GENERAL", description="User journey context (e.g., RADAR, MATCH_DETAIL, ACTION_PLAN)")


class FeedbackItemResponse(BaseModel):
    id: str
    user_id: str | None
    category: str
    comment: str | None
    rating: int | None
    opportunity_id: str | None
    context: str | None
    created_at: datetime


@router.post("", status_code=status.HTTP_201_CREATED)
def submit_beta_feedback(
    payload: SubmitFeedbackRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Session = Depends(get_db),
):
    """Submits the caller's qualitative feedback during the beta test."""
    cat = payload.category.lower().strip()
    if cat not in FEEDBACK_CATEGORIES:
        raise HTTPException(
            status_code=422,
            detail=f"Invalid feedback category '{payload.category}'. Allowed: {sorted(list(FEEDBACK_CATEGORIES))}",
        )

    user_id = str(current_user.id)

    feedback_payload = {
        "category": cat,
        "comment": payload.comment.strip() if payload.comment else None,
        "rating": payload.rating,
        "opportunity_id": payload.opportunity_id,
        "context": payload.context or "GENERAL",
    }

    # Record via local event tracker
    local_tracker.track(
        event_name="feedback_submitted",
        user_id=user_id,
        properties=feedback_payload,
        entity_id=payload.opportunity_id,
        db=db,
    )

    # Persist as specific BETA_FEEDBACK AuditLog entry
    audit = AuditLog(
        user_id=user_id,
        action="FEEDBACK_SUBMITTED",
        entity_type="BETA_FEEDBACK",
        entity_id=payload.opportunity_id,
        payload_json=json.dumps(feedback_payload),
    )
    db.add(audit)
    db.commit()
    db.refresh(audit)

    logger.info(f"Beta feedback recorded from user '{user_id}': category='{cat}', rating={payload.rating}")

    return {
        "status": "RECORDED",
        "feedback_id": audit.id,
        "category": cat,
        "timestamp": audit.created_at.isoformat(),
    }


@router.get("", response_model=list[FeedbackItemResponse])
def list_beta_feedback(
    current_user: Annotated[User, Depends(get_current_user)],
    limit: int = Query(50, ge=1, le=200),
    category: str | None = None,
    db: Session = Depends(get_db),
):
    """
    Lists recorded feedback items. A user sees their own; an operator account
    (role ADMIN) sees every item, for beta cohort review.
    """
    query = db.query(AuditLog).filter(AuditLog.entity_type == "BETA_FEEDBACK")
    if (current_user.role or "").upper() != "ADMIN":
        query = query.filter(AuditLog.user_id == current_user.id)
    records = query.order_by(AuditLog.created_at.desc()).limit(limit).all()

    items = []
    for r in records:
        data = {}
        if r.payload_json:
            try:
                data = json.loads(r.payload_json)
            except Exception:
                pass

        if category and data.get("category", "").lower() != category.lower():
            continue

        items.append(
            FeedbackItemResponse(
                id=r.id,
                user_id=r.user_id,
                category=data.get("category", "general"),
                comment=data.get("comment"),
                rating=data.get("rating"),
                opportunity_id=data.get("opportunity_id"),
                context=data.get("context"),
                created_at=r.created_at,
            )
        )
    return items
