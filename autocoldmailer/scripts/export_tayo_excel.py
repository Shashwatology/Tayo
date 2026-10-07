"""
TAYO Excel Export CLI Command
Exports current database truth to TAYO_Opportunities.xlsx.
Usage: python scripts/export_tayo_excel.py [--output path/to/file.xlsx]
"""

import argparse
import sys
from pathlib import Path

# Add project root to sys.path
root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

from app.database import SessionLocal  # noqa: E402
from app.services.excel_exporter import ExcelExporter  # noqa: E402


def main():
    parser = argparse.ArgumentParser(description="Export TAYO database to multi-sheet Excel audit file.")
    parser.add_argument("--output", default="TAYO_Opportunities.xlsx", help="Destination path for Excel workbook.")
    args = parser.parse_args()

    db = SessionLocal()
    try:
        exporter = ExcelExporter(db)
        result = exporter.export(output_path=args.output)
        print("=" * 60)
        print("TAYO EXCEL EXPORT COMPLETED")
        print(f"File Path: {result['output_path']}")
        print(f"Generated At: {result['generation_timestamp']}")
        print(f"Total Sheets: {result['total_sheets']}")
        print("-" * 60)
        print("ROW COUNTS PER SHEET:")
        for sheet, count in result["sheet_counts"].items():
            print(f"  {sheet:<25}: {count} records")
        print("=" * 60)
    finally:
        db.close()


if __name__ == "__main__":
    main()
