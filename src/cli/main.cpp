#include <cstdlib>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <string>

#include "core/camera.h"
#include "core/image.h"
#include "core/math.h"
#include "core/mesh.h"
#include "core/renderer.h"
#include "core/synthetic.h"

namespace {

void printHelp(const char* prog) {
    std::cout << "Usage: " << prog << " [options]\n"
              << "Input (pick one):\n"
              << "  --model <path.obj>            Load Wavefront OBJ mesh (+ MTL & textures)\n"
              << "  --scene <ramp|zbuffer|clip>   Use built-in synthetic verification scene\n"
              << "Output:\n"
              << "  --out <path.png>              Output PNG path (default: out.png)\n"
              << "  --width <px>                  Framebuffer width (default: 800)\n"
              << "  --height <px>                 Framebuffer height (default: 800)\n"
              << "  --mode <mode>                 shaded | wireframe | wireframe_overlay | normal |\n"
              << "                                uv | uv_checker | depth (default: shaded)\n"
              << "Camera & Model Transform:\n"
              << "  --orbit <yaw,pitch,dist>      Orbit camera around target (deg,deg,dist)\n"
              << "  --eye <x,y,z>                 Camera eye position\n"
              << "  --target <x,y,z>              Camera look-at target (default: 0,0,0)\n"
              << "  --up <x,y,z>                  Camera up vector (default: 0,1,0)\n"
              << "  --fov <deg>                   Vertical FOV degrees (default: 45)\n"
              << "  --near <z>                    Near clip plane (default: 0.1)\n"
              << "  --far <z>                     Far clip plane (default: 100)\n"
              << "  --rotate-x <deg>              Model X rotation in degrees\n"
              << "  --rotate-y <deg>              Model Y rotation in degrees\n"
              << "  --rotate-z <deg>              Model Z rotation in degrees\n"
              << "Lighting & Shading:\n"
              << "  --light <x,y,z>               Key light direction vector\n"
              << "  --ambient <f>                 Ambient factor (default: 0.24)\n"
              << "  --specular <f>                Specular strength (default: 0.50)\n"
              << "  --shininess <f>               Override material shininess\n"
              << "  --fill <f>                    Fill light intensity (default: 0.28)\n"
              << "  --bg <r,g,b>                  Background RGB 0-255 (default: 24,28,36)\n"
              << "Quality & Debug Ablations:\n"
              << "  --filter <nearest|bilinear>   Texture filter (default: bilinear)\n"
              << "  --ssaa <1|2>                  Supersampling factor (default: 1)\n"
              << "  --no-perspective-correct      Use screen-space affine interpolation (bug demo)\n"
              << "  --no-zbuffer                  Disable depth testing (painter overwrite bug demo)\n"
              << "  --no-normal-map               Ignore tangent-space normal maps\n"
              << "  --no-cull                     Disable backface culling\n"
              << "  --flip-v                      Flip texture V (1 - v, default: on)\n"
              << "  --no-flip-v                   Do not flip texture V (UV mismatch demo)\n"
              << "  --help                        Show this help message\n";
}

bool parseVec3(const std::string& s, tr::Vec3& out) {
    std::string clean = s;
    for (char& c : clean) {
        if (c == ',') c = ' ';
    }
    std::istringstream iss(clean);
    return static_cast<bool>(iss >> out.x >> out.y >> out.z);
}

bool parseRGB(const std::string& s, uint8_t& r, uint8_t& g, uint8_t& b) {
    tr::Vec3 v;
    if (!parseVec3(s, v)) return false;
    r = static_cast<uint8_t>(tr::clampf(v.x, 0.0f, 255.0f));
    g = static_cast<uint8_t>(tr::clampf(v.y, 0.0f, 255.0f));
    b = static_cast<uint8_t>(tr::clampf(v.z, 0.0f, 255.0f));
    return true;
}

bool parseMode(const std::string& s, tr::RenderMode& out) {
    if (s == "shaded") out = tr::RenderMode::Shaded;
    else if (s == "wireframe") out = tr::RenderMode::Wireframe;
    else if (s == "wireframe_overlay") out = tr::RenderMode::WireframeOverlay;
    else if (s == "normal") out = tr::RenderMode::Normal;
    else if (s == "uv") out = tr::RenderMode::UV;
    else if (s == "uv_checker") out = tr::RenderMode::UVChecker;
    else if (s == "depth") out = tr::RenderMode::Depth;
    else return false;
    return true;
}

}  // namespace

