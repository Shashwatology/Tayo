"""
TAYO Academic Intelligence Base Contract & Schemas
Master Engineering Directive V13.0
Defines normalized schemas and interfaces for academic bibliometrics, authors, and institutions.
"""

from abc import abstractmethod
from datetime import UTC, datetime

from pydantic import BaseModel, ConfigDict, Field

from ..base import BaseIntegrationProvider, ServiceCategory


class AcademicAuthor(BaseModel):
    """Normalized scholarly researcher profile."""
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    display_name: str = ""
    affiliation: str | None = None
    works_count: int = 0
    cited_by_count: int = 0
    h_index: int | None = None
    topics: list[str] = Field(default_factory=list)
    orcid: str | None = None
    profile_url: str | None = None


class AcademicInstitution(BaseModel):
    """Normalized university or research institute entity."""
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    display_name: str = ""
    country_code: str | None = None
    homepage_url: str | None = None
    works_count: int = 0
    cited_by_count: int = 0
    ror_id: str | None = None


class AcademicWork(BaseModel):
    """Normalized research paper, publication, or preprint."""
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    publication_year: int | None = None
    doi: str | None = None
    landing_page_url: str | None = None
    cited_by_count: int = 0
    primary_topic: str | None = None
    authors: list[str] = Field(default_factory=list)
    abstract: str | None = None
    retrieved_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class BaseAcademicProvider(BaseIntegrationProvider):
    """Abstract contract for scholarly and bibliometric intelligence engines."""

    def __init__(self, provider_name: str, **kwargs):
        super().__init__(
            provider_name=provider_name,
            category=ServiceCategory.ACADEMIC,
            **kwargs,
        )

    @abstractmethod
    async def search_works(self, query: str, per_page: int = 5) -> list[AcademicWork]:
        """Search publications, preprints, and research papers."""
        pass

    @abstractmethod
    async def search_authors(self, query: str, per_page: int = 5) -> list[AcademicAuthor]:
        """Search principal investigators, professors, and scholars."""
        pass

    @abstractmethod
    async def search_institutions(self, query: str, per_page: int = 5) -> list[AcademicInstitution]:
        """Search universities, laboratories, and research institutions."""
        pass
