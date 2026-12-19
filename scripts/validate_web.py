#!/usr/bin/env python3
"""Validate the bundled Hamahang HTML, JavaScript and local asset references."""
from pathlib import Path
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / "index.html"
if not HTML.is_file():
    raise SystemExit("ERROR: index.html is missing")
source = HTML.read_text(encoding="utf-8")

# Required core capabilities must remain present in the merged source.
required = {
    "service catalogue": "function servicePanel",
    "request form": "function bookingForm",
    "favorites": "function toggleFavorite",
    "search": "function searchPanel",
    "profile and account": "function accountPanel",
    "encrypted local backup": "HAMAHANG_LOCAL_BACKUP_V2",
    "ZXing reader": "function createZXingReader",
    "rear-camera preference": "facingMode:{ideal:\"environment\"}",
    "Android back handler": "window.hamahangHandleBack=function",
    "left/right hand choice": "data-scan-hand",
    "native Android backup export": "HamahangNative.saveBackup",
    "legacy local-data migration": "window.hamahangImportLegacyStorage=function",
}
missing = [label for label, token in required.items() if token not in source]
if missing:
    raise SystemExit("ERROR: missing required feature(s): " + ", ".join(missing))

gallery_assignments = {
    "page 1 — تالار و باغ": '"تالار و باغ":"assets/7.webp"',
    "page 6 — موسیقی و دی‌جی": '"موسیقی، خواننده و دی‌جی":"assets/6.jpg"',
    "page 14 — آرایشگاه مردانه": '"آرایشگاه مردانه":"assets/barber-men.png"',
    "page 16 — کنسرت و رویدادهای هنری": '"کنسرت و رویدادهای هنری":"assets/dj.jpg"',
}
missing_gallery = [page for page, token in gallery_assignments.items() if token not in source]
if missing_gallery:
    raise SystemExit("ERROR: missing category gallery image mapping(s): " + ", ".join(missing_gallery))

if 'data-category="آرایشگاه مردانه"' not in source:
    raise SystemExit("ERROR: male salon home tile is missing")

# Check that scripts and referenced static assets are packaged.
script_tags = list(re.finditer(r"<script\b([^>]*)>([\s\S]*?)</script\s*>", source, re.I))
inline_scripts = []
for match in script_tags:
    attrs, body = match.group(1), match.group(2)
    src_match = re.search(r"\bsrc=[\"']([^\"']+)[\"']", attrs, re.I)
    if src_match:
        src = src_match.group(1)
        if not (ROOT / src).is_file():
            raise SystemExit(f"ERROR: missing script asset: {src}")
    elif body.strip():
        inline_scripts.append(body)
if not inline_scripts:
    raise SystemExit("ERROR: no inline application script found")

# Check common local references in markup and inline styles.
asset_refs = set(re.findall(r"assets/[A-Za-z0-9._/-]+", source))
for asset in sorted(asset_refs):
    if not (ROOT / asset).is_file():
        raise SystemExit(f"ERROR: missing referenced asset: {asset}")

# Node syntax check on each inline script without changing the shipped HTML.
with tempfile.TemporaryDirectory() as temp_dir:
    for index, body in enumerate(inline_scripts, start=1):
        js_file = Path(temp_dir) / f"inline-{index}.js"
        js_file.write_text(body, encoding="utf-8")
        result = subprocess.run(["node", "--check", str(js_file)], text=True, capture_output=True)
        if result.returncode:
            sys.stderr.write(result.stdout + result.stderr)
            raise SystemExit(f"ERROR: JavaScript syntax check failed in inline script {index}")

print("OK: required features are present")
print(f"OK: {len(inline_scripts)} inline script(s) passed Node.js syntax checks")

# The source index and the Android WebView entry point must stay in sync.
ANDROID_ASSETS = ROOT / "android" / "app" / "src" / "main" / "assets"
ANDROID_HTML = ANDROID_ASSETS / "index.html"
if ANDROID_HTML.is_file() and ANDROID_HTML.read_text(encoding="utf-8") != source:
    raise SystemExit("ERROR: Android WebView index.html is out of sync with the root index.html")

# Key category-gallery images must also be present in the committed Android asset bundle.
ANDROID_IMAGE_DIR = ANDROID_ASSETS / "assets"
for filename in ("7.webp", "6.jpg", "barber-men.png", "dj.jpg"):
    if not (ANDROID_IMAGE_DIR / filename).is_file():
        raise SystemExit(f"ERROR: missing Android gallery image: assets/{filename}")

print(f"OK: {len(asset_refs)} local asset reference(s) exist")
