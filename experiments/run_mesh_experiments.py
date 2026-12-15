#!/usr/bin/env python3
"""
Phase 2 automated mesh processing, quantitative evaluation, and fixed-camera CPU
rendering pipeline for TinyRenderer.

Generates variants of the hero asset (damaged_helmet) and secondary CAD contrast
(apollo_lm) under assets/processed/*_variants/, computes mesh quality metrics,
bidirectional Hausdorff distances, UV drift statistics, and 1024x1024 1x SSAA CPU
render timings (median of 3 runs), exports experiments/metrics.csv and
experiments/helmet_distributions.npz, and renders fixed-camera PNG suites under
experiments/renders/.
"""

from __future__ import annotations

import csv
import math
import re
import statistics
import subprocess
import time
from collections import defaultdict, deque
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

import numpy as np
import pymeshlab as ml
from scipy.spatial import cKDTree


ROOT = Path(__file__).resolve().parent.parent
CLI_BIN = ROOT / "build" / "tinyrenderer_cli"
EXP_DIR = ROOT / "experiments"
RENDER_DIR = EXP_DIR / "renders"

HELMET_ORIG_OBJ = ROOT / "assets" / "processed" / "damaged_helmet" / "model.obj"
HELMET_VARIANTS_DIR = ROOT / "assets" / "processed" / "damaged_helmet_variants"

APOLLO_ORIG_OBJ = ROOT / "assets" / "processed" / "apollo_lm" / "model.obj"
APOLLO_VARIANTS_DIR = ROOT / "assets" / "processed" / "apollo_lm_variants"

# Unified fixed camera and lighting settings across all comparable variants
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

HELMET_ORBIT = "24,10,2.75"
APOLLO_ORBIT = "32,18,2.95"


def parse_obj_face_materials(obj_path: Path) -> List[str]:
    """Read usemtl assignments for every triangle face in an OBJ file (1:1 order)."""
    mats: List[str] = []
    cur_mat = "default"
    with obj_path.open("r", encoding="utf-8", errors="replace") as f:
        for raw in f:
            line = raw.strip()
            if not line or line[0] == "#":
                continue
            if line.startswith("usemtl "):
                cur_mat = line[7:].strip() or "default"
            elif line.startswith("f "):
                tokens = line[2:].split()
                if len(tokens) >= 3:
                    # Match Core's fan triangulation for n-gons >= 3
                    for _ in range(1, len(tokens) - 1):
                        mats.append(cur_mat)
    return mats


def sanitize_normals(normals: np.ndarray, verts: np.ndarray, faces: np.ndarray) -> np.ndarray:
    """Ensure every vertex normal is unit length; fall back to geometric face/default normal."""
    out = np.asarray(normals, dtype=np.float64).copy()
    if out.shape != verts.shape:
        out = np.zeros_like(verts, dtype=np.float64)
    lens = np.linalg.norm(out, axis=1)
    bad = ~np.isfinite(lens) | (lens < 1e-8)
    if np.any(bad):
        # Accumulate face normals into bad vertices
        v0 = verts[faces[:, 0]]
        v1 = verts[faces[:, 1]]
        v2 = verts[faces[:, 2]]
        fn = np.cross(v1 - v0, v2 - v0)
        acc = np.zeros_like(verts, dtype=np.float64)
        for k in range(3):
            np.add.at(acc, faces[:, k], fn)
        acc_len = np.linalg.norm(acc, axis=1)
        fixable = bad & (acc_len > 1e-8)
        out[fixable] = acc[fixable] / acc_len[fixable, None]
        still_bad = ~np.isfinite(np.linalg.norm(out, axis=1)) | (np.linalg.norm(out, axis=1) < 1e-8)
        out[still_bad] = np.array([0.0, 0.0, 1.0])
    lens = np.linalg.norm(out, axis=1, keepdims=True)
    out /= np.maximum(lens, 1e-12)
    return out


def export_obj_with_wedges(
    out_obj: Path,
    mtl_rel: str,
    verts: np.ndarray,
    faces: np.ndarray,
    wedge_uvs: np.ndarray,
    normals: np.ndarray,
    face_materials: Sequence[str],
    comment: str,
) -> None:
    """
    Write a Wavefront OBJ referencing an existing external .mtl (preserving all
    normal/AO/emissive/roughness maps cleanly) with deduplicated vt coordinates and
    exact per-wedge v/vt/vn indexing.
    """
    out_obj.parent.mkdir(parents=True, exist_ok=True)
    verts = np.asarray(verts, dtype=np.float64)
    faces = np.asarray(faces, dtype=np.int64)
    wuv = np.asarray(wedge_uvs, dtype=np.float64).reshape(len(faces), 3, 2)
    norms = sanitize_normals(normals, verts, faces)

    # Quantize & deduplicate UVs to keep OBJ compact while keeping wedge accuracy
    uv_flat = wuv.reshape(-1, 2)
    uv_idx_map: Dict[Tuple[float, float], int] = {}
    unique_uvs: List[Tuple[float, float]] = []
    face_vt_indices = np.empty(len(uv_flat), dtype=np.int64)

    for i, (u, v) in enumerate(uv_flat):
        if not (math.isfinite(u) and math.isfinite(v)):
            u, v = 0.0, 0.0
        key = (round(float(u), 6), round(float(v), 6))
        idx = uv_idx_map.get(key)
        if idx is None:
            idx = len(unique_uvs) + 1
            uv_idx_map[key] = idx
            unique_uvs.append(key)
        face_vt_indices[i] = idx

    face_vt_tri = face_vt_indices.reshape(len(faces), 3)

    # Group faces by material so we minimize usemtl switches
    mat_groups: Dict[str, List[int]] = defaultdict(list)
    for fi, mname in enumerate(face_materials):
        mat_groups[mname].append(fi)

    with out_obj.open("w", encoding="utf-8") as f:
        f.write(f"# Generated by experiments/run_mesh_experiments.py\n")
        f.write(f"# {comment}\n")
        f.write(f"mtllib {mtl_rel}\n")
        f.write(f"o mesh\n")

        for p in verts:
            f.write(f"v {p[0]:.6f} {p[1]:.6f} {p[2]:.6f}\n")
        for u, v in unique_uvs:
            f.write(f"vt {u:.6f} {v:.6f}\n")
        for n in norms:
            f.write(f"vn {n[0]:.6f} {n[1]:.6f} {n[2]:.6f}\n")

        for mat_name, f_indices in mat_groups.items():
            f.write(f"usemtl {mat_name}\n")
            for fi in f_indices:
                v0, v1, v2 = int(faces[fi, 0]) + 1, int(faces[fi, 1]) + 1, int(faces[fi, 2]) + 1
                t0, t1, t2 = int(face_vt_tri[fi, 0]), int(face_vt_tri[fi, 1]), int(face_vt_tri[fi, 2])
                f.write(f"f {v0}/{t0}/{v0} {v1}/{t1}/{v1} {v2}/{t2}/{v2}\n")


