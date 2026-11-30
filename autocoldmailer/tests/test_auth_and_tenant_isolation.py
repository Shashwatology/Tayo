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
- Every route outside a short public list needs a valid session token
- Operator-only routes refuse an ordinary account
- A user id sent in the query or the body is never used
- Another user's match, action plan, draft or private opportunity answers 404
- The export holds the caller's own rows only
- No request can fall back to, or create, a default user
"""

import base64
import hashlib
import hmac
import json
import re
from datetime import timedelta
from io import BytesIO
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from openpyxl import load_workbook

from app.database import get_db
from app.main import api_docs_enabled, app
from app.models import (
    ActionPlan,
    ApplicationOutcome,
    GapAnalysis,
    Match,
    Membership,
    Opportunity,
    Organization,
    OutreachApproval,
    OutreachDraft,
    Profile,
    Skill,
    User,
)
from app.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from tests.conftest import auth_headers, create_test_user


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


# ==============================================================================
# 4. EVERY ROUTE NEEDS A SESSION TOKEN (DEFAULT DENY)
# ==============================================================================

# The complete list of routes that answer without a session token, and why:
# - health probes: container health checks and uptime monitors have no session;
# - signup, login, refresh, logout: they are how a session is obtained or ended.
# A route that is added later and is not put on this list must demand a token,
# or the tests below fail.
PUBLIC_ROUTES = {
    ("GET", "/health"),
    ("GET", "/healthz"),
    ("GET", "/livez"),
    ("GET", "/readyz"),
    ("GET", "/api/v1/health"),
    ("GET", "/api/v1/health/liveness"),
    ("GET", "/api/v1/health/readiness"),
    ("POST", "/api/v1/auth/signup"),
    ("POST", "/api/v1/auth/login"),
    ("POST", "/api/v1/auth/refresh"),
    ("POST", "/api/v1/auth/logout"),
}

# Routes for operator accounts (users.role == 'ADMIN') only: figures that cover
# every user, and actions that start service-wide or billed work.
OPERATOR_ROUTES = {
    ("GET", "/"),
    ("GET", "/api/dashboard/stats"),
    ("GET", "/api/v1/dashboard/admin/beta-summary"),
    ("GET", "/api/v1/usage/status"),
    ("GET", "/api/v1/integrations/usage"),
    ("POST", "/api/v1/integrations/health/probe"),
    ("POST", "/api/v1/ai/health/probe"),
    ("POST", "/api/v1/opportunities/discover"),
    ("GET", "/api/v1/opportunities/scheduler/status"),
    ("POST", "/api/v1/opportunities/scheduler/run-now"),
}

DOCUMENTATION_PATHS = {"/openapi.json", "/docs", "/docs/oauth2-redirect", "/redoc"}
NO_SUCH_ID = "00000000-0000-0000-0000-000000000000"


def _all_routes() -> set[tuple[str, str]]:
    """Every (method, path) the application serves, read from its own schema."""
    routes = set()
    for path, operations in app.openapi()["paths"].items():
        for method in operations:
            if method.upper() in {"GET", "POST", "PUT", "PATCH", "DELETE"}:
                routes.add((method.upper(), path))
    return routes


def _walk_routes(routes):
    """Yield every route object, including those inside included routers."""
    for route in routes:
        included = getattr(route, "original_router", None)
        if included is not None:
            yield from _walk_routes(included.routes)
        elif hasattr(route, "routes") and not hasattr(route, "endpoint"):
            yield from _walk_routes(route.routes)
        else:
            yield route


def _concrete(path: str) -> str:
    """Fill path parameters with a value, e.g. /matches/{match_id} -> /matches/1."""
    return re.sub(r"\{[^}]+\}", "1", path)


def _forged_token(payload: dict, key: str = "a-key-the-server-never-used") -> str:
    """A token in the right format, signed with the wrong key."""
    def encode(data: bytes) -> str:
        return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")

    header = encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    body = encode(json.dumps(payload, separators=(",", ":")).encode())
    signature = hmac.new(key.encode(), f"{header}.{body}".encode("ascii"), hashlib.sha256).digest()
    return f"{header}.{body}.{encode(signature)}"


def test_no_route_is_hidden_from_the_schema():
    """The checks below read the route list from the schema, so no route may be left out of it."""
    documented = _all_routes()
    seen = 0
    for route in _walk_routes(app.routes):
        path = getattr(route, "path", None)
        methods = set(getattr(route, "methods", None) or set()) - {"HEAD", "OPTIONS"}
        if path is None or path in DOCUMENTATION_PATHS:
            continue
        for method in methods:
            seen += 1
            assert (method, path) in documented, f"{method} {path} is served but not in the schema"
    assert seen >= len(documented)


def test_every_route_outside_the_public_list_needs_a_session_token(client: TestClient):
    routes = _all_routes()
    assert PUBLIC_ROUTES <= routes, "the public list names a route that does not exist"
    protected = sorted(routes - PUBLIC_ROUTES)
    assert len(protected) >= 40

    not_a_session = (
        {},
        {"Authorization": "Bearer not.a.token"},
        {"Authorization": "Basic dXNlcjpwYXNzd29yZA=="},
        {"Authorization": "Bearer "},
    )
    for method, path in protected:
        for headers in not_a_session:
            response = client.request(method, _concrete(path), headers=headers)
            assert response.status_code == 401, (
                f"{method} {path} answered {response.status_code} without a valid session token"
            )
            assert response.headers.get("www-authenticate") == "Bearer"


def test_public_routes_answer_without_a_token(client: TestClient):
    for method, path in sorted(PUBLIC_ROUTES):
        response = client.request(method, path)
        if method == "GET":
            assert response.status_code == 200, f"{method} {path} answered {response.status_code}"
        else:
            # Sign-in routes: reached without a token (422 = "the body is missing"), never 401
            assert response.status_code in (200, 422), f"{method} {path} answered {response.status_code}"


def test_operator_routes_refuse_an_ordinary_account(client: TestClient, db_session):
    assert OPERATOR_ROUTES <= _all_routes(), "the operator list names a route that does not exist"
    member = create_test_user(db_session)
    operator = create_test_user(db_session, role="ADMIN")

    for method, path in sorted(OPERATOR_ROUTES):
        response = client.request(method, path, headers=auth_headers(member))
        assert response.status_code == 403, f"{method} {path} answered {response.status_code} to an ordinary account"

    # The read-only operator routes work for an operator account
    for method, path in sorted(OPERATOR_ROUTES):
        if method == "GET":
            response = client.request(method, path, headers=auth_headers(operator))
            assert response.status_code == 200, f"{method} {path} answered {response.status_code} to an operator"


def test_signup_cannot_grant_the_operator_role(client: TestClient):
    created = client.post("/api/v1/auth/signup", json={
        "email": "wants.admin@example.test",
        "full_name": "Wants Admin",
        "password": "throwaway-test-fixture",
        "role": "ADMIN",
    }).json()
    assert created["user"]["role"] == "MEMBER"
    headers = {"Authorization": f"Bearer {created['access_token']}"}
    assert client.get("/api/v1/usage/status", headers=headers).status_code == 403


def test_tokens_that_must_not_open_a_session(client: TestClient, db_session):
    user = create_test_user(db_session)
    protected = "/api/v1/dashboard/summary"
    assert client.get(protected, headers=auth_headers(user)).status_code == 200

    expired = create_access_token({"sub": user.id}, expires_delta=timedelta(minutes=-5))
    forged = _forged_token({"sub": user.id, "exp": 4102444800})
    unsigned = forged.rsplit(".", 1)[0] + "."
    unknown_account = create_access_token({"sub": "usr_default_demo_01"})
    no_subject = create_access_token({"email": user.email})
    for token in (expired, forged, unsigned, unknown_account, no_subject):
        assert client.get(protected, headers={"Authorization": f"Bearer {token}"}).status_code == 401

    # A deactivated account loses access at once, even with a token issued earlier
    still_valid = create_access_token({"sub": user.id})
    user.is_active = False
    db_session.commit()
    assert client.get(protected, headers={"Authorization": f"Bearer {still_valid}"}).status_code == 401


def test_interactive_api_pages_are_off_on_a_hosted_service(monkeypatch):
    monkeypatch.delenv("TAYO_ENABLE_API_DOCS", raising=False)
    for hosted in ("production", "staging"):
        monkeypatch.setenv("APP_ENV", hosted)
        assert api_docs_enabled() is False
    monkeypatch.setenv("APP_ENV", "development")
    assert api_docs_enabled() is True
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("TAYO_ENABLE_API_DOCS", "true")
    assert api_docs_enabled() is True


# ==============================================================================
# 5. A USER ID FROM THE CALLER IS NEVER USED
# ==============================================================================

def _seed_workspace(db, full_name: str, marker: str) -> SimpleNamespace:
    """
    A user with a profile, a private opportunity, a match on it, a gap analysis,
    an action plan step and an outreach draft. `marker` is written into every
    text field, so a leak into another user's response is easy to detect.
    """
    user = create_test_user(db, full_name=full_name)
    org_id = db.query(Membership).filter_by(user_id=user.id).one().organization_id

    profile = Profile(user_id=user.id, organization_id=org_id, headline=f"{marker} headline", is_complete=True)
    db.add(profile)
    db.flush()
    db.add(Skill(profile_id=profile.id, name="Python", normalized_name="python"))

    opportunity = Opportunity(
        organization_id=org_id,
        title=f"{marker} private opportunity",
        institution=f"{marker} lab",
        description=f"{marker} description",
        url=f"https://example.test/{marker}/private",
    )
    db.add(opportunity)
    db.flush()

    match = Match(
        user_id=user.id,
        opportunity_id=opportunity.id,
        profile_id=profile.id,
        overall_score=0.8,
        why_matched=f"{marker} why matched",
        why_not_matched=f"{marker} why not matched",
    )
    db.add(match)
    db.flush()

    db.add(GapAnalysis(
        match_id=match.id,
        user_has_json="[]",
        user_missing_json=json.dumps([f"{marker} missing skill"]),
        required_json="[]",
        optional_json="[]",
        actionable_recommendations_json="[]",
    ))
    plan = ActionPlan(
        match_id=match.id,
        user_id=user.id,
        recommended_action="APPLY",
        priority="HIGH",
        reason=f"{marker} reason",
        status="PENDING",
    )
    draft = OutreachDraft(
        user_id=user.id,
        match_id=match.id,
        recipient_email=f"{marker}.recipient@example.test",
        recipient_name=f"{marker} recipient",
        subject=f"{marker} subject",
        body=f"{marker} body",
        status="DRAFTED",
    )
    db.add_all([plan, draft])
    db.commit()

    return SimpleNamespace(
        id=user.id,
        headers=auth_headers(user),
        org_id=org_id,
        opportunity_id=opportunity.id,
        opportunity_uuid=opportunity.uuid,
        match_id=match.id,
        plan_id=plan.id,
        draft_id=draft.id,
    )


def _shared_opportunity(db, title: str = "Shared catalog fellowship") -> Opportunity:
    """An opportunity of the shared catalog: it belongs to no workspace."""
    opportunity = Opportunity(
        title=title,
        institution="Open Institute",
        description="Collected from a public source by the service itself. Requires Python.",
        url=f"https://example.test/catalog/{re.sub(r'[^a-z0-9]+', '-', title.lower())}",
    )
    db.add(opportunity)
    db.commit()
    return opportunity


def test_user_id_in_the_query_is_ignored(client: TestClient, db_session):
    victim = _seed_workspace(db_session, "Bravo Student", "bravo")
    caller = create_test_user(db_session, full_name="Alpha Student")
    headers = auth_headers(caller)

    # Lists: the caller's own (empty) lists, not the victim's
    assert client.get(f"/api/v1/matches?user_id={victim.id}", headers=headers).json() == []
    assert client.get(f"/api/v1/outreach/drafts?user_id={victim.id}", headers=headers).json() == []

    # Dashboard: the caller's own summary
    summary = client.get(f"/api/v1/dashboard/summary?user_id={victim.id}", headers=headers).json()
    assert summary["user_id"] == caller.id
    assert summary["user_email"] == caller.email
    assert summary["matches_count"] == 0
    assert summary["pending_approvals_count"] == 0
    assert summary["profile"]["exists"] is False
    assert "bravo" not in json.dumps(summary)

    # Profile: the caller has none, so 404; the victim's is never returned
    for path in ("/api/v1/profile/me", "/api/v1/profile"):
        response = client.get(f"{path}?user_id={victim.id}", headers=headers)
        assert response.status_code == 404
        assert "bravo" not in response.text
    quality = client.get(f"/api/v1/profile/quality?user_id={victim.id}", headers=headers).json()
    assert quality["overall_quality"] == 0.0
    assert quality["gaps"] == ["No profile exists for this user."]


def test_user_id_and_organization_id_on_upload_are_ignored(client: TestClient, db_session):
    victim = _seed_workspace(db_session, "Bravo Student", "bravo")
    caller = create_test_user(db_session, full_name="Alpha Student")
    caller_org = db_session.query(Membership).filter_by(user_id=caller.id).one().organization_id

    files = {"file": ("cv.txt", b"Alpha Student\nSkills: Python, PyTorch\nEducation: B.S. Computer Science", "text/plain")}
    response = client.post(
        f"/api/v1/profile/documents/upload?user_id={victim.id}&organization_id={victim.org_id}",
        files=files,
        headers=auth_headers(caller),
    )
    assert response.status_code == 201
    assert response.json()["user_id"] == caller.id

    db_session.expire_all()
    # The document went to the caller's own profile, in the caller's own workspace
    own_profile = db_session.query(Profile).filter_by(user_id=caller.id).one()
    assert own_profile.organization_id == caller_org
    # The victim's profile was not touched
    victim_profile = db_session.query(Profile).filter_by(user_id=victim.id).one()
    assert victim_profile.headline == "bravo headline"
    assert len(victim_profile.documents) == 0


def test_user_id_in_the_body_is_ignored(client: TestClient, db_session):
    victim = _seed_workspace(db_session, "Bravo Student", "bravo")
    caller = _seed_workspace(db_session, "Alpha Student", "alpha")
    shared = _shared_opportunity(db_session)

    calculated = client.post(
        "/api/v1/matches/calculate",
        json={"opportunity_id": shared.id, "user_id": victim.id},
        headers=caller.headers,
    )
    assert calculated.status_code == 200
    assert calculated.json()["user_id"] == caller.id

    drafted = client.post(
        "/api/v1/outreach/drafts/generate",
        json={"match_id": calculated.json()["id"], "user_id": victim.id},
        headers=caller.headers,
    )
    assert drafted.status_code == 201
    assert drafted.json()["user_id"] == caller.id

    db_session.expire_all()
    # Nothing was created in the victim's name
    assert db_session.query(Match).filter_by(user_id=victim.id).count() == 1
    assert db_session.query(OutreachDraft).filter_by(user_id=victim.id).count() == 1
    assert db_session.query(ActionPlan).filter_by(user_id=victim.id).count() == 1


def _schema_properties(spec: dict, schema: dict) -> list[dict]:
    """Property tables of a request body schema, following references and alternatives."""
    if "$ref" in schema:
        schema = spec["components"]["schemas"][schema["$ref"].rsplit("/", 1)[-1]]
    found = [schema["properties"]] if "properties" in schema else []
    for key in ("anyOf", "allOf", "oneOf"):
        for alternative in schema.get(key, []):
            found.extend(_schema_properties(spec, alternative))
    return found


def test_no_route_accepts_a_user_or_workspace_id_from_the_caller():
    """Read from the service's own schema: no query, header or body field names a user or a workspace."""
    spec = app.openapi()
    forbidden = {"user_id", "userid", "organization_id", "x-organization-id", "reviewer_id", "owner_id"}
    offenders = []
    for path, operations in spec["paths"].items():
        for method, operation in operations.items():
            for parameter in operation.get("parameters", []):
                if parameter["name"].lower() in forbidden:
                    offenders.append(f"{method.upper()} {path}: parameter {parameter['name']}")
            for media in operation.get("requestBody", {}).get("content", {}).values():
                for properties in _schema_properties(spec, media.get("schema", {})):
                    for name in properties:
                        if name.lower() in forbidden:
                            offenders.append(f"{method.upper()} {path}: body field {name}")
    assert offenders == []


