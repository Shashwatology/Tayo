"""
TAYO Export Router
Provides endpoints to trigger and download database audit spreadsheets.
"""

from fastapi import APIRouter, Depends
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from ..database import get_db
from ..services.excel_exporter import ExcelExporter

router = APIRouter(prefix="/api/v1/export", tags=["Export"])


@router.get("/excel")
def export_database_excel(db: Session = Depends(get_db)):
    """Generate and return the full TAYO multi-sheet Excel tracking workbook."""
    exporter = ExcelExporter(db)
    result = exporter.export(output_path="data/TAYO_Opportunities.xlsx")
    return FileResponse(
        path=result["output_path"],
        filename="TAYO_Opportunities.xlsx",
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )


@router.get("/excel/metadata")
def get_excel_metadata(db: Session = Depends(get_db)):
    """Generate and inspect Excel sheet row counts without full file download."""
    exporter = ExcelExporter(db)
    result = exporter.export(output_path="data/TAYO_Opportunities.xlsx")
    return result
