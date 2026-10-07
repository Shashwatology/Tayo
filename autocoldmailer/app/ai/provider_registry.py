"""
TAYO AI Provider Registry
Master Engineering Directive V12.0
Manages AI provider instances, capability flags, cost modes, and configuration readiness.
"""

from datetime import UTC, datetime

from .bedrock import BedrockProvider
from .gemini import GeminiProvider
from .groq import GroqProvider
from .mock_provider import MockAIProvider
from .ollama import OllamaProvider
from .openrouter import OpenRouterProvider
from .provider import AIProvider
from .schemas import ProviderStatusInfo


class ProviderRegistry:
    """Central registry maintaining AI providers and capability contracts."""

    def __init__(self):
        self._providers: dict[str, AIProvider] = {
            "gemini": GeminiProvider(),
            "ollama": OllamaProvider(),
            "openrouter": OpenRouterProvider(),
            "groq": GroqProvider(),
            "bedrock": BedrockProvider(),
            "mock": MockAIProvider(),
        }
        self._last_checked: dict[str, datetime] = {}
        self._cached_health: dict[str, str] = {}
        self._last_error: dict[str, str | None] = {}

    def get(self, name: str) -> AIProvider | None:
        """Retrieve provider by name."""
        return self._providers.get(name.lower())

    def get_or_raise(self, name: str) -> AIProvider:
        """Retrieve provider or raise ValueError."""
        p = self.get(name)
        if not p:
            raise ValueError(f"Unknown AI provider: '{name}'. Available: {list(self._providers.keys())}")
        return p

    def is_configured(self, name: str) -> bool:
        """Check if provider credentials/runtime are present."""
        provider = self.get(name)
        if not provider:
            return False
        if name == "gemini":
            return getattr(provider, "is_configured", False)
        elif name == "ollama":
            import os
            return os.getenv("OLLAMA_ENABLED", "false").lower() in ["true", "1"]
        elif name == "openrouter":
            return getattr(provider, "is_configured", False)
        elif name == "groq":
            return getattr(provider, "is_configured", False)
        elif name == "bedrock":
            return getattr(provider, "is_configured", False) and not getattr(provider, "is_blocked", True)
        elif name == "mock":
            return True
        return False

    def get_cost_mode(self, name: str) -> str:
        """Return canonical cost mode for provider."""
        if name == "ollama":
            return "LOCAL_ZERO_COST"
        elif name in ["gemini", "openrouter", "groq"]:
            return "FREE_TIER"
        elif name == "bedrock":
            return "PAID"
        elif name == "mock":
            return "FREE"
        return "UNKNOWN"

    def get_capabilities(self, name: str) -> dict[str, bool]:
        """Return boolean feature matrix for provider."""
        caps: dict[str, dict[str, bool]] = {
            "gemini": {
                "structured_output": True,
                "streaming": True,
                "embeddings": True,
                "vision": True,
                "tools": True,
                "free_tier": True,
                "requires_api_key": True,
                "requires_local_runtime": False,
            },
            "ollama": {
                "structured_output": True,
                "streaming": True,
                "embeddings": True,
                "vision": False,
                "tools": False,
                "free_tier": True,
                "requires_api_key": False,
                "requires_local_runtime": True,
            },
            "openrouter": {
                "structured_output": True,
                "streaming": True,
                "embeddings": False,
                "vision": True,
                "tools": True,
                "free_tier": True,
                "requires_api_key": True,
                "requires_local_runtime": False,
            },
            "groq": {
                "structured_output": True,
                "streaming": True,
                "embeddings": False,
                "vision": False,
                "tools": True,
                "free_tier": True,
                "requires_api_key": True,
                "requires_local_runtime": False,
            },
            "bedrock": {
                "structured_output": True,
                "streaming": True,
                "embeddings": True,
                "vision": True,
                "tools": True,
                "free_tier": False,
                "requires_api_key": True,
                "requires_local_runtime": False,
            },
            "mock": {
                "structured_output": True,
                "streaming": True,
                "embeddings": True,
                "vision": True,
                "tools": True,
                "free_tier": True,
                "requires_api_key": False,
                "requires_local_runtime": False,
            },
        }
        return caps.get(name, {})

    def update_health_cache(self, name: str, status: str, error: str | None = None):
        """Update cached health check status."""
        self._cached_health[name] = status
        self._last_checked[name] = datetime.now(UTC)
        self._last_error[name] = error

    def get_status_info(self, name: str) -> ProviderStatusInfo:
        """Compile status info for a provider without exposing any secrets."""
        provider = self.get_or_raise(name)
        configured = self.is_configured(name)
        capabilities = self.get_capabilities(name)
        cost_mode = self.get_cost_mode(name)

        # Determine health status
        health = self._cached_health.get(name)
        if not health:
            if not configured:
                if name == "bedrock" and getattr(provider, "is_blocked", True):
                    health = "BLOCKED"
                else:
                    health = "NOT_CONFIGURED"
            elif name == "mock":
                health = "MOCK_ONLY"
            else:
                health = "UNKNOWN"

        error = self._last_error.get(name)

        limit_status = None
        if name == "openrouter":
            p = provider
            if isinstance(p, OpenRouterProvider):
                limit_status = f"{p._requests_today}/{p.daily_limit} free req/day"
        elif name == "groq":
            p = provider
            if isinstance(p, GroqProvider) and p.last_rate_limit_headers:
                rem_req = p.last_rate_limit_headers.get("x-ratelimit-remaining-requests")
                limit_status = f"{rem_req} req remaining" if rem_req else None

        return ProviderStatusInfo(
            provider=name,
            configured=configured,
            enabled=configured or name == "mock",
            health=health,
            capabilities=capabilities,
            cost_mode=cost_mode,
            current_limit_status=limit_status,
            last_check=self._last_checked.get(name),
            error=error,
        )

    def list_all_status(self) -> list[ProviderStatusInfo]:
        """Return status list for all registered providers (no secrets)."""
        return [self.get_status_info(name) for name in self._providers.keys()]


# Global singleton
provider_registry = ProviderRegistry()
