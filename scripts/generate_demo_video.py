#!/usr/bin/env python3
"""
Generate a 3m15s (195s) 1280x720 @ 24fps H.264 demo video showcasing TinyRenderer:
  - 0:00-0:15  Title & "One Core, Three Frontends" Pure-CPU Architecture
  - 0:15-0:55  Fresh CPU-rendered 360deg Turntable + 7 Debug Modes + Quad Panel
  - 0:55-1:30  Numerical & Shading Ablations (1/w, Z-Buf, Clip, FlipV, NormalMap, Bilinear)
  - 1:30-2:30  Phase 2 Showdown: 3-Way Synchronized CPU Turntable + Matrix + Charts + Apollo CAD
  - 2:30-3:15  Dual Interactive Frontends (SDL2 + WASM Canvas 2D + Split-Curtain Lab) & Closing

All 3D turntable and debug frames are freshly rendered on CPU via build/tinyrenderer_cli.
"""

from __future__ import annotations

import concurrent.futures
import math
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
CLI_BIN = ROOT / "build" / "tinyrenderer_cli"
OUT_MP4 = ROOT / "demo" / "tinyrenderer_demo.mp4"

W, H = 1280, 720
FPS = 24

BG = (11, 15, 23)
PANEL = (19, 25, 36)
BORDER = (51, 65, 85)
CYAN = (56, 189, 248)
EMERALD = (52, 211, 153)
CORAL = (251, 113, 133)
AMBER = (251, 191, 36)
TEXT = (241, 245, 249)
MUTED = (148, 163, 184)


def find_font(size: int, bold: bool = False, mono: bool = False) -> ImageFont.ImageFont:
    if mono:
        candidates = [
            ("/System/Library/Fonts/Menlo.ttc", 0),
            ("/System/Library/Fonts/Monaco.ttf", 0),
            ("/System/Library/Fonts/SFNSMono.ttf", 0),
        ]
    elif bold:
        candidates = [
            ("/System/Library/Fonts/PingFang.ttc", 2),
            ("/System/Library/Fonts/STHeiti Medium.ttc", 0),
            ("/System/Library/Fonts/HelveticaNeue.ttc", 1),
            ("/System/Library/Fonts/Helvetica.ttc", 1),
        ]
    else:
        candidates = [
            ("/System/Library/Fonts/PingFang.ttc", 0),
            ("/System/Library/Fonts/STHeiti Light.ttc", 0),
            ("/System/Library/Fonts/HelveticaNeue.ttc", 0),
            ("/System/Library/Fonts/Helvetica.ttc", 0),
        ]
    for path, idx in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size=size, index=idx)
            except Exception:
                try:
                    return ImageFont.truetype(path, size=size)
                except Exception:
                    pass
    return ImageFont.load_default()


F_H1 = find_font(42, bold=True)
F_H2 = find_font(28, bold=True)
F_H3 = find_font(20, bold=True)
F_HDR = find_font(18, bold=True)
F_BODY = find_font(18)
F_SMALL = find_font(15)
F_MONO = find_font(16, mono=True)
F_MONO_LG = find_font(17, mono=True)


def run_cli(args: List[str]) -> Dict[str, str]:
    proc = subprocess.run([str(CLI_BIN)] + args, cwd=str(ROOT), capture_output=True, text=True, check=True)
    line = proc.stdout.strip().splitlines()[-1] if proc.stdout.strip() else ""
    parsed: Dict[str, str] = {}
    for m in re.finditer(r"(\w+)=([^\s|]+)", line):
        parsed[m.group(1)] = m.group(2)
    return parsed


def fit_image(img: Image.Image, box_w: int, box_h: int) -> Image.Image:
    iw, ih = img.size
    scale = min(box_w / iw, box_h / ih)
    nw = max(1, int(round(iw * scale)))
    nh = max(1, int(round(ih * scale)))
    return img.convert("RGB").resize((nw, nh), Image.Resampling.LANCZOS)


def make_header_canvas(section_tag: str, title: str, right_badge: str = "100% CPU C++17") -> Image.Image:
    im = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(im)
    draw.rectangle([0, 0, W, 64], fill=(15, 21, 32))
    draw.line([0, 64, W, 64], fill=BORDER, width=1)
    # Tag pill
    draw.rounded_rectangle([24, 15, 220, 49], radius=6, fill=(14, 116, 144))
    draw.text((34, 21), section_tag, fill=(224, 242, 254), font=F_SMALL)
    draw.text((236, 19), title, fill=TEXT, font=F_HDR)
    # Right badge
    bw = int(draw.textlength(right_badge, font=F_SMALL)) + 24
    draw.rounded_rectangle([W - 24 - bw, 17, W - 24, 47], radius=6, fill=PANEL, outline=CYAN, width=1)
    draw.text((W - 12 - bw, 22), right_badge, fill=CYAN, font=F_SMALL)
    # Footer watermark
    draw.text((24, H - 28), "TinyRenderer | Pure CPU Software Rasterizer (Zero OpenGL / Vulkan / WebGL)", fill=MUTED, font=F_SMALL)
    return im


