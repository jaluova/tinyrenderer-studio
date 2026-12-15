#!/usr/bin/env python3
"""
Generate all pure-CPU rendered assets and real telemetry for TinyRenderer Demo Video v2 (78 bars).
Executed strictly sequentially to preserve single-run CPU timing accuracy in telemetry_v2.json.
"""

from __future__ import annotations

import json
import math
import re
import subprocess
from pathlib import Path
from typing import Dict, List

ROOT = Path(__file__).resolve().parents[2]
CLI_BIN = ROOT / "build" / "tinyrenderer_cli"
HELMET_OBJ = ROOT / "assets" / "processed" / "damaged_helmet" / "model.obj"
REMESH_COARSE_OBJ = ROOT / "assets" / "processed" / "damaged_helmet_variants" / "helmet_remesh_coarse_uvproj" / "model.obj"
QEM_MATCHED_OBJ = ROOT / "assets" / "processed" / "damaged_helmet_variants" / "helmet_qem_matched" / "model.obj"
PDF_PATH = ROOT / "report" / "TinyRenderer_Technical_Report.pdf"

WORK_DIR = ROOT / "video_studio" / ".work"
OUT_DIR = ROOT / "video_studio" / "public" / "media" / "v2"
TELEMETRY_PATH = OUT_DIR / "telemetry_v2.json"

BG_FLAG = "7,8,11"
ORBIT_FLAG = "24,10,2.75"


def run_cli(args: List[str]) -> Dict[str, float]:
    cmd = [str(CLI_BIN)] + args
    proc = subprocess.run(cmd, cwd=str(ROOT), capture_output=True, text=True, check=True)
    line = proc.stdout.strip().splitlines()[-1] if proc.stdout.strip() else ""
    parsed: Dict[str, str] = {}
    for m in re.finditer(r"(\w+)=([^\s|]+)", line):
        parsed[m.group(1)] = m.group(2)
    return {
        "time_ms": float(parsed.get("time_ms", 0.0)),
        "tris_drawn": int(parsed.get("tris_drawn", 0)),
        "tris_in": int(parsed.get("tris_in", 0)),
    }


def make_grey_obj(src_obj: Path, dst_obj: Path, max_faces: int | None = None) -> int:
    """Copy OBJ removing mtllib/usemtl so Renderer uses default grey Kd=0.82; optionally truncate f lines."""
    lines = src_obj.read_text(encoding="utf-8").splitlines()
    out_lines: List[str] = []
    face_count = 0
    for ln in lines:
        s = ln.lstrip()
        if s.startswith("mtllib ") or s.startswith("usemtl "):
            continue
        if s.startswith("f "):
            if max_faces is not None and face_count >= max_faces:
                continue
            face_count += 1
        out_lines.append(ln)
    dst_obj.write_text("\n".join(out_lines) + "\n", encoding="utf-8")
    return face_count


