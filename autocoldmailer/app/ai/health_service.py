"""
TAYO AI Provider Health Service
Master Engineering Directive V12.0
Periodically monitors and probes AI providers without generating expensive inference tokens.
"""

import asyncio
import logging
import os
from datetime import UTC, datetime, timedelta

from .exceptions import ProviderAuthError, RateLimitExceededError
from .provider_registry import provider_registry
from .schemas import AIStatusResponse

logger = logging.getLogger("tayo.ai.health")


class ProviderHealthService:
    """Non-intrusive health monitor for all configured AI providers."""

    def __init__(self, cache_ttl_seconds: int = 30):
        self.cache_ttl = timedelta(seconds=cache_ttl_seconds)
        self._last_run: datetime | None = None
        self._cached_results: dict[str, str] = {}
        self._cached_errors: dict[str, str | None] = {}

    async def check_provider_health(self, name: str, force: bool = False) -> str:
        """Probe single provider's readiness."""
        now = datetime.now(UTC)
        if not force and self._last_run and (now - self._last_run < self.cache_ttl) and name in self._cached_results:
            return self._cached_results[name]

        provider = provider_registry.get(name)
        if not provider:
            return "UNAVAILABLE"

        if name == "mock":
            status = "MOCK_ONLY"
            provider_registry.update_health_cache(name, status, None)
            return status

        if name == "bedrock":
            if getattr(provider, "is_blocked", True):
                status = "BLOCKED"
                err = "Bedrock access is currently blocked on this AWS account."
            elif not getattr(provider, "is_configured", False):
                status = "NOT_CONFIGURED"
                err = "AWS Bedrock credentials missing."
            else:
                is_healthy = await provider.check_health()
                status = "HEALTHY" if is_healthy else "UNHEALTHY"
                err = None if is_healthy else "Bedrock client failed health ping."
            provider_registry.update_health_cache(name, status, err)
            self._cached_results[name] = status
            self._cached_errors[name] = err
            return status

        # Ollama local runtime
        if name == "ollama":
            try:
                is_healthy = await provider.check_health()
                status = "HEALTHY" if is_healthy else "NOT_RUNNING"
                err = None if is_healthy else "Ollama local daemon not reachable on localhost:11434"
            except Exception as e:
                status = "NOT_RUNNING"
                err = str(e)
            provider_registry.update_health_cache(name, status, err)
            self._cached_results[name] = status
            self._cached_errors[name] = err
            return status

        # Cloud API providers: Gemini, OpenRouter, Groq
        if not getattr(provider, "is_configured", False):
            status = "NOT_CONFIGURED"
            err = f"{name.upper()}_API_KEY is not configured in environment."
            provider_registry.update_health_cache(name, status, err)
            self._cached_results[name] = status
            self._cached_errors[name] = err
            return status

        try:
            is_healthy = await provider.check_health()
            if is_healthy:
                status = "HEALTHY"
                err = None
            else:
                status = "UNHEALTHY"
                err = "Lightweight ping failed or returned non-200 status."
        except ProviderAuthError as e:
            status = "AUTH_FAILED"
            err = str(e)
        except RateLimitExceededError as e:
            status = "RATE_LIMITED"
            err = str(e)
        except Exception as e:
            status = "UNHEALTHY"
            err = str(e)

        provider_registry.update_health_cache(name, status, err)
        self._cached_results[name] = status
        self._cached_errors[name] = err
        return status

    async def check_all(self, force: bool = False) -> dict[str, str]:
        """Check all registered providers in parallel."""
        names = ["gemini", "ollama", "openrouter", "groq", "bedrock", "mock"]
        tasks = [self.check_provider_health(name, force=force) for name in names]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        status_map: dict[str, str] = {}
        for name, res in zip(names, results, strict=False):
            if isinstance(res, Exception):
                status_map[name] = "UNHEALTHY"
                provider_registry.update_health_cache(name, "UNHEALTHY", str(res))
            else:
                status_map[name] = res

        self._last_run = datetime.now(UTC)
        return status_map

    async def get_system_status(self, force: bool = False) -> AIStatusResponse:
        """Compile complete system status summary."""
        health_map = await self.check_all(force=force)

        # Determine currently active provider
        requested_provider = os.getenv("AI_PROVIDER", "gemini").lower()
        use_mock = os.getenv("USE_MOCK_AI", "false").lower() in ["true", "1", "yes"]

        if use_mock:
            active_provider = "mock"
        elif health_map.get(requested_provider) == "HEALTHY":
            active_provider = requested_provider
        else:
            # Pick first healthy real provider
            healthy_real = [p for p in ["gemini", "ollama", "openrouter", "groq"] if health_map.get(p) == "HEALTHY"]
            if healthy_real:
                active_provider = healthy_real[0]
            elif requested_provider in health_map:
                active_provider = requested_provider
            else:
                active_provider = "NONE"

        available_providers = [p for p, status in health_map.items() if status in ["HEALTHY", "MOCK_ONLY"]]

        cost_mode = provider_registry.get_cost_mode(active_provider)

        return AIStatusResponse(
            active_provider=active_provider,
            available_providers=available_providers,
            provider_health=health_map,
            current_model=os.getenv(f"{active_provider.upper()}_MODEL", "default"),
            cost_mode=cost_mode,
            rate_limit_state={
                "gemini_daily_limit": int(os.getenv("GEMINI_DAILY_LIMIT", "1500")),
                "openrouter_daily_limit": int(os.getenv("OPENROUTER_DAILY_LIMIT", "50")),
            },
            bedrock_state=health_map.get("bedrock", "UNKNOWN"),
            ollama_state=health_map.get("ollama", "UNKNOWN"),
            gemini_state=health_map.get("gemini", "UNKNOWN"),
            openrouter_state=health_map.get("openrouter", "UNKNOWN"),
            groq_state=health_map.get("groq", "UNKNOWN"),
        )


# Global singleton
health_service = ProviderHealthService()
