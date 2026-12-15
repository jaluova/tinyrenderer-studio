#pragma once

#include <string>
#include <vector>

#include "core/image.h"
#include "core/math.h"

namespace tr {

struct Vertex {
    Vec3 pos;
    Vec3 normal;
    Vec2 uv;
    Vec3 tangent{1.0f, 0.0f, 0.0f};
    float bitangentSign = 1.0f;
};

struct Triangle {
    int idx[3] = {0, 0, 0};
    int materialIdx = -1;
};

struct Material {
    std::string name = "default";
    Vec3 ka{0.15f, 0.15f, 0.15f};
    Vec3 kd{0.8f, 0.8f, 0.8f};
    Vec3 ks{0.35f, 0.35f, 0.35f};
    Vec3 ke{0.0f, 0.0f, 0.0f};
    float shininess = 32.0f;

    int diffuseTex = -1;
    int normalTex = -1;
    int specularTex = -1;
    int emissiveTex = -1;
    int aoTex = -1;
    int roughMetalTex = -1;
};

struct Mesh {
    std::vector<Vertex> vertices;
    std::vector<Triangle> triangles;
    std::vector<Material> materials;
    std::vector<Texture> textures;

    Vec3 bboxMin{0.0f, 0.0f, 0.0f};
    Vec3 bboxMax{0.0f, 0.0f, 0.0f};
    int rawPosCount = 0;
    int rawUvCount = 0;
    int rawNormCount = 0;
    bool hasNormals = false;
    bool hasUVs = false;

    bool loadOBJ(const std::string& objPath, std::string* errMsg = nullptr);
    void computeSmoothNormals();
    void computeTangents();
    void computeBounds();
};

}  // namespace tr
