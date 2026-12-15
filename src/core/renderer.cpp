#include "core/renderer.h"

#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <limits>

namespace tr {

namespace {

struct ClipVertex {
    Vec4 clip;
    Vec3 worldPos;
    Vec3 worldNormal;
    Vec3 worldTangent;
    Vec2 uv;
    float bitangentSign = 1.0f;
};

struct ScreenVertex {
    Vec3 screenPos;  // x in [0, w], y in [0, h], z in [0, 1]
    float invW = 1.0f;
    Vec3 worldPos;
    Vec3 worldNormal;
    Vec3 worldTangent;
    Vec2 uv;
    float bitangentSign = 1.0f;
};

struct ScreenEdge {
    Vec3 p0;
    Vec3 p1;
};

inline ClipVertex lerpClipVertex(const ClipVertex& a, const ClipVertex& b, float t) {
    ClipVertex r;
    r.clip = lerp(a.clip, b.clip, t);
    r.worldPos = lerp(a.worldPos, b.worldPos, t);
    r.worldNormal = lerp(a.worldNormal, b.worldNormal, t);
    r.worldTangent = lerp(a.worldTangent, b.worldTangent, t);
    r.uv = lerp(a.uv, b.uv, t);
    r.bitangentSign = a.bitangentSign;
    return r;
}

template <typename PlaneEval>
std::vector<ClipVertex> clipPolygonPlane(const std::vector<ClipVertex>& poly, PlaneEval eval) {
    std::vector<ClipVertex> out;
    if (poly.empty()) {
        return out;
    }
    size_t n = poly.size();
    for (size_t i = 0; i < n; ++i) {
        const ClipVertex& curr = poly[i];
        const ClipVertex& next = poly[(i + 1) % n];
        float dCurr = eval(curr.clip);
        float dNext = eval(next.clip);
        bool inCurr = dCurr >= 0.0f;
        bool inNext = dNext >= 0.0f;

        if (inCurr && inNext) {
            out.push_back(next);
        } else if (inCurr && !inNext) {
            float denom = dCurr - dNext;
            float t = (std::fabs(denom) > 1e-12f) ? (dCurr / denom) : 0.0f;
            out.push_back(lerpClipVertex(curr, next, clampf(t, 0.0f, 1.0f)));
        } else if (!inCurr && inNext) {
            float denom = dCurr - dNext;
            float t = (std::fabs(denom) > 1e-12f) ? (dCurr / denom) : 0.0f;
            out.push_back(lerpClipVertex(curr, next, clampf(t, 0.0f, 1.0f)));
            out.push_back(next);
        }
    }
    return out;
}

std::vector<ClipVertex> clipTriangleHomogeneous(const ClipVertex& v0, const ClipVertex& v1,
                                                const ClipVertex& v2) {
    std::vector<ClipVertex> poly = {v0, v1, v2};
    // Guard against w <= 0 before near-plane / far-plane clipping
    poly = clipPolygonPlane(poly, [](const Vec4& c) { return c.w - 1e-4f; });
    if (poly.size() < 3) {
        return {};
    }
    // Near plane: z_ndc >= -1  <=>  clip.z + clip.w >= 0
    poly = clipPolygonPlane(poly, [](const Vec4& c) { return c.z + c.w; });
    if (poly.size() < 3) {
        return {};
    }
    // Far plane: z_ndc <= +1   <=>  clip.w - clip.z >= 0
    poly = clipPolygonPlane(poly, [](const Vec4& c) { return c.w - c.z; });
    return poly;
}

inline ScreenVertex toScreenVertex(const ClipVertex& cv, int fbW, int fbH) {
    ScreenVertex sv;
    float invW = 1.0f / cv.clip.w;
    Vec3 ndc = cv.clip.xyz() * invW;
    sv.screenPos = {
        (ndc.x * 0.5f + 0.5f) * static_cast<float>(fbW),
        (0.5f - ndc.y * 0.5f) * static_cast<float>(fbH),
        ndc.z * 0.5f + 0.5f,
    };
    sv.invW = invW;
    sv.worldPos = cv.worldPos;
    sv.worldNormal = cv.worldNormal;
    sv.worldTangent = cv.worldTangent;
    sv.uv = cv.uv;
    sv.bitangentSign = cv.bitangentSign;
    return sv;
}

// Positive for CCW triangles in NDC when screen y points downward.
inline float edgeCCW(const Vec3& a, const Vec3& b, float px, float py) {
    return (b.x - a.x) * (a.y - py) - (a.y - b.y) * (px - a.x);
}

bool clipLine2D(float& x0, float& y0, float& z0, float& x1, float& y1, float& z1,
                float maxX, float maxY) {
    float dx = x1 - x0;
    float dy = y1 - y0;
    float dz = z1 - z0;
    float t0 = 0.0f;
    float t1 = 1.0f;

    auto clipTest = [&](float p, float q) -> bool {
        if (std::fabs(p) < 1e-8f) {
            return q >= 0.0f;
        }
        float r = q / p;
        if (p < 0.0f) {
            if (r > t1) return false;
            if (r > t0) t0 = r;
        } else {
            if (r < t0) return false;
            if (r < t1) t1 = r;
        }
        return true;
    };

    if (!clipTest(-dx, x0) || !clipTest(dx, maxX - x0) ||
        !clipTest(-dy, y0) || !clipTest(dy, maxY - y0)) {
        return false;
    }

    float nx0 = x0 + t0 * dx;
    float ny0 = y0 + t0 * dy;
    float nz0 = z0 + t0 * dz;
    float nx1 = x0 + t1 * dx;
    float ny1 = y0 + t1 * dy;
    float nz1 = z0 + t1 * dz;

    x0 = nx0;
    y0 = ny0;
    z0 = nz0;
    x1 = nx1;
    y1 = ny1;
    z1 = nz1;
    return true;
}

void drawDepthTestedLine(Framebuffer& fb, const Vec3& a, const Vec3& b, const RenderConfig& cfg,
                         float depthBias, bool blendOver) {
    float x0 = a.x, y0 = a.y, z0 = a.z;
    float x1 = b.x, y1 = b.y, z1 = b.z;
    if (!clipLine2D(x0, y0, z0, x1, y1, z1,
                    static_cast<float>(fb.width - 1),
                    static_cast<float>(fb.height - 1))) {
        return;
    }

    float dx = x1 - x0;
    float dy = y1 - y0;
    int steps = std::max(1, static_cast<int>(std::ceil(std::max(std::fabs(dx), std::fabs(dy)))));
    for (int s = 0; s <= steps; ++s) {
        float t = static_cast<float>(s) / static_cast<float>(steps);
        int px = clampf(x0 + dx * t, 0.0f, static_cast<float>(fb.width - 1)) + 0.0f;
        int py = clampf(y0 + dy * t, 0.0f, static_cast<float>(fb.height - 1)) + 0.0f;
        float pz = z0 + (z1 - z0) * t;
        if (pz < 0.0f || pz > 1.0f) {
            continue;
        }
        size_t idx = static_cast<size_t>(py) * fb.width + px;
        if (cfg.enableZBuffer && pz > fb.depth[idx] + depthBias) {
            continue;
        }
        if (blendOver) {
            constexpr float alpha = 0.72f;
            size_t cIdx = idx * 4;
            fb.color[cIdx + 0] = static_cast<uint8_t>(
                lerpf(fb.color[cIdx + 0], cfg.wireR, alpha) + 0.5f);
            fb.color[cIdx + 1] = static_cast<uint8_t>(
                lerpf(fb.color[cIdx + 1], cfg.wireG, alpha) + 0.5f);
            fb.color[cIdx + 2] = static_cast<uint8_t>(
                lerpf(fb.color[cIdx + 2], cfg.wireB, alpha) + 0.5f);
        } else {
            fb.setPixelRGBA(px, py, cfg.wireR, cfg.wireG, cfg.wireB, 255);
        }
    }
}

void shadeDepthBuffer(Framebuffer& fb, const Camera& cam) {
    float minEyeZ = std::numeric_limits<float>::max();
    float maxEyeZ = 0.0f;
    const size_t total = static_cast<size_t>(fb.width) * fb.height;
    std::vector<float> eyeDepths(total, -1.0f);

    const float n = cam.nearZ;
    const float f = cam.farZ;
    for (size_t i = 0; i < total; ++i) {
        float d = fb.depth[i];
        if (d >= 0.999999f) {
            continue;
        }
        float ndcZ = 2.0f * d - 1.0f;
        float eyeZ = (2.0f * n * f) / std::max(1e-6f, (f + n - ndcZ * (f - n)));
        eyeDepths[i] = eyeZ;
        minEyeZ = std::min(minEyeZ, eyeZ);
        maxEyeZ = std::max(maxEyeZ, eyeZ);
    }

    float span = std::max(1e-4f, maxEyeZ - minEyeZ);
    for (size_t i = 0; i < total; ++i) {
        if (eyeDepths[i] < 0.0f) {
            continue;
        }
        // Near = bright white (1.0), Far = dark slate (0.14) for sharp readability
        float norm = (eyeDepths[i] - minEyeZ) / span;
        float gray = clampf(1.0f - norm * 0.86f, 0.12f, 1.0f);
        uint8_t v = static_cast<uint8_t>(gray * 255.0f + 0.5f);
        size_t cIdx = i * 4;
        fb.color[cIdx + 0] = v;
        fb.color[cIdx + 1] = v;
        fb.color[cIdx + 2] = v;
        fb.color[cIdx + 3] = 255;
    }
}

Vec3 computeSurfaceNormal(const Mesh& mesh, const Material* mat, const Vec3& interpNormal,
                          const Vec3& interpTangent, float bitangentSign, float u, float v,
                          const RenderConfig& cfg) {
    Vec3 N = interpNormal.normalized();
    if (N.lengthSq() < 1e-8f) {
        N = {0.0f, 0.0f, 1.0f};
    }
    if (!cfg.enableNormalMap || !mat || mat->normalTex < 0) {
        return N;
    }
    const Texture& nTex = mesh.textures[mat->normalTex];
    if (nTex.empty()) {
        return N;
    }
    Vec3 tNorm = nTex.sampleNormalTangent(u, v, cfg.filter, cfg.flipV);
    Vec3 T = interpTangent - N * dot(N, interpTangent);
    if (T.lengthSq() < 1e-8f) {
        return N;
    }
    T = T.normalized();
    Vec3 B = cross(N, T) * bitangentSign;
    Vec3 worldN = (T * tNorm.x + B * tNorm.y + N * tNorm.z).normalized();
    return (worldN.lengthSq() > 1e-8f) ? worldN : N;
}

Vec3 shadeFragment(const Mesh& mesh, const Material* mat, const Vec3& worldPos, const Vec3& N,
                   const Vec2& uv, const Camera& cam, const RenderConfig& cfg) {
    switch (cfg.mode) {
        case RenderMode::Normal:
            return N * 0.5f + Vec3{0.5f, 0.5f, 0.5f};

        case RenderMode::UV: {
            float fu = uv.x - std::floor(uv.x);
            float fv = uv.y - std::floor(uv.y);
            return {fu, fv, 0.15f};
        }

        case RenderMode::UVChecker: {
            int cx = static_cast<int>(std::floor(uv.x * 16.0f));
            int cy = static_cast<int>(std::floor(uv.y * 16.0f));
            bool even = ((cx + cy) & 1) == 0;
            Vec3 base = even ? Vec3{0.92f, 0.92f, 0.94f} : Vec3{0.18f, 0.21f, 0.27f};
            float ndotl = std::max(0.0f, dot(N, cfg.lightDir));
            return base * (0.45f + 0.55f * ndotl);
        }

        case RenderMode::Shaded:
        case RenderMode::WireframeOverlay: {
            Vec3 albedo = mat ? mat->kd : Vec3{0.82f, 0.82f, 0.85f};
            if (mat && mat->diffuseTex >= 0) {
                albedo = albedo * mesh.textures[mat->diffuseTex].sampleRGB(uv.x, uv.y, cfg.filter, cfg.flipV);
            }

            float ao = 1.0f;
            if (mat && mat->aoTex >= 0) {
                ao = lerpf(0.35f, 1.0f,
                           mesh.textures[mat->aoTex].sampleRGB(uv.x, uv.y, cfg.filter, cfg.flipV).x);
            }

            float roughness = 0.45f;
            float metallic = 0.0f;
            Vec3 specColor = mat ? mat->ks : Vec3{0.35f, 0.35f, 0.35f};
            if (mat && mat->specularTex >= 0) {
                specColor = mesh.textures[mat->specularTex].sampleRGB(uv.x, uv.y, cfg.filter, cfg.flipV);
            }
            if (mat && mat->roughMetalTex >= 0) {
                // glTF metallicRoughness texture packing: G = roughness, B = metallic
                Vec3 rm = mesh.textures[mat->roughMetalTex].sampleRGB(uv.x, uv.y, cfg.filter, cfg.flipV);
                roughness = clampf(rm.y, 0.08f, 1.0f);
                metallic = clampf(rm.z, 0.0f, 1.0f);
                specColor = lerp(Vec3{0.45f, 0.45f, 0.45f}, albedo, metallic) *
                            (0.35f + 0.85f * (1.0f - roughness));
            }

            float shininess = (cfg.shininessOverride > 0.0f)
                                  ? cfg.shininessOverride
                                  : ((mat && mat->roughMetalTex >= 0)
                                         ? clampf(4.0f + 140.0f * std::pow(1.0f - roughness, 2.0f),
                                                  2.0f, 256.0f)
                                         : (mat ? clampf(mat->shininess, 2.0f, 256.0f) : 32.0f));

            Vec3 diffuseBase = albedo * (1.0f - 0.55f * metallic);

            Vec3 L = cfg.lightDir.normalized();
            Vec3 V = (cam.eye - worldPos).normalized();
            Vec3 H = (L + V).normalized();

            float nDotL = std::max(0.0f, dot(N, L));
            float nDotH = std::max(0.0f, dot(N, H));
            float specTerm = (nDotL > 0.0f) ? std::pow(nDotH, shininess) : 0.0f;

            Vec3 fillL = cfg.fillLightDir.normalized();
            float fillDiff = std::max(0.0f, dot(N, fillL)) * cfg.fillIntensity;

            Vec3 emissive{0.0f, 0.0f, 0.0f};
            if (mat && mat->emissiveTex >= 0) {
                emissive = mesh.textures[mat->emissiveTex].sampleRGB(uv.x, uv.y, cfg.filter, cfg.flipV);
            } else if (mat) {
                emissive = mat->ke;
            }

            Vec3 color = diffuseBase * (cfg.ambientStrength * ao) +
                         cfg.lightColor * (diffuseBase * nDotL + specColor * (cfg.specularStrength * specTerm)) +
                         diffuseBase * (fillDiff * ao) +
                         emissive * 1.15f;
            return clamp(color, 0.0f, 1.0f);
        }

        case RenderMode::Wireframe:
        case RenderMode::Depth:
            return {1.0f, 1.0f, 1.0f};
    }
    return {1.0f, 1.0f, 1.0f};
}

}  // namespace

void Renderer::render(const Mesh& mesh, const Camera& cam, const Mat4& model,
                      const RenderConfig& cfg, Framebuffer& outFb, RenderStats* outStats) {
    auto tStart = std::chrono::steady_clock::now();

    const int ssaa = (cfg.ssaa >= 2) ? 2 : 1;
    const int renderW = std::max(1, cfg.width) * ssaa;
    const int renderH = std::max(1, cfg.height) * ssaa;

    Framebuffer workFb;
    workFb.resize(renderW, renderH);
    workFb.clear(cfg.bgR, cfg.bgG, cfg.bgB, 255);

    RenderStats stats;
    stats.inputTriangles = static_cast<int>(mesh.triangles.size());

    const float aspect = static_cast<float>(renderW) / static_cast<float>(renderH);
    const Mat4 vp = cam.projMatrix(aspect) * cam.viewMatrix();
    const Mat4 mvp = vp * model;
    const Mat3 normMat = normalMatrix(model);

    std::vector<ScreenEdge> collectedEdges;
    if (cfg.mode == RenderMode::Wireframe || cfg.mode == RenderMode::WireframeOverlay) {
        collectedEdges.reserve(mesh.triangles.size() * 3);
    }

    for (const Triangle& tri : mesh.triangles) {
        ClipVertex cv[3];
        for (int k = 0; k < 3; ++k) {
            const Vertex& src = mesh.vertices[tri.idx[k]];
            Vec4 wp = model * Vec4(src.pos, 1.0f);
            cv[k].clip = mvp * Vec4(src.pos, 1.0f);
            cv[k].worldPos = wp.xyz();
            cv[k].worldNormal = (normMat * src.normal).normalized();
            cv[k].worldTangent = (normMat * src.tangent).normalized();
            cv[k].uv = src.uv;
            cv[k].bitangentSign = src.bitangentSign;
        }

        std::vector<ClipVertex> clipped = clipTriangleHomogeneous(cv[0], cv[1], cv[2]);
        if (clipped.size() < 3) {
            continue;
        }
        int fanCount = static_cast<int>(clipped.size()) - 2;
        stats.clippedGeneratedTriangles += fanCount;

        const Material* mat = (tri.materialIdx >= 0 &&
                               tri.materialIdx < static_cast<int>(mesh.materials.size()))
                                  ? &mesh.materials[tri.materialIdx]
                                  : nullptr;

        for (int fi = 0; fi < fanCount; ++fi) {
            ScreenVertex sv0 = toScreenVertex(clipped[0], renderW, renderH);
            ScreenVertex sv1 = toScreenVertex(clipped[fi + 1], renderW, renderH);
            ScreenVertex sv2 = toScreenVertex(clipped[fi + 2], renderW, renderH);

            const Vec3& p0 = sv0.screenPos;
            const Vec3& p1 = sv1.screenPos;
            const Vec3& p2 = sv2.screenPos;

            float area = edgeCCW(p0, p1, p2.x, p2.y);
            if (std::fabs(area) < 1e-6f) {
                continue;
            }
            if (cfg.backfaceCull && area <= 0.0f) {
                ++stats.culledTriangles;
                continue;
            }

            ++stats.rasterizedTriangles;

            if (cfg.mode == RenderMode::Wireframe || cfg.mode == RenderMode::WireframeOverlay) {
                collectedEdges.push_back({p0, p1});
                collectedEdges.push_back({p1, p2});
                collectedEdges.push_back({p2, p0});
            }

            // If backfaceCull is off in pure Wireframe, we only skip fill if z-buffer is off
            if (cfg.mode == RenderMode::Wireframe && !cfg.enableZBuffer) {
                continue;
            }

            int minX = std::max(0, static_cast<int>(std::floor(std::min({p0.x, p1.x, p2.x}))));
            int maxX = std::min(renderW - 1, static_cast<int>(std::floor(std::max({p0.x, p1.x, p2.x}))));
            int minY = std::max(0, static_cast<int>(std::floor(std::min({p0.y, p1.y, p2.y}))));
            int maxY = std::min(renderH - 1, static_cast<int>(std::floor(std::max({p0.y, p1.y, p2.y}))));
            if (minX > maxX || minY > maxY) {
                continue;
            }

            const float invArea = 1.0f / area;

            for (int py = minY; py <= maxY; ++py) {
                float sy = static_cast<float>(py) + 0.5f;
                for (int px = minX; px <= maxX; ++px) {
                    float sx = static_cast<float>(px) + 0.5f;
                    float b0 = edgeCCW(p1, p2, sx, sy) * invArea;
                    if (b0 < -1e-5f) continue;
                    float b1 = edgeCCW(p2, p0, sx, sy) * invArea;
                    if (b1 < -1e-5f) continue;
                    float b2 = 1.0f - b0 - b1;
                    if (b2 < -1e-5f) continue;

                    ++stats.fragmentsTested;

                    float z = b0 * p0.z + b1 * p1.z + b2 * p2.z;
                    if (z < 0.0f || z > 1.0f) {
                        continue;
                    }

                    size_t idx = static_cast<size_t>(py) * renderW + px;
                    if (cfg.mode == RenderMode::Wireframe) {
                        // Fill occlusion depth buffer only (slight push-back so edges win cleanly)
                        float zBias = std::min(1.0f, z + 3e-4f);
                        if (zBias < workFb.depth[idx]) {
                            workFb.depth[idx] = zBias;
                        }
                        continue;
                    }

                    if (cfg.enableZBuffer) {
                        if (z >= workFb.depth[idx]) {
                            continue;
                        }
                        workFb.depth[idx] = z;
                    }

                    ++stats.fragmentsShaded;

                    if (cfg.mode == RenderMode::Depth) {
                        continue;
                    }

                    float w0, w1, w2;
                    if (cfg.perspectiveCorrect) {
                        float denom = b0 * sv0.invW + b1 * sv1.invW + b2 * sv2.invW;
                        if (denom <= 1e-10f) {
                            continue;
                        }
                        float invDenom = 1.0f / denom;
                        w0 = b0 * sv0.invW * invDenom;
                        w1 = b1 * sv1.invW * invDenom;
                        w2 = 1.0f - w0 - w1;
                    } else {
                        w0 = b0;
                        w1 = b1;
                        w2 = b2;
                    }

                    Vec2 uv = sv0.uv * w0 + sv1.uv * w1 + sv2.uv * w2;
                    Vec3 worldPos = sv0.worldPos * w0 + sv1.worldPos * w1 + sv2.worldPos * w2;
                    Vec3 interpN = sv0.worldNormal * w0 + sv1.worldNormal * w1 + sv2.worldNormal * w2;
                    Vec3 interpT = sv0.worldTangent * w0 + sv1.worldTangent * w1 + sv2.worldTangent * w2;

                    Vec3 N = computeSurfaceNormal(mesh, mat, interpN, interpT, sv0.bitangentSign,
                                                  uv.x, uv.y, cfg);
                    Vec3 rgb = shadeFragment(mesh, mat, worldPos, N, uv, cam, cfg);
                    workFb.setPixel(px, py, rgb);
                }
            }
        }
    }

    if (cfg.mode == RenderMode::Depth) {
        shadeDepthBuffer(workFb, cam);
    } else if (cfg.mode == RenderMode::Wireframe) {
        for (const ScreenEdge& e : collectedEdges) {
            drawDepthTestedLine(workFb, e.p0, e.p1, cfg, 6e-4f, false);
        }
    } else if (cfg.mode == RenderMode::WireframeOverlay) {
        for (const ScreenEdge& e : collectedEdges) {
            drawDepthTestedLine(workFb, e.p0, e.p1, cfg, 5e-4f, true);
        }
    }

    if (ssaa == 2) {
        outFb = workFb.downsample2x2();
    } else {
        outFb = std::move(workFb);
    }

    auto tEnd = std::chrono::steady_clock::now();
    stats.renderTimeMs =
        std::chrono::duration<double, std::milli>(tEnd - tStart).count();

    if (outStats) {
        *outStats = stats;
    }
}

}  // namespace tr