def blend_frames(a: Image.Image, b: Image.Image, steps: int) -> List[bytes]:
    arr_a = np.asarray(a, dtype=np.float32)
    arr_b = np.asarray(b, dtype=np.float32)
    out = []
    for i in range(steps):
        t = (i + 1) / float(steps + 1)
        cur = np.clip(arr_a * (1.0 - t) + arr_b * t, 0, 255).astype(np.uint8)
        out.append(cur.tobytes())
    return out


def render_parallel_tasks(tasks: List[Tuple[List[str], Path]]) -> List[Dict[str, str]]:
    results: List[Dict[str, str]] = [{} for _ in tasks]
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        futs = {ex.submit(run_cli, args): idx for idx, (args, _) in enumerate(tasks)}
        for fut in concurrent.futures.as_completed(futs):
            idx = futs[fut]
            results[idx] = fut.result()
    return results


def build_title_slide() -> Image.Image:
    im = Image.new("RGB", (W, H), (10, 14, 22))
    draw = ImageDraw.Draw(im)
    draw.rounded_rectangle([56, 70, W - 56, H - 70], radius=16, fill=(16, 23, 34), outline=BORDER, width=2)
    draw.rounded_rectangle([96, 128, 430, 166], radius=8, fill=(14, 116, 144))
    draw.text((112, 136), "COMPUTER GRAPHICS PROJECT", fill=(224, 242, 254), font=F_SMALL)
    draw.text((96, 198), "TinyRenderer", fill=TEXT, font=find_font(62, bold=True))
    draw.text((96, 276), "Pure-CPU Triangle Mesh Software Rasterizer", fill=CYAN, font=F_H2)
    draw.text((96, 318), "& Mesh Processing Visual Quality Evaluation", fill=CYAN, font=F_H2)

    draw.line([96, 386, W - 96, 386], fill=BORDER, width=1)
    bullets = [
        ("Core Pipeline", "C++17 Zero-API Core: OBJ/MTL+TBN, MVP, Clipping (w>=1e-4), 1/w Persp, Z-Buf, SSAA"),
        ("Three Frontends", "Offline CLI   +   SDL2 Pixel-Blit Viewer   +   Emscripten WASM (Canvas 2D)"),
        ("Research Focus", "Original vs Isotropic Remesh vs QEM — Why Regular Triangles != Better Visuals"),
    ]
    y = 414
    for tag, desc in bullets:
        draw.rounded_rectangle([96, y, 266, y + 36], radius=6, fill=(24, 34, 48), outline=CYAN, width=1)
        draw.text((110, y + 7), tag, fill=CYAN, font=F_SMALL)
        draw.text((284, y + 7), desc, fill=(226, 232, 240), font=F_BODY)
        y += 54

    # Thumb on right
    thumb_path = ROOT / "screenshots" / "01_final_render.png"
    if thumb_path.exists():
        th = fit_image(Image.open(thumb_path), 250, 250)
        px, py = W - 360, 118
        draw.rounded_rectangle([px - 6, py - 6, px + th.width + 6, py + th.height + 6], radius=10, outline=CYAN, width=2)
        im.paste(th, (px, py))
    return im


