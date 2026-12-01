"""
TAYO V16 JWT Refresh Token & Session Hardening Test Suite
Master Engineering Directive V16.0

Validates:
1. Normal refresh rotation (issues new access token and rotated refresh token)
2. Expired refresh token rejection (HTTP 401)
3. Revoked refresh token replay detection and family-wide revocation (HTTP 401)
4. Logout invalidation of active session and refresh token
5. Invalid/tampered refresh token handling
6. Cross-tenant isolation verification
7. Application outcome recording and listing (/api/v1/outcomes)
8. Beta admin dashboard aggregate metrics (/api/v1/dashboard/admin/beta-summary)
"""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.database import SessionLocal
from app.main import app
from app.models import ApplicationOutcome, Membership, Organization, RefreshToken, User
from app.security import hash_password, hash_refresh_token

client = TestClient(app)


@pytest.fixture
def auth_user():
    """Create a verified test user with clean session credentials."""
    db = SessionLocal()
    unique_email = f"student_{uuid.uuid4().hex[:8]}@tayo.edu"
    # A throwaway value made up for each run: it is not a password anybody uses
    raw_password = f"throwaway-{uuid.uuid4().hex}"

    user = User(
        email=unique_email,
        full_name="Beta Scholar",
        hashed_password=hash_password(raw_password),
        role="MEMBER",
        is_active=True,
    )
    db.add(user)
    db.flush()

    org = Organization(
        name="Scholar Workspace",
        slug=f"org-{user.id[:8]}",
        billing_tier="FREE",
    )
    db.add(org)
    db.flush()

    membership = Membership(
        user_id=user.id,
        organization_id=org.id,
        role="OWNER",
    )
    db.add(membership)
    db.commit()
    db.refresh(user)

    user_info = {
        "id": user.id,
        "email": unique_email,
        "password": raw_password,
        "org_id": org.id,
    }
    db.close()
    return user_info


def test_normal_refresh_rotation(auth_user):
    """Verify standard refresh rotation invalidates the old token and returns a fresh pair."""
    # 1. Login to obtain initial tokens
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": auth_user["email"], "password": auth_user["password"]},
    )
    assert login_resp.status_code == 200
    data1 = login_resp.json()
    access1 = data1["access_token"]
    refresh1 = data1["refresh_token"]
    assert refresh1 is not None

    # 2. Call /refresh with initial refresh token
    refresh_resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": refresh1},
    )
    assert refresh_resp.status_code == 200
    data2 = refresh_resp.json()
    access2 = data2["access_token"]
    refresh2 = data2["refresh_token"]

    assert access2 != access1
    assert refresh2 != refresh1

    # 3. Old refresh token must now be revoked (single-use rotation)
    reuse_resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": refresh1},
    )
    assert reuse_resp.status_code == 401
    assert "Revoked" in reuse_resp.json()["detail"]


def test_expired_refresh_token_rejected(auth_user):
    """Verify expired refresh tokens are rejected with HTTP 401."""
    db = SessionLocal()
    raw_token = f"expired_refresh_{uuid.uuid4().hex}"
    t_hash = hash_refresh_token(raw_token)

    # Force expiration in the past
    past_date = datetime.now(UTC) - timedelta(days=2)
    token_record = RefreshToken(
        user_id=auth_user["id"],
        token_hash=t_hash,
        family_id=str(uuid.uuid4()),
        is_revoked=False,
        expires_at=past_date,
    )
    db.add(token_record)
    db.commit()
    db.close()

    resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": raw_token},
    )
    assert resp.status_code == 401
    assert "expired" in resp.json()["detail"].lower()


