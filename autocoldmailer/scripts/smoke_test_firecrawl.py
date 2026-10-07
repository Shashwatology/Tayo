"""
TAYO Firecrawl Scraping Live Smoke Test Script
Master Engineering Directive V13.0
Safe diagnostic probe verifying Firecrawl API operational readiness.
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

from app.integrations.scraping.base import ScrapeRequest
from app.integrations.scraping.firecrawl import FirecrawlProvider


async def run_smoke_test():
    print("=" * 70)
    print("TAYO INTEGRATION SMOKE TEST: Firecrawl Deep Scraping")
    print("=" * 70)

    provider = FirecrawlProvider()
    key_configured = provider.is_configured

    print("Provider:           firecrawl")
    print(f"Configured:         {'YES' if key_configured else 'NO (FIRECRAWL_API_KEY missing)'}")
    print(f"Cost Mode:          {provider.cost_mode.value}")

    if not key_configured:
        print("\nSTATUS:             NOT_CONFIGURED")
        print("To enable Firecrawl:")
        print("  1. Add FIRECRAWL_API_KEY=fc-... to autocoldmailer/.env")
        print("  2. Re-run this smoke test.")
        return

    print("\nExecuting diagnostic scrape probe on 'https://example.com'...")
    start_time = time.time()
    try:
        req = ScrapeRequest(url="https://example.com", only_main_content=True, timeout_seconds=15.0)
        res = await provider.scrape(req)
        latency_ms = int((time.time() - start_time) * 1000)

        print("\nSTATUS:             HEALTHY / SUCCESS")
        print(f"Latency:            {latency_ms} ms")
        print(f"URL Scraped:        {res.url}")
        print(f"Title:              {res.title}")
        print(f"Markdown Length:    {len(res.markdown)} chars")
        print(f"Sample Content:     {res.markdown[:120].strip()!r}")

    except Exception as e:
        print("\nSTATUS:             PROBE FAILED")
        print(f"Error:              {e}")


if __name__ == "__main__":
    asyncio.run(run_smoke_test())
