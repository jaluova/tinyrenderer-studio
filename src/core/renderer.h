#pragma once

#include <cstdint>
#include <string>
#include <vector>

#include "core/camera.h"
#include "core/image.h"
#include "core/math.h"
#include "core/mesh.h"

namespace tr {

enum class RenderMode {
    Shaded,
    Wireframe,
    WireframeOverlay,
    Normal,
    UV,
    UVChecker,
    Depth
};

inline const char* renderModeName(RenderMode m) {
    switch (m) {
        case RenderMode::Shaded: return "shaded";
        case RenderMode::Wireframe: return "wireframe";
        case RenderMode::WireframeOverlay: return "wireframe_overlay";
        case RenderMode::Normal: return "normal";
        case RenderMode::UV: return "uv";
        case RenderMode::UVChecker: return "uv_checker";
        case RenderMode::Depth: return "depth";
    }
    return "shaded";
}

struct RenderConfig {
    int width = 800;
    int height = 800;
    int ssaa = 1;

    RenderMode mode = RenderMode::Shaded;
    FilterMode filter = FilterMode::Bilinear;

    bool perspectiveCorrect = true;
    bool enableZBuffer = true;
    bool enableNormalMap = true;
    bool backfaceCull = true;
    bool flipV = true;

    Vec3 lightDir = Vec3{0.6f, 0.8f, 0.7f}.normalized();
    Vec3 lightColor{1.0f, 0.98f, 0.95f};
    Vec3 fillLightDir = Vec3{-0.7f, 0.25f, -0.45f}.normalized();
    float fillIntensity = 0.28f;
    float ambientStrength = 0.24f;
    float specularStrength = 0.50f;
    float shininessOverride = -1.0f;

    uint8_t bgR = 24;
    uint8_t bgG = 28;
    uint8_t bgB = 36;
    uint8_t wireR = 110;
    uint8_t wireG = 225;
    uint8_t wireB = 255;
};

struct RenderStats {
    int inputTriangles = 0;
    int clippedGeneratedTriangles = 0;
    int culledTriangles = 0;
    int rasterizedTriangles = 0;
    uint64_t fragmentsTested = 0;
    uint64_t fragmentsShaded = 0;
    double renderTimeMs = 0.0;
};

class Renderer {
public:
    static void render(const Mesh& mesh, const Camera& cam, const Mat4& model,
                       const RenderConfig& cfg, Framebuffer& outFb,
                       RenderStats* outStats = nullptr);
};

}  // namespace tr
