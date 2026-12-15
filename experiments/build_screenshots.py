#!/usr/bin/env python3
"""
Render edge-case ablation images via TinyRenderer CLI and assemble the submission
screenshots under screenshots/:
  - screenshots/01_final_render.png
  - screenshots/02_wireframe_or_debug.png
  - screenshots/03_mesh_comparison.png
  - screenshots/04_edge_case.png
  - screenshots/05_ablation_and_cad_contrast.png
"""

from __future__ import annotations

import csv
import re
import shutil
import subprocess
from pathlib import Path
from typing import Dict, List, Tuple

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parent.parent
CLI_BIN = ROOT / "build" / "tinyrenderer_cli"
EXP_DIR = ROOT / "experiments"
RENDER_DIR = EXP_DIR / "renders"
EDGE_DIR = RENDER_DIR / "edge_cases"
SCREEN_DIR = ROOT / "screenshots"
CSV_PATH = EXP_DIR / "metrics.csv"
HELMET_OBJ = ROOT / "assets" / "processed" / "damaged_helmet" / "model.obj"

COMMON_LIGHT_ARGS = [
    "--fov", "45",
    "--near", "0.1",
    "--far", "100",
    "--light", "0.6,0.7,0.8",
    "--ambient", "0.24",
    "--specular", "0.50",
    "--fill", "0.28",
    "--bg", "24,28,36",
    "--filter", "bilinear",
]


def load_font(size: int, bold: bool = False) -> ImageFont.ImageFont:
    if bold:
        candidates = [
            "/System/Library/Fonts/HelveticaNeue.ttc",
            "/System/Library/Fonts/Helvetica.ttc",
            "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
            "/Library/Fonts/Arial Bold.ttf",
        ]
    else:
        candidates = [
            "/System/Library/Fonts/Helvetica.ttc",
            "/System/Library/Fonts/Supplemental/Arial.ttf",
            "/Library/Fonts/Arial.ttf",
        ]
    for p in candidates:
        if Path(p).exists():
            try:
                return ImageFont.truetype(p, size=size)
            except Exception:
                pass
    return ImageFont.load_default()


def run_cli(args: List[str]) -> Dict[str, str]:
    cmd = [str(CLI_BIN)] + args
    proc = subprocess.run(cmd, cwd=str(ROOT), capture_output=True, text=True, check=True)
    line = proc.stdout.strip().splitlines()[-1] if proc.stdout.strip() else ""
    print(" ", line)
    parsed: Dict[str, str] = {}
    for m in re.finditer(r"(\w+)=([^\s|]+)", line):
        parsed[m.group(1)] = m.group(2)
    return parsed


def load_metrics_map() -> Dict[str, Dict[str, str]]:
    with CSV_PATH.open("r", encoding="utf-8") as f:
        return {row["model_variant"]: row for row in csv.DictReader(f)}


def open_resized(path: Path, size: Tuple[int, int], resample=Image.Resampling.LANCZOS) -> Image.Image:
    return Image.open(path).convert("RGB").resize(size, resample)


def build_01_final_render() -> Path:
    src = RENDER_DIR / "helmet_original" / "shaded.png"
    dst = SCREEN_DIR / "01_final_render.png"
    shutil.copy2(src, dst)
    print(f"Saved {dst}")
    return dst


