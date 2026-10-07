"""
TAYO Groq Live Smoke Test Script
Master Engineering Directive V12.0
Safe diagnostic probe verifying Groq LPU low-latency inference operational readiness.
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

from app.ai.groq import GroqProvider
from app.ai.schemas import GenerationRequest, PromptMessage


async def run_smoke_test():
    print("=" * 70)
    print("TAYO AI SMOKE TEST: Groq Ultra-Low-Latency LPU")
    print("=" * 70)

    provider = GroqProvider()
    key_configured = provider.is_configured

    print("Provider:           groq")
    print(f"Target Model:       {provider.default_model}")
    print(f"Configured:         {'YES' if key_configured else 'NO (GROQ_API_KEY missing)'}")

    if not key_configured:
        print("\nSTATUS: NOT_CONFIGURED")
        print("To enable Groq:")
        print("  1. Create a free account at https://console.groq.com/")
        print("  2. Generate a key and add GROQ_API_KEY=your_key_here to autocoldmailer/.env")
        print("  3. Groq includes a fast, generous free tier for Llama models.")
        return

    print("\nExecuting diagnostic probe...")
    start_time = time.time()
    try:
        req = GenerationRequest(
            messages=[PromptMessage(role="user", content="Ping. Reply with: PONG")],
            max_tokens=10,
            temperature=0.0,
        )
        resp = await provider.generate(req)
        latency_ms = int((time.time() - start_time) * 1000)

        print("\nSTATUS:             HEALTHY / SUCCESS")
        print(f"Response:           {resp.content.strip()!r}")
        print(f"Latency:            {latency_ms} ms")
        print(f"Tokens In:          {resp.usage.tokens_in}")
        print(f"Tokens Out:         {resp.usage.tokens_out}")
        print(f"Cost Mode:          {resp.cost_mode}")
        print(f"Data Destination:   {resp.data_destination}")
        print(f"Data Leaves Local:  {resp.data_leaves_machine}")
        if provider.last_rate_limit_headers:
            print("Rate Limit Headers:", provider.last_rate_limit_headers)
    except Exception as e:
        print("\nSTATUS:             PROBE FAILED")
        print(f"Error:              {e}")


if __name__ == "__main__":
    asyncio.run(run_smoke_test())
