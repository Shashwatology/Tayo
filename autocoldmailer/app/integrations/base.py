"""
TAYO External Integrations Base Contract & Schemas
Master Engineering Directive V13.0
Defines foundational abstractions, health contracts, and telemetry structures
for all external intelligence and product services.
"""

from abc import ABC, abstractmethod
from datetime import UTC, datetime
from enum import StrEnum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class ServiceCategory(StrEnum):
    SEARCH = "SEARCH"
    SCRAPING = "SCRAPING"
    ACADEMIC = "ACADEMIC"
    JOBS = "JOBS"
    EMAIL = "EMAIL"
    ANALYTICS = "ANALYTICS"


class IntegrationHealthStatus(StrEnum):
    HEALTHY = "HEALTHY"
    DEGRADED = "DEGRADED"
    UNHEALTHY = "UNHEALTHY"
    RATE_LIMITED = "RATE_LIMITED"
    AUTH_FAILED = "AUTH_FAILED"
    NOT_CONFIGURED = "NOT_CONFIGURED"
    BLOCKED = "BLOCKED"
    IDLE = "IDLE"


class CostMode(StrEnum):
    FREE_TIER = "FREE_TIER"
    LOCAL_ZERO_COST = "LOCAL_ZERO_COST"
    PAID = "PAID"
    UNKNOWN = "UNKNOWN"


class PrivacyMode(StrEnum):
    LOCAL_ONLY = "LOCAL_ONLY"
    ZERO_RETENTION = "ZERO_RETENTION"
    PUBLIC_CLOUD = "PUBLIC_CLOUD"


class ProviderStatusInfo(BaseModel):
    """Safe, non-secret public descriptor of an external integration service."""
    model_config = ConfigDict(from_attributes=True)

    provider: str
    category: ServiceCategory
    configured: bool
    enabled: bool
    health: IntegrationHealthStatus
    latency_ms: int = 0
    last_check: datetime | None = None
    cost_mode: CostMode = CostMode.FREE_TIER
    privacy_mode: PrivacyMode = PrivacyMode.PUBLIC_CLOUD
    rate_limit_state: dict[str, Any] = Field(default_factory=dict)
    capabilities: list[str] = Field(default_factory=list)
    error: str | None = None


class BaseIntegrationProvider(ABC):
    """
    Abstract contract for all external integration providers.
    Enforces secret masking, health verification, latency recording, and lifecycle control.
    """

    def __init__(
        self,
        provider_name: str,
        category: ServiceCategory,
        cost_mode: CostMode = CostMode.FREE_TIER,
        privacy_mode: PrivacyMode = PrivacyMode.PUBLIC_CLOUD,
    ):
        self.provider_name = provider_name
        self.category = category
        self.cost_mode = cost_mode
        self.privacy_mode = privacy_mode
        self._last_health: IntegrationHealthStatus = IntegrationHealthStatus.IDLE
        self._last_check_at: datetime | None = None
        self._last_latency_ms: int = 0
        self._last_error: str | None = None

    @property
    @abstractmethod
    def is_configured(self) -> bool:
        """Returns True if all required credentials and configurations exist."""
        pass

    @property
    def is_enabled(self) -> bool:
        """Returns True if the provider is active and not administratively disabled."""
        return True

    @property
    def capabilities(self) -> list[str]:
        """List of functional capabilities supported by this provider."""
        return []

    @abstractmethod
    async def check_health(self) -> IntegrationHealthStatus:
        """
        Executes a safe, non-destructive health probe against the external provider.
        Updates internal health state and telemetry.
        """
        pass

    def get_status_info(self) -> ProviderStatusInfo:
        """Returns a sanitized public status snapshot."""
        return ProviderStatusInfo(
            provider=self.provider_name,
            category=self.category,
            configured=self.is_configured,
            enabled=self.is_enabled,
            health=self._last_health if self.is_configured else IntegrationHealthStatus.NOT_CONFIGURED,
            latency_ms=self._last_latency_ms,
            last_check=self._last_check_at,
            cost_mode=self.cost_mode,
            privacy_mode=self.privacy_mode,
            capabilities=self.capabilities,
            error=self._last_error,
        )

    def record_success(self, latency_ms: int) -> None:
        """Record successful execution telemetry."""
        self._last_health = IntegrationHealthStatus.HEALTHY
        self._last_check_at = datetime.now(UTC)
        self._last_latency_ms = latency_ms
        self._last_error = None

    def record_failure(self, error: str, latency_ms: int, status: IntegrationHealthStatus = IntegrationHealthStatus.UNHEALTHY) -> None:
        """Record failure telemetry."""
        self._last_health = status
        self._last_check_at = datetime.now(UTC)
        self._last_latency_ms = latency_ms
        self._last_error = error