# ==============================================================================
# 6. ANOTHER USER'S ROWS ANSWER 404
# ==============================================================================

def test_another_users_match_and_action_plan_answer_404(client: TestClient, db_session):
    alpha = _seed_workspace(db_session, "Alpha Student", "alpha")
    bravo = _seed_workspace(db_session, "Bravo Student", "bravo")

    for suffix in ("", "/gaps", "/action-plan"):
        # The owner reads it
        assert client.get(f"/api/v1/matches/{bravo.match_id}{suffix}", headers=bravo.headers).status_code == 200

        # Another user gets the same answer as for a match that does not exist
        foreign = client.get(f"/api/v1/matches/{bravo.match_id}{suffix}", headers=alpha.headers)
        missing = client.get(f"/api/v1/matches/{NO_SUCH_ID}{suffix}", headers=alpha.headers)
        assert foreign.status_code == 404
        assert missing.status_code == 404
        assert foreign.json()["detail"].replace(bravo.match_id, "ID") == missing.json()["detail"].replace(NO_SUCH_ID, "ID")
        assert "bravo" not in foreign.text

    # The list holds the caller's own match only
    listed = client.get("/api/v1/matches", headers=alpha.headers).json()
    assert [m["id"] for m in listed] == [alpha.match_id]

    # Another user's action plan step cannot be edited
    foreign_edit = client.patch(
        f"/api/v1/action-plans/{bravo.plan_id}", json={"status": "COMPLETED"}, headers=alpha.headers
    )
    assert foreign_edit.status_code == 404
    db_session.expire_all()
    assert db_session.get(ActionPlan, bravo.plan_id).status == "PENDING"

    # The owner can
    own_edit = client.patch(
        f"/api/v1/action-plans/{bravo.plan_id}", json={"status": "COMPLETED"}, headers=bravo.headers
    )
    assert own_edit.status_code == 200
    assert own_edit.json()["status"] == "COMPLETED"

    # A draft cannot be generated from another user's match
    stolen = client.post(
        "/api/v1/outreach/drafts/generate", json={"match_id": bravo.match_id}, headers=alpha.headers
    )
    assert stolen.status_code == 404
    db_session.expire_all()
    assert db_session.query(OutreachDraft).filter_by(user_id=alpha.id).count() == 1
    assert db_session.query(OutreachDraft).filter_by(match_id=bravo.match_id).count() == 1


