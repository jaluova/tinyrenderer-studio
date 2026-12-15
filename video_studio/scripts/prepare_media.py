#!/usr/bin/env python3
"""Prepare authentic pure-CPU renders and stills for the TinyRenderer Editorial Remotion project."""

from __future__ import annotations

import concurrent.futures
import json
import re
import shutil
import subprocess
from pathlib import Path
from typing import Dict, List, Tuple

ROOT = Path(__file__).resolve().parent.parent.parent
VS_ROOT = Path(__file__).resolve().parent.parent
CLI_BIN = ROOT / "build" / "tinyrenderer_cli"
MEDIA_DIR = VS_ROOT / "public" / "media"
TELEMETRY_OUT = VS_ROOT / "src" / "data" / "telemetry.json"


def run_cli(args: List[str]) -> Dict[str, str]:
    proc = subprocess.run([str(CLI_BIN)] + args, cwd=str(ROOT), capture_output=True, text=True, check=True)
    lines = [ln.strip() for ln in proc.stdout.strip().splitlines() if ln.strip()]
    line = lines[-1] if lines else ""
    parsed: Dict[str, str] = {}
    for m in re.finditer(r"(\w+)=([^\s|]+)", line):
        parsed[m.group(1)] = m.group(2)
    return parsed


def run_batch(jobs: List[Tuple[str, List[str], Path]]) -> Dict[str, Dict[str, str]]:
    out: Dict[str, Dict[str, str]] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        fut_map = {ex.submit(run_cli, args): (key, path) for key, args, path in jobs}
        done = 0
        total = len(jobs)
        for fut in concurrent.futures.as_completed(fut_map):
            key, path = fut_map[fut]
            res = fut.result()
            if not path.exists():
                raise RuntimeError(f"Expected CLI output missing: {path}")
            out[key] = res
            done += 1
            if done % 30 == 0 or done == total:
                print(f"  progress: {done}/{total}")
    return out


def copy_stills() -> None:
    stills_root = MEDIA_DIR / "stills"
    pairs = [
        ("screenshots/01_final_render.png", "final_render.png"),
        ("experiments/renders/edge_cases/q1_persp_off.png", "edge_cases/q1_persp_off.png"),
        ("experiments/renders/edge_cases/q1_persp_on.png", "edge_cases/q1_persp_on.png"),
        ("experiments/renders/edge_cases/q2_zbuf_off.png", "edge_cases/q2_zbuf_off.png"),
        ("experiments/renders/edge_cases/q2_zbuf_on.png", "edge_cases/q2_zbuf_on.png"),
        ("experiments/renders/edge_cases/q3_clip_checker.png", "edge_cases/q3_clip_checker.png"),
        ("experiments/renders/edge_cases/q3_clip_wire.png", "edge_cases/q3_clip_wire.png"),
        ("experiments/renders/edge_cases/q4_flipv_off.png", "edge_cases/q4_flipv_off.png"),
        ("experiments/renders/edge_cases/q4_flipv_on.png", "edge_cases/q4_flipv_on.png"),
        ("experiments/renders/edge_cases/helmet_no_normalmap.png", "edge_cases/helmet_no_normalmap.png"),
        ("experiments/renders/edge_cases/helmet_filter_bilinear.png", "edge_cases/helmet_filter_bilinear.png"),
        ("experiments/renders/edge_cases/helmet_filter_nearest.png", "edge_cases/helmet_filter_nearest.png"),
        ("experiments/renders/helmet_original/shaded.png", "helmet_original/shaded.png"),
        ("experiments/renders/helmet_original/wireframe_overlay.png", "helmet_original/wireframe_overlay.png"),
        ("experiments/renders/helmet_original/normal.png", "helmet_original/normal.png"),
        ("experiments/renders/helmet_original/uv_checker.png", "helmet_original/uv_checker.png"),
        ("experiments/renders/helmet_remesh_coarse_uvproj/shaded.png", "helmet_remesh_coarse_uvproj/shaded.png"),
        ("experiments/renders/helmet_remesh_coarse_uvproj/wireframe_overlay.png", "helmet_remesh_coarse_uvproj/wireframe_overlay.png"),
        ("experiments/renders/helmet_remesh_coarse_uvproj/normal.png", "helmet_remesh_coarse_uvproj/normal.png"),
        ("experiments/renders/helmet_qem_matched/shaded.png", "helmet_qem_matched/shaded.png"),
        ("experiments/renders/helmet_qem_matched/wireframe_overlay.png", "helmet_qem_matched/wireframe_overlay.png"),
        ("experiments/renders/helmet_qem_matched/normal.png", "helmet_qem_matched/normal.png"),
        ("experiments/renders/helmet_remesh_matched_raw/shaded.png", "helmet_remesh_matched_raw/shaded.png"),
        ("experiments/renders/helmet_remesh_matched_raw/uv_checker.png", "helmet_remesh_matched_raw/uv_checker.png"),
        ("experiments/renders/helmet_remesh_matched_uvproj/shaded.png", "helmet_remesh_matched_uvproj/shaded.png"),
        ("experiments/renders/helmet_remesh_matched_uvproj/uv_checker.png", "helmet_remesh_matched_uvproj/uv_checker.png"),
        ("experiments/renders/apollo_original/shaded.png", "apollo_original/shaded.png"),
        ("experiments/renders/apollo_original/wireframe_overlay.png", "apollo_original/wireframe_overlay.png"),
        ("experiments/renders/apollo_remesh_1.5pct/shaded.png", "apollo_remesh_1.5pct/shaded.png"),
        ("experiments/renders/apollo_remesh_1.5pct/wireframe_overlay.png", "apollo_remesh_1.5pct/wireframe_overlay.png"),
        ("experiments/renders/apollo_qem_30k/shaded.png", "apollo_qem_30k/shaded.png"),
        ("experiments/renders/apollo_qem_30k/wireframe_overlay.png", "apollo_qem_30k/wireframe_overlay.png"),
    ]
    for src_rel, dst_rel in pairs:
        src = ROOT / src_rel
        dst = stills_root / dst_rel
        if not src.exists():
            raise FileNotFoundError(f"Missing still source: {src}")
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
    print(f"Copied {len(pairs)} verified stills to {stills_root}")


