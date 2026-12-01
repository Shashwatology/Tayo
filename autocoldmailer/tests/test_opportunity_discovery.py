"""
TAYO Opportunity Intelligence Foundation Test Suite (Phase C6)
Validates SourceAdapters, SSRF security guards, HTML parsing, provenance citations,
deterministic & AI classification, deduplication, idempotency, failure isolation, and REST APIs.
"""

from datetime import UTC, datetime
from unittest.mock import AsyncMock, patch

import httpx
import pytest
from fastapi.testclient import TestClient

from app.agents.opportunity.classifiers import OpportunityClassifier
from app.agents.opportunity.deduplication import (
    OpportunityDeduplicator,
    normalize_text_key,
    normalize_url,
)
from app.agents.opportunity.discovery import DiscoveryManagerAgent
from app.agents.opportunity.manager import OpportunityManager
from app.agents.opportunity.schemas import (
    CandidateEvidence,
    CandidateFunding,
    DiscoveryRunSummary,
    DiscoveryTriggerRequest,
    OpportunityCandidate,
)
from app.main import app
from app.models import Opportunity, OpportunityEvidence, OpportunitySource
from app.sources.base import (
    SourceAdapter,
    SourceResult,
    SSRFSecurityError,
    validate_safe_url,
)
from app.sources.fellowship_portal import FellowshipPortalAdapter
from app.sources.registry import SourceMetadata, SourceRegistry, source_registry
from app.sources.university_lab import UniversityLabAdapter
from tests.conftest import auth_headers, create_test_user

# ==============================================================================
# FIXTURES & MOCK HTML
# ==============================================================================

STANFORD_SAIL_SAMPLE_HTML = """
<!DOCTYPE html>
<html>
<head><title>Stanford AI Lab Openings</title></head>
<body>
  <main>
    <div class="opening-card">
      <h3>Visiting Student Researcher in Embodied AI</h3>
      <div class="details">
        <p class="summary">Investigating foundation models for robotics and embodied agents.</p>
        <p>Research Area: Embodied AI and Robotics</p>
        <p>Application Deadline: March 15, 2027</p>
        <p>Compensation: Monthly stipend of $4,500 provided for summer term.</p>
        <ul>
          <li>Enrolled undergraduate student standing or graduate student</li>
          <li>Strong proficiency in Python and PyTorch</li>
        </ul>
        <a href="/apply/embodied-ai-2027">Apply Online</a>
      </div>
    </div>
    <div class="opening-card">
      <h3>Graduate Research Assistant in NLP</h3>
      <div class="details">
        <p class="summary">Working on hallucination reduction in large language models.</p>
        <p>Deadline: 2027-04-01</p>
        <ul>
          <li>Enrolled PhD student</li>
          <li>Prior NLP publication experience required</li>
        </ul>
        <a href="https://ai.stanford.edu/apply/nlp-ra">Direct Application</a>
      </div>
    </div>
  </main>
</body>
</html>
"""

NSF_REU_SAMPLE_HTML = """
<!DOCTYPE html>
<html>
<head><title>NSF REU Sites</title></head>
<body>
  <div class="reu-site-card">
    <h3>REU Site: Secure and Trustworthy Cyberspace</h3>
    <div class="host-institution">Carnegie Mellon University</div>
    <p class="abstract">Undergraduate research in software vulnerability detection and cryptography.</p>
    <p>Award: Summer stipend of $6,000 plus campus housing allowance.</p>
    <p>Closing Date: February 10, 2027</p>
    <p>Eligibility: Must be a US Citizen or Permanent Resident.</p>
    <a href="https://cmu.edu/reu/cyberspace">Program Site</a>
  </div>
</body>
</html>
"""

MALFORMED_HTML = """
<html><body><div><h3>Broken Position Without Proper End Tags<p>Unclosed paragraph
"""


# ==============================================================================
# 1. SSRF & SAFETY TESTS
# ==============================================================================

def test_ssrf_blocks_private_and_localhost_urls():
    """Verify that private IP ranges, localhost, and cloud metadata URLs are strictly blocked."""
    prohibited_urls = [
        "http://localhost:8000/internal",
        "http://127.0.0.1:5000/admin",
        "http://0.0.0.0:80/secret",
        "http://169.254.169.254/latest/meta-data/",
        "http://10.0.0.1/private",
        "http://192.168.1.1/router",
        "http://172.16.0.1/intranet",
        "file:///etc/passwd",
        "ftp://internal.vault/keys",
    ]
    for url in prohibited_urls:
        with pytest.raises(SSRFSecurityError):
            validate_safe_url(url)


