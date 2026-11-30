"""
TAYO System Health & Diagnostics Endpoint v1

These routes are public on purpose: container health checks and uptime
monitors call them without a session. They therefore report states only.
They never return database error text, spend figures or anything about a user.
"""

import logging
import time
from datetime import UTC, datetime

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from ..ai.cost_tracker import cost_tracker
from ..ai.routing import router as ai_router
from ..database import get_db
from ..schemas import HealthCheckResponse

logger = logging.getLogger("tayo.routers.health")

router = APIRouter(
    prefix="/api/v1/health",
    tags=["Health & System Diagnostics"]
)

# The AI provider is asked at most once per interval, however often this public
# route is called, so anonymous traffic cannot be turned into provider calls.
AI_HEALTH_TTL_SECONDS = 30.0
_ai_health_cache: dict[str, object] = {"provider": None, "healthy": False, "checked_at": 0.0}


async def _ai_provider_healthy(provider) -> bool:
    now = time.monotonic()
    fresh = (now - float(_ai_health_cache["checked_at"])) < AI_HEALTH_TTL_SECONDS  # type: ignore[arg-type]
    if fresh and _ai_health_cache["provider"] == provider.provider_name:
        return bool(_ai_health_cache["healthy"])
    try:
        healthy = bool(await provider.check_health())
    except Exception:
        healthy = False
    _ai_health_cache.update({"provider": provider.provider_name, "healthy": healthy, "checked_at": now})
    return healthy


@router.get("", response_model=HealthCheckResponse)
async def get_system_health(db: Session = Depends(get_db)):
    """Comprehensive health check probing API, Database, and AI provider readiness."""
    db_alive = False
    try:
        db.execute(text("SELECT 1"))
        db_alive = True
    except Exception as e:
        logger.error(f"Health check: database unavailable ({type(e).__name__}): {e}")

    ai_provider = ai_router.get_provider()
    ai_healthy = await _ai_provider_healthy(ai_provider)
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
            },
            "ai_gateway": {
                "active_provider": ai_provider.provider_name,
                "status": "healthy" if ai_healthy else "unavailable",
                "kill_switch_active": ai_status.get("kill_switch_active", False),
                "is_throttled": ai_status.get("is_throttled", False),
            },
            # Spend figures are not public: an operator reads them at /api/v1/usage/status.
            "cost_controls": {
                "status": "throttled" if ai_status.get("is_throttled", False) else "within_budget",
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
        logger.error(f"Readiness probe: database unavailable ({type(e).__name__}): {e}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Service not ready: Database unavailable.",
        ) from e

