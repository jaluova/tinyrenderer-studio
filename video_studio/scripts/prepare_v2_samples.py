#!/usr/bin/env python3
"""
Generate & export Phase 1 sample assets for TinyRenderer Demo Video v2:
  1. hook_2048.png + hook_anchor.json (pure-CPU 2048x2048 Damaged Helmet + visor highlight anchor)
  2. tri_32x18.png + tri_128x72_ssaa.png + tri_mask.json (exact single-triangle raster & vertices)
  3. paper_fig6_page.png + paper_fig6.json (PDF page 5 raster + Fig 6a plot bbox & metrics.csv points)

Executed strictly sequentially to preserve CPU timing accuracy.
"""

from __future__ import annotations

import csv
import json
import math
import subprocess
from pathlib import Path
from typing import Dict, List

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
CLI_BIN = ROOT / "build" / "tinyrenderer_cli"
WORK_DIR = ROOT / "video_studio" / ".work"
OUT_DIR = ROOT / "video_studio" / "public" / "media" / "v2"
PDF_PATH = ROOT / "report" / "TinyRenderer_Technical_Report.pdf"
METRICS_CSV = ROOT / "experiments" / "metrics.csv"

BG_RGB = (7, 8, 11)


def run_cli(args: List[str]) -> None:
    cmd = [str(CLI_BIN)] + args
    proc = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, check=True)
    print(proc.stdout.strip())


def prepare_hook() -> None:
    out_png = OUT_DIR / "hook_2048.png"
    run_cli([
        "--model", "assets/processed/damaged_helmet/model.obj",
        "--orbit", "24,10,2.75",
        "--width", "2048",
        "--height", "2048",
        "--ssaa", "1",
        "--bg", f"{BG_RGB[0]},{BG_RGB[1]},{BG_RGB[2]}",
        "--out", str(out_png),
    ])

    im = np.array(Image.open(out_png).convert("RGB"))
    # Locate the peak luminous cyan highlight on the visor eye ring (y in [950..1350], x in [500..900])
    y0, y1, x0, x1 = 950, 1350, 500, 900
    sub = im[y0:y1, x0:x1].astype(float)
    cyan_score = sub[:, :, 1] + sub[:, :, 2] - 0.6 * sub[:, :, 0]
    iy, ix = np.unravel_index(np.argmax(cyan_score), cyan_score.shape)
    ax, ay = x0 + int(ix), y0 + int(iy)
    rgb = [int(v) for v in im[ay, ax]]

    anchor = {
        "x": ax,
        "y": ay,
        "width": int(im.shape[1]),
        "height": int(im.shape[0]),
        "rgb": rgb,
        "hex": f"#{rgb[0]:02X}{rgb[1]:02X}{rgb[2]:02X}",
        "orbit": [24, 10, 2.75],
    }
    (OUT_DIR / "hook_anchor.json").write_text(json.dumps(anchor, indent=2), encoding="utf-8")
    print(f"Saved hook_anchor.json: {anchor}")


def prepare_triangle() -> None:
    obj_path = WORK_DIR / "one_triangle.obj"
    verts = [
        (-1.3, -0.7, 0.0),
        (1.4, -0.9, 0.0),
        (-0.2, 1.0, 0.0),
    ]
    uvs = [(0.0, 0.0), (1.0, 0.0), (0.0, 1.0)]

    lines = [
        "# Single asymmetric triangle on z=0 for Level 03 rasterization visualization",
        *[f"v {x:.4f} {y:.4f} {z:.4f}" for x, y, z in verts],
        *[f"vt {u:.4f} {v:.4f}" for u, v in uvs],
        "vn 0.0000 0.0000 1.0000",
        "f 1/1/1 2/2/1 3/3/1",
    ]
    obj_path.write_text("\n".join(lines) + "\n", encoding="utf-8")

    tri_low = OUT_DIR / "tri_32x18.png"
    tri_hi = OUT_DIR / "tri_128x72_ssaa.png"

    common = [
        "--model", str(obj_path),
        "--eye", "0,0,3",
        "--target", "0,0,0",
        "--fov", "45",
        "--mode", "uv",
        "--no-cull",
        "--bg", f"{BG_RGB[0]},{BG_RGB[1]},{BG_RGB[2]}",
    ]
    run_cli(common + ["--width", "32", "--height", "18", "--ssaa", "1", "--out", str(tri_low)])
    run_cli(common + ["--width", "128", "--height", "72", "--ssaa", "2", "--out", str(tri_hi)])

    W, H = 32, 18
    eye_z = 3.0
    tan_half = math.tan(math.radians(45.0) / 2.0)
    aspect = W / H

    # Matches src/core/renderer.cpp toScreenVertex() + (px + 0.5, py + 0.5) test centers
    screen_verts = []
    for i, (vx, vy, _vz) in enumerate(verts):
        sx = W / 2.0 + (vx / (eye_z * tan_half * aspect)) * (W / 2.0)
        sy = H / 2.0 - (vy / (eye_z * tan_half)) * (H / 2.0)
        screen_verts.append({
            "id": ["A", "B", "C"][i],
            "world": [vx, vy, 0.0],
            "uv": list(uvs[i]),
            "sx": round(sx, 5),
            "sy": round(sy, 5),
        })

    arr = np.array(Image.open(tri_low).convert("RGB"))
    bg = np.array(BG_RGB, dtype=np.uint8)
    pixels = []
    # Scanline top-to-bottom, left-to-right (matches rasterizer loop order)
    xs_filled, ys_filled = [], []
    for py in range(H):
        for px in range(W):
            rgb = arr[py, px]
            if not np.array_equal(rgb, bg):
                pixels.append({
                    "x": px,
                    "y": py,
                    "rgb": [int(rgb[0]), int(rgb[1]), int(rgb[2])],
                    "hex": f"#{int(rgb[0]):02X}{int(rgb[1]):02X}{int(rgb[2]):02X}",
                })
                xs_filled.append(px)
                ys_filled.append(py)

    bbox = {
        "minX": min(xs_filled),
        "maxX": max(xs_filled),
        "minY": min(ys_filled),
        "maxY": max(ys_filled),
    }

    payload = {
        "gridWidth": W,
        "gridHeight": H,
        "cellSize1080p": 60,
        "vertices": screen_verts,
        "bbox": bbox,
        "pixelCount": len(pixels),
        "pixels": pixels,
    }
    (OUT_DIR / "tri_mask.json").write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"Saved tri_mask.json: {len(pixels)} filled cells, bbox={bbox}")


