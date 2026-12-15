#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

PKG_NAME="${1:-TinyRenderer_Release}"
ZIP_PATH="${ROOT_DIR}/${PKG_NAME}.zip"

echo "=== Preparing release archive: ${PKG_NAME}.zip ==="

REPORT_PDF="${ROOT_DIR}/report/TinyRenderer_Technical_Report.pdf"
if [ ! -f "$REPORT_PDF" ]; then
    echo "[1/4] Building technical report PDF..."
    bash "${ROOT_DIR}/report/build_report.sh"
fi

if [ ! -f "$REPORT_PDF" ]; then
    echo "Error: missing report PDF at $REPORT_PDF" >&2
    exit 1
fi

for req in \
    "${ROOT_DIR}/README.md" \
    "${ROOT_DIR}/report/workflow_overview.pdf" \
    "${ROOT_DIR}/assets/README.md" \
    "${ROOT_DIR}/experiments/metrics.csv" \
    "${ROOT_DIR}/experiments/parameters.md" \
    "${ROOT_DIR}/screenshots/01_final_render.png" \
    "${ROOT_DIR}/screenshots/02_wireframe_or_debug.png" \
    "${ROOT_DIR}/screenshots/03_mesh_comparison.png" \
    "${ROOT_DIR}/screenshots/04_edge_case.png" \
    "${ROOT_DIR}/src/web/dist/tinyrenderer_wasm.js" \
    "${ROOT_DIR}/src/web/dist/tinyrenderer_wasm.wasm"
do
    if [ ! -f "$req" ]; then
        echo "Error: required artifact missing: $req" >&2
        exit 1
    fi
done

STAGE_PARENT="$(mktemp -d "${TMPDIR:-/tmp}/tr_pkg.XXXXXX")"
STAGE_DIR="${STAGE_PARENT}/${PKG_NAME}"
trap 'rm -rf "$STAGE_PARENT"' EXIT

echo "[2/4] Staging artifacts cleanly into ${PKG_NAME}/ ..."
mkdir -p "${STAGE_DIR}"/{report,src,assets,experiments,screenshots,demo,scripts}

cp "${ROOT_DIR}/README.md" "${STAGE_DIR}/README.md"
cp "${REPORT_PDF}" "${STAGE_DIR}/report/"
cp "${ROOT_DIR}/report/workflow_overview.pdf" "${ROOT_DIR}/report/report.tex" "${ROOT_DIR}/report/build_report.sh" "${STAGE_DIR}/report/"

cp "${ROOT_DIR}/src/CMakeLists.txt" "${STAGE_DIR}/src/"
cp -R "${ROOT_DIR}/src/core" "${ROOT_DIR}/src/cli" "${ROOT_DIR}/src/viewer" "${ROOT_DIR}/src/web" "${ROOT_DIR}/src/third_party" "${STAGE_DIR}/src/"

cp "${ROOT_DIR}/assets/README.md" "${STAGE_DIR}/assets/"
cp -R "${ROOT_DIR}/assets/original" "${ROOT_DIR}/assets/processed" "${STAGE_DIR}/assets/"

cp "${ROOT_DIR}/experiments/parameters.md" "${STAGE_DIR}/experiments/"
cp "${ROOT_DIR}/experiments/metrics.csv" "${STAGE_DIR}/experiments/"
cp "${ROOT_DIR}/experiments/"*.py "${STAGE_DIR}/experiments/"
cp "${ROOT_DIR}/experiments/chart_"*.png "${STAGE_DIR}/experiments/"
if [ -f "${ROOT_DIR}/experiments/helmet_distributions.npz" ]; then
    cp "${ROOT_DIR}/experiments/helmet_distributions.npz" "${STAGE_DIR}/experiments/"
fi
cp -R "${ROOT_DIR}/experiments/renders" "${STAGE_DIR}/experiments/"

for png in "${ROOT_DIR}"/screenshots/[0-9][0-9]_*.png; do
    cp "$png" "${STAGE_DIR}/screenshots/"
done

if [ -f "${ROOT_DIR}/demo/tinyrenderer_demo.mp4" ]; then
    cp "${ROOT_DIR}/demo/tinyrenderer_demo.mp4" "${STAGE_DIR}/demo/"
fi
if [ -f "${ROOT_DIR}/demo/DEMO_SCRIPT.md" ]; then
    cp "${ROOT_DIR}/demo/DEMO_SCRIPT.md" "${STAGE_DIR}/demo/"
fi

cp "${ROOT_DIR}/scripts/"*.py "${ROOT_DIR}/scripts/"*.sh "${STAGE_DIR}/scripts/"

find "${STAGE_DIR}" \( -name ".DS_Store" -o -name "__pycache__" -o -name "*.pyc" \) -exec rm -rf {} + 2>/dev/null || true

echo "[3/4] Compressing ${ZIP_PATH} ..."
rm -f "${ZIP_PATH}"
(cd "${STAGE_PARENT}" && zip -r -q "${ZIP_PATH}" "${PKG_NAME}")

echo "[4/4] Package ready:"
ls -lh "${ZIP_PATH}"
echo "Top-level directory inside archive:"
unzip -l "${ZIP_PATH}" | awk '{print $4}' | grep -E "^[^/]+/?$" | head -n 5
