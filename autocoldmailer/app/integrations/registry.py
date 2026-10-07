"""
TAYO External Integrations Central Registry
Master Engineering Directive V13.0
Registers, indexes, and provides type-safe access to all external service providers.
"""

import logging
from typing import TypeVar

from .academic.openalex import OpenAlexProvider
from .analytics.posthog import PostHogProvider
from .base import BaseIntegrationProvider, ProviderStatusInfo, ServiceCategory
from .email.brevo import BrevoProvider
from .email.resend import ResendProvider
from .jobs.usajobs import USAJobsProvider
from .scraping.firecrawl import FirecrawlProvider
from .search.exa import ExaProvider
from .search.tavily import TavilyProvider

logger = logging.getLogger("tayo.integrations.registry")

T = TypeVar("T", bound=BaseIntegrationProvider)


class IntegrationRegistry:
    """Central catalog of all registered external product and intelligence services."""

    def __init__(self):
        self._providers: dict[str, BaseIntegrationProvider] = {
            "tavily": TavilyProvider(),
            "exa": ExaProvider(),
            "firecrawl": FirecrawlProvider(),
            "openalex": OpenAlexProvider(),
            "usajobs": USAJobsProvider(),
            "resend": ResendProvider(),
            "brevo": BrevoProvider(),
            "posthog": PostHogProvider(),
        }

    def register(self, provider: BaseIntegrationProvider) -> None:
        """Register custom or mock provider instance."""
        self._providers[provider.provider_name.lower()] = provider
        logger.info(f"Registered external integration provider '{provider.provider_name}'")

    def get(self, name: str) -> BaseIntegrationProvider | None:
        """Retrieve provider by name."""
        return self._providers.get(name.lower())

    def get_typed(self, name: str, expected_type: type[T]) -> T:
        """Retrieve provider with type assertion."""
        prov = self.get(name)
        if not prov:
            raise ValueError(f"Integration provider '{name}' is not registered.")
        if not isinstance(prov, expected_type):
            raise TypeError(f"Provider '{name}' is not of expected type {expected_type.__name__}")
        return prov

    def list_all(self) -> list[BaseIntegrationProvider]:
        """List all registered providers."""
        return list(self._providers.values())

    def list_by_category(self, category: ServiceCategory) -> list[BaseIntegrationProvider]:
        """Filter registered providers by service category."""
        return [p for p in self._providers.values() if p.category == category]

    def list_all_status(self) -> list[ProviderStatusInfo]:
        """Produce safe status snapshots for all registered providers."""
        return [p.get_status_info() for p in self._providers.values()]


# Global singleton registry
integration_registry = IntegrationRegistry()
