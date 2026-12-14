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
from datetime import UTC, datetime
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.agents.opportunity.schemas import CandidateEvidence, DiscoveryRunSummary, OpportunityCandidate
from app.agents.outreach.approval_gate import HumanApprovalGate, UnapprovedActionBlockedError
from app.analytics.local_tracker import local_tracker
from app.database import SessionLocal
from app.discovery.scheduler import DiscoveryScheduler, discovery_scheduler
from app.main import app
from app.models import (
    ActionPlan,
    AuditLog,
    Match,
    Membership,
    Opportunity,
    OutreachApproval,
    OutreachDraft,
    Profile,
    User,
)
from app.rate_limit import AI_REQUESTS, DISCOVERY, PaidCallLimiter, paid_call_limiter
from app.security import create_access_token
from tests.conftest import auth_headers, create_test_user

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

        # User A cannot read, edit or approve it by its id either: it answers 404
        draft_url = f"/api/v1/outreach/drafts/{draft_b.id}"
        assert client.get(draft_url, headers=headers_a).status_code == 404
        assert client.patch(draft_url, json={"body": "overwritten"}, headers=headers_a).status_code == 404
        assert client.post(f"{draft_url}/approve", json={"decision": "APPROVED"}, headers=headers_a).status_code == 404

        # Naming User B in the query does not help
        named = client.get(f"/api/v1/outreach/drafts?user_id={user_b.id}", headers=headers_a)
        assert draft_b.id not in [d["id"] for d in named.json()]

        # Without a session token there is no answer at all
        assert client.get("/api/v1/outreach/drafts").status_code == 401
        assert client.get(f"/api/v1/outreach/drafts?user_id={user_b.id}").status_code == 401
        assert client.get(draft_url).status_code == 401

        db.refresh(draft_b)
        assert draft_b.body == "Initial body text"
        assert draft_b.status == "DRAFTED"
        assert db.query(OutreachApproval).filter_by(draft_id=draft_b.id).count() == 0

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


def test_editing_approved_draft_requires_another_approval(api_client, db_session):
    user = create_test_user(db_session)
    draft = OutreachDraft(
        user_id=user.id,
        recipient_email="recipient@example.test",
        recipient_name="Recipient",
        subject="Original subject",
        body="Original body",
    )
    db_session.add(draft)
    db_session.commit()
    draft_url = f"/api/v1/outreach/drafts/{draft.id}"
    headers = auth_headers(user)

    assert api_client.post(f"{draft_url}/approve", headers=headers).json()["status"] == "APPROVED"
    unchanged = api_client.patch(draft_url, headers=headers, json={"body": " Original body "})
    assert unchanged.json()["status"] == "APPROVED"

    edited = api_client.patch(draft_url, headers=headers, json={"body": "Revised body"})
    assert edited.status_code == 200
    assert edited.json()["status"] == "DRAFTED"
    assert edited.json()["approval"]["decision"] == "MODIFIED"
    assert edited.json()["approved_at"] is None
    with pytest.raises(UnapprovedActionBlockedError):
        HumanApprovalGate.assert_action_permitted(draft.id, db_session)

    approved = api_client.post(f"{draft_url}/approve", headers=headers)
    assert approved.json()["status"] == "APPROVED"
    assert approved.json()["body"] == "Revised body"
    HumanApprovalGate.assert_action_permitted(draft.id, db_session)


@pytest.mark.asyncio
@pytest.mark.parametrize(("discovery_status", "expected_status"), [("COMPLETED", "SUCCESS"), ("PARTIAL_FAILURE", "PARTIAL_FAILURE")])
async def test_discovery_scheduler_reports_manager_summary(monkeypatch, discovery_status, expected_status):
    scheduler = DiscoveryScheduler()
    failed_sources = ["nsf_reu"] if discovery_status == "PARTIAL_FAILURE" else []
    discovery = AsyncMock(return_value=DiscoveryRunSummary(
        execution_id="discovery-test",
        started_at=datetime.now(UTC),
        sources_processed=["stanford_sail", "nsf_reu"],
        candidates_found=8,
        candidates_stored=6,
        candidates_deduplicated=2,
        total_latency_ms=15,
        status=discovery_status,
        errors=[{"source_id": source, "error": "Unavailable"} for source in failed_sources],
    ))
    monkeypatch.setattr(scheduler._manager, "run_discovery", discovery)

    result = await scheduler.execute_discovery_pass()

    assert result == {
        "status": expected_status,
        "run_id": "discovery-test",
        "sources_queried": ["stanford_sail", "nsf_reu"],
        "total_discovered": 8,
        "total_stored": 6,
        "total_duplicates": 2,
        "duration_ms": 15,
        "failed_sources": failed_sources,
    }
    assert scheduler.get_status()["last_status"] == expected_status
    assert scheduler.get_status()["last_summary"] == result


