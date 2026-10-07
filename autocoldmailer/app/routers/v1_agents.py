"""
TAYO Agent Hierarchy Status Endpoint v1
"""

from fastapi import APIRouter

from ..agents.registry import agent_registry
from ..schemas import AgentHierarchyStatusResponse

router = APIRouter(
    prefix="/api/v1/agents",
    tags=["Agent Organization & Hierarchy"]
)


@router.get("/status", response_model=AgentHierarchyStatusResponse)
def get_agents_status():
    """Returns the operational state, registered capabilities, and hierarchy of all TAYO agents."""
    return agent_registry.get_hierarchy_status()