def compute_triangle_quality(verts: np.ndarray, faces: np.ndarray) -> Tuple[Dict[str, float], np.ndarray, np.ndarray]:
    """
    Compute exact per-triangle minimum interior angles (deg) and normalized
    equilateral aspect ratios (1.0 for equilateral triangle), plus summary stats.
    Matches scripts/fetch_assets.py definitions verbatim.
    """
    v0 = verts[faces[:, 0]]
    v1 = verts[faces[:, 1]]
    v2 = verts[faces[:, 2]]
    e0 = v1 - v0
    e1 = v2 - v1
    e2 = v0 - v2

    l0 = np.linalg.norm(e0, axis=1)
    l1 = np.linalg.norm(e1, axis=1)
    l2 = np.linalg.norm(e2, axis=1)

    areas = 0.5 * np.linalg.norm(np.cross(e0, -e2), axis=1)
    valid = (l0 > 1e-12) & (l1 > 1e-12) & (l2 > 1e-12) & (areas > 1e-12)
    l0 = l0[valid]
    l1 = l1[valid]
    l2 = l2[valid]
    areas = areas[valid]

    def safe_angle(a: np.ndarray, b: np.ndarray, c: np.ndarray) -> np.ndarray:
        cos_a = np.clip((b * b + c * c - a * a) / (2.0 * b * c), -1.0, 1.0)
        return np.degrees(np.arccos(cos_a))

    ang0 = safe_angle(l0, l1, l2)
    ang1 = safe_angle(l1, l2, l0)
    ang2 = safe_angle(l2, l0, l1)
    min_angles = np.minimum(np.minimum(ang0, ang1), ang2)

    max_e = np.maximum(np.maximum(l0, l1), l2)
    perim = l0 + l1 + l2
    aspect_eq = (max_e * perim) / (4.0 * math.sqrt(3.0) * areas)

    mean_area = float(np.mean(areas))
    area_cv = float(np.std(areas) / mean_area) if mean_area > 1e-12 else 0.0

    summary = {
        "min_angle_mean_deg": float(np.mean(min_angles)),
        "min_angle_p5_deg": float(np.percentile(min_angles, 5)),
        "aspect_ratio_mean": float(np.mean(aspect_eq)),
        "aspect_ratio_p95": float(np.percentile(aspect_eq, 95)),
        "area_cv": area_cv,
    }
    return summary, min_angles.astype(np.float32), aspect_eq.astype(np.float32)


def closest_bary_on_tris(
    P: np.ndarray, A: np.ndarray, B: np.ndarray, C: np.ndarray
) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """
    Exact vectorized closest-point-on-triangle projection (Ericson, Real-Time
    Collision Detection Ch. 5.1.5) over P (N, 3) vs candidate triangles A,B,C (N, K, 3).
    Returns (best_k (N,), best_bary (N, 3), best_dist2 (N,)).
    """
    P_ = P[:, None, :]
    ab = B - A
    ac = C - A
    ap = P_ - A
    d1 = np.einsum("nki,nki->nk", ab, ap)
    d2 = np.einsum("nki,nki->nk", ac, ap)
    bp = P_ - B
    d3 = np.einsum("nki,nki->nk", ab, bp)
    d4 = np.einsum("nki,nki->nk", ac, bp)
    cp = P_ - C
    d5 = np.einsum("nki,nki->nk", ab, cp)
    d6 = np.einsum("nki,nki->nk", ac, cp)

    N, K = d1.shape
    u = np.zeros((N, K), dtype=np.float64)
    v = np.zeros((N, K), dtype=np.float64)
    w = np.zeros((N, K), dtype=np.float64)
    done = np.zeros((N, K), dtype=bool)

    m = (d1 <= 0.0) & (d2 <= 0.0)
    u[m] = 1.0
    done |= m

    m = (~done) & (d3 >= 0.0) & (d4 <= d3)
    v[m] = 1.0
    done |= m

    vc = d1 * d4 - d3 * d2
    m = (~done) & (vc <= 0.0) & (d1 >= 0.0) & (d3 <= 0.0)
    t = d1[m] / np.maximum(1e-15, d1[m] - d3[m])
    u[m] = 1.0 - t
    v[m] = t
    done |= m

    m = (~done) & (d6 >= 0.0) & (d5 <= d6)
    w[m] = 1.0
    done |= m

    vb = d5 * d2 - d1 * d6
    m = (~done) & (vb <= 0.0) & (d2 >= 0.0) & (d6 <= 0.0)
    t = d2[m] / np.maximum(1e-15, d2[m] - d6[m])
    u[m] = 1.0 - t
    w[m] = t
    done |= m

    va = d3 * d6 - d5 * d4
    m = (~done) & (va <= 0.0) & ((d4 - d3) >= 0.0) & ((d5 - d6) >= 0.0)
    denom_bc = np.maximum(1e-15, (d4[m] - d3[m]) + (d5[m] - d6[m]))
    t = (d4[m] - d3[m]) / denom_bc
    v[m] = 1.0 - t
    w[m] = t
    done |= m

    m = ~done
    denom = np.maximum(1e-15, va[m] + vb[m] + vc[m])
    v[m] = vb[m] / denom
    w[m] = vc[m] / denom
    u[m] = 1.0 - v[m] - w[m]

    Q = u[:, :, None] * A + v[:, :, None] * B + w[:, :, None] * C
    dist2 = np.sum((Q - P_) ** 2, axis=2)
    best = np.argmin(dist2, axis=1)
    idx_n = np.arange(N)
    bary = np.stack([u[idx_n, best], v[idx_n, best], w[idx_n, best]], axis=1)
    return best, bary, dist2[idx_n, best]