def test_enabled_discovery_scheduler_follows_api_lifespan(monkeypatch):
    monkeypatch.setenv("DISCOVERY_SCHEDULER_ENABLED", "true")
    monkeypatch.setenv("DISCOVERY_INTERVAL_HOURS", "1")

    with TestClient(app):
        assert discovery_scheduler.is_running is True
        assert discovery_scheduler.get_status()["next_run_at"] is not None

    assert discovery_scheduler.is_running is False
    assert discovery_scheduler.get_status()["next_run_at"] is None


def test_feedback_submission_and_validation():
    """Verify beta feedback endpoint accepts valid categories, rejects bad ones, and keeps feedback private."""
    valid_feedback = {
        "category": "useful",
        "rating": 5,
        "comment": "The grounded citations were very helpful.",
        "context": "MATCH_DETAIL",
    }

    # No session token: nothing is recorded and nothing is listed
    assert client.post("/api/v1/feedback", json=valid_feedback).status_code == 401
    assert client.get("/api/v1/feedback").status_code == 401

    db = SessionLocal()
    try:
        author = create_test_user(db, full_name="Feedback Author")
        other = create_test_user(db, full_name="Other Student")
        operator = create_test_user(db, role="ADMIN", full_name="Beta Operator")
        author_id = author.id
        headers_author = auth_headers(author)
        headers_other = auth_headers(other)
        headers_operator = auth_headers(operator)
    finally:
        db.close()

    # Invalid category
    resp_invalid = client.post(
        "/api/v1/feedback",
        json={"category": "invalid_random_category", "comment": "testing"},
        headers=headers_author,
    )
    assert resp_invalid.status_code == 422

    # Valid category
    resp_valid = client.post("/api/v1/feedback", json=valid_feedback, headers=headers_author)
    assert resp_valid.status_code == 201
    assert resp_valid.json()["status"] == "RECORDED"
    feedback_id = resp_valid.json()["feedback_id"]

    # The author sees their own feedback, recorded under their own account
    list_resp = client.get("/api/v1/feedback", headers=headers_author)
    assert list_resp.status_code == 200
    items = list_resp.json()
    assert [i["id"] for i in items] == [feedback_id]
    assert items[0]["category"] == "useful"
    assert items[0]["user_id"] == author_id

    # Another student does not see it
    assert client.get("/api/v1/feedback", headers=headers_other).json() == []

    # The operator reviewing the beta cohort sees it
    operator_items = client.get("/api/v1/feedback?limit=200", headers=headers_operator).json()
    assert feedback_id in [i["id"] for i in operator_items]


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


# ==============================================================================
# ROUTES THAT SPEND MONEY: SESSION TOKEN AND PER-USER LIMITS
# No test below contacts Tavily, Exa, Firecrawl or a model provider: the search
# pipeline, the crawler and the health probes are replaced by stand-ins.
# ==============================================================================

DISCOVER_URL = "/api/v1/opportunities/discover-interactive"
DISCOVER_BODY = {"query": "robot learning internship", "max_candidates": 3}


def _candidate(url: str, title: str = "Robot Learning Internship") -> OpportunityCandidate:
    return OpportunityCandidate(
        title=title,
        organization="Example Lab",
        url=url,
        source_url=url,
        source_domain="example.test",
        source_type="TAVILY_SEARCH",
        evidence=[CandidateEvidence(attribute_name="source_url", raw_excerpt="Found by a stand-in search.")],
    )


