#include <emscripten.h>

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <string>

#include "core/camera.h"
#include "core/image.h"
#include "core/math.h"
#include "core/mesh.h"
#include "core/renderer.h"
#include "core/synthetic.h"

namespace {

struct WasmState {
    tr::Mesh mesh;
    tr::Framebuffer fb;
    tr::RenderConfig cfg;
    tr::Camera cam;
    tr::RenderStats stats;
    std::string lastError;
    bool meshLoaded = false;
};

WasmState& state() {
    static WasmState s;
    return s;
}

}  // namespace

extern "C" {

EMSCRIPTEN_KEEPALIVE
int tr_load_obj(const char* path) {
    WasmState& st = state();
    if (!path || path[0] == '\0') {
        st.lastError = "Empty OBJ path";
        return 0;
    }
    tr::Mesh loaded;
    std::string err;
    if (!loaded.loadOBJ(path, &err)) {
        st.lastError = err.empty() ? ("Failed to load OBJ: " + std::string(path)) : err;
        return 0;
    }
    st.mesh = std::move(loaded);
    st.meshLoaded = true;
    st.lastError.clear();
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int tr_load_synthetic(const char* name) {
    WasmState& st = state();
    if (!name || name[0] == '\0') {
        st.lastError = "Empty synthetic scene name";
        return 0;
    }
    std::string s(name);
    if (s == "ramp") {
        st.mesh = tr::createPerspectiveRampMesh();
    } else if (s == "zbuffer") {
        st.mesh = tr::createZBufferCrossMesh();
    } else if (s == "clip") {
        st.mesh = tr::createNearClipMesh();
    } else {
        st.lastError = "Unknown synthetic scene: " + s;
        return 0;
    }
    st.meshLoaded = true;
    st.lastError.clear();
    return 1;
}

EMSCRIPTEN_KEEPALIVE
const char* tr_get_last_error() {
    return state().lastError.c_str();
}

EMSCRIPTEN_KEEPALIVE
void tr_set_camera_orbit(float yawDeg, float pitchDeg, float dist,
                         float tx, float ty, float tz,
                         float fovDeg, float nearZ, float farZ) {
    WasmState& st = state();
    st.cam.fovYDeg = tr::clampf(fovDeg, 15.0f, 110.0f);
    st.cam.nearZ = std::max(0.005f, nearZ);
    st.cam.farZ = std::max(st.cam.nearZ + 1.0f, farZ);
    st.cam.setOrbit(yawDeg, pitchDeg, std::max(0.15f, dist), tr::Vec3{tx, ty, tz});
}

EMSCRIPTEN_KEEPALIVE
void tr_set_light(float azimuthDeg, float elevationDeg,
                  float ambient, float specular, float fill) {
    WasmState& st = state();
    float az = tr::degToRad(azimuthDeg);
    float el = tr::degToRad(tr::clampf(elevationDeg, -89.0f, 89.0f));
    float cosEl = std::cos(el);
    st.cfg.lightDir = tr::Vec3{
        cosEl * std::sin(az),
        std::sin(el),
        cosEl * std::cos(az),
    }.normalized();
    st.cfg.fillLightDir = tr::Vec3{
        -cosEl * std::sin(az),
        0.25f,
        -cosEl * std::cos(az),
    }.normalized();
    st.cfg.ambientStrength = tr::clampf(ambient, 0.0f, 1.5f);
    st.cfg.specularStrength = tr::clampf(specular, 0.0f, 2.0f);
    st.cfg.fillIntensity = tr::clampf(fill, 0.0f, 1.5f);
}

EMSCRIPTEN_KEEPALIVE
void tr_set_mode(int modeInt) {
    WasmState& st = state();
    switch (modeInt) {
        case 0: st.cfg.mode = tr::RenderMode::Shaded; break;
        case 1: st.cfg.mode = tr::RenderMode::Wireframe; break;
        case 2: st.cfg.mode = tr::RenderMode::WireframeOverlay; break;
        case 3: st.cfg.mode = tr::RenderMode::Normal; break;
        case 4: st.cfg.mode = tr::RenderMode::UV; break;
        case 5: st.cfg.mode = tr::RenderMode::UVChecker; break;
        case 6: st.cfg.mode = tr::RenderMode::Depth; break;
        default: st.cfg.mode = tr::RenderMode::Shaded; break;
    }
}

EMSCRIPTEN_KEEPALIVE
void tr_set_flags(int persp, int zbuf, int normalMap, int cull,
                  int flipV, int bilinear, int ssaa) {
    WasmState& st = state();
    st.cfg.perspectiveCorrect = (persp != 0);
    st.cfg.enableZBuffer = (zbuf != 0);
    st.cfg.enableNormalMap = (normalMap != 0);
    st.cfg.backfaceCull = (cull != 0);
    st.cfg.flipV = (flipV != 0);
    st.cfg.filter = (bilinear != 0) ? tr::FilterMode::Bilinear : tr::FilterMode::Nearest;
    st.cfg.ssaa = (ssaa >= 2) ? 2 : 1;
}

EMSCRIPTEN_KEEPALIVE
void tr_set_bg(int r, int g, int b) {
    WasmState& st = state();
    st.cfg.bgR = static_cast<uint8_t>(std::clamp(r, 0, 255));
    st.cfg.bgG = static_cast<uint8_t>(std::clamp(g, 0, 255));
    st.cfg.bgB = static_cast<uint8_t>(std::clamp(b, 0, 255));
}

EMSCRIPTEN_KEEPALIVE
void tr_render(int width, int height) {
    WasmState& st = state();
    int w = std::clamp(width, 64, 1280);
    int h = std::clamp(height, 64, 1280);
    st.cfg.width = w;
    st.cfg.height = h;
    if (!st.meshLoaded) {
        st.fb.resize(w, h);
        st.fb.clear(st.cfg.bgR, st.cfg.bgG, st.cfg.bgB, 255);
        st.stats = tr::RenderStats{};
        return;
    }
    tr::Renderer::render(st.mesh, st.cam, tr::Mat4::identity(), st.cfg, st.fb, &st.stats);
}

EMSCRIPTEN_KEEPALIVE
const uint8_t* tr_get_pixels() {
    const WasmState& st = state();
    return st.fb.color.empty() ? nullptr : st.fb.color.data();
}

EMSCRIPTEN_KEEPALIVE
int tr_get_width() {
    return state().fb.width;
}

EMSCRIPTEN_KEEPALIVE
int tr_get_height() {
    return state().fb.height;
}

EMSCRIPTEN_KEEPALIVE
double tr_get_render_time_ms() {
    return state().stats.renderTimeMs;
}

EMSCRIPTEN_KEEPALIVE
int tr_get_vert_count() {
    return static_cast<int>(state().mesh.vertices.size());
}

EMSCRIPTEN_KEEPALIVE
int tr_get_tri_count() {
    return static_cast<int>(state().mesh.triangles.size());
}

EMSCRIPTEN_KEEPALIVE
int tr_get_tris_clipped() {
    return state().stats.clippedGeneratedTriangles;
}

EMSCRIPTEN_KEEPALIVE
int tr_get_tris_culled() {
    return state().stats.culledTriangles;
}

EMSCRIPTEN_KEEPALIVE
int tr_get_tris_drawn() {
    return state().stats.rasterizedTriangles;
}

EMSCRIPTEN_KEEPALIVE
double tr_get_frags_shaded() {
    return static_cast<double>(state().stats.fragmentsShaded);
}

EMSCRIPTEN_KEEPALIVE
float tr_get_bbox_cx() {
    const tr::Mesh& m = state().mesh;
    return state().meshLoaded ? 0.5f * (m.bboxMin.x + m.bboxMax.x) : 0.0f;
}

EMSCRIPTEN_KEEPALIVE
float tr_get_bbox_cy() {
    const tr::Mesh& m = state().mesh;
    return state().meshLoaded ? 0.5f * (m.bboxMin.y + m.bboxMax.y) : 0.0f;
}

EMSCRIPTEN_KEEPALIVE
float tr_get_bbox_cz() {
    const tr::Mesh& m = state().mesh;
    return state().meshLoaded ? 0.5f * (m.bboxMin.z + m.bboxMax.z) : 0.0f;
}

EMSCRIPTEN_KEEPALIVE
float tr_get_bbox_radius() {
    const tr::Mesh& m = state().mesh;
    if (!state().meshLoaded) return 1.0f;
    float r = 0.5f * (m.bboxMax - m.bboxMin).length();
    return std::max(0.05f, r);
}

}  // extern "C"