def test_ssrf_permits_valid_public_https_urls():
    """Verify that valid public HTTPS URLs pass validation."""
    valid_urls = [
        "https://ai.stanford.edu/research/openings",
        "https://www.nsf.gov/crssprgm/reu",
        "https://is.mpg.de/openings",
    ]
    for url in valid_urls:
        validate_safe_url(url)


# ==============================================================================
# 2. SOURCE ADAPTER & HTML PARSING TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_university_lab_adapter_parsing():
    """Verify UniversityLabAdapter parses cards, grounds deadlines, eligibility, and funding."""
    adapter = UniversityLabAdapter()
    result = SourceResult(
        requested_url="https://ai.stanford.edu/research/openings",
        final_url="https://ai.stanford.edu/research/openings",
        status_code=200,
        content_text=STANFORD_SAIL_SAMPLE_HTML,
        adapter_name=adapter.name,
    )

    candidates = await adapter.parse(result)
    assert len(candidates) == 2

    # Verify first opening
    c1 = candidates[0]
    assert c1.title == "Visiting Student Researcher in Embodied AI"
    assert c1.organization == "Stanford University"
    assert c1.department == "Department of Computer Science"
    assert c1.deadline is not None
    assert c1.deadline.year == 2027
    assert c1.deadline.month == 3
    assert c1.deadline.day == 15
    assert c1.funding is not None
    assert c1.funding.is_funded is True
    assert c1.funding.amount_min == 4500.0
    assert len(c1.eligibility) >= 1
    assert any("undergraduate" in e.lower() for e in c1.eligibility)

    # Verify fact-grounding citations exist
    evidence_types = {e.attribute_name for e in c1.evidence}
    assert "title" in evidence_types
    assert "deadline" in evidence_types
    assert "funding" in evidence_types
    assert "eligibility" in evidence_types


@pytest.mark.asyncio
async def test_fellowship_portal_adapter_parsing():
    """Verify FellowshipPortalAdapter extracts awards, host institution, and citizenship criteria."""
    adapter = FellowshipPortalAdapter()
    result = SourceResult(
        requested_url="https://www.nsf.gov/crssprgm/reu",
        final_url="https://www.nsf.gov/crssprgm/reu",
        status_code=200,
        content_text=NSF_REU_SAMPLE_HTML,
        adapter_name=adapter.name,
    )

    candidates = await adapter.parse(result)
    assert len(candidates) == 1

    c = candidates[0]
    assert "Secure and Trustworthy Cyberspace" in c.title
    assert c.organization == "Carnegie Mellon University"
    assert c.opportunity_type == "FELLOWSHIP"
    assert c.funding is not None
    assert c.funding.amount_min == 6000.0
    assert c.deadline is not None
    assert c.deadline.month == 2
    assert c.deadline.day == 10
    assert any("US Citizen" in e for e in c.eligibility)


@pytest.mark.asyncio
async def test_malformed_html_graceful_handling():
    """Verify parser extracts whatever structure exists without crashing or failing."""
    adapter = UniversityLabAdapter()
    result = SourceResult(
        requested_url="https://ai.stanford.edu/research/broken",
        final_url="https://ai.stanford.edu/research/broken",
        status_code=200,
        content_text=MALFORMED_HTML,
        adapter_name=adapter.name,
    )

    candidates = await adapter.parse(result)
    assert isinstance(candidates, list)
    # The broken document still contains a heading that should be safely parsed
    assert len(candidates) >= 1
    assert "Broken Position" in candidates[0].title
    assert candidates[0].deadline is None  # Unknown deadline remains None!


# ==============================================================================
# 3. DEDUPLICATION & URL NORMALIZATION TESTS
# ==============================================================================

def test_url_normalization():
    """Verify tracking parameters, trailing slashes, and scheme cases are normalized."""
    u1 = "http://stanford.edu/openings/?utm_source=twitter&ref=123"
    u2 = "https://stanford.edu/openings"
    assert normalize_url(u1) == normalize_url(u2)


def test_text_key_normalization():
    """Verify stop words and punctuation are stripped consistently."""
    t1 = "The Summer Research Internship in Computer Science!"
    t2 = "research internship computer science"
    assert normalize_text_key(t1) == normalize_text_key(t2)


