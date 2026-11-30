"""
TAYO External Integrations Health Monitoring Service
Master Engineering Directive V13.0
Periodically monitors and probes all external providers with non-intrusive pings.
"""

import asyncio
import logging
from datetime import UTC, datetime, timedelta
from typing import Any

from .base import IntegrationHealthStatus, ProviderStatusInfo
from .registry import integration_registry

logger = logging.getLogger("tayo.integrations.health")


class IntegrationHealthService:
    """Non-destructive readiness and health supervisor for external services."""

    def __init__(self, cache_ttl_seconds: int = 60):
        self.cache_ttl = timedelta(seconds=cache_ttl_seconds)
        self._last_run: datetime | None = None
        self._cached_results: dict[str, str] = {}

    async def check_provider_health(self, name: str, force: bool = False) -> str:
        """Probe single provider's readiness."""
        now = datetime.now(UTC)
        if not force and self._last_run and (now - self._last_run < self.cache_ttl) and name in self._cached_results:
            return self._cached_results[name]

        provider = integration_registry.get(name)
        if not provider:
            return "UNAVAILABLE"

        if not provider.is_configured:
            status = IntegrationHealthStatus.NOT_CONFIGURED.value
            self._cached_results[name] = status
            return status

        try:
            health = await provider.check_health()
            status = health.value
        except Exception as e:
            logger.warning(f"Health probe failed for '{name}': {e}")
            status = IntegrationHealthStatus.UNHEALTHY.value

        self._cached_results[name] = status
        return status

    async def check_all(self, force: bool = False) -> dict[str, str]:
        """Check all registered integration providers in parallel."""
        providers = integration_registry.list_all()
        tasks = [self.check_provider_health(p.provider_name, force=force) for p in providers]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        status_map: dict[str, str] = {}
        for p, res in zip(providers, results, strict=False):
            if isinstance(res, Exception):
                status_map[p.provider_name] = IntegrationHealthStatus.UNHEALTHY.value
            else:
                status_map[p.provider_name] = str(res)

        self._last_run = datetime.now(UTC)
        self._cached_results = status_map
        return status_map

    def snapshot(self) -> dict[str, str]:
        """
        Last known status of every provider, without calling any of them.
        A probe of the search and scraping providers is a real, billed request,
        so reading the status must not start one.
        """
        status_map: dict[str, str] = {}
        for provider in integration_registry.list_all():
            name = provider.provider_name
            if not provider.is_configured:
                status_map[name] = IntegrationHealthStatus.NOT_CONFIGURED.value
            else:
                status_map[name] = self._cached_results.get(name) or provider.get_status_info().health.value
        return status_map

    async def get_system_status(self, force: bool = False, probe: bool = True) -> dict[str, Any]:
        """
        Compile a full operational readiness report for all integrations.
        With probe=False the report uses the last known statuses and calls no provider.
        """
        health_map = await self.check_all(force=force) if probe else self.snapshot()
        statuses: list[ProviderStatusInfo] = integration_registry.list_all_status()

        configured_count = sum(1 for s in statuses if s.configured)
        healthy_count = sum(1 for s in statuses if s.health == IntegrationHealthStatus.HEALTHY)

        return {
            "total_integrations": len(statuses),
            "configured_count": configured_count,
            "healthy_count": healthy_count,
            "health_map": health_map,
            "providers": [s.model_dump() for s in statuses],
            "timestamp": datetime.now(UTC).isoformat(),
        }


# Global singleton health service
integration_health_service = IntegrationHealthService()
