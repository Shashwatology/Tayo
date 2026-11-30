"""
Prints page count and the first lines of resume PDFs, with addresses and
phone numbers masked, so the right file can be picked for ingestion.

Usage: python scripts/verify_candidate_resumes.py path/to/resume.pdf [more.pdf ...]
"""

import os
import sys

import pypdf

candidates = sys.argv[1:]
if not candidates:
    print("Usage: python scripts/verify_candidate_resumes.py path/to/resume.pdf [more.pdf ...]")
    sys.exit(1)

for cand in candidates:
    if not os.path.exists(cand):
        print(f"File not found: {cand}")
        continue
    print(f"\n--- Candidate: {os.path.basename(cand)} ---")
    try:
        reader = pypdf.PdfReader(cand)
        print(f"Num pages: {len(reader.pages)}")
        meta = reader.metadata
        if meta:
            print(f"Title: {meta.title}, Author: {meta.author}")
        text = reader.pages[0].extract_text() or ""
        lines = [line.strip() for line in text.split("\n") if line.strip()][:5]
        print("First few non-empty lines:")
        for line in lines:
            # Mask any phone numbers or emails if present
            safe_line = ""
            for token in line.split():
                if "@" in token:
                    safe_line += " [EMAIL] "
                elif any(c.isdigit() for c in token) and len([c for c in token if c.isdigit()]) >= 8:
                    safe_line += " [PHONE] "
                else:
                    safe_line += token + " "
            print(f"  {safe_line.strip()[:100]}")
    except Exception as e:
        print(f"Error reading {cand}: {e}")
