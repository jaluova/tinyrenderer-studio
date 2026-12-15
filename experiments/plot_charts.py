#!/usr/bin/env python3
"""
Generate Phase 2 quantitative Matplotlib figures from experiments/metrics.csv
and experiments/helmet_distributions.npz:
  1. experiments/chart_quality_distributions.png
  2. experiments/chart_regularity_vs_error.png
"""

from __future__ import annotations

import csv
from pathlib import Path
from typing import Dict, List

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.gridspec as gridspec
import numpy as np
from scipy.stats import gaussian_kde


EXP_DIR = Path(__file__).resolve().parent
CSV_PATH = EXP_DIR / "metrics.csv"
NPZ_PATH = EXP_DIR / "helmet_distributions.npz"


COLORS = {
    "helmet_original": "#2563EB",
    "helmet_remesh_dense_uvproj": "#059669",
    "helmet_remesh_matched_raw": "#DC2626",
    "helmet_remesh_matched_uvproj": "#D97706",
    "helmet_remesh_coarse_uvproj": "#B45309",
    "helmet_qem_matched": "#7C3AED",
    "helmet_qem_low": "#DB2777",
}

SHORT_LABELS = {
    "helmet_original": "Original",
    "helmet_remesh_dense_uvproj": "Remesh Dense (1.3%)",
    "helmet_remesh_matched_raw": "Remesh Matched (1.9%, Raw UV)",
    "helmet_remesh_matched_uvproj": "Remesh Matched (1.9%, UV Reproj)",
    "helmet_remesh_coarse_uvproj": "Remesh Coarse (2.6%, UV Reproj)",
    "helmet_qem_matched": "QEM Matched (Native UV)",
    "helmet_qem_low": "QEM Low (5k, Native UV)",
}


