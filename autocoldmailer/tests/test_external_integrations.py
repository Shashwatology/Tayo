"""
TAYO External Intelligence & Product Services Unit & Integration Tests
Master Engineering Directive V13.0
Covers Tavily, Exa, Firecrawl, OpenAlex, USAJobs, Resend, Brevo, EmailRouter, PostHog, and SourceRegistry.
"""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.integrations.academic.openalex import OpenAlexProvider
from app.integrations.analytics.base import AnalyticsEvent, sanitize_event_properties
from app.integrations.analytics.posthog import PostHogProvider
from app.integrations.base import IntegrationHealthStatus
from app.integrations.email.base import EmailDeliveryResult, EmailMessage
from app.integrations.email.brevo import BrevoProvider
from app.integrations.email.resend import ResendProvider
from app.integrations.email.router import EmailRouter
from app.integrations.exceptions import (
    IntegrationAuthError,
    IntegrationConfigError,
    IntegrationRateLimitError,
    IntegrationSSRFError,
    IntegrationUnavailableError,
)
from app.integrations.jobs.base import JobSearchQuery
from app.integrations.jobs.usajobs import USAJobsProvider
from app.integrations.registry import integration_registry
from app.integrations.scraping.base import ScrapeRequest
from app.integrations.scraping.firecrawl import FirecrawlProvider
from app.integrations.search.base import SearchQuery
from app.integrations.search.exa import ExaProvider
from app.integrations.search.tavily import TavilyProvider
from app.sources.registry import source_registry

# ==============================================================================
# 1. TAVILY TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_tavily_search_success():
    provider = TavilyProvider(api_key="tvly-mock-key")
    mock_resp = MagicMock(
        status_code=200,
        json=lambda: {
            "results": [
                {
                    "title": "Stanford AI Summer Research",
                    "url": "https://ai.stanford.edu/summer",
                    "content": "Exciting research opportunities for students.",
                    "score": 0.95,
                    "published_date": "2026-05-01",
                }
            ]
        },
    )

    with patch("httpx.AsyncClient.post", new_callable=AsyncMock, return_value=mock_resp):
        res = await provider.search(SearchQuery(query="Stanford AI"))
        assert res.total_results == 1
        assert res.results[0].title == "Stanford AI Summer Research"
        assert res.results[0].domain == "ai.stanford.edu"
        assert res.provider == "tavily"


@pytest.mark.asyncio
async def test_tavily_missing_key():
    provider = TavilyProvider(api_key="")
    with patch.dict("os.environ", {"TAVILY_API_KEY": ""}):
        assert not provider.is_configured
        with pytest.raises(IntegrationConfigError):
            await provider.search(SearchQuery(query="test"))


@pytest.mark.asyncio
async def test_tavily_rate_limit_429():
    provider = TavilyProvider(api_key="tvly-mock-key")
    mock_resp = MagicMock(status_code=429, text="Rate limit exceeded")
    with patch("httpx.AsyncClient.post", new_callable=AsyncMock, return_value=mock_resp):
        with pytest.raises(IntegrationRateLimitError):
            await provider.search(SearchQuery(query="test"))


# ==============================================================================
# 2. EXA TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_exa_search_success():
    provider = ExaProvider(api_key="exa-mock-key")
    mock_resp = MagicMock(
        status_code=200,
        json=lambda: {
            "results": [
                {
                    "id": "item-123",
                    "title": "Machine Learning Lab Opening",
                    "url": "https://lab.berkeley.edu/openings",
                    "score": 0.92,
                    "text": "Postdoctoral and pre-doctoral positions available.",
                    "author": "Prof. Smith",
                }
            ]
        },
    )

    with patch("httpx.AsyncClient.post", new_callable=AsyncMock, return_value=mock_resp):
        res = await provider.search(SearchQuery(query="ML lab", search_type="scholarly"))
        assert res.total_results == 1
        assert res.results[0].domain == "lab.berkeley.edu"
        assert "EXA_RESEARCH_PAPER" in res.results[0].source_type


@pytest.mark.asyncio
async def test_exa_auth_error_401():
    provider = ExaProvider(api_key="invalid-key")
    mock_resp = MagicMock(status_code=401, text="Unauthorized")
    with patch("httpx.AsyncClient.post", new_callable=AsyncMock, return_value=mock_resp):
        with pytest.raises(IntegrationAuthError):
            await provider.search(SearchQuery(query="test"))