def test_another_users_draft_cannot_be_read_edited_or_approved(client: TestClient, db_session):
    alpha = _seed_workspace(db_session, "Alpha Student", "alpha")
    bravo = _seed_workspace(db_session, "Bravo Student", "bravo")
    draft_url = f"/api/v1/outreach/drafts/{bravo.draft_id}"

    # Read
    foreign = client.get(draft_url, headers=alpha.headers)
    missing = client.get(f"/api/v1/outreach/drafts/{NO_SUCH_ID}", headers=alpha.headers)
    assert foreign.status_code == 404
    assert missing.status_code == 404
    assert foreign.json()["detail"].replace(bravo.draft_id, "ID") == missing.json()["detail"].replace(NO_SUCH_ID, "ID")
    assert "bravo" not in foreign.text
    assert [d["id"] for d in client.get("/api/v1/outreach/drafts", headers=alpha.headers).json()] == [alpha.draft_id]

    # Edit
    assert client.patch(draft_url, json={"subject": "taken over", "body": "taken over"}, headers=alpha.headers).status_code == 404

    # Approve and reject
    for decision in ("APPROVED", "REJECTED"):
        response = client.post(f"{draft_url}/approve", json={"decision": decision}, headers=alpha.headers)
        assert response.status_code == 404
    assert client.post(f"{draft_url}/approve", headers=alpha.headers).status_code == 404

    db_session.expire_all()
    untouched = db_session.get(OutreachDraft, bravo.draft_id)
    assert untouched.subject == "bravo subject"
    assert untouched.body == "bravo body"
    assert untouched.status == "DRAFTED"
    assert db_session.query(OutreachApproval).count() == 0

    # The owner can read, edit and approve their own draft
    assert client.get(draft_url, headers=bravo.headers).status_code == 200
    edited = client.patch(draft_url, json={"subject": "bravo subject v2"}, headers=bravo.headers)
    assert edited.status_code == 200
    assert edited.json()["subject"] == "bravo subject v2"
    assert client.post(f"{draft_url}/approve", json={"decision": "MAYBE"}, headers=bravo.headers).status_code == 400
    approved = client.post(f"{draft_url}/approve", json={"decision": "APPROVED"}, headers=bravo.headers)
    assert approved.status_code == 200
    assert approved.json()["status"] == "APPROVED"
    assert approved.json()["approved_by"] == bravo.id
    assert approved.json()["auto_send_enforced"] is True


