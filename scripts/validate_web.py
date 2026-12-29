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
required.update({
    "free-services landing page": "function freeServicesPanel(category=currentCategory)",
    "blogger directory": "function bloggerDirectoryPanel",
    "blogger registration": "function bloggerRegistrationPanel",
    "Meeting Rap visual gallery": "function meetingRapPanel",
    "Meeting Rap services panel": "function meetingRapServicesPanel",
    "Jalali calendar": "function calendarJalaliToIso",
    "on-device chromatic tuner": "function musicTunerPanel",
    "full-screen Salam Blogger panel": "free-services-fullscreen",
    "full-screen Meeting Rap panel": "meeting-rap-fullscreen",
    "music studio script": '<script src="assets/music-studio.js" defer></script>',
    "category image fallback": '||c.image||"assets/home-main.jpg"',
    "dedicated hiking category": 'name:"کوهنوردی و طبیعت‌گردی"',
    "Android-responsive account panel": "#featurePanel.account-panel",
    "Meeting Rap previous-page arrow": 'data-rap-page="-1"',
    "Meeting Rap next-page arrow": 'data-rap-page="1"',
})
missing = [label for label, token in required.items() if token not in source]
if missing:
    raise SystemExit("ERROR: missing required feature(s): " + ", ".join(missing))

# Keep the three requested artworks and their page routes from silently regressing.
artwork_routes = {
    "Salam Blogger poster": "assets/salam-blogger.webp",
    "Meeting Rap entrance poster": "assets/meeting-rap-entry.webp",
    "Meeting Rap studio artwork": "assets/meeting-rap-studio.webp",
}
missing_artwork = [label for label, path in artwork_routes.items() if path not in source]
if missing_artwork:
    raise SystemExit("ERROR: missing artwork route(s): " + ", ".join(missing_artwork))
if source.count("function meetingRapPanel(){") != 1:
    raise SystemExit("ERROR: Meeting Rap gallery must have exactly one function definition")
if 'data-open-free-service="blogger"' not in source or 'data-open-free-service="rap"' not in source:
    raise SystemExit("ERROR: free-services page must expose both Meeting Rap and Salam Blogger")
if re.search(r'name:"[^"]+"[^}]*image:null', source):
    raise SystemExit("ERROR: a category page still has no assigned artwork")
if "assets/onboarding-03.jpg" not in source or "assets/rap-meeting.png" not in source or "assets/music-entry-fullscreen.png" not in source:
    raise SystemExit("ERROR: at least one visual fallback for a featured page is missing")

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

# Check the uploaded Salam Blogger poster is a real WebP, not merely a filename.
poster = ROOT / "assets" / "salam-blogger.webp"
poster_bytes = poster.read_bytes()
if len(poster_bytes) < 12 or poster_bytes[:4] != b"RIFF" or poster_bytes[8:12] != b"WEBP":
    raise SystemExit("ERROR: Salam Blogger poster is not a valid WebP image")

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
print(f"OK: {len(asset_refs)} local asset reference(s) exist")
