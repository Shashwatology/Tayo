"""
TAYO Firecrawl Scraping & Content Extraction Adapter
Master Engineering Directive V13.0
Interfaces with official Firecrawl REST API for clean markdown extraction.
Enforces SSRF validation, handles rate limits, and preserves source metadata.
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
    IntegrationSSRFError,
    IntegrationUnavailableError,
)
from ..security import SSRFSecurityError, validate_safe_url
from ..telemetry import telemetry_tracker
from .base import BaseScrapingProvider, ScrapeRequest, ScrapeResult

logger = logging.getLogger("tayo.integrations.firecrawl")

FIRECRAWL_API_URL = "https://api.firecrawl.dev/v1"


class FirecrawlProvider(BaseScrapingProvider):
    """Production-grade Firecrawl Web Scraping & Markdown Extraction Provider."""

    def __init__(self, api_key: str | None = None):
        super().__init__(
            provider_name="firecrawl",
            cost_mode=CostMode.FREE_TIER,
            privacy_mode=PrivacyMode.PUBLIC_CLOUD,
        )
        self._api_key = api_key
        self.timeout_seconds = 25.0
        self.max_retries = 2

    @property
    def api_key(self) -> str | None:
        return self._api_key or os.getenv("FIRECRAWL_API_KEY")

    @property
    def is_configured(self) -> bool:
        k = self.api_key
        return bool(k and k.strip())

    @property
    def capabilities(self) -> list[str]:
        return ["scrape_markdown", "only_main_content", "map_urls", "crawl"]

    def _get_api_key_or_raise(self) -> str:
        k = self.api_key
        if not k or not k.strip():
            raise IntegrationConfigError(
                "Firecrawl is NOT CONFIGURED: FIRECRAWL_API_KEY missing in environment.",
                provider=self.provider_name,
            )
        return k.strip()

    async def scrape(self, request: ScrapeRequest) -> ScrapeResult:
        """
        Safely extracts clean markdown content from target URL.
        MANDATORY: Enforces internal SSRF validation prior to calling upstream service.
        """
        # 1. Enforce strict SSRF protection on target URL
        try:
            validate_safe_url(request.url)
        except SSRFSecurityError as sec_err:
            logger.warning(f"Firecrawl scrape blocked by SSRF gate for URL '{request.url}': {sec_err}")
            raise IntegrationSSRFError(
                f"Prohibited URL target '{request.url}': {sec_err}",
                provider=self.provider_name,
            ) from sec_err

        api_key = self._get_api_key_or_raise()
        start_time = time.time()

        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "TAYO-Opportunity-Intelligence/1.0",
        }

        payload: dict[str, Any] = {
            "url": request.url,
            "formats": ["markdown"],
            "onlyMainContent": request.only_main_content,
        }

        url = f"{FIRECRAWL_API_URL}/scrape"

        last_err: Exception | None = None
        for attempt in range(self.max_retries + 1):
            try:
                timeout = httpx.Timeout(request.timeout_seconds)
                async with httpx.AsyncClient(timeout=timeout) as client:
                    resp = await client.post(url, headers=headers, json=payload)

                latency_ms = int((time.time() - start_time) * 1000)

                if resp.status_code == 200:
                    data = resp.json()
                    scraped_data = data.get("data", {})
                    metadata = scraped_data.get("metadata", {})

                    result = ScrapeResult(
                        url=metadata.get("sourceURL") or request.url,
                        markdown=scraped_data.get("markdown", ""),
                        title=metadata.get("title", ""),
                        description=metadata.get("description", ""),
                        status_code=int(metadata.get("statusCode", 200)),
                        retrieved_at=datetime.now(UTC),
                        provider=self.provider_name,
                        raw_metadata={
                            "og_image": metadata.get("ogImage"),
                            "language": metadata.get("language"),
                        },
                    )

                    self.record_success(latency_ms)
                    telemetry_tracker.record(
                        provider=self.provider_name,
                        category=self.category.value,
                        operation="scrape",
                        status_code=200,
                        latency_ms=latency_ms,
                        units=1,
                    )
                    return result

                elif resp.status_code in [401, 403]:
                    err_msg = f"Firecrawl AUTH FAILED ({resp.status_code}): Invalid API key."
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.AUTH_FAILED)
                    telemetry_tracker.record(
                        provider=self.provider_name,
                        category=self.category.value,
                        operation="scrape",
                        status_code=resp.status_code,
                        latency_ms=latency_ms,
                        error=err_msg,
                    )
                    raise IntegrationAuthError(err_msg, provider=self.provider_name)

                elif resp.status_code == 429:
                    err_msg = "Firecrawl RATE LIMITED (429): Scraping concurrency or quota exceeded."
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.RATE_LIMITED)
                    telemetry_tracker.record(
                        provider=self.provider_name,
                        category=self.category.value,
                        operation="scrape",
                        status_code=429,
                        latency_ms=latency_ms,
                        error=err_msg,
                    )
                    raise IntegrationRateLimitError(err_msg, provider=self.provider_name)

                elif resp.status_code >= 500:
                    if attempt < self.max_retries:
                        await asyncio.sleep(1.5 * (attempt + 1))
                        continue
                    err_msg = f"Firecrawl SERVER ERROR ({resp.status_code}): {resp.text[:200]}"
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
                    raise IntegrationUnavailableError(err_msg, provider=self.provider_name)

                else:
                    err_msg = f"Firecrawl API error ({resp.status_code}): {resp.text[:200]}"
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
                    raise IntegrationUnavailableError(err_msg, provider=self.provider_name)

            except (httpx.TimeoutException, httpx.NetworkError) as net_err:
                last_err = net_err
                if attempt < self.max_retries:
                    await asyncio.sleep(1.0 * (attempt + 1))
                    continue

        latency_ms = int((time.time() - start_time) * 1000)
        err_msg = f"Firecrawl request failed after retries: {last_err}"
        self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
        telemetry_tracker.record(
            provider=self.provider_name,
            category=self.category.value,
            operation="scrape",
            status_code=504,
            latency_ms=latency_ms,
            error=err_msg,
        )
        raise IntegrationUnavailableError(err_msg, provider=self.provider_name) from last_err

    async def check_health(self) -> IntegrationHealthStatus:
        """Probe Firecrawl service readiness with a safe public documentation URL."""
        if not self.is_configured:
            self._last_health = IntegrationHealthStatus.NOT_CONFIGURED
            return IntegrationHealthStatus.NOT_CONFIGURED

        try:
            req = ScrapeRequest(url="https://example.com", only_main_content=True, timeout_seconds=10.0)
            res = await self.scrape(req)
            if res.markdown:
                return IntegrationHealthStatus.HEALTHY
            return IntegrationHealthStatus.DEGRADED
        except IntegrationAuthError:
            return IntegrationHealthStatus.AUTH_FAILED
        except IntegrationRateLimitError:
            return IntegrationHealthStatus.RATE_LIMITED
        except Exception as e:
            self.record_failure(str(e), 0, IntegrationHealthStatus.UNHEALTHY)
            return IntegrationHealthStatus.UNHEALTHY