def load_metrics() -> List[Dict[str, str]]:
    with CSV_PATH.open("r", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def reflected_kde_0_60(samples: np.ndarray, grid: np.ndarray) -> np.ndarray:
    """Bounded KDE on [0, 60] via reflection at both endpoints."""
    ext = np.concatenate([-samples, samples, 120.0 - samples])
    kde = gaussian_kde(ext, bw_method=0.18)
    y = kde(grid) * 3.0
    area = float(np.trapezoid(y, grid)) if hasattr(np, "trapezoid") else float(np.trapz(y, grid))
    return y / max(area, 1e-12)


def plot_quality_distributions(rows_by_name: Dict[str, Dict[str, str]], npz: Any) -> Path:
    plt.rcParams.update({
        "font.family": "DejaVu Sans",
        "axes.edgecolor": "#CBD5E1",
        "axes.linewidth": 0.9,
    })
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(14.4, 5.6), dpi=300)
    fig.patch.set_facecolor("white")

    series = [
        ("helmet_original", "helmet_original", "-", 2.3),
        ("helmet_remesh_dense_uvproj", "helmet_remesh_dense_uvproj", "-", 2.1),
        ("helmet_remesh_matched_uvproj", "helmet_remesh_matched", "-", 2.1),
        ("helmet_remesh_coarse_uvproj", "helmet_remesh_coarse_uvproj", "--", 2.0),
        ("helmet_qem_matched", "helmet_qem_matched", "-.", 2.2),
        ("helmet_qem_low", "helmet_qem_low", ":", 2.1),
    ]

    x_ang = np.linspace(0.0, 60.0, 360)
    y_kde_max = 0.0
    for var_key, npz_prefix, ls, lw in series:
        row = rows_by_name[var_key]
        tris = int(row["triangles_count"])
        ma = npz[f"{npz_prefix}_min_angle"]
        ar = npz[f"{npz_prefix}_aspect_ratio"]
        mean_ang = float(row["min_angle_mean_deg"])
        p95_ar = float(row["aspect_ratio_p95"])
        col = COLORS[var_key]

        base_lbl = SHORT_LABELS[var_key].replace(", UV Reproj", "").replace(", Native UV", "")
        lbl_left = f"{base_lbl} ({tris:,} tris, mean {mean_ang:.1f}°)"
        y_kde = reflected_kde_0_60(ma, x_ang)
        y_kde_max = max(y_kde_max, float(np.max(y_kde)))
        ax1.plot(x_ang, y_kde, color=col, linestyle=ls, linewidth=lw, label=lbl_left)
        ax1.fill_between(x_ang, y_kde, color=col, alpha=0.06)
        ax1.axvline(mean_ang, color=col, linestyle=":", linewidth=1.0, alpha=0.55)

        sorted_ar = np.sort(ar)
        cdf = np.arange(1, len(sorted_ar) + 1) / float(len(sorted_ar))
        lbl_right = f"{base_lbl} (P95 = {p95_ar:.2f})"
        ax2.plot(sorted_ar, cdf, color=col, linestyle=ls, linewidth=lw, label=lbl_right)

    ax1.set_xlim(0.0, 60.5)
    ax1.set_ylim(0.0, max(y_kde_max * 1.32, 0.04))
    ax1.axvline(60.0, color="#64748B", linestyle="--", linewidth=1.1, alpha=0.8)
    ax1.text(59.0, ax1.get_ylim()[1] * 0.96, "Equilateral\n(60°)", ha="right", va="top", fontsize=8.5, color="#475569")
    ax1.set_xlabel("Triangle Minimum Interior Angle (deg)", fontsize=10.5, fontweight="bold", color="#1E293B")
    ax1.set_ylabel("Probability Density", fontsize=10.5, fontweight="bold", color="#1E293B")
    ax1.set_title("(a) Minimum Interior Angle Distribution (Damaged Helmet)", fontsize=11.5, fontweight="bold", color="#0F172A", pad=10)
    ax1.grid(True, linestyle="--", alpha=0.35, color="#94A3B8")
    ax1.legend(loc="upper left", fontsize=8.0, frameon=True, facecolor="white", edgecolor="#E2E8F0", framealpha=0.94)

    ax2.axvline(1.0, color="#64748B", linestyle="--", linewidth=1.1, alpha=0.8)
    ax2.axhline(0.95, color="#DC2626", linestyle="--", linewidth=1.0, alpha=0.65)
    ax2.text(
        11.6, 0.895, "P95 threshold (0.95)", ha="right", va="top", fontsize=8.4, color="#B91C1C",
        bbox=dict(boxstyle="round,pad=0.2", facecolor="white", edgecolor="#FECACA", alpha=0.92),
    )
    ax2.set_xlim(1.0, 12.0)
    ax2.set_ylim(0.0, 1.03)
    ax2.set_xlabel("Normalized Equilateral Aspect Ratio (1.0 = Ideal)", fontsize=10.5, fontweight="bold", color="#1E293B")
    ax2.set_ylabel("Empirical Cumulative Probability", fontsize=10.5, fontweight="bold", color="#1E293B")
    ax2.set_title("(b) Aspect Ratio Empirical CDF (Lower / Leftward = More Regular)", fontsize=11.5, fontweight="bold", color="#0F172A", pad=10)
    ax2.grid(True, linestyle="--", alpha=0.35, color="#94A3B8")
    ax2.legend(loc="lower right", fontsize=8.2, frameon=True, facecolor="white", edgecolor="#E2E8F0")

    fig.suptitle(
        "Mesh Triangle Quality Distributions: Isotropic Remeshing vs Texture-Aware QEM Decimation",
        fontsize=13.0, fontweight="bold", color="#0F172A", y=0.985,
    )
    plt.tight_layout(rect=[0.0, 0.0, 1.0, 0.94])
    out = EXP_DIR / "chart_quality_distributions.png"
    fig.savefig(out, dpi=300)
    plt.close(fig)
    return out


