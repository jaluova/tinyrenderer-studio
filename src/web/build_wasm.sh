#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
OUT_DIR="$SCRIPT_DIR/dist"

mkdir -p "$OUT_DIR"

if ! command -v em++ >/dev/null 2>&1; then
    echo "Error: em++ not found in PATH. Install Emscripten (e.g. brew install emscripten)." >&2
    exit 1
fi

em++ -std=c++17 -O3 -Wall -Wextra -Wpedantic \
    -fmacro-prefix-map="$SRC_DIR"=src \
    -I"$SRC_DIR" \
    -I"$SRC_DIR/third_party" \
    "$SRC_DIR/core/image.cpp" \
    "$SRC_DIR/core/mesh.cpp" \
    "$SRC_DIR/core/renderer.cpp" \
    "$SRC_DIR/core/synthetic.cpp" \
    "$SCRIPT_DIR/wasm_bridge.cpp" \
    -o "$OUT_DIR/tinyrenderer_wasm.js" \
    -s MODULARIZE=1 \
    -s EXPORT_NAME="createTinyRendererModule" \
    -s ENVIRONMENT=web \
    -s FORCE_FILESYSTEM=1 \
    -s INITIAL_MEMORY=67108864 \
    -s ALLOW_MEMORY_GROWTH=1 \
    -s MAXIMUM_MEMORY=1073741824 \
    -s STACK_SIZE=2097152 \
    -s EXPORTED_RUNTIME_METHODS='["FS","UTF8ToString","HEAPU8","ccall","cwrap"]'

ls -lh "$OUT_DIR/tinyrenderer_wasm.js" "$OUT_DIR/tinyrenderer_wasm.wasm"
