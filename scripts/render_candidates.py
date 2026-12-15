#!/usr/bin/env python3
"""
Render preview suites (shaded, wireframe_overlay, normal, depth, plus ablation)
for all normalized candidate models in assets/processed/ and assemble a labeled
comparison overview sheet at screenshots/phase1_candidates/candidates_overview.png.
"""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path
from typing import Dict, List

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parent.parent
CLI = ROOT / "build" / "tinyrenderer_cli"
MANIFEST = ROOT / "assets" / "original" / "manifest.json"
OUT_DIR = ROOT / "screenshots" / "phase1_candidates"


ORBIT_OVERRIDES: Dict[str, str] = {
    "damaged_helmet": "24,10,2.75",
    "apollo_lm": "32,18,2.95",
    "astronaut": "25,10,2.85",
    "boombox": "28,12,2.75",
}


def run_cli(args: List[str]) -> Dict[str, str]:
    cmd = [str(CLI)] + args
    proc = subprocess.run(cmd, cwd=str(ROOT), capture_output=True, text=True, check=True)
    line = proc.stdout.strip().splitlines()[-1] if proc.stdout.strip() else ""
    print(line)
    parsed: Dict[str, str] = {}
    for m in re.finditer(r"(\w+)=([^\s|]+)", line):
        parsed[m.group(1)] = m.group(2)
    return parsed


def load_font(size: int) -> ImageFont.ImageFont:
    candidates = [
        "/System/Library/Fonts/Helvetica.ttc",
        "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/Library/Fonts/Arial.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size=size)
            except Exception:
                pass
    return ImageFont.load_default()


def build_overview(rows_meta: List[Dict[str, str]]) -> Path:
    tile_w, tile_h = 460, 460
    left_pad = 24
    col_gap = 16
    row_header_h = 42
    row_gap = 20
    top_banner_h = 64

    cols = ["Shaded (Blinn-Phong + TBN)", "Wireframe Overlay", "Normal View", "Linear Depth"]
    width = left_pad * 2 + 4 * tile_w + 3 * col_gap
    height = top_banner_h + len(rows_meta) * (row_header_h + tile_h + row_gap) + 16

    canvas = Image.new("RGB", (width, height), (17, 20, 27))
    draw = ImageDraw.Draw(canvas)
    title_font = load_font(24)
    sub_font = load_font(16)
    col_font = load_font(15)

    draw.text(
        (left_pad, 16),
        "TinyRenderer Phase 1 - Candidate Assets Visual Tryout (Pure CPU C++17 Rasterizer)",
        fill=(240, 244, 250),
        font=title_font,
    )

    y = top_banner_h
    for row in rows_meta:
        key = row["key"]
        header_txt = (
            f"{row['display_name']}  |  tris={row['tris_in']}  verts={row['verts']}  "
            f"|  shaded_time={row['time_ms']} ms (800x800, 2x SSAA)"
        )
        draw.text((left_pad, y + 8), header_txt, fill=(130, 210, 255), font=sub_font)
        y += row_header_h

        img_paths = [
            OUT_DIR / f"{key}_shaded.png",
            OUT_DIR / f"{key}_wireframe.png",
            OUT_DIR / f"{key}_normal.png",
            OUT_DIR / f"{key}_depth.png",
        ]
        for ci, p in enumerate(img_paths):
            x = left_pad + ci * (tile_w + col_gap)
            tile = Image.open(p).convert("RGB").resize((tile_w, tile_h), Image.Resampling.LANCZOS)
            canvas.paste(tile, (x, y))
            draw.rectangle([x, y, x + tile_w - 1, y + tile_h - 1], outline=(52, 60, 76), width=1)
            draw.rectangle([x, y, x + 230, y + 26], fill=(15, 18, 25))
            draw.text((x + 8, y + 5), cols[ci], fill=(225, 232, 242), font=col_font)
        y += tile_h + row_gap

    out_path = OUT_DIR / "candidates_overview.png"
    canvas.save(out_path, format="PNG")
    print(f"Saved overview grid: {out_path}")
    return out_path


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))

    rows_meta: List[Dict[str, str]] = []
    for item in manifest:
        key = item["key"]
        obj_path = ROOT / "assets" / "processed" / key / "model.obj"
        orbit = ORBIT_OVERRIDES.get(key, "25,12,2.85")

        base_args = [
            "--model", str(obj_path),
            "--width", "800",
            "--height", "800",
            "--ssaa", "2",
            "--orbit", orbit,
        ]
        shaded_stats = run_cli(base_args + ["--mode", "shaded", "--out", str(OUT_DIR / f"{key}_shaded.png")])
        run_cli(base_args + ["--mode", "wireframe_overlay", "--out", str(OUT_DIR / f"{key}_wireframe.png")])
        run_cli(base_args + ["--mode", "normal", "--out", str(OUT_DIR / f"{key}_normal.png")])
        run_cli(base_args + ["--mode", "depth", "--out", str(OUT_DIR / f"{key}_depth.png")])

        # Also record a 1x SSAA shaded benchmark for interactive FPS estimation
        bench_stats = run_cli(
            [
                "--model", str(obj_path),
                "--width", "800",
                "--height", "800",
                "--ssaa", "1",
                "--orbit", orbit,
                "--mode", "shaded",
                "--out", str(OUT_DIR / f"{key}_shaded_1x.png"),
            ]
        )

        # Ablation check for normal-mapped candidate
        if key == "damaged_helmet":
            run_cli(
                base_args + [
                    "--mode", "shaded",
                    "--no-normal-map",
                    "--out", str(OUT_DIR / f"{key}_no_normalmap.png"),
                ]
            )

        rows_meta.append(
            {
                "key": key,
                "display_name": item["display_name"],
                "verts": shaded_stats.get("verts", "?"),
                "tris_in": shaded_stats.get("tris_in", "?"),
                "time_ms": shaded_stats.get("time_ms", "?"),
                "time_1x_ms": bench_stats.get("time_ms", "?"),
            }
        )

    build_overview(rows_meta)
    print("\nSummary (1x SSAA vs 2x SSAA at 800x800):")
    for r in rows_meta:
        print(f"  {r['key']}: tris={r['tris_in']}, 1x={r['time_1x_ms']} ms, 2x={r['time_ms']} ms")


if __name__ == "__main__":
    main()