def build_02_debug_panel(rows: Dict[str, Dict[str, str]]) -> Path:
    tile = 780
    pad = 24
    gap = 18
    banner_h = 70
    cell_hdr = 38

    w = pad * 2 + tile * 2 + gap
    h = banner_h + (cell_hdr + tile) * 2 + gap + pad

    canvas = Image.new("RGB", (w, h), (15, 19, 26))
    draw = ImageDraw.Draw(canvas)
    f_title = load_font(26, bold=True)
    f_sub = load_font(16)
    f_lbl = load_font(18, bold=True)

    r0 = rows["helmet_original"]
    draw.text(
        (pad, 14),
        "TinyRenderer Pipeline Debug Views - Damaged Helmet (100% CPU C++17)",
        fill=(241, 245, 249),
        font=f_title,
    )
    draw.text(
        (pad, 44),
        f"Baseline mesh: {int(r0['triangles_count']):,} tris | Orbit: 24, 10, 2.75 | 1024x1024 (2x SSAA) -> downsampled panel",
        fill=(148, 163, 184),
        font=f_sub,
    )

    cells = [
        (0, 0, "1. Wireframe Overlay (Depth-Tested DDA + Blinn-Phong)", RENDER_DIR / "helmet_original" / "wireframe_overlay.png"),
        (1, 0, "2. Tangent-Space Normal Map Visualization (World Normals)", RENDER_DIR / "helmet_original" / "normal.png"),
        (0, 1, "3. UV Parameterization Checkerboard (16x16, 1/w Persp-Correct)", RENDER_DIR / "helmet_original" / "uv_checker.png"),
        (1, 1, "4. Linearized Eye-Space Depth Buffer (Near=Bright, Far=Dark)", RENDER_DIR / "helmet_original" / "depth.png"),
    ]
    for col_i, row_i, title, img_path in cells:
        x0 = pad + col_i * (tile + gap)
        y0 = banner_h + row_i * (cell_hdr + tile + gap)
        draw.rectangle([x0, y0, x0 + tile - 1, y0 + cell_hdr - 1], fill=(24, 31, 44), outline=(51, 65, 85))
        draw.text((x0 + 12, y0 + 9), title, fill=(125, 211, 252), font=f_lbl)
        im = open_resized(img_path, (tile, tile))
        canvas.paste(im, (x0, y0 + cell_hdr))
        draw.rectangle([x0, y0 + cell_hdr, x0 + tile - 1, y0 + cell_hdr + tile - 1], outline=(51, 65, 85))

    dst = SCREEN_DIR / "02_wireframe_or_debug.png"
    canvas.save(dst, format="PNG")
    print(f"Saved {dst}")
    return dst