@pytest.fixture
def fake_discovery(monkeypatch):
    """Stands in for the paid search pipeline and records every time it would have run."""

    class FakeOrchestrator:
        calls: list[dict] = []
        candidates: list[OpportunityCandidate] = [_candidate("https://example.test/found")]

        def __init__(self, db=None):
            pass

        async def execute_discovery_pipeline(self, query_text, user_id=None, organization_id=None, max_candidates=10):
            FakeOrchestrator.calls.append(
                {"query": query_text, "user_id": user_id, "organization_id": organization_id}
            )
            return [candidate.model_copy(deep=True) for candidate in FakeOrchestrator.candidates]

    monkeypatch.setattr("app.routers.v1_opportunities.ResearchOrchestrator", FakeOrchestrator)
    return FakeOrchestrator


def _set_discovery_limits(monkeypatch, per_minute: int, per_day: int, everyone_per_day: int) -> None:
    monkeypatch.setenv("DISCOVERY_USER_MINUTE_LIMIT", str(per_minute))
    monkeypatch.setenv("DISCOVERY_USER_DAILY_LIMIT", str(per_day))
    monkeypatch.setenv("DISCOVERY_GLOBAL_DAILY_LIMIT", str(everyone_per_day))


def test_interactive_discovery_without_a_token_spends_nothing(db_session, api_client, fake_discovery):
    for headers in ({}, {"Authorization": "Bearer invalid.token.payload"}):
        response = api_client.post(DISCOVER_URL, json=DISCOVER_BODY, headers=headers)
        assert response.status_code == 401
    assert fake_discovery.calls == []
    assert db_session.query(Opportunity).count() == 0
    assert db_session.query(User).count() == 0


def test_interactive_discovery_per_minute_limit_answers_429(db_session, api_client, fake_discovery, monkeypatch):
    _set_discovery_limits(monkeypatch, per_minute=2, per_day=50, everyone_per_day=50)
    user = create_test_user(db_session)
    other = create_test_user(db_session)

    for _ in range(2):
        assert api_client.post(DISCOVER_URL, json=DISCOVER_BODY, headers=auth_headers(user)).status_code == 200

    blocked = api_client.post(DISCOVER_URL, json=DISCOVER_BODY, headers=auth_headers(user))
    assert blocked.status_code == 429
    assert blocked.json()["detail"] == (
        "Too many discovery searches: the limit is 2 per minute. Please wait a minute and try again."
    )
    assert blocked.headers["retry-after"] == "60"

    # The refused request did not reach the paid pipeline
    assert len(fake_discovery.calls) == 2

    # The limit is per user: another account still works
    assert api_client.post(DISCOVER_URL, json=DISCOVER_BODY, headers=auth_headers(other)).status_code == 200

    # Every allowed call is written to the service's own database
    assert db_session.query(AuditLog).filter_by(action="PAID_CALL", user_id=user.id).count() == 2
    assert db_session.query(AuditLog).filter_by(action="PAID_CALL", user_id=other.id).count() == 1


def test_interactive_discovery_daily_limit_survives_a_restart(db_session, api_client, fake_discovery, monkeypatch):
    _set_discovery_limits(monkeypatch, per_minute=50, per_day=2, everyone_per_day=50)
    user = create_test_user(db_session)

    for _ in range(2):
        assert api_client.post(DISCOVER_URL, json=DISCOVER_BODY, headers=auth_headers(user)).status_code == 200

    blocked = api_client.post(DISCOVER_URL, json=DISCOVER_BODY, headers=auth_headers(user))
    assert blocked.status_code == 429
    assert "2 discovery searches in 24 hours" in blocked.json()["detail"]

    # A restart empties the in-process counts; the database still holds the calls
    paid_call_limiter.reset()
    assert api_client.post(DISCOVER_URL, json=DISCOVER_BODY, headers=auth_headers(user)).status_code == 429
    assert len(fake_discovery.calls) == 2


def test_interactive_discovery_service_wide_ceiling(db_session, api_client, fake_discovery, monkeypatch):
    """Opening more accounts does not buy more paid calls: there is one ceiling for everybody."""
    _set_discovery_limits(monkeypatch, per_minute=50, per_day=50, everyone_per_day=2)
    first = create_test_user(db_session)
    second = create_test_user(db_session)
    third = create_test_user(db_session)

    assert api_client.post(DISCOVER_URL, json=DISCOVER_BODY, headers=auth_headers(first)).status_code == 200
    assert api_client.post(DISCOVER_URL, json=DISCOVER_BODY, headers=auth_headers(second)).status_code == 200

    blocked = api_client.post(DISCOVER_URL, json=DISCOVER_BODY, headers=auth_headers(third))
    assert blocked.status_code == 429
    assert blocked.json()["detail"] == (
        "The service has reached its daily limit for discovery searches. Please try again tomorrow."
    )
    assert len(fake_discovery.calls) == 2


