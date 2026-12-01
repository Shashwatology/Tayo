"""
TAYO AI Subsystem Router
Master Engineering Directive V12.0
Exposes provider health, runtime capability statuses, and model inventory.
SECURITY MANDATE: NEVER returns API keys, tokens, or credentials.

Every route needs a valid session token. A check that is forced to call the
providers again (refresh=true, or the probe route) is for operator accounts only.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.ai.health_service import health_service
from app.ai.model_registry import registry
from app.ai.provider_registry import provider_registry
from app.ai.schemas import AIStatusResponse, ModelCapability, ProviderStatusInfo
from app.models import User
from app.routers.v1_auth import get_current_user, require_admin

router = APIRouter(
    prefix="/api/v1/ai",
    tags=["AI Subsystem"],
    dependencies=[Depends(get_current_user)],
)


@router.get(
    "/providers",
    response_model=list[ProviderStatusInfo],
    summary="List All AI Providers and Health Statuses",
    description="Returns public status, cost modes, and capabilities of all providers without exposing secrets.",
)
async def list_providers() -> list[ProviderStatusInfo]:
    """Retrieve all AI provider statuses."""
    # Ensure health cache has been evaluated
    await health_service.check_all(force=False)
    return provider_registry.list_all_status()


@router.get(
    "/status",
    response_model=AIStatusResponse,
    summary="Get Overall AI Subsystem Status",
    description="Returns active provider, cost mode, rate limit counters, and provider health states.",
)
async def get_ai_status(
    current_user: Annotated[User, Depends(get_current_user)],
    refresh: bool = Query(default=False, description="Force fresh health check (operator accounts only)"),
) -> AIStatusResponse:
    """Retrieve full AI system status dashboard."""
    if refresh:
        # Forcing a new round of calls to every provider is an operator action.
        require_admin(current_user)
    return await health_service.get_system_status(force=refresh)


@router.get(
    "/models",
    response_model=list[ModelCapability],
    summary="List Registered AI Models",
    description="Returns model capabilities, context windows, and cost classes across all providers.",
)
async def list_models(
    provider: str | None = Query(default=None, description="Filter by provider name"),
    enabled_only: bool = Query(default=False, description="Filter by enabled models only"),
) -> list[ModelCapability]:
    """Retrieve registered models."""
    return registry.list_models(provider=provider, enabled_only=enabled_only)


@router.post(
    "/health/probe",
    summary="Trigger Provider Health Probe",
    description="Probes all providers without triggering expensive inference. Operator accounts only.",
)
async def trigger_health_probe(
    _operator: Annotated[User, Depends(require_admin)],
) -> dict[str, str]:
    """Probe all AI providers and update health cache."""
    return await health_service.check_all(force=True)
