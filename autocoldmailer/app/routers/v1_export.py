"""
TAYO Export Router
Lets a signed-in user download their own tracking workbook.

Every route needs a valid session token. The workbook holds the caller's own
rows only (their matches, action plans, drafts, agent runs and AI usage) plus
the opportunities they are allowed to see. It is built in memory for each
request, so one user's file can never be handed to another.
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.responses import Response
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User
from ..services.excel_exporter import ExcelExporter
from .v1_auth import get_current_user

router = APIRouter(
    prefix="/api/v1/export",
    tags=["Export"],
    dependencies=[Depends(get_current_user)],
)

XLSX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@router.get("/excel")
def export_database_excel(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Session = Depends(get_db),
):
    """Generate and return the caller's own multi-sheet Excel tracking workbook."""
    exporter = ExcelExporter(db, owner=current_user)
    content, _summary = exporter.export_bytes()
    return Response(
        content=content,
        media_type=XLSX_MEDIA_TYPE,
        headers={
            "Content-Disposition": 'attachment; filename="TAYO_Opportunities.xlsx"',
            "Cache-Control": "no-store",
        },
    )


@router.get("/excel/metadata")
def get_excel_metadata(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Session = Depends(get_db),
):
    """Row counts per sheet of the caller's own workbook, without downloading it."""
    exporter = ExcelExporter(db, owner=current_user)
    _content, summary = exporter.export_bytes()
    return summary
