"""
TAYO System Health & Diagnostics Endpoint v1
"""

from datetime import UTC, datetime

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from ..ai.cost_tracker import cost_tracker
from ..ai.routing import router as ai_router
from ..database import get_db
from ..schemas import HealthCheckResponse

router = APIRouter(
    prefix="/api/v1/health",
    tags=["Health & System Diagnostics"]
)


@router.get("", response_model=HealthCheckResponse)
async def get_system_health(db: Session = Depends(get_db)):
    """Comprehensive health check probing API, Database, and AI provider readiness."""
    db_alive = False
    db_error = None
    try:
        db.execute(text("SELECT 1"))
        db_alive = True
    except Exception as e:
        db_error = str(e)

    ai_provider = ai_router.get_provider()
    ai_healthy = await ai_provider.check_health()
    ai_status = cost_tracker.get_status()

    overall_status = "healthy" if (db_alive and not ai_status.get("kill_switch_active")) else "degraded"
    if not db_alive:
        overall_status = "unhealthy"

    return HealthCheckResponse(
        status=overall_status,
        timestamp=datetime.now(UTC),
        version="3.0.0",
        services={
            "api": {"status": "operational"},
            "database": {
                "status": "connected" if db_alive else "disconnected",
                "error": db_error,
            },
            "ai_gateway": {
                "active_provider": ai_provider.provider_name,
                "status": "healthy" if ai_healthy else "unavailable",
                "kill_switch_active": ai_status.get("kill_switch_active", False),
                "is_throttled": ai_status.get("is_throttled", False),
            },
            "cost_controls": {
                "daily_spend_usd": ai_status.get("daily_spend_usd", 0.0),
                "max_daily_cost_usd": ai_status.get("max_daily_cost_usd", 10.0),
            },
        },
    )


@router.get("/liveness")
def get_liveness():
    """Liveness probe: verifies process is alive and responding."""
    return {"status": "alive", "timestamp": datetime.now(UTC).isoformat()}


@router.get("/readiness")
def get_readiness(db: Session = Depends(get_db)):
    """Readiness probe: verifies database connection is operational."""
    try:
        db.execute(text("SELECT 1"))
        return {"status": "ready", "database": "connected", "timestamp": datetime.now(UTC).isoformat()}
    except Exception as e:
        from fastapi import HTTPException, status
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Service not ready: Database unavailable ({str(e)})",
        ) from e

