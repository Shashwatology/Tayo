"""
TAYO PostHog Product Analytics Integration Adapter
Master Engineering Directive V13.0
Interfaces with official PostHog Capture REST API.
Enforces privacy scrubbing, offline fallback, and non-blocking delivery.
"""

import logging
import os
import time

import httpx

from ..base import CostMode, IntegrationHealthStatus, PrivacyMode
from ..telemetry import telemetry_tracker
from .base import AnalyticsEvent, BaseAnalyticsProvider, sanitize_event_properties

logger = logging.getLogger("tayo.integrations.posthog")


class PostHogProvider(BaseAnalyticsProvider):
    """Production-grade PostHog Server-Side Product Analytics Provider."""

    def __init__(self, api_key: str | None = None, host: str | None = None):
        super().__init__(
            provider_name="posthog",
            cost_mode=CostMode.FREE_TIER,
            privacy_mode=PrivacyMode.PUBLIC_CLOUD,
        )
        self._api_key = api_key
        self._host = host
        self.timeout_seconds = 5.0

    @property
    def api_key(self) -> str | None:
        return self._api_key or os.getenv("POSTHOG_API_KEY")

    @property
    def host(self) -> str:
        return (self._host or os.getenv("POSTHOG_HOST") or "https://us.i.posthog.com").rstrip("/")

    @property
    def is_enabled(self) -> bool:
        return os.getenv("POSTHOG_ENABLED", "false").lower() in ["true", "1", "yes"]

    @property
    def is_configured(self) -> bool:
        k = self.api_key
        return bool(k and k.strip())

    @property
    def capabilities(self) -> list[str]:
        return ["event_capture", "funnel_analysis", "retention_tracking", "feature_flags"]

    async def capture(self, event: AnalyticsEvent) -> bool:
        """
        Captures a sanitized funnel or lifecycle event.
        Degrades gracefully if PostHog is disabled or unconfigured without impacting user flow.
        """
        # Ensure event properties are sanitized
        sanitized_props = sanitize_event_properties(event.properties)
        sanitized_props["$lib"] = "tayo-server-analytics"
        sanitized_props["$timestamp"] = event.timestamp.isoformat()

        if not self.is_enabled or not self.is_configured:
            logger.debug(
                f"[POSTHOG LOCAL] event={event.event_name} distinct_id={event.distinct_id} "
                f"props_count={len(sanitized_props)} (PostHog disabled or not configured)"
            )
            return True

        api_key = self.api_key.strip()  # type: ignore[union-attr]
        url = f"{self.host}/capture/"

        payload = {
            "api_key": api_key,
            "event": event.event_name,
            "distinct_id": event.distinct_id,
            "properties": sanitized_props,
            "timestamp": event.timestamp.isoformat(),
        }

        start_time = time.time()
        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                resp = await client.post(url, json=payload)

            latency_ms = int((time.time() - start_time) * 1000)
            if resp.status_code in [200, 201]:
                self.record_success(latency_ms)
                telemetry_tracker.record(
                    provider=self.provider_name,
                    category=self.category.value,
                    operation=f"event:{event.event_name}",
                    status_code=resp.status_code,
                    latency_ms=latency_ms,
                    units=1,
                )
                return True
            else:
                logger.warning(f"PostHog capture returned {resp.status_code}: {resp.text[:100]}")
                return False
        except Exception as e:
            logger.warning(f"Non-blocking PostHog capture failed: {e}")
            return False

    async def check_health(self) -> IntegrationHealthStatus:
        """Probe PostHog host reachability."""
        if not self.is_configured:
            self._last_health = IntegrationHealthStatus.NOT_CONFIGURED
            return IntegrationHealthStatus.NOT_CONFIGURED

        url = f"{self.host}/decide/?v=3"
        payload = {"api_key": self.api_key, "distinct_id": "health_check_probe"}
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.post(url, json=payload)
            if resp.status_code in [200, 201]:
                return IntegrationHealthStatus.HEALTHY
            elif resp.status_code in [401, 403]:
                return IntegrationHealthStatus.AUTH_FAILED
            return IntegrationHealthStatus.DEGRADED
        except Exception as e:
            self.record_failure(str(e), 0, IntegrationHealthStatus.UNHEALTHY)
            return IntegrationHealthStatus.UNHEALTHY


# Global singleton analytics tracker
posthog_provider = PostHogProvider()
