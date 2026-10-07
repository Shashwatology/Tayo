"""
TAYO Exa Neural Search Live Smoke Test Script
Master Engineering Directive V13.0
Safe diagnostic probe verifying Exa API operational readiness.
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

from app.integrations.search.base import SearchQuery
from app.integrations.search.exa import ExaProvider


async def run_smoke_test():
    print("=" * 70)
    print("TAYO INTEGRATION SMOKE TEST: Exa Neural Search")
    print("=" * 70)

    provider = ExaProvider()
    key_configured = provider.is_configured

    print("Provider:           exa")
    print(f"Configured:         {'YES' if key_configured else 'NO (EXA_API_KEY missing)'}")
    print(f"Cost Mode:          {provider.cost_mode.value}")

    if not key_configured:
        print("\nSTATUS:             NOT_CONFIGURED")
        print("To enable Exa:")
        print("  1. Add EXA_API_KEY=... to autocoldmailer/.env")
        print("  2. Re-run this smoke test.")
        return

    print("\nExecuting diagnostic query ('machine learning lab openings')...")
    start_time = time.time()
    try:
        req = SearchQuery(query="machine learning lab openings", num_results=2, search_type="scholarly")
        resp = await provider.search(req)
        latency_ms = int((time.time() - start_time) * 1000)

        print("\nSTATUS:             HEALTHY / SUCCESS")
        print(f"Latency:            {latency_ms} ms")
        print(f"Results Returned:   {len(resp.results)}")
        for idx, item in enumerate(resp.results[:2], 1):
            print(f"  [{idx}] Title:    {item.title[:60]}")
            print(f"      URL:      {item.url}")
            print(f"      Domain:   {item.domain}")
            print(f"      Excerpt:  {item.content[:100]}...")

    except Exception as e:
        print("\nSTATUS:             PROBE FAILED")
        print(f"Error:              {e}")


if __name__ == "__main__":
    asyncio.run(run_smoke_test())
