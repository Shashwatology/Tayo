"""
TAYO External Integrations API Router
Master Engineering Directive V13.0
Exposes status, health, capabilities, and telemetry for all external intelligence services.
SECURITY MANDATE: NEVER returns API keys, tokens, or credentials.

Every route needs a valid session token.

A health probe of the search and scraping providers is a real, billed request
(a Tavily search, an Exa search, a Firecrawl scrape). So reading the status
never starts a probe: it reports the last known state. Only an operator account
can start a probe, and each probe counts against the discovery limits. Usage
telemetry is for operator accounts as well.
"""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..integrations.base import ProviderStatusInfo
from ..integrations.health import integration_health_service
from ..integrations.registry import integration_registry
from ..integrations.telemetry import telemetry_tracker
from ..models import User
from ..rate_limit import DISCOVERY, paid_call_limiter
from .v1_auth import get_current_user, require_admin

router = APIRouter(
    prefix="/api/v1/integrations",
    tags=["External Integrations"],
    dependencies=[Depends(get_current_user)],
)


def _authorize_live_probe(db: Session, user: User, operation: str) -> None:
    """A live probe spends provider credits: operator accounts only, and it is counted."""
    require_admin(user)
    paid_call_limiter.enforce(db, user, DISCOVERY, operation)


@router.get(
    "",
    summary="Get Overview of External Integrations",
    description="Returns high-level system readiness and summary count of configured external services.",
)
async def get_integrations_overview(
    current_user: Annotated[User, Depends(get_current_user)],
    refresh: bool = Query(default=False, description="Run a live probe across all providers (operator accounts only)"),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Retrieve full integration readiness and status summary."""
    if refresh:
        _authorize_live_probe(db, current_user, "integrations_overview_refresh")
    return await integration_health_service.get_system_status(force=refresh, probe=refresh)


@router.get(
    "/health",
    summary="Get Integration Health Map",
    description="Returns provider readiness statuses without exposing secret credentials.",
)
async def get_integrations_health(
    current_user: Annotated[User, Depends(get_current_user)],
    force: bool = Query(default=False, description="Run a live probe across providers (operator accounts only)"),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Retrieve the last known provider health map, or probe it (operator accounts only)."""
    if force:
        _authorize_live_probe(db, current_user, "integrations_health_force")
        return await integration_health_service.check_all(force=True)
    return integration_health_service.snapshot()


@router.get(
    "/providers",
    response_model=list[ProviderStatusInfo],
    summary="List All External Service Providers",
    description="Returns public status, cost modes, privacy modes, and capability flags for all services.",
)
async def list_integration_providers() -> list[ProviderStatusInfo]:
    """Retrieve list of all registered external providers."""
    return integration_registry.list_all_status()


@router.get(
    "/usage",
    summary="Get Integration Usage Telemetry",
    description="Returns request counts, average latency, and estimated cost aggregates per provider. Operator accounts only.",
)
async def get_integration_usage(
    _operator: Annotated[User, Depends(require_admin)],
) -> dict[str, Any]:
    """Retrieve usage and telemetry metrics for the whole service."""
    return {
        "summary": telemetry_tracker.get_summary(),
        "recent_events": [r.model_dump() for r in telemetry_tracker.get_recent_records(limit=25)],
    }


@router.post(
    "/health/probe",
    summary="Trigger Health Probe",
    description="Forces a fresh health verification pass across all configured external integrations. Operator accounts only.",
)
async def trigger_integrations_probe(
    operator: Annotated[User, Depends(require_admin)],
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Force probe of all external providers. Each probe is a billed request, so it is counted."""
    paid_call_limiter.enforce(db, operator, DISCOVERY, "integrations_health_probe")
    return await integration_health_service.check_all(force=True)
