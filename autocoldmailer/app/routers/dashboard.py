"""
Legacy dashboard counts. Operator accounts only: the counts cover every user of the service.
"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app import database, models
from app.routers.v1_auth import require_admin

router = APIRouter(
    prefix="/api/dashboard",
    tags=["dashboard"],
    dependencies=[Depends(require_admin)],
)

@router.get("/stats")
def get_stats(db: Session = Depends(database.get_db)):
    return {
        "contacts_count": db.query(models.Contact).count(),
        "opportunities_count": db.query(models.Opportunity).count(),
        "queue_count": db.query(models.EmailQueue).count(),
    }