def test_paid_call_limit_settings_and_safe_defaults(monkeypatch):
    for name in (
        "DISCOVERY_USER_MINUTE_LIMIT", "DISCOVERY_USER_DAILY_LIMIT", "DISCOVERY_GLOBAL_DAILY_LIMIT",
        "MAX_USER_MINUTE_REQUESTS", "MAX_USER_DAILY_REQUESTS",
    ):
        monkeypatch.delenv(name, raising=False)
    assert (DISCOVERY.per_minute(), DISCOVERY.per_day(), DISCOVERY.global_per_day()) == (3, 20, 200)
    assert (AI_REQUESTS.per_minute(), AI_REQUESTS.per_day(), AI_REQUESTS.global_per_day()) == (20, 500, None)

    # A value that is not a whole number, or is negative, keeps the safe default
    monkeypatch.setenv("DISCOVERY_USER_MINUTE_LIMIT", "unlimited")
    monkeypatch.setenv("DISCOVERY_USER_DAILY_LIMIT", "-1")
    assert (DISCOVERY.per_minute(), DISCOVERY.per_day()) == (3, 20)

    # The numbers are read from the environment
    monkeypatch.setenv("DISCOVERY_USER_MINUTE_LIMIT", "7")
    assert DISCOVERY.per_minute() == 7


def test_paid_call_limit_holds_when_the_database_cannot_be_reached(monkeypatch):
    """The in-process count is the fallback: a database failure must not lift the limit."""
    _set_discovery_limits(monkeypatch, per_minute=2, per_day=50, everyone_per_day=50)
    broken_db = MagicMock()
    broken_db.query.side_effect = RuntimeError("database is down")
    broken_db.add.side_effect = RuntimeError("database is down")
    limiter = PaidCallLimiter()
    user = SimpleNamespace(id="user-without-database")

    limiter.enforce(broken_db, user, DISCOVERY, "test")
    limiter.enforce(broken_db, user, DISCOVERY, "test")
    with pytest.raises(HTTPException) as refused:
        limiter.enforce(broken_db, user, DISCOVERY, "test")
    assert refused.value.status_code == 429

    # Zero switches the paid work off completely
    monkeypatch.setenv("DISCOVERY_USER_DAILY_LIMIT", "0")
    with pytest.raises(HTTPException) as switched_off:
        PaidCallLimiter().enforce(broken_db, SimpleNamespace(id="another-user"), DISCOVERY, "test")
    assert switched_off.value.status_code == 429


def test_interactive_discovery_results_belong_to_the_caller(db_session, api_client, fake_discovery):
    shared = Opportunity(title="Shared catalog entry", institution="Open Institute", url="https://example.test/shared")
    db_session.add(shared)
    db_session.commit()
    shared_id = shared.id

    fake_discovery.candidates = [
        _candidate("https://example.test/found"),
        _candidate("https://example.test/shared", title="Shared catalog entry, found again"),
    ]
    alpha = create_test_user(db_session, full_name="Alpha Student")
    bravo = create_test_user(db_session, full_name="Bravo Student")
    alpha_org = db_session.query(Membership).filter_by(user_id=alpha.id).one().organization_id
    bravo_org = db_session.query(Membership).filter_by(user_id=bravo.id).one().organization_id

    first = api_client.post(DISCOVER_URL, json=DISCOVER_BODY, headers=auth_headers(alpha))
    assert first.status_code == 200
    first_ids = {o["id"] for o in first.json()["opportunities"]}

    # The pipeline was told who is asking
    assert fake_discovery.calls[-1]["user_id"] == alpha.id
    assert fake_discovery.calls[-1]["organization_id"] == alpha_org

    # What was found belongs to the caller's workspace; the catalog entry was reused, not copied
    found_by_alpha = db_session.query(Opportunity).filter_by(url="https://example.test/found").one()
    assert found_by_alpha.organization_id == alpha_org
    assert first_ids == {found_by_alpha.id, shared_id}
    assert db_session.query(Opportunity).filter_by(url="https://example.test/shared").count() == 1

    # Another user cannot see it...
    assert api_client.get(f"/api/v1/opportunities/{found_by_alpha.id}", headers=auth_headers(bravo)).status_code == 404
    assert api_client.get(f"/api/v1/opportunities/{found_by_alpha.id}", headers=auth_headers(alpha)).status_code == 200

    # ...and their own search of the same page gives them their own row, not the first user's
    second = api_client.post(DISCOVER_URL, json=DISCOVER_BODY, headers=auth_headers(bravo))
    assert second.status_code == 200
    second_ids = {o["id"] for o in second.json()["opportunities"]}
    assert found_by_alpha.id not in second_ids
    assert shared_id in second_ids
    owners = {o.organization_id for o in db_session.query(Opportunity).filter_by(url="https://example.test/found")}
    assert owners == {alpha_org, bravo_org}