def main() -> None:
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    for sub in ["l4", "l5", "l6", "l7", "l8", "l9", "finale", "r1", "r2", "arena", "trio"]:
        (OUT_DIR / sub).mkdir(parents=True, exist_ok=True)

    telemetry: Dict[str, object] = {}

    # 1. Grey helmet OBJ (verify default grey shading)
    grey_obj = WORK_DIR / "helmet_grey.obj"
    total_faces = make_grey_obj(HELMET_OBJ, grey_obj, max_faces=None)
    print(f"Created grey helmet OBJ ({total_faces} faces): {grey_obj}")

    # 2. L4: 24 geometric progression truncated wireframe stages (1 -> total_faces)
    print("Rendering L4 (24 wireframe mesh growth stages)...")
    raw_targets = [
        round(total_faces ** (i / 23.0)) if i > 0 else 1
        for i in range(24)
    ]
    # Guarantee strict monotonic progression ending at total_faces
    l4_counts: List[int] = []
    for c in raw_targets:
        val = max(1, min(total_faces, c))
        if l4_counts and val <= l4_counts[-1]:
            val = min(total_faces, l4_counts[-1] + 1)
        l4_counts.append(val)
    l4_counts[0] = 1
    l4_counts[-1] = total_faces

    l4_stats = []
    l4_obj = WORK_DIR / "helmet_l4_stage.obj"
    for i, n_faces in enumerate(l4_counts):
        actual_faces = make_grey_obj(HELMET_OBJ, l4_obj, max_faces=n_faces)
        out_png = OUT_DIR / "l4" / f"stage_{i:02d}.png"
        st = run_cli([
            "--model", str(l4_obj),
            "--orbit", ORBIT_FLAG,
            "--mode", "wireframe",
            "--width", "1080", "--height", "1080", "--ssaa", "1",
            "--bg", BG_FLAG,
            "--out", str(out_png),
        ])
        l4_stats.append({
            "index": i,
            "faces": actual_faces,
            "tris_drawn": st["tris_drawn"],
            "time_ms": st["time_ms"],
        })
    telemetry["l4"] = l4_stats
    print(f"  L4 done: 1..{total_faces} faces ({l4_stats[0]['time_ms']}..{l4_stats[-1]['time_ms']} ms)")

    # 3. L5: --no-zbuffer (test --no-cull vs default culling to pick clearer overlap demo)
    print("Rendering L5 (--no-zbuffer)...")
    st_l5_nocull = run_cli([
        "--model", str(grey_obj), "--orbit", ORBIT_FLAG,
        "--no-zbuffer", "--no-cull",
        "--width", "1080", "--height", "1080", "--ssaa", "1",
        "--bg", BG_FLAG, "--out", str(OUT_DIR / "l5" / "nozbuf_nocull.png"),
    ])
    st_l5_cull = run_cli([
        "--model", str(grey_obj), "--orbit", ORBIT_FLAG,
        "--no-zbuffer",
        "--width", "1080", "--height", "1080", "--ssaa", "1",
        "--bg", BG_FLAG, "--out", str(OUT_DIR / "l5" / "nozbuf.png"),
    ])
    telemetry["l5_nozbuf"] = st_l5_cull
    telemetry["l5_nozbuf_nocull"] = st_l5_nocull
    print(f"  L5 cull={st_l5_cull['time_ms']}ms, nocull={st_l5_nocull['time_ms']}ms")

    # 4. L6: Z-buffer reveal (depth map + clean grey shaded)
    print("Rendering L6 (depth + clean grey)...")
    st_l6_depth = run_cli([
        "--model", str(grey_obj), "--orbit", ORBIT_FLAG,
        "--mode", "depth", "--width", "1080", "--height", "1080", "--ssaa", "1",
        "--bg", BG_FLAG, "--out", str(OUT_DIR / "l6" / "depth.png"),
    ])
    st_l6_grey = run_cli([
        "--model", str(grey_obj), "--orbit", ORBIT_FLAG,
        "--mode", "shaded", "--width", "1080", "--height", "1080", "--ssaa", "1",
        "--bg", BG_FLAG, "--out", str(OUT_DIR / "l6" / "grey.png"),
    ])
    telemetry["l6_depth"] = st_l6_depth
    telemetry["l6_grey"] = st_l6_grey

    # 5. L7: 48 orbiting light directions on grey helmet
    print("Rendering L7 (48 orbiting light directions)...")
    l7_stats = []
    for i in range(48):
        theta = 2.0 * math.pi * (i / 48.0)
        lx, ly, lz = math.cos(theta), 0.55, math.sin(theta)
        st = run_cli([
            "--model", str(grey_obj), "--orbit", ORBIT_FLAG,
            "--light", f"{lx:.4f},{ly:.4f},{lz:.4f}",
            "--width", "1080", "--height", "1080", "--ssaa", "1",
            "--bg", BG_FLAG, "--out", str(OUT_DIR / "l7" / f"light_{i:02d}.png"),
        ])
        l7_stats.append({"index": i, "theta_deg": round(360.0 * i / 48.0, 1), **st})
    telemetry["l7"] = l7_stats

    # 6. L8: Texture V-flip (--no-flip-v vs default)
    print("Rendering L8 (--no-flip-v vs default)...")
    telemetry["l8_flip_off"] = run_cli([
        "--model", str(HELMET_OBJ), "--orbit", ORBIT_FLAG,
        "--no-flip-v", "--width", "1080", "--height", "1080", "--ssaa", "1",
        "--bg", BG_FLAG, "--out", str(OUT_DIR / "l8" / "flip_off.png"),
    ])
    telemetry["l8_flip_on"] = run_cli([
        "--model", str(HELMET_OBJ), "--orbit", ORBIT_FLAG,
        "--width", "1080", "--height", "1080", "--ssaa", "1",
        "--bg", BG_FLAG, "--out", str(OUT_DIR / "l8" / "flip_on.png"),
    ])

    # 7. L9: Normal map (--no-normal-map vs full, 1080x1080 2x SSAA)
    print("Rendering L9 (normal map 2x SSAA)...")
    telemetry["l9_nonormal"] = run_cli([
        "--model", str(HELMET_OBJ), "--orbit", ORBIT_FLAG,
        "--no-normal-map", "--width", "1080", "--height", "1080", "--ssaa", "2",
        "--bg", BG_FLAG, "--out", str(OUT_DIR / "l9" / "nonormal.png"),
    ])
    telemetry["l9_full"] = run_cli([
        "--model", str(HELMET_OBJ), "--orbit", ORBIT_FLAG,
        "--width", "1080", "--height", "1080", "--ssaa", "2",
        "--bg", BG_FLAG, "--out", str(OUT_DIR / "l9" / "full.png"),
    ])

    # 8. Finale: 160-frame 1080x1080 360 turntable
    print("Rendering Finale (160 frames 1080x1080 turntable)...")
    finale_stats = []
    for i in range(160):
        yaw = 24.0 + 360.0 * (i / 160.0)
        st = run_cli([
            "--model", str(HELMET_OBJ), "--orbit", f"{yaw:.2f},10,2.75",
            "--width", "1080", "--height", "1080", "--ssaa", "1",
            "--bg", BG_FLAG, "--out", str(OUT_DIR / "finale" / f"f_{i:03d}.png"),
        ])
        finale_stats.append({"index": i, "yaw": round(yaw, 2), **st})
    telemetry["finale"] = finale_stats

    # 9. R1 & R2 HD re-renders (1200x1008)
    print("Rendering R1 & R2 HD edge-case plates (1200x1008)...")
    telemetry["r1_persp_off"] = run_cli([
        "--scene", "ramp", "--orbit", "0,24,3.4",
        "--width", "1200", "--height", "1008", "--ssaa", "1",
        "--mode", "uv_checker", "--no-perspective-correct", "--bg", BG_FLAG,
        "--out", str(OUT_DIR / "r1" / "persp_off.png"),
    ])
    telemetry["r1_persp_on"] = run_cli([
        "--scene", "ramp", "--orbit", "0,24,3.4",
        "--width", "1200", "--height", "1008", "--ssaa", "1",
        "--mode", "uv_checker", "--bg", BG_FLAG,
        "--out", str(OUT_DIR / "r1" / "persp_on.png"),
    ])
    telemetry["r2_clip_checker"] = run_cli([
        "--scene", "clip", "--eye", "0,0,0.45", "--target", "0,0,-3.0", "--near", "0.35",
        "--width", "1200", "--height", "1008", "--ssaa", "1",
        "--no-cull", "--mode", "uv_checker", "--bg", BG_FLAG,
        "--out", str(OUT_DIR / "r2" / "clip_checker.png"),
    ])
    telemetry["r2_clip_wire"] = run_cli([
        "--scene", "clip", "--eye", "0,0,0.45", "--target", "0,0,-3.0", "--near", "0.35",
        "--width", "1200", "--height", "1008", "--ssaa", "1",
        "--no-cull", "--mode", "wireframe_overlay", "--bg", BG_FLAG,
        "--out", str(OUT_DIR / "r2" / "clip_wire.png"),
    ])

    # 10. Arena 240-frame synchronized dual turntables (720x720)
    print("Rendering Arena dual 240-frame turntables (remesh_coarse vs qem_matched)...")
    arena_stats = []
    for i in range(240):
        yaw = 24.0 + 360.0 * (i / 240.0)
        st_r = run_cli([
            "--model", str(REMESH_COARSE_OBJ), "--orbit", f"{yaw:.2f},10,2.75",
            "--width", "720", "--height", "720", "--ssaa", "1",
            "--bg", BG_FLAG, "--out", str(OUT_DIR / "arena" / f"remesh_{i:03d}.png"),
        ])
        st_q = run_cli([
            "--model", str(QEM_MATCHED_OBJ), "--orbit", f"{yaw:.2f},10,2.75",
            "--width", "720", "--height", "720", "--ssaa", "1",
            "--bg", BG_FLAG, "--out", str(OUT_DIR / "arena" / f"qem_{i:03d}.png"),
        ])
        arena_stats.append({
            "index": i,
            "yaw": round(yaw, 2),
            "remesh_ms": st_r["time_ms"],
            "qem_ms": st_q["time_ms"],
        })
    telemetry["arena"] = arena_stats

    # 11. Trio report page 1 thumbnail
    print("Rendering Trio report cover thumbnail...")
    subprocess.run(
        ["pdftoppm", "-r", "110", "-png", "-f", "1", "-l", "1", "-singlefile", str(PDF_PATH), str(OUT_DIR / "trio" / "report_p1")],
        cwd=str(ROOT),
        check=True,
    )

    TELEMETRY_PATH.write_text(json.dumps(telemetry, indent=2), encoding="utf-8")
    print(f"All v2 full assets generated! Telemetry saved -> {TELEMETRY_PATH}")


if __name__ == "__main__":
    main()
