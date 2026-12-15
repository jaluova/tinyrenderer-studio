#include "core/synthetic.h"

namespace tr {

Mesh createPerspectiveRampMesh() {
    Mesh m;
    Texture checker;
    checker.createCheckerboard(256, 8, true);
    m.textures.push_back(std::move(checker));

    Material mat;
    mat.name = "checker_ramp";
    mat.kd = {1.0f, 1.0f, 1.0f};
    mat.ks = {0.15f, 0.15f, 0.15f};
    mat.shininess = 16.0f;
    mat.diffuseTex = 0;
    m.materials.push_back(mat);

    // Long tilted plane: front at z=+1.5, y=-0.65; far at z=-7.5, y=+0.85
    Vec3 n = Vec3{0.0f, 9.0f, 1.5f}.normalized();
    m.vertices = {
        {{-1.35f, -0.65f,  1.5f}, n, {0.0f, 0.0f}, {1.0f, 0.0f, 0.0f}, 1.0f},
        {{ 1.35f, -0.65f,  1.5f}, n, {3.0f, 0.0f}, {1.0f, 0.0f, 0.0f}, 1.0f},
        {{ 1.35f,  0.85f, -7.5f}, n, {3.0f, 9.0f}, {1.0f, 0.0f, 0.0f}, 1.0f},
        {{-1.35f,  0.85f, -7.5f}, n, {0.0f, 9.0f}, {1.0f, 0.0f, 0.0f}, 1.0f},
    };
    m.triangles = {
        {{0, 1, 2}, 0},
        {{0, 2, 3}, 0},
    };
    m.hasNormals = true;
    m.hasUVs = true;
    m.rawPosCount = 4;
    m.rawUvCount = 4;
    m.rawNormCount = 1;
    m.computeBounds();
    return m;
}

Mesh createZBufferCrossMesh() {
    Mesh m;

    Material coral;
    coral.name = "slab_coral";
    coral.kd = {0.95f, 0.36f, 0.24f};
    coral.ks = {0.35f, 0.35f, 0.35f};
    coral.shininess = 32.0f;
    m.materials.push_back(coral);

    Material cyan;
    cyan.name = "slab_cyan";
    cyan.kd = {0.16f, 0.72f, 0.94f};
    cyan.ks = {0.35f, 0.35f, 0.35f};
    cyan.shininess = 32.0f;
    m.materials.push_back(cyan);

    auto addQuad = [&](const Vec3& a, const Vec3& b, const Vec3& c, const Vec3& d, int matIdx) {
        Vec3 n = cross(b - a, c - a).normalized();
        int base = static_cast<int>(m.vertices.size());
        m.vertices.push_back({a, n, {0.0f, 0.0f}, {1.0f, 0.0f, 0.0f}, 1.0f});
        m.vertices.push_back({b, n, {1.0f, 0.0f}, {1.0f, 0.0f, 0.0f}, 1.0f});
        m.vertices.push_back({c, n, {1.0f, 1.0f}, {1.0f, 0.0f, 0.0f}, 1.0f});
        m.vertices.push_back({d, n, {0.0f, 1.0f}, {1.0f, 0.0f, 0.0f}, 1.0f});
        m.triangles.push_back({{base + 0, base + 1, base + 2}, matIdx});
        m.triangles.push_back({{base + 0, base + 2, base + 3}, matIdx});
    };

    // Slab A: tilted from front-left to back-right
    addQuad({-1.0f, -0.75f,  0.75f},
            { 1.0f, -0.75f, -0.75f},
            { 1.0f,  0.75f, -0.75f},
            {-1.0f,  0.75f,  0.75f}, 0);

    // Slab B: tilted from back-left to front-right, slicing through Slab A
    addQuad({-1.0f, -0.75f, -0.75f},
            { 1.0f, -0.75f,  0.75f},
            { 1.0f,  0.75f,  0.75f},
            {-1.0f,  0.75f, -0.75f}, 1);

    m.hasNormals = true;
    m.hasUVs = true;
    m.rawPosCount = static_cast<int>(m.vertices.size());
    m.computeTangents();
    m.computeBounds();
    return m;
}

Mesh createNearClipMesh() {
    Mesh m;
    Texture checker;
    checker.createCheckerboard(256, 8, true);
    m.textures.push_back(std::move(checker));

    Material mat;
    mat.name = "clip_tunnel";
    mat.kd = {1.0f, 1.0f, 1.0f};
    mat.ks = {0.2f, 0.2f, 0.2f};
    mat.diffuseTex = 0;
    m.materials.push_back(mat);

    auto addQuad = [&](const Vec3& a, const Vec3& b, const Vec3& c, const Vec3& d,
                       float uScale, float vScale) {
        Vec3 n = cross(b - a, c - a).normalized();
        int base = static_cast<int>(m.vertices.size());
        m.vertices.push_back({a, n, {0.0f, 0.0f}, {1.0f, 0.0f, 0.0f}, 1.0f});
        m.vertices.push_back({b, n, {uScale, 0.0f}, {1.0f, 0.0f, 0.0f}, 1.0f});
        m.vertices.push_back({c, n, {uScale, vScale}, {1.0f, 0.0f, 0.0f}, 1.0f});
        m.vertices.push_back({d, n, {0.0f, vScale}, {1.0f, 0.0f, 0.0f}, 1.0f});
        m.triangles.push_back({{base + 0, base + 1, base + 2}, 0});
        m.triangles.push_back({{base + 0, base + 2, base + 3}, 0});
    };

    // Tunnel extends from z=+2.0 (behind eye at z=1.2!) down to z=-4.0
    // Floor
    addQuad({-1.1f, -0.8f,  2.0f}, { 1.1f, -0.8f,  2.0f},
            { 1.1f, -0.8f, -4.0f}, {-1.1f, -0.8f, -4.0f}, 2.0f, 6.0f);
    // Ceiling
    addQuad({ 1.1f,  0.8f,  2.0f}, {-1.1f,  0.8f,  2.0f},
            {-1.1f,  0.8f, -4.0f}, { 1.1f,  0.8f, -4.0f}, 2.0f, 6.0f);
    // Left wall
    addQuad({-1.1f,  0.8f,  2.0f}, {-1.1f, -0.8f,  2.0f},
            {-1.1f, -0.8f, -4.0f}, {-1.1f,  0.8f, -4.0f}, 1.5f, 6.0f);
    // Right wall
    addQuad({ 1.1f, -0.8f,  2.0f}, { 1.1f,  0.8f,  2.0f},
            { 1.1f,  0.8f, -4.0f}, { 1.1f, -0.8f, -4.0f}, 1.5f, 6.0f);
    // Back cap
    addQuad({-1.1f, -0.8f, -4.0f}, { 1.1f, -0.8f, -4.0f},
            { 1.1f,  0.8f, -4.0f}, {-1.1f,  0.8f, -4.0f}, 2.0f, 1.5f);

    m.hasNormals = true;
    m.hasUVs = true;
    m.rawPosCount = static_cast<int>(m.vertices.size());
    m.computeTangents();
    m.computeBounds();
    return m;
}

}  // namespace tr