def test_interactive_discovery_gives_an_older_account_its_own_workspace(db_session, api_client, fake_discovery):
    """An account created before workspaces existed must not have its finds land in the shared catalog."""
    legacy = create_test_user(db_session, with_workspace=False)
    assert db_session.query(Membership).filter_by(user_id=legacy.id).count() == 0

    assert api_client.post(DISCOVER_URL, json=DISCOVER_BODY, headers=auth_headers(legacy)).status_code == 200

    membership = db_session.query(Membership).filter_by(user_id=legacy.id).one()
    assert membership.role == "OWNER"
    found = db_session.query(Opportunity).filter_by(url="https://example.test/found").one()
    assert found.organization_id == membership.organization_id


def test_service_wide_discovery_is_for_operators_and_is_limited(db_session, api_client, monkeypatch):
    _set_discovery_limits(monkeypatch, per_minute=2, per_day=50, everyone_per_day=50)
    crawl = AsyncMock(return_value=DiscoveryRunSummary(execution_id="TAYO-DISC-TEST", started_at=datetime.now(UTC)))
    scheduler_pass = AsyncMock(return_value={"status": "SUCCESS"})
    monkeypatch.setattr("app.routers.v1_opportunities.opportunity_manager.run_discovery", crawl)
    monkeypatch.setattr("app.discovery.scheduler.discovery_scheduler.execute_discovery_pass", scheduler_pass)

    member = auth_headers(create_test_user(db_session))
    operator = auth_headers(create_test_user(db_session, role="ADMIN"))
    discover = "/api/v1/opportunities/discover"
    run_now = "/api/v1/opportunities/scheduler/run-now"

    # No token, or an ordinary account: nothing runs
    for url in (discover, run_now):
        assert api_client.post(url).status_code == 401
        assert api_client.post(url, headers=member).status_code == 403
    crawl.assert_not_awaited()
    scheduler_pass.assert_not_awaited()

    # An operator can start them, and each start is counted
    assert api_client.post(discover, json={"source_ids": ["nsf_reu"]}, headers=operator).status_code == 200
    assert api_client.post(run_now, headers=operator).status_code == 200
    assert crawl.await_count == 1
    assert scheduler_pass.await_count == 1

    # Past the limit both answer 429 and start nothing
    for url in (discover, run_now):
        refused = api_client.post(url, headers=operator)
        assert refused.status_code == 429
        assert "per minute" in refused.json()["detail"]
    assert crawl.await_count == 1
    assert scheduler_pass.await_count == 1

    # A service-wide run feeds the shared catalog: it is not tied to a workspace
    assert crawl.await_args.kwargs.get("organization_id") is None