def prepare_paper_fig6() -> None:
    prefix = OUT_DIR / "paper_fig6_page"
    subprocess.run(
        ["pdftoppm", "-r", "200", "-png", "-f", "5", "-l", "5", "-singlefile", str(PDF_PATH), str(prefix)],
        cwd=ROOT,
        check=True,
    )
    page_png = OUT_DIR / "paper_fig6_page.png"
    pg = np.array(Image.open(page_png).convert("RGB"))
    ph, pw, _ = pg.shape

    # Measure exact Fig 6a axes spine box in page pixels
    x0 = 210 + int(np.argmin(pg[1080, 210:225].mean(axis=1)))
    x1 = 718 + int(np.argmin(pg[1080, 718:735].mean(axis=1)))
    y0 = 870 + int(np.argmin(pg[870:885, 450].mean(axis=1)))
    y1 = 1280 + int(np.argmin(pg[1280:1295, 450].mean(axis=1)))

    # From experiments/plot_charts.py: plot_regularity_vs_error()
    chart_colors = {
        "helmet_original": "#2563EB",
        "helmet_remesh_dense_uvproj": "#059669",
        "helmet_remesh_matched_uvproj": "#D97706",
        "helmet_remesh_coarse_uvproj": "#B45309",
        "helmet_qem_matched": "#7C3AED",
        "helmet_qem_low": "#DB2777",
    }
    labels_zh = {
        "helmet_original": "原版基准",
        "helmet_remesh_dense_uvproj": "重网格 1.3%",
        "helmet_remesh_matched_uvproj": "重网格 1.9%",
        "helmet_remesh_coarse_uvproj": "重网格 2.6% (10.8k)",
        "helmet_qem_matched": "QEM 10.8k",
        "helmet_qem_low": "QEM 5k",
    }
    scatter_keys = list(chart_colors.keys())

    with METRICS_CSV.open("r", encoding="utf-8") as f:
        rows = {r["model_variant"]: r for r in csv.DictReader(f)}

    xs = [float(rows[k]["min_angle_mean_deg"]) for k in scatter_keys]
    ys = [float(rows[k]["hausdorff_rms_units"]) * 1000.0 for k in scatter_keys]
    xmin = min(xs) - 2.2
    xmax = max(xs) + 3.4
    ymin = -0.6
    ymax = max(ys) * 1.18

    points = []
    for k in scatter_keys:
        r = rows[k]
        x = float(r["min_angle_mean_deg"])
        y = float(r["hausdorff_rms_units"]) * 1000.0
        tris = int(r["triangles_count"])
        points.append({
            "variant": k,
            "label": labels_zh[k],
            "x": round(x, 4),
            "y": round(y, 4),
            "tris": tris,
            "uvCorruptPct": float(r["uv_corrupt_pct"]),
            "renderMs": float(r["render_time_1024_1x_ms"]),
            "color": chart_colors[k],
        })

    fig6_payload = {
        "pageWidth": int(pw),
        "pageHeight": int(ph),
        "plotBBox": {
            "x0": x0,
            "x1": x1,
            "y0": y0,
            "y1": y1,
            "width": x1 - x0,
            "height": y1 - y0,
        },
        # Full Fig 6 card region on PDF page (useful for lift shadow & mask)
        "fig6CardBBox": {
            "x": 146,
            "y": 808,
            "width": 1362,
            "height": 584,
        },
        "xDomain": [round(xmin, 6), round(xmax, 6)],
        "yDomain": [round(ymin, 6), round(ymax, 6)],
        "points": points,
    }
    (OUT_DIR / "paper_fig6.json").write_text(json.dumps(fig6_payload, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Saved paper_fig6.json: plotBBox={fig6_payload['plotBBox']}, {len(points)} points")


def main() -> None:
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    prepare_hook()
    prepare_triangle()
    prepare_paper_fig6()


if __name__ == "__main__":
    main()
