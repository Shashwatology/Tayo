"""
TAYO PostHog Product Analytics Live Smoke Test Script
Master Engineering Directive V13.0
Safe diagnostic probe verifying PostHog connectivity without leaking sensitive data.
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

from app.integrations.analytics.base import AnalyticsEvent
from app.integrations.analytics.posthog import PostHogProvider


async def run_smoke_test():
    print("=" * 70)
    print("TAYO INTEGRATION SMOKE TEST: PostHog Product Analytics")
    print("=" * 70)

    provider = PostHogProvider()
    key_configured = provider.is_configured
    enabled = provider.is_enabled

    print("Provider:           posthog")
    print(f"Configured:         {'YES' if key_configured else 'NO (POSTHOG_API_KEY missing)'}")
    print(f"Enabled:            {'YES' if enabled else 'NO (POSTHOG_ENABLED=false)'}")
    print(f"Host:               {provider.host}")
    print(f"Cost Mode:          {provider.cost_mode.value}")

    if not key_configured:
        print("\nSTATUS:             NOT_CONFIGURED")
        print("To enable PostHog:")
        print("  1. Create project at https://posthog.com/")
        print("  2. Add POSTHOG_API_KEY=phc_... and POSTHOG_ENABLED=true to autocoldmailer/.env")
        print("  3. Re-run this smoke test.")
        return

    print("\nExecuting test event capture probe ('system_health_probe')...")
    start_time = time.time()
    try:
        ev = AnalyticsEvent(
            event_name="system_health_probe",
            distinct_id="tayo_test_probe_user",
            properties={
                "environment": "diagnostic_probe",
                "component": "integrations_test",
            },
        )
        ok = await provider.capture(ev)
        latency_ms = int((time.time() - start_time) * 1000)

        if ok:
            print("\nSTATUS:             HEALTHY / SUCCESS")
            print(f"Latency:            {latency_ms} ms")
            print("Capture Verified:   TRUE")
        else:
            print("\nSTATUS:             CAPTURE_FAILED")
            print(f"Latency:            {latency_ms} ms")

    except Exception as e:
        print("\nSTATUS:             PROBE FAILED")
        print(f"Error:              {e}")


if __name__ == "__main__":
    asyncio.run(run_smoke_test())
