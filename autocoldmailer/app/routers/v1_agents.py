"""
TAYO Agent Hierarchy Status Endpoint v1
Needs a valid session token.
"""

from fastapi import APIRouter, Depends

from ..agents.registry import agent_registry
from ..schemas import AgentHierarchyStatusResponse
from .v1_auth import get_current_user

router = APIRouter(
    prefix="/api/v1/agents",
    tags=["Agent Organization & Hierarchy"],
    dependencies=[Depends(get_current_user)],
)


@router.get("/status", response_model=AgentHierarchyStatusResponse)
def get_agents_status():
    """Returns the operational state, registered capabilities, and hierarchy of all TAYO agents."""
    return agent_registry.get_hierarchy_status()
