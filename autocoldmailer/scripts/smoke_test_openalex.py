"""
TAYO OpenAlex Academic Graph Live Smoke Test Script
Master Engineering Directive V13.0
Safe diagnostic probe verifying OpenAlex API operational readiness.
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

from app.integrations.academic.openalex import OpenAlexProvider


async def run_smoke_test():
    print("=" * 70)
    print("TAYO INTEGRATION SMOKE TEST: OpenAlex Academic Graph")
    print("=" * 70)

    provider = OpenAlexProvider()
    print("Provider:           openalex")
    print(f"Configured:         YES (Authenticated: {'YES' if provider.is_authenticated else 'NO (Anonymous)'})")
    print(f"Cost Mode:          {provider.cost_mode.value}")

    print("\nExecuting diagnostic query (Institution: 'Stanford University')...")
    start_time = time.time()
    try:
        insts = await provider.search_institutions("Stanford University", per_page=1)
        works = await provider.search_works("foundation models in healthcare", per_page=1)
        latency_ms = int((time.time() - start_time) * 1000)

        print("\nSTATUS:             HEALTHY / SUCCESS")
        print(f"Latency:            {latency_ms} ms")
        if insts:
            print(f"Institution:        {insts[0].name} ({insts[0].country_code}) - Works: {insts[0].works_count:,}")
        if works:
            print(f"Sample Work:        {works[0].title[:60]} ({works[0].publication_year}) - Cited: {works[0].cited_by_count}")

    except Exception as e:
        print("\nSTATUS:             PROBE FAILED")
        print(f"Error:              {e}")


if __name__ == "__main__":
    asyncio.run(run_smoke_test())