def test_another_users_private_opportunity_answers_404(client: TestClient, db_session):
    alpha = _seed_workspace(db_session, "Alpha Student", "alpha")
    bravo = _seed_workspace(db_session, "Bravo Student", "bravo")
    shared = _shared_opportunity(db_session)

    # The owner reads their private opportunity, by id and by UUID
    assert client.get(f"/api/v1/opportunities/{bravo.opportunity_id}", headers=bravo.headers).status_code == 200
    assert client.get(f"/api/v1/opportunities/{bravo.opportunity_uuid}", headers=bravo.headers).status_code == 200

    # Another user gets the same answer as for an opportunity that does not exist
    for identifier, absent in ((str(bravo.opportunity_id), "999999"), (bravo.opportunity_uuid, NO_SUCH_ID)):
        foreign = client.get(f"/api/v1/opportunities/{identifier}", headers=alpha.headers)
        missing = client.get(f"/api/v1/opportunities/{absent}", headers=alpha.headers)
        assert foreign.status_code == 404
        assert missing.status_code == 404
        assert foreign.json()["detail"].replace(identifier, "ID") == missing.json()["detail"].replace(absent, "ID")
        assert "bravo" not in foreign.text

    # Lists and search: the shared catalog and the caller's own, never the other user's
    listed = client.get("/api/v1/opportunities", headers=alpha.headers).json()
    assert listed["total"] == 2
    assert {o["id"] for o in listed["opportunities"]} == {shared.id, alpha.opportunity_id}
    assert client.get("/api/v1/search?q=bravo", headers=alpha.headers).json()["total"] == 0
    assert client.get("/api/v1/search?q=private", headers=alpha.headers).json()["total"] == 1
    assert client.get("/api/v1/search?q=bravo", headers=bravo.headers).json()["total"] == 1

    # The shared catalog is visible to both
    for headers in (alpha.headers, bravo.headers):
        assert client.get(f"/api/v1/opportunities/{shared.id}", headers=headers).status_code == 200

    # The dashboard counts what the caller may see
    assert client.get("/api/v1/dashboard/summary", headers=alpha.headers).json()["opportunities_count"] == 2

    # No match can be calculated on it, and no outcome can be recorded against it
    assert client.post(
        "/api/v1/matches/calculate", json={"opportunity_id": bravo.opportunity_id}, headers=alpha.headers
    ).status_code == 404
    outcome = client.post(
        "/api/v1/outcomes",
        json={"outcome_status": "APPLIED", "opportunity_id": bravo.opportunity_id},
        headers=alpha.headers,
    )
    assert outcome.status_code == 404
    assert "bravo" not in outcome.text
    db_session.expire_all()
    assert db_session.query(Match).filter_by(user_id=alpha.id).count() == 1
    assert db_session.query(ApplicationOutcome).count() == 0

    # An outcome against the shared catalog works, and is the caller's own
    recorded = client.post(
        "/api/v1/outcomes", json={"outcome_status": "APPLIED", "opportunity_id": shared.id}, headers=alpha.headers
    )
    assert recorded.status_code == 201
    assert recorded.json()["user_id"] == alpha.id
    assert recorded.json()["organization_name"] == "Open Institute"
    assert client.get("/api/v1/outcomes", headers=bravo.headers).json() == []


