"""
TAYO Scraping Integration Base Contract & Schemas
Master Engineering Directive V13.0
Defines normalized schemas and interfaces for clean content scraping and extraction.
"""

from abc import abstractmethod
from datetime import UTC, datetime
from typing import Any
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, Field

from ..base import BaseIntegrationProvider, ServiceCategory


class ScrapeResult(BaseModel):
    """Normalized content extraction payload preserving source provenance."""
    model_config = ConfigDict(from_attributes=True)

    url: str
    markdown: str
    title: str = ""
    description: str = ""
    domain: str = ""
    status_code: int = 200
    retrieved_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    provider: str
    raw_metadata: dict[str, Any] = Field(default_factory=dict)

    def __init__(self, **data: Any):
        super().__init__(**data)
        if not self.domain and self.url:
            self.domain = urlparse(self.url).netloc.lower()


class ScrapeRequest(BaseModel):
    """Parameters for web page extraction."""
    model_config = ConfigDict(from_attributes=True)

    url: str
    only_main_content: bool = True
    include_raw_html: bool = False
    timeout_seconds: float = 20.0


class BaseScrapingProvider(BaseIntegrationProvider):
    """Abstract contract for content extraction and scraping engines."""

    def __init__(self, provider_name: str, **kwargs):
        super().__init__(
            provider_name=provider_name,
            category=ServiceCategory.SCRAPING,
            **kwargs,
        )

    @abstractmethod
    async def scrape(self, request: ScrapeRequest) -> ScrapeResult:
        """Extract clean page content and markdown from a validated public URL."""
        pass