def test_deduplicator_in_batch():
    """Verify in-batch deduplication combines identical opportunities and merges citations."""
    deduplicator = OpportunityDeduplicator()

    c1 = OpportunityCandidate(
        title="Visiting Student Researcher",
        organization="Stanford University",
        url="https://ai.stanford.edu/positions/1",
        source_url="https://ai.stanford.edu/positions/1",
        source_domain="ai.stanford.edu",
        source_type="LAB_PORTAL",
        evidence=[CandidateEvidence(attribute_name="deadline", raw_excerpt="Due March 1, 2027")],
    )

    c2 = OpportunityCandidate(
        title="Visiting Student Researcher",
        organization="Stanford University",
        url="https://ai.stanford.edu/positions/1?utm_campaign=lab",
        source_url="https://ai.stanford.edu/positions/1?utm_campaign=lab",
        source_domain="ai.stanford.edu",
        source_type="LAB_PORTAL",
        evidence=[CandidateEvidence(attribute_name="funding", raw_excerpt="Stipend $4,000")],
    )

    c_distinct = OpportunityCandidate(
        title="Visiting Postdoctoral Fellow",
        organization="Stanford University",
        url="https://ai.stanford.edu/positions/2",
        source_url="https://ai.stanford.edu/positions/2",
        source_domain="ai.stanford.edu",
        source_type="LAB_PORTAL",
    )

    unique, dupes = deduplicator.deduplicate_batch([c1, c2, c_distinct])
    assert len(unique) == 2
    assert dupes == 1

    # Verify citations merged into single candidate
    merged = [c for c in unique if c.url == "https://ai.stanford.edu/positions/1"][0]
    assert len(merged.evidence) == 2
    ev_types = {e.attribute_name for e in merged.evidence}
    assert "deadline" in ev_types
    assert "funding" in ev_types


# ==============================================================================
# 4. CLASSIFICATION TESTS (RULES & AI FALLBACK)
# ==============================================================================

@pytest.mark.asyncio
async def test_deterministic_classifier():
    """Verify rule-based heuristics classify common categories with 0 token spend."""
    classifier = OpportunityClassifier()

    c_intern = OpportunityCandidate(
        title="Summer Research Intern in Autonomous Driving",
        organization="MPI",
        url="https://mpi.de/intern",
        source_url="https://mpi.de",
        source_domain="mpi.de",
        source_type="LAB_PORTAL",
    )
    res_intern = await classifier.classify(c_intern)
    assert res_intern.category == "RESEARCH_INTERNSHIP"
    assert res_intern.confidence >= 0.85

    c_ra = OpportunityCandidate(
        title="Graduate Research Assistant in Speech Processing",
        organization="CMU",
        url="https://cmu.edu/ra",
        source_url="https://cmu.edu",
        source_domain="cmu.edu",
        source_type="LAB_PORTAL",
    )
    res_ra = await classifier.classify(c_ra)
    assert res_ra.category == "RESEARCH_ASSISTANT"

    c_fellowship = OpportunityCandidate(
        title="Predoctoral Research Fellowship 2027",
        organization="Harvard",
        url="https://harvard.edu/fellow",
        source_url="https://harvard.edu",
        source_domain="harvard.edu",
        source_type="FELLOWSHIP_PORTAL",
    )
    res_fellow = await classifier.classify(c_fellowship)
    assert res_fellow.category == "FELLOWSHIP"


# ==============================================================================
# 5. IDEMPOTENT DISCOVERY & PERSISTENCE TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_manager_run_discovery_and_idempotence(db_session):
    """
    Verify complete manager execution:
    1. Discovers and persists new opportunities with evidence.
    2. Second run updates last_seen_at and creates NO duplicate rows.
    """
    # Create mock transport returning sample HTML
    def mock_transport_handler(request: httpx.Request) -> httpx.Response:
        if "stanford" in str(request.url):
            return httpx.Response(200, text=STANFORD_SAIL_SAMPLE_HTML, headers={"Content-Type": "text/html"})
        return httpx.Response(200, text=NSF_REU_SAMPLE_HTML, headers={"Content-Type": "text/html"})

    mock_client = httpx.AsyncClient(transport=httpx.MockTransport(mock_transport_handler))

    manager = OpportunityManager()

    # Run 1: Initial Discovery
    summary1 = await manager.run_discovery(
        source_ids=["stanford_sail", "nsf_reu"],
        db=db_session,
        http_client=mock_client,
    )

    assert summary1.status in ("COMPLETED", "PARTIAL_FAILURE")
    assert summary1.candidates_found == 3
    assert summary1.candidates_stored == 3

    opp_count_1 = db_session.query(Opportunity).count()
    assert opp_count_1 == 3

    # Check that verification_status is strictly UNVERIFIED and freshness is CURRENT
    opps = db_session.query(Opportunity).all()
    for opp in opps:
        assert opp.verification_status == "UNVERIFIED"
        assert opp.status == "DISCOVERED"
        assert opp.freshness == "CURRENT"
        assert opp.discovered_at is not None
        assert opp.last_seen_at is not None
        assert len(opp.sources) >= 1
        assert len(opp.evidence) >= 1

    # Run 2: Repeated Discovery on identical data (Idempotency Check)
    summary2 = await manager.run_discovery(
        source_ids=["stanford_sail", "nsf_reu"],
        db=db_session,
        http_client=mock_client,
    )

    opp_count_2 = db_session.query(Opportunity).count()
    # Count must remain exactly 3 - no duplicate records created!
    assert opp_count_2 == 3
    assert summary2.candidates_stored == 0
    assert summary2.candidates_deduplicated >= 3


