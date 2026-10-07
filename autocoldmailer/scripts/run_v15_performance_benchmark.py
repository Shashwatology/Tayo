"""
TAYO V15 Performance & Latency Telemetry Benchmark
Master Engineering Directive V15.0

Executes repeated real requests against core staging API endpoints.
Computes real p50, p95 latencies and failure rates.
NO FABRICATED RESULTS.
"""

import logging
import statistics
import sys
import time
from pathlib import Path

# Add project root to sys.path
root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

from fastapi.testclient import TestClient

from app.database import SessionLocal
from app.main import app
from app.models import Match, Opportunity, User
from app.security import create_access_token

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("tayo.perf")

client = TestClient(app)


def measure_endpoint(name: str, method: str, url: str, headers: dict | None = None, json_data: dict | None = None, reps: int = 5) -> dict:
    latencies = []
    failures = 0

    for i in range(reps):
        start = time.perf_counter()
        try:
            if method.upper() == "GET":
                resp = client.get(url, headers=headers)
            elif method.upper() == "POST":
                resp = client.post(url, headers=headers, json=json_data)
            elif method.upper() == "PATCH":
                resp = client.patch(url, headers=headers, json=json_data)
            else:
                resp = client.request(method, url, headers=headers, json=json_data)

            elapsed_ms = (time.perf_counter() - start) * 1000
            if resp.status_code in [200, 201]:
                latencies.append(elapsed_ms)
            else:
                failures += 1
                logger.warning(f"Endpoint {name} rep {i+1} returned {resp.status_code}: {resp.text[:100]}")
        except Exception as e:
            failures += 1
            logger.error(f"Endpoint {name} rep {i+1} crashed: {e}")

    if not latencies:
        return {"name": name, "p50": 0.0, "p95": 0.0, "failure_rate": 1.0, "reps": reps}

    latencies.sort()
    p50 = statistics.median(latencies)
    # p95 estimate
    idx_95 = int(0.95 * len(latencies))
    p95 = latencies[min(idx_95, len(latencies) - 1)]
    fail_rate = failures / reps

    return {
        "name": name,
        "p50": round(p50, 1),
        "p95": round(p95, 1),
        "failure_rate": round(fail_rate, 3),
        "reps": reps,
    }


def run_benchmark():
    logger.info("==================================================================")
    logger.info("STARTING TAYO V15 PERFORMANCE BENCHMARK (REAL REPEATED REQUESTS)")
    logger.info("==================================================================")

    db = SessionLocal()
    user = db.query(User).filter_by(id="user_shashwat_upadhyay").first() or db.query(User).first()
    opp = db.query(Opportunity).first()
    match = db.query(Match).first()
    db.close()

    assert user is not None, "No user available in database!"
    assert opp is not None, "No opportunity available in database!"
    assert match is not None, "No match available in database!"

    token = create_access_token({"sub": user.id, "email": user.email})
    headers = {"Authorization": f"Bearer {token}"}

    endpoints_to_measure = [
        ("Dashboard Summary", "GET", "/api/v1/dashboard/summary", headers, None),
        ("Profile Retrieve", "GET", "/api/v1/profile/me", headers, None),
        ("Opportunity List (20 items)", "GET", "/api/v1/opportunities?page=1&page_size=20", headers, None),
        ("Opportunity Detail", "GET", f"/api/v1/opportunities/{opp.id}", headers, None),
        ("Match Fit Calculation", "POST", "/api/v1/matches/calculate", headers, {"opportunity_id": opp.id, "user_id": user.id}),
        ("Match Action Plan", "GET", f"/api/v1/matches/{match.id}/action-plan", headers, None),
        ("Match Gap Analysis", "GET", f"/api/v1/matches/{match.id}/gaps", headers, None),
        ("Outreach Draft Generate", "POST", "/api/v1/outreach/drafts/generate", headers, {"match_id": match.id, "user_id": user.id}),
    ]

    results = []
    for name, method, url, h, j in endpoints_to_measure:
        logger.info(f"Measuring '{name}' ({method} {url})...")
        res = measure_endpoint(name, method, url, h, j, reps=5)
        results.append(res)
        logger.info(f" -> p50: {res['p50']}ms | p95: {res['p95']}ms | Fail: {res['failure_rate']*100:.0f}%")

    print("\n" + "="*70)
    print(f"{'Endpoint':<32} | {'p50 (ms)':<10} | {'p95 (ms)':<10} | {'Failure Rate':<12}")
    print("="*70)
    for r in results:
        print(f"{r['name']:<32} | {r['p50']:<10} | {r['p95']:<10} | {r['failure_rate']*100:.1f}%")
    print("="*70 + "\n")


if __name__ == "__main__":
    run_benchmark()
