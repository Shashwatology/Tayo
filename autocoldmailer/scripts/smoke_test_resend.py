"""
TAYO Resend Transactional Email Live Smoke Test Script
Master Engineering Directive V13.0
Safe diagnostic probe verifying Resend API key and account readiness.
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

from app.integrations.email.resend import ResendProvider


async def run_smoke_test():
    print("=" * 70)
    print("TAYO INTEGRATION SMOKE TEST: Resend Transactional Email")
    print("=" * 70)

    provider = ResendProvider()
    key_configured = provider.is_configured

    print("Provider:           resend")
    print(f"Configured:         {'YES' if key_configured else 'NO (RESEND_API_KEY missing)'}")
    print(f"From Address:       {provider.default_from_email}")
    print(f"Cost Mode:          {provider.cost_mode.value}")

    if not key_configured:
        print("\nSTATUS:             NOT_CONFIGURED")
        print("To enable Resend:")
        print("  1. Create key at https://resend.com/api-keys")
        print("  2. Add RESEND_API_KEY=re_... to autocoldmailer/.env")
        print("  3. Re-run this smoke test.")
        return

    print("\nExecuting non-intrusive authentication and account probe...")
    start_time = time.time()
    try:
        api_key = provider.api_key.strip()  # type: ignore[union-attr]
        headers = {"Authorization": f"Bearer {api_key}"}

        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get("https://api.resend.com/api-keys", headers=headers)

        latency_ms = int((time.time() - start_time) * 1000)

        if resp.status_code == 200:
            data = resp.json()
            keys_list = data.get("data", [])
            print("\nSTATUS:             HEALTHY / SUCCESS")
            print(f"Latency:            {latency_ms} ms")
            print(f"HTTP Status:        {resp.status_code}")
            print(f"API Key Valid:      TRUE ({len(keys_list)} key(s) in account)")
            print("Transactional Send: READY")
        elif resp.status_code in [401, 403]:
            print("\nSTATUS:             AUTH_FAILED")
            print(f"Latency:            {latency_ms} ms")
            print(f"HTTP Status:        {resp.status_code}")
            print(f"Error:              Invalid API Key: {resp.text[:150]}")
        else:
            print(f"\nSTATUS:             DEGRADED ({resp.status_code})")
            print(f"Response:           {resp.text[:150]}")

    except Exception as e:
        print("\nSTATUS:             PROBE FAILED")
        print(f"Error:              {e}")


if __name__ == "__main__":
    asyncio.run(run_smoke_test())