def test_reading_integration_status_never_starts_a_billed_probe(db_session, api_client, monkeypatch):
    """A probe of Tavily, Exa or Firecrawl is a real paid request: only an operator may start one."""
    _set_discovery_limits(monkeypatch, per_minute=2, per_day=50, everyone_per_day=50)
    probe = AsyncMock(return_value={"tavily": "HEALTHY"})
    monkeypatch.setattr("app.routers.v1_integrations.integration_health_service.check_all", probe)

    member = auth_headers(create_test_user(db_session))
    operator = auth_headers(create_test_user(db_session, role="ADMIN"))

    for path in ("/api/v1/integrations", "/api/v1/integrations/health", "/api/v1/integrations/providers"):
        assert api_client.get(path).status_code == 401
        assert api_client.get(path, headers=member).status_code == 200
    overview = api_client.get("/api/v1/integrations", headers=member).json()
    assert overview["total_integrations"] >= 8
    assert set(overview["health_map"]) >= {"tavily", "exa", "firecrawl"}
    probe.assert_not_awaited()

    # An ordinary account cannot force a probe
    assert api_client.get("/api/v1/integrations?refresh=true", headers=member).status_code == 403
    assert api_client.get("/api/v1/integrations/health?force=true", headers=member).status_code == 403
    assert api_client.post("/api/v1/integrations/health/probe", headers=member).status_code == 403
    assert api_client.get("/api/v1/integrations/usage", headers=member).status_code == 403
    probe.assert_not_awaited()

    # An operator can, and each probe counts against the discovery limits
    assert api_client.post("/api/v1/integrations/health/probe", headers=operator).status_code == 200
    assert api_client.get("/api/v1/integrations/health?force=true", headers=operator).status_code == 200
    assert probe.await_count == 2
    assert api_client.get("/api/v1/integrations?refresh=true", headers=operator).status_code == 429
    assert api_client.post("/api/v1/integrations/health/probe", headers=operator).status_code == 429
    assert probe.await_count == 2


def test_document_upload_size_cap_and_ai_request_limit(db_session, api_client, monkeypatch):
    user = create_test_user(db_session)
    headers = auth_headers(user)
    upload = "/api/v1/profile/documents/upload"

    # A document over the size limit is refused before anything is read or stored
    monkeypatch.setenv("MAX_UPLOAD_BYTES", "64")
    too_big = api_client.post(upload, files={"file": ("cv.txt", b"x" * 65, "text/plain")}, headers=headers)
    assert too_big.status_code == 413
    assert db_session.query(Profile).count() == 0
    assert db_session.query(AuditLog).filter_by(action="PAID_CALL").count() == 0
    monkeypatch.delenv("MAX_UPLOAD_BYTES")

    # Reading a document calls a language model, so uploads count against the caller's allowance
    monkeypatch.setenv("MAX_USER_MINUTE_REQUESTS", "1")
    resume = {"file": ("cv.txt", b"Test Scholar\nSkills: Python, PyTorch\nEducation: B.S. Computer Science", "text/plain")}
    assert api_client.post(upload, files=resume, headers=headers).status_code == 201

    refused = api_client.post(upload, files=resume, headers=headers)
    assert refused.status_code == 429
    assert refused.json()["detail"] == (
        "Too many AI requests: the limit is 1 per minute. Please wait a minute and try again."
    )

    # Drafting an outreach message is counted in the same allowance
    opportunity = Opportunity(title="Shared catalog entry", institution="Open Institute", url="https://example.test/shared")
    db_session.add(opportunity)
    db_session.flush()
    match = Match(user_id=user.id, opportunity_id=opportunity.id, overall_score=0.7, why_matched="fit", why_not_matched="-")
    db_session.add(match)
    db_session.commit()
    drafted = api_client.post("/api/v1/outreach/drafts/generate", json={"match_id": match.id}, headers=headers)
    assert drafted.status_code == 429
    assert db_session.query(OutreachDraft).count() == 0


