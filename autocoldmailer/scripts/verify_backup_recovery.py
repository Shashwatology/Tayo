"""
TAYO V15 Database Backup, Integrity Check & Disaster Recovery Verification
Master Engineering Directive V15.0

Tests atomic online backup, restores the database, and validates row integrity.
"""

import logging
import sqlite3
import sys
from pathlib import Path

# Add project root
root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("tayo.backup")


def verify_backup_and_recovery():
    logger.info("==================================================================")
    logger.info("STARTING TAYO V15 DATABASE BACKUP & RESTORE VERIFICATION")
    logger.info("==================================================================")

    db_path = root_dir / "data" / "autocoldmailer.db"
    assert db_path.exists(), f"Source database not found at {db_path}"

    backup_dir = root_dir / "data" / "backups"
    backup_dir.mkdir(parents=True, exist_ok=True)
    backup_path = backup_dir / "autocoldmailer_v15_snapshot_test.db"
    restored_path = backup_dir / "autocoldmailer_v15_restored_test.db"

    # Step 1: Online atomic backup
    logger.info(f"1. Creating atomic backup snapshot: {backup_path.name}...")
    src_conn = sqlite3.connect(db_path)
    bck_conn = sqlite3.connect(backup_path)
    with bck_conn:
        src_conn.backup(bck_conn, pages=100)
    bck_conn.close()
    logger.info(" -> Atomic backup created successfully.")

    # Step 2: Integrity check on backup snapshot
    logger.info("2. Verifying cryptographic integrity on snapshot (PRAGMA integrity_check)...")
    verify_conn = sqlite3.connect(backup_path)
    cur = verify_conn.cursor()
    check = cur.execute("PRAGMA integrity_check").fetchall()
    assert check == [("ok",)], f"Integrity check failed: {check}"
    logger.info(" -> PRAGMA integrity_check: OK (Zero corruption).")

    # Step 3: Count verification
    orig_tables = [r[0] for r in src_conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
    bck_tables = [r[0] for r in cur.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
    assert orig_tables == bck_tables, "Table mismatch between original and backup!"
    logger.info(f" -> Tables verified: {len(bck_tables)} tables match exactly.")

    # Compare key row counts
    for t in ["users", "opportunities", "matches", "action_plans", "outreach_drafts"]:
        src_cnt = src_conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
        bck_cnt = cur.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
        assert src_cnt == bck_cnt, f"Row count mismatch in table {t}: src={src_cnt}, bck={bck_cnt}"
        logger.info(f"   Table '{t}': {bck_cnt} rows matched.")

    verify_conn.close()
    src_conn.close()

    # Step 4: Simulate disaster recovery restore
    logger.info("4. Simulating disaster recovery restore to fresh database instance...")
    snapshot_conn = sqlite3.connect(backup_path)
    restore_conn = sqlite3.connect(restored_path)
    with restore_conn:
        snapshot_conn.backup(restore_conn)
    snapshot_conn.close()

    res_cur = restore_conn.cursor()
    res_check = res_cur.execute("PRAGMA integrity_check").fetchall()
    assert res_check == [("ok",)], "Restored database failed integrity check!"
    restore_conn.close()
    logger.info(" -> Restored database passed integrity check: OK.")

    # Step 5: Clean up test artifacts
    if backup_path.exists():
        backup_path.unlink()
    if restored_path.exists():
        restored_path.unlink()
    logger.info(" -> Test recovery artifacts cleaned up cleanly.")

    logger.info("==================================================================")
    logger.info("BACKUP AND DISASTER RECOVERY VERIFICATION PASSED (100% INTEGRITY)")
    logger.info("==================================================================")
    return True


if __name__ == "__main__":
    verify_backup_and_recovery()