# ==============================================================================
# 3. FIRECRAWL TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_firecrawl_scrape_success():
    provider = FirecrawlProvider(api_key="fc-mock-key")
    mock_resp = MagicMock(
        status_code=200,
        json=lambda: {
            "data": {
                "markdown": "# Fellowship Guidelines\nDetails on funding and eligibility.",
                "metadata": {
                    "title": "Fellowship Page",
                    "sourceURL": "https://example.com/fellowship",
                    "statusCode": 200,
                },
            }
        },
    )

    with patch("httpx.AsyncClient.post", new_callable=AsyncMock, return_value=mock_resp):
        res = await provider.scrape(ScrapeRequest(url="https://example.com/fellowship"))
        assert res.title == "Fellowship Page"
        assert "Fellowship Guidelines" in res.markdown
        assert res.domain == "example.com"


@pytest.mark.asyncio
async def test_firecrawl_ssrf_blocked():
    provider = FirecrawlProvider(api_key="fc-mock-key")
    # Private IP or localhost
    with pytest.raises(IntegrationSSRFError):
        await provider.scrape(ScrapeRequest(url="http://127.0.0.1:8000/internal-admin"))

    with pytest.raises(IntegrationSSRFError):
        await provider.scrape(ScrapeRequest(url="http://169.254.169.254/latest/meta-data/"))


# ==============================================================================
# 4. OPENALEX TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_openalex_works_and_authors():
    provider = OpenAlexProvider(api_key="test-key")
    mock_resp = MagicMock(
        status_code=200,
        json=lambda: {
            "results": [
                {
                    "id": "W12345",
                    "title": "Deep Neural Networks for Genomics",
                    "publication_year": 2026,
                    "doi": "10.1000/182",
                    "cited_by_count": 42,
                    "authorships": [{"author": {"display_name": "Dr. Researcher"}}],
                    "primary_topic": {"display_name": "Computational Biology"},
                }
            ]
        },
    )

    with patch("httpx.AsyncClient.get", new_callable=AsyncMock, return_value=mock_resp):
        works = await provider.search_works("Genomics", per_page=1)
        assert len(works) == 1
        assert works[0].title == "Deep Neural Networks for Genomics"
        assert works[0].authors == ["Dr. Researcher"]
        assert works[0].cited_by_count == 42


@pytest.mark.asyncio
async def test_openalex_sends_a_contact_address_only_when_one_is_configured(monkeypatch):
    """No address is built into the code: the User-Agent names one only if OPENALEX_MAILTO is set."""
    mock_resp = MagicMock(status_code=200, json=lambda: {"results": []})

    # Not configured: no address, and nothing that looks like one
    monkeypatch.delenv("OPENALEX_MAILTO", raising=False)
    provider = OpenAlexProvider()
    assert provider.mailto is None
    with patch("httpx.AsyncClient.get", new_callable=AsyncMock, return_value=mock_resp) as sent:
        await provider.search_works("Genomics", per_page=1)
    user_agent = sent.await_args.kwargs["headers"]["User-Agent"]
    assert user_agent == "TAYO-Academic-Intelligence/1.0"
    assert "@" not in user_agent and "mailto" not in user_agent

    monkeypatch.setenv("OPENALEX_MAILTO", "   ")
    assert OpenAlexProvider().mailto is None

    # Configured: the project mailbox from the environment is used
    monkeypatch.setenv("OPENALEX_MAILTO", "research-contact@example.test")
    with patch("httpx.AsyncClient.get", new_callable=AsyncMock, return_value=mock_resp) as sent:
        await OpenAlexProvider().search_works("Genomics", per_page=1)
    assert sent.await_args.kwargs["headers"]["User-Agent"] == (
        "TAYO-Academic-Intelligence/1.0 (mailto:research-contact@example.test)"
    )


# ==============================================================================
# 5. USAJOBS TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_usajobs_search():
    provider = USAJobsProvider(api_key="test-key", user_agent="test@example.com")
    mock_resp = MagicMock(
        status_code=200,
        json=lambda: {
            "SearchResult": {
                "SearchResultItems": [
                    {
                        "MatchedObjectDescriptor": {
                            "PositionID": "USA-999",
                            "PositionTitle": "Student Trainee (Computer Science)",
                            "OrganizationName": "NASA Goddard Space Flight Center",
                            "PositionURI": "https://usajobs.gov/job/999",
                            "ApplyURI": ["https://usajobs.gov/apply/999"],
                            "PositionLocation": [{"LocationName": "Greenbelt, MD"}],
                            "PositionLocationDisplay": "Greenbelt, MD",
                            "UserArea": {"Details": {"JobSummary": "Summer student internship."}},
                        }
                    }
                ]
            }
        },
    )

    with patch("httpx.AsyncClient.get", new_callable=AsyncMock, return_value=mock_resp):
        jobs = await provider.search_jobs(JobSearchQuery(keyword="NASA intern"))
        assert len(jobs) == 1
        assert jobs[0].title == "Student Trainee (Computer Science)"
        assert jobs[0].organization == "NASA Goddard Space Flight Center"
        assert jobs[0].verification_status == "OFFICIAL_API_VERIFIED"