def test_signed_in_user_can_complete_the_whole_journey(db_session, api_client, fake_discovery):
    """
    Everything the web client does for one user still works with a session token:
    sign up, sign in, upload a resume, search, match, plan, draft, edit, approve, dashboard, export.
    """
    credentials = {"email": f"journey_{uuid.uuid4().hex[:8]}@example.test", "password": f"throwaway-{uuid.uuid4().hex}"}
    signed_up = api_client.post("/api/v1/auth/signup", json={**credentials, "full_name": "Journey Tester"})
    assert signed_up.status_code == 201
    signed_in = api_client.post("/api/v1/auth/login", json=credentials)
    assert signed_in.status_code == 200
    headers = {"Authorization": f"Bearer {signed_in.json()['access_token']}"}
    user_id = signed_in.json()["user"]["id"]
    assert api_client.get("/api/v1/auth/me", headers=headers).json()["id"] == user_id

    # Profile: none yet, then built from the uploaded document
    assert api_client.get("/api/v1/profile/me", headers=headers).status_code == 404
    resume = (
        "Journey Tester\nEducation: B.S. Computer Science\n"
        "Skills: Python, PyTorch, Robotics, Computer Vision\n"
        "Research interests: Robot Learning\n"
    )
    uploaded = api_client.post(
        "/api/v1/profile/documents/upload",
        files={"file": ("cv.txt", resume.encode("utf-8"), "text/plain")},
        headers=headers,
    )
    assert uploaded.status_code == 201
    assert uploaded.json()["user_id"] == user_id
    profile = api_client.get("/api/v1/profile/me", headers=headers)
    assert profile.status_code == 200
    assert profile.json()["user_id"] == user_id

    # Search (stand-in pipeline), then list, search and read what was found
    found = api_client.post(DISCOVER_URL, json=DISCOVER_BODY, headers=headers)
    assert found.status_code == 200
    opportunity_id = found.json()["opportunities"][0]["id"]
    assert api_client.get("/api/v1/opportunities", headers=headers).json()["total"] == 1
    assert api_client.get("/api/v1/search?q=Robot", headers=headers).json()["total"] == 1
    assert api_client.get(f"/api/v1/opportunities/{opportunity_id}", headers=headers).status_code == 200

    # Match, gaps, action plan
    match = api_client.post("/api/v1/matches/calculate", json={"opportunity_id": opportunity_id}, headers=headers)
    assert match.status_code == 200
    match_id = match.json()["id"]
    assert match.json()["user_id"] == user_id
    assert [m["id"] for m in api_client.get("/api/v1/matches", headers=headers).json()] == [match_id]
    assert api_client.get(f"/api/v1/matches/{match_id}", headers=headers).status_code == 200
    assert api_client.get(f"/api/v1/matches/{match_id}/gaps", headers=headers).status_code == 200
    plan = api_client.get(f"/api/v1/matches/{match_id}/action-plan", headers=headers).json()
    assert len(plan) >= 1
    done = api_client.patch(f"/api/v1/action-plans/{plan[0]['id']}", json={"status": "COMPLETED"}, headers=headers)
    assert done.status_code == 200
    assert done.json()["status"] == "COMPLETED"

    # Outreach: draft (the web client also sends a tone), edit, approve
    draft = api_client.post(
        "/api/v1/outreach/drafts/generate",
        json={"match_id": match_id, "tone": "PROFESSIONAL_ACADEMIC"},
        headers=headers,
    )
    assert draft.status_code == 201
    draft_id = draft.json()["id"]
    assert draft.json()["status"] == "DRAFTED"
    edited = api_client.patch(
        f"/api/v1/outreach/drafts/{draft_id}", json={"subject": "A better subject", "body": "A better body"}, headers=headers
    )
    assert edited.json()["subject"] == "A better subject"
    approved = api_client.post(
        f"/api/v1/outreach/drafts/{draft_id}/approve", json={"notes": "Approved via TAYO Web Interface"}, headers=headers
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "APPROVED"
    assert approved.json()["approved_by"] == user_id
    assert approved.json()["auto_send_enforced"] is True
    assert [d["id"] for d in api_client.get("/api/v1/outreach/drafts", headers=headers).json()] == [draft_id]

    # Outcome, feedback, dashboard, export
    outcome = api_client.post(
        "/api/v1/outcomes", json={"outcome_status": "APPLIED", "opportunity_id": opportunity_id}, headers=headers
    )
    assert outcome.status_code == 201
    assert api_client.post("/api/v1/feedback", json={"category": "useful", "rating": 5}, headers=headers).status_code == 201
    summary = api_client.get("/api/v1/dashboard/summary", headers=headers).json()
    assert summary["user_id"] == user_id
    assert summary["matches_count"] == 1
    assert summary["opportunities_count"] == 1
    assert summary["profile"]["exists"] is True
    export = api_client.get("/api/v1/export/excel", headers=headers)
    assert export.status_code == 200
    assert export.content[:2] == b"PK"  # an .xlsx file is a zip archive