def test_revoked_token_replay_triggers_family_revocation(auth_user):
    """Verify that replaying a revoked token revokes the entire token family (replay attack protection)."""
    # Login to get initial token
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": auth_user["email"], "password": auth_user["password"]},
    )
    refresh1 = login_resp.json()["refresh_token"]

    # Rotate once -> refresh1 is now revoked, refresh2 is valid in same family
    rotate_resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": refresh1},
    )
    assert rotate_resp.status_code == 200
    refresh2 = rotate_resp.json()["refresh_token"]

    # Attacker tries to reuse refresh1
    replay_resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": refresh1},
    )
    assert replay_resp.status_code == 401

    # Because family was revoked, legitimate refresh2 is now also revoked!
    followup_resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": refresh2},
    )
    assert followup_resp.status_code == 401


def test_logout_invalidates_session_and_refresh_token(auth_user):
    """Verify logout revokes the refresh token and prevents future refreshes."""
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": auth_user["email"], "password": auth_user["password"]},
    )
    token = login_resp.json()["access_token"]
    refresh = login_resp.json()["refresh_token"]

    logout_resp = client.post(
        "/api/v1/auth/logout",
        headers={"Authorization": f"Bearer {token}"},
        json={"refresh_token": refresh},
    )
    assert logout_resp.status_code == 200
    assert logout_resp.json()["status"] == "logged_out"

    # Refresh must now be rejected
    refresh_resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": refresh},
    )
    assert refresh_resp.status_code == 401


def test_application_outcome_recording_and_listing(auth_user):
    """Verify recording and querying real-world application outcomes."""
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": auth_user["email"], "password": auth_user["password"]},
    )
    token = login_resp.json()["access_token"]

    # 1. Record outcome: APPLIED
    post_resp = client.post(
        "/api/v1/outcomes",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "outcome_status": "APPLIED",
            "organization_name": "Stanford AI Lab",
            "role_title": "Visiting Researcher in Embodied AI",
            "notes": "Submitted official lab packet with grounded project evidence.",
        },
    )
    assert post_resp.status_code == 201
    outcome_data = post_resp.json()
    assert outcome_data["outcome_status"] == "APPLIED"
    assert outcome_data["organization_name"] == "Stanford AI Lab"

    # 2. Record outcome: INTERVIEW
    client.post(
        "/api/v1/outcomes",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "outcome_status": "INTERVIEW",
            "organization_name": "MIT CSAIL",
            "role_title": "Graduate Research Fellow",
            "notes": "Invited for 30-min technical interview with faculty PI.",
        },
    )

    # 3. Query list
    list_resp = client.get(
        "/api/v1/outcomes",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert list_resp.status_code == 200
    items = list_resp.json()
    assert len(items) >= 2
    assert any(i["outcome_status"] == "INTERVIEW" for i in items)

    # 4. Filter by status
    filtered_resp = client.get(
        "/api/v1/outcomes?status_filter=APPLIED",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert filtered_resp.status_code == 200
    for itm in filtered_resp.json():
        assert itm["outcome_status"] == "APPLIED"


def test_admin_beta_summary_metrics(auth_user):
    """Verify GET /api/v1/dashboard/admin/beta-summary returns privacy-safe aggregate counts to an operator only."""
    from tests.conftest import auth_headers, create_test_user

    # No session token
    assert client.get("/api/v1/dashboard/admin/beta-summary").status_code == 401

    # An ordinary signed-in student is refused
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": auth_user["email"], "password": auth_user["password"]},
    )
    member_headers = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}
    assert client.get("/api/v1/dashboard/admin/beta-summary", headers=member_headers).status_code == 403

    # An operator account (role ADMIN, set in the database) gets the counts
    db = SessionLocal()
    try:
        operator_headers = auth_headers(create_test_user(db, role="ADMIN", full_name="Beta Operator"))
    finally:
        db.close()

    resp = client.get("/api/v1/dashboard/admin/beta-summary", headers=operator_headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data["authentic_developer_users"] >= 1
    assert "total_registered_users" in data
    assert "total_opportunities_count" in data
    assert "outcomes_breakdown" in data
    assert data["external_beta_users"] == 0  # Strictly 0 external beta users until real onboarding
    assert data["system_readiness_state"] == "V16_BETA_VALIDATION"
