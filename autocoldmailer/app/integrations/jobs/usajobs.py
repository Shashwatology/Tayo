"""
TAYO USAJOBS Official REST API Integration Adapter
Master Engineering Directive V13.0
Interfaces with USAJOBS Government Search API.
Provides verified government research, internship, and engineering opportunities.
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
    IntegrationConfigError,
    IntegrationRateLimitError,
    IntegrationUnavailableError,
)
from ..telemetry import telemetry_tracker
from .base import BaseJobProvider, JobOpportunityItem, JobSearchQuery

logger = logging.getLogger("tayo.integrations.usajobs")

USAJOBS_API_URL = "https://data.usajobs.gov/api/search"


class USAJobsProvider(BaseJobProvider):
    """Production-grade USAJOBS Official Search Provider."""

    def __init__(self, api_key: str | None = None, user_agent: str | None = None):
        super().__init__(
            provider_name="usajobs",
            cost_mode=CostMode.FREE_TIER,
            privacy_mode=PrivacyMode.PUBLIC_CLOUD,
        )
        self._api_key = api_key
        self._user_agent = user_agent
        self.timeout_seconds = 15.0
        self.max_retries = 2

    @property
    def api_key(self) -> str | None:
        return self._api_key or os.getenv("USAJOBS_API_KEY")

    @property
    def user_agent(self) -> str | None:
        return self._user_agent or os.getenv("USAJOBS_USER_AGENT")

    @property
    def is_configured(self) -> bool:
        k = self.api_key
        u = self.user_agent
        return bool(k and k.strip() and u and u.strip())

    @property
    def capabilities(self) -> list[str]:
        return ["government_jobs", "student_internships", "fellowships", "remote_filters", "official_verification"]

    def _get_credentials_or_raise(self) -> tuple[str, str]:
        key = self.api_key
        ua = self.user_agent
        if not key or not key.strip() or not ua or not ua.strip():
            raise IntegrationConfigError(
                "USAJOBS is NOT CONFIGURED: Both USAJOBS_API_KEY and USAJOBS_USER_AGENT must be configured in .env",
                provider=self.provider_name,
            )
        return key.strip(), ua.strip()

    async def search_jobs(self, query: JobSearchQuery) -> list[JobOpportunityItem]:
        """Query official USAJOBS search API and normalize opportunities."""
        api_key, user_agent = self._get_credentials_or_raise()
        start_time = time.time()

        headers = {
            "Host": "data.usajobs.gov",
            "User-Agent": user_agent,
            "Authorization-Key": api_key,
        }

        params: dict[str, Any] = {
            "ResultsPerPage": min(max(query.results_per_page, 1), 50),
            "Page": max(query.page, 1),
        }
        if query.keyword:
            params["Keyword"] = query.keyword
        if query.position_title:
            params["PositionTitle"] = query.position_title
        if query.location_name:
            params["LocationName"] = query.location_name
        if query.job_category_code:
            params["JobCategoryCode"] = query.job_category_code
        if query.hiring_path:
            params["HiringPath"] = query.hiring_path
        if query.remote_indicator is not None:
            params["RemoteIndicator"] = "True" if query.remote_indicator else "False"

        last_err: Exception | None = None
        for attempt in range(self.max_retries + 1):
            try:
                async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                    resp = await client.get(USAJOBS_API_URL, headers=headers, params=params)

                latency_ms = int((time.time() - start_time) * 1000)

                if resp.status_code == 200:
                    data = resp.json()
                    search_result = data.get("SearchResult", {})
                    items_raw = search_result.get("SearchResultItems", [])

                    opportunities: list[JobOpportunityItem] = []
                    for item in items_raw:
                        desc = item.get("MatchedObjectDescriptor", {})
                        pos_id = desc.get("PositionID", "")
                        title = desc.get("PositionTitle", "Unknown Position")
                        org = desc.get("OrganizationName") or desc.get("DepartmentName") or "United States Government"
                        source_url = desc.get("PositionURI", "")
                        apply_uris = desc.get("ApplyURI", [])
                        apply_url = apply_uris[0] if isinstance(apply_uris, list) and apply_uris else (apply_uris if isinstance(apply_uris, str) else source_url)

                        locations = desc.get("PositionLocation", [])
                        loc_name = locations[0].get("LocationName", "United States") if locations else "United States"

                        user_area = desc.get("UserArea", {})
                        details = user_area.get("Details", {})
                        summary = details.get("JobSummary", "")
                        remun = desc.get("PositionRemuneration", [{}])
                        sal_min = float(remun[0].get("MinimumRange", 0.0)) if remun and remun[0].get("MinimumRange") else None
                        sal_max = float(remun[0].get("MaximumRange", 0.0)) if remun and remun[0].get("MaximumRange") else None

                        opportunities.append(
                            JobOpportunityItem(
                                external_id=pos_id,
                                title=title,
                                organization=org,
                                source_url=source_url,
                                apply_url=apply_url,
                                location=loc_name,
                                remote=bool(desc.get("PositionLocationDisplay", "").lower() == "remote"),
                                description=summary,
                                posted_at=desc.get("PublicationStartDate"),
                                closing_at=desc.get("ApplicationCloseDate"),
                                provider=self.provider_name,
                                verification_status="OFFICIAL_API_VERIFIED",
                                salary_min=sal_min,
                                salary_max=sal_max,
                                retrieved_at=datetime.now(UTC),
                            )
                        )

                    self.record_success(latency_ms)
                    telemetry_tracker.record(
                        provider=self.provider_name,
                        category=self.category.value,
                        operation="search",
                        status_code=200,
                        latency_ms=latency_ms,
                        units=1,
                    )
                    return opportunities

                elif resp.status_code in [401, 403]:
                    err_msg = f"USAJOBS AUTH FAILED ({resp.status_code}): Invalid Authorization-Key or User-Agent."
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.AUTH_FAILED)
                    raise IntegrationAuthError(err_msg, provider=self.provider_name)

                elif resp.status_code == 429:
                    err_msg = "USAJOBS RATE LIMITED (429): Rate limits exceeded."
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.RATE_LIMITED)
                    raise IntegrationRateLimitError(err_msg, provider=self.provider_name)

                elif resp.status_code >= 500:
                    if attempt < self.max_retries:
                        await asyncio.sleep(1.0 * (attempt + 1))
                        continue
                    err_msg = f"USAJOBS SERVER ERROR ({resp.status_code}): {resp.text[:200]}"
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
                    raise IntegrationUnavailableError(err_msg, provider=self.provider_name)

                else:
                    err_msg = f"USAJOBS API error ({resp.status_code}): {resp.text[:200]}"
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
                    raise IntegrationUnavailableError(err_msg, provider=self.provider_name)

            except (httpx.TimeoutException, httpx.NetworkError) as net_err:
                last_err = net_err
                if attempt < self.max_retries:
                    await asyncio.sleep(1.0 * (attempt + 1))
                    continue

        latency_ms = int((time.time() - start_time) * 1000)
        err_msg = f"USAJOBS request failed after retries: {last_err}"
        self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
        raise IntegrationUnavailableError(err_msg, provider=self.provider_name) from last_err

    async def check_health(self) -> IntegrationHealthStatus:
        """Probe USAJOBS service readiness."""
        if not self.is_configured:
            self._last_health = IntegrationHealthStatus.NOT_CONFIGURED
            return IntegrationHealthStatus.NOT_CONFIGURED

        try:
            res = await self.search_jobs(JobSearchQuery(keyword="research intern", results_per_page=1))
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