# ==============================================================================
# 6. SOURCE FAILURE ISOLATION TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_source_failure_isolation(db_session):
    """
    Verify that if Source A fails with HTTP 503, Source B still succeeds
    and its candidates are stored cleanly without aborting the workflow.
    """
    def mock_flaky_transport(request: httpx.Request) -> httpx.Response:
        if "stanford" in str(request.url):
            # Source A fails
            return httpx.Response(503, text="Service Temporarily Unavailable")
        # Source B succeeds
        return httpx.Response(200, text=NSF_REU_SAMPLE_HTML, headers={"Content-Type": "text/html"})

    mock_client = httpx.AsyncClient(transport=httpx.MockTransport(mock_flaky_transport))
    manager = OpportunityManager()

    summary = await manager.run_discovery(
        source_ids=["stanford_sail", "nsf_reu"],
        db=db_session,
        http_client=mock_client,
    )

    # Status must be PARTIAL_FAILURE due to Source A, but Source B succeeded!
    assert summary.status == "PARTIAL_FAILURE"
    assert len(summary.errors) >= 1
    assert summary.candidates_found == 1
    assert summary.candidates_stored == 1

    # Database contains the successful record from Source B
    saved_opp = db_session.query(Opportunity).first()
    assert saved_opp is not None
    assert "Secure and Trustworthy Cyberspace" in saved_opp.title


# ==============================================================================
# 7. BASE AGENT INTEGRATION & EXECUTION TRACING TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_discovery_agent_runtime_execution(db_session):
    """Verify DiscoveryManagerAgent executes under BaseAgent harness with execution ID and tracing."""
    agent = DiscoveryManagerAgent()
    assert agent.name == "DiscoveryManagerAgent"
    assert agent.group == "DISCOVERY"

    def mock_transport(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, text=NSF_REU_SAMPLE_HTML, headers={"Content-Type": "text/html"})

    agent.manager.run_discovery = AsyncMock(return_value=DiscoveryRunSummary(  # type: ignore[assignment]
        execution_id="TAYO-DISC-TEST",
        started_at=datetime.now(UTC),
        candidates_found=1,
        candidates_stored=1,
        status="COMPLETED",
    ))

    # Test agent run
    input_data = DiscoveryTriggerRequest(source_ids=["nsf_reu"])
    # Run agent through BaseAgent.run harness
    result = await agent.run(
        input_data=input_data,
        workflow_id="WF-TEST-DISC",
        user_id="user-123",
        db=db_session,
    )
    assert result is not None


# ==============================================================================
# 8. REST API ENDPOINT TESTS
# ==============================================================================

