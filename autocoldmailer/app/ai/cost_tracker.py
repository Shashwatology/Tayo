"""
TAYO AI Cost Tracker & Budget Guardrails
Guarantees promotional Bedrock credits are treated as limited capital.
"""

import os
from datetime import UTC, date, datetime

from sqlalchemy.orm import Session

from ..models import AIUsage
from .exceptions import BudgetExceededError, KillSwitchActiveError
from .model_registry import registry
from .schemas import TokenUsage


class CostTracker:
    """Monitors token usage, computes costs, and enforces budget thresholds."""

    def __init__(self):
        self.max_daily_cost = float(os.getenv("MAX_DAILY_AI_COST", "10.0"))
        self.max_monthly_cost = float(os.getenv("MAX_MONTHLY_AI_COST", "100.0"))
        self.max_request_cost = float(os.getenv("MAX_REQUEST_COST", "0.50"))
        self.max_daily_requests = int(os.getenv("MAX_USER_DAILY_REQUESTS", "500"))
        self._memory_daily_spend: float = 0.0
        self._memory_monthly_spend: float = 0.0
        self._memory_requests_today: int = 0
        self._memory_tokens_today: int = 0
        self._current_day: date = datetime.now(UTC).date()

    @property
    def is_kill_switch_active(self) -> bool:
        """Global circuit breaker switch to halt inference immediately."""
        val = os.getenv("AI_KILL_SWITCH", "false").lower()
        return val in ["true", "1", "yes"]

    def _check_and_reset_daily(self):
        now = datetime.now(UTC).date()
        if now != self._current_day:
            self._current_day = now
            self._memory_daily_spend = 0.0
            self._memory_requests_today = 0
            self._memory_tokens_today = 0

    def calculate_cost(self, model_id: str, tokens_in: int, tokens_out: int) -> float:
        """Calculate USD cost for a token pair based on registered pricing."""
        try:
            model = registry.get_model(model_id)
            if model.cost_mode in ["FREE", "FREE_TIER", "LOCAL_ZERO_COST"]:
                return 0.0
            input_cost = (tokens_in / 1000.0) * model.input_cost_per_1k_tokens
            output_cost = (tokens_out / 1000.0) * model.output_cost_per_1k_tokens
            return round(input_cost + output_cost, 6)
        except Exception:
            # Fallback estimation for unknown models
            return 0.0

    def pre_execution_check(
        self,
        predicted_tokens: int = 2000,
        model_id: str = "gemini-2.0-flash",
        db: Session | None = None,
    ):
        """Enforces guardrails BEFORE sending inference requests to AI providers."""
        self._check_and_reset_daily()

        if self.is_kill_switch_active:
            raise KillSwitchActiveError(
                "AI_KILL_SWITCH is enabled. All inference operations are blocked to prevent credit consumption."
            )

        predicted_cost = self.calculate_cost(model_id, int(predicted_tokens * 0.7), int(predicted_tokens * 0.3))

        if predicted_cost > self.max_request_cost:
            raise BudgetExceededError(
                f"Estimated request cost (${predicted_cost:.4f}) exceeds MAX_REQUEST_COST (${self.max_request_cost:.2f})."
            )

        if (self._memory_daily_spend + predicted_cost) > self.max_daily_cost:
            raise BudgetExceededError(
                f"Daily AI budget exceeded. Spend (${self._memory_daily_spend:.2f}) + request (${predicted_cost:.4f}) > "
                f"MAX_DAILY_AI_COST (${self.max_daily_cost:.2f})."
            )

        if (self._memory_monthly_spend + predicted_cost) > self.max_monthly_cost:
            raise BudgetExceededError(
                f"Monthly AI budget exceeded (${self._memory_monthly_spend:.2f} >= ${self.max_monthly_cost:.2f})."
            )

    def record_usage(
        self,
        request_id: str,
        model_id: str,
        provider: str,
        tokens_in: int,
        tokens_out: int,
        latency_ms: int,
        user_id: str | None = None,
        organization_id: str | None = None,
        agent_run_id: str | None = None,
        db: Session | None = None,
        task: str | None = None,
        capability: str | None = None,
        cost_mode: str = "FREE_TIER",
        status: str = "SUCCESS",
        fallback_used: bool = False,
        validation_result: str | None = None,
        error_message: str | None = None,
        data_destination: str = "external_cloud",
        data_leaves_machine: bool = True,
    ) -> TokenUsage:
        """Records token metrics and updates budget tracking."""
        self._check_and_reset_daily()
        cost_usd = self.calculate_cost(model_id, tokens_in, tokens_out)

        self._memory_daily_spend += cost_usd
        self._memory_monthly_spend += cost_usd
        self._memory_requests_today += 1
        self._memory_tokens_today += (tokens_in + tokens_out)

        # Persist to database if session provided
        if db is not None:
            try:
                usage_entry = AIUsage(
                    organization_id=organization_id,
                    user_id=user_id,
                    agent_run_id=agent_run_id,
                    request_id=request_id,
                    model_id=model_id,
                    provider=provider,
                    tokens_in=tokens_in,
                    tokens_out=tokens_out,
                    estimated_cost_usd=cost_usd,
                    execution_latency_ms=latency_ms,
                    cost_mode=cost_mode,
                    task=task,
                    capability=capability,
                    status=status,
                    fallback_used=fallback_used,
                    validation_result=validation_result,
                    error_message=error_message,
                    data_destination=data_destination,
                    data_leaves_machine=data_leaves_machine,
                )
                db.add(usage_entry)
                db.commit()
            except Exception:
                db.rollback()
                # Log but do not fail inference return

        return TokenUsage(
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            total_tokens=tokens_in + tokens_out,
            estimated_cost_usd=cost_usd,
            cost_mode=cost_mode,
        )

    def get_status(self) -> dict:
        """Returns current spending telemetry and budget statuses."""
        self._check_and_reset_daily()
        active = os.getenv("AI_PROVIDER", "gemini" if os.getenv("USE_MOCK_AI", "false").lower() != "true" else "mock")
        return {
            "daily_spend_usd": round(self._memory_daily_spend, 4),
            "monthly_spend_usd": round(self._memory_monthly_spend, 4),
            "max_daily_cost_usd": self.max_daily_cost,
            "max_monthly_cost_usd": self.max_monthly_cost,
            "is_throttled": self._memory_daily_spend >= self.max_daily_cost,
            "kill_switch_active": self.is_kill_switch_active,
            "total_tokens_consumed_today": self._memory_tokens_today,
            "total_inference_requests_today": self._memory_requests_today,
            "active_provider": active,
        }


# Global singleton instance
cost_tracker = CostTracker()
