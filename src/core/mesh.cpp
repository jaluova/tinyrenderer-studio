#include "core/mesh.h"

#include <algorithm>
#include <cctype>
#include <cmath>
#include <fstream>
#include <sstream>
#include <unordered_map>

namespace tr {

namespace {

inline std::string trim(const std::string& s) {
    size_t start = 0;
    while (start < s.size() && std::isspace(static_cast<unsigned char>(s[start]))) {
        ++start;
    }
    size_t end = s.size();
    while (end > start && std::isspace(static_cast<unsigned char>(s[end - 1]))) {
        --end;
    }
    return s.substr(start, end - start);
}

inline std::string toLower(std::string s) {
    for (char& ch : s) {
        ch = static_cast<char>(std::tolower(static_cast<unsigned char>(ch)));
    }
    return s;
}

inline std::string parentDir(const std::string& path) {
    size_t pos = path.find_last_of("/\\");
    if (pos == std::string::npos) {
        return "";
    }
    return path.substr(0, pos + 1);
}

inline std::string joinPath(const std::string& dir, const std::string& file) {
    if (file.empty()) {
        return "";
    }
    if (!file.empty() && (file[0] == '/' || (file.size() > 1 && file[1] == ':'))) {
        return file;
    }
    return dir + file;
}

std::string extractMtlTexturePath(const std::string& rest) {
    std::istringstream iss(rest);
    std::vector<std::string> tokens;
    std::string tok;
    while (iss >> tok) {
        tokens.push_back(tok);
    }
    if (tokens.empty()) {
        return "";
    }
    // Skip known MTL map option switches such as -bm 1.0, -s 1 1 1, -o 0 0 0, -clamp on
    for (size_t i = 0; i < tokens.size();) {
        if (tokens[i] == "-bm" || tokens[i] == "-boost" || tokens[i] == "-clamp" ||
            tokens[i] == "-blendu" || tokens[i] == "-blendv" || tokens[i] == "-imfchan" ||
            tokens[i] == "-texres") {
            i += 2;
        } else if (tokens[i] == "-mm") {
            i += 3;
        } else if (tokens[i] == "-s" || tokens[i] == "-o" || tokens[i] == "-t") {
            i += 4;
        } else {
            // Join any remaining tokens in case filename contained spaces
            std::string path = tokens[i];
            for (size_t j = i + 1; j < tokens.size(); ++j) {
                path += " " + tokens[j];
            }
            return path;
        }
    }
    return tokens.back();
}

int loadOrReuseTexture(const std::string& resolvedPath, Mesh& mesh,
                       std::unordered_map<std::string, int>& texCache) {
    if (resolvedPath.empty()) {
        return -1;
    }
    auto it = texCache.find(resolvedPath);
    if (it != texCache.end()) {
        return it->second;
    }
    Texture tex;
    if (!tex.loadFromFile(resolvedPath)) {
        return -1;
    }
    int idx = static_cast<int>(mesh.textures.size());
    mesh.textures.push_back(std::move(tex));
    texCache[resolvedPath] = idx;
    return idx;
}

void parseMTL(const std::string& mtlPath, Mesh& mesh,
              std::unordered_map<std::string, int>& matNameToIdx,
              std::unordered_map<std::string, int>& texCache) {
    std::ifstream in(mtlPath);
    if (!in.is_open()) {
        return;
    }
    std::string mtlDir = parentDir(mtlPath);
    int curMat = -1;
    std::string line;
    while (std::getline(in, line)) {
        line = trim(line);
        if (line.empty() || line[0] == '#') {
            continue;
        }
        std::istringstream iss(line);
        std::string key;
        iss >> key;
        std::string lowKey = toLower(key);
        if (lowKey == "newmtl") {
            std::string name;
            std::getline(iss, name);
            name = trim(name);
            Material m;
            m.name = name;
            curMat = static_cast<int>(mesh.materials.size());
            mesh.materials.push_back(m);
            matNameToIdx[name] = curMat;
        } else if (curMat >= 0) {
            Material& m = mesh.materials[curMat];
            if (lowKey == "ka") {
                iss >> m.ka.x >> m.ka.y >> m.ka.z;
            } else if (lowKey == "kd") {
                iss >> m.kd.x >> m.kd.y >> m.kd.z;
            } else if (lowKey == "ks") {
                iss >> m.ks.x >> m.ks.y >> m.ks.z;
            } else if (lowKey == "ke") {
                iss >> m.ke.x >> m.ke.y >> m.ke.z;
            } else if (lowKey == "ns") {
                iss >> m.shininess;
            } else if (lowKey == "map_kd") {
                std::string rest;
                std::getline(iss, rest);
                std::string p = extractMtlTexturePath(rest);
                m.diffuseTex = loadOrReuseTexture(joinPath(mtlDir, p), mesh, texCache);
            } else if (lowKey == "map_bump" || lowKey == "bump" || lowKey == "norm") {
                std::string rest;
                std::getline(iss, rest);
                std::string p = extractMtlTexturePath(rest);
                m.normalTex = loadOrReuseTexture(joinPath(mtlDir, p), mesh, texCache);
            } else if (lowKey == "map_ks") {
                std::string rest;
                std::getline(iss, rest);
                std::string p = extractMtlTexturePath(rest);
                m.specularTex = loadOrReuseTexture(joinPath(mtlDir, p), mesh, texCache);
            } else if (lowKey == "map_ke") {
                std::string rest;
                std::getline(iss, rest);
                std::string p = extractMtlTexturePath(rest);
                m.emissiveTex = loadOrReuseTexture(joinPath(mtlDir, p), mesh, texCache);
            } else if (lowKey == "map_ao" || lowKey == "map_ka") {
                std::string rest;
                std::getline(iss, rest);
                std::string p = extractMtlTexturePath(rest);
                m.aoTex = loadOrReuseTexture(joinPath(mtlDir, p), mesh, texCache);
            } else if (lowKey == "map_pr" || lowKey == "map_pm") {
                std::string rest;
                std::getline(iss, rest);
                std::string p = extractMtlTexturePath(rest);
                m.roughMetalTex = loadOrReuseTexture(joinPath(mtlDir, p), mesh, texCache);
            }
        }
    }
}

struct TripletKey {
    int v = -1;
    int vt = -1;
    int vn = -1;
    bool operator==(const TripletKey& o) const { return v == o.v && vt == o.vt && vn == o.vn; }
};

struct TripletHash {
    size_t operator()(const TripletKey& k) const {
        size_t h = static_cast<size_t>(k.v) * 73856093u;
        h ^= static_cast<size_t>(k.vt + 1) * 19349663u;
        h ^= static_cast<size_t>(k.vn + 1) * 83492791u;
        return h;
    }
};

inline int resolveObjIndex(int rawIdx, int count) {
    if (rawIdx > 0) {
        return rawIdx - 1;
    }
    if (rawIdx < 0) {
        return count + rawIdx;
    }
    return -1;
}

bool parseFaceVertex(const std::string& token, int& outV, int& outVt, int& outVn,
                     int posCount, int uvCount, int normCount) {
    outV = outVt = outVn = -1;
    size_t s1 = token.find('/');
    if (s1 == std::string::npos) {
        outV = resolveObjIndex(std::stoi(token), posCount);
        return outV >= 0 && outV < posCount;
    }
    std::string pStr = token.substr(0, s1);
    if (!pStr.empty()) {
        outV = resolveObjIndex(std::stoi(pStr), posCount);
    }
    size_t s2 = token.find('/', s1 + 1);
    if (s2 == std::string::npos) {
        std::string tStr = token.substr(s1 + 1);
        if (!tStr.empty()) {
            outVt = resolveObjIndex(std::stoi(tStr), uvCount);
        }
    } else {
        std::string tStr = token.substr(s1 + 1, s2 - s1 - 1);
        std::string nStr = token.substr(s2 + 1);
        if (!tStr.empty()) {
            outVt = resolveObjIndex(std::stoi(tStr), uvCount);
        }
        if (!nStr.empty()) {
            outVn = resolveObjIndex(std::stoi(nStr), normCount);
        }
    }
    if (outVt < 0 || outVt >= uvCount) {
        outVt = -1;
    }
    if (outVn < 0 || outVn >= normCount) {
        outVn = -1;
    }
    return outV >= 0 && outV < posCount;
}

Vec3 safeOrthogonalVector(const Vec3& n) {
    Vec3 axis = std::fabs(n.x) < 0.9f ? Vec3{1.0f, 0.0f, 0.0f} : Vec3{0.0f, 1.0f, 0.0f};
    return cross(axis, n).normalized();
}

}  // namespace

bool Mesh::loadOBJ(const std::string& objPath, std::string* errMsg) {
    std::ifstream in(objPath);
    if (!in.is_open()) {
        if (errMsg) {
            *errMsg = "Failed to open OBJ file: " + objPath;
        }
        return false;
    }

    vertices.clear();
    triangles.clear();
    materials.clear();
    textures.clear();

    std::vector<Vec3> positions;
    std::vector<Vec2> uvs;
    std::vector<Vec3> normals;

    std::unordered_map<std::string, int> matNameToIdx;
    std::unordered_map<std::string, int> texCache;
    std::unordered_map<TripletKey, int, TripletHash> vertexCache;

    std::string objDir = parentDir(objPath);
    int curMat = -1;
    bool allFacesHadNormals = true;
    bool anyFaceSeen = false;

    std::string line;
    while (std::getline(in, line)) {
        line = trim(line);
        if (line.empty() || line[0] == '#') {
            continue;
        }
        std::istringstream iss(line);
        std::string cmd;
        iss >> cmd;
        if (cmd == "v") {
            Vec3 p;
            if (iss >> p.x >> p.y >> p.z) {
                positions.push_back(p);
            }
        } else if (cmd == "vt") {
            Vec2 uv;
            if (iss >> uv.x >> uv.y) {
                uvs.push_back(uv);
            }
        } else if (cmd == "vn") {
            Vec3 n;
            if (iss >> n.x >> n.y >> n.z) {
                normals.push_back(n.normalized());
            }
        } else if (cmd == "mtllib") {
            std::string mtlRel;
            std::getline(iss, mtlRel);
            mtlRel = trim(mtlRel);
            if (!mtlRel.empty()) {
                parseMTL(joinPath(objDir, mtlRel), *this, matNameToIdx, texCache);
            }
        } else if (cmd == "usemtl") {
            std::string matName;
            std::getline(iss, matName);
            matName = trim(matName);
            auto it = matNameToIdx.find(matName);
            curMat = (it != matNameToIdx.end()) ? it->second : -1;
        } else if (cmd == "f") {
            std::vector<int> faceIndices;
            std::string tok;
            while (iss >> tok) {
                int vi, ti, ni;
                if (!parseFaceVertex(tok, vi, ti, ni,
                                     static_cast<int>(positions.size()),
                                     static_cast<int>(uvs.size()),
                                     static_cast<int>(normals.size()))) {
                    continue;
                }
                if (ni < 0) {
                    allFacesHadNormals = false;
                }
                TripletKey key{vi, ti, ni};
                auto it = vertexCache.find(key);
                int outIdx = -1;
                if (it != vertexCache.end()) {
                    outIdx = it->second;
                } else {
                    Vertex vtx;
                    vtx.pos = positions[vi];
                    if (ti >= 0) {
                        vtx.uv = uvs[ti];
                    }
                    if (ni >= 0) {
                        vtx.normal = normals[ni];
                    }
                    outIdx = static_cast<int>(vertices.size());
                    vertices.push_back(vtx);
                    vertexCache[key] = outIdx;
                }
                faceIndices.push_back(outIdx);
            }
            if (faceIndices.size() >= 3) {
                anyFaceSeen = true;
                for (size_t i = 1; i + 1 < faceIndices.size(); ++i) {
                    Triangle tri;
                    tri.idx[0] = faceIndices[0];
                    tri.idx[1] = faceIndices[i];
                    tri.idx[2] = faceIndices[i + 1];
                    tri.materialIdx = curMat;
                    triangles.push_back(tri);
                }
            }
        }
    }

    rawPosCount = static_cast<int>(positions.size());
    rawUvCount = static_cast<int>(uvs.size());
    rawNormCount = static_cast<int>(normals.size());
    hasNormals = anyFaceSeen && allFacesHadNormals && !normals.empty();
    hasUVs = !uvs.empty();

    if (triangles.empty() || vertices.empty()) {
        if (errMsg) {
            *errMsg = "OBJ file contains no renderable triangles: " + objPath;
        }
        return false;
    }

    if (!hasNormals) {
        computeSmoothNormals();
    }
    computeTangents();
    computeBounds();
    return true;
}

void Mesh::computeSmoothNormals() {
    std::vector<Vec3> accum(vertices.size(), Vec3{0.0f, 0.0f, 0.0f});
    for (const Triangle& tri : triangles) {
        const Vec3& p0 = vertices[tri.idx[0]].pos;
        const Vec3& p1 = vertices[tri.idx[1]].pos;
        const Vec3& p2 = vertices[tri.idx[2]].pos;
        Vec3 fn = cross(p1 - p0, p2 - p0);  // area-weighted (2x area)
        accum[tri.idx[0]] += fn;
        accum[tri.idx[1]] += fn;
        accum[tri.idx[2]] += fn;
    }
    for (size_t i = 0; i < vertices.size(); ++i) {
        if (!hasNormals || vertices[i].normal.lengthSq() < 1e-8f) {
            Vec3 n = accum[i].normalized();
            if (n.lengthSq() < 1e-8f) {
                n = {0.0f, 1.0f, 0.0f};
            }
            vertices[i].normal = n;
        }
    }
}

void Mesh::computeTangents() {
    std::vector<Vec3> tanAccum(vertices.size(), Vec3{0.0f, 0.0f, 0.0f});
    std::vector<Vec3> bitanAccum(vertices.size(), Vec3{0.0f, 0.0f, 0.0f});

    for (const Triangle& tri : triangles) {
        const Vertex& v0 = vertices[tri.idx[0]];
        const Vertex& v1 = vertices[tri.idx[1]];
        const Vertex& v2 = vertices[tri.idx[2]];

        Vec3 e1 = v1.pos - v0.pos;
        Vec3 e2 = v2.pos - v0.pos;
        Vec2 duv1 = v1.uv - v0.uv;
        Vec2 duv2 = v2.uv - v0.uv;

        float det = duv1.x * duv2.y - duv2.x * duv1.y;
        if (std::fabs(det) < 1e-8f) {
            continue;
        }
        float invDet = 1.0f / det;
        float triArea = cross(e1, e2).length();
        // Weight by triangle area while avoiding NaN from tiny UV determinants
        float weight = std::min(triArea, 100.0f);
        Vec3 t = (e1 * duv2.y - e2 * duv1.y) * (invDet * weight);
        Vec3 b = (e2 * duv1.x - e1 * duv2.x) * (invDet * weight);

        for (int k = 0; k < 3; ++k) {
            tanAccum[tri.idx[k]] += t;
            bitanAccum[tri.idx[k]] += b;
        }
    }

    for (size_t i = 0; i < vertices.size(); ++i) {
        Vec3 n = vertices[i].normal.normalized();
        if (n.lengthSq() < 1e-8f) {
            n = {0.0f, 1.0f, 0.0f};
        }
        vertices[i].normal = n;

        Vec3 t = tanAccum[i];
        t = t - n * dot(n, t);
        if (t.lengthSq() < 1e-8f) {
            vertices[i].tangent = safeOrthogonalVector(n);
            vertices[i].bitangentSign = 1.0f;
        } else {
            Vec3 tNorm = t.normalized();
            vertices[i].tangent = tNorm;
            float handedness = dot(cross(n, tNorm), bitanAccum[i]);
            vertices[i].bitangentSign = (handedness < 0.0f) ? -1.0f : 1.0f;
        }
    }
}

void Mesh::computeBounds() {
    if (vertices.empty()) {
        bboxMin = bboxMax = {0.0f, 0.0f, 0.0f};
        return;
    }
    bboxMin = bboxMax = vertices[0].pos;
    for (const Vertex& v : vertices) {
        bboxMin.x = std::min(bboxMin.x, v.pos.x);
        bboxMin.y = std::min(bboxMin.y, v.pos.y);
        bboxMin.z = std::min(bboxMin.z, v.pos.z);
        bboxMax.x = std::max(bboxMax.x, v.pos.x);
        bboxMax.y = std::max(bboxMax.y, v.pos.y);
        bboxMax.z = std::max(bboxMax.z, v.pos.z);
    }
}

}  // namespace tr
