"""
Lists resume and CV files in the usual folders of whoever runs the script.
Nothing is read or copied: it prints file names and sizes only.

Extra folders or words to look for can be given in the environment:
    TAYO_RESUME_SEARCH_DIRS       folders, separated by the path separator (';' on Windows, ':' elsewhere)
    TAYO_RESUME_SEARCH_KEYWORDS   words, separated by commas (default: resume,cv)
"""

import os
from pathlib import Path

home = Path.home()
target_dirs = [str(home / name) for name in ("Desktop", "Documents", "Downloads", "OneDrive")]
target_dirs += [d for d in os.getenv("TAYO_RESUME_SEARCH_DIRS", "").split(os.pathsep) if d.strip()]

keywords = [k.strip().lower() for k in os.getenv("TAYO_RESUME_SEARCH_KEYWORDS", "resume,cv").split(",") if k.strip()]
valid_exts = {".pdf", ".docx", ".txt"}

found = []
for base_dir in target_dirs:
    if not os.path.exists(base_dir):
        continue
    for root, dirs, files in os.walk(base_dir):
        rel = os.path.relpath(root, base_dir)
        depth = 0 if rel == "." else len(rel.split(os.sep))
        if depth > 2:
            dirs.clear()
            continue
        for file in files:
            nl = file.lower()
            _, ext = os.path.splitext(nl)
            if ext in valid_exts and any(kw in nl for kw in keywords):
                fp = os.path.join(root, file)
                try:
                    found.append((fp, os.path.getsize(fp), os.path.getmtime(fp)))
                except Exception:
                    pass

found.sort(key=lambda x: x[2], reverse=True)
print(f"Total matching files found: {len(found)}")
for fp, sz, _mt in found[:30]:
    clean_name = fp.encode('ascii', errors='replace').decode('ascii')
    print(f"{sz:8d} bytes | {clean_name}")