def plot_regularity_vs_error(rows_by_name: Dict[str, Dict[str, str]]) -> Path:
    plt.rcParams.update({
        "font.family": "DejaVu Sans",
        "axes.edgecolor": "#CBD5E1",
        "axes.linewidth": 0.9,
    })
    fig = plt.figure(figsize=(15.6, 6.4), dpi=300)
    fig.patch.set_facecolor("white")

    outer = gridspec.GridSpec(1, 2, width_ratios=[1.08, 1.32], wspace=0.26, left=0.06, right=0.98, top=0.86, bottom=0.14)
    ax_sc = fig.add_subplot(outer[0, 0])

    # Scatter plot of Damaged Helmet variants (skip duplicate geometry matched_raw)
    scatter_keys = [
        "helmet_original",
        "helmet_remesh_dense_uvproj",
        "helmet_remesh_matched_uvproj",
        "helmet_remesh_coarse_uvproj",
        "helmet_qem_matched",
        "helmet_qem_low",
    ]
    offsets = {
        "helmet_original": (14, 4),
        "helmet_remesh_dense_uvproj": (-135, 32),
        "helmet_remesh_matched_uvproj": (-10, 26),
        "helmet_remesh_coarse_uvproj": (-105, 18),
        "helmet_qem_matched": (14, -4),
        "helmet_qem_low": (14, -6),
    }

    xs, ys = [], []
    for k in scatter_keys:
        row = rows_by_name[k]
        x = float(row["min_angle_mean_deg"])
        y = float(row["hausdorff_rms_units"]) * 1000.0
        tris = int(row["triangles_count"])
        xs.append(x)
        ys.append(y)
        ax_sc.scatter(
            x, y,
            s=max(70, tris / 55.0),
            color=COLORS[k],
            edgecolors="#0F172A",
            linewidths=1.0,
            alpha=0.88,
            zorder=4,
        )
        dx, dy = offsets[k]
        short = SHORT_LABELS[k].replace(", UV Reproj", "").replace(", Native UV", "")
        ax_sc.annotate(
            f"{short}\n({tris:,} tris, RMS={y:.2f}e-3)",
            xy=(x, y),
            xytext=(dx, dy),
            textcoords="offset points",
            fontsize=8.0,
            color="#0F172A",
            bbox=dict(boxstyle="round,pad=0.22", facecolor="white", edgecolor="#CBD5E1", alpha=0.94),
            arrowprops=dict(arrowstyle="-", color="#94A3B8", lw=0.8),
            zorder=5,
        )

    # Highlight matched face count contrast between Remesh Coarse and QEM Matched cleanly without covering any label
    rc = rows_by_name["helmet_remesh_coarse_uvproj"]
    qm = rows_by_name["helmet_qem_matched"]
    x_rc, y_rc = float(rc["min_angle_mean_deg"]), float(rc["hausdorff_rms_units"]) * 1000.0
    x_qm, y_qm = float(qm["min_angle_mean_deg"]), float(qm["hausdorff_rms_units"]) * 1000.0
    ratio = y_rc / max(y_qm, 1e-6)
    ax_sc.plot([x_qm, x_rc], [y_qm, y_rc], linestyle="--", color="#4C1D95", linewidth=1.4, zorder=3)
    ax_sc.annotate(
        f"Matched {int(qm['triangles_count']):,} tris:\nQEM has {ratio:.1f}x lower RMS error\ndespite lower min-angle!",
        xy=(0.55 * x_qm + 0.45 * x_rc, 0.55 * y_qm + 0.45 * y_rc),
        xytext=(36.8, 5.8),
        ha="center", va="center", fontsize=8.2, fontweight="bold", color="#4C1D95",
        bbox=dict(boxstyle="round,pad=0.30", facecolor="#F5F3FF", edgecolor="#C4B5FD", alpha=0.96),
        arrowprops=dict(arrowstyle="->", color="#6D28D9", lw=1.2, connectionstyle="arc3,rad=0.18"),
        zorder=6,
    )

    ax_sc.set_xlim(min(xs) - 2.2, max(xs) + 3.4)
    ax_sc.set_ylim(-0.6, max(ys) * 1.18)
    ax_sc.set_xlabel("Mean Minimum Interior Angle (deg, Higher = More Regular)", fontsize=10.0, fontweight="bold", color="#1E293B")
    ax_sc.set_ylabel("Bidirectional Hausdorff RMS Error (x10^-3 units)", fontsize=10.0, fontweight="bold", color="#1E293B")
    ax_sc.set_title("(a) Triangle Regularity vs Geometric Fidelity", fontsize=11.3, fontweight="bold", color="#0F172A", pad=10)
    ax_sc.grid(True, linestyle="--", alpha=0.35, color="#94A3B8")

    # Right half: 3 aligned horizontal bar charts sharing exact 7 helmet rows
    bar_keys = [
        "helmet_original",
        "helmet_remesh_dense_uvproj",
        "helmet_remesh_matched_raw",
        "helmet_remesh_matched_uvproj",
        "helmet_remesh_coarse_uvproj",
        "helmet_qem_matched",
        "helmet_qem_low",
    ]
    bar_keys_rev = list(reversed(bar_keys))
    y_pos = np.arange(len(bar_keys_rev))
    bar_colors = [COLORS[k] for k in bar_keys_rev]
    y_labels = [SHORT_LABELS[k] for k in bar_keys_rev]

    inner = gridspec.GridSpecFromSubplotSpec(1, 3, subplot_spec=outer[0, 1], wspace=0.14)
    ax_t = fig.add_subplot(inner[0, 0])
    ax_h = fig.add_subplot(inner[0, 1], sharey=ax_t)
    ax_u = fig.add_subplot(inner[0, 2], sharey=ax_t)

    times = [float(rows_by_name[k]["render_time_1024_1x_ms"]) for k in bar_keys_rev]
    h_rms = [float(rows_by_name[k]["hausdorff_rms_units"]) * 1000.0 for k in bar_keys_rev]
    uv_bad = [float(rows_by_name[k]["uv_corrupt_pct"]) for k in bar_keys_rev]

    def draw_hbar(ax, vals, title, fmt, xmax_mult=1.28, min_xmax=1.0):
        bars = ax.barh(y_pos, vals, height=0.62, color=bar_colors, edgecolor="#0F172A", linewidth=0.6, alpha=0.88)
        vmax = max(max(vals), min_xmax)
        ax.set_xlim(0, vmax * xmax_mult)
        ax.grid(True, axis="x", linestyle="--", alpha=0.35, color="#94A3B8")
        ax.set_title(title, fontsize=9.8, fontweight="bold", color="#0F172A", pad=8)
        for b, val in zip(bars, vals):
            ax.text(
                val + vmax * 0.03,
                b.get_y() + b.get_height() / 2.0,
                fmt.format(val),
                va="center", ha="left", fontsize=8.1, color="#1E293B", fontweight="bold",
            )

    draw_hbar(ax_t, times, "CPU Time (ms)\n1024x1024 1x SSAA", "{:.1f}", xmax_mult=1.32)
    draw_hbar(ax_h, h_rms, "Hausdorff RMS\n(x10^-3 units)", "{:.2f}", xmax_mult=1.32)
    draw_hbar(ax_u, uv_bad, "UV Shifted Faces\n(drift > 0.005, %)", "{:.1f}%", xmax_mult=1.36, min_xmax=5.0)

    ax_t.set_yticks(y_pos)
    ax_t.set_yticklabels(y_labels, fontsize=8.6, color="#0F172A", fontweight="bold")
    plt.setp(ax_h.get_yticklabels(), visible=False)
    plt.setp(ax_u.get_yticklabels(), visible=False)
    for a in (ax_t, ax_h, ax_u):
        a.tick_params(axis="x", labelsize=8.0)

    # Footer citing secondary Apollo LM CAD result dynamically
    ap_orig = rows_by_name["apollo_original"]
    ap_rem = rows_by_name["apollo_remesh_1.5pct"]
    ap_qem = rows_by_name["apollo_qem_30k"]
    cad_note = (
        f"Secondary CAD Contrast (Apollo Lunar Module, {int(ap_orig['triangles_count']):,} orig tris, P95 AR={float(ap_orig['aspect_ratio_p95']):.1f}):  "
        f"Remesh 1.5% ({int(ap_rem['triangles_count']):,} tris, P95 AR={float(ap_rem['aspect_ratio_p95']):.1f}) gives H_rms={float(ap_rem['hausdorff_rms_units'])*1000:.2f}e-3  |  "
        f"QEM 30k ({int(ap_qem['triangles_count']):,} tris, P95 AR={float(ap_qem['aspect_ratio_p95']):.1f}) gives H_rms={float(ap_qem['hausdorff_rms_units'])*1000:.2f}e-3 (sharper CAD silhouette & intact decals)."
    )
    fig.text(0.5, 0.025, cad_note, ha="center", va="bottom", fontsize=8.7, color="#334155",
             bbox=dict(boxstyle="round,pad=0.35", facecolor="#F8FAFC", edgecolor="#CBD5E1"))

    fig.suptitle(
        "Why 'More Regular Triangles' Does Not Equal Better Visual Fidelity (Damaged Helmet & Apollo CAD Verification)",
        fontsize=12.8, fontweight="bold", color="#0F172A", y=0.96,
    )

    out = EXP_DIR / "chart_regularity_vs_error.png"
    fig.savefig(out, dpi=300)
    plt.close(fig)
    return out


def main() -> None:
    rows = load_metrics()
    rows_by_name = {r["model_variant"]: r for r in rows}
    npz = np.load(NPZ_PATH)

    p1 = plot_quality_distributions(rows_by_name, npz)
    p2 = plot_regularity_vs_error(rows_by_name)
    print(f"Generated charts:\n  {p1}\n  {p2}")


if __name__ == "__main__":
    main()
