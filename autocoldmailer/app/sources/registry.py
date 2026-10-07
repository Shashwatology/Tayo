"""
TAYO Source Registry & Health Observability
Maintains catalog of verified public opportunity sources and tracks extraction health telemetry.
"""

import logging
from datetime import UTC, datetime

from pydantic import BaseModel, ConfigDict

from .base import SourceAdapter

logger = logging.getLogger("tayo.sources.registry")


class SourceMetadata(BaseModel):
    """Configuration descriptor for a registered public opportunity source."""
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    domain: str
    source_type: str  # LAB_PORTAL, FELLOWSHIP_PORTAL, DIRECTORY
    base_url: str
    enabled: bool = True
    rate_limit_delay: float = 0.5
    description: str | None = None


class SourceHealth(BaseModel):
    """Runtime health status and telemetry for an opportunity source."""
    model_config = ConfigDict(from_attributes=True)

    source_id: str
    name: str
    domain: str
    status: str = "IDLE"  # IDLE, HEALTHY, DEGRADED, FAILED
    last_run_at: datetime | None = None
    last_success_at: datetime | None = None
    last_failure_at: datetime | None = None
    consecutive_failures: int = 0
    last_status_code: int | None = None
    total_discovered_count: int = 0
    total_stored_count: int = 0
    last_error: str | None = None
    last_latency_ms: int = 0


class SourceRegistry:
    """Central registry of all official public sources and their health monitors."""

    def __init__(self):
        self._sources: dict[str, tuple[SourceMetadata, SourceAdapter]] = {}
        self._health: dict[str, SourceHealth] = {}

    def _register_default_sources(self) -> None:
        """Register built-in official university and fellowship sources."""
        from .fellowship_portal import FellowshipPortalAdapter
        from .university_lab import UniversityLabAdapter

        self.register(
            SourceMetadata(
                id="stanford_sail",
                name="Stanford AI Lab Openings",
                domain="ai.stanford.edu",
                source_type="LAB_PORTAL",
                base_url="https://ai.stanford.edu/",
                description="Official Stanford Artificial Intelligence Laboratory research openings and visitor attachments",
            ),
            UniversityLabAdapter(),
        )

        self.register(
            SourceMetadata(
                id="nsf_reu",
                name="NSF REU Research Sites",
                domain="nsf.gov",
                source_type="FELLOWSHIP_PORTAL",
                base_url="https://new.nsf.gov/funding/opportunities/research-experiences-undergraduates-reu",
                description="National Science Foundation Research Experiences for Undergraduates official portal",
            ),
            FellowshipPortalAdapter(),
        )

        from .integrated_sources import (
            ExaSourceAdapter,
            FirecrawlSourceAdapter,
            OpenAlexSourceAdapter,
            TavilySourceAdapter,
            USAJobsSourceAdapter,
        )

        self.register(
            SourceMetadata(
                id="tavily",
                name="Tavily External Intelligence",
                domain="tavily.com",
                source_type="SEARCH_ENGINE",
                base_url="https://api.tavily.com",
                description="Tavily web discovery and structured content extraction engine",
            ),
            TavilySourceAdapter(),
        )

        self.register(
            SourceMetadata(
                id="exa",
                name="Exa Neural Research Discovery",
                domain="exa.ai",
                source_type="NEURAL_SEARCH",
                base_url="https://api.exa.ai",
                description="Exa neural search for labs, professors, and scholarly opportunities",
            ),
            ExaSourceAdapter(),
        )

        self.register(
            SourceMetadata(
                id="firecrawl",
                name="Firecrawl Deep Web Scraping",
                domain="firecrawl.dev",
                source_type="WEB_CRAWLER",
                base_url="https://api.firecrawl.dev",
                description="Firecrawl deep markdown scraper and cleaner with SSRF protection",
            ),
            FirecrawlSourceAdapter(),
        )

        self.register(
            SourceMetadata(
                id="openalex",
                name="OpenAlex Academic Graph",
                domain="openalex.org",
                source_type="ACADEMIC_GRAPH",
                base_url="https://api.openalex.org",
                description="OpenAlex bibliometric and scholarly trajectory intelligence",
            ),
            OpenAlexSourceAdapter(),
        )

        self.register(
            SourceMetadata(
                id="usajobs",
                name="USAJOBS Official Government Portal",
                domain="usajobs.gov",
                source_type="GOVERNMENT_PORTAL",
                base_url="https://data.usajobs.gov",
                description="USAJOBS official federal internships and research appointments",
            ),
            USAJobsSourceAdapter(),
        )

    def register(self, metadata: SourceMetadata, adapter: SourceAdapter) -> None:
        """Register a source adapter with its configuration descriptor."""
        self._sources[metadata.id] = (metadata, adapter)
        if metadata.id not in self._health:
            self._health[metadata.id] = SourceHealth(
                source_id=metadata.id,
                name=metadata.name,
                domain=metadata.domain,
            )
        logger.info(f"Registered opportunity source '{metadata.id}' ({metadata.domain})")

    def get_adapter(self, source_id: str) -> SourceAdapter | None:
        """Retrieve the adapter instance for a given source ID."""
        entry = self._sources.get(source_id)
        return entry[1] if entry else None

    def get_metadata(self, source_id: str) -> SourceMetadata | None:
        """Retrieve metadata for a given source ID."""
        entry = self._sources.get(source_id)
        return entry[0] if entry else None

    def list_sources(self, enabled_only: bool = False) -> list[SourceMetadata]:
        """List registered sources."""
        sources = [entry[0] for entry in self._sources.values()]
        if enabled_only:
            return [s for s in sources if s.enabled]
        return sources

    def list_health(self) -> list[SourceHealth]:
        """List health records for all registered sources."""
        return list(self._health.values())

    def get_health(self, source_id: str) -> SourceHealth | None:
        """Get health status of a specific source."""
        return self._health.get(source_id)

    def record_run_success(
        self,
        source_id: str,
        discovered_count: int,
        stored_count: int,
        latency_ms: int,
        status_code: int = 200,
    ) -> None:
        """Record successful discovery execution."""
        health = self._health.get(source_id)
        if health:
            now = datetime.now(UTC)
            health.last_run_at = now
            health.last_success_at = now
            health.consecutive_failures = 0
            health.status = "HEALTHY"
            health.last_status_code = status_code
            health.total_discovered_count += discovered_count
            health.total_stored_count += stored_count
            health.last_latency_ms = latency_ms
            health.last_error = None

    def record_run_failure(
        self,
        source_id: str,
        error_message: str,
        latency_ms: int,
        status_code: int | None = None,
    ) -> None:
        """Record failed discovery execution."""
        health = self._health.get(source_id)
        if health:
            now = datetime.now(UTC)
            health.last_run_at = now
            health.last_failure_at = now
            health.consecutive_failures += 1
            health.status = "FAILED" if health.consecutive_failures >= 3 else "DEGRADED"
            health.last_status_code = status_code
            health.last_error = error_message
            health.last_latency_ms = latency_ms


# Global singleton instance
source_registry = SourceRegistry()
source_registry._register_default_sources()