def main() -> None:
    if not CLI_BIN.exists():
        raise FileNotFoundError(f"Missing CLI binary: {CLI_BIN}")

    helmet_obj = ROOT / "assets" / "processed" / "damaged_helmet" / "model.obj"
    raw_obj = ROOT / "assets" / "processed" / "damaged_helmet_variants" / "helmet_remesh_matched_raw" / "model.obj"
    qem_obj = ROOT / "assets" / "processed" / "damaged_helmet_variants" / "helmet_qem_matched" / "model.obj"

    turn_dir = MEDIA_DIR / "turntable"
    dbg_dir = MEDIA_DIR / "debug"
    t3_dir = MEDIA_DIR / "turntable_3way"
    for d in (turn_dir, dbg_dir, t3_dir):
        d.mkdir(parents=True, exist_ok=True)

    # Sequence A: 90 angles of Damaged Helmet 720x720 1x SSAA
    print("Rendering Sequence A: 90-angle hero CPU turntable (720x720)...")
    jobs_a: List[Tuple[str, List[str], Path]] = []
    for i in range(90):
        yaw = 24.0 + i * 4.0
        p = turn_dir / f"frame_{i:03d}.png"
        jobs_a.append((
            f"a_{i:03d}",
            [
                "--model", str(helmet_obj),
                "--orbit", f"{yaw:.2f},10,2.75",
                "--width", "720", "--height", "720", "--ssaa", "1",
                "--bg", "14,17,23",
                "--light", "0.6,0.7,0.8", "--ambient", "0.24", "--specular", "0.50", "--fill", "0.28",
                "--mode", "shaded", "--out", str(p),
            ],
            p,
        ))
    res_a = run_batch(jobs_a)

    # Sequence B: 7 debug modes 800x800 2x SSAA
    print("Rendering Sequence B: 7 pixel-aligned debug modes (800x800, 2x SSAA)...")
    modes = ["shaded", "wireframe", "wireframe_overlay", "normal", "uv", "uv_checker", "depth"]
    jobs_b: List[Tuple[str, List[str], Path]] = []
    for mode in modes:
        p = dbg_dir / f"{mode}.png"
        jobs_b.append((
            mode,
            [
                "--model", str(helmet_obj),
                "--orbit", "24,10,2.75",
                "--width", "800", "--height", "800", "--ssaa", "2",
                "--bg", "14,17,23",
                "--light", "0.6,0.7,0.8", "--ambient", "0.24", "--specular", "0.50", "--fill", "0.28",
                "--mode", mode, "--out", str(p),
            ],
            p,
        ))
    res_b = run_batch(jobs_b)

    # Sequence C: 72 angles x 3 variants 480x480 1x SSAA
    print("Rendering Sequence C: 72x3 3-way synchronized CPU turntable (480x480)...")
    jobs_c: List[Tuple[str, List[str], Path]] = []
    variants = [("orig", helmet_obj), ("raw", raw_obj), ("qem", qem_obj)]
    for i in range(72):
        yaw = 24.0 + i * 5.0
        for vkey, vobj in variants:
            p = t3_dir / f"{vkey}_{i:03d}.png"
            jobs_c.append((
                f"{vkey}_{i:03d}",
                [
                    "--model", str(vobj),
                    "--orbit", f"{yaw:.2f},10,2.75",
                    "--width", "480", "--height", "480", "--ssaa", "1",
                    "--bg", "14,17,23",
                    "--light", "0.6,0.7,0.8", "--ambient", "0.24", "--specular", "0.50", "--fill", "0.28",
                    "--mode", "shaded", "--out", str(p),
                ],
                p,
            ))
    res_c = run_batch(jobs_c)

    copy_stills()

    telemetry = {
        "hero_turntable": [
            {
                "index": i,
                "yaw": round((24.0 + i * 4.0) % 360.0, 2),
                "time_ms": float(res_a[f"a_{i:03d}"].get("time_ms", 0.0)),
                "tris_drawn": int(res_a[f"a_{i:03d}"].get("tris_drawn", 0)),
            }
            for i in range(90)
        ],
        "debug_modes": {
            mode: {
                "time_ms": float(res_b[mode].get("time_ms", 0.0)),
                "tris_drawn": int(res_b[mode].get("tris_drawn", 0)),
            }
            for mode in modes
        },
        "three_way": [
            {
                "index": i,
                "yaw": round((24.0 + i * 5.0) % 360.0, 2),
                "orig_ms": float(res_c[f"orig_{i:03d}"].get("time_ms", 0.0)),
                "raw_ms": float(res_c[f"raw_{i:03d}"].get("time_ms", 0.0)),
                "qem_ms": float(res_c[f"qem_{i:03d}"].get("time_ms", 0.0)),
            }
            for i in range(72)
        ],
    }
    TELEMETRY_OUT.parent.mkdir(parents=True, exist_ok=True)
    TELEMETRY_OUT.write_text(json.dumps(telemetry, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Wrote real telemetry JSON to {TELEMETRY_OUT}")


if __name__ == "__main__":
    main()