def test_nothing_can_be_deleted_through_the_api(client: TestClient, db_session):
    """The service has no delete route at all, so nobody can delete another user's rows."""
    assert [route for route in _all_routes() if route[0] == "DELETE"] == []

    alpha = _seed_workspace(db_session, "Alpha Student", "alpha")
    bravo = _seed_workspace(db_session, "Bravo Student", "bravo")
    for path in (
        f"/api/v1/outreach/drafts/{bravo.draft_id}",
        f"/api/v1/matches/{bravo.match_id}",
        f"/api/v1/opportunities/{bravo.opportunity_id}",
        f"/api/v1/action-plans/{bravo.plan_id}",
    ):
        assert client.delete(path, headers=alpha.headers).status_code == 405

    db_session.expire_all()
    assert db_session.get(OutreachDraft, bravo.draft_id) is not None
    assert db_session.get(Match, bravo.match_id) is not None
    assert db_session.get(Opportunity, bravo.opportunity_id) is not None
    assert db_session.get(ActionPlan, bravo.plan_id) is not None


# ==============================================================================
# 7. THE EXPORT HOLDS THE CALLER'S OWN ROWS ONLY
# ==============================================================================

def _workbook_cells(content: bytes) -> dict[str, list[tuple]]:
    workbook = load_workbook(BytesIO(content))
    return {sheet.title: [tuple(row) for row in sheet.iter_rows(min_row=2, values_only=True)] for sheet in workbook}