class ReferenceGeometryIndex:
    """
    Builds UV islands and spatial KD-trees on the immutable baseline mesh for:
      1. Island-Consistent Barycentric UV Re-Projection onto remeshed meshes
      2. Material ID transfer (multi-material Apollo LM)
      3. UV centroid drift measurement vs original faces
    """

    def __init__(self, obj_path: Path) -> None:
        ms = ml.MeshSet()
        ms.load_new_mesh(str(obj_path))
        m = ms.current_mesh()
        self.verts = np.asarray(m.vertex_matrix(), dtype=np.float64)
        self.faces = np.asarray(m.face_matrix(), dtype=np.int64)
        self.wedge_uvs = np.asarray(m.wedge_tex_coord_matrix(), dtype=np.float64).reshape(-1, 3, 2)
        self.centroids = self.verts[self.faces].mean(axis=1)
        self.uv_centroids = self.wedge_uvs.mean(axis=1)
        self.face_materials = parse_obj_face_materials(obj_path)
        self.centroid_tree = cKDTree(self.centroids)

        # Build connected UV islands by shared quantized UV edges (prevents seam interpolation!)
        edge_to_faces: Dict[Tuple[Tuple[float, float], Tuple[float, float]], List[int]] = defaultdict(list)
        for fi in range(len(self.faces)):
            uv = self.wedge_uvs[fi]
            keys = [(round(float(uv[k, 0]), 4), round(float(uv[k, 1]), 4)) for k in range(3)]
            for a, b in ((0, 1), (1, 2), (2, 0)):
                ek = (keys[a], keys[b]) if keys[a] <= keys[b] else (keys[b], keys[a])
                edge_to_faces[ek].append(fi)

        self.island_id = np.full(len(self.faces), -1, dtype=np.int32)
        cur_id = 0
        for start in range(len(self.faces)):
            if self.island_id[start] != -1:
                continue
            q = deque([start])
            self.island_id[start] = cur_id
            while q:
                u = q.popleft()
                uv = self.wedge_uvs[u]
                keys = [(round(float(uv[k, 0]), 4), round(float(uv[k, 1]), 4)) for k in range(3)]
                for a, b in ((0, 1), (1, 2), (2, 0)):
                    ek = (keys[a], keys[b]) if keys[a] <= keys[b] else (keys[b], keys[a])
                    for nb in edge_to_faces[ek]:
                        if self.island_id[nb] == -1:
                            self.island_id[nb] = cur_id
                            q.append(nb)
            cur_id += 1
        self.num_islands = cur_id

        island_faces: Dict[int, List[int]] = defaultdict(list)
        for fi, isl in enumerate(self.island_id):
            island_faces[int(isl)].append(fi)
        self.island_face_arr: Dict[int, np.ndarray] = {}
        self.island_trees: Dict[int, cKDTree] = {}
        for isl, flist in island_faces.items():
            arr = np.asarray(flist, dtype=np.int64)
            self.island_face_arr[isl] = arr
            self.island_trees[isl] = cKDTree(self.centroids[arr])

    def transfer_materials(self, verts: np.ndarray, faces: np.ndarray) -> List[str]:
        if len(set(self.face_materials)) <= 1:
            mat = self.face_materials[0] if self.face_materials else "mat_0"
            return [mat] * len(faces)
        c = verts[faces].mean(axis=1)
        _, idx = self.centroid_tree.query(c)
        return [self.face_materials[int(i)] for i in idx]

    def reproject_uvs_by_island(self, verts: np.ndarray, faces: np.ndarray) -> np.ndarray:
        """
        Assign each target face to its nearest original UV island (via exact centroid-to-
        triangle distance), then project all 3 corners of that face onto triangles belonging
        strictly to that same UV island so wedge UVs never cross UV seam boundaries.
        """
        c = verts[faces].mean(axis=1)
        k_top = min(8, len(self.faces))
        _, cand_c = self.centroid_tree.query(c, k=k_top)
        if k_top == 1:
            cand_c = cand_c[:, None]
        best_c, _, _ = closest_bary_on_tris(
            c,
            self.verts[self.faces[cand_c, 0]],
            self.verts[self.faces[cand_c, 1]],
            self.verts[self.faces[cand_c, 2]],
        )
        best_orig_face = cand_c[np.arange(len(faces)), best_c]
        target_islands = self.island_id[best_orig_face]

        new_wuv = np.zeros((len(faces), 3, 2), dtype=np.float64)
        for isl in np.unique(target_islands):
            rf_idx = np.where(target_islands == isl)[0]
            arr = self.island_face_arr[int(isl)]
            k = min(8, len(arr))
            pts = verts[faces[rf_idx]].reshape(-1, 3)
            _, local_cand = self.island_trees[int(isl)].query(pts, k=k)
            if k == 1:
                local_cand = local_cand[:, None]
            orig_cand = arr[local_cand]
            best_k, bary, _ = closest_bary_on_tris(
                pts,
                self.verts[self.faces[orig_cand, 0]],
                self.verts[self.faces[orig_cand, 1]],
                self.verts[self.faces[orig_cand, 2]],
            )
            hit_f = orig_cand[np.arange(len(pts)), best_k]
            hit_uv = np.einsum("ni,nij->nj", bary, self.wedge_uvs[hit_f])
            new_wuv[rf_idx] = hit_uv.reshape(-1, 3, 2)
        return new_wuv

    def measure_uv_drift(self, verts: np.ndarray, faces: np.ndarray, wedge_uvs: np.ndarray) -> Tuple[float, float]:
        """
        Compute exact closest-surface-point UV drift at each face centroid and
        percentage of faces shifted by > 0.005 UV units (>10 texels on a 2048x2048 map).
        """
        c = verts[faces].mean(axis=1)
        uv_c = wedge_uvs.reshape(len(faces), 3, 2).mean(axis=1)
        k_top = min(16, len(self.faces))
        _, cand = self.centroid_tree.query(c, k=k_top)
        if k_top == 1:
            cand = cand[:, None]
        bk, bary, _ = closest_bary_on_tris(
            c,
            self.verts[self.faces[cand, 0]],
            self.verts[self.faces[cand, 1]],
            self.verts[self.faces[cand, 2]],
        )
        hit_f = cand[np.arange(len(faces)), bk]
        ref_uv = np.einsum("ni,nij->nj", bary, self.wedge_uvs[hit_f])
        diff = np.linalg.norm(uv_c - ref_uv, axis=1)
        return float(np.mean(diff)), float(100.0 * np.mean(diff > 0.005))


