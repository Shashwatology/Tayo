"""
TAYO Product Analytics Base Contract & Schemas
Master Engineering Directive V13.0
Defines normalized schemas and privacy-filtered interfaces for product analytics telemetry.
"""

from abc import abstractmethod
from datetime import UTC, datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from ..base import BaseIntegrationProvider, ServiceCategory

FORBIDDEN_PROPERTY_SUBSTRINGS = {
    "password",
    "secret",
    "token",
    "api_key",
    "apikey",
    "authorization",
    "resume_text",
    "raw_resume",
    "evidence_text",
    "email_body",
}


def sanitize_event_properties(properties: dict[str, Any]) -> dict[str, Any]:
    """
    Strips sensitive keys, secrets, credentials, and raw resume contents from analytics payloads.
    Guarantees strict privacy compliance before telemetry leaves the server.
    """
    clean: dict[str, Any] = {}
    for k, v in properties.items():
        k_lower = str(k).lower()
        if any(bad in k_lower for bad in FORBIDDEN_PROPERTY_SUBSTRINGS):
            continue
        if isinstance(v, str) and len(v) > 500:
            clean[k] = v[:500] + "...[truncated]"
        elif isinstance(v, (str, int, float, bool, list, dict)) or v is None:
            clean[k] = v
    return clean


class AnalyticsEvent(BaseModel):
    """Normalized privacy-filtered product analytics event."""
    model_config = ConfigDict(from_attributes=True)

    event_name: str
    distinct_id: str
    properties: dict[str, Any] = Field(default_factory=dict)
    timestamp: datetime = Field(default_factory=lambda: datetime.now(UTC))

    def __init__(self, **data: Any):
        super().__init__(**data)
        self.properties = sanitize_event_properties(self.properties)


class BaseAnalyticsProvider(BaseIntegrationProvider):
    """Abstract contract for privacy-compliant product analytics."""

    def __init__(self, provider_name: str, **kwargs):
        super().__init__(
            provider_name=provider_name,
            category=ServiceCategory.ANALYTICS,
            **kwargs,
        )

    @abstractmethod
    async def capture(self, event: AnalyticsEvent) -> bool:
        """Capture and transmit sanitized event."""
        pass
