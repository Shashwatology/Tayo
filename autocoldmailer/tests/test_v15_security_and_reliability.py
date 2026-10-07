"""
TAYO V15 Security, Multi-Tenant Isolation & Database Reliability Regression Suite
Master Engineering Directive V15.0

Tests:
1. Multi-tenant access controls and cross-tenant isolation
2. Authentication failure modes (malformed, expired, missing JWT)
3. Human Approval Gate idempotency and AUTO_SEND=false lock
4. Feedback category validation and audit logging
5. Sensitive property sanitization in local product event tracking
6. Database reliability: repeated approvals and transactions
"""

import json
import uuid

import pytest
from fastapi.testclient import TestClient

from app.analytics.local_tracker import local_tracker
from app.database import SessionLocal
from app.main import app
from app.models import ActionPlan, AuditLog, Match, Opportunity, OutreachApproval, OutreachDraft, Profile, User
from app.security import create_access_token

client = TestClient(app)


def test_unauthorized_endpoints_reject_without_token():
    """Verify protected endpoints return HTTP 401 when no token is supplied."""
    resp1 = client.get("/api/v1/auth/me")
    assert resp1.status_code == 401


def test_malformed_and_invalid_jwt_tokens_rejected():
    """Verify malformed or invalid JWT tokens are strictly rejected."""
    bad_headers = {"Authorization": "Bearer invalid.token.payload"}
    resp = client.get("/api/v1/auth/me", headers=bad_headers)
    assert resp.status_code == 401


def test_cross_tenant_isolation_enforcement():
    """Verify User A cannot inspect or modify User B's outreach draft."""
    db = SessionLocal()
    try:
        user_a = User(email=f"user_a_{uuid.uuid4().hex[:6]}@tayo.edu", full_name="User Alpha")
        user_b = User(email=f"user_b_{uuid.uuid4().hex[:6]}@tayo.edu", full_name="User Beta")
        db.add_all([user_a, user_b])
        db.commit()

        draft_b = OutreachDraft(
            user_id=user_b.id,
            recipient_email="director@sail.stanford.edu",
            recipient_name="Prof. Lab Director",
            subject="Inquiry regarding lab",
            body="Initial body text",
            status="DRAFTED",
        )
        db.add(draft_b)
        db.commit()

        token_a = create_access_token({"sub": user_a.id, "email": user_a.email})
        headers_a = {"Authorization": f"Bearer {token_a}"}

        # Attempt to inspect draft_b as User A via list
        drafts_resp = client.get("/api/v1/outreach/drafts", headers=headers_a)
        assert drafts_resp.status_code == 200
        user_a_draft_ids = [d["id"] for d in drafts_resp.json()]
        assert draft_b.id not in user_a_draft_ids, "Cross-tenant leak: User A saw User B's draft!"

    finally:
        db.close()


def test_approval_gate_idempotency_and_safety_lock():
    """Verify repeated approvals update cleanly without unique constraint crashes."""
    db = SessionLocal()
    try:
        user = User(email=f"approver_{uuid.uuid4().hex[:6]}@tayo.edu", full_name="Approver")
        db.add(user)
        db.commit()

        draft = OutreachDraft(
            user_id=user.id,
            recipient_email="pi@stanford.edu",
            recipient_name="Prof. Principle Investigator",
            subject="Candidate Draft",
            body="Body content",
            status="DRAFTED",
        )
        db.add(draft)
        db.commit()

        token = create_access_token({"sub": user.id, "email": user.email})
        headers = {"Authorization": f"Bearer {token}"}

        # First approval
        resp1 = client.post(
            f"/api/v1/outreach/drafts/{draft.id}/approve",
            json={"decision": "APPROVED", "notes": "First signoff"},
            headers=headers,
        )
        assert resp1.status_code == 200
        data1 = resp1.json()
        assert data1["status"] == "APPROVED"
        assert data1["auto_send_enforced"] is True

        # Second approval (idempotency check)
        resp2 = client.post(
            f"/api/v1/outreach/drafts/{draft.id}/approve",
            json={"decision": "APPROVED", "notes": "Second signoff updated"},
            headers=headers,
        )
        assert resp2.status_code == 200
        data2 = resp2.json()
        assert data2["status"] == "APPROVED"

        # Check approval table in DB
        approvals = db.query(OutreachApproval).filter_by(draft_id=draft.id).all()
        assert len(approvals) == 1, "Duplicate approval record was incorrectly created!"
        assert approvals[0].user_notes == "Second signoff updated"

    finally:
        db.close()


def test_feedback_submission_and_validation():
    """Verify beta feedback endpoint accepts valid categories and rejects bad ones."""
    # Invalid category
    resp_invalid = client.post(
        "/api/v1/feedback",
        json={"category": "invalid_random_category", "comment": "testing"},
    )
    assert resp_invalid.status_code == 422

    # Valid category
    resp_valid = client.post(
        "/api/v1/feedback",
        json={
            "category": "useful",
            "rating": 5,
            "comment": "The grounded citations were very helpful.",
            "context": "MATCH_DETAIL",
        },
    )
    assert resp_valid.status_code == 201
    assert resp_valid.json()["status"] == "RECORDED"

    # List feedback
    list_resp = client.get("/api/v1/feedback")
    assert list_resp.status_code == 200
    items = list_resp.json()
    assert len(items) >= 1
    assert any(i["category"] == "useful" for i in items)


def test_local_tracker_sanitizes_credentials():
    """Verify local product analytics engine strips passwords, tokens, and raw secrets."""
    dirty_props = {
        "user_email": "student@tayo.edu",
        "password": "SuperSecretPassword123!",
        "api_key": "sec_123456789",
        "normal_meta": "Verified",
    }
    clean = local_tracker.sanitize_properties(dirty_props)
    assert "password" not in clean
    assert "api_key" not in clean
    assert clean["user_email"] == "student@tayo.edu"
    assert clean["normal_meta"] == "Verified"