def test_export_needs_a_token_and_holds_only_the_callers_rows(client: TestClient, db_session, monkeypatch):
    alpha = _seed_workspace(db_session, "Alpha Student", "alpha")
    bravo = _seed_workspace(db_session, "Bravo Student", "bravo")
    shared = _shared_opportunity(db_session)

    assert client.get("/api/v1/export/excel").status_code == 401
    assert client.get("/api/v1/export/excel/metadata").status_code == 401

    # The workbook is built in memory for each request: no shared file on the server
    from app.services.excel_exporter import ExcelExporter

    def no_file_on_disk(self, output_path="unused"):
        raise AssertionError("the export route must not write a workbook to disk")

    monkeypatch.setattr(ExcelExporter, "export", no_file_on_disk)

    response = client.get("/api/v1/export/excel", headers=alpha.headers)
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    assert "attachment" in response.headers["content-disposition"]
    assert response.headers["cache-control"] == "no-store"

    sheets = _workbook_cells(response.content)
    assert len(sheets) == 11

    # Nothing of the other user is anywhere in the file
    everything = json.dumps(sheets, default=str)
    assert "alpha" in everything
    assert "bravo" not in everything
    for foreign_id in (bravo.id, bravo.match_id, bravo.draft_id, bravo.plan_id, bravo.org_id):
        assert foreign_id not in everything

    # Own rows, and the opportunities the caller may see
    assert [row[0] for row in sheets["Matches"]] == [alpha.match_id]
    assert {row[1] for row in sheets["Matches"]} == {alpha.id}
    assert [row[0] for row in sheets["Action Plans"]] == [alpha.plan_id]
    assert [row[0] for row in sheets["Outreach"]] == [alpha.draft_id]
    assert [row[0] for row in sheets["Organizations"]] == [alpha.org_id]
    assert {row[0] for row in sheets["Opportunities"]} == {shared.id, alpha.opportunity_id}

    # The row counts say the same, and no server path is revealed
    metadata = client.get("/api/v1/export/excel/metadata", headers=alpha.headers).json()
    assert "output_path" not in metadata
    assert metadata["scope"] == "user"
    assert metadata["sheet_counts"]["Matches"] == 1
    assert metadata["sheet_counts"]["Outreach"] == 1
    assert metadata["sheet_counts"]["Opportunities"] == 2
    assert metadata["sheet_counts"]["Organizations"] == 1

    # The other user's export is their own
    other = _workbook_cells(client.get("/api/v1/export/excel", headers=bravo.headers).content)
    assert [row[0] for row in other["Matches"]] == [bravo.match_id]
    assert "alpha" not in json.dumps(other, default=str)


