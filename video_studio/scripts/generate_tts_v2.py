#!/usr/bin/env python3
"""
Synthesize MiniMax TTS voiceover clips for TinyRenderer Demo Video v2 (speech-2.6-turbo / podcast_girl)
with content-hash caching, rate-limit retries, automatic speed fit inside each shot's maxFrames window,
and --dry-run validation without requiring an API key.

Usage:
  MINIMAX_API_KEY="your_key" .venv/bin/python3 video_studio/scripts/generate_tts_v2.py
  .venv/bin/python3 video_studio/scripts/generate_tts_v2.py --dry-run
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List

VS_ROOT = Path(__file__).resolve().parent.parent
TIMELINE_PATH = VS_ROOT / "src" / "v2" / "timeline.json"
NARRATION_PATH = VS_ROOT / "src" / "v2" / "narration.json"
AUDIO_CFG_PATH = VS_ROOT / "src" / "v2" / "audioConfig.ts"
TTS_DIR = VS_ROOT / "public" / "audio" / "tts"
MANIFEST_PATH = TTS_DIR / "tts_manifest.json"
SCORE_SCRIPT = VS_ROOT / "scripts" / "generate_score_v2.py"

API_URL = "https://api.minimax.cn/v1/t2a_v2"
FPS = 30.0
MAX_AUTO_SPEED = 1.22


def estimate_duration_ms(text: str, speed: float) -> int:
    """Rough speech duration estimator for --dry-run timing margin checks."""
    cn_chars = sum(1 for ch in text if "\u4e00" <= ch <= "\u9fff")
    ascii_tokens = sum(1 for ch in text if ch.isalnum() and ch.isascii())
    punct_pauses = sum(1 for ch in text if ch in "，。！？、：；—…")
    sec = (cn_chars * 0.215 + ascii_tokens * 0.14 + punct_pauses * 0.16) / max(0.5, speed) + 0.25
    return int(round(sec * 1000))


def probe_duration_ms(mp3_path: Path) -> int:
    ffmpeg_bin = os.environ.get("FFMPEG_BIN") or shutil.which("ffmpeg") or "ffmpeg"
    proc = subprocess.run(
        [ffmpeg_bin, "-i", str(mp3_path)],
        capture_output=True,
        text=True,
    )
    for line in proc.stderr.splitlines():
        if "Duration:" in line:
            part = line.split("Duration:", 1)[1].split(",", 1)[0].strip()
            h, m, s = part.split(":")
            return int(round((int(h) * 3600 + int(m) * 60 + float(s)) * 1000))
    return 0


def call_minimax_tts(api_key: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        API_URL,
        data=body,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="ignore")
            if exc.code in (429, 500, 502, 503, 504) and attempt < 3:
                wait = 2.0 * (2 ** attempt)
                print(f"  HTTP {exc.code}, retrying in {wait:.1f}s...", file=sys.stderr)
                time.sleep(wait)
                continue
            raise RuntimeError(f"MiniMax HTTP {exc.code}: {err_body[:300]}") from exc

        base_resp = data.get("base_resp") or {}
        code = base_resp.get("status_code", -1)
        if code == 0:
            return data
        if code in (1002, 1039) and attempt < 3:
            wait = 2.5 * (2 ** attempt)
            print(f"  Rate limit (code={code}), retrying in {wait:.1f}s...", file=sys.stderr)
            time.sleep(wait)
            continue
        raise RuntimeError(f"MiniMax API error code={code}: {base_resp.get('status_msg')}")

    raise RuntimeError("Exceeded retry limit for MiniMax TTS request")


def compute_cue_hash(narration: Dict[str, Any], cue: Dict[str, Any], speed: float) -> str:
    canonical = json.dumps(
        {
            "model": narration["model"],
            "voice_id": narration["voice_id"],
            "speed": round(speed, 3),
            "text": cue["text"],
            "pronunciation_dict": narration.get("pronunciation_dict", {}),
            "audio_setting": narration.get("audio_setting", {}),
            "language_boost": narration.get("language_boost", "Chinese"),
            "text_normalization_mode": narration.get("text_normalization_mode", "quality"),
        },
        ensure_ascii=False,
        sort_keys=True,
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:16]


def build_payload(narration: Dict[str, Any], cue: Dict[str, Any], speed: float) -> Dict[str, Any]:
    return {
        "model": narration["model"],
        "text": cue["text"],
        "stream": False,
        "voice_setting": {
            "voice_id": narration["voice_id"],
            "speed": round(speed, 2),
            "vol": 1.0,
            "pitch": 0,
        },
        "audio_setting": narration["audio_setting"],
        "pronunciation_dict": narration.get("pronunciation_dict", {}),
        "language_boost": narration.get("language_boost", "Chinese"),
        "text_normalization_mode": narration.get("text_normalization_mode", "quality"),
        "output_format": "hex",
        "subtitle_enable": False,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Synthesize MiniMax TTS voiceovers for TinyRenderer v2.")
    parser.add_argument("--dry-run", action="store_true", help="Validate cues, payload & timings without calling API.")
    parser.add_argument("--force", action="store_true", help="Ignore cached hashes and re-synthesize all cues.")
    args = parser.parse_args()

    narration = json.loads(NARRATION_PATH.read_text(encoding="utf-8"))
    timeline = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    shot_map = {s["id"]: s for s in timeline["shots"]}
    cues: List[Dict[str, Any]] = narration["cues"]
    default_speed = float(narration.get("default_speed", 1.04))

    total_chars = sum(len(c["text"]) for c in cues)
    print(f"Loaded {len(cues)} narration cues ({total_chars} characters total) | model={narration['model']} | voice={narration['voice_id']}")

    # Validate shot alignment and dry-run margins
    overruns = []
    for cue in cues:
        sid = cue["shotId"]
        if sid not in shot_map:
            raise SystemExit(f"Invalid shotId in narration.json: {sid}")
        shot = shot_map[sid]
        if cue["offsetFrame"] + cue["maxFrames"] > shot["dur"]:
            raise SystemExit(
                f"Cue {cue['cueId']} exceeds shot {sid} duration: "
                f"{cue['offsetFrame']}+{cue['maxFrames']} > {shot['dur']}"
            )
        win_ms = int(round((cue["maxFrames"] / FPS) * 1000))
        est_ms = estimate_duration_ms(cue["text"], default_speed)
        if est_ms > win_ms - 150:
            overruns.append((cue["cueId"], est_ms, win_ms))

    if args.dry_run:
        print("\n--- DRY RUN TIMING REPORT ---")
        for cue in cues:
            win_ms = int(round((cue["maxFrames"] / FPS) * 1000))
            est_ms = estimate_duration_ms(cue["text"], default_speed)
            flag = " [TIGHT]" if est_ms > win_ms - 150 else ""
            print(f"  {cue['cueId']:<12} shot={cue['shotId']:<14} off={cue['offsetFrame']:>3} win={win_ms:>5}ms est={est_ms:>5}ms{flag}")
        # Also test building real payload JSON for first cue
        sample_payload = build_payload(narration, cues[0], default_speed)
        assert sample_payload["model"] == "speech-2.6-turbo"
        assert sample_payload["voice_setting"]["voice_id"].lower() == "podcast_girl"
        print(f"\nPayload schema valid ({len(cues)} cues, {total_chars} chars). Ready for MINIMAX_API_KEY.")
        if overruns:
            print(f"Note: {len(overruns)} cue(s) have tight estimate (auto-speed will tune after actual synthesis): {overruns}")
        return

    api_key = os.environ.get("MINIMAX_API_KEY", "").strip()
    if not api_key:
        raise SystemExit(
            "MINIMAX_API_KEY environment variable is missing. Run with:\n"
            '  MINIMAX_API_KEY="..." .venv/bin/python3 video_studio/scripts/generate_tts_v2.py'
        )

    TTS_DIR.mkdir(parents=True, exist_ok=True)
    old_manifest: Dict[str, Any] = {}
    if MANIFEST_PATH.exists():
        try:
            old_manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8")).get("cues", {})
        except Exception:
            old_manifest = {}

    manifest_cues: Dict[str, Any] = {}
    synthesized_count = 0
    cached_count = 0

    for idx, cue in enumerate(cues, start=1):
        cid = cue["cueId"]
        mp3_path = TTS_DIR / f"{cid}.mp3"
        prev = old_manifest.get(cid)
        cached_speed = float(prev.get("speed", default_speed)) if prev else default_speed
        cached_hash = compute_cue_hash(narration, cue, cached_speed)
        if (not args.force) and prev and prev.get("hash") == cached_hash and mp3_path.exists():
            speed = cached_speed
            h = cached_hash
        else:
            speed = float(cue.get("speed", default_speed))
            h = compute_cue_hash(narration, cue, speed)

        if (not args.force) and prev and prev.get("hash") == h and mp3_path.exists():
            dur_ms = int(prev.get("durationMs") or probe_duration_ms(mp3_path))
            manifest_cues[cid] = {
                **prev,
                "shotId": cue["shotId"],
                "offsetFrame": cue["offsetFrame"],
                "maxFrames": cue["maxFrames"],
                "durationMs": dur_ms,
            }
            cached_count += 1
            print(f"[{idx:02d}/{len(cues)}] {cid} (cached, {dur_ms} ms)")
            continue

        payload = build_payload(narration, cue, speed)
        resp = call_minimax_tts(api_key, payload)
        hex_audio = (resp.get("data") or {}).get("audio", "")
        if not hex_audio:
            raise RuntimeError(f"Empty audio payload returned for {cid}")
        mp3_path.write_bytes(bytes.fromhex(hex_audio))

        extra = resp.get("extra_info") or {}
        dur_ms = int(extra.get("audio_length") or probe_duration_ms(mp3_path))
        limit_ms = int(round((cue["maxFrames"] / FPS) * 1000)) - 150

        # Auto-speed fit once if speech exceeds shot sub-window
        if dur_ms > limit_ms and limit_ms > 0:
            needed_speed = min(MAX_AUTO_SPEED, round(speed * (dur_ms / limit_ms) * 1.03, 2))
            if needed_speed > speed + 0.01:
                print(f"  {cid}: {dur_ms}ms > {limit_ms}ms limit, re-synthesizing at speed={needed_speed}...")
                speed = needed_speed
                h = compute_cue_hash(narration, cue, speed)
                resp2 = call_minimax_tts(api_key, build_payload(narration, cue, speed))
                hex2 = (resp2.get("data") or {}).get("audio", "")
                if hex2:
                    mp3_path.write_bytes(bytes.fromhex(hex2))
                    extra2 = resp2.get("extra_info") or {}
                    dur_ms = int(extra2.get("audio_length") or probe_duration_ms(mp3_path))

        synthesized_count += 1
        manifest_cues[cid] = {
            "cueId": cid,
            "shotId": cue["shotId"],
            "offsetFrame": cue["offsetFrame"],
            "maxFrames": cue["maxFrames"],
            "speed": speed,
            "hash": h,
            "durationMs": dur_ms,
            "file": f"audio/tts/{cid}.mp3",
            "text": cue["text"],
        }
        print(f"[{idx:02d}/{len(cues)}] {cid} -> {dur_ms} ms (window {int(cue['maxFrames']/FPS*1000)} ms, speed={speed})")

    manifest = {
        "model": narration["model"],
        "voice_id": narration["voice_id"],
        "totalChars": total_chars,
        "cues": manifest_cues,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nTTS synthesis complete: {synthesized_count} synthesized, {cached_count} cached -> {MANIFEST_PATH}")

    # Mix soundtrack with sidechain ducking and switch Remotion audio config
    subprocess.run([sys.executable, str(SCORE_SCRIPT), "--with-tts"], check=True)
    AUDIO_CFG_PATH.write_text("export const V2_AUDIO_FILE = 'audio/soundtrack_v2_voiced.wav';\n", encoding="utf-8")
    print(f"Updated {AUDIO_CFG_PATH} -> audio/soundtrack_v2_voiced.wav")


if __name__ == "__main__":
    main()
