"""
TAYO Brevo (Sendinblue) Secondary Transactional Live Smoke Test Script
Master Engineering Directive V13.0
Safe diagnostic probe verifying Brevo API operational readiness.
NEVER prints or exposes API keys or secrets.
"""

import asyncio
import sys
import time
from pathlib import Path

# Add project root to sys.path
root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

import httpx
from dotenv import load_dotenv

load_dotenv(dotenv_path=root_dir / ".env")

from app.integrations.email.brevo import BrevoProvider


async def run_smoke_test():
    print("=" * 70)
    print("TAYO INTEGRATION SMOKE TEST: Brevo Secondary Email")
    print("=" * 70)

    provider = BrevoProvider()
    key_configured = provider.is_configured

    print("Provider:           brevo")
    print(f"Configured:         {'YES' if key_configured else 'NO (BREVO_API_KEY missing)'}")
    print(f"Cost Mode:          {provider.cost_mode.value}")

    if not key_configured:
        print("\nSTATUS:             NOT_CONFIGURED")
        print("To enable Brevo as secondary fallback:")
        print("  1. Create key at https://app.brevo.com/settings/keys/api")
        print("  2. Add BREVO_API_KEY=... to autocoldmailer/.env")
        print("  3. Re-run this smoke test.")
        return

    print("\nExecuting non-intrusive account readiness probe...")
    start_time = time.time()
    try:
        api_key = provider.api_key.strip()  # type: ignore[union-attr]
        headers = {"api-key": api_key}

        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get("https://api.brevo.com/v3/account", headers=headers)

        latency_ms = int((time.time() - start_time) * 1000)

        if resp.status_code == 200:
            data = resp.json()
            email = data.get("email", "unknown")
            print("\nSTATUS:             HEALTHY / SUCCESS")
            print(f"Latency:            {latency_ms} ms")
            print(f"Account:            {email}")
            print("Fallback Send:      READY")
        elif resp.status_code in [401, 403]:
            print("\nSTATUS:             AUTH_FAILED")
            print(f"Latency:            {latency_ms} ms")
            print(f"Error:              Invalid API Key: {resp.text[:150]}")
        else:
            print(f"\nSTATUS:             DEGRADED ({resp.status_code})")
            print(f"Response:           {resp.text[:150]}")

    except Exception as e:
        print("\nSTATUS:             PROBE FAILED")
        print(f"Error:              {e}")


if __name__ == "__main__":
    asyncio.run(run_smoke_test())