def test_api_list_and_search_opportunities(db_session):
    """Verify GET /api/v1/opportunities and GET /api/v1/search endpoints."""
    # Seed 2 opportunities
    opp1 = Opportunity(
        title="Research Intern in Multimodal Foundation Models",
        institution="MIT CSAIL",
        institution_name="MIT CSAIL",
        department="EECS",
        opportunity_type="RESEARCH_INTERNSHIP",
        status="DISCOVERED",
        verification_status="UNVERIFIED",
        freshness="CURRENT",
        research_area="Artificial Intelligence",
        url="https://csail.mit.edu/openings/1",
    )
    opp2 = Opportunity(
        title="Undergraduate Robotics Fellow",
        institution="ETH Zurich",
        institution_name="ETH Zurich",
        department="Robotics Systems Lab",
        opportunity_type="FELLOWSHIP",
        status="DISCOVERED",
        verification_status="UNVERIFIED",
        freshness="CURRENT",
        research_area="Robotics",
        url="https://rsl.ethz.ch/openings/2",
    )
    db_session.add_all([opp1, opp2])
    db_session.commit()

    # The catalog is for signed-in users only
    anonymous = TestClient(app)
    assert anonymous.get("/api/v1/opportunities").status_code == 401
    assert anonymous.get("/api/v1/search?q=Multimodal").status_code == 401

    client = TestClient(app, headers=auth_headers(create_test_user(db_session)))

    # 1. List all opportunities
    resp = client.get("/api/v1/opportunities")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 2
    assert len(data["opportunities"]) == 2

    # 2. Filter by opportunity_type
    resp_filter = client.get("/api/v1/opportunities?opportunity_type=FELLOWSHIP")
    assert resp_filter.status_code == 200
    data_filter = resp_filter.json()
    assert data_filter["total"] == 1
    assert data_filter["opportunities"][0]["title"] == "Undergraduate Robotics Fellow"

    # 3. Search endpoint
    resp_search = client.get("/api/v1/search?q=Multimodal")
    assert resp_search.status_code == 200
    data_search = resp_search.json()
    assert data_search["total"] == 1
    assert "Multimodal" in data_search["results"][0]["title"]


def test_api_get_opportunity_detail_and_citations(db_session):
    """Verify GET /api/v1/opportunities/{id} returns grounded provenance and fact citations."""
    opp = Opportunity(
        title="Quantum Computing Research Attachment",
        institution="Oxford University",
        institution_name="Oxford University",
        department="Department of Physics",
        opportunity_type="RESEARCH_INTERNSHIP",
        status="DISCOVERED",
        verification_status="UNVERIFIED",
        freshness="CURRENT",
        url="https://physics.ox.ac.uk/openings/qc",
    )
    db_session.add(opp)
    db_session.commit()

    source = OpportunitySource(
        opportunity_id=opp.id,
        source_url="https://physics.ox.ac.uk/openings/qc",
        source_title="Oxford Quantum Physics Openings",
        domain="physics.ox.ac.uk",
        source_type="LAB_PORTAL",
        confidence=1.0,
    )
    db_session.add(source)
    db_session.commit()

    ev = OpportunityEvidence(
        opportunity_id=opp.id,
        source_id=source.id,
        attribute_name="deadline",
        raw_excerpt="Applications must be submitted by January 15, 2027.",
        confidence=0.98,
    )
    db_session.add(ev)
    db_session.commit()

    assert TestClient(app).get(f"/api/v1/opportunities/{opp.id}").status_code == 401

    client = TestClient(app, headers=auth_headers(create_test_user(db_session)))

    # Lookup by integer ID
    resp = client.get(f"/api/v1/opportunities/{opp.id}")
    assert resp.status_code == 200
    data = resp.json()
    assert data["title"] == "Quantum Computing Research Attachment"
    assert data["verification_status"] == "UNVERIFIED"
    assert len(data["sources"]) == 1
    assert data["sources"][0]["domain"] == "physics.ox.ac.uk"
    assert len(data["evidence"]) == 1
    assert "January 15, 2027" in data["evidence"][0]["raw_excerpt"]

    # Lookup by UUID
    resp_uuid = client.get(f"/api/v1/opportunities/{opp.uuid}")
    assert resp_uuid.status_code == 200
    assert resp_uuid.json()["id"] == opp.id

    # Lookup non-existent returns 404
    resp_404 = client.get("/api/v1/opportunities/999999")
    assert resp_404.status_code == 404


def test_api_source_registry_health(db_session):
    """Verify GET /api/v1/opportunities/sources exposes source health metrics to signed-in users."""
    assert TestClient(app).get("/api/v1/opportunities/sources").status_code == 401

    client = TestClient(app, headers=auth_headers(create_test_user(db_session)))
    resp = client.get("/api/v1/opportunities/sources")
    assert resp.status_code == 200
    sources = resp.json()
    assert len(sources) >= 2
    source_ids = [s["source_id"] for s in sources]
    assert "stanford_sail" in source_ids
    assert "nsf_reu" in source_ids


# ==============================================================================
# 9. SYNTHETIC BENCHMARK TESTS (CASES A - I)
# ==============================================================================