def test_export_match_columns_show_only_the_callers_match(client: TestClient, db_session):
    """Two users matched the same shared opportunity: each export shows that user's own score."""
    alpha = _seed_workspace(db_session, "Alpha Student", "alpha")
    bravo = _seed_workspace(db_session, "Bravo Student", "bravo")
    shared = _shared_opportunity(db_session)
    db_session.add_all([
        Match(user_id=bravo.id, opportunity_id=shared.id, overall_score=0.11,
              why_matched="bravo shared match", why_not_matched="-"),
        Match(user_id=alpha.id, opportunity_id=shared.id, overall_score=0.99,
              why_matched="alpha shared match", why_not_matched="-"),
    ])
    db_session.commit()

    sheets = _workbook_cells(client.get("/api/v1/export/excel", headers=alpha.headers).content)
    shared_row = next(row for row in sheets["Opportunities"] if row[0] == shared.id)
    assert shared_row[18] == "Score: 0.99"
    assert shared_row[19] == "alpha shared match"
    assert "bravo" not in json.dumps(sheets, default=str)


def test_export_keeps_text_from_the_web_as_text(client: TestClient, db_session):
    """A title that starts with '=' must not become a live formula in the user's spreadsheet."""
    user = create_test_user(db_session)
    formula = '=HYPERLINK("https://example.test/steal","Open")'
    db_session.add(Opportunity(title=formula, institution="Open Institute", url="https://example.test/catalog/formula"))
    db_session.commit()

    content = client.get("/api/v1/export/excel", headers=auth_headers(user)).content
    sheet = load_workbook(BytesIO(content))["Opportunities"]
    title_cell = sheet.cell(row=2, column=2)
    assert title_cell.value == formula
    assert title_cell.data_type == "s"


# ==============================================================================
# 8. NO REQUEST CAN FALL BACK TO, OR CREATE, A DEFAULT USER
# ==============================================================================

ROUTES_THAT_USED_A_FALLBACK_USER = (
    ("GET", "/api/v1/matches", None),
    ("POST", "/api/v1/matches/calculate", {"opportunity_id": 1}),
    ("GET", "/api/v1/outreach/drafts", None),
    ("POST", "/api/v1/outreach/drafts/generate", {"match_id": "1"}),
    ("GET", "/api/v1/dashboard/summary", None),
    ("GET", "/api/v1/profile/me", None),
    ("GET", "/api/v1/profile", None),
    ("GET", "/api/v1/profile/quality", None),
)


def test_requests_without_a_token_never_get_the_first_or_a_default_user(client: TestClient, db_session):
    # The only account in the database: the old code would have answered with its data
    only_user = _seed_workspace(db_session, "Bravo Student", "bravo")
    accounts_before = db_session.query(User).count()

    for method, path, body in ROUTES_THAT_USED_A_FALLBACK_USER:
        for query in ("", f"?user_id={only_user.id}", "?user_id=usr_default_demo_01"):
            response = client.request(method, path + query, json=body)
            assert response.status_code == 401, f"{method} {path}{query} answered {response.status_code}"
            assert "bravo" not in response.text
            assert only_user.id not in response.text

    upload = client.post(
        f"/api/v1/profile/documents/upload?user_id={only_user.id}",
        files={"file": ("cv.txt", b"Skills: Python", "text/plain")},
    )
    assert upload.status_code == 401
    approve = client.post(f"/api/v1/outreach/drafts/{only_user.draft_id}/approve", json={"decision": "APPROVED"})
    assert approve.status_code == 401

    db_session.expire_all()
    # No account was created on the fly, and nothing changed
    assert db_session.query(User).count() == accounts_before
    assert db_session.get(OutreachDraft, only_user.draft_id).status == "DRAFTED"
    assert db_session.query(OutreachApproval).count() == 0
    assert db_session.query(Profile).count() == 1


