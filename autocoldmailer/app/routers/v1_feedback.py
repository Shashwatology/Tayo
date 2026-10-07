"""
TAYO Beta Feedback REST API
Master Engineering Directive V15.0

Lightweight, grounded feedback collection for the 10-user beta cohort.
Enforces category validation and audit logging without leaking PII.
"""

import json
import logging
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..analytics.local_tracker import local_tracker
from ..database import get_db
from ..models import AuditLog
from ..security import decode_access_token

logger = logging.getLogger("tayo.routers.feedback")
security_bearer = HTTPBearer(auto_error=False)

router = APIRouter(prefix="/api/v1/feedback", tags=["Beta Feedback"])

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
    auth_header: Annotated[HTTPAuthorizationCredentials | None, Depends(security_bearer)] = None,
    db: Session = Depends(get_db),
):
    """Submits student qualitative feedback during the beta test."""
    cat = payload.category.lower().strip()
    if cat not in FEEDBACK_CATEGORIES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid feedback category '{payload.category}'. Allowed: {sorted(list(FEEDBACK_CATEGORIES))}",
        )

    user_id = None
    if auth_header and auth_header.credentials:
        token_data = decode_access_token(auth_header.credentials)
        if token_data:
            user_id = token_data.get("sub")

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
    limit: int = Query(50, ge=1, le=200),
    category: str | None = None,
    db: Session = Depends(get_db),
):
    """Lists recorded student feedback items for beta cohort review."""
    query = db.query(AuditLog).filter(AuditLog.entity_type == "BETA_FEEDBACK").order_by(AuditLog.created_at.desc())
    records = query.limit(limit).all()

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