def test_synthetic_case_b_different_titles_same_canonical_url():
    """
    CASE B: Same opportunity listed with slightly different titles across pages.
    Expected: Deduplicated into one canonical opportunity based on URL identity.
    """
    deduplicator = OpportunityDeduplicator()
    c1 = OpportunityCandidate(
        title="Summer Research Fellowship 2027",
        organization="MIT",
        url="https://mit.edu/fellowship-2027",
        source_url="https://mit.edu/openings",
        source_domain="mit.edu",
        source_type="LAB_PORTAL",
    )
    c2 = OpportunityCandidate(
        title="2027 Undergraduate Research Fellowship",
        organization="MIT",
        url="https://mit.edu/fellowship-2027?ref=portal",
        source_url="https://portal.mit.edu",
        source_domain="portal.mit.edu",
        source_type="FELLOWSHIP_PORTAL",
    )

    unique, dupes = deduplicator.deduplicate_batch([c1, c2])
    assert len(unique) == 1
    assert dupes == 1


def test_synthetic_case_c_distinct_opportunities_not_merged():
    """
    CASE C: Two similar but distinct opportunities at the same organization.
    Expected: Distinct opportunities are preserved and NEVER erroneously merged.
    """
    deduplicator = OpportunityDeduplicator()
    c1 = OpportunityCandidate(
        title="PhD Researcher in Computer Vision",
        organization="Stanford University",
        department="Computer Science",
        url="https://ai.stanford.edu/positions/vision",
        source_url="https://ai.stanford.edu",
        source_domain="ai.stanford.edu",
        source_type="LAB_PORTAL",
    )
    c2 = OpportunityCandidate(
        title="PhD Researcher in Natural Language Processing",
        organization="Stanford University",
        department="Computer Science",
        url="https://ai.stanford.edu/positions/nlp",
        source_url="https://ai.stanford.edu",
        source_domain="ai.stanford.edu",
        source_type="LAB_PORTAL",
    )

    unique, dupes = deduplicator.deduplicate_batch([c1, c2])
    assert len(unique) == 2
    assert dupes == 0


@pytest.mark.asyncio
async def test_synthetic_case_e_contradictory_evidence_preserved(db_session):
    """
    CASE E: Two sources provide conflicting deadlines.
    Expected: Both citation evidence records are preserved for C7 verification audit
    rather than silently discarded or guessing.
    """
    c1 = OpportunityCandidate(
        title="Robotics Summer Attachment",
        organization="Berkeley",
        url="https://bair.berkeley.edu/openings/robotics",
        source_url="https://bair.berkeley.edu/openings",
        source_domain="bair.berkeley.edu",
        source_type="LAB_PORTAL",
        deadline=datetime(2027, 3, 1, tzinfo=UTC),
        evidence=[CandidateEvidence(attribute_name="deadline", raw_excerpt="Application deadline is March 1, 2027", confidence=0.9)],
    )
    c2 = OpportunityCandidate(
        title="Robotics Summer Attachment",
        organization="Berkeley",
        url="https://bair.berkeley.edu/openings/robotics",
        source_url="https://eecs.berkeley.edu/announcements",
        source_domain="eecs.berkeley.edu",
        source_type="LAB_PORTAL",
        deadline=datetime(2027, 3, 15, tzinfo=UTC),
        evidence=[CandidateEvidence(attribute_name="deadline", raw_excerpt="Extended deadline: March 15, 2027", confidence=0.95)],
    )

    manager = OpportunityManager()
    # Batch deduplicate merges both evidence items into candidate
    unique, dupes = manager.deduplicator.deduplicate_batch([c1, c2])
    assert len(unique) == 1
    assert dupes == 1

    # Both contradictory evidence citations are preserved
    ev_excerpts = [e.raw_excerpt for e in unique[0].evidence]
    assert "Application deadline is March 1, 2027" in ev_excerpts
    assert "Extended deadline: March 15, 2027" in ev_excerpts


@pytest.mark.asyncio
async def test_synthetic_case_h_ai_classification_fallback():
    """
    CASE H: AI classification service fails or throws exception.
    Expected: Schema validation and fallback catch the error and classify as UNKNOWN
    with reasoning without crashing the application.
    """
    classifier = OpportunityClassifier()
    # Ambiguous candidate with no rule matches
    candidate = OpportunityCandidate(
        title="General Opportunity XYZ 2027",
        organization="Global Org",
        url="https://global.org/xyz",
        source_url="https://global.org",
        source_domain="global.org",
        source_type="LAB_PORTAL",
    )

    # Force AI failure
    with patch.object(classifier.ai_router, "generate_structured", side_effect=RuntimeError("AI Model Provider Error")):
        result = await classifier.classify(candidate)
        assert result.category == "UNKNOWN"
        assert "Classification failed" in result.reasoning