int main(int argc, char** argv) {
    std::string modelPath;
    std::string sceneName;
    std::string outPath = "out.png";

    tr::RenderConfig cfg;
    tr::Camera cam;
    bool hasOrbit = false;
    bool hasEye = false;
    tr::Vec3 orbitParams{0.0f, 0.0f, 3.0f};
    float rotXDeg = 0.0f, rotYDeg = 0.0f, rotZDeg = 0.0f;

    for (int i = 1; i < argc; ++i) {
        std::string arg = argv[i];
        auto needVal = [&](const char* flag) -> std::string {
            if (i + 1 >= argc) {
                std::cerr << "Missing value for " << flag << "\n";
                std::exit(1);
            }
            return argv[++i];
        };

        if (arg == "--help" || arg == "-h") {
            printHelp(argv[0]);
            return 0;
        } else if (arg == "--model") {
            modelPath = needVal("--model");
        } else if (arg == "--scene") {
            sceneName = needVal("--scene");
        } else if (arg == "--out") {
            outPath = needVal("--out");
        } else if (arg == "--width") {
            cfg.width = std::stoi(needVal("--width"));
        } else if (arg == "--height") {
            cfg.height = std::stoi(needVal("--height"));
        } else if (arg == "--mode") {
            std::string val = needVal("--mode");
            if (!parseMode(val, cfg.mode)) {
                std::cerr << "Unknown mode: " << val << "\n";
                return 1;
            }
        } else if (arg == "--orbit") {
            if (!parseVec3(needVal("--orbit"), orbitParams)) {
                std::cerr << "Invalid --orbit format, expected yaw,pitch,dist\n";
                return 1;
            }
            hasOrbit = true;
        } else if (arg == "--eye") {
            if (!parseVec3(needVal("--eye"), cam.eye)) {
                std::cerr << "Invalid --eye format\n";
                return 1;
            }
            hasEye = true;
        } else if (arg == "--target") {
            if (!parseVec3(needVal("--target"), cam.target)) {
                std::cerr << "Invalid --target format\n";
                return 1;
            }
        } else if (arg == "--up") {
            if (!parseVec3(needVal("--up"), cam.up)) {
                std::cerr << "Invalid --up format\n";
                return 1;
            }
        } else if (arg == "--fov") {
            cam.fovYDeg = std::stof(needVal("--fov"));
        } else if (arg == "--near") {
            cam.nearZ = std::stof(needVal("--near"));
        } else if (arg == "--far") {
            cam.farZ = std::stof(needVal("--far"));
        } else if (arg == "--rotate-x") {
            rotXDeg = std::stof(needVal("--rotate-x"));
        } else if (arg == "--rotate-y") {
            rotYDeg = std::stof(needVal("--rotate-y"));
        } else if (arg == "--rotate-z") {
            rotZDeg = std::stof(needVal("--rotate-z"));
        } else if (arg == "--light") {
            tr::Vec3 l;
            if (!parseVec3(needVal("--light"), l)) {
                std::cerr << "Invalid --light format\n";
                return 1;
            }
            cfg.lightDir = l.normalized();
        } else if (arg == "--ambient") {
            cfg.ambientStrength = std::stof(needVal("--ambient"));
        } else if (arg == "--specular") {
            cfg.specularStrength = std::stof(needVal("--specular"));
        } else if (arg == "--shininess") {
            cfg.shininessOverride = std::stof(needVal("--shininess"));
        } else if (arg == "--fill") {
            cfg.fillIntensity = std::stof(needVal("--fill"));
        } else if (arg == "--bg") {
            if (!parseRGB(needVal("--bg"), cfg.bgR, cfg.bgG, cfg.bgB)) {
                std::cerr << "Invalid --bg format\n";
                return 1;
            }
        } else if (arg == "--filter") {
            std::string f = needVal("--filter");
            if (f == "nearest") cfg.filter = tr::FilterMode::Nearest;
            else if (f == "bilinear") cfg.filter = tr::FilterMode::Bilinear;
            else {
                std::cerr << "Invalid --filter: " << f << "\n";
                return 1;
            }
        } else if (arg == "--ssaa") {
            cfg.ssaa = std::stoi(needVal("--ssaa"));
        } else if (arg == "--no-perspective-correct") {
            cfg.perspectiveCorrect = false;
        } else if (arg == "--no-zbuffer") {
            cfg.enableZBuffer = false;
        } else if (arg == "--no-normal-map") {
            cfg.enableNormalMap = false;
        } else if (arg == "--no-cull") {
            cfg.backfaceCull = false;
        } else if (arg == "--flip-v") {
            cfg.flipV = true;
        } else if (arg == "--no-flip-v") {
            cfg.flipV = false;
        } else {
            std::cerr << "Unknown argument: " << arg << "\n";
            printHelp(argv[0]);
            return 1;
        }
    }

    if (modelPath.empty() && sceneName.empty()) {
        std::cerr << "Error: must specify either --model <obj> or --scene <ramp|zbuffer|clip>\n";
        return 1;
    }

    tr::Mesh mesh;
    std::string sourceLabel;
    if (!modelPath.empty()) {
        std::string err;
        if (!mesh.loadOBJ(modelPath, &err)) {
            std::cerr << "Error loading model: " << err << "\n";
            return 1;
        }
        sourceLabel = modelPath;
    } else {
        if (sceneName == "ramp") mesh = tr::createPerspectiveRampMesh();
        else if (sceneName == "zbuffer") mesh = tr::createZBufferCrossMesh();
        else if (sceneName == "clip") mesh = tr::createNearClipMesh();
        else {
            std::cerr << "Unknown synthetic scene: " << sceneName << "\n";
            return 1;
        }
        sourceLabel = "synthetic:" + sceneName;
    }

    if (hasOrbit && !hasEye) {
        cam.setOrbit(orbitParams.x, orbitParams.y, orbitParams.z, cam.target);
    }

    tr::Mat4 model = tr::Mat4::rotateY(tr::degToRad(rotYDeg)) *
                     tr::Mat4::rotateX(tr::degToRad(rotXDeg)) *
                     tr::Mat4::rotateZ(tr::degToRad(rotZDeg));

    tr::Framebuffer fb;
    tr::RenderStats stats;
    tr::Renderer::render(mesh, cam, model, cfg, fb, &stats);

    if (!fb.savePNG(outPath)) {
        std::cerr << "Error writing PNG: " << outPath << "\n";
        return 1;
    }

    std::cout << std::fixed << std::setprecision(2)
              << "[TinyRenderer CLI] source=" << sourceLabel
              << " | out=" << outPath
              << " | res=" << cfg.width << "x" << cfg.height << " (SSAA " << cfg.ssaa << "x)"
              << " | mode=" << tr::renderModeName(cfg.mode)
              << " | verts=" << mesh.vertices.size()
              << " | tris_in=" << stats.inputTriangles
              << " | tris_clipped=" << stats.clippedGeneratedTriangles
              << " | tris_culled=" << stats.culledTriangles
              << " | tris_drawn=" << stats.rasterizedTriangles
              << " | frags_shaded=" << stats.fragmentsShaded
              << " | time_ms=" << stats.renderTimeMs << "\n";

    return 0;
}
