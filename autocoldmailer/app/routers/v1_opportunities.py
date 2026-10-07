"""
TAYO Opportunity Intelligence REST APIs
Provides endpoints for opportunity discovery, searching, detailed inspection with grounded evidence,
and public source registry observability.
"""

import logging
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..agents.opportunity.manager import OpportunityManager
from ..agents.opportunity.schemas import (
    DiscoveryRunSummary,
    DiscoveryTriggerRequest,
)
from ..agents.research.orchestrator import ResearchOrchestrator
from ..database import get_db
from ..models import Opportunity, OpportunityEvidence, OpportunitySource
from ..schemas import (
    OpportunityDetailedResponse,
    OpportunityListItem,
    OpportunityListResponse,
    OpportunitySearchResponse,
)
from ..sources.registry import SourceHealth, source_registry

logger = logging.getLogger("tayo.routers.opportunities")

router = APIRouter(tags=["Opportunity Intelligence"])
opportunity_manager = OpportunityManager()


class InteractiveDiscoveryRequest(BaseModel):
    query: str = Field(..., min_length=2, description="Target search query or research topic")
    max_candidates: int = Field(5, ge=1, le=20, description="Max candidates to extract")


class InteractiveDiscoveryResponse(BaseModel):
    query: str
    discovered_count: int
    new_opportunities_count: int
    opportunities: list[OpportunityListItem]



# ==============================================================================
# OPPORTUNITY DISCOVERY & RETRIEVAL ENDPOINTS
# ==============================================================================

@router.get("/api/v1/opportunities", response_model=OpportunityListResponse)
def list_opportunities(
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    opportunity_type: str | None = Query(None, description="Filter by opportunity type"),
    status_filter: str | None = Query(None, alias="status", description="Filter by discovery status"),
    freshness: str | None = Query(None, description="Filter by freshness status (CURRENT, STALE, EXPIRED)"),
    research_area: str | None = Query(None, description="Filter by research domain"),
    is_remote: bool | None = Query(None, description="Filter remote positions"),
    organization_id: str | None = Query(None, description="Filter by tenant organization boundary"),
    db: Session = Depends(get_db),
):
    """
    List discovered opportunities with pagination, type classification, and freshness filters.
    """
    query = db.query(Opportunity)

    if opportunity_type:
        query = query.filter(Opportunity.opportunity_type == opportunity_type)
    if status_filter:
        query = query.filter(Opportunity.status == status_filter)
    if freshness:
        query = query.filter(Opportunity.freshness == freshness)
    if research_area:
        query = query.filter(Opportunity.research_area.ilike(f"%{research_area}%"))
    if is_remote is not None:
        query = query.filter(Opportunity.is_remote == is_remote)
    if organization_id:
        query = query.filter(Opportunity.organization_id == organization_id)

    total = query.count()
    offset = (page - 1) * page_size
    records = query.order_by(Opportunity.discovered_at.desc()).offset(offset).limit(page_size).all()

    items = [OpportunityListItem.model_validate(opp) for opp in records]

    return OpportunityListResponse(
        total=total,
        page=page,
        page_size=page_size,
        opportunities=items,
    )


# ==============================================================================
# DISCOVERY RUNS & SOURCE MANAGEMENT
# ==============================================================================

@router.get("/api/v1/opportunities/sources", response_model=list[SourceHealth])
def list_opportunity_sources():
    """
    Returns registered public opportunity sources and real-time extraction health telemetry.
    """
    return source_registry.list_health()


@router.post("/api/v1/opportunities/discover", response_model=DiscoveryRunSummary)
async def trigger_discovery_run(
    payload: DiscoveryTriggerRequest | None = None,
    db: Session = Depends(get_db),
):
    """
    Triggers an opportunity discovery run across official registered public sources.
    Suitable for scheduled invocation by n8n workflow triggers or manual execution.
    """
    source_ids = payload.source_ids if payload else None
    summary = await opportunity_manager.run_discovery(
        source_ids=source_ids,
        db=db,
    )
    return summary


# ==============================================================================
# OPPORTUNITY DETAIL & SEARCH
# ==============================================================================

@router.get("/api/v1/search", response_model=OpportunitySearchResponse)
def search_opportunities(
    q: str = Query(..., min_length=1, description="Search term for title, institution, or domain"),
    opportunity_type: str | None = Query(None, description="Optional opportunity type filter"),
    is_remote: bool | None = Query(None, description="Optional remote position filter"),
    limit: int = Query(25, ge=1, le=100, description="Max search results"),
    db: Session = Depends(get_db),
):
    """
    Faceted keyword search across opportunity titles, institutions, research areas, and descriptions.
    """
    search_pattern = f"%{q}%"
    filters = [
        or_(
            Opportunity.title.ilike(search_pattern),
            Opportunity.institution.ilike(search_pattern),
            Opportunity.institution_name.ilike(search_pattern),
            Opportunity.department.ilike(search_pattern),
            Opportunity.research_area.ilike(search_pattern),
            Opportunity.description.ilike(search_pattern),
        )
    ]

    if opportunity_type:
        filters.append(Opportunity.opportunity_type == opportunity_type)
    if is_remote is not None:
        filters.append(Opportunity.is_remote == is_remote)

    query = db.query(Opportunity).filter(*filters)
    total = query.count()
    records = query.order_by(Opportunity.discovered_at.desc()).limit(limit).all()

    items = [OpportunityListItem.model_validate(opp) for opp in records]

    return OpportunitySearchResponse(
        query=q,
        total=total,
        results=items,
    )


