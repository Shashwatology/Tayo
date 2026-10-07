"""
TAYO Cost & Usage Telemetry Endpoint v1
"""

from fastapi import APIRouter

from ..ai.cost_tracker import cost_tracker
from ..schemas import UsageStatusResponse

router = APIRouter(
    prefix="/api/v1/usage",
    tags=["Cost & Resource Telemetry"]
)


@router.get("/status", response_model=UsageStatusResponse)
def get_usage_status():
    """Returns real-time inference expenditure, token counts, budget limits, and kill switch state."""
    return cost_tracker.get_status()
