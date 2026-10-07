"""
TAYO USAJOBS Official Search Live Smoke Test Script
Master Engineering Directive V13.0
Safe diagnostic probe verifying USAJOBS API operational readiness.
NEVER prints or exposes API keys or secrets.
"""

import asyncio
import sys
import time
from pathlib import Path

# Add project root to sys.path
root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

from dotenv import load_dotenv

load_dotenv(dotenv_path=root_dir / ".env")

from app.integrations.jobs.base import JobSearchQuery
from app.integrations.jobs.usajobs import USAJobsProvider


async def run_smoke_test():
    print("=" * 70)
    print("TAYO INTEGRATION SMOKE TEST: USAJOBS Official Search")
    print("=" * 70)

    provider = USAJobsProvider()
    key_configured = provider.is_configured

    print("Provider:           usajobs")
    print(f"Configured:         {'YES' if key_configured else 'NO (USAJOBS_API_KEY or USAJOBS_USER_AGENT missing)'}")
    print(f"Cost Mode:          {provider.cost_mode.value}")

    if not key_configured:
        print("\nSTATUS:             NOT_CONFIGURED")
        print("To enable USAJOBS:")
        print("  1. Request key at https://developer.usajobs.gov/")
        print("  2. Add USAJOBS_API_KEY=... and USAJOBS_USER_AGENT=your_email to autocoldmailer/.env")
        print("  3. Re-run this smoke test.")
        return

    print("\nExecuting diagnostic query ('research intern')...")
    start_time = time.time()
    try:
        req = JobSearchQuery(keyword="research intern", results_per_page=2)
        results = await provider.search_jobs(req)
        latency_ms = int((time.time() - start_time) * 1000)

        print("\nSTATUS:             HEALTHY / SUCCESS")
        print(f"Latency:            {latency_ms} ms")
        print(f"Positions Found:    {len(results)}")
        for idx, job in enumerate(results[:2], 1):
            print(f"  [{idx}] Title:    {job.title[:60]}")
            print(f"      Agency:   {job.organization}")
            print(f"      Location: {job.location}")
            print(f"      URL:      {job.source_url}")

    except Exception as e:
        print("\nSTATUS:             PROBE FAILED")
        print(f"Error:              {e}")


if __name__ == "__main__":
    asyncio.run(run_smoke_test())
