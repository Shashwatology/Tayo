"""
TAYO External Integrations API Router
Master Engineering Directive V13.0
Exposes status, health, capabilities, and telemetry for all external intelligence services.
SECURITY MANDATE: NEVER returns API keys, tokens, or credentials.
"""

from typing import Any

from fastapi import APIRouter, Query

from ..integrations.base import ProviderStatusInfo
from ..integrations.health import integration_health_service
from ..integrations.registry import integration_registry
from ..integrations.telemetry import telemetry_tracker

router = APIRouter(prefix="/api/v1/integrations", tags=["External Integrations"])


@router.get(
    "",
    summary="Get Overview of External Integrations",
    description="Returns high-level system readiness and summary count of configured external services.",
)
async def get_integrations_overview(
    refresh: bool = Query(default=False, description="Force fresh health check probe across all providers")
) -> dict[str, Any]:
    """Retrieve full integration readiness and status summary."""
    return await integration_health_service.get_system_status(force=refresh)


@router.get(
    "/health",
    summary="Get Integration Health Map",
    description="Returns provider readiness statuses without exposing secret credentials.",
)
async def get_integrations_health(
    force: bool = Query(default=False, description="Execute live probe across providers")
) -> dict[str, str]:
    """Retrieve or probe provider health map."""
    return await integration_health_service.check_all(force=force)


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
    description="Returns request counts, average latency, and estimated cost aggregates per provider.",
)
async def get_integration_usage() -> dict[str, Any]:
    """Retrieve usage and telemetry metrics."""
    return {
        "summary": telemetry_tracker.get_summary(),
        "recent_events": [r.model_dump() for r in telemetry_tracker.get_recent_records(limit=25)],
    }


@router.post(
    "/health/probe",
    summary="Trigger Health Probe",
    description="Forces a fresh health verification pass across all configured external integrations.",
)
async def trigger_integrations_probe() -> dict[str, str]:
    """Force probe of all external providers."""
    return await integration_health_service.check_all(force=True)