def compute_bidirectional_hausdorff(
    orig_obj: Path, variant_obj: Path, samples: int = 50000
) -> Tuple[float, float, float]:
    """
    Use a fresh two-mesh PyMeshLab MeshSet to compute symmetric Hausdorff max,
    RMS, and mean point-to-face distance (sampling both vertices and faces).
    """
    if orig_obj.resolve() == variant_obj.resolve():
        return 0.0, 0.0, 0.0
    ms = ml.MeshSet()
    ms.load_new_mesh(str(orig_obj))
    ms.load_new_mesh(str(variant_obj))
    h_vo = ms.get_hausdorff_distance(
        sampledmesh=1, targetmesh=0, samplevert=True, sampleface=True, samplenum=samples
    )
    h_ov = ms.get_hausdorff_distance(
        sampledmesh=0, targetmesh=1, samplevert=True, sampleface=True, samplenum=samples
    )
    h_max = max(float(h_vo["max"]), float(h_ov["max"]))
    h_rms = max(float(h_vo["RMS"]), float(h_ov["RMS"]))
    h_mean = 0.5 * (float(h_vo["mean"]) + float(h_ov["mean"]))
    return h_max, h_rms, h_mean


def run_cli(args: List[str]) -> Dict[str, str]:
    cmd = [str(CLI_BIN)] + args
    proc = subprocess.run(cmd, cwd=str(ROOT), capture_output=True, text=True, check=True)
    line = proc.stdout.strip().splitlines()[-1] if proc.stdout.strip() else ""
    parsed: Dict[str, str] = {}
    for m in re.finditer(r"(\w+)=([^\s|]+)", line):
        parsed[m.group(1)] = m.group(2)
    return parsed


def benchmark_render_1024_1x(obj_path: Path, orbit: str, scratch_out: Path, runs: int = 3) -> float:
    """Measure median CPU render time (ms) across N runs at 1024x1024, 1x SSAA, shaded."""
    times: List[float] = []
    args = [
        "--model", str(obj_path),
        "--width", "1024",
        "--height", "1024",
        "--ssaa", "1",
        "--orbit", orbit,
        "--mode", "shaded",
        "--out", str(scratch_out),
    ] + COMMON_LIGHT_ARGS
    for _ in range(runs):
        stats = run_cli(args)
        times.append(float(stats["time_ms"]))
    return float(statistics.median(times))


def render_variant_suite(
    variant_name: str, obj_path: Path, orbit: str, width: int, height: int, modes: Sequence[str]
) -> None:
    out_dir = RENDER_DIR / variant_name
    out_dir.mkdir(parents=True, exist_ok=True)
    for mode in modes:
        args = [
            "--model", str(obj_path),
            "--width", str(width),
            "--height", str(height),
            "--ssaa", "2",
            "--orbit", orbit,
            "--mode", mode,
            "--out", str(out_dir / f"{mode}.png"),
        ] + COMMON_LIGHT_ARGS
        run_cli(args)


