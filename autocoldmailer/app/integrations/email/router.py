"""
TAYO Email Service Router
Master Engineering Directive V13.0
Coordinates primary/fallback dispatch (Resend -> Brevo) with idempotency,
health awareness, audit logging, and strict outreach safety gates.
"""

import logging
import os

from ..exceptions import IntegrationUnavailableError
from .base import BaseEmailProvider, EmailDeliveryResult, EmailMessage
from .brevo import BrevoProvider
from .resend import ResendProvider

logger = logging.getLogger("tayo.integrations.email.router")


class EmailRouter:
    """
    Transactional email routing engine.
    Ensures zero silent failures, automatic secondary failover, and strict outreach governance.
    """

    def __init__(
        self,
        primary_provider: BaseEmailProvider | None = None,
        fallback_provider: BaseEmailProvider | None = None,
    ):
        self.resend = ResendProvider()
        self.brevo = BrevoProvider()
        self._custom_primary = primary_provider
        self._custom_fallback = fallback_provider
        self._sent_idempotency_keys: dict[str, EmailDeliveryResult] = {}

    @property
    def primary_provider_name(self) -> str:
        return os.getenv("EMAIL_PRIMARY_PROVIDER", "resend").lower()

    @property
    def fallback_provider_name(self) -> str:
        return os.getenv("EMAIL_FALLBACK_PROVIDER", "brevo").lower()

    @property
    def auto_send_enabled(self) -> bool:
        return os.getenv("AUTO_SEND", "false").lower() in ["true", "1", "yes"]

    def get_provider(self, name: str) -> BaseEmailProvider | None:
        name = name.lower()
        if name == "resend":
            return self.resend
        elif name == "brevo":
            return self.brevo
        return None

    async def send(self, message: EmailMessage) -> EmailDeliveryResult:
        """
        Main dispatch entrypoint.
        Enforces:
        1. Mandatory HumanApprovalGate on outreach messages (AUTO_SEND=false check).
        2. Idempotency to prevent duplicate transmissions.
        3. Primary provider execution with automatic failover to secondary.
        """
        # Safety gate: Outreach cold mail requires explicit AUTO_SEND permission
        if message.message_type == "OUTREACH" and not self.auto_send_enabled:
            logger.warning(
                f"[SAFETY GATE] Blocked outreach email to {message.to_email}: "
                f"AUTO_SEND is false. Human approval required."
            )
            res = EmailDeliveryResult(
                execution_id=message.idempotency_key or "safety-blocked",
                provider="none",
                status="BLOCKED_SAFETY_GATE",
                recipient=message.to_email,
                error="AUTO_SEND is false: Outreach requires explicit human approval signoff.",
            )
            self._record_event(message, res)
            return res

        # Idempotency deduplication check
        if message.idempotency_key and message.idempotency_key in self._sent_idempotency_keys:
            logger.info(f"Returning cached delivery result for idempotency key '{message.idempotency_key}'")
            return self._sent_idempotency_keys[message.idempotency_key]

        primary = self._custom_primary or self.get_provider(self.primary_provider_name)
        fallback = self._custom_fallback or self.get_provider(self.fallback_provider_name)

        primary_err: str | None = None

        # 1. Attempt Primary Provider
        if primary and primary.is_configured:
            try:
                res = await primary.send_email(message)
                if message.idempotency_key:
                    self._sent_idempotency_keys[message.idempotency_key] = res
                self._record_event(message, res)
                return res
            except Exception as e:
                primary_err = str(e)
                logger.warning(
                    f"Primary email provider '{primary.provider_name}' failed: {e}. "
                    f"Evaluating fallback provider..."
                )
        else:
            primary_name = primary.provider_name if primary else "unknown"
            primary_err = f"Primary provider '{primary_name}' is not configured."
            logger.info(primary_err)

        # 2. Attempt Fallback Provider
        if fallback and fallback.is_configured:
            try:
                logger.info(f"Executing failover dispatch via secondary provider '{fallback.provider_name}'")
                res = await fallback.send_email(message)
                if message.idempotency_key:
                    self._sent_idempotency_keys[message.idempotency_key] = res
                self._record_event(message, res)
                return res
            except Exception as e:
                logger.error(f"Fallback email provider '{fallback.provider_name}' also failed: {e}")
                err_msg = f"All email providers failed. Primary: {primary_err}; Fallback: {e}"
                failed_res = EmailDeliveryResult(
                    execution_id=message.idempotency_key or "failover-failed",
                    provider=fallback.provider_name,
                    status="FAILED",
                    recipient=message.to_email,
                    error=err_msg,
                )
                self._record_event(message, failed_res)
                raise IntegrationUnavailableError(err_msg, provider="email_router") from e

        # 3. Controlled failure if no provider succeeded
        err_msg = f"Email delivery failed. Primary error: {primary_err}. Fallback not configured or failed."
        failed_res = EmailDeliveryResult(
            execution_id=message.idempotency_key or "no-provider",
            provider="none",
            status="FAILED",
            recipient=message.to_email,
            error=err_msg,
        )
        self._record_event(message, failed_res)
        raise IntegrationUnavailableError(err_msg, provider="email_router")

    def _record_event(self, message: EmailMessage, res: EmailDeliveryResult) -> None:
        """Persists email delivery audit entry to database."""
        try:
            from ...database import SessionLocal
            from ...models import EmailDeliveryEvent
            with SessionLocal() as db_session:
                evt = EmailDeliveryEvent(
                    execution_id=res.execution_id,
                    provider=res.provider,
                    message_id=res.message_id,
                    recipient=message.to_email,
                    subject=message.subject,
                    status=res.status,
                    latency_ms=res.latency_ms,
                    error_message=res.error,
                )
                db_session.add(evt)
                db_session.commit()
        except Exception:
            pass


# Global singleton router
email_router = EmailRouter()
