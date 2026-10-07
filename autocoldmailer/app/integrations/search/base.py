"""
TAYO Search Integration Base Contract & Schemas
Master Engineering Directive V13.0
Defines normalized schemas and interfaces for external web and scholarly search providers.
"""

from abc import abstractmethod
from datetime import UTC, datetime
from typing import Any
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, Field

from ..base import BaseIntegrationProvider, ServiceCategory


class SearchResultItem(BaseModel):
    """Normalized search result item preserving source provenance and evidence excerpt."""
    model_config = ConfigDict(from_attributes=True)

    url: str
    title: str
    content: str  # Primary snippet or extracted text
    domain: str = ""
    score: float = 1.0
    published_date: str | None = None
    retrieved_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    provider: str
    source_type: str = "SEARCH_RESULT"
    raw_metadata: dict[str, Any] = Field(default_factory=dict)

    def __init__(self, **data: Any):
        super().__init__(**data)
        if not self.domain and self.url:
            parsed = urlparse(self.url)
            self.domain = parsed.netloc.lower()


class SearchQuery(BaseModel):
    """Universal search request parameters."""
    model_config = ConfigDict(from_attributes=True)

    query: str
    num_results: int = 5
    search_depth: str = "basic"  # basic or advanced
    include_domains: list[str] = Field(default_factory=list)
    exclude_domains: list[str] = Field(default_factory=list)
    search_type: str = "general"  # general, academic, people, company, research
    category_filter: str | None = None


class SearchResponse(BaseModel):
    """Normalized search response payload."""
    model_config = ConfigDict(from_attributes=True)

    query: str
    results: list[SearchResultItem]
    provider: str
    total_results: int = 0
    latency_ms: int = 0
    retrieved_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class BaseSearchProvider(BaseIntegrationProvider):
    """Abstract contract for search and intelligence retrieval engines."""

    def __init__(self, provider_name: str, **kwargs):
        super().__init__(
            provider_name=provider_name,
            category=ServiceCategory.SEARCH,
            **kwargs,
        )

    @abstractmethod
    async def search(self, request: SearchQuery) -> SearchResponse:
        """Execute a normalized web or domain search query."""
        pass