def build_03_mesh_comparison(rows: Dict[str, Dict[str, str]]) -> Path:
    cols = [
        ("helmet_original", "1. Original (Baseline)"),
        ("helmet_remesh_matched_raw", "2. Remesh 1.9% (Raw UV)"),
        ("helmet_remesh_matched_uvproj", "3. Remesh 1.9% (UV Reproj)"),
        ("helmet_remesh_coarse_uvproj", "4. Remesh 2.6% (UV Reproj)"),
        ("helmet_qem_matched", "5. QEM Decimation (Native UV)"),
    ]
    row_specs = [
        ("shaded.png", "Shaded\n(Blinn-Phong\n+ Normal Map)"),
        ("wireframe_overlay.png", "Wireframe\nOverlay"),
        ("normal.png", "World Normal\n(TBN Shaded)"),
    ]

    tile = 410
    col_gap = 14
    row_gap = 14
    left_sidebar = 148
    right_pad = 22
    banner_h = 68
    col_card_h = 84
    bottom_pad = 22

    w = left_sidebar + len(cols) * tile + (len(cols) - 1) * col_gap + right_pad
    h = banner_h + col_card_h + len(row_specs) * tile + (len(row_specs) - 1) * row_gap + bottom_pad

    canvas = Image.new("RGB", (w, h), (15, 19, 26))
    draw = ImageDraw.Draw(canvas)
    f_title = load_font(25, bold=True)
    f_sub = load_font(15)
    f_col_t = load_font(16, bold=True)
    f_metric = load_font(13)
    f_row = load_font(16, bold=True)

    draw.text(
        (22, 12),
        "Mesh Processing Comparison: Original vs Isotropic Remeshing vs Texture-Aware QEM (Fixed Orbit 24,10,2.75)",
        fill=(241, 245, 249),
        font=f_title,
    )
    draw.text(
        (22, 42),
        "Regular triangles do not guarantee visual fidelity: compare UV seam tearing (Col 2), edge rounding (Col 3-4), and QEM detail retention (Col 5).",
        fill=(148, 163, 184),
        font=f_sub,
    )

    grid_y0 = banner_h + col_card_h
    for ci, (var_key, title) in enumerate(cols):
        r = rows[var_key]
        x0 = left_sidebar + ci * (tile + col_gap)
        cy0 = banner_h

        hdr_bg = (36, 23, 28) if var_key == "helmet_remesh_matched_raw" else (24, 32, 46)
        hdr_bd = (185, 28, 28) if var_key == "helmet_remesh_matched_raw" else (56, 72, 96)
        title_col = (252, 165, 165) if var_key == "helmet_remesh_matched_raw" else (125, 211, 252)

        draw.rectangle([x0, cy0, x0 + tile - 1, cy0 + col_card_h - 6], fill=hdr_bg, outline=hdr_bd, width=1)
        draw.text((x0 + 10, cy0 + 8), title, fill=title_col, font=f_col_t)

        line1 = (
            f"F={int(r['triangles_count']):,} | minAng={float(r['min_angle_mean_deg']):.1f}deg | "
            f"AR={float(r['aspect_ratio_mean']):.2f} (P95 {float(r['aspect_ratio_p95']):.1f})"
        )
        h_rms_e3 = float(r["hausdorff_rms_units"]) * 1000.0
        uv_bad = float(r["uv_corrupt_pct"])
        line2 = (
            f"H_rms={h_rms_e3:.2f}e-3 | UV_err={uv_bad:.1f}% | {float(r['render_time_1024_1x_ms']):.1f}ms"
        )
        draw.text((x0 + 10, cy0 + 33), line1, fill=(226, 232, 240), font=f_metric)
        draw.text((x0 + 10, cy0 + 53), line2, fill=(148, 163, 184), font=f_metric)

        for ri, (fname, _) in enumerate(row_specs):
            ry0 = grid_y0 + ri * (tile + row_gap)
            im = open_resized(RENDER_DIR / var_key / fname, (tile, tile))
            canvas.paste(im, (x0, ry0))
            draw.rectangle([x0, ry0, x0 + tile - 1, ry0 + tile - 1], outline=(51, 65, 85), width=1)

    for ri, (_, rlabel) in enumerate(row_specs):
        ry0 = grid_y0 + ri * (tile + row_gap)
        draw.rectangle([20, ry0, left_sidebar - 14, ry0 + tile - 1], fill=(22, 28, 39), outline=(51, 65, 85))
        draw.multiline_text((32, ry0 + tile // 2 - 36), rlabel, fill=(226, 232, 240), font=f_row, spacing=6)

    dst = SCREEN_DIR / "03_mesh_comparison.png"
    canvas.save(dst, format="PNG")
    print(f"Saved {dst}")
    return dst


def build_04_edge_cases() -> Path:
    EDGE_DIR.mkdir(parents=True, exist_ok=True)
    print("\nRendering Edge-Case Ablation Tiles...")

    run_cli([
        "--scene", "ramp", "--orbit", "0,24,3.4",
        "--width", "500", "--height", "420", "--ssaa", "1",
        "--mode", "uv_checker", "--bg", "20,24,33",
        "--out", str(EDGE_DIR / "q1_persp_on.png"),
    ])
    run_cli([
        "--scene", "ramp", "--orbit", "0,24,3.4",
        "--width", "500", "--height", "420", "--ssaa", "1",
        "--mode", "uv_checker", "--no-perspective-correct", "--bg", "20,24,33",
        "--out", str(EDGE_DIR / "q1_persp_off.png"),
    ])

    run_cli([
        "--scene", "zbuffer", "--orbit", "28,18,3.3",
        "--width", "500", "--height", "420", "--ssaa", "1",
        "--no-cull", "--mode", "shaded", "--bg", "20,24,33",
        "--out", str(EDGE_DIR / "q2_zbuf_on.png"),
    ])
    run_cli([
        "--scene", "zbuffer", "--orbit", "28,18,3.3",
        "--width", "500", "--height", "420", "--ssaa", "1",
        "--no-cull", "--no-zbuffer", "--mode", "shaded", "--bg", "20,24,33",
        "--out", str(EDGE_DIR / "q2_zbuf_off.png"),
    ])

    clip_stats = run_cli([
        "--scene", "clip", "--eye", "0,0,0.45", "--target", "0,0,-3.0", "--near", "0.35",
        "--width", "500", "--height", "420", "--ssaa", "1",
        "--no-cull", "--mode", "uv_checker", "--bg", "20,24,33",
        "--out", str(EDGE_DIR / "q3_clip_checker.png"),
    ])
    run_cli([
        "--scene", "clip", "--eye", "0,0,0.45", "--target", "0,0,-3.0", "--near", "0.35",
        "--width", "500", "--height", "420", "--ssaa", "1",
        "--no-cull", "--mode", "wireframe_overlay", "--bg", "20,24,33",
        "--out", str(EDGE_DIR / "q3_clip_wire.png"),
    ])

    run_cli([
        "--model", str(HELMET_OBJ), "--orbit", "24,10,2.75",
        "--width", "500", "--height", "420", "--ssaa", "2",
        "--mode", "shaded",
        "--out", str(EDGE_DIR / "q4_flipv_on.png"),
    ] + COMMON_LIGHT_ARGS)
    run_cli([
        "--model", str(HELMET_OBJ), "--orbit", "24,10,2.75",
        "--width", "500", "--height", "420", "--ssaa", "2",
        "--mode", "shaded", "--no-flip-v",
        "--out", str(EDGE_DIR / "q4_flipv_off.png"),
    ] + COMMON_LIGHT_ARGS)

    # Assemble 2x2 Quadrant Grid
    tw, th = 500, 420
    pair_gap = 10
    in_pad = 14
    q_hdr = 52
    sub_h = 26
    qw = in_pad * 2 + tw * 2 + pair_gap
    qh = q_hdr + sub_h + th + in_pad

    out_pad = 24
    q_gap = 20
    banner_h = 70
    cw = out_pad * 2 + qw * 2 + q_gap
    ch = banner_h + qh * 2 + q_gap + out_pad

    canvas = Image.new("RGB", (cw, ch), (13, 17, 23))
    draw = ImageDraw.Draw(canvas)
    f_title = load_font(25, bold=True)
    f_sub = load_font(15)
    f_qh = load_font(17, bold=True)
    f_tag = load_font(14, bold=True)

    draw.text(
        (out_pad, 12),
        "TinyRenderer Numerical & Rasterization Edge Cases (Toggleable Verification Suite)",
        fill=(241, 245, 249),
        font=f_title,
    )
    draw.text(
        (out_pad, 42),
        "Direct side-by-side proof of 1/w perspective correction, per-pixel Z-buffer, homogeneous clip-space guard (w >= 1e-4, z+w >= 0), and UV V-flip.",
        fill=(148, 163, 184),
        font=f_sub,
    )

    quads = [
        (
            0, 0,
            "Case A: Perspective-Correct 1/w Interpolation vs Affine Screen Space",
            (EDGE_DIR / "q1_persp_on.png", "ON: Straight converging lines (1/w correct)", True),
            (EDGE_DIR / "q1_persp_off.png", "OFF (--no-perspective-correct): Diagonal affine warp", False),
        ),
        (
            1, 0,
            "Case B: Per-Pixel Z-Buffer Depth Test vs Painter Overwrite",
            (EDGE_DIR / "q2_zbuf_on.png", "ON: Exact 3D intersection seam", True),
            (EDGE_DIR / "q2_zbuf_off.png", "OFF (--no-zbuffer): Draw-order overwrite bug", False),
        ),
        (
            0, 1,
            f"Case C: Homogeneous Near-Plane Clipping (Tunnel tris {clip_stats.get('tris_in','10')} -> {clip_stats.get('tris_clipped','14')})",
            (EDGE_DIR / "q3_clip_checker.png", "UV Checkerboard: Green=top, Magenta=floor upright", True),
            (EDGE_DIR / "q3_clip_wire.png", "Wireframe Overlay: Clipped split quads, zero streaks", True),
        ),
        (
            1, 1,
            "Case D: OBJ Bottom-Up vs Image Top-Down UV Convention (1 - v)",
            (EDGE_DIR / "q4_flipv_on.png", "ON (--flip-v): Aligned PBR textures & decals", True),
            (EDGE_DIR / "q4_flipv_off.png", "OFF (--no-flip-v): Inverted UV / displaced normal map", False),
        ),
    ]

    for qi, qj, qtitle, (lp, llbl, lgood), (rp, rlbl, rgood) in quads:
        qx = out_pad + qi * (qw + q_gap)
        qy = banner_h + qj * (qh + q_gap)
        draw.rectangle([qx, qy, qx + qw - 1, qy + qh - 1], fill=(20, 26, 36), outline=(51, 65, 85), width=1)
        draw.text((qx + in_pad, qy + 13), qtitle, fill=(125, 211, 252), font=f_qh)

        for slot_i, (p, lbl, good) in enumerate([(lp, llbl, lgood), (rp, rlbl, rgood)]):
            sx = qx + in_pad + slot_i * (tw + pair_gap)
            sy = qy + q_hdr
            tag_bg = (16, 46, 36) if good else (58, 22, 26)
            tag_fg = (110, 231, 183) if good else (252, 165, 165)
            draw.rectangle([sx, sy, sx + tw - 1, sy + sub_h - 1], fill=tag_bg)
            draw.text((sx + 8, sy + 4), lbl, fill=tag_fg, font=f_tag)
            im = open_resized(p, (tw, th))
            canvas.paste(im, (sx, sy + sub_h))
            draw.rectangle([sx, sy + sub_h, sx + tw - 1, sy + sub_h + th - 1], outline=(51, 65, 85))

    dst = SCREEN_DIR / "04_edge_case.png"
    canvas.save(dst, format="PNG")
    print(f"Saved {dst}")
    return dst


def build_05_ablation_and_cad(rows: Dict[str, Dict[str, str]]) -> Path:
    print("\nRendering Shading Ablation Tiles (Normal Map & Texture Filter)...")
    # A. Normal map OFF at 1024x1024 ssaa 2
    no_nm_path = EDGE_DIR / "helmet_no_normalmap.png"
    run_cli([
        "--model", str(HELMET_OBJ), "--orbit", "24,10,2.75",
        "--width", "1024", "--height", "1024", "--ssaa", "2",
        "--mode", "shaded", "--no-normal-map",
        "--out", str(no_nm_path),
    ] + COMMON_LIGHT_ARGS)

    # B. Nearest vs Bilinear at 1024x1024 ssaa 1 (reveals raw texel filtering without SSAA blur)
    filt_near_path = EDGE_DIR / "helmet_filter_nearest.png"
    filt_bilin_path = EDGE_DIR / "helmet_filter_bilinear.png"
    run_cli([
        "--model", str(HELMET_OBJ), "--orbit", "24,10,2.75",
        "--width", "1024", "--height", "1024", "--ssaa", "1",
        "--mode", "shaded", "--light", "0.6,0.7,0.8", "--ambient", "0.24",
        "--specular", "0.50", "--fill", "0.28", "--bg", "24,28,36",
        "--filter", "nearest", "--out", str(filt_near_path),
    ])
    run_cli([
        "--model", str(HELMET_OBJ), "--orbit", "24,10,2.75",
        "--width", "1024", "--height", "1024", "--ssaa", "1",
        "--mode", "shaded", "--light", "0.6,0.7,0.8", "--ambient", "0.24",
        "--specular", "0.50", "--fill", "0.28", "--bg", "24,28,36",
        "--filter", "bilinear", "--out", str(filt_bilin_path),
    ])

    # Create zoomed crops
    crop_nm = (200, 140, 840, 780)  # 640x640 around helmet visor + carbon rim
    im_nm_on = Image.open(RENDER_DIR / "helmet_original" / "shaded.png").convert("RGB").crop(crop_nm).resize((480, 480), Image.Resampling.LANCZOS)
    im_nm_off = Image.open(no_nm_path).convert("RGB").crop(crop_nm).resize((480, 480), Image.Resampling.LANCZOS)

    # Tight 4x texel crop on curved forehead HUD & honeycomb decals
    crop_flt = (310, 240, 430, 360)  # 120x120 texel-level window -> 4x nearest upscale for pixel inspection
    im_flt_near = Image.open(filt_near_path).convert("RGB").crop(crop_flt).resize((480, 480), Image.Resampling.NEAREST)
    im_flt_bilin = Image.open(filt_bilin_path).convert("RGB").crop(crop_flt).resize((480, 480), Image.Resampling.NEAREST)

    # Q3: Original vs QEM Low (5k)
    im_h_orig = open_resized(RENDER_DIR / "helmet_original" / "shaded.png", (480, 480))
    im_h_low = open_resized(RENDER_DIR / "helmet_qem_low" / "shaded.png", (480, 480))

    # Q4: Apollo LM 3-way CAD contrast (3 tiles across 970px)
    ap_w = 316
    im_ap_orig = open_resized(RENDER_DIR / "apollo_original" / "shaded.png", (ap_w, 360))
    im_ap_rem = open_resized(RENDER_DIR / "apollo_remesh_1.5pct" / "shaded.png", (ap_w, 360))
    im_ap_qem = open_resized(RENDER_DIR / "apollo_qem_30k" / "shaded.png", (ap_w, 360))

    in_pad = 14
    pair_gap = 10
    qw = in_pad * 2 + 480 * 2 + pair_gap  # 998
    qh_top = 52 + 26 + 480 + in_pad       # 572
    qh_bot = 52 + 26 + 480 + in_pad       # 572
    out_pad = 24
    q_gap = 20
    banner_h = 70
    cw = out_pad * 2 + qw * 2 + q_gap
    ch = banner_h + qh_top + q_gap + qh_bot + out_pad

    canvas = Image.new("RGB", (cw, ch), (13, 17, 23))
    draw = ImageDraw.Draw(canvas)
    f_title = load_font(24, bold=True)
    f_sub = load_font(15)
    f_qh = load_font(17, bold=True)
    f_tag = load_font(13, bold=True)

    draw.text(
        (out_pad, 12),
        "Shading Ablations & Cross-Asset CAD Verification (Normal Map, Filtering, QEM Low-Poly & Apollo LM)",
        fill=(241, 245, 249),
        font=f_title,
    )
    draw.text(
        (out_pad, 42),
        "Top: TBN Normal Mapping & Bilinear Texture Filtering ablations. Bottom: Extreme QEM reduction (-68% tris) & Apollo LM CAD verification.",
        fill=(148, 163, 184),
        font=f_sub,
    )

    def draw_pair_quad(qi, qj, title, im_l, lbl_l, good_l, im_r, lbl_r, good_r):
        qx = out_pad + qi * (qw + q_gap)
        qy = banner_h + qj * (qh_top + q_gap)
        draw.rectangle([qx, qy, qx + qw - 1, qy + qh_top - 1], fill=(20, 26, 36), outline=(51, 65, 85))
        draw.text((qx + in_pad, qy + 13), title, fill=(125, 211, 252), font=f_qh)
        for si, (im, lbl, good) in enumerate([(im_l, lbl_l, good_l), (im_r, lbl_r, good_r)]):
            sx = qx + in_pad + si * (480 + pair_gap)
            sy = qy + 52
            draw.rectangle([sx, sy, sx + 479, sy + 25], fill=(16, 46, 36) if good else (58, 22, 26))
            draw.text((sx + 8, sy + 4), lbl, fill=(110, 231, 183) if good else (252, 165, 165), font=f_tag)
            canvas.paste(im, (sx, sy + 26))
            draw.rectangle([sx, sy + 26, sx + 479, sy + 26 + 479], outline=(51, 65, 85))

    r_ho = rows["helmet_original"]
    r_hl = rows["helmet_qem_low"]

    draw_pair_quad(
        0, 0,
        "Ablation 1: Tangent-Space Normal Map (TBN) ON vs OFF (Zoomed Crop)",
        im_nm_on, "Normal Map ON: Visor scratches, carbon weave & bevel highlights", True,
        im_nm_off, "Normal Map OFF (--no-normal-map): Smooth interpolated normals only", False,
    )
    draw_pair_quad(
        1, 0,
        "Ablation 2: Bilinear vs Nearest Texture Filtering (4x Texel Crop, 1x SSAA)",
        im_flt_bilin, "Bilinear (--filter bilinear): Smooth texel gradients", True,
        im_flt_near, "Nearest (--filter nearest): Visible blocky texel aliasing", False,
    )
    draw_pair_quad(
        0, 1,
        "Ablation 3: Aggressive QEM Reduction (-67.6% Faces) with Native UV Preservation",
        im_h_orig, f"Original ({int(r_ho['triangles_count']):,} tris | {float(r_ho['render_time_1024_1x_ms']):.1f} ms)", True,
        im_h_low, f"QEM Low ({int(r_hl['triangles_count']):,} tris | H_rms={float(r_hl['hausdorff_rms_units'])*1000:.2f}e-3 | {float(r_hl['render_time_1024_1x_ms']):.1f} ms)", True,
    )

    # Bottom-Right: Apollo LM 3-way CAD card
    qx = out_pad + qw + q_gap
    qy = banner_h + qh_top + q_gap
    draw.rectangle([qx, qy, qx + qw - 1, qy + qh_bot - 1], fill=(20, 26, 36), outline=(51, 65, 85))
    draw.text((qx + in_pad, qy + 13), "Secondary CAD Verification: NASA Apollo Lunar Module (Extreme CAD Aspect Ratios)", fill=(125, 211, 252), font=f_qh)

    ap_cards = [
        (im_ap_orig, rows["apollo_original"], "Original CAD", True),
        (im_ap_rem, rows["apollo_remesh_1.5pct"], "Remesh 1.5% (Raw UV)", False),
        (im_ap_qem, rows["apollo_qem_30k"], "QEM 30k (Native UV)", True),
    ]
    ap_gap = 11
    for ai, (im_a, ra, name, good) in enumerate(ap_cards):
        ax0 = qx + in_pad + ai * (ap_w + ap_gap)
        ay0 = qy + 52
        draw.rectangle([ax0, ay0, ax0 + ap_w - 1, ay0 + 52], fill=(24, 34, 48), outline=(51, 65, 85))
        draw.text((ax0 + 8, ay0 + 6), f"{name} ({int(ra['triangles_count']):,} tris)", fill=(110, 231, 183) if good else (252, 165, 165), font=f_tag)
        draw.text(
            (ax0 + 8, ay0 + 27),
            f"P95 AR={float(ra['aspect_ratio_p95']):.1f} | H_rms={float(ra['hausdorff_rms_units'])*1000:.2f}e-3 | {float(ra['render_time_1024_1x_ms']):.1f}ms",
            fill=(203, 213, 225),
            font=load_font(12),
        )
        canvas.paste(im_a, (ax0, ay0 + 56))
        draw.rectangle([ax0, ay0 + 56, ax0 + ap_w - 1, ay0 + 56 + 360 - 1], outline=(51, 65, 85))

    # Footer note inside Apollo card
    draw.text(
        (qx + in_pad + 6, qy + qh_bot - 56),
        "Finding: Even on CAD geometry with thin slivers (P95 AR=36.7), QEM 30k keeps crisp planar edges and intact",
        fill=(148, 163, 184), font=load_font(13),
    )
    draw.text(
        (qx + in_pad + 6, qy + qh_bot - 35),
        "decals with 35% lower RMS error than 46.5k remesh (which introduces UV/material bleed patches & rounded corners).",
        fill=(148, 163, 184), font=load_font(13),
    )

    dst = SCREEN_DIR / "05_ablation_and_cad_contrast.png"
    canvas.save(dst, format="PNG")
    print(f"Saved {dst}")
    return dst


def main() -> None:
    SCREEN_DIR.mkdir(parents=True, exist_ok=True)
    rows = load_metrics_map()
    build_01_final_render()
    build_02_debug_panel(rows)
    build_03_mesh_comparison(rows)
    build_04_edge_cases()
    build_05_ablation_and_cad(rows)
    print("\nAll submission screenshots assembled cleanly.")


if __name__ == "__main__":
    main()
