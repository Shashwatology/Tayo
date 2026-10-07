import sys
from pathlib import Path

root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

from sqlalchemy import inspect, text

from app import models
from app.database import SessionLocal, engine

inspector = inspect(engine)
table_names = sorted(inspector.get_table_names())
print(f"Total physical tables in SQLite: {len(table_names)}")

db = SessionLocal()
table_counts = {}
for t in table_names:
    try:
        res = db.execute(text(f"SELECT COUNT(*) FROM \"{t}\"")).scalar()
        table_counts[t] = res
    except Exception as e:
        table_counts[t] = f"error: {e}"

print("\n--- TABLE ROW COUNTS ---")
for t, cnt in table_counts.items():
    print(f"  {t:35s}: {cnt}")

# Models in app.models
model_classes = [
    cls for name, cls in models.__dict__.items()
    if isinstance(cls, type) and issubclass(cls, models.Base) and cls != models.Base
]
print(f"\nTotal SQLAlchemy ORM models: {len(model_classes)}")
for m in sorted(model_classes, key=lambda x: x.__name__):
    print(f"  Model: {m.__name__:30s} -> Table: {getattr(m, '__tablename__', 'None')}")

db.close()