def build_arch_slide() -> Image.Image:
    im = make_header_canvas("01 ARCHITECTURE", "One Core, Three Pure-CPU Frontends (Zero GPU Draw Calls)")
    draw = ImageDraw.Draw(im)

    stages = [
        ("OBJ / MTL + TBN", "Triplet Dedup\nFan Triangulation\nGram-Schmidt TBN"),
        ("MVP + Clipping", "Right-Handed LookAt\nClip w>=1e-4, z+w>=0\nViewport + BackCull"),
        ("Raster + 1/w + Z", "Edge Function CCW\n1/w Persp Correct\n[0,1] Z-Buffer"),
        ("Blinn-Phong + SSAA", "TBN Normal Map\nAO/Emissive/Metal\n2x2 Box Downsample"),
    ]
    x = 48
    for i, (st, sub) in enumerate(stages):
        draw.rounded_rectangle([x, 112, x + 272, 260], radius=10, fill=PANEL, outline=CYAN if i in (1, 2) else BORDER, width=2)
        draw.text((x + 18, 128), st, fill=CYAN, font=F_H3)
        draw.text((x + 18, 166), sub, fill=(203, 213, 225), font=F_BODY)
        if i < 3:
            ax = x + 280
            draw.line([ax, 186, ax + 24, 186], fill=CYAN, width=3)
            draw.polygon([(ax + 28, 186), (ax + 18, 179), (ax + 18, 193)], fill=CYAN)
        x += 304

    cards = [
        ("Frontend A: Offline CLI", "src/cli/main.cpp\n• Zero external library dependencies\n• Batch experiments & ms timing\n• Ablations: --no-perspective-correct,\n  --no-zbuffer, --no-normal-map", EMERALD),
        ("Frontend B: SDL2 Native Viewer", "src/viewer/main.cpp\n• Pure CPU blit: SDL_UpdateTexture()\n• Adaptive <=440px drag + 180ms settle\n• 640x640 @ 41-46 ms (~22 FPS on M1)\n• Hotkeys 1-7, M, P/Z/N/C/F/V/S", CYAN),
        ("Frontend C: WASM Web Studio 2.0", "src/web/ + tinyrenderer_wasm.wasm\n• 3D Stage: X-Ray, Gizmo, Drag-to-Light\n• Split-Curtain Lab + Offline SVG Studio\n• Dark/Light themes, zero WebGL / CDN\n• Live Online: https://cg.alpharho.top/", AMBER),
    ]
    cx = 48
    for title, body, col in cards:
        draw.rounded_rectangle([cx, 304, cx + 380, 646], radius=12, fill=PANEL, outline=col, width=2)
        draw.text((cx + 22, 326), title, fill=col, font=F_H3)
        draw.line([cx + 22, 362, cx + 358, 362], fill=BORDER, width=1)
        draw.text((cx + 22, 380), body, fill=(226, 232, 240), font=F_BODY)
        cx += 402
    return im


def build_image_showcase(section: str, title: str, img_path: Path, caption_lines: List[str], badge: str = "100% CPU C++17") -> Image.Image:
    im = make_header_canvas(section, title, badge)
    draw = ImageDraw.Draw(im)
    box_h = 540 if caption_lines else 600
    pic = fit_image(Image.open(img_path), W - 72, box_h)
    px = (W - pic.width) // 2
    py = 82 + (box_h - pic.height) // 2
    draw.rounded_rectangle([px - 3, py - 3, px + pic.width + 3, py + pic.height + 3], radius=8, outline=BORDER, width=2)
    im.paste(pic, (px, py))
    cy = 82 + box_h + 10
    for idx, line in enumerate(caption_lines):
        col = CYAN if idx == 0 else (203, 213, 225)
        draw.text((48, cy), line, fill=col, font=F_SMALL if idx > 0 else F_BODY)
        cy += 24
    return im


def build_turntable_frame(render_img: Image.Image, yaw: float, time_ms: str, tris_drawn: str, mode_lbl: str = "Shaded PBR + TBN") -> Image.Image:
    im = make_header_canvas("02 LIVE CPU RENDER", f"Pure-CPU C++17 Software Rasterizer — Damaged Helmet ({mode_lbl})")
    draw = ImageDraw.Draw(im)

    pic = fit_image(render_img, 580, 580)
    px, py = 54, 84
    draw.rounded_rectangle([px - 4, py - 4, px + pic.width + 4, py + pic.height + 4], radius=10, outline=CYAN, width=2)
    im.paste(pic, (px, py))

    # Right telemetry panel
    rx = 668
    draw.rounded_rectangle([rx, 84, W - 44, H - 56], radius=12, fill=PANEL, outline=BORDER, width=2)
    draw.text((rx + 24, 108), "Real-Time CPU Telemetry", fill=CYAN, font=F_H3)
    draw.line([rx + 24, 144, W - 68, 144], fill=BORDER, width=1)

    metrics = [
        ("Model Asset", "Damaged Helmet (CC-BY 4.0)"),
        ("Input Geometry", "14,556 verts / 15,452 tris"),
        ("Textures", "Albedo, Normal, Emissive, AO, MR"),
        ("Render Mode", mode_lbl),
        ("Resolution", "640 x 640 (1x SSAA)"),
        ("Orbit Yaw", f"{yaw:5.1f} deg  (Pitch +10 deg)"),
        ("Tris Rasterized", f"{tris_drawn} / 15,452"),
        ("CPU Frame Time", f"{time_ms} ms"),
    ]
    my = 166
    for k, v in metrics:
        draw.text((rx + 24, my), k, fill=MUTED, font=F_SMALL)
        draw.text((rx + 185, my), v, fill=EMERALD if "Time" in k else TEXT, font=F_MONO)
        my += 44

    draw.rounded_rectangle([rx + 24, 536, W - 68, 636], radius=8, fill=(14, 21, 32), outline=BORDER)
    draw.text((rx + 38, 550), "Pipeline Stages Active:", fill=CYAN, font=F_SMALL)
    draw.text((rx + 38, 576), "MVP -> Homog. Clip -> BackCull -> Barycentric", fill=(203, 213, 225), font=F_SMALL)
    draw.text((rx + 38, 600), "1/w Persp + Z-Buf + TBN Normal + Blinn-Phong", fill=(203, 213, 225), font=F_SMALL)
    return im