def test_no_account_is_created_in_an_empty_database(client: TestClient, db_session):
    for method, path, body in ROUTES_THAT_USED_A_FALLBACK_USER:
        assert client.request(method, path, json=body).status_code == 401
    client.post("/api/v1/profile/documents/upload", files={"file": ("cv.txt", b"Skills: Python", "text/plain")})
    assert db_session.query(User).count() == 0
    assert db_session.query(Profile).count() == 0
    assert db_session.query(Organization).count() == 0


def test_application_code_names_no_user_and_no_personal_address():
    """No user id, no personal mailbox and no sample person is written into the application code."""
    app_dir = Path(__file__).resolve().parent.parent / "app"
    sources = sorted(app_dir.rglob("*.py"))
    assert len(sources) > 50

    hardcoded_user_lookup = re.compile(r"""User\.id\s*==\s*["']|filter_by\(\s*id\s*=\s*["']user""")
    personal_mailbox = re.compile(r"@(gmail|googlemail|yahoo|outlook|hotmail|proton|protonmail|icloud)\.", re.IGNORECASE)
    for source in sources:
        text = source.read_text(encoding="utf-8")
        assert "usr_default_demo" not in text, f"default user id in {source.name}"
        assert not hardcoded_user_lookup.search(text), f"hard-coded user lookup in {source.name}"
        assert not personal_mailbox.search(text), f"personal mailbox in {source.name}"

    # No router takes a user id from the query string
    user_id_from_query = re.compile(r"user_id\s*:[^=\n]*=\s*Query\(")
    for router_source in sorted((app_dir / "routers").glob("*.py")):
        assert not user_id_from_query.search(router_source.read_text(encoding="utf-8")), router_source.name


def test_scripts_and_sample_data_hold_no_personal_details_or_passwords():
    """
    The repository is public. Scripts must not name a person, point into somebody's
    home folder or carry a password, and the sample profile must be a made-up one.
    """
    service_dir = Path(__file__).resolve().parent.parent

    personal_mailbox = re.compile(r"@(gmail|googlemail|yahoo|outlook|hotmail|proton|protonmail|icloud)\.", re.IGNORECASE)
    home_folder = re.compile(r"""[A-Za-z]:[\\/]+Users[\\/]+[A-Za-z]|/home/[a-z]+/|/Users/[A-Za-z]+/""")
    literal_password = re.compile(
        r"""hash_password\(\s*["']|password\s*=\s*["'][^"'{}$]{6,}["']""", re.IGNORECASE
    )
    scripts = sorted((service_dir / "scripts").glob("*.py"))
    assert len(scripts) > 20
    for script in scripts:
        text = script.read_text(encoding="utf-8")
        assert not personal_mailbox.search(text), f"personal mailbox in scripts/{script.name}"
        assert not home_folder.search(text), f"somebody's home folder in scripts/{script.name}"
        assert not literal_password.search(text), f"password written in scripts/{script.name}"
        assert not re.search(r"""filter_by\(\s*id\s*=\s*["']user|user_id\s*=\s*["']user_""", text), (
            f"hard-coded account in scripts/{script.name}"
        )

    # The tracked sample profile is the made-up one; a real profile lives in data/private/ (ignored by git)
    sample = json.loads((service_dir / "data" / "profile.json").read_text(encoding="utf-8"))
    assert sample["name"] == "Asha Example"
    assert not personal_mailbox.search(json.dumps(sample))
    ignore_rules = (service_dir / ".gitignore").read_text(encoding="utf-8").splitlines()
    assert "data/private/" in ignore_rules
    assert "resumes/" in ignore_rules

    # Docker Compose carries no built-in password or signing key: it must be given
    compose = (service_dir / "docker-compose.yml").read_text(encoding="utf-8")
    built_in_secret = re.compile(r"\$\{[A-Z0-9_]*(PASSWORD|SECRET)[A-Z0-9_]*:-[^}]+\}")
    assert not built_in_secret.search(compose)
