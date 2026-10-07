"""
TAYO Resend Transactional Email Adapter
Master Engineering Directive V13.0
Interfaces with official Resend REST API (https://resend.com).
Acts as PRIMARY transactional delivery channel for password resets, alerts, and system notices.
"""

import asyncio
import logging
import os
import time
import uuid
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
from .base import BaseEmailProvider, EmailDeliveryResult, EmailMessage

logger = logging.getLogger("tayo.integrations.resend")

RESEND_API_URL = "https://api.resend.com/emails"


class ResendProvider(BaseEmailProvider):
    """Production-grade Resend Transactional Email Provider."""

    def __init__(self, api_key: str | None = None, from_email: str | None = None):
        super().__init__(
            provider_name="resend",
            cost_mode=CostMode.FREE_TIER,
            privacy_mode=PrivacyMode.PUBLIC_CLOUD,
        )
        self._api_key = api_key
        self._from_email = from_email
        self.timeout_seconds = 15.0
        self.max_retries = 2

    @property
    def api_key(self) -> str | None:
        return self._api_key or os.getenv("RESEND_API_KEY")

    @property
    def default_from_email(self) -> str:
        return (
            self._from_email
            or os.getenv("RESEND_FROM_EMAIL")
            or "TAYO Intelligence <onboarding@resend.dev>"
        )

    @property
    def is_configured(self) -> bool:
        k = self.api_key
        return bool(k and k.strip())

    @property
    def capabilities(self) -> list[str]:
        return ["transactional_email", "html_templates", "delivery_receipts", "idempotency"]

    def _get_api_key_or_raise(self) -> str:
        k = self.api_key
        if not k or not k.strip():
            raise IntegrationConfigError(
                "Resend is NOT CONFIGURED: RESEND_API_KEY missing in environment.",
                provider=self.provider_name,
            )
        return k.strip()

    async def send_email(self, message: EmailMessage) -> EmailDeliveryResult:
        """Dispatch transactional email through Resend API."""
        api_key = self._get_api_key_or_raise()
        execution_id = message.idempotency_key or str(uuid.uuid4())
        start_time = time.time()

        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "TAYO-Opportunity-Intelligence/1.0",
        }

        from_addr = message.from_email or self.default_from_email
        if "<" not in from_addr and "@" in from_addr:
            from_addr = f"TAYO <{from_addr}>"

        payload: dict[str, Any] = {
            "from": from_addr,
            "to": [message.to_email],
            "subject": message.subject,
            "html": message.html_content,
        }
        if message.text_content:
            payload["text"] = message.text_content
        if message.reply_to:
            payload["reply_to"] = message.reply_to

        last_err: Exception | None = None
        for attempt in range(self.max_retries + 1):
            try:
                async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                    resp = await client.post(RESEND_API_URL, headers=headers, json=payload)

                latency_ms = int((time.time() - start_time) * 1000)

                if resp.status_code in [200, 201]:
                    data = resp.json()
                    msg_id = data.get("id")

                    self.record_success(latency_ms)
                    telemetry_tracker.record(
                        provider=self.provider_name,
                        category=self.category.value,
                        operation="send_email",
                        status_code=resp.status_code,
                        latency_ms=latency_ms,
                        units=1,
                    )
                    return EmailDeliveryResult(
                        execution_id=execution_id,
                        provider=self.provider_name,
                        message_id=msg_id,
                        status="SENT",
                        recipient=message.to_email,
                        latency_ms=latency_ms,
                    )

                elif resp.status_code in [401, 403]:
                    err_msg = f"Resend AUTH FAILED ({resp.status_code}): Invalid API key."
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.AUTH_FAILED)
                    raise IntegrationAuthError(err_msg, provider=self.provider_name)

                elif resp.status_code == 429:
                    err_msg = "Resend RATE LIMITED (429): Quota exceeded."
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.RATE_LIMITED)
                    raise IntegrationRateLimitError(err_msg, provider=self.provider_name)

                elif resp.status_code >= 500:
                    if attempt < self.max_retries:
                        await asyncio.sleep(1.0 * (attempt + 1))
                        continue
                    err_msg = f"Resend SERVER ERROR ({resp.status_code}): {resp.text[:200]}"
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
                    raise IntegrationUnavailableError(err_msg, provider=self.provider_name)

                else:
                    err_msg = f"Resend API error ({resp.status_code}): {resp.text[:200]}"
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
                    raise IntegrationUnavailableError(err_msg, provider=self.provider_name)

            except (httpx.TimeoutException, httpx.NetworkError) as net_err:
                last_err = net_err
                if attempt < self.max_retries:
                    await asyncio.sleep(1.0 * (attempt + 1))
                    continue

        latency_ms = int((time.time() - start_time) * 1000)
        err_msg = f"Resend delivery failed after retries: {last_err}"
        self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
        raise IntegrationUnavailableError(err_msg, provider=self.provider_name) from last_err

    async def check_health(self) -> IntegrationHealthStatus:
        """Probe Resend API key readiness using /api-keys endpoint."""
        if not self.is_configured:
            self._last_health = IntegrationHealthStatus.NOT_CONFIGURED
            return IntegrationHealthStatus.NOT_CONFIGURED

        api_key = self.api_key
        headers = {"Authorization": f"Bearer {api_key}"}
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get("https://api.resend.com/api-keys", headers=headers)
            if resp.status_code == 200:
                return IntegrationHealthStatus.HEALTHY
            elif resp.status_code in [401, 403]:
                return IntegrationHealthStatus.AUTH_FAILED
            elif resp.status_code == 429:
                return IntegrationHealthStatus.RATE_LIMITED
            return IntegrationHealthStatus.DEGRADED
        except Exception as e:
            self.record_failure(str(e), 0, IntegrationHealthStatus.UNHEALTHY)
            return IntegrationHealthStatus.UNHEALTHY
