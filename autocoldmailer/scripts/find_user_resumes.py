import os

target_dirs = [
    r"C:\Users\Shashwat Upadhyay\Desktop",
    r"C:\Users\Shashwat Upadhyay\Documents",
    r"C:\Users\Shashwat Upadhyay\Downloads",
    r"C:\Users\Shashwat Upadhyay\OneDrive",
]

keywords = ["resume", "cv", "shashwat"]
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
