"""
TAYO Integrated Source Adapters Bridge
Master Engineering Directive V13.0
Adapts external integration providers (Tavily, Exa, Firecrawl, OpenAlex, USAJobs)
into the unified SourceAdapter contract with full provenance and candidate normalization.
"""

from ..agents.opportunity.schemas import CandidateEvidence, OpportunityCandidate
from ..integrations.academic.openalex import OpenAlexProvider
from ..integrations.jobs.base import JobSearchQuery
from ..integrations.jobs.usajobs import USAJobsProvider
from ..integrations.scraping.base import ScrapeRequest
from ..integrations.scraping.firecrawl import FirecrawlProvider
from ..integrations.search.base import SearchQuery
from ..integrations.search.exa import ExaProvider
from ..integrations.search.tavily import TavilyProvider
from .base import SourceAdapter, SourceResult


class TavilySourceAdapter(SourceAdapter):
    """SourceAdapter wrapping Tavily search and content extraction."""

    def __init__(self):
        super().__init__(
            name="Tavily Web Search & Extraction",
            domain="tavily.com",
            source_type="SEARCH_ENGINE",
            base_url="https://api.tavily.com",
        )
        self.provider = TavilyProvider()

    async def search_opportunities(self, query_text: str, max_results: int = 5) -> list[OpportunityCandidate]:
        """Search and normalize opportunity candidates."""
        if not self.provider.is_configured:
            return []

        resp = await self.provider.search(
            SearchQuery(query=query_text, num_results=max_results, search_type="research")
        )

        candidates: list[OpportunityCandidate] = []
        for r in resp.results:
            candidates.append(
                OpportunityCandidate(
                    title=r.title or "Untitled Research Opportunity",
                    organization=r.domain,
                    source_url=r.url,
                    url=r.url,
                    source_domain=r.domain,
                    source_type="TAVILY_SEARCH",
                    source_title=r.title,
                    opportunity_type="RESEARCH_PROJECT",
                    evidence=[
                        CandidateEvidence(
                            attribute_name="source_url",
                            raw_excerpt=r.content[:500] if r.content else r.title,
                            confidence=0.85,
                        )
                    ],
                )
            )
        return candidates

    async def parse(self, result: SourceResult) -> list[OpportunityCandidate]:
        return await self.search_opportunities(result.requested_url)


class ExaSourceAdapter(SourceAdapter):
    """SourceAdapter wrapping Exa neural search."""

    def __init__(self):
        super().__init__(
            name="Exa Neural Research Discovery",
            domain="exa.ai",
            source_type="NEURAL_SEARCH",
            base_url="https://api.exa.ai",
        )
        self.provider = ExaProvider()

    async def search_opportunities(self, query_text: str, max_results: int = 5) -> list[OpportunityCandidate]:
        """Search academic, lab, and professor openings."""
        if not self.provider.is_configured:
            return []

        resp = await self.provider.search(
            SearchQuery(query=query_text, num_results=max_results, search_type="scholarly")
        )

        candidates: list[OpportunityCandidate] = []
        for r in resp.results:
            candidates.append(
                OpportunityCandidate(
                    title=r.title or "Untitled Laboratory Opening",
                    organization=r.domain,
                    source_url=r.url,
                    url=r.url,
                    source_domain=r.domain,
                    source_type="EXA_NEURAL_SEARCH",
                    source_title=r.title,
                    opportunity_type="LAB_ATTACHMENT",
                    evidence=[
                        CandidateEvidence(
                            attribute_name="source_url",
                            raw_excerpt=r.content[:500] if r.content else r.title,
                            confidence=0.88,
                        )
                    ],
                )
            )
        return candidates

    async def parse(self, result: SourceResult) -> list[OpportunityCandidate]:
        return await self.search_opportunities(result.requested_url)


