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
        if decision not in ["APPROVED", "REJECTED"]:
            raise ValueError(f"Invalid approval decision '{decision}'. Must be APPROVED or REJECTED.")

        # Lock the draft row before reading or writing its review, even on a repeated decision.
        draft_query = db.query(OutreachDraft).filter(
            OutreachDraft.id == draft_id, OutreachDraft.user_id == reviewer_id
        )
        if not draft_query.update({OutreachDraft.status: decision}):
            raise AgentExecutionError(f"Draft '{draft_id}' not found.")

        existing_approval = db.query(OutreachApproval).filter(OutreachApproval.draft_id == draft_id).first()
        if existing_approval:
            existing_approval.user_id = reviewer_id
            existing_approval.decision = decision
            existing_approval.user_notes = review_notes
            existing_approval.decided_at = datetime.now(UTC)
        else:
            approval_record = OutreachApproval(
                draft_id=draft_id,
                user_id=reviewer_id,
                decision=decision,
                user_notes=review_notes,
                decided_at=datetime.now(UTC),
            )
            db.add(approval_record)

        db.commit()
        return draft_query.one()

    @staticmethod
    def assert_action_permitted(draft_id: str, db: Session) -> None:
        """Verifies that the draft has been explicitly authorized by a human."""
        draft = db.query(OutreachDraft).filter(OutreachDraft.id == draft_id).first()
        if not draft:
            raise AgentExecutionError(f"Draft '{draft_id}' not found.")

        approval = draft.approval
        if (
            draft.status != "APPROVED"
            or not approval
            or approval.decision != "APPROVED"
            or approval.user_id != draft.user_id
        ):
            raise UnapprovedActionBlockedError(
                f"External outreach blocked: Draft '{draft_id}' is in status '{draft.status}'. "
                "Human approval is mandatory before any outreach action."
            )
