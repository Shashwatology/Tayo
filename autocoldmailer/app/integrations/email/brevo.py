"""
TAYO Brevo (Sendinblue) Secondary Transactional Email Adapter
Master Engineering Directive V13.0
Interfaces with official Brevo v3 SMTP REST API.
Acts as SECONDARY / FAILOVER delivery channel if Resend is unavailable or rate-limited.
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

logger = logging.getLogger("tayo.integrations.brevo")

BREVO_API_URL = "https://api.brevo.com/v3/smtp/email"


class BrevoProvider(BaseEmailProvider):
    """Production-grade Brevo Secondary Transactional Email Provider."""

    def __init__(self, api_key: str | None = None, from_email: str | None = None):
        super().__init__(
            provider_name="brevo",
            cost_mode=CostMode.FREE_TIER,
            privacy_mode=PrivacyMode.PUBLIC_CLOUD,
        )
        self._api_key = api_key
        self._from_email = from_email
        self.timeout_seconds = 15.0
        self.max_retries = 2

    @property
    def api_key(self) -> str | None:
        return self._api_key or os.getenv("BREVO_API_KEY")

    @property
    def default_from_email(self) -> str:
        return (
            self._from_email
            or os.getenv("BREVO_FROM_EMAIL")
            or "alerts@tayo.internal"
        )

    @property
    def is_configured(self) -> bool:
        k = self.api_key
        return bool(k and k.strip())

    @property
    def capabilities(self) -> list[str]:
        return ["transactional_email", "html_templates", "secondary_failover"]

    def _get_api_key_or_raise(self) -> str:
        k = self.api_key
        if not k or not k.strip():
            raise IntegrationConfigError(
                "Brevo is NOT CONFIGURED: BREVO_API_KEY missing in environment.",
                provider=self.provider_name,
            )
        return k.strip()

    async def send_email(self, message: EmailMessage) -> EmailDeliveryResult:
        """Dispatch transactional email through Brevo API."""
        api_key = self._get_api_key_or_raise()
        execution_id = message.idempotency_key or str(uuid.uuid4())
        start_time = time.time()

        headers = {
            "api-key": api_key,
            "Content-Type": "application/json",
            "User-Agent": "TAYO-Opportunity-Intelligence/1.0",
        }

        from_addr = message.from_email or self.default_from_email
        sender_name = "TAYO Intelligence"
        if "<" in from_addr and ">" in from_addr:
            sender_name = from_addr.split("<")[0].strip()
            from_addr = from_addr.split("<")[1].split(">")[0].strip()

        payload: dict[str, Any] = {
            "sender": {"email": from_addr, "name": sender_name},
            "to": [{"email": message.to_email}],
            "subject": message.subject,
            "htmlContent": message.html_content,
        }
        if message.text_content:
            payload["textContent"] = message.text_content
        if message.reply_to:
            payload["replyTo"] = {"email": message.reply_to}

        last_err: Exception | None = None
        for attempt in range(self.max_retries + 1):
            try:
                async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                    resp = await client.post(BREVO_API_URL, headers=headers, json=payload)

                latency_ms = int((time.time() - start_time) * 1000)

                if resp.status_code in [200, 201]:
                    data = resp.json()
                    msg_id = data.get("messageId")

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
                    err_msg = f"Brevo AUTH FAILED ({resp.status_code}): Invalid api-key."
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.AUTH_FAILED)
                    raise IntegrationAuthError(err_msg, provider=self.provider_name)

                elif resp.status_code == 429:
                    err_msg = "Brevo RATE LIMITED (429): Quota exceeded."
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.RATE_LIMITED)
                    raise IntegrationRateLimitError(err_msg, provider=self.provider_name)

                elif resp.status_code >= 500:
                    if attempt < self.max_retries:
                        await asyncio.sleep(1.0 * (attempt + 1))
                        continue
                    err_msg = f"Brevo SERVER ERROR ({resp.status_code}): {resp.text[:200]}"
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
                    raise IntegrationUnavailableError(err_msg, provider=self.provider_name)

                else:
                    err_msg = f"Brevo API error ({resp.status_code}): {resp.text[:200]}"
                    self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
                    raise IntegrationUnavailableError(err_msg, provider=self.provider_name)

            except (httpx.TimeoutException, httpx.NetworkError) as net_err:
                last_err = net_err
                if attempt < self.max_retries:
                    await asyncio.sleep(1.0 * (attempt + 1))
                    continue

        latency_ms = int((time.time() - start_time) * 1000)
        err_msg = f"Brevo delivery failed after retries: {last_err}"
        self.record_failure(err_msg, latency_ms, IntegrationHealthStatus.UNHEALTHY)
        raise IntegrationUnavailableError(err_msg, provider=self.provider_name) from last_err

    async def check_health(self) -> IntegrationHealthStatus:
        """Probe Brevo account readiness using /account endpoint."""
        if not self.is_configured:
            self._last_health = IntegrationHealthStatus.NOT_CONFIGURED
            return IntegrationHealthStatus.NOT_CONFIGURED

        api_key = self.api_key
        headers = {"api-key": api_key}
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get("https://api.brevo.com/v3/account", headers=headers)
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
