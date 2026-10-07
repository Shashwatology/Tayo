"""
TAYO Research & Multi-Source Intelligence Orchestrator
Master Engineering Directive V13.0 — Phase 12 & 13
Implements deterministic intent routing across Tavily, Exa, OpenAlex, USAJobs,
and Firecrawl deep extraction with evidence normalization and deduplication.
"""

import logging

from sqlalchemy.orm import Session

from ...integrations.academic.openalex import OpenAlexProvider
from ...integrations.jobs.base import JobSearchQuery
from ...integrations.jobs.usajobs import USAJobsProvider
from ...integrations.scraping.base import ScrapeRequest
from ...integrations.scraping.firecrawl import FirecrawlProvider
from ...integrations.search.base import SearchQuery
from ...integrations.search.exa import ExaProvider
from ...integrations.search.tavily import TavilyProvider
from ..opportunity.deduplication import OpportunityDeduplicator
from ..opportunity.schemas import CandidateEvidence, OpportunityCandidate

logger = logging.getLogger("tayo.agents.research.orchestrator")


class ResearchIntentRouter:
    """Classifies user queries into prioritized external provider pipelines."""

    @staticmethod
    def route_intent(query_text: str) -> list[str]:
        """
        Determines execution order based on semantic and keyword triggers:
        - "professor", "faculty", "pi", "lab" -> ["exa", "openalex", "tavily"]
        - "paper", "publication", "citation" -> ["openalex", "exa"]
        - "government", "federal", "usajobs" -> ["usajobs", "tavily"]
        - "scrape", "extract", "deep page" -> ["firecrawl"]
        - Default -> ["tavily", "exa"]
        """
        q = query_text.lower()
        if any(w in q for w in ["professor", "faculty", "principal investigator", " pi ", "lab head", "advisor"]):
            return ["exa", "openalex", "tavily"]
        elif any(w in q for w in ["paper", "publication", "journal", "citation", "preprint", "arxiv"]):
            return ["openalex", "exa"]
        elif any(w in q for w in ["government", "federal", "usajobs", "national lab", "doe", "dod"]):
            return ["usajobs", "tavily", "exa"]
        elif any(w in q for w in ["scrape", "extract", "crawl", "full content"]):
            return ["firecrawl", "tavily"]
        else:
            return ["tavily", "exa", "openalex"]


class ResearchOrchestrator:
    """
    Coordinates multi-source intelligence discovery, Firecrawl page deepening,
    and deduplicated ingestion.
    """

    def __init__(self, db: Session | None = None):
        self.db = db
        self.tavily = TavilyProvider()
        self.exa = ExaProvider()
        self.firecrawl = FirecrawlProvider()
        self.openalex = OpenAlexProvider()
        self.usajobs = USAJobsProvider()
        self.deduplicator = OpportunityDeduplicator(db=db)

    async def execute_discovery_pipeline(
        self,
        query_text: str,
        user_id: str | None = None,
        organization_id: str | None = None,
        max_candidates: int = 10,
    ) -> list[OpportunityCandidate]:
        """
        Executes end-to-end multi-provider discovery pipeline:
        Intent Routing -> Provider Queries -> Deep Extraction -> Normalization -> Deduplication
        """
        provider_order = ResearchIntentRouter.route_intent(query_text)
        logger.info(f"Routed query '{query_text}' to provider sequence: {provider_order}")

        raw_candidates: list[OpportunityCandidate] = []

        for provider_name in provider_order:
            if len(raw_candidates) >= max_candidates:
                break

            try:
                if provider_name == "tavily" and self.tavily.is_configured:
                    resp = await self.tavily.search(SearchQuery(query=query_text, num_results=5))
                    for r in resp.results:
                        raw_candidates.append(
                            OpportunityCandidate(
                                title=r.title or f"Opportunity via {r.domain}",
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
                                        raw_excerpt=r.content[:500] if r.content else (r.title or "Tavily result"),
                                        confidence=0.85,
                                    )
                                ],
                            )
                        )

                elif provider_name == "exa" and self.exa.is_configured:
                    resp = await self.exa.search(SearchQuery(query=query_text, num_results=5, search_type="scholarly"))
                    for r in resp.results:
                        raw_candidates.append(
                            OpportunityCandidate(
                                title=r.title or f"Opening via {r.domain}",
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
                                        raw_excerpt=r.content[:500] if r.content else (r.title or "Exa result"),
                                        confidence=0.88,
                                    )
                                ],
                            )
                        )

                elif provider_name == "openalex" and self.openalex.is_configured:
                    works = await self.openalex.search_works(query_text, per_page=3)
                    for w in works:
                        u = w.landing_page_url or (f"https://doi.org/{w.doi}" if w.doi else f"https://openalex.org/{w.id}")
                        raw_candidates.append(
                            OpportunityCandidate(
                                title=f"Research on {w.title[:70]}",
                                organization=", ".join(w.authors[:2]) if w.authors else "Scholarly Laboratory",
                                source_url=u,
                                url=u,
                                source_domain="openalex.org",
                                source_type="OPENALEX_WORK",
                                source_title=w.title,
                                opportunity_type="RESEARCH_PROJECT",
                                evidence=[
                                    CandidateEvidence(
                                        attribute_name="scholarly_work",
                                        raw_excerpt=f"Publication Year: {w.publication_year}. Primary Topic: {w.primary_topic}.",
                                        confidence=0.92,
                                    )
                                ],
                            )
                        )

                elif provider_name == "usajobs" and self.usajobs.is_configured:
                    jobs = await self.usajobs.search_jobs(JobSearchQuery(keyword=query_text, results_per_page=3))
                    for j in jobs:
                        raw_candidates.append(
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
                                        attribute_name="official_job_posting",
                                        raw_excerpt=j.description[:500] if j.description else j.title,
                                        confidence=1.0,
                                    )
                                ],
                            )
                        )

            except Exception as e:
                logger.warning(f"Discovery step for provider '{provider_name}' encountered non-fatal error: {e}")

        # Optional Deep Page Extraction via Firecrawl for the top candidate
        if raw_candidates and self.firecrawl.is_configured:
            top_cand = raw_candidates[0]
            if top_cand.url and top_cand.url.startswith("http"):
                try:
                    scraped = await self.firecrawl.scrape(ScrapeRequest(url=top_cand.url, only_main_content=True))
                    if scraped.markdown:
                        top_cand.evidence.append(
                            CandidateEvidence(
                                attribute_name="firecrawl_deep_page",
                                raw_excerpt=scraped.markdown[:600],
                                confidence=0.95,
                            )
                        )
                except Exception as scrape_err:
                    logger.debug(f"Deep scraping skipped for {top_cand.url}: {scrape_err}")

        # Deduplicate candidates across providers
        unique_candidates, duplicates_count = self.deduplicator.deduplicate_batch(raw_candidates)
        logger.info(
            f"Multi-source discovery produced {len(raw_candidates)} raw -> "
            f"{len(unique_candidates)} deduplicated candidates ({duplicates_count} duplicates merged)"
        )
        return unique_candidates
