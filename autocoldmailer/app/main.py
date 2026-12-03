"""
TAYO Career & Opportunity Intelligence Platform
Backend Application Entrypoint
Master Engineering Directive v3.0
"""

import logging
import os
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, Request
from fastapi.templating import Jinja2Templates
from sqlalchemy import text
from sqlalchemy.orm import Session

from app import database, models
from app.cors import configure_cors
from app.discovery.scheduler import discovery_scheduler
from app.routers import (
    dashboard,
    v1_agents,
    v1_ai,
    v1_auth,
    v1_dashboard,
    v1_export,
    v1_feedback,
    v1_health,
    v1_integrations,
    v1_matches,
    v1_opportunities,
    v1_outcomes,
    v1_outreach,
    v1_profile,
    v1_usage,
)

# Configure structured logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] [%(name)s] %(message)s",
)
logger = logging.getLogger("tayo.api")

# Only create tables automatically in non-production environments (Alembic manages migrations in production)
if os.getenv("APP_ENV", "development").strip().lower() not in {"prod", "production", "staging"}:
    models.Base.metadata.create_all(bind=database.engine)


def api_docs_enabled() -> bool:
    """
    The interactive API pages (/docs, /redoc, /openapi.json) are served in
    development. On a hosted service (production or staging) they are off unless
    TAYO_ENABLE_API_DOCS=true is set.
    """
    override = os.getenv("TAYO_ENABLE_API_DOCS", "").strip().lower()
    if override in {"true", "1", "yes"}:
        return True
    if override in {"false", "0", "no"}:
        return False
    return os.getenv("APP_ENV", "development").strip().lower() not in {"prod", "production", "staging"}


_docs_enabled = api_docs_enabled()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    enabled = os.getenv("DISCOVERY_SCHEDULER_ENABLED", "").strip().lower() in {"true", "1", "yes"}
    if enabled:
        discovery_scheduler.start()
    try:
        yield
    finally:
        if enabled:
            discovery_scheduler.shutdown()


app = FastAPI(
    title="TAYO Opportunity Intelligence Engine",
    description="Agentic career and research opportunity intelligence platform.",
    version="3.0.0",
    docs_url="/docs" if _docs_enabled else None,
    redoc_url="/redoc" if _docs_enabled else None,
    openapi_url="/openapi.json" if _docs_enabled else None,
    lifespan=lifespan,
)

configure_cors(app)


@app.middleware("http")
async def request_tracing_middleware(request: Request, call_next):
    """Assigns unique request correlation ID and measures execution latency."""
    request_id = request.headers.get("X-Request-ID", str(uuid.uuid4()))
    request.state.request_id = request_id
    start_time = time.time()

    response = await call_next(request)

    process_time_ms = int((time.time() - start_time) * 1000)
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Process-Time-MS"] = str(process_time_ms)

    logger.info(
        f"method={request.method} path={request.url.path} "
        f"status={response.status_code} latency_ms={process_time_ms} request_id={request_id}"
    )
    return response


# Mount Jinja2 templates (if directory exists)
templates_dir = Path(__file__).resolve().parent / "templates"
templates = Jinja2Templates(directory=str(templates_dir)) if templates_dir.exists() else None

# Include API Routers
app.include_router(v1_health.router)
app.include_router(v1_ai.router)
app.include_router(v1_integrations.router)
app.include_router(v1_auth.router)
app.include_router(v1_opportunities.router)
app.include_router(v1_matches.router)
app.include_router(v1_outreach.router)
app.include_router(v1_dashboard.router)
app.include_router(v1_profile.router)
app.include_router(v1_agents.router)
app.include_router(v1_usage.router)
app.include_router(v1_export.router)
app.include_router(v1_feedback.router)
app.include_router(v1_outcomes.router)
app.include_router(dashboard.router)



# ==============================================================================
# LEGACY ENDPOINTS (BACKWARDS COMPATIBILITY)
# ==============================================================================

@app.get("/")
def read_root(
    request: Request,
    _operator: models.User = Depends(v1_auth.require_admin),
    db: Session = Depends(database.get_db),
):
    """
    Render operational dashboard or fallback to structured JSON.
    Operator accounts only: the counts cover every user of the service.
    """
    contacts_count = db.query(models.Contact).count()
    opportunities_count = db.query(models.Opportunity).count()
    queue_count = db.query(models.EmailQueue).count()

    if templates:
        return templates.TemplateResponse(
            request=request,
            name="dashboard.html",
            context={
                "contacts_count": contacts_count,
                "opportunities_count": opportunities_count,
                "queue_count": queue_count,
            },
        )
    return {
        "system": "TAYO Opportunity Intelligence Engine",
        "version": "3.0.0",
        "contacts_count": contacts_count,
        "opportunities_count": opportunities_count,
        "queue_count": queue_count,
    }


@app.get("/health")
def legacy_health_check(db: Session = Depends(database.get_db)):
    """Legacy health check for existing Docker Compose probes."""
    try:
        db.execute(text("SELECT 1"))
        return {"status": "healthy", "database": "connected"}
    except Exception as e:
        # Public route: the reason goes to the server log, not to the caller.
        logger.error(f"Health check: database unavailable ({type(e).__name__}): {e}")
        return {"status": "unhealthy", "database": "disconnected"}


@app.get("/healthz")
@app.get("/livez")
def livez_probe():
    """Lightweight liveness probe."""
    return {"status": "alive"}


@app.get("/readyz")
def readyz_probe(db: Session = Depends(database.get_db)):
    """Lightweight readiness probe."""
    try:
        db.execute(text("SELECT 1"))
        return {"status": "ready"}
    except Exception as e:
        from fastapi import HTTPException, status
        # Public route: the reason goes to the server log, not to the caller.
        logger.error(f"Readiness probe: database unavailable ({type(e).__name__}): {e}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database unavailable.",
        ) from e

