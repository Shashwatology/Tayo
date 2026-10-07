import os

import pypdf

candidates = [
    r"C:\Users\Shashwat Upadhyay\Downloads\Shashwat_research_resume (2).pdf",
    r"C:\Users\Shashwat Upadhyay\Downloads\Shashwat_s_Resume (1) (1).pdf",
    r"C:\Users\Shashwat Upadhyay\Downloads\Shashwat_SDE_Resume.pdf",
    r"C:\Users\Shashwat Upadhyay\Downloads\research resume.pdf"
]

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