def process_remesh(
    orig_obj: Path, ref_idx: ReferenceGeometryIndex, pct: float, iterations: int
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """
    Run isotropic explicit remeshing on a freshly loaded mesh, returning
    (verts, faces, normals, raw_wedge_uvs, reproj_wedge_uvs).
    """
    ms = ml.MeshSet()
    ms.load_new_mesh(str(orig_obj))
    ms.meshing_merge_close_vertices(threshold=ml.PercentageValue(0.0))
    ms.meshing_repair_non_manifold_edges()
    ms.meshing_repair_non_manifold_vertices()
    ms.meshing_isotropic_explicit_remeshing(
        iterations=iterations,
        targetlen=ml.PercentageValue(pct),
        featuredeg=30.0,
        checksurfdist=True,
        maxsurfdist=ml.PercentageValue(1.0),
        reprojectflag=True,
    )
    ms.compute_normal_per_vertex()
    m = ms.current_mesh()
    verts = np.asarray(m.vertex_matrix(), dtype=np.float64)
    faces = np.asarray(m.face_matrix(), dtype=np.int64)
    normals = np.asarray(m.vertex_normal_matrix(), dtype=np.float64)
    raw_wuv = np.asarray(m.wedge_tex_coord_matrix(), dtype=np.float64).reshape(len(faces), 3, 2)
    reproj_wuv = ref_idx.reproject_uvs_by_island(verts, faces)
    return verts, faces, normals, raw_wuv, reproj_wuv


def process_qem_with_texture(
    orig_obj: Path, target_faces: int
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """
    Run texture-preserving QEM decimation after welding seam vertices so QEM can
    collapse freely down to the target face budget while respecting UV discontinuities.
    """
    ms = ml.MeshSet()
    ms.load_new_mesh(str(orig_obj))
    ms.meshing_merge_close_vertices(threshold=ml.PercentageValue(0.0))
    ms.meshing_decimation_quadric_edge_collapse_with_texture(
        targetfacenum=int(target_faces),
        qualitythr=0.3,
        extratcoordw=1.0,
        preserveboundary=True,
        optimalplacement=True,
        preservenormal=True,
        planarquadric=True,
    )
    ms.compute_normal_per_vertex()
    m = ms.current_mesh()
    verts = np.asarray(m.vertex_matrix(), dtype=np.float64)
    faces = np.asarray(m.face_matrix(), dtype=np.int64)
    normals = np.asarray(m.vertex_normal_matrix(), dtype=np.float64)
    wuv = np.asarray(m.wedge_tex_coord_matrix(), dtype=np.float64).reshape(len(faces), 3, 2)
    return verts, faces, normals, wuv


def evaluate_and_record(
    *,
    model_group: str,
    model_variant: str,
    method: str,
    target_param: str,
    obj_path: Path,
    orig_obj: Path,
    orbit: str,
    verts: np.ndarray,
    faces: np.ndarray,
    wedge_uvs: Optional[np.ndarray],
    ref_idx: ReferenceGeometryIndex,
    uv_status: str,
    compute_uv_drift: bool,
    render_size: int,
    render_modes: Sequence[str],
    scratch_png: Path,
) -> Tuple[Dict[str, Any], np.ndarray, np.ndarray]:
    print(f"\n=== Evaluating {model_variant} ({method}, {target_param}) ===")
    q, min_angles, aspect_ratios = compute_triangle_quality(verts, faces)
    h_max, h_rms, h_mean = compute_bidirectional_hausdorff(orig_obj, obj_path)

    if compute_uv_drift and wedge_uvs is not None:
        if obj_path.resolve() == orig_obj.resolve():
            uv_drift_mean, uv_corrupt_pct = 0.0, 0.0
        else:
            uv_drift_mean, uv_corrupt_pct = ref_idx.measure_uv_drift(verts, faces, wedge_uvs)
        uv_drift_str = f"{uv_drift_mean:.6f}"
        uv_corrupt_str = f"{uv_corrupt_pct:.2f}"
    else:
        uv_drift_str = "NA"
        uv_corrupt_str = "NA"

    t_ms = benchmark_render_1024_1x(obj_path, orbit, scratch_png, runs=3)
    render_variant_suite(model_variant, obj_path, orbit, render_size, render_size, render_modes)

    row = {
        "model_group": model_group,
        "model_variant": model_variant,
        "method": method,
        "target_param": target_param,
        "vertices_count": int(len(verts)),
        "triangles_count": int(len(faces)),
        "render_time_1024_1x_ms": f"{t_ms:.2f}",
        "min_angle_mean_deg": f"{q['min_angle_mean_deg']:.4f}",
        "min_angle_p5_deg": f"{q['min_angle_p5_deg']:.4f}",
        "aspect_ratio_mean": f"{q['aspect_ratio_mean']:.4f}",
        "aspect_ratio_p95": f"{q['aspect_ratio_p95']:.4f}",
        "area_cv": f"{q['area_cv']:.4f}",
        "hausdorff_max_units": f"{h_max:.6f}",
        "hausdorff_rms_units": f"{h_rms:.6f}",
        "mean_point_to_face_dist_units": f"{h_mean:.6f}",
        "uv_drift_mean": uv_drift_str,
        "uv_corrupt_pct": uv_corrupt_str,
        "uv_status": uv_status,
    }
    print(
        f"  V={len(verts):,} F={len(faces):,} | time_1024_1x={t_ms:.2f}ms | "
        f"minAng={q['min_angle_mean_deg']:.2f}deg (P5={q['min_angle_p5_deg']:.2f}) | "
        f"AR={q['aspect_ratio_mean']:.2f} (P95={q['aspect_ratio_p95']:.2f}) | "
        f"H_rms={h_rms:.5f} H_max={h_max:.5f} | UV_corrupt={uv_corrupt_str}%"
    )
    return row, min_angles, aspect_ratios


def main() -> None:
    if not CLI_BIN.exists():
        raise FileNotFoundError(f"Missing CLI binary at {CLI_BIN}. Build src/ first.")

    t_all = time.time()
    HELMET_VARIANTS_DIR.mkdir(parents=True, exist_ok=True)
    APOLLO_VARIANTS_DIR.mkdir(parents=True, exist_ok=True)
    RENDER_DIR.mkdir(parents=True, exist_ok=True)
    scratch_png = RENDER_DIR / "_bench_tmp.png"

    rows: List[Dict[str, Any]] = []
    dist_arrays: Dict[str, np.ndarray] = {}

    # =========================================================================
    # Part 1: Hero Asset (damaged_helmet) - 7 experimental variants
    # =========================================================================
    print(">>> Indexing damaged_helmet baseline & UV islands...")
    helmet_ref = ReferenceGeometryIndex(HELMET_ORIG_OBJ)
    print(f"    Loaded {len(helmet_ref.verts):,} verts, {len(helmet_ref.faces):,} faces, {helmet_ref.num_islands} UV islands.")

    helmet_modes_base = ["shaded", "wireframe_overlay", "normal", "uv_checker", "depth"]
    helmet_modes = ["shaded", "wireframe_overlay", "normal", "uv_checker"]

    # 1. Original baseline
    r, ma, ar = evaluate_and_record(
        model_group="damaged_helmet",
        model_variant="helmet_original",
        method="baseline",
        target_param="original (15452 tris)",
        obj_path=HELMET_ORIG_OBJ,
        orig_obj=HELMET_ORIG_OBJ,
        orbit=HELMET_ORBIT,
        verts=helmet_ref.verts,
        faces=helmet_ref.faces,
        wedge_uvs=helmet_ref.wedge_uvs,
        ref_idx=helmet_ref,
        uv_status="original",
        compute_uv_drift=True,
        render_size=1024,
        render_modes=helmet_modes_base,
        scratch_png=scratch_png,
    )
    rows.append(r)
    dist_arrays["helmet_original_min_angle"] = ma
    dist_arrays["helmet_original_aspect_ratio"] = ar

    # 2. Isotropic Remesh Dense (targetlen=1.3%, UV reprojected)
    v, f, n, _, wuv_proj = process_remesh(HELMET_ORIG_OBJ, helmet_ref, pct=1.3, iterations=10)
    dense_obj = HELMET_VARIANTS_DIR / "helmet_remesh_dense_uvproj" / "model.obj"
    export_obj_with_wedges(
        dense_obj, "../../damaged_helmet/model.mtl", v, f, wuv_proj, n,
        helmet_ref.transfer_materials(v, f),
        "helmet_remesh_dense_uvproj (isotropic targetlen=1.3%, iter=10, island UV reprojection)",
    )
    r, ma, ar = evaluate_and_record(
        model_group="damaged_helmet",
        model_variant="helmet_remesh_dense_uvproj",
        method="isotropic_remesh+uv_reproj",
        target_param="targetlen=1.3% (10 iters)",
        obj_path=dense_obj,
        orig_obj=HELMET_ORIG_OBJ,
        orbit=HELMET_ORBIT,
        verts=v,
        faces=f,
        wedge_uvs=wuv_proj,
        ref_idx=helmet_ref,
        uv_status="recovered_uvproj",
        compute_uv_drift=True,
        render_size=1024,
        render_modes=helmet_modes,
        scratch_png=scratch_png,
    )
    rows.append(r)
    dist_arrays["helmet_remesh_dense_uvproj_min_angle"] = ma
    dist_arrays["helmet_remesh_dense_uvproj_aspect_ratio"] = ar

    # 3 & 4. Isotropic Remesh Matched Face Budget (targetlen=1.9%): Raw UVs vs UV Reprojection
    v_m, f_m, n_m, wuv_raw_m, wuv_proj_m = process_remesh(HELMET_ORIG_OBJ, helmet_ref, pct=1.9, iterations=10)
    matched_mats = helmet_ref.transfer_materials(v_m, f_m)

    matched_raw_obj = HELMET_VARIANTS_DIR / "helmet_remesh_matched_raw" / "model.obj"
    export_obj_with_wedges(
        matched_raw_obj, "../../damaged_helmet/model.mtl", v_m, f_m, wuv_raw_m, n_m,
        matched_mats,
        "helmet_remesh_matched_raw (isotropic targetlen=1.9%, raw post-remesh UVs)",
    )
    r, ma, ar = evaluate_and_record(
        model_group="damaged_helmet",
        model_variant="helmet_remesh_matched_raw",
        method="isotropic_remesh",
        target_param="targetlen=1.9% (raw UV)",
        obj_path=matched_raw_obj,
        orig_obj=HELMET_ORIG_OBJ,
        orbit=HELMET_ORBIT,
        verts=v_m,
        faces=f_m,
        wedge_uvs=wuv_raw_m,
        ref_idx=helmet_ref,
        uv_status="degraded_raw",
        compute_uv_drift=True,
        render_size=1024,
        render_modes=helmet_modes,
        scratch_png=scratch_png,
    )
    rows.append(r)
    dist_arrays["helmet_remesh_matched_min_angle"] = ma
    dist_arrays["helmet_remesh_matched_aspect_ratio"] = ar

    matched_uvproj_obj = HELMET_VARIANTS_DIR / "helmet_remesh_matched_uvproj" / "model.obj"
    export_obj_with_wedges(
        matched_uvproj_obj, "../../damaged_helmet/model.mtl", v_m, f_m, wuv_proj_m, n_m,
        matched_mats,
        "helmet_remesh_matched_uvproj (isotropic targetlen=1.9%, island UV reprojection)",
    )
    r, _, _ = evaluate_and_record(
        model_group="damaged_helmet",
        model_variant="helmet_remesh_matched_uvproj",
        method="isotropic_remesh+uv_reproj",
        target_param="targetlen=1.9% (UV reproj)",
        obj_path=matched_uvproj_obj,
        orig_obj=HELMET_ORIG_OBJ,
        orbit=HELMET_ORBIT,
        verts=v_m,
        faces=f_m,
        wedge_uvs=wuv_proj_m,
        ref_idx=helmet_ref,
        uv_status="recovered_uvproj",
        compute_uv_drift=True,
        render_size=1024,
        render_modes=helmet_modes,
        scratch_png=scratch_png,
    )
    rows.append(r)

    # 5. Isotropic Remesh Coarse (targetlen=2.6%, UV reprojected)
    v_c, f_c, n_c, _, wuv_proj_c = process_remesh(HELMET_ORIG_OBJ, helmet_ref, pct=2.6, iterations=10)
    coarse_face_budget = int(len(f_c))
    coarse_obj = HELMET_VARIANTS_DIR / "helmet_remesh_coarse_uvproj" / "model.obj"
    export_obj_with_wedges(
        coarse_obj, "../../damaged_helmet/model.mtl", v_c, f_c, wuv_proj_c, n_c,
        helmet_ref.transfer_materials(v_c, f_c),
        "helmet_remesh_coarse_uvproj (isotropic targetlen=2.6%, iter=10, island UV reprojection)",
    )
    r, ma, ar = evaluate_and_record(
        model_group="damaged_helmet",
        model_variant="helmet_remesh_coarse_uvproj",
        method="isotropic_remesh+uv_reproj",
        target_param="targetlen=2.6% (10 iters)",
        obj_path=coarse_obj,
        orig_obj=HELMET_ORIG_OBJ,
        orbit=HELMET_ORBIT,
        verts=v_c,
        faces=f_c,
        wedge_uvs=wuv_proj_c,
        ref_idx=helmet_ref,
        uv_status="recovered_uvproj",
        compute_uv_drift=True,
        render_size=1024,
        render_modes=helmet_modes,
        scratch_png=scratch_png,
    )
    rows.append(r)
    dist_arrays["helmet_remesh_coarse_uvproj_min_angle"] = ma
    dist_arrays["helmet_remesh_coarse_uvproj_aspect_ratio"] = ar

    # 6. QEM Decimation Matched to Coarse Remesh Triangle Count
    v_qm, f_qm, n_qm, wuv_qm = process_qem_with_texture(HELMET_ORIG_OBJ, target_faces=coarse_face_budget)
    qem_matched_obj = HELMET_VARIANTS_DIR / "helmet_qem_matched" / "model.obj"
    export_obj_with_wedges(
        qem_matched_obj, "../../damaged_helmet/model.mtl", v_qm, f_qm, wuv_qm, n_qm,
        helmet_ref.transfer_materials(v_qm, f_qm),
        f"helmet_qem_matched (QEM w/ texture, target_faces={coarse_face_budget})",
    )
    r, ma, ar = evaluate_and_record(
        model_group="damaged_helmet",
        model_variant="helmet_qem_matched",
        method="qem_with_texture",
        target_param=f"target_faces={coarse_face_budget}",
        obj_path=qem_matched_obj,
        orig_obj=HELMET_ORIG_OBJ,
        orbit=HELMET_ORBIT,
        verts=v_qm,
        faces=f_qm,
        wedge_uvs=wuv_qm,
        ref_idx=helmet_ref,
        uv_status="preserved_qem",
        compute_uv_drift=True,
        render_size=1024,
        render_modes=helmet_modes,
        scratch_png=scratch_png,
    )
    rows.append(r)
    dist_arrays["helmet_qem_matched_min_angle"] = ma
    dist_arrays["helmet_qem_matched_aspect_ratio"] = ar

    # 7. QEM Low Poly (5,000 tris)
    v_ql, f_ql, n_ql, wuv_ql = process_qem_with_texture(HELMET_ORIG_OBJ, target_faces=5000)
    qem_low_obj = HELMET_VARIANTS_DIR / "helmet_qem_low" / "model.obj"
    export_obj_with_wedges(
        qem_low_obj, "../../damaged_helmet/model.mtl", v_ql, f_ql, wuv_ql, n_ql,
        helmet_ref.transfer_materials(v_ql, f_ql),
        "helmet_qem_low (QEM w/ texture, target_faces=5000)",
    )
    r, ma, ar = evaluate_and_record(
        model_group="damaged_helmet",
        model_variant="helmet_qem_low",
        method="qem_with_texture",
        target_param="target_faces=5000",
        obj_path=qem_low_obj,
        orig_obj=HELMET_ORIG_OBJ,
        orbit=HELMET_ORBIT,
        verts=v_ql,
        faces=f_ql,
        wedge_uvs=wuv_ql,
        ref_idx=helmet_ref,
        uv_status="preserved_qem",
        compute_uv_drift=True,
        render_size=1024,
        render_modes=helmet_modes,
        scratch_png=scratch_png,
    )
    rows.append(r)
    dist_arrays["helmet_qem_low_min_angle"] = ma
    dist_arrays["helmet_qem_low_aspect_ratio"] = ar

    # =========================================================================
    # Part 2: Secondary CAD Contrast (apollo_lm) - 3 variants
    # =========================================================================
    print("\n>>> Indexing apollo_lm CAD baseline...")
    apollo_ref = ReferenceGeometryIndex(APOLLO_ORIG_OBJ)
    print(f"    Loaded {len(apollo_ref.verts):,} verts, {len(apollo_ref.faces):,} faces, materials={len(set(apollo_ref.face_materials))}")
    apollo_modes = ["shaded", "wireframe_overlay"]

    # 8. Apollo Original
    r, ma, ar = evaluate_and_record(
        model_group="apollo_lm",
        model_variant="apollo_original",
        method="baseline",
        target_param="original (97588 tris)",
        obj_path=APOLLO_ORIG_OBJ,
        orig_obj=APOLLO_ORIG_OBJ,
        orbit=APOLLO_ORBIT,
        verts=apollo_ref.verts,
        faces=apollo_ref.faces,
        wedge_uvs=apollo_ref.wedge_uvs,
        ref_idx=apollo_ref,
        uv_status="original",
        compute_uv_drift=False,
        render_size=800,
        render_modes=apollo_modes,
        scratch_png=scratch_png,
    )
    rows.append(r)

    # 9. Apollo Isotropic Remesh 1.5% (raw post-remesh UVs)
    ms_ar = ml.MeshSet()
    ms_ar.load_new_mesh(str(APOLLO_ORIG_OBJ))
    ms_ar.meshing_merge_close_vertices(threshold=ml.PercentageValue(0.0))
    ms_ar.meshing_repair_non_manifold_edges()
    ms_ar.meshing_repair_non_manifold_vertices()
    ms_ar.meshing_isotropic_explicit_remeshing(
        iterations=6,
        targetlen=ml.PercentageValue(1.5),
        featuredeg=30.0,
        checksurfdist=True,
        maxsurfdist=ml.PercentageValue(1.0),
        reprojectflag=True,
    )
    ms_ar.compute_normal_per_vertex()
    mar = ms_ar.current_mesh()
    v_ar = np.asarray(mar.vertex_matrix(), dtype=np.float64)
    f_ar = np.asarray(mar.face_matrix(), dtype=np.int64)
    n_ar = np.asarray(mar.vertex_normal_matrix(), dtype=np.float64)
    wuv_ar = np.asarray(mar.wedge_tex_coord_matrix(), dtype=np.float64).reshape(len(f_ar), 3, 2)

    apollo_remesh_obj = APOLLO_VARIANTS_DIR / "apollo_remesh_1.5pct" / "model.obj"
    export_obj_with_wedges(
        apollo_remesh_obj, "../../apollo_lm/model.mtl", v_ar, f_ar, wuv_ar, n_ar,
        apollo_ref.transfer_materials(v_ar, f_ar),
        "apollo_remesh_1.5pct (isotropic targetlen=1.5%, iter=6, raw UVs)",
    )
    r, _, _ = evaluate_and_record(
        model_group="apollo_lm",
        model_variant="apollo_remesh_1.5pct",
        method="isotropic_remesh",
        target_param="targetlen=1.5% (6 iters)",
        obj_path=apollo_remesh_obj,
        orig_obj=APOLLO_ORIG_OBJ,
        orbit=APOLLO_ORBIT,
        verts=v_ar,
        faces=f_ar,
        wedge_uvs=wuv_ar,
        ref_idx=apollo_ref,
        uv_status="degraded_raw",
        compute_uv_drift=False,
        render_size=800,
        render_modes=apollo_modes,
        scratch_png=scratch_png,
    )
    rows.append(r)

    # 10. Apollo QEM 30k
    v_aq, f_aq, n_aq, wuv_aq = process_qem_with_texture(APOLLO_ORIG_OBJ, target_faces=30000)
    apollo_qem_obj = APOLLO_VARIANTS_DIR / "apollo_qem_30k" / "model.obj"
    export_obj_with_wedges(
        apollo_qem_obj, "../../apollo_lm/model.mtl", v_aq, f_aq, wuv_aq, n_aq,
        apollo_ref.transfer_materials(v_aq, f_aq),
        "apollo_qem_30k (QEM w/ texture, target_faces=30000)",
    )
    r, _, _ = evaluate_and_record(
        model_group="apollo_lm",
        model_variant="apollo_qem_30k",
        method="qem_with_texture",
        target_param="target_faces=30000",
        obj_path=apollo_qem_obj,
        orig_obj=APOLLO_ORIG_OBJ,
        orbit=APOLLO_ORBIT,
        verts=v_aq,
        faces=f_aq,
        wedge_uvs=wuv_aq,
        ref_idx=apollo_ref,
        uv_status="preserved_qem",
        compute_uv_drift=False,
        render_size=800,
        render_modes=apollo_modes,
        scratch_png=scratch_png,
    )
    rows.append(r)

    if scratch_png.exists():
        scratch_png.unlink()

    # Write metrics.csv
    fieldnames = [
        "model_group",
        "model_variant",
        "method",
        "target_param",
        "vertices_count",
        "triangles_count",
        "render_time_1024_1x_ms",
        "min_angle_mean_deg",
        "min_angle_p5_deg",
        "aspect_ratio_mean",
        "aspect_ratio_p95",
        "area_cv",
        "hausdorff_max_units",
        "hausdorff_rms_units",
        "mean_point_to_face_dist_units",
        "uv_drift_mean",
        "uv_corrupt_pct",
        "uv_status",
    ]
    csv_path = EXP_DIR / "metrics.csv"
    with csv_path.open("w", newline="", encoding="utf-8") as cf:
        writer = csv.DictWriter(cf, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    npz_path = EXP_DIR / "helmet_distributions.npz"
    np.savez_compressed(npz_path, **dist_arrays)

    print(f"\nDone in {time.time() - t_all:.1f}s.")
    print(f"Wrote {csv_path} ({len(rows)} rows) and {npz_path}.")


if __name__ == "__main__":
    main()
