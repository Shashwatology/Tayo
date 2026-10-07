"""
Test Cost Control, Budget Enforcement, and AI Kill Switch Circuit Breaker
"""

import pytest

from app.ai.cost_tracker import CostTracker
from app.ai.exceptions import BudgetExceededError, KillSwitchActiveError


def test_cost_calculation():
    tracker = CostTracker()
    # Bedrock Sonnet: input $0.003/1k, output $0.015/1k
    # 1,000 input tokens = $0.003
    # 500 output tokens = $0.0075
    # Total = $0.0105
    cost = tracker.calculate_cost(
        model_id="eu.anthropic.claude-3-5-sonnet-20240620-v1:0",
        tokens_in=1000,
        tokens_out=500,
    )
    assert abs(cost - 0.0105) < 1e-5


def test_kill_switch_activation(monkeypatch):
    tracker = CostTracker()
    monkeypatch.setenv("AI_KILL_SWITCH", "true")
    assert tracker.is_kill_switch_active is True

    with pytest.raises(KillSwitchActiveError) as exc_info:
        tracker.pre_execution_check(predicted_tokens=1000)
    assert "AI_KILL_SWITCH is enabled" in str(exc_info.value)


def test_request_cost_limit_enforcement():
    tracker = CostTracker()
    tracker.max_request_cost = 0.001  # Set tight threshold

    # An expensive call with 50,000 predicted tokens will exceed $0.001
    with pytest.raises(BudgetExceededError) as exc_info:
        tracker.pre_execution_check(
            predicted_tokens=50000,
            model_id="eu.anthropic.claude-3-5-sonnet-20240620-v1:0",
        )
    assert "exceeds MAX_REQUEST_COST" in str(exc_info.value)


def test_daily_spend_accumulation():
    tracker = CostTracker()
    initial_daily = tracker.get_status()["daily_spend_usd"]

    usage = tracker.record_usage(
        request_id="req-123",
        model_id="eu.anthropic.claude-3-5-sonnet-20240620-v1:0",
        provider="bedrock",
        tokens_in=1000,
        tokens_out=1000,
        latency_ms=250,
    )
    assert usage.estimated_cost_usd > 0
    status = tracker.get_status()
    assert status["daily_spend_usd"] > initial_daily
    assert status["total_inference_requests_today"] >= 1
