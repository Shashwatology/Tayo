"""
TAYO Authentication & Multi-Tenant Isolation Test Suite
Master Engineering Directive V7.0 Section 26
Verifies:
- Salted PBKDF2 password hashing (600,000 iterations)
- Constant-time verification & tamper rejection
- JWT session creation & signature verification
- User signup, duplicate prevention, and default organization assignment
- User login with correct and incorrect credentials
- Protected endpoint token enforcement
- Strict tenant boundary isolation (User A cannot access User B's tenant)
"""

import pytest
from fastapi.testclient import TestClient

from app.database import get_db
from app.main import app
from app.models import Membership, Organization, User
from app.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)


@pytest.fixture
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    test_client = TestClient(app)
    yield test_client
    app.dependency_overrides.clear()


# ==============================================================================
# 1. CRYPTOGRAPHIC SECURITY TESTS
# ==============================================================================

def test_pbkdf2_password_hashing():
    password = "SuperSecretPassword2026!"
    hashed = hash_password(password)

    # Must follow standard format pbkdf2_sha256$iterations$salt$hash
    assert hashed.startswith("pbkdf2_sha256$600000$")
    parts = hashed.split("$")
    assert len(parts) == 4
    assert len(parts[2]) == 32  # 16-byte salt in hex

    # Verify matching password
    assert verify_password(password, hashed) is True

    # Rejection of incorrect password
    assert verify_password("WrongPassword123", hashed) is False

    # Rejection of empty or corrupted hash
    assert verify_password(password, "") is False
    assert verify_password(password, "corrupted_hash") is False


def test_jwt_token_lifecycle():
    payload = {"sub": "user-12345", "role": "RESEARCHER"}
    token = create_access_token(payload)
    assert isinstance(token, str)
    assert len(token.split(".")) == 3

    decoded = decode_access_token(token)
    assert decoded is not None
    assert decoded["sub"] == "user-12345"
    assert decoded["role"] == "RESEARCHER"
    assert "exp" in decoded

    # Tampered token rejection
    tampered_token = token[:-4] + "ABCD"
    assert decode_access_token(tampered_token) is None


# ==============================================================================
# 2. SIGNUP & LOGIN API TESTS
# ==============================================================================

def test_user_signup_and_default_tenant(client: TestClient):
    signup_payload = {
        "email": "dr.vance@stanford.edu",
        "full_name": "Dr. Vance",
        "password": "VanceResearchPass2026!",
        "role": "ADMIN",
    }
    response = client.post("/api/v1/auth/signup", json=signup_payload)
    assert response.status_code == 201
    data = response.json()

    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "dr.vance@stanford.edu"
    assert data["user"]["full_name"] == "Dr. Vance"
    assert data["user"]["role"] == "MEMBER"
    assert data["organization_id"] is not None

    # Test duplicate signup prevention
    dup_response = client.post("/api/v1/auth/signup", json=signup_payload)
    assert dup_response.status_code == 409


def test_user_login_success_and_failure(client: TestClient):
    signup_payload = {
        "email": "student@mit.edu",
        "full_name": "MIT Student",
        "password": "CorrectPassword123!",
    }
    client.post("/api/v1/auth/signup", json=signup_payload)

    # Login with wrong password
    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "student@mit.edu", "password": "WrongPassword!"},
    )
    assert bad_login.status_code == 401

    # Login with nonexistent user
    nonexistent = client.post(
        "/api/v1/auth/login",
        json={"email": "unknown@mit.edu", "password": "AnyPassword123!"},
    )
    assert nonexistent.status_code == 401

    # Successful login
    good_login = client.post(
        "/api/v1/auth/login",
        json={"email": "student@mit.edu", "password": "CorrectPassword123!"},
    )
    assert good_login.status_code == 200
    login_data = good_login.json()
    assert "access_token" in login_data
    assert login_data["user"]["email"] == "student@mit.edu"


def test_protected_me_endpoint(client: TestClient):
    signup_payload = {
        "email": "secure.user@oxford.ac.uk",
        "full_name": "Prof. Oxford",
        "password": "OxfordSecurePass2026!",
    }
    reg = client.post("/api/v1/auth/signup", json=signup_payload).json()
    token = reg["access_token"]

    # Request without token
    unauth = client.get("/api/v1/auth/me")
    assert unauth.status_code == 401

    # Request with invalid token
    bad_auth = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalid.token.value"})
    assert bad_auth.status_code == 401

    # Request with valid token
    auth_resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert auth_resp.status_code == 200
    assert auth_resp.json()["email"] == "secure.user@oxford.ac.uk"


# ==============================================================================
# 3. STRICT TENANT ISOLATION TESTS
# ==============================================================================

def test_tenant_boundary_isolation_enforcement(client: TestClient, db_session):
    """
    Verifies that User A (in Org A) cannot access or execute within User B's Org B tenant.
    """
    # Create User A & Org A
    user_a_resp = client.post("/api/v1/auth/signup", json={
        "email": "usera@tenant-alpha.com",
        "full_name": "User Alpha",
        "password": "AlphaPassword123!",
    }).json()
    token_a = user_a_resp["access_token"]
    org_a_id = user_a_resp["organization_id"]

    # Create User B & Org B
    user_b_resp = client.post("/api/v1/auth/signup", json={
        "email": "userb@tenant-beta.com",
        "full_name": "User Beta",
        "password": "BetaPassword123!",
    }).json()
    token_b = user_b_resp["access_token"]
    org_b_id = user_b_resp["organization_id"]

    assert org_a_id != org_b_id

    # Verify User A's token accessing User A's organization succeeds
    from app.models import User as UserModel
    from app.routers.v1_auth import get_tenant_context

    user_a_db = db_session.query(UserModel).filter_by(id=user_a_resp["user"]["id"]).first()
    user_b_db = db_session.query(UserModel).filter_by(id=user_b_resp["user"]["id"]).first()

    # User A in Org A
    org_context = get_tenant_context(current_user=user_a_db, x_organization_id=org_a_id, db=db_session)
    assert org_context.id == org_a_id

    # User A attempting to access Org B -> MUST raise HTTP 403 Forbidden
    from fastapi import HTTPException
    with pytest.raises(HTTPException) as excinfo:
        get_tenant_context(current_user=user_a_db, x_organization_id=org_b_id, db=db_session)

    assert excinfo.value.status_code == 403
    assert "Cross-tenant access denied" in excinfo.value.detail