def build_pair_wipe_slide(left_img: Image.Image, right_img: Image.Image, t: float, section: str, title: str, lbl_l: str, lbl_r: str, note: str) -> Image.Image:
    im = make_header_canvas(section, title)
    draw = ImageDraw.Draw(im)
    stage_w, stage_h = 560, 560
    sx0, sy0 = 60, 82

    l_fit = fit_image(left_img, stage_w, stage_h)
    r_fit = fit_image(right_img, stage_w, stage_h)
    split_x = int(stage_w * t)

    comp = r_fit.copy()
    if split_x > 0:
        left_crop = l_fit.crop((0, 0, min(split_x, l_fit.width), l_fit.height))
        comp.paste(left_crop, (0, 0))
    draw.rounded_rectangle([sx0 - 3, sy0 - 3, sx0 + stage_w + 3, sy0 + stage_h + 3], radius=8, outline=BORDER, width=2)
    im.paste(comp, (sx0, sy0))
    # Divider line
    dx = sx0 + split_x
    draw.line([dx, sy0, dx, sy0 + stage_h], fill=CYAN, width=3)
    draw.rounded_rectangle([dx - 28, sy0 + stage_h // 2 - 14, dx + 28, sy0 + stage_h // 2 + 14], radius=12, fill=(11, 15, 23), outline=CYAN, width=2)
    draw.text((dx - 16, sy0 + stage_h // 2 - 9), "< >", fill=CYAN, font=F_SMALL)

    # Labels
    draw.rounded_rectangle([sx0 + 10, sy0 + 10, sx0 + 250, sy0 + 40], radius=6, fill=(16, 46, 36))
    draw.text((sx0 + 18, sy0 + 16), f"LEFT: {lbl_l}", fill=EMERALD, font=F_SMALL)
    draw.rounded_rectangle([sx0 + stage_w - 260, sy0 + 10, sx0 + stage_w - 10, sy0 + 40], radius=6, fill=(58, 22, 26))
    draw.text((sx0 + stage_w - 252, sy0 + 16), f"RIGHT: {lbl_r}", fill=CORAL, font=F_SMALL)

    # Right explanation box
    rx = 656
    draw.rounded_rectangle([rx, 82, W - 44, H - 56], radius=12, fill=PANEL, outline=BORDER, width=2)
    draw.text((rx + 24, 110), "Pixel-Aligned Comparison", fill=CYAN, font=F_H3)
    draw.line([rx + 24, 146, W - 68, 146], fill=BORDER, width=1)
    draw.text((rx + 24, 174), f"A (Left):  {lbl_l}", fill=EMERALD, font=F_BODY)
    draw.text((rx + 24, 212), f"B (Right): {lbl_r}", fill=CORAL, font=F_BODY)
    draw.line([rx + 24, 260, W - 68, 260], fill=BORDER, width=1)
    # Wrap note manually by '\n'
    ny = 282
    for ln in note.split("\n"):
        draw.text((rx + 24, ny), ln, fill=(226, 232, 240), font=F_BODY)
        ny += 30
    return im


def build_3way_turntable_frame(im_orig: Image.Image, im_raw: Image.Image, im_qem: Image.Image, yaw: float) -> Image.Image:
    im = make_header_canvas("04 PHASE 2 SHOWDOWN", "Regular Triangles != Better Visuals (Live 3-Way CPU Comparison)")
    draw = ImageDraw.Draw(im)

    cols = [
        (im_orig, "1. Original Baseline", "15,452 tris | minAng 23.3 deg\nAR 4.85 | H_rms = 0 | UV err 0.0%", CYAN),
        (im_raw, "2. Isotropic Remesh 1.9% Raw UV", "15,331 tris | minAng 36.1 deg\nAR 1.97 | H_rms=3.19e-3 | UV>10px 30.1%", CORAL),
        (im_qem, "3. QEM w/ Texture (Matched 10.8k)", "10,796 tris (-30%) | minAng 25.3 deg\nAR 5.90 | H_rms=1.19e-3 | UV>10px 2.45%", EMERALD),
    ]
    cw = 384
    gap = 20
    x = 44
    for img_c, head, sub, accent in cols:
        draw.rounded_rectangle([x, 86, x + cw, 168], radius=8, fill=PANEL, outline=accent, width=2)
        draw.text((x + 12, 95), head, fill=accent, font=F_BODY)
        draw.text((x + 12, 122), sub, fill=(226, 232, 240), font=F_SMALL)

        pic = fit_image(img_c, cw, cw)
        draw.rounded_rectangle([x, 178, x + cw, 178 + cw], radius=8, outline=BORDER, width=2)
        im.paste(pic, (x + (cw - pic.width) // 2, 178 + (cw - pic.height) // 2))
        x += cw + gap

    draw.rounded_rectangle([44, 582, W - 44, H - 46], radius=10, fill=PANEL, outline=BORDER)
    draw.text(
        (64, 594),
        f"Camera Yaw = {yaw:5.1f} deg | Watch the holographic reticle, honeycomb visor, and bevels:",
        fill=CYAN,
        font=F_BODY,
    )
    draw.text(
        (64, 624),
        "Remesh maximizes regularity (36.1 deg / AR 1.97) yet tears UVs (30.1%); QEM keeps sharp silhouette with 4.5x lower RMS.",
        fill=(226, 232, 240),
        font=F_SMALL,
    )
    return im


def build_findings_slide() -> Image.Image:
    im = make_header_canvas("04 KEY FINDINGS", "Four Quantitative Reasons Why Regularity != Visual Fidelity")
    draw = ImageDraw.Draw(im)
    points = [
        ("1. Curvature Adaptivity Wins (4.5x Lower RMS at Exact 10,796 Tris)",
         "Isotropic remeshing wastes vertices on flat plates (H_rms = 0.005389); QEM preserves high-AR faces on flats to keep bevel vertices (H_rms = 0.001188).", CYAN),
        ("2. Topology Edge Flips Break Wedge UVs (30.12% Faces >10px Drift)",
         "Direct remesh destroys ~50% of UV chart area and shreds the cyan hologram reticle. Our island-consistent UV reprojection recovers seams down to 6.18% (vs QEM 2.45%).", CORAL),
        ("3. Tangential Smoothing Softens Hard-Surface Creases",
         "World-normal views reveal remeshing rounds chamfered ear ducts and panel seams, whereas planar-quadric QEM with preservenormal retains crisp crease transitions.", AMBER),
        ("4. Uniform Meshes Are NOT Faster on CPU Rasterizer",
         "1024x1024 1x SSAA: QEM Matched = 88.81 ms < Original = 90.95 ms < Remesh Coarse = 92.30 ms < Dense Remesh = 102.10 ms (shredding flat quads increases triangle setup overhead).", EMERALD),
    ]
    y = 92
    for title, desc, col in points:
        draw.rounded_rectangle([54, y, W - 54, y + 122], radius=10, fill=PANEL, outline=col, width=2)
        draw.text((78, y + 16), title, fill=col, font=F_H3)
        # Split desc cleanly into 2 lines
        words = desc.split(" ")
        line1, line2 = "", ""
        for w in words:
            cand = (line1 + " " + w).strip()
            if draw.textlength(cand, font=F_BODY) < W - 180 and not line2:
                line1 = cand
            else:
                line2 = (line2 + " " + w).strip()
        draw.text((78, y + 52), line1, fill=(226, 232, 240), font=F_BODY)
        if line2:
            draw.text((78, y + 82), line2, fill=(226, 232, 240), font=F_BODY)
        y += 140
    return im


def build_closing_slide() -> Image.Image:
    im = Image.new("RGB", (W, H), (10, 14, 22))
    draw = ImageDraw.Draw(im)
    draw.rounded_rectangle([72, 84, W - 72, H - 84], radius=16, fill=PANEL, outline=CYAN, width=2)
    draw.text((112, 114), "Reproducible & Ready for Clean-Room Verification", fill=CYAN, font=F_H2)
    lines = [
        "1. Live Web Studio 2.0: https://cg.alpharho.top/  (Zero WebGL, Pure CPU)",
        "2. Zero-Dep Core CLI:   cmake -S src -B build && cmake --build build -j",
        "3. SDL2 Native Viewer:  cmake -S src -B build -DBUILD_SDL2_VIEWER=ON && ./build/tinyrenderer_viewer",
        "4. Local Web Server:    python3 -m http.server 8000  ->  http://localhost:8000/src/web/",
        "5. Phase 2 Benchmarks:  python3 experiments/run_mesh_experiments.py && plot_charts.py",
        "6. Full Submission Zip: bash scripts/package.sh <student_id> \"<name>\"",
    ]
    y = 178
    for ln in lines:
        draw.rounded_rectangle([112, y, W - 112, y + 46], radius=8, fill=(14, 20, 31), outline=BORDER)
        draw.text((130, y + 12), ln, fill=(226, 232, 240), font=F_MONO)
        y += 58
    draw.text((112, 560), "All source code, assets (CC-BY 4.0 / NASA PD), metrics.csv, screenshots, and report are verified.", fill=EMERALD, font=F_BODY)
    return im


def main() -> None:
    if not CLI_BIN.exists():
        raise FileNotFoundError(f"Missing CLI binary: {CLI_BIN}")
    OUT_MP4.parent.mkdir(parents=True, exist_ok=True)

    tmp_dir = Path(tempfile.mkdtemp(prefix="tr_demo_"))
    try:
        # 1) Render 48 angles (7.5 deg step = full 360) for Damaged Helmet 640x640
        print("Rendering 48 turntable angles of Damaged Helmet...")
        helmet_obj = ROOT / "assets" / "processed" / "damaged_helmet" / "model.obj"
        raw_obj = ROOT / "assets" / "processed" / "damaged_helmet_variants" / "helmet_remesh_matched_raw" / "model.obj"
        qem_obj = ROOT / "assets" / "processed" / "damaged_helmet_variants" / "helmet_qem_matched" / "model.obj"

        n_turn = 48
        tasks_turn = []
        turn_paths: List[Path] = []
        yaws = [24.0 + i * (360.0 / n_turn) for i in range(n_turn)]
        for i, yaw in enumerate(yaws):
            p = tmp_dir / f"turn_orig_{i:03d}.png"
            turn_paths.append(p)
            tasks_turn.append(([
                "--model", str(helmet_obj),
                "--orbit", f"{yaw:.2f},10,2.75",
                "--width", "640", "--height", "640", "--ssaa", "1",
                "--light", "0.6,0.7,0.8", "--ambient", "0.24", "--specular", "0.50", "--fill", "0.28",
                "--mode", "shaded", "--out", str(p),
            ], p))
        stats_turn = render_parallel_tasks(tasks_turn)

        # 2) Render 7 debug modes
        print("Rendering 7 debug modes...")
        debug_modes = [
            ("shaded", "Shaded PBR + TBN"),
            ("wireframe", "Hidden-Line Wireframe"),
            ("wireframe_overlay", "Wireframe + Shaded Overlay"),
            ("normal", "Tangent-Perturbed World Normal"),
            ("uv", "UV Coordinate Map"),
            ("uv_checker", "UV 16x16 Checkerboard (1/w)"),
            ("depth", "Linearized Eye-Space Depth"),
        ]
        tasks_dbg = []
        dbg_paths = []
        for mode_id, _ in debug_modes:
            p = tmp_dir / f"dbg_{mode_id}.png"
            dbg_paths.append(p)
            tasks_dbg.append(([
                "--model", str(helmet_obj),
                "--orbit", "24,10,2.75",
                "--width", "640", "--height", "640", "--ssaa", "1",
                "--light", "0.6,0.7,0.8", "--ambient", "0.24", "--specular", "0.50", "--fill", "0.28",
                "--mode", mode_id, "--out", str(p),
            ], p))
        stats_dbg = render_parallel_tasks(tasks_dbg)

        # 3) Render 36 frames (10 deg step) for 3-way mesh comparison (Original / Remesh Raw / QEM Matched) at 400x400
        print("Rendering 3-way synchronized turntable comparison (36x3 frames)...")
        n_3way = 36
        yaws_3 = [24.0 + i * (360.0 / n_3way) for i in range(n_3way)]
        tasks_3way = []
        paths_3way: List[Tuple[Path, Path, Path]] = []
        for i, yaw in enumerate(yaws_3):
            p0 = tmp_dir / f"w3_orig_{i:03d}.png"
            p1 = tmp_dir / f"w3_raw_{i:03d}.png"
            p2 = tmp_dir / f"w3_qem_{i:03d}.png"
            paths_3way.append((p0, p1, p2))
            for obj_p, out_p in [(helmet_obj, p0), (raw_obj, p1), (qem_obj, p2)]:
                tasks_3way.append(([
                    "--model", str(obj_p),
                    "--orbit", f"{yaw:.2f},10,2.75",
                    "--width", "400", "--height", "400", "--ssaa", "1",
                    "--light", "0.6,0.7,0.8", "--ambient", "0.24", "--specular", "0.50", "--fill", "0.28",
                    "--mode", "shaded", "--out", str(out_p),
                ], out_p))
        render_parallel_tasks(tasks_3way)

        # Open ffmpeg encoder stdin
        print("Composing 195s H.264 demo video via ffmpeg...")
        cmd = [
            "ffmpeg", "-y",
            "-f", "rawvideo", "-vcodec", "rawvideo",
            "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
            "-i", "-",
            "-c:v", "libx264", "-preset", "medium", "-crf", "20",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart",
            str(OUT_MP4),
        ]
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
        assert proc.stdin is not None

        def write_hold(img: Image.Image, seconds: float) -> None:
            raw = img.convert("RGB").tobytes()
            count = int(round(seconds * FPS))
            for _ in range(count):
                proc.stdin.write(raw)

        def write_bytes_list(blist: List[bytes]) -> None:
            for b in blist:
                proc.stdin.write(b)

        # --- Chapter 1: 0:00-0:15 (15s) ---
        s_title = build_title_slide()
        s_arch = build_arch_slide()
        write_hold(s_title, 5.5)
        write_bytes_list(blend_frames(s_title, s_arch, 12))  # 0.5s
        write_hold(s_arch, 9.0)

        # --- Chapter 2: 0:15-0:55 (40s) ---
        # 18s turntable: 2 full 360 revs -> 48 frames x 2 held 4 frames/step (~16s -> adjust repeats)
        turn_imgs = [Image.open(p).convert("RGB") for p in turn_paths]
        for rev in range(2):
            for i in range(n_turn):
                frm = build_turntable_frame(
                    turn_imgs[i], yaws[i] % 360.0,
                    stats_turn[i].get("time_ms", "41.0"),
                    stats_turn[i].get("tris_drawn", "7575"),
                )
                raw = frm.tobytes()
                # 48 * 2 * 4.5 = 432 frames = 18.0s
                reps = 5 if (i % 2 == 0) else 4
                for _ in range(reps):
                    proc.stdin.write(raw)

        # 16s Debug mode sweep (7 modes * ~2.28s)
        for idx, (mode_id, mode_lbl) in enumerate(debug_modes):
            d_img = Image.open(dbg_paths[idx]).convert("RGB")
            frm = build_turntable_frame(
                d_img, 24.0,
                stats_dbg[idx].get("time_ms", "38.0"),
                stats_dbg[idx].get("tris_drawn", "7575"),
                mode_lbl=mode_lbl,
            )
            dur = 2.4 if idx in (1, 2, 3, 6) else 2.13
            write_hold(frm, dur)

        # 6s Quad Debug panel overview
        s_dbg_panel = build_image_showcase(
            "02 DEBUG PANEL",
            "2x2 High-Res Inspection: Wireframe Overlay, Tangent Normal, Checkerboard, Linear Depth",
            ROOT / "screenshots" / "02_wireframe_or_debug.png",
            ["1024x1024 2x SSAA CPU outputs verifying depth-tested hidden lines, TBN frame, 1/w UVs, and eye-Z mapping."],
        )
        write_hold(s_dbg_panel, 6.0)

        # --- Chapter 3: 0:55-1:30 (35s) ---
        # Animated wipe comparisons (Normal Map ON vs OFF: 8s; Bilinear vs Nearest 4x crop: 8s; 1/w Persp: 7s; Edge Cases full: 6s; Ablation full: 6s)
        edge_dir = ROOT / "experiments" / "renders" / "edge_cases"
        nm_on = Image.open(ROOT / "experiments" / "renders" / "helmet_original" / "shaded.png").convert("RGB").crop((200, 140, 840, 780))
        nm_off = Image.open(edge_dir / "helmet_no_normalmap.png").convert("RGB").crop((200, 140, 840, 780))
        for k in range(192):  # 8.0s
            t = 0.5 + 0.38 * math.sin(2.0 * math.pi * (k / 192.0))
            frm = build_pair_wipe_slide(
                nm_on, nm_off, t,
                "03 ABLATION", "Ablation: TBN Tangent-Space Normal Mapping ON vs OFF",
                "Normal Map ON", "Normal Map OFF",
                "Same 15,452-tri geometry:\nTangent normal map injects\nvisor scratches, carbon fiber\nhex weave & machined grooves\nwithout adding a single vertex.",
            )
            proc.stdin.write(frm.tobytes())

        flt_b = Image.open(edge_dir / "helmet_filter_bilinear.png").convert("RGB").crop((310, 240, 430, 360)).resize((560, 560), Image.Resampling.NEAREST)
        flt_n = Image.open(edge_dir / "helmet_filter_nearest.png").convert("RGB").crop((310, 240, 430, 360)).resize((560, 560), Image.Resampling.NEAREST)
        for k in range(192):  # 8.0s
            t = 0.5 + 0.38 * math.sin(2.0 * math.pi * (k / 192.0))
            frm = build_pair_wipe_slide(
                flt_b, flt_n, t,
                "03 ABLATION", "Ablation: 4x Texel Zoom — Bilinear vs Nearest Filtering (1x SSAA)",
                "Bilinear Filter", "Nearest Filter",
                "Zoomed forehead HUD decals:\nNearest-neighbor exposes blocky\ntexel aliasing; bilinear blends\n2x2 neighborhood sub-texels\nsmoothly across oblique faces.",
            )
            proc.stdin.write(frm.tobytes())

        p_on = Image.open(edge_dir / "q1_persp_on.png").convert("RGB")
        p_off = Image.open(edge_dir / "q1_persp_off.png").convert("RGB")
        for k in range(168):  # 7.0s
            t = 0.5 + 0.38 * math.sin(2.0 * math.pi * (k / 168.0))
            frm = build_pair_wipe_slide(
                p_on, p_off, t,
                "03 EDGE CASES", "Perspective-Correct 1/w Interpolation vs Affine Screen Space",
                "1/w Persp ON", "Affine Bug OFF",
                "Synthetic oblique checker ramp:\nScreen-linear interpolation bends\nlines across the triangle seam.\nDividing by interpolated 1/w\nrestores straight convergence.",
            )
            proc.stdin.write(frm.tobytes())

        write_hold(build_image_showcase(
            "03 VERIFICATION",
            "Numerical Edge Cases: 1/w Persp, Z-Buffer Seam, Near-Clip (10->14 Tris), UV Flip-V",
            ROOT / "screenshots" / "04_edge_case.png",
            ["Every numerical safeguard is toggleable via CLI, SDL2 hotkeys (P/Z/C/V), and WASM UI."],
        ), 6.0)
        write_hold(build_image_showcase(
            "03 ABLATION + CAD",
            "Shading Ablations, Extreme QEM (-67.6% Faces) & NASA Apollo LM CAD Contrast",
            ROOT / "screenshots" / "05_ablation_and_cad_contrast.png",
            ["QEM Low keeps silhouette at 5k tris; Apollo QEM 30k preserves thin CAD panels 35% better than Remesh 46.5k."],
        ), 6.0)

        # --- Chapter 4: 1:30-2:30 (60s) ---
        # 22s 3-way synchronized turntable (36 frames * 2 revs = 72 steps -> ~7 frames/step = 528 frames = 22s)
        imgs_3way = [(Image.open(a).convert("RGB"), Image.open(b).convert("RGB"), Image.open(c).convert("RGB")) for a, b, c in paths_3way]
        step_reps = [7 if (idx % 3 != 0) else 8 for idx in range(72)]  # sum = 48*7 + 24*8 = 528 frames = 22.0s exact
        for step_i in range(72):
            idx = step_i % n_3way
            f3 = build_3way_turntable_frame(*imgs_3way[idx], yaws_3[idx] % 360.0)
            raw = f3.tobytes()
            for _ in range(step_reps[step_i]):
                proc.stdin.write(raw)

        write_hold(build_image_showcase(
            "04 MESH MATRIX",
            "Fixed-Camera Matrix: Original vs Remesh (Raw & Reproj) vs Coarse Remesh vs QEM",
            ROOT / "screenshots" / "03_mesh_comparison.png",
            ["Observe Row 1 hologram tearing (Col 2) and Row 3 chamfer normal softening (Cols 2-4) vs crisp QEM (Col 5)."],
        ), 13.0)
        write_hold(build_image_showcase(
            "04 STATISTICS",
            "Triangle Quality Distributions: Remeshing Raises Regularity & Tightens AR CDF",
            ROOT / "experiments" / "chart_quality_distributions.png",
            ["Isotropic remeshing boosts min interior angle (23.3 -> 41.1 deg) and compresses aspect ratio toward ideal 1.0."],
        ), 8.5)
        write_hold(build_image_showcase(
            "04 TRADE-OFF",
            "Why Higher Triangle Regularity Fails Visual & CPU Speed Parity at 10,796 Tris",
            ROOT / "experiments" / "chart_regularity_vs_error.png",
            ["Same 10,796 tris: QEM RMS=0.001188 vs Remesh RMS=0.005389 (4.5x better), lower UV shift (2.45%), faster CPU (88.81 ms)."],
        ), 9.5)
        write_hold(build_findings_slide(), 7.0)

        # --- Chapter 5: 2:30-3:15 (45s) ---
        write_hold(build_image_showcase(
            "05 STUDIO 2.0 STAGE",
            "Studio 2.0 — 3D CPU Stage (Zero WebGL, Canvas 2D putImageData)",
            ROOT / "screenshots" / "06_web_wasm_studio.png",
            ["X-Ray live split, 3D Axis Gizmo, Drag-to-Light, Dark/Light themes & custom OBJ — Live: https://cg.alpharho.top/"],
        ), 11.0)
        write_hold(build_image_showcase(
            "05 SPLIT-CURTAIN LAB",
            "Studio 2.0 — Interactive Phase 2 Split-Curtain Lab",
            ROOT / "screenshots" / "07_web_split_curtain_lab.png",
            ["8 comparison presets + custom model/pass swipe synced with experiments/metrics.csv."],
        ), 10.0)
        write_hold(build_image_showcase(
            "05 DATA STUDIO",
            "Studio 2.0 — Architectural Data Studio (Pure Offline SVG)",
            ROOT / "screenshots" / "08_web_analytics_dashboard.png",
            ["Interactive Pareto scatter, 5-axis radar fingerprint, UV/CPU track charts & sortable thumbnail ledger."],
        ), 10.0)
        write_hold(build_arch_slide(), 6.0)
        write_hold(build_closing_slide(), 8.0)

        proc.stdin.close()
        stderr = proc.stderr.read().decode("utf-8", errors="replace")
        ret = proc.wait()
        if ret != 0:
            raise RuntimeError(f"ffmpeg exited with {ret}:\n{stderr}")
        print(f"Done! Video generated at {OUT_MP4}")
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
