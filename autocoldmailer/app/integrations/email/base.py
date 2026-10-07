"""
TAYO Transactional Email Base Contract & Schemas
Master Engineering Directive V13.0
Defines foundational abstractions for reliable transactional messaging with failover routing.
"""

from abc import abstractmethod
from datetime import UTC, datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from ..base import BaseIntegrationProvider, ServiceCategory


class EmailMessage(BaseModel):
    """Payload representing a single transactional email message."""
    model_config = ConfigDict(from_attributes=True)

    to_email: str
    subject: str
    html_content: str
    text_content: str | None = None
    from_email: str | None = None
    reply_to: str | None = None
    idempotency_key: str | None = None
    message_type: str = "TRANSACTIONAL"  # TRANSACTIONAL, ALERT, SYSTEM_VERIFICATION
    metadata: dict[str, Any] = Field(default_factory=dict)


class EmailDeliveryResult(BaseModel):
    """Outcome descriptor of an email dispatch operation."""
    model_config = ConfigDict(from_attributes=True)

    execution_id: str
    provider: str
    message_id: str | None = None
    status: str = "SENT"  # SENT, QUEUED, FAILED, BLOCKED_SAFETY_GATE
    recipient: str
    latency_ms: int = 0
    error: str | None = None
    attempted_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class BaseEmailProvider(BaseIntegrationProvider):
    """Abstract contract for transactional email dispatch services."""

    def __init__(self, provider_name: str, **kwargs):
        super().__init__(
            provider_name=provider_name,
            category=ServiceCategory.EMAIL,
            **kwargs,
        )

    @abstractmethod
    async def send_email(self, message: EmailMessage) -> EmailDeliveryResult:
        """Dispatch a single transactional email."""
        pass
