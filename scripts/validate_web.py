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

# Guard the image assignments and special navigation that previously regressed.
image_routes = {
    "original home artwork": '<img src="assets/home-main.jpg"',
    "male salon category 13 preview image": '"آرایشگاه مردانه":"assets/arayeshgahemardane.png"',
    "male salon detail image with service choices": 'name:"آرایشگاه مردانه",emoji:"💈",desc:"خدمات پیرایش، اصلاح و آراستگی آقایان",image:"assets/barber-men.png"',
    "dance category preview image": '"کلاس رقص":"assets/raqs-services.png"',
    "dance detail image": 'name:"کلاس رقص",emoji:"💃",desc:"آموزش رقص انفرادی، دونفره و گروهی",image:"assets/raqs.jpg"',
    "male page hides the extra generic purple bar": ':not(.male-salon-page)',
}
missing_routes = [label for label, token in image_routes.items() if token not in source]
if missing_routes:
    raise SystemExit("ERROR: incorrect or missing image/navigation route(s): " + ", ".join(missing_routes))

if 'background-image:url("assets/arayeshgahemardane.png")' in source:
    raise SystemExit("ERROR: male salon artwork must not replace the original icon on the home screen")

if 'name:"آرایش و زیبایی"' in source:
    raise SystemExit('ERROR: duplicate "آرایش و زیبایی" category must remain consolidated under "آرایشگاه زنانه"')

male_nav = re.search(r'<div class="male-salon-bottom-nav"[^>]*>([\s\S]*?)</div>', source)
expected_male_nav = ["profile", "requests", "favorites", "categories", "home"]
actual_male_nav = re.findall(r'data-nav="([^"]+)"', male_nav.group(1)) if male_nav else []
if actual_male_nav != expected_male_nav:
    raise SystemExit("ERROR: male salon bottom-navigation actions are out of position")


# The male salon must use one shared entry screen from home and category 13.
male_entry_requirements = {
    "male entry preview image": 'const imagePath=maleSalon?"assets/arayeshgahemardane.png":c.image;',
    "male services image": 'img.src="assets/barber-men.png"',
    "male entry services action": 'data-male-entry-action="services"',
    "male entry back action": 'data-male-entry-action="back"',
    "male entry booking action": 'data-male-entry-action="booking"',
    "male entry-to-services transition": "function showMaleSalonServices()",
    "male services-to-entry back transition": "function showMaleSalonEntry()",
}
missing_male_entry = [label for label, token in male_entry_requirements.items() if token not in source]
if missing_male_entry:
    raise SystemExit("ERROR: male salon entry flow is incomplete: " + ", ".join(missing_male_entry))

if 'if(currentCategory?.name==="آرایشگاه مردانه"&&detail.classList.contains("male-salon-entry-page"))showMaleSalonServices();' not in source:
    raise SystemExit("ERROR: tapping the male salon preview image must open the services screen")

if "pointer-events:none;" not in source[source.find(".male-salon-entry-page .detail-shade{"):source.find(".male-salon-entry-page .detail-shade{") + 240]:
    raise SystemExit("ERROR: the preview shade must not block taps on the male salon image")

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
print(f"OK: {len(asset_refs)} local asset reference(s) exist")
