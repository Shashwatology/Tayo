"""
TAYO Real Live Web Source Validation Script
Executes live HTTP requests to official public sources with SSRF defense,
recording full latency, status, headers, and parsing metrics.
Architecture: Master Engineering Directive V7.0
"""

import asyncio
import hashlib
import json
import logging
import sys
from pathlib import Path

# Add project root to sys.path
root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

from app.sources.fellowship_portal import FellowshipPortalAdapter  # noqa: E402
from app.sources.university_lab import UniversityLabAdapter  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("tayo.live_sources_test")


async def test_live_source(adapter, target_url: str):
    print(f"\n{'='*70}")
    print(f"PROBING LIVE SOURCE: {adapter.name}")
    print(f"Target URL: {target_url}")
    print(f"{'='*70}")

    result = await adapter.fetch(target_url)

    # Calculate content hash and metrics
    content_hash = result.content_hash or (
        hashlib.sha256(result.content_text.encode("utf-8")).hexdigest() if result.content_text else "None"
    )
    response_size = len(result.content_text.encode("utf-8")) if result.content_text else 0

    print(f"  URL Requested     : {result.requested_url}")
    print(f"  Final URL         : {result.final_url}")
    print(f"  Timestamp         : {result.retrieved_at.isoformat()}")
    print(f"  HTTP Status       : {result.status_code}")
    print(f"  Content Type      : {result.content_type}")
    print(f"  Response Size     : {response_size:,} bytes")
    print(f"  Latency           : {result.elapsed_ms} ms")
    print(f"  Content SHA-256   : {content_hash}")
    print(f"  Fetch Status      : {result.status}")

    if result.error_message:
        print(f"  Fetch Error       : {result.error_message}")

    # Parse discovered candidates if fetch succeeded
    candidates = []
    if result.status == "SUCCESS" and result.content_text:
        try:
            candidates = await adapter.parse(result)
            print(f"  Candidates Found  : {len(candidates)}")
            for idx, c in enumerate(candidates[:3], start=1):
                print(f"    [{idx}] Title        : {c.title}")
                print(f"        Organization : {c.institution}")
                print(f"        URL          : {c.url}")
                print(f"        Evidence     : {len(c.evidence)} citation(s)")
                if c.deadline:
                    print(f"        Deadline     : {c.deadline}")
        except Exception as e:
            print(f"  Parser Exception  : {e}")
    else:
        print("  Candidates Found  : 0 (Fetch did not produce content)")

    return {
        "adapter_name": adapter.name,
        "requested_url": result.requested_url,
        "final_url": result.final_url,
        "retrieved_at": result.retrieved_at.isoformat(),
        "status_code": result.status_code,
        "content_type": result.content_type,
        "response_size_bytes": response_size,
        "latency_ms": result.elapsed_ms,
        "content_hash": content_hash,
        "fetch_status": result.status,
        "candidates_found": len(candidates),
        "candidates": [
            {
                "title": c.title,
                "institution": c.institution,
                "url": c.url,
                "deadline": str(c.deadline),
                "evidence_count": len(c.evidence),
            }
            for c in candidates
        ],
        "error": result.error_message,
    }


async def main():
    print("=" * 70)
    print("TAYO C11 REAL LIVE WEB SOURCE PROBE")
    print("Initiating direct HTTP requests through SSRF-Safe Client...")
    print("=" * 70)

    # 1. Stanford University Lab Adapter (Live site)
    stanford_adapter = UniversityLabAdapter()
    stanford_report = await test_live_source(
        stanford_adapter,
        "https://ai.stanford.edu/",
    )

    # 2. National Science Foundation REU Portal
    nsf_adapter = FellowshipPortalAdapter()
    nsf_report = await test_live_source(
        nsf_adapter,
        "https://new.nsf.gov/funding/opportunities/research-experiences-undergraduates-reu",
    )

    # Save live report artifact
    report_file = root_dir / "docs" / "LIVE_SOURCE_REPORT.json"
    with open(report_file, "w", encoding="utf-8") as f:
        json.dump([stanford_report, nsf_report], f, indent=2)

    print(f"\n[SUCCESS] Live source report persisted to: {report_file}")


if __name__ == "__main__":
    asyncio.run(main())
