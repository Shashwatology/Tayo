"""
TAYO Tavily Live Smoke Test Script
Master Engineering Directive V13.0
Safe diagnostic probe verifying Tavily Search API operational readiness.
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
from app.integrations.search.tavily import TavilyProvider


async def run_smoke_test():
    print("=" * 70)
    print("TAYO INTEGRATION SMOKE TEST: Tavily Search & Discovery")
    print("=" * 70)

    provider = TavilyProvider()
    key_configured = provider.is_configured

    print("Provider:           tavily")
    print(f"Configured:         {'YES' if key_configured else 'NO (TAVILY_API_KEY missing)'}")
    print(f"Cost Mode:          {provider.cost_mode.value}")

    if not key_configured:
        print("\nSTATUS:             NOT_CONFIGURED")
        print("To enable Tavily:")
        print("  1. Add TAVILY_API_KEY=tvly-... to autocoldmailer/.env")
        print("  2. Re-run this smoke test.")
        return

    print("\nExecuting diagnostic query ('Stanford AI Laboratory Summer Research')...")
    start_time = time.time()
    try:
        req = SearchQuery(query="Stanford AI Laboratory Summer Research", num_results=2)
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
