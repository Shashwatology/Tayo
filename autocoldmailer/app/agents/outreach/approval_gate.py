"""
TAYO Human Approval Gate Subsystem
Enforces non-negotiable human authorization before any external outreach action.
"""

from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy.orm import Session

from ...models import OutreachApproval, OutreachDraft
from ..base import AgentExecutionError


class UnapprovedActionBlockedError(AgentExecutionError):
    """Raised when an automated system attempts an external action without human approval."""


class HumanApprovalGate:
    """Gatekeeper ensuring no outreach can be transmitted without explicit human signoff."""

    @staticmethod
    def approve_draft(
        draft_id: str,
        reviewer_id: str,
        decision: str,  # APPROVED or REJECTED
        db: Session,
        review_notes: str | None = None,
    ) -> OutreachDraft:
        draft = db.query(OutreachDraft).filter(OutreachDraft.id == draft_id).first()
        if not draft:
            raise AgentExecutionError(f"Draft '{draft_id}' not found.")

        # Only the person the draft belongs to can sign it off.
        if draft.user_id != reviewer_id:
            raise AgentExecutionError(f"Draft '{draft_id}' not found.")

        if decision not in ["APPROVED", "REJECTED"]:
            raise ValueError(f"Invalid approval decision '{decision}'. Must be APPROVED or REJECTED.")

        draft.status = decision

        existing_approval = db.query(OutreachApproval).filter(OutreachApproval.draft_id == draft.id).first()
        if existing_approval:
            existing_approval.user_id = reviewer_id
            existing_approval.decision = decision
            existing_approval.user_notes = review_notes
            existing_approval.decided_at = datetime.now(UTC)
        else:
            approval_record = OutreachApproval(
                draft_id=draft.id,
                user_id=reviewer_id,
                decision=decision,
                user_notes=review_notes,
                decided_at=datetime.now(UTC),
            )
            db.add(approval_record)

        db.commit()
        db.refresh(draft)
        return draft

    @staticmethod
    def assert_action_permitted(draft_id: str, db: Session) -> None:
        """Verifies that the draft has been explicitly authorized by a human."""
        draft = db.query(OutreachDraft).filter(OutreachDraft.id == draft_id).first()
        if not draft:
            raise AgentExecutionError(f"Draft '{draft_id}' not found.")

        if draft.status != "APPROVED":
            raise UnapprovedActionBlockedError(
                f"External outreach blocked: Draft '{draft_id}' is in status '{draft.status}'. "
                "Human approval is mandatory before any outreach action."
            )
