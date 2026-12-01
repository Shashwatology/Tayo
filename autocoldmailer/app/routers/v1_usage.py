"""
TAYO Cost & Usage Telemetry Endpoint v1
Operator accounts only: the figures are the spend of the whole service.
"""

from fastapi import APIRouter, Depends

from ..ai.cost_tracker import cost_tracker
from ..schemas import UsageStatusResponse
from .v1_auth import require_admin

router = APIRouter(
    prefix="/api/v1/usage",
    tags=["Cost & Resource Telemetry"],
    dependencies=[Depends(require_admin)],
)


@router.get("/status", response_model=UsageStatusResponse)
def get_usage_status():
    """Returns real-time inference expenditure, token counts, budget limits, and kill switch state."""
    return cost_tracker.get_status()
