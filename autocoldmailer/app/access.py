"""
TAYO ownership and visibility rules.

Every router asks this module who may see what, so the rule is written once:

- a match, an action plan and an outreach draft belong to exactly one user;
- an opportunity is either part of the shared catalog (it has no workspace:
  it was collected from public sources by the service itself) or it belongs
  to the workspace of the user whose search found it.

A row that belongs to somebody else is answered with 404, the same answer as
for a row that does not exist, so its existence is not revealed.
"""

from collections.abc import Sequence
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import false, or_
from sqlalchemy.orm import Session

from .models import ActionPlan, Match, Membership, Opportunity, Organization, OutreachDraft, User


def _not_found(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)


# ==============================================================================
# ROWS THAT BELONG TO ONE USER
# ==============================================================================

def owned_match(db: Session, match_id: str, user: User) -> Match:
    """Return the caller's match, or answer 404."""
    match = db.query(Match).filter(Match.id == match_id, Match.user_id == user.id).first()
    if not match:
        raise _not_found(f"Match '{match_id}' not found.")
    return match


def owned_action_plan(db: Session, plan_id: str, user: User) -> ActionPlan:
    """Return the caller's action plan step, or answer 404."""
    plan = db.query(ActionPlan).filter(ActionPlan.id == plan_id, ActionPlan.user_id == user.id).first()
    if not plan:
        raise _not_found(f"Action plan '{plan_id}' not found.")
    return plan


def owned_draft(db: Session, draft_id: str, user: User) -> OutreachDraft:
    """Return the caller's outreach draft, or answer 404."""
    draft = db.query(OutreachDraft).filter(OutreachDraft.id == draft_id, OutreachDraft.user_id == user.id).first()
    if not draft:
        raise _not_found(f"Outreach draft '{draft_id}' not found.")
    return draft


# ==============================================================================
# WORKSPACES
# ==============================================================================

def user_organization_ids(db: Session, user: User) -> list[str]:
    """Identifiers of the workspaces the user is a member of."""
    rows: list[Any] = db.query(Membership.organization_id).filter(Membership.user_id == user.id).all()
    return [str(row[0]) for row in rows]


def primary_organization_id(db: Session, user: User) -> str | None:
    """The user's own workspace: the first one they joined (created at signup)."""
    membership = (
        db.query(Membership)
        .filter(Membership.user_id == user.id)
        .order_by(Membership.created_at.asc(), Membership.id.asc())
        .first()
    )
    return str(membership.organization_id) if membership else None


def create_personal_organization(db: Session, user: User) -> Organization:
    """
    Create the user's own workspace and make them its owner.
    The caller commits. Used at signup, and for an older account that has none.
    """
    slug = f"org-{user.id[:8]}"
    if db.query(Organization.id).filter(Organization.slug == slug).first():
        slug = f"org-{user.id}"

    organization = Organization(
        name=f"{user.full_name}'s Workspace",
        slug=slug,
        billing_tier="FREE",
    )
    db.add(organization)
    db.flush()

    db.add(Membership(user_id=user.id, organization_id=organization.id, role="OWNER"))
    db.flush()
    return organization


def ensure_personal_organization(db: Session, user: User) -> str:
    """Identifier of the user's own workspace, creating it for an account that has none."""
    existing = primary_organization_id(db, user)
    if existing:
        return existing
    organization = create_personal_organization(db, user)
    db.commit()
    return str(organization.id)


# ==============================================================================
# OPPORTUNITIES
# ==============================================================================

def opportunity_scope(organization_ids: Sequence[str | None]):
    """
    Filter for opportunities inside the given workspaces.
    None in the list stands for the shared catalog.
    """
    clauses: list[Any] = []
    if any(org_id is None for org_id in organization_ids):
        clauses.append(Opportunity.organization_id.is_(None))
    named = [org_id for org_id in organization_ids if org_id is not None]
    if named:
        clauses.append(Opportunity.organization_id.in_(named))
    if not clauses:
        return false()
    return or_(*clauses)


def visible_opportunity_filter(db: Session, user: User):
    """Filter for the opportunities the user may see: the shared catalog and their own."""
    return opportunity_scope([None, *user_organization_ids(db, user)])


def visible_opportunity(db: Session, identifier: int | str, user: User) -> Opportunity:
    """Return an opportunity the caller may see, by integer id or by UUID, or answer 404."""
    scope = visible_opportunity_filter(db, user)
    ident = str(identifier).strip()

    opportunity = None
    if ident.isascii() and ident.isdigit() and len(ident) <= 18:
        opportunity = db.query(Opportunity).filter(Opportunity.id == int(ident), scope).first()
    if opportunity is None:
        opportunity = db.query(Opportunity).filter(Opportunity.uuid == ident, scope).first()
    if opportunity is None:
        raise _not_found(f"Opportunity with identifier '{ident}' not found.")
    return opportunity
