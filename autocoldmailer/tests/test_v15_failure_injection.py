"""
TAYO V15 Failure Injection & Graceful Degradation Test Suite
Master Engineering Directive V15.0

Simulates adverse conditions:
1. Search provider timeout & resilient routing to remaining providers
2. Email delivery failure handling (raises IntegrationUnavailableError, AUTO_SEND=false lock preservation)
3. Database outage handling in readiness probes (HTTP 503)
"""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.agents.research.orchestrator import ResearchOrchestrator
from app.database import get_db
from app.integrations.email.base import EmailMessage
from app.integrations.email.resend import ResendProvider
from app.integrations.exceptions import IntegrationUnavailableError
from app.main import app

client = TestClient(app)


@pytest.mark.asyncio
async def test_search_provider_timeout_fallback_to_openalex():
    """Verify ResearchOrchestrator degrades safely when a provider times out, falling back to remaining pipeline."""
    orchestrator = ResearchOrchestrator()

    # Mock Tavily provider to simulate timeout
    mock_tavily = AsyncMock()
    mock_tavily.search.side_effect = TimeoutError("Tavily search timeout (15000ms)")
    mock_tavily.provider_name = "tavily"
    orchestrator.tavily = mock_tavily

    # Run discovery pipeline - Tavily times out, but pipeline gracefully recovers via remaining providers
    candidates = await orchestrator.execute_discovery_pipeline("reinforcement learning in robotics", max_candidates=2)
    assert len(candidates) >= 1
    # Pipeline successfully recovered candidates despite Tavily timing out
    assert any(c.title for c in candidates)


@pytest.mark.asyncio
async def test_email_provider_failure_does_not_crash_and_guarantees_no_autosend():
    """Verify that email delivery failure raises controlled IntegrationUnavailableError and guarantees no auto-send."""
    resend = ResendProvider(api_key="re_test_key_fail_123")
    resend.max_retries = 0  # speed up test

    msg = EmailMessage(
        to_email="applicant@tayo.edu",
        subject="Action Required: Approval Needed",
        html_content="<p>Your outreach draft is ready for review.</p>",
    )

    with patch("httpx.AsyncClient.post") as mock_post:
        mock_resp = MagicMock()
        mock_resp.status_code = 500
        mock_resp.text = "Internal Server Error"
        mock_resp.json.return_value = {"message": "Provider outage"}
        mock_post.return_value = mock_resp

        with pytest.raises(IntegrationUnavailableError):
            await resend.send_email(msg)

    # Mandatory safety check: EmailRouter permanently blocks OUTREACH when AUTO_SEND=false
    from app.integrations.email.router import EmailRouter
    router = EmailRouter()
    assert router.auto_send_enabled is False

    outreach_msg = EmailMessage(
        to_email="professor@stanford.edu",
        subject="Prospective Research Inquiry",
        html_content="<p>Dear Professor...</p>",
        message_type="OUTREACH",
    )
    delivery = await router.send(outreach_msg)
    assert delivery.status == "BLOCKED_SAFETY_GATE"
    assert "AUTO_SEND is false" in (delivery.error or "")


def test_database_temporary_failure_readiness_probe_returns_503():
    """Verify /readyz returns HTTP 503 during simulated database disconnection."""
    def mock_broken_db():
        mock_session = MagicMock()
        mock_session.execute.side_effect = Exception("OperationalError: connection lost")
        yield mock_session

    app.dependency_overrides[get_db] = mock_broken_db
    try:
        resp = client.get("/readyz")
        assert resp.status_code == 503
        assert "Database unavailable" in resp.json()["detail"]
    finally:
        app.dependency_overrides.pop(get_db, None)
