"""
TAYO OpenAlex Academic Intelligence Integration Adapter
Master Engineering Directive V13.0
Interfaces with OpenAlex API for researchers, universities, works, and citations.
Supports authenticated and polite anonymous requests with rate limit protection.
"""

import asyncio
import logging
import os
import time
from datetime import UTC, datetime
from typing import Any

import httpx

from ..base import CostMode, IntegrationHealthStatus, PrivacyMode
from ..exceptions import (
    IntegrationAuthError,
    IntegrationRateLimitError,
    IntegrationUnavailableError,
)
from ..telemetry import telemetry_tracker
from .base import (
    AcademicAuthor,
    AcademicInstitution,
    AcademicWork,
    BaseAcademicProvider,
)

logger = logging.getLogger("tayo.integrations.openalex")

OPENALEX_API_URL = "https://api.openalex.org"


class OpenAlexProvider(BaseAcademicProvider):
    """Production-grade OpenAlex Academic Graph Provider."""

    def __init__(self, api_key: str | None = None, mailto: str | None = None):
        super().__init__(
            provider_name="openalex",
            cost_mode=CostMode.FREE_TIER,
            privacy_mode=PrivacyMode.PUBLIC_CLOUD,
        )
        self._api_key = api_key
        self._mailto = mailto
        self.timeout_seconds = 15.0
        self.max_retries = 2

    @property
    def api_key(self) -> str | None:
        return self._api_key or os.getenv("OPENALEX_API_KEY")

    @property
    def mailto(self) -> str | None:
        """
        Contact address OpenAlex asks for ("polite pool"). It is read from
        OPENALEX_MAILTO and left out when that is not set: no address is built in.
        """
        configured: str = self._mailto or os.getenv("OPENALEX_MAILTO") or ""
        return configured.strip() or None

    @property
    def is_configured(self) -> bool:
        # OpenAlex works anonymously or with API key
        return True

    @property
    def is_authenticated(self) -> bool:
        k = self.api_key
        return bool(k and k.strip())

    @property
    def capabilities(self) -> list[str]:
        return ["search_works", "search_authors", "search_institutions", "citation_analysis", "topics"]

    def _get_headers(self) -> dict[str, str]:
        user_agent = "TAYO-Academic-Intelligence/1.0"
        contact = self.mailto
        if contact:
            user_agent = f"{user_agent} (mailto:{contact})"
        headers = {
            "User-Agent": user_agent,
        }
        if self.api_key:
            headers["api_key"] = self.api_key.strip()
        return headers

    async def _request(self, endpoint: str, params: dict[str, Any]) -> dict[str, Any]:
        """Internal helper executing safe GET requests with backoff."""
        start_time = time.time()
        url = f"{OPENALEX_API_URL}/{endpoint.lstrip('/')}"
        headers = self._get_headers()

        # Add api_key to params if provided
        if self.api_key:
            params["api_key"] = self.api_key.strip()

        last_err: Exception | None = None
        for attempt in range(self.max_retries + 1):
            try:
                async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                    resp = await client.get(url, headers=headers, params=params)

                latency_ms = int((time.time() - start_time) * 1000)

                if resp.status_code == 200:
                    self.record_success(latency_ms)
                    telemetry_tracker.record(
                        provider=self.provider_name,
                        category=self.category.value,
                        operation=endpoint,
                        status_code=200,
                        latency_ms=latency_ms,
                        units=1,
                    )
                    return resp.json()

                elif resp.status_code in [401, 403]:
                    err_msg = f"OpenAlex AUTH FAILED ({resp.status_code}): Invalid API key."
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.AUTH_FAILED)
                    raise IntegrationAuthError(err_msg, provider=self.provider_name)

                elif resp.status_code == 429:
                    err_msg = "OpenAlex RATE LIMITED (429): Respecting polite pool quotas."
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.RATE_LIMITED)
                    if attempt < self.max_retries:
                        await asyncio.sleep(2.0 * (attempt + 1))
                        continue
                    raise IntegrationRateLimitError(err_msg, provider=self.provider_name)

                elif resp.status_code >= 500:
                    if attempt < self.max_retries:
                        await asyncio.sleep(1.0 * (attempt + 1))
                        continue
                    err_msg = f"OpenAlex SERVER ERROR ({resp.status_code}): {resp.text[:200]}"
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
                    raise IntegrationUnavailableError(err_msg, provider=self.provider_name)

                else:
                    err_msg = f"OpenAlex API error ({resp.status_code}): {resp.text[:200]}"
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
                    raise IntegrationUnavailableError(err_msg, provider=self.provider_name)

            except (httpx.TimeoutException, httpx.NetworkError) as net_err:
                last_err = net_err
                if attempt < self.max_retries:
                    await asyncio.sleep(1.0 * (attempt + 1))
                    continue

        latency_ms = int((time.time() - start_time) * 1000)
        err_msg = f"OpenAlex request failed after retries: {last_err}"
        self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
        raise IntegrationUnavailableError(err_msg, provider=self.provider_name) from last_err

    async def search_works(self, query: str, per_page: int = 5) -> list[AcademicWork]:
        """Search publications and papers matching title, abstract, or topic."""
        params = {"search": query, "per_page": min(max(per_page, 1), 25)}
        data = await self._request("works", params)
        raw_works = data.get("results", [])

        works: list[AcademicWork] = []
        for w in raw_works:
            authorships = w.get("authorships", [])
            author_names = [a.get("author", {}).get("display_name", "") for a in authorships if a.get("author")]
            primary_topic = w.get("primary_topic", {}).get("display_name") if w.get("primary_topic") else None

            works.append(
                AcademicWork(
                    id=w.get("id", ""),
                    title=w.get("title") or w.get("display_name") or "Untitled Work",
                    publication_year=w.get("publication_year"),
                    doi=w.get("doi"),
                    landing_page_url=w.get("primary_location", {}).get("landing_page_url") if w.get("primary_location") else None,
                    cited_by_count=w.get("cited_by_count", 0),
                    primary_topic=primary_topic,
                    authors=author_names[:5],
                    abstract=None,
                    retrieved_at=datetime.now(UTC),
                )
            )
        return works

    async def search_authors(self, query: str, per_page: int = 5) -> list[AcademicAuthor]:
        """Search researchers, professors, and scholars."""
        params = {"search": query, "per_page": min(max(per_page, 1), 25)}
        data = await self._request("authors", params)
        raw_authors = data.get("results", [])

        authors: list[AcademicAuthor] = []
        for a in raw_authors:
            last_known_institution = a.get("last_known_institutions", [{}])
            affiliation = last_known_institution[0].get("display_name") if last_known_institution else None
            summary_stats = a.get("summary_stats", {})
            h_index = summary_stats.get("h_index")

            authors.append(
                AcademicAuthor(
                    id=a.get("id", ""),
                    name=a.get("display_name", ""),
                    display_name=a.get("display_name", ""),
                    affiliation=affiliation,
                    works_count=a.get("works_count", 0),
                    cited_by_count=a.get("cited_by_count", 0),
                    h_index=h_index,
                    orcid=a.get("orcid"),
                    profile_url=a.get("id"),
                )
            )
        return authors

    async def search_institutions(self, query: str, per_page: int = 5) -> list[AcademicInstitution]:
        """Search universities, laboratories, and research institutions."""
        params = {"search": query, "per_page": min(max(per_page, 1), 25)}
        data = await self._request("institutions", params)
        raw_insts = data.get("results", [])

        institutions: list[AcademicInstitution] = []
        for i in raw_insts:
            institutions.append(
                AcademicInstitution(
                    id=i.get("id", ""),
                    name=i.get("display_name", ""),
                    display_name=i.get("display_name", ""),
                    country_code=i.get("country_code"),
                    homepage_url=i.get("homepage_url"),
                    works_count=i.get("works_count", 0),
                    cited_by_count=i.get("cited_by_count", 0),
                    ror_id=i.get("ror"),
                )
            )
        return institutions

    async def check_health(self) -> IntegrationHealthStatus:
        """Probe OpenAlex readiness with a minimal institution query."""
        try:
            res = await self.search_institutions("Stanford University", per_page=1)
            if res:
                return IntegrationHealthStatus.HEALTHY
            return IntegrationHealthStatus.DEGRADED
        except IntegrationAuthError:
            return IntegrationHealthStatus.AUTH_FAILED
        except IntegrationRateLimitError:
            return IntegrationHealthStatus.RATE_LIMITED
        except Exception as e:
            self.record_failure(str(e), 0, IntegrationHealthStatus.UNHEALTHY)
            return IntegrationHealthStatus.UNHEALTHY
