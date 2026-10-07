"""
TAYO Exa Neural Search Integration Adapter
Master Engineering Directive V13.0
Interfaces with official Exa (Metaphor) Neural Search REST API.
Enables semantic discovery for professors, laboratories, companies, and scholarly opportunities.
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
from .base import BaseSearchProvider, SearchQuery, SearchResponse, SearchResultItem

logger = logging.getLogger("tayo.integrations.exa")

EXA_API_URL = "https://api.exa.ai"


class ExaProvider(BaseSearchProvider):
    """Production-grade Exa Neural Search Provider."""

    def __init__(self, api_key: str | None = None):
        super().__init__(
            provider_name="exa",
            cost_mode=CostMode.FREE_TIER,
            privacy_mode=PrivacyMode.PUBLIC_CLOUD,
        )
        self._api_key = api_key
        self.timeout_seconds = 15.0
        self.max_retries = 2

    @property
    def api_key(self) -> str | None:
        return self._api_key or os.getenv("EXA_API_KEY")

    @property
    def is_configured(self) -> bool:
        k = self.api_key
        return bool(k and k.strip())

    @property
    def capabilities(self) -> list[str]:
        return ["neural_search", "people_search", "company_search", "scholarly_search", "content_extraction"]

    def _get_api_key_or_raise(self) -> str:
        k = self.api_key
        if not k or not k.strip():
            raise IntegrationConfigError(
                "Exa is NOT CONFIGURED: EXA_API_KEY missing in environment.",
                provider=self.provider_name,
            )
        return k.strip()

    async def search(self, request: SearchQuery) -> SearchResponse:
        """Execute neural search via Exa API with retries and category routing."""
        api_key = self._get_api_key_or_raise()
        start_time = time.time()

        headers = {
            "x-api-key": api_key,
            "Content-Type": "application/json",
            "User-Agent": "TAYO-Opportunity-Intelligence/1.0",
        }

        # Determine Exa search category based on query intent
        exa_category: str | None = None
        if request.search_type in ["academic", "research", "scholarly"]:
            exa_category = "research paper"
        elif request.search_type == "company":
            exa_category = "company"
        elif request.search_type == "people":
            exa_category = "people"

        payload: dict[str, Any] = {
            "query": request.query,
            "type": "neural",
            "numResults": min(max(request.num_results, 1), 25),
            "contents": {
                "text": {"maxCharacters": 3000},
            },
        }

        if exa_category:
            payload["category"] = exa_category
        if request.include_domains:
            payload["includeDomains"] = request.include_domains
        if request.exclude_domains:
            payload["excludeDomains"] = request.exclude_domains

        url = f"{EXA_API_URL}/search"

        last_err: Exception | None = None
        for attempt in range(self.max_retries + 1):
            try:
                async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                    resp = await client.post(url, headers=headers, json=payload)

                latency_ms = int((time.time() - start_time) * 1000)

                if resp.status_code == 200:
                    data = resp.json()
                    raw_results = data.get("results", [])
                    items: list[SearchResultItem] = []

                    for r in raw_results:
                        items.append(
                            SearchResultItem(
                                url=r.get("url", ""),
                                title=r.get("title", ""),
                                content=r.get("text", "") or r.get("highlight", "") or "",
                                score=float(r.get("score", 1.0) or 1.0),
                                published_date=r.get("publishedDate"),
                                retrieved_at=datetime.now(UTC),
                                provider=self.provider_name,
                                source_type=f"EXA_{exa_category.upper().replace(' ', '_')}" if exa_category else "EXA_NEURAL_SEARCH",
                                raw_metadata={
                                    "author": r.get("author"),
                                    "id": r.get("id"),
                                },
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

                    return SearchResponse(
                        query=request.query,
                        results=items,
                        provider=self.provider_name,
                        total_results=len(items),
                        latency_ms=latency_ms,
                    )

                elif resp.status_code in [401, 403]:
                    err_msg = f"Exa AUTH FAILED ({resp.status_code}): Invalid API key."
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.AUTH_FAILED)
                    telemetry_tracker.record(
                        provider=self.provider_name,
                        category=self.category.value,
                        operation="search",
                        status_code=resp.status_code,
                        latency_ms=latency_ms,
                        error=err_msg,
                    )
                    raise IntegrationAuthError(err_msg, provider=self.provider_name)

                elif resp.status_code == 429:
                    err_msg = "Exa RATE LIMITED (429): Quota exceeded."
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.RATE_LIMITED)
                    telemetry_tracker.record(
                        provider=self.provider_name,
                        category=self.category.value,
                        operation="search",
                        status_code=429,
                        latency_ms=latency_ms,
                        error=err_msg,
                    )
                    raise IntegrationRateLimitError(err_msg, provider=self.provider_name)

                elif resp.status_code >= 500:
                    if attempt < self.max_retries:
                        await asyncio.sleep(1.0 * (attempt + 1))
                        continue
                    err_msg = f"Exa SERVER ERROR ({resp.status_code}): {resp.text[:200]}"
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
                    raise IntegrationUnavailableError(err_msg, provider=self.provider_name)

                else:
                    err_msg = f"Exa API error ({resp.status_code}): {resp.text[:200]}"
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
                    raise IntegrationUnavailableError(err_msg, provider=self.provider_name)

            except (httpx.TimeoutException, httpx.NetworkError) as net_err:
                last_err = net_err
                if attempt < self.max_retries:
                    await asyncio.sleep(1.0 * (attempt + 1))
                    continue

        latency_ms = int((time.time() - start_time) * 1000)
        err_msg = f"Exa request failed after retries: {last_err}"
        self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
        telemetry_tracker.record(
            provider=self.provider_name,
            category=self.category.value,
            operation="search",
            status_code=504,
            latency_ms=latency_ms,
            error=err_msg,
        )
        raise IntegrationUnavailableError(err_msg, provider=self.provider_name) from last_err

    async def check_health(self) -> IntegrationHealthStatus:
        """Probe Exa service readiness using minimal probe query."""
        if not self.is_configured:
            self._last_health = IntegrationHealthStatus.NOT_CONFIGURED
            return IntegrationHealthStatus.NOT_CONFIGURED

        try:
            req = SearchQuery(query="machine learning research labs", num_results=1)
            resp = await self.search(req)
            if resp.results:
                return IntegrationHealthStatus.HEALTHY
            return IntegrationHealthStatus.DEGRADED
        except IntegrationAuthError:
            return IntegrationHealthStatus.AUTH_FAILED
        except IntegrationRateLimitError:
            return IntegrationHealthStatus.RATE_LIMITED
        except Exception as e:
            self.record_failure(str(e), 0, IntegrationHealthStatus.UNHEALTHY)
            return IntegrationHealthStatus.UNHEALTHY
