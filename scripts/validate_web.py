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
    "chromatic tuner panel": "function musicTunerPanel()",
    "pitch detection": "function musicTunerDetectPitch(",
    "tuner shortcut": "data-open-tuner",
    "tuner microphone access": "navigator.mediaDevices?.getUserMedia",
    "tuner shortcut click handler": "musicTunerPanel();return",
    "local songbook": "STORE.musicSongs",
    "full-screen song performance": "function musicStudioPlayer(",
    "song audio persistence": 'indexedDB.open("hamahang_music_library_v1"',
    "full lyrics stream": 'class="ms-flow-stage"',
    "automatic lyric flow index": "function musicStudioFlowIndexAtTime(",
    "automatic vertical scrolling": "function musicStudioHighlightFullLyrics(",
    "lyrics text-file input": 'id="musicStudioLyricsFile"',
    "lyrics paste field": 'id="musicSongLyrics"',
    "audio file input": 'id="musicStudioAudioFile"',
    "instrumental chord-only rows": "ms-instrumental-line",
    "chord-only timeline weighting": "Math.max(2,chords*1.8)",
    "chord event timing": "function musicStudioChordEvents(",
    "audio playback speed": 'id="msSpeed"',
    "first-use editor guide": 'class="ms-first-use-guide"',
    "automatic lyric line numbering": "function musicStudioRefreshNumberedLyrics(",
    "one-tap line-end synchronization": "function musicStudioRecordLineEnd(",
    "persistent line synchronization": "lineStartTimes:Array.isArray(song.lineStartTimes)",
    "saved calibration completion": "lineSyncComplete:!!song.lineSyncComplete",
    "saved tap times override legacy lyric times": "tap times take precedence",
    "tap anchors sorted by text line": '.sort((a,b)=>a.index-b.index)',
    "tap-to-sync lyric rows": 'role="button" tabindex="0"',
})

missing = [label for label, token in required.items() if token not in source]
if missing:
    raise SystemExit("ERROR: missing required feature(s): " + ", ".join(missing))


# The music artwork places Home and Profile at opposite ends of the transparent hit grid.
music_nav = re.search(r'<div class="dj-bottom-nav"[^>]*>([\s\S]*?)</div>', source)
expected_music_nav = ["profile", "categories", "favorites", "requests", "home"]
actual_music_nav = re.findall(r'data-dj-nav="([^"]+)"', music_nav.group(1)) if music_nav else []
expected_music_nav_labels = [
    ("profile", "پروفایل"), ("categories", "دسته‌بندی"),
    ("favorites", "علاقه‌مندی‌ها"), ("requests", "رزروها"), ("home", "خانه"),
]
actual_music_nav_labels = re.findall(r'data-dj-nav="([^"]+)" aria-label="([^"]+)"', music_nav.group(1)) if music_nav else []
if actual_music_nav != expected_music_nav or actual_music_nav_labels != expected_music_nav_labels:
    raise SystemExit("ERROR: music bottom-navigation actions/labels do not match the artwork hit areas")

# The native WebView must request Android microphone permission and grant the audio-capture resource.
manifest_path = ROOT / "android" / "app" / "src" / "main" / "AndroidManifest.xml"
activity_path = ROOT / "android" / "app" / "src" / "main" / "java" / "com" / "hamahang" / "app" / "MainActivity.java"
manifest_source = manifest_path.read_text(encoding="utf-8")
activity_source = activity_path.read_text(encoding="utf-8")
if 'android.permission.RECORD_AUDIO' not in manifest_source:
    raise SystemExit("ERROR: Android manifest is missing microphone permission")
if 'PermissionRequest.RESOURCE_AUDIO_CAPTURE' not in activity_source or 'Manifest.permission.RECORD_AUDIO' not in activity_source:
    raise SystemExit("ERROR: Android WebView microphone permission bridge is missing")


# Music songbook: local audio, lyric timing, chord diagrams and instrumental analysis.
music_studio_checks = {
    "songbook shortcut": "data-open-song-studio",
    "song editor": "function musicStudioEditor(",
    "lyric chord markup": "musicStudioRenderLyricLine(",
    "instrumental sections": "function musicStudioParseSections(",
    "audio playback speed": 'id="msSpeed"',
    "audio chord suggestions": "function musicStudioDetectRegisteredChord(",
}
missing_music_studio = [label for label, token in music_studio_checks.items() if token not in source]
if missing_music_studio:
    raise SystemExit("ERROR: incomplete music songbook feature(s): " + ", ".join(missing_music_studio))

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
