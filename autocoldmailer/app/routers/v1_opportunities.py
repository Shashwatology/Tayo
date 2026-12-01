"""
TAYO Opportunity Intelligence REST APIs
Provides endpoints for opportunity discovery, searching, detailed inspection with grounded evidence,
and source registry observability.

Every route needs a valid session token.

Who sees which opportunity:
- the shared catalog (rows with no workspace, collected from public sources by
  the service itself) is visible to every signed-in user;
- an opportunity found by a user's own search belongs to that user's workspace
  and is answered with 404 for everybody else.

Routes that spend money (web search, scraping, crawls with model calls) count
against per-user limits, see app/rate_limit.py. Service-wide discovery runs and
the scheduler are for operator accounts only.
"""

import logging
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..access import ensure_personal_organization, visible_opportunity, visible_opportunity_filter
from ..agents.opportunity.manager import OpportunityManager
from ..agents.opportunity.schemas import (
    DiscoveryRunSummary,
    DiscoveryTriggerRequest,
)
from ..agents.research.orchestrator import ResearchOrchestrator
from ..database import get_db
from ..models import Opportunity, OpportunityEvidence, OpportunitySource, User
from ..rate_limit import DISCOVERY, paid_call_limiter
from ..schemas import (
    OpportunityDetailedResponse,
    OpportunityListItem,
    OpportunityListResponse,
    OpportunitySearchResponse,
)
from ..sources.registry import SourceHealth, source_registry
from .v1_auth import get_current_user, require_admin

logger = logging.getLogger("tayo.routers.opportunities")

router = APIRouter(
    tags=["Opportunity Intelligence"],
    dependencies=[Depends(get_current_user)],
)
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
    current_user: Annotated[User, Depends(get_current_user)],
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    opportunity_type: str | None = Query(None, description="Filter by opportunity type"),
    status_filter: str | None = Query(None, alias="status", description="Filter by discovery status"),
    freshness: str | None = Query(None, description="Filter by freshness status (CURRENT, STALE, EXPIRED)"),
    research_area: str | None = Query(None, description="Filter by research domain"),
    is_remote: bool | None = Query(None, description="Filter remote positions"),
    db: Session = Depends(get_db),
):
    """
    List the opportunities the caller may see (shared catalog and their own discoveries)
    with pagination, type classification, and freshness filters.
    """
    query = db.query(Opportunity).filter(visible_opportunity_filter(db, current_user))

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
    operator: Annotated[User, Depends(require_admin)],
    payload: DiscoveryTriggerRequest | None = None,
    db: Session = Depends(get_db),
):
    """
    Triggers an opportunity discovery run across official registered public sources.
    Operator accounts only: the run crawls every source for the shared catalog and can
    call a language model for each ambiguous result. A scheduled caller (for example
    n8n) signs in as an operator account. Counts against the discovery limits.
    """
    paid_call_limiter.enforce(db, operator, DISCOVERY, "opportunities_discover")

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
    current_user: Annotated[User, Depends(get_current_user)],
    q: str = Query(..., min_length=1, description="Search term for title, institution, or domain"),
    opportunity_type: str | None = Query(None, description="Optional opportunity type filter"),
    is_remote: bool | None = Query(None, description="Optional remote position filter"),
    limit: int = Query(25, ge=1, le=100, description="Max search results"),
    db: Session = Depends(get_db),
):
    """
    Faceted keyword search across the opportunities the caller may see:
    titles, institutions, research areas, and descriptions.
    """
    search_pattern = f"%{q}%"
    filters = [
        visible_opportunity_filter(db, current_user),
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
    current_user: Annotated[User, Depends(get_current_user)],
    db: Session = Depends(get_db),
):
    """
    Retrieve canonical opportunity details with source provenance, grounded fact citations,
    prerequisites, and funding records. Accepts integer ID or UUID string.
    An opportunity that belongs to another user's workspace answers 404.
    """
    opp = visible_opportunity(db, opportunity_id, current_user)
    return OpportunityDetailedResponse.model_validate(opp)


@router.post("/api/v1/opportunities/discover-interactive", response_model=InteractiveDiscoveryResponse)
async def discover_opportunities_interactive(
    payload: InteractiveDiscoveryRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Session = Depends(get_db),
):
    """
    Executes real-time multi-source intelligence discovery (Tavily, Exa, OpenAlex, Firecrawl)
    based on deterministic intent routing, deduplicates candidates, and persists them into the database.

    Each call spends paid search and scraping credits, so it counts against the caller's
    per-minute and per-day discovery limits and answers 429 once a limit is reached.
    What is found belongs to the caller's own workspace.
    """
    user_id = str(current_user.id)
    owner_org_id = ensure_personal_organization(db, current_user)

    paid_call_limiter.enforce(db, current_user, DISCOVERY, "opportunities_discover_interactive")

    orchestrator = ResearchOrchestrator(db=db)
    candidates = await orchestrator.execute_discovery_pipeline(
        query_text=payload.query,
        user_id=user_id,
        organization_id=owner_org_id,
        max_candidates=payload.max_candidates,
    )

    now_utc = datetime.now(UTC)
    new_opp_ids: list[int] = []

    # Reuse a row the caller can already see (shared catalog or their own); never another user's.
    own_scope = visible_opportunity_filter(db, current_user)

    for candidate in candidates:
        existing = db.query(Opportunity).filter(Opportunity.url == candidate.url, own_scope).first()
        if not existing:
            new_opp = Opportunity(
                organization_id=owner_org_id,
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
def get_discovery_scheduler_status(
    _operator: Annotated[User, Depends(require_admin)],
):
    """Returns background discovery automation scheduler telemetry and next run times. Operator accounts only."""
    from ..discovery.scheduler import discovery_scheduler
    return discovery_scheduler.get_status()


@router.post("/api/v1/opportunities/scheduler/run-now")
async def trigger_discovery_scheduler_run(
    operator: Annotated[User, Depends(require_admin)],
    db: Session = Depends(get_db),
):
    """
    Triggers an immediate background discovery pass across approved academic sources.
    Operator accounts only. Counts against the discovery limits.
    """
    from ..discovery.scheduler import discovery_scheduler

    paid_call_limiter.enforce(db, operator, DISCOVERY, "opportunities_scheduler_run_now")

    result = await discovery_scheduler.execute_discovery_pass()
    return {"message": "Background discovery pass completed", "details": result}