class FirecrawlSourceAdapter(SourceAdapter):
    """SourceAdapter wrapping Firecrawl markdown extraction with SSRF security."""

    def __init__(self):
        super().__init__(
            name="Firecrawl Deep Page Extraction",
            domain="firecrawl.dev",
            source_type="WEB_CRAWLER",
            base_url="https://api.firecrawl.dev",
        )
        self.provider = FirecrawlProvider()

    async def extract_candidate(self, url: str) -> OpportunityCandidate | None:
        """Deep extract page into candidate with clean evidence."""
        if not self.provider.is_configured:
            return None

        res = await self.provider.scrape(ScrapeRequest(url=url, only_main_content=True))
        return OpportunityCandidate(
            title=res.title or "Scraped Opportunity",
            organization=res.domain,
            source_url=res.url,
            url=res.url,
            source_domain=res.domain,
            source_type="FIRECRAWL_CLEAN_PAGE",
            source_title=res.title,
            opportunity_type="FELLOWSHIP",
            evidence=[
                CandidateEvidence(
                    attribute_name="source_url",
                    raw_excerpt=res.markdown[:800],
                    confidence=0.95,
                )
            ],
        )

    async def parse(self, result: SourceResult) -> list[OpportunityCandidate]:
        cand = await self.extract_candidate(result.requested_url)
        return [cand] if cand else []


class OpenAlexSourceAdapter(SourceAdapter):
    """SourceAdapter wrapping OpenAlex bibliometrics."""

    def __init__(self):
        super().__init__(
            name="OpenAlex Academic Graph",
            domain="openalex.org",
            source_type="ACADEMIC_GRAPH",
            base_url="https://api.openalex.org",
        )
        self.provider = OpenAlexProvider()

    async def search_opportunities(self, query_text: str, max_results: int = 5) -> list[OpportunityCandidate]:
        """Search papers and lab trajectories."""
        works = await self.provider.search_works(query_text, per_page=max_results)
        candidates: list[OpportunityCandidate] = []

        for w in works:
            url = w.landing_page_url or (f"https://doi.org/{w.doi}" if w.doi else f"https://openalex.org/{w.id}")
            candidates.append(
                OpportunityCandidate(
                    title=f"Research on {w.title[:80]}",
                    organization=", ".join(w.authors[:2]) if w.authors else "Academic Laboratory",
                    source_url=url,
                    url=url,
                    source_domain="openalex.org",
                    source_type="OPENALEX_WORK",
                    source_title=w.title,
                    opportunity_type="RESEARCH_PROJECT",
                    evidence=[
                        CandidateEvidence(
                            attribute_name="publication_record",
                            raw_excerpt=f"Publication Year: {w.publication_year}. Primary Topic: {w.primary_topic}. Cited: {w.cited_by_count} times.",
                            confidence=0.92,
                        )
                    ],
                )
            )
        return candidates

    async def parse(self, result: SourceResult) -> list[OpportunityCandidate]:
        return await self.search_opportunities(result.requested_url)


class USAJobsSourceAdapter(SourceAdapter):
    """SourceAdapter wrapping USAJOBS official search."""

    def __init__(self):
        super().__init__(
            name="USAJOBS Official Portal",
            domain="usajobs.gov",
            source_type="GOVERNMENT_PORTAL",
            base_url="https://data.usajobs.gov",
        )
        self.provider = USAJobsProvider()

    async def search_opportunities(self, keyword: str = "intern", max_results: int = 5) -> list[OpportunityCandidate]:
        """Search government internships and research appointments."""
        if not self.provider.is_configured:
            return []

        jobs = await self.provider.search_jobs(JobSearchQuery(keyword=keyword, results_per_page=max_results))
        candidates: list[OpportunityCandidate] = []

        for j in jobs:
            candidates.append(
                OpportunityCandidate(
                    title=j.title,
                    organization=j.organization,
                    source_url=j.source_url,
                    url=j.apply_url or j.source_url,
                    source_domain="usajobs.gov",
                    source_type="USAJOBS_OFFICIAL",
                    source_title=j.title,
                    opportunity_type="INTERNSHIP",
                    evidence=[
                        CandidateEvidence(
                            attribute_name="job_summary",
                            raw_excerpt=j.description[:500] if j.description else j.title,
                            confidence=1.0,
                        )
                    ],
                )
            )
        return candidates

    async def parse(self, result: SourceResult) -> list[OpportunityCandidate]:
        return await self.search_opportunities(result.requested_url)
