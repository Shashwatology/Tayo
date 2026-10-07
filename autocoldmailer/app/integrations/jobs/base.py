"""
TAYO Job & Opportunity Intelligence Base Contract & Schemas
Master Engineering Directive V13.0
Defines normalized schemas and interfaces for structured employment and government opportunities.
"""

from abc import abstractmethod
from datetime import UTC, datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from ..base import BaseIntegrationProvider, ServiceCategory


class JobOpportunityItem(BaseModel):
    """Normalized employment or fellowship opportunity item."""
    model_config = ConfigDict(from_attributes=True)

    external_id: str
    title: str
    organization: str
    source_url: str
    apply_url: str
    location: str = "United States"
    remote: bool = False
    description: str = ""
    posted_at: str | None = None
    closing_at: str | None = None
    eligibility: str | None = None
    provider: str = "USAJOBS"
    verification_status: str = "OFFICIAL_API_VERIFIED"
    salary_min: float | None = None
    salary_max: float | None = None
    raw_metadata: dict[str, Any] = Field(default_factory=dict)
    retrieved_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class JobSearchQuery(BaseModel):
    """Normalized search query parameters for official job and fellowship portals."""
    model_config = ConfigDict(from_attributes=True)

    keyword: str = ""
    position_title: str | None = None
    location_name: str | None = None
    job_category_code: str | None = None
    hiring_path: str | None = None  # student, grad, public, etc.
    remote_indicator: bool | None = None
    results_per_page: int = 10
    page: int = 1


class BaseJobProvider(BaseIntegrationProvider):
    """Abstract contract for official job and fellowship intelligence sources."""

    def __init__(self, provider_name: str, **kwargs):
        super().__init__(
            provider_name=provider_name,
            category=ServiceCategory.JOBS,
            **kwargs,
        )

    @abstractmethod
    async def search_jobs(self, query: JobSearchQuery) -> list[JobOpportunityItem]:
        """Search and normalize structured employment opportunities."""
        pass