# ==============================================================================
# 6. EMAIL PROVIDERS & EMAIL ROUTER TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_resend_send_success():
    provider = ResendProvider(api_key="re_mock_key")
    mock_resp = MagicMock(status_code=200, json=lambda: {"id": "resend_msg_001"})

    with patch("httpx.AsyncClient.post", new_callable=AsyncMock, return_value=mock_resp):
        msg = EmailMessage(
            to_email="candidate@example.com",
            subject="Verification Code",
            html_content="<p>Your code is 123456</p>",
        )
        res = await provider.send_email(msg)
        assert res.status == "SENT"
        assert res.message_id == "resend_msg_001"
        assert res.provider == "resend"


@pytest.mark.asyncio
async def test_email_router_failover_resend_to_brevo():
    # Primary fails with 500; Secondary succeeds
    mock_primary = ResendProvider(api_key="re_key")
    mock_fallback = BrevoProvider(api_key="br_key")

    mock_fail = MagicMock(status_code=500, text="Internal Server Error")
    mock_succ = MagicMock(status_code=201, json=lambda: {"messageId": "brevo_msg_002"})

    router = EmailRouter(primary_provider=mock_primary, fallback_provider=mock_fallback)

    async def side_effect(url, **kwargs):
        if "resend" in url:
            return mock_fail
        return mock_succ

    with patch("httpx.AsyncClient.post", new_callable=AsyncMock, side_effect=side_effect):
        msg = EmailMessage(
            to_email="user@example.com",
            subject="System Notice",
            html_content="<p>Notice</p>",
            idempotency_key="idemp_101",
        )
        result = await router.send(msg)
        assert result.status == "SENT"
        assert result.provider == "brevo"
        assert result.message_id == "brevo_msg_002"

        # Check idempotency deduplication on second call
        cached_result = await router.send(msg)
        assert cached_result.execution_id == "idemp_101"


@pytest.mark.asyncio
async def test_email_router_blocks_outreach_when_auto_send_false():
    router = EmailRouter()
    with patch.dict("os.environ", {"AUTO_SEND": "false"}):
        msg = EmailMessage(
            to_email="professor@stanford.edu",
            subject="Cold Outreach",
            html_content="<p>Hello Professor</p>",
            message_type="OUTREACH",
        )
        res = await router.send(msg)
        assert res.status == "BLOCKED_SAFETY_GATE"
        assert "human approval" in res.error.lower()


# ==============================================================================
# 7. POSTHOG PRIVACY TESTS
# ==============================================================================

def test_sanitize_event_properties():
    raw_props = {
        "event_id": 123,
        "applicant_name": "John Doe",
        "password": "secret_password_here",
        "api_key": "tvly-super-secret",
        "resume_text": "Here is my full confidential resume text...",
        "role_category": "COMPUTER_SCIENCE",
    }
    clean = sanitize_event_properties(raw_props)

    assert "password" not in clean
    assert "api_key" not in clean
    assert "resume_text" not in clean
    assert clean["event_id"] == 123
    assert clean["role_category"] == "COMPUTER_SCIENCE"


@pytest.mark.asyncio
async def test_posthog_disabled_mode_does_not_crash():
    provider = PostHogProvider(api_key="")
    with patch.dict("os.environ", {"POSTHOG_ENABLED": "false"}):
        ev = AnalyticsEvent(
            event_name="login_completed",
            distinct_id="usr_123",
            properties={"method": "jwt"},
        )
        ok = await provider.capture(ev)
        assert ok is True


# ==============================================================================
# 8. REGISTRY RESOLUTION TESTS
# ==============================================================================

def test_integration_registry_contents():
    providers = integration_registry.list_all()
    names = [p.provider_name for p in providers]
    for required in ["tavily", "exa", "firecrawl", "openalex", "usajobs", "resend", "brevo", "posthog"]:
        assert required in names


def test_source_registry_v13_integration():
    for source_id in ["tavily", "exa", "firecrawl", "openalex", "usajobs", "stanford_sail", "nsf_reu"]:
        adapter = source_registry.get_adapter(source_id)
        assert adapter is not None
        meta = source_registry.get_metadata(source_id)
        assert meta is not None
        assert meta.id == source_id
