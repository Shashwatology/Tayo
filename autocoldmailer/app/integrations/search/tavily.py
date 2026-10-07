"""
TAYO Tavily Search Integration Adapter
Master Engineering Directive V13.0
Interfaces with official Tavily Search and Extract REST API.
Guarantees source provenance, retry/backoff, rate limit handling, and secret masking.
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

logger = logging.getLogger("tayo.integrations.tavily")

TAVILY_API_URL = "https://api.tavily.com"


class TavilyProvider(BaseSearchProvider):
    """Production-grade Tavily Search and Extraction Provider."""

    def __init__(self, api_key: str | None = None):
        super().__init__(
            provider_name="tavily",
            cost_mode=CostMode.FREE_TIER,
            privacy_mode=PrivacyMode.PUBLIC_CLOUD,
        )
        self._api_key = api_key
        self.timeout_seconds = 15.0
        self.max_retries = 2

    @property
    def api_key(self) -> str | None:
        return self._api_key or os.getenv("TAVILY_API_KEY")

    @property
    def is_configured(self) -> bool:
        k = self.api_key
        return bool(k and k.strip())

    @property
    def capabilities(self) -> list[str]:
        return ["web_search", "domain_filtering", "extract", "news_search", "research"]

    def _get_api_key_or_raise(self) -> str:
        k = self.api_key
        if not k or not k.strip():
            raise IntegrationConfigError(
                "Tavily is NOT CONFIGURED: TAVILY_API_KEY missing in environment.",
                provider=self.provider_name,
            )
        return k.strip()

    async def search(self, request: SearchQuery) -> SearchResponse:
        """Execute web search via Tavily API with retries and rate limit protection."""
        api_key = self._get_api_key_or_raise()
        start_time = time.time()

        payload: dict[str, Any] = {
            "api_key": api_key,
            "query": request.query,
            "search_depth": request.search_depth if request.search_depth in ["basic", "advanced"] else "basic",
            "max_results": min(max(request.num_results, 1), 20),
            "include_answer": False,
            "include_raw_content": False,
        }
        if request.include_domains:
            payload["include_domains"] = request.include_domains
        if request.exclude_domains:
            payload["exclude_domains"] = request.exclude_domains

        url = f"{TAVILY_API_URL}/search"

        last_err: Exception | None = None
        for attempt in range(self.max_retries + 1):
            try:
                async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                    resp = await client.post(url, json=payload)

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
                                content=r.get("content", ""),
                                score=float(r.get("score", 1.0)),
                                published_date=r.get("published_date"),
                                retrieved_at=datetime.now(UTC),
                                provider=self.provider_name,
                                source_type="TAVILY_WEB_SEARCH",
                                raw_metadata={"query": request.query},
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
                    err_msg = f"Tavily AUTH FAILED ({resp.status_code}): Invalid or inactive API key."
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
                    err_msg = "Tavily RATE LIMITED (429): Monthly or burst quota exceeded."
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
                    err_msg = f"Tavily SERVER ERROR ({resp.status_code}): {resp.text[:200]}"
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
                    raise IntegrationUnavailableError(err_msg, provider=self.provider_name)

                else:
                    err_msg = f"Tavily API error ({resp.status_code}): {resp.text[:200]}"
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
                    raise IntegrationUnavailableError(err_msg, provider=self.provider_name)

            except (httpx.TimeoutException, httpx.NetworkError) as net_err:
                last_err = net_err
                if attempt < self.max_retries:
                    await asyncio.sleep(1.0 * (attempt + 1))
                    continue

        latency_ms = int((time.time() - start_time) * 1000)
        err_msg = f"Tavily request failed after retries: {last_err}"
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

    async def extract(self, urls: list[str]) -> list[SearchResultItem]:
        """Extract content from specific URLs using Tavily Extract endpoint."""
        api_key = self._get_api_key_or_raise()
        if not urls:
            return []

        start_time = time.time()
        payload = {"api_key": api_key, "urls": urls[:5]}
        url = f"{TAVILY_API_URL}/extract"

        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                resp = await client.post(url, json=payload)

            latency_ms = int((time.time() - start_time) * 1000)
            if resp.status_code == 200:
                data = resp.json()
                raw_results = data.get("results", [])
                items = []
                for r in raw_results:
                    items.append(
                        SearchResultItem(
                            url=r.get("url", ""),
                            title="",
                            content=r.get("raw_content", "") or r.get("content", ""),
                            provider=self.provider_name,
                            source_type="TAVILY_EXTRACT",
                        )
                    )
                self.record_success(latency_ms)
                return items
            else:
                logger.warning(f"Tavily extract failed with status {resp.status_code}: {resp.text[:100]}")
                return []
        except Exception as e:
            logger.warning(f"Tavily extract exception: {e}")
            return []

    async def check_health(self) -> IntegrationHealthStatus:
        """Probe Tavily service readiness using a single minimal test query."""
        if not self.is_configured:
            self._last_health = IntegrationHealthStatus.NOT_CONFIGURED
            return IntegrationHealthStatus.NOT_CONFIGURED

        try:
            req = SearchQuery(query="Stanford University", num_results=1, search_depth="basic")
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
