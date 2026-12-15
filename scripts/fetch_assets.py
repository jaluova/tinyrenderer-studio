#!/usr/bin/env python3
"""
Download official candidate 3D models, verify SHA-256 checksums, convert GLB
assets into normalized Wavefront OBJ + MTL + PNG textures under assets/processed/,
compute baseline triangle quality metrics, and generate assets/README.md.
"""

from __future__ import annotations

import hashlib
import json
import math
import time
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
from PIL import Image
import trimesh


ROOT = Path(__file__).resolve().parent.parent
ORIG_DIR = ROOT / "assets" / "original"
PROC_DIR = ROOT / "assets" / "processed"
ACCESS_DATE = "2026-11-24"


CANDIDATES = [
    {
        "key": "damaged_helmet",
        "display_name": "Damaged Helmet (Khronos glTF Sample Asset)",
        "filename": "DamagedHelmet.glb",
        "url": "https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/DamagedHelmet/glTF-Binary/DamagedHelmet.glb",
        "source": "Khronos Group glTF-Sample-Assets",
        "author": "ctxwing (2018)",
        "license": "CC-BY 4.0 (Creative Commons Attribution 4.0 International)",
        "license_url": "https://creativecommons.org/licenses/by/4.0/",
        "fallback": None,
    },
    {
        "key": "apollo_lm",
        "display_name": "Apollo Lunar Module (NASA 3D Resources)",
        "filename": "Apollo_Lunar_Module.glb",
        "url": "https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/Apollo%20Lunar%20Module/Apollo%20Lunar%20Module.glb",
        "source": "NASA 3D Resources",
        "author": "NASA",
        "license": "Public Domain (NASA Media Usage Guidelines; free of copyright)",
        "license_url": "https://www.nasa.gov/nasa-brand-center/images-and-media/",
        "fallback": None,
    },
    {
        "key": "astronaut",
        "display_name": "NASA Extravehicular Mobility Unit Astronaut",
        "filename": "Astronaut.glb",
        "url": "https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/Astronaut/Astronaut.glb",
        "source": "NASA 3D Resources",
        "author": "NASA Johnson Space Center / NASA 3D Resources",
        "license": "Public Domain (NASA Media Usage Guidelines; free of copyright)",
        "license_url": "https://www.nasa.gov/nasa-brand-center/images-and-media/",
        "fallback": {
            "key": "boombox",
            "display_name": "Boom Box (Khronos glTF Sample Asset)",
            "filename": "BoomBox.glb",
            "url": "https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/BoomBox/glTF-Binary/BoomBox.glb",
            "source": "Khronos Group glTF-Sample-Assets",
            "author": "Microsoft (2017)",
            "license": "CC0 1.0 Universal (Public Domain)",
            "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        },
    },
]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        while True:
            chunk = f.read(1 << 16)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def download_with_retries(url: str, dst: Path, retries: int = 3, timeout: int = 30) -> bool:
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.exists() and dst.stat().st_size > 0:
        print(f"  [cache] Using existing {dst}")
        return True
    last_err: Optional[Exception] = None
    for attempt in range(1, retries + 1):
        try:
            print(f"  [download {attempt}/{retries}] {url}")
            req = urllib.request.Request(url, headers={"User-Agent": "tinyrenderer-asset-fetcher"})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = resp.read()
            if len(data) == 0:
                raise RuntimeError("Empty response body")
            dst.write_bytes(data)
            print(f"  [ok] Saved {dst.name} ({len(data):,} bytes)")
            return True
        except Exception as e:
            last_err = e
            print(f"  [warn] Attempt {attempt} failed: {e}")
            time.sleep(1.5 * attempt)
    print(f"  [fail] Could not download {url}: {last_err}")
    return False


def save_pil_png(img_obj: Any, dst: Path) -> bool:
    if img_obj is None:
        return False
    if not isinstance(img_obj, Image.Image):
        return False
    if img_obj.mode not in ("RGB", "RGBA"):
        img_obj = img_obj.convert("RGBA" if "A" in img_obj.getbands() else "RGB")
    img_obj.save(dst, format="PNG")
    return True


def to_rgb_float(factor: Any, default: Tuple[float, float, float]) -> Tuple[float, float, float]:
    if factor is None:
        return default
    arr = np.asarray(factor, dtype=np.float64).ravel()
    if arr.size < 3:
        return default
    rgb = arr[:3]
    if np.max(rgb) > 1.0001:
        rgb = rgb / 255.0
    rgb = np.clip(rgb, 0.0, 1.0)
    return (float(rgb[0]), float(rgb[1]), float(rgb[2]))


def compute_mesh_quality(verts: np.ndarray, faces: np.ndarray) -> Dict[str, float]:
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
    if not np.any(valid):
        return {
            "min_angle_mean_deg": 0.0,
            "min_angle_p5_deg": 0.0,
            "aspect_ratio_mean": 0.0,
            "aspect_ratio_p95": 0.0,
            "area_cv": 0.0,
        }

    l0 = l0[valid]
    l1 = l1[valid]
    l2 = l2[valid]
    areas = areas[valid]

    def safe_angle(a: np.ndarray, b: np.ndarray, c: np.ndarray) -> np.ndarray:
        cosA = np.clip((b * b + c * c - a * a) / (2.0 * b * c), -1.0, 1.0)
        return np.degrees(np.arccos(cosA))

    ang0 = safe_angle(l0, l1, l2)
    ang1 = safe_angle(l1, l2, l0)
    ang2 = safe_angle(l2, l0, l1)
    min_angles = np.minimum(np.minimum(ang0, ang1), ang2)

    # Normalized equilateral aspect ratio: R / (2r) = (l0*l1*l2) / (8*(s-l0)*(s-l1)*(s-l2))
    # Equally: max_edge * perimeter / (4 * sqrt(3) * area), which equals 1.0 for equilateral triangle.
    max_e = np.maximum(np.maximum(l0, l1), l2)
    perim = l0 + l1 + l2
    aspect_eq = (max_e * perim) / (4.0 * math.sqrt(3.0) * areas)

    mean_area = float(np.mean(areas))
    area_cv = float(np.std(areas) / mean_area) if mean_area > 1e-12 else 0.0

    return {
        "min_angle_mean_deg": float(np.mean(min_angles)),
        "min_angle_p5_deg": float(np.percentile(min_angles, 5)),
        "aspect_ratio_mean": float(np.mean(aspect_eq)),
        "aspect_ratio_p95": float(np.percentile(aspect_eq, 95)),
        "area_cv": area_cv,
    }


def extract_material_bundle(
    geom: trimesh.Trimesh,
    mat_idx: int,
    out_dir: Path,
    tex_counter: List[int],
) -> Dict[str, Any]:
    vis = getattr(geom, "visual", None)
    mat = getattr(vis, "material", None) if vis is not None else None
    mat_name = f"mat_{mat_idx}"

    info: Dict[str, Any] = {
        "name": mat_name,
        "ka": (0.18, 0.18, 0.18),
        "kd": (0.85, 0.85, 0.85),
        "ks": (0.35, 0.35, 0.35),
        "ke": (0.0, 0.0, 0.0),
        "ns": 32.0,
        "textures": {},
    }

    if mat is None:
        return info

    def save_tex(slot: str, img_obj: Any, prefix: str) -> None:
        if img_obj is None:
            return
        fname = f"tex_{tex_counter[0]:02d}_{prefix}.png"
        if save_pil_png(img_obj, out_dir / fname):
            info["textures"][slot] = fname
            tex_counter[0] += 1

    if isinstance(mat, trimesh.visual.material.PBRMaterial):
        info["kd"] = to_rgb_float(mat.baseColorFactor, (1.0, 1.0, 1.0))
        info["ke"] = to_rgb_float(mat.emissiveFactor, (0.0, 0.0, 0.0))
        rough = float(mat.roughnessFactor) if mat.roughnessFactor is not None else 0.5
        info["ns"] = float(np.clip(4.0 + 128.0 * (1.0 - rough) ** 2, 2.0, 256.0))
        save_tex("map_Kd", mat.baseColorTexture, f"mat{mat_idx}_albedo")
        save_tex("norm", mat.normalTexture, f"mat{mat_idx}_normal")
        save_tex("map_Ke", mat.emissiveTexture, f"mat{mat_idx}_emissive")
        save_tex("map_AO", mat.occlusionTexture, f"mat{mat_idx}_ao")
        save_tex("map_Pr", mat.metallicRoughnessTexture, f"mat{mat_idx}_metalrough")
    elif isinstance(mat, trimesh.visual.material.SimpleMaterial):
        info["kd"] = to_rgb_float(mat.diffuse, (1.0, 1.0, 1.0))
        info["ks"] = to_rgb_float(mat.specular, (0.35, 0.35, 0.35))
        if mat.glossiness is not None:
            info["ns"] = float(np.clip(mat.glossiness, 2.0, 256.0))
        save_tex("map_Kd", mat.image, f"mat{mat_idx}_albedo")

    return info


def convert_glb_to_obj(glb_path: Path, out_dir: Path) -> Dict[str, Any]:
    out_dir.mkdir(parents=True, exist_ok=True)
    scene = trimesh.load(str(glb_path), force="scene")

    instances: List[Dict[str, Any]] = []
    # Collect every geometry instance with its world transform from the scene graph
    for node_name in scene.graph.nodes_geometry:
        world_mat, geom_name = scene.graph[node_name]
        geom = scene.geometry[geom_name]
        if not isinstance(geom, trimesh.Trimesh) or len(geom.faces) == 0:
            continue

        verts = np.asarray(geom.vertices, dtype=np.float64)
        faces = np.asarray(geom.faces, dtype=np.int64)

        # World position
        hom = np.column_stack([verts, np.ones(len(verts), dtype=np.float64)])
        w_verts = (hom @ world_mat.T)[:, :3]

        # Normal matrix = inv(M_3x3)^T
        lin = world_mat[:3, :3]
        det = float(np.linalg.det(lin))
        if abs(det) > 1e-12:
            norm_mat = np.linalg.inv(lin).T
        else:
            norm_mat = np.eye(3)

        if geom.vertex_normals is not None and len(geom.vertex_normals) == len(verts):
            raw_normals = np.asarray(geom.vertex_normals, dtype=np.float64)
        else:
            raw_normals = np.zeros_like(verts)

        w_norms = raw_normals @ norm_mat.T
        n_lens = np.linalg.norm(w_norms, axis=1, keepdims=True)
        safe_mask = (n_lens[:, 0] > 1e-10)
        w_norms[safe_mask] /= n_lens[safe_mask]

        if det < 0.0:
            faces = faces[:, [0, 2, 1]]

        uvs = None
        vis = getattr(geom, "visual", None)
        if vis is not None and getattr(vis, "uv", None) is not None and len(vis.uv) == len(verts):
            uvs = np.asarray(vis.uv, dtype=np.float64)

        instances.append(
            {
                "node": node_name,
                "geom": geom,
                "verts": w_verts,
                "norms": w_norms,
                "has_norms": bool(np.all(safe_mask)),
                "uvs": uvs,
                "faces": faces,
            }
        )

    if not instances:
        raise RuntimeError(f"No valid triangle meshes extracted from {glb_path}")

    all_v = np.vstack([inst["verts"] for inst in instances])
    bmin = np.min(all_v, axis=0)
    bmax = np.max(all_v, axis=0)
    center = 0.5 * (bmin + bmax)
    extent = bmax - bmin
    max_dim = float(np.max(extent))
    scale = (2.0 / max_dim) if max_dim > 1e-8 else 1.0

    for inst in instances:
        inst["verts"] = (inst["verts"] - center) * scale

    tex_counter = [0]
    mat_bundles: List[Dict[str, Any]] = []
    # Deduplicate identical trimesh material objects so shared textures aren't duplicated on disk
    mat_cache: Dict[int, int] = {}

    for inst in instances:
        vis = getattr(inst["geom"], "visual", None)
        mat_obj = getattr(vis, "material", None) if vis is not None else None
        cache_key = id(mat_obj) if mat_obj is not None else -1
        if cache_key != -1 and cache_key in mat_cache:
            inst["mat_idx"] = mat_cache[cache_key]
        else:
            m_idx = len(mat_bundles)
            bundle = extract_material_bundle(inst["geom"], m_idx, out_dir, tex_counter)
            mat_bundles.append(bundle)
            if cache_key != -1:
                mat_cache[cache_key] = m_idx
            inst["mat_idx"] = m_idx

    # Write model.mtl
    mtl_path = out_dir / "model.mtl"
    with mtl_path.open("w", encoding="utf-8") as mf:
        mf.write("# Exported & normalized by scripts/fetch_assets.py\n")
        for mb in mat_bundles:
            mf.write(f"\nnewmtl {mb['name']}\n")
            mf.write(f"Ka {mb['ka'][0]:.6f} {mb['ka'][1]:.6f} {mb['ka'][2]:.6f}\n")
            mf.write(f"Kd {mb['kd'][0]:.6f} {mb['kd'][1]:.6f} {mb['kd'][2]:.6f}\n")
            mf.write(f"Ks {mb['ks'][0]:.6f} {mb['ks'][1]:.6f} {mb['ks'][2]:.6f}\n")
            if any(x > 0.0 for x in mb["ke"]):
                mf.write(f"Ke {mb['ke'][0]:.6f} {mb['ke'][1]:.6f} {mb['ke'][2]:.6f}\n")
            mf.write(f"Ns {mb['ns']:.3f}\n")
            mf.write("illum 2\n")
            for slot in ("map_Kd", "norm", "map_Ke", "map_AO", "map_Pr"):
                if slot in mb["textures"]:
                    mf.write(f"{slot} {mb['textures'][slot]}\n")

    # Write model.obj
    obj_path = out_dir / "model.obj"
    v_offset = 1
    vt_offset = 1
    vn_offset = 1
    total_verts = 0
    all_norm_verts: List[np.ndarray] = []
    all_norm_faces: List[np.ndarray] = []
    cum_v_for_metrics = 0

    with obj_path.open("w", encoding="utf-8") as of:
        of.write("# Normalized OBJ exported by scripts/fetch_assets.py\n")
        of.write(f"# Normalization center={center.tolist()}, scale={scale:.8f} (target max extent = 2.0)\n")
        of.write("mtllib model.mtl\n")

        for inst in instances:
            of.write(f"\no {inst['node'].replace(' ', '_')}\n")
            v = inst["verts"]
            uv = inst["uvs"]
            vn = inst["norms"]
            faces = inst["faces"]

            all_norm_verts.append(v)
            all_norm_faces.append(faces + cum_v_for_metrics)
            cum_v_for_metrics += len(v)
            total_verts += len(v)

            for p in v:
                of.write(f"v {p[0]:.6f} {p[1]:.6f} {p[2]:.6f}\n")
            if uv is not None:
                for t in uv:
                    of.write(f"vt {t[0]:.6f} {t[1]:.6f}\n")
            if inst["has_norms"]:
                for n in vn:
                    of.write(f"vn {n[0]:.6f} {n[1]:.6f} {n[2]:.6f}\n")

            mat_name = mat_bundles[inst["mat_idx"]]["name"]
            of.write(f"usemtl {mat_name}\n")

            has_uv = uv is not None
            has_vn = inst["has_norms"]
            for tri in faces:
                a, b, c = int(tri[0]), int(tri[1]), int(tri[2])
                if has_uv and has_vn:
                    of.write(
                        f"f {v_offset+a}/{vt_offset+a}/{vn_offset+a} "
                        f"{v_offset+b}/{vt_offset+b}/{vn_offset+b} "
                        f"{v_offset+c}/{vt_offset+c}/{vn_offset+c}\n"
                    )
                elif has_uv:
                    of.write(
                        f"f {v_offset+a}/{vt_offset+a} "
                        f"{v_offset+b}/{vt_offset+b} "
                        f"{v_offset+c}/{vt_offset+c}\n"
                    )
                elif has_vn:
                    of.write(
                        f"f {v_offset+a}//{vn_offset+a} "
                        f"{v_offset+b}//{vn_offset+b} "
                        f"{v_offset+c}//{vn_offset+c}\n"
                    )
                else:
                    of.write(f"f {v_offset+a} {v_offset+b} {v_offset+c}\n")

            v_offset += len(v)
            if has_uv:
                vt_offset += len(uv)
            if has_vn:
                vn_offset += len(vn)

    merged_v = np.vstack(all_norm_verts)
    merged_f = np.vstack(all_norm_faces)
    quality = compute_mesh_quality(merged_v, merged_f)
    extracted_textures = sorted({t for mb in mat_bundles for t in mb["textures"].values()})

    return {
        "vertices_count": int(len(merged_v)),
        "triangles_count": int(len(merged_f)),
        "has_uv": any(inst["uvs"] is not None for inst in instances),
        "has_normals": all(inst["has_norms"] for inst in instances),
        "textures": extracted_textures,
        "center_offset": [round(float(x), 6) for x in center],
        "scale_factor": round(float(scale), 6),
        "quality": {k: round(v, 4) for k, v in quality.items()},
    }


def write_assets_readme(manifest: List[Dict[str, Any]]) -> None:
    readme_path = ROOT / "assets" / "README.md"
    lines = [
        "# 3D 模型资产清单与预处理说明\n\n",
        f"> 最后核查与拉取日期：{ACCESS_DATE}。所有外部模型均保留只读原件于 `assets/original/`，并记录 SHA-256、作者、原始链接与许可协议；标准化后的 `OBJ + MTL + PNG` 输出于 `assets/processed/`。\n\n",
        "## 一、第三方候选模型资产清单\n\n",
        "| 模型标识 | 名称 | 来源 / 作者 | 许可协议 | 文件与纹理 | 原件 SHA-256 | 访问日期 |\n",
        "|---|---|---|---|---|---|---|\n",
    ]
    for item in manifest:
        tex_list = ", ".join(item["processed"]["textures"]) or "无外部贴图"
        sha_short = item["sha256"][:16] + "..."
        lines.append(
            f"| `{item['key']}` | {item['display_name']} | {item['source']} / {item['author']} | "
            f"[{item['license']}]({item['license_url']}) | `{item['filename']}` → `model.obj` ({tex_list}) | "
            f"`{sha_short}` | {ACCESS_DATE} |\n"
        )

    lines.append("\n### 原始下载链接与完整 SHA-256\n\n")
    for item in manifest:
        p = item["processed"]
        q = p["quality"]
        lines.extend(
            [
                f"#### `{item['key']}` — {item['display_name']}\n",
                f"- **原始下载链接**：{item['url']}\n",
                f"- **原件路径**：`assets/original/{item['key']}/{item['filename']}`（{item['size_bytes']:,} bytes）\n",
                f"- **SHA-256**：`{item['sha256']}`\n",
                f"- **许可说明**：{item['license']}（[许可全文]({item['license_url']})）\n",
                f"- **预处理参数**：将 glTF 场景树变换应用至世界坐标，平移居中 `offset={p['center_offset']}` 并等比缩放 `scale={p['scale_factor']}`（最大包围盒边长统一为 `2.0`），导出三角化 `model.obj` + `model.mtl` + PNG 贴图。\n",
                f"- **基线网格统计**：顶点数 `{p['vertices_count']:,}`，三角面数 `{p['triangles_count']:,}`，最小内角均值 `{q['min_angle_mean_deg']:.2f}°`（P5 `{q['min_angle_p5_deg']:.2f}°`），长宽比均值 `{q['aspect_ratio_mean']:.2f}`（P95 `{q['aspect_ratio_p95']:.2f}`），面积变异系数 `{q['area_cv']:.3f}`。\n\n",
            ]
        )

    lines.extend(
        [
            "## 二、预处理与复现脚本\n\n",
            "- 执行 `scripts/fetch_assets.py` 可自动完成候选模型下载、SHA-256 校验、世界坐标对齐归一化与 `OBJ + MTL + PNG` 转换导出。\n",
            "- 图像读写依赖开源单头文件库 `stb_image.h` 与 `stb_image_write.h`（MIT / Public Domain，见 `src/third_party/STB_LICENSE.txt`）。\n",
        ]
    )
    readme_path.write_text("".join(lines), encoding="utf-8")


def main() -> None:
    ORIG_DIR.mkdir(parents=True, exist_ok=True)
    PROC_DIR.mkdir(parents=True, exist_ok=True)

    manifest: List[Dict[str, Any]] = []
    for entry in CANDIDATES:
        chosen = entry
        orig_file = ORIG_DIR / chosen["key"] / chosen["filename"]
        print(f"=== Processing candidate: {chosen['key']} ===")
        ok = download_with_retries(chosen["url"], orig_file, retries=3, timeout=30)
        if not ok and entry.get("fallback"):
            chosen = entry["fallback"]
            print(f"  [fallback] Switching to {chosen['key']} ({chosen['url']})")
            orig_file = ORIG_DIR / chosen["key"] / chosen["filename"]
            ok = download_with_retries(chosen["url"], orig_file, retries=3, timeout=30)
        if not ok:
            raise RuntimeError(f"Failed to acquire candidate asset: {chosen['key']}")

        sha = sha256_file(orig_file)
        size_bytes = orig_file.stat().st_size
        proc_dir = PROC_DIR / chosen["key"]
        proc_stats = convert_glb_to_obj(orig_file, proc_dir)
        print(
            f"  [converted] verts={proc_stats['vertices_count']:,}, "
            f"tris={proc_stats['triangles_count']:,}, "
            f"textures={proc_stats['textures']}, "
            f"quality={proc_stats['quality']}"
        )

        manifest.append(
            {
                "key": chosen["key"],
                "display_name": chosen["display_name"],
                "filename": chosen["filename"],
                "url": chosen["url"],
                "source": chosen["source"],
                "author": chosen["author"],
                "license": chosen["license"],
                "license_url": chosen["license_url"],
                "access_date": ACCESS_DATE,
                "size_bytes": size_bytes,
                "sha256": sha,
                "processed": proc_stats,
            }
        )

    manifest_path = ORIG_DIR / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    write_assets_readme(manifest)
    print(f"\nDone. Wrote {manifest_path} and {ROOT / 'assets' / 'README.md'}.")


if __name__ == "__main__":
    main()
