"""
TAYO Integration Usage & Telemetry Manager
Master Engineering Directive V13.0
Records non-sensitive request counts, latency, status codes, credits, and estimated costs.
"""

import logging
from collections import defaultdict
from datetime import UTC, datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

logger = logging.getLogger("tayo.integrations.telemetry")


class UsageRecord(BaseModel):
    """Normalized usage telemetry data point."""
    model_config = ConfigDict(from_attributes=True)

    provider: str
    category: str
    operation: str
    status_code: int = 200
    latency_ms: int = 0
    units: int = 1  # requests, credits, or items
    cost_estimate_usd: float = 0.0
    error: str | None = None
    timestamp: datetime = Field(default_factory=lambda: datetime.now(UTC))


class IntegrationTelemetry:
    """In-memory telemetry accumulator with structured audit logging."""

    def __init__(self):
        self._records: list[UsageRecord] = []
        self._provider_counts: dict[str, int] = defaultdict(int)
        self._provider_errors: dict[str, int] = defaultdict(int)
        self._provider_latencies: dict[str, list[int]] = defaultdict(list)
        self._provider_cost_usd: dict[str, float] = defaultdict(float)

    def record(
        self,
        provider: str,
        category: str,
        operation: str,
        status_code: int = 200,
        latency_ms: int = 0,
        units: int = 1,
        cost_estimate_usd: float = 0.0,
        error: str | None = None,
    ) -> UsageRecord:
        """Record an integration execution event."""
        rec = UsageRecord(
            provider=provider,
            category=category,
            operation=operation,
            status_code=status_code,
            latency_ms=latency_ms,
            units=units,
            cost_estimate_usd=cost_estimate_usd,
            error=error,
        )

        self._records.append(rec)
        if len(self._records) > 1000:
            self._records = self._records[-1000:]

        self._provider_counts[provider] += units
        if error:
            self._provider_errors[provider] += 1
        if latency_ms > 0:
            self._provider_latencies[provider].append(latency_ms)
            if len(self._provider_latencies[provider]) > 100:
                self._provider_latencies[provider] = self._provider_latencies[provider][-100:]
        self._provider_cost_usd[provider] += cost_estimate_usd

        logger.info(
            f"[INTEGRATION] provider={provider} op={operation} status={status_code} "
            f"latency={latency_ms}ms units={units} err={bool(error)}"
        )

        # Non-blocking persistent audit logging in database
        try:
            from ..database import SessionLocal
            from ..models import IntegrationUsage
            with SessionLocal() as db_session:
                db_rec = IntegrationUsage(
                    provider=provider,
                    service_category=category,
                    operation=operation,
                    status_code=status_code,
                    latency_ms=latency_ms,
                    units=units,
                    cost_estimate_usd=cost_estimate_usd,
                    error_message=error,
                )
                db_session.add(db_rec)
                db_session.commit()
        except Exception:
            pass

        return rec

    def get_summary(self) -> dict[str, Any]:
        """Returns aggregated telemetry metrics per provider."""
        summary = {}
        for provider, total_requests in self._provider_counts.items():
            lats = self._provider_latencies.get(provider, [])
            avg_lat = int(sum(lats) / len(lats)) if lats else 0
            err_count = self._provider_errors.get(provider, 0)
            summary[provider] = {
                "total_requests": total_requests,
                "error_count": err_count,
                "error_rate": round(err_count / max(total_requests, 1), 4),
                "avg_latency_ms": avg_lat,
                "estimated_cost_usd": round(self._provider_cost_usd.get(provider, 0.0), 4),
            }
        return summary

    def get_recent_records(self, limit: int = 50) -> list[UsageRecord]:
        """Returns the most recent usage records."""
        return self._records[-limit:]


# Global singleton telemetry tracker
telemetry_tracker = IntegrationTelemetry()