@router.get("/api/v1/opportunities/{opportunity_id}", response_model=OpportunityDetailedResponse)
def get_opportunity_detail(
    opportunity_id: str,
    db: Session = Depends(get_db),
):
    """
    Retrieve canonical opportunity details with source provenance, grounded fact citations,
    prerequisites, and funding records. Accepts integer ID or UUID string.
    """
    opp = None
    if opportunity_id.isdigit():
        opp = db.query(Opportunity).filter(Opportunity.id == int(opportunity_id)).first()

    if not opp:
        opp = db.query(Opportunity).filter(Opportunity.uuid == opportunity_id).first()

    if not opp:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Opportunity with identifier '{opportunity_id}' not found.",
        )

    return OpportunityDetailedResponse.model_validate(opp)


@router.post("/api/v1/opportunities/discover-interactive", response_model=InteractiveDiscoveryResponse)
async def discover_opportunities_interactive(
    payload: InteractiveDiscoveryRequest,
    db: Session = Depends(get_db),
):
    """
    Executes real-time multi-source intelligence discovery (Tavily, Exa, OpenAlex, Firecrawl)
    based on deterministic intent routing, deduplicates candidates, and persists them into the database.
    """
    orchestrator = ResearchOrchestrator(db=db)
    candidates = await orchestrator.execute_discovery_pipeline(
        query_text=payload.query,
        max_candidates=payload.max_candidates,
    )

    now_utc = datetime.now(UTC)
    new_opp_ids: list[int] = []

    for candidate in candidates:
        existing = db.query(Opportunity).filter(Opportunity.url == candidate.url).first()
        if not existing:
            new_opp = Opportunity(
                title=candidate.title,
                institution=candidate.organization,
                institution_name=candidate.institution or candidate.organization,
                department=candidate.department,
                description=candidate.description or (candidate.evidence[0].raw_excerpt if candidate.evidence else ""),
                url=candidate.url,
                deadline=candidate.deadline,
                research_area=candidate.research_area,
                opportunity_type=candidate.opportunity_type,
                status="DISCOVERED",
                verification_status="UNVERIFIED",
                freshness="CURRENT",
                external_id=candidate.external_id,
                location_text=candidate.location_text,
                is_remote=candidate.is_remote,
                confidence=candidate.confidence,
                discovered_at=now_utc,
                last_seen_at=now_utc,
                updated_at=now_utc,
            )
            db.add(new_opp)
            db.flush()

            source_rec = OpportunitySource(
                opportunity_id=new_opp.id,
                source_url=candidate.source_url,
                source_title=candidate.source_title,
                domain=candidate.source_domain,
                source_type=candidate.source_type,
                confidence=candidate.confidence,
                status="ACTIVE",
            )
            db.add(source_rec)
            db.flush()

            for ev in candidate.evidence:
                ev_rec = OpportunityEvidence(
                    opportunity_id=new_opp.id,
                    source_id=source_rec.id,
                    attribute_name=ev.attribute_name,
                    raw_excerpt=ev.raw_excerpt,
                    confidence=ev.confidence,
                )
                db.add(ev_rec)

            new_opp_ids.append(new_opp.id)
        else:
            new_opp_ids.append(existing.id)

    db.commit()

    records = db.query(Opportunity).filter(Opportunity.id.in_(new_opp_ids)).all() if new_opp_ids else []
    items = [OpportunityListItem.model_validate(opp) for opp in records]

    return InteractiveDiscoveryResponse(
        query=payload.query,
        discovered_count=len(candidates),
        new_opportunities_count=len(items),
        opportunities=items,
    )


# ==============================================================================
# DISCOVERY AUTOMATION SCHEDULER ENDPOINTS
# ==============================================================================

@router.get("/api/v1/opportunities/scheduler/status")
def get_discovery_scheduler_status():
    """Returns background discovery automation scheduler telemetry and next run times."""
    from ..discovery.scheduler import discovery_scheduler
    return discovery_scheduler.get_status()


@router.post("/api/v1/opportunities/scheduler/run-now")
async def trigger_discovery_scheduler_run():
    """Triggers an immediate background discovery pass across approved academic sources."""
    from ..discovery.scheduler import discovery_scheduler
    result = await discovery_scheduler.execute_discovery_pass()
    return {"message": "Background discovery pass completed", "details": result}


