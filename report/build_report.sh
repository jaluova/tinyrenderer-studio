#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
JOB_NAME="${1:-TinyRenderer_Technical_Report}"

cd "$SCRIPT_DIR"

xelatex -interaction=nonstopmode -halt-on-error -jobname="${JOB_NAME}" report.tex >/tmp/xelatex_pass1.log
xelatex -interaction=nonstopmode -halt-on-error -jobname="${JOB_NAME}" report.tex >/tmp/xelatex_pass2.log

rm -f "${JOB_NAME}.aux" "${JOB_NAME}.log" "${JOB_NAME}.out" "${JOB_NAME}.toc"

PDF_OUT="${SCRIPT_DIR}/${JOB_NAME}.pdf"
echo "Generated: $PDF_OUT"
pdfinfo "$PDF_OUT" | grep -E "Pages|Page size" || true
