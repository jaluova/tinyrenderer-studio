#define SDL_MAIN_HANDLED
#if defined(__has_include)
#  if __has_include(<SDL.h>)
#    include <SDL.h>
#  else
#    include <SDL2/SDL.h>
#  endif
#else
#  include <SDL.h>
#endif

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdlib>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <string>
#include <vector>

#include "core/camera.h"
#include "core/image.h"
#include "core/math.h"
#include "core/mesh.h"
#include "core/renderer.h"
#include "core/synthetic.h"

namespace {

struct LightPreset {
    const char* name;
    tr::Vec3 dir;
    tr::Vec3 fillDir;
    float ambient;
    float specular;
    float fill;
};

const LightPreset kLightPresets[] = {
    {"Studio Key", tr::Vec3{0.6f, 0.7f, 0.8f}.normalized(), tr::Vec3{-0.7f, 0.25f, -0.45f}.normalized(), 0.24f, 0.50f, 0.28f},
    {"Rim Backlight", tr::Vec3{-0.7f, 0.4f, -0.6f}.normalized(), tr::Vec3{0.55f, 0.3f, 0.75f}.normalized(), 0.20f, 0.55f, 0.34f},
    {"Top Overhead", tr::Vec3{0.1f, 0.95f, 0.25f}.normalized(), tr::Vec3{-0.4f, -0.2f, 0.6f}.normalized(), 0.26f, 0.45f, 0.24f},
};
constexpr int kNumLightPresets = static_cast<int>(sizeof(kLightPresets) / sizeof(kLightPresets[0]));

struct CatalogEntry {
    std::string label;
    std::string objRelPath;     // non-empty for OBJ files
    std::string syntheticName;  // non-empty for built-in scenes
    float defaultYaw = 24.0f;
    float defaultPitch = 10.0f;
    float defaultDist = 2.75f;
    tr::Vec3 defaultTarget{0.0f, 0.0f, 0.0f};
    float defaultNearZ = 0.1f;
    tr::RenderMode defaultMode = tr::RenderMode::Shaded;
    bool defaultCull = true;
    bool autoFrameCustom = false;
};

bool fileExists(const std::string& path) {
    std::ifstream in(path);
    return in.good();
}

std::string resolveAssetPath(const std::string& p) {
    if (p.empty()) return "";
    if (fileExists(p)) return p;
    std::string up1 = "../" + p;
    if (fileExists(up1)) return up1;
    std::string up2 = "../../" + p;
    if (fileExists(up2)) return up2;
    return "";
}

std::vector<CatalogEntry> buildCatalog(const std::string& customModel, const std::string& customScene) {
    std::vector<CatalogEntry> list;

    if (!customModel.empty()) {
        std::string resolved = resolveAssetPath(customModel);
        list.push_back({
            "Custom: " + customModel,
            resolved.empty() ? customModel : resolved,
            "",
            24.0f, 10.0f, 2.75f, {0.0f, 0.0f, 0.0f}, 0.1f, tr::RenderMode::Shaded, true, true
        });
    }

    const CatalogEntry candidates[] = {
        {"Damaged Helmet (Original)", "assets/processed/damaged_helmet/model.obj", "",
         24.0f, 10.0f, 2.75f, {0.0f, 0.0f, 0.0f}, 0.1f, tr::RenderMode::Shaded, true, false},
        {"Helmet Remesh 1.9% Raw UV", "assets/processed/damaged_helmet_variants/helmet_remesh_matched_raw/model.obj", "",
         24.0f, 10.0f, 2.75f, {0.0f, 0.0f, 0.0f}, 0.1f, tr::RenderMode::Shaded, true, false},
        {"Helmet Remesh 1.9% UV Reproj", "assets/processed/damaged_helmet_variants/helmet_remesh_matched_uvproj/model.obj", "",
         24.0f, 10.0f, 2.75f, {0.0f, 0.0f, 0.0f}, 0.1f, tr::RenderMode::Shaded, true, false},
        {"Helmet Remesh 2.6% (10.8k)", "assets/processed/damaged_helmet_variants/helmet_remesh_coarse_uvproj/model.obj", "",
         24.0f, 10.0f, 2.75f, {0.0f, 0.0f, 0.0f}, 0.1f, tr::RenderMode::Shaded, true, false},
        {"Helmet QEM Matched (10.8k)", "assets/processed/damaged_helmet_variants/helmet_qem_matched/model.obj", "",
         24.0f, 10.0f, 2.75f, {0.0f, 0.0f, 0.0f}, 0.1f, tr::RenderMode::Shaded, true, false},
        {"Helmet QEM Low (5k)", "assets/processed/damaged_helmet_variants/helmet_qem_low/model.obj", "",
         24.0f, 10.0f, 2.75f, {0.0f, 0.0f, 0.0f}, 0.1f, tr::RenderMode::Shaded, true, false},
        {"Apollo LM (Original CAD)", "assets/processed/apollo_lm/model.obj", "",
         32.0f, 18.0f, 2.95f, {0.0f, 0.0f, 0.0f}, 0.1f, tr::RenderMode::Shaded, true, false},
        {"Apollo LM QEM (30k)", "assets/processed/apollo_lm_variants/apollo_qem_30k/model.obj", "",
         32.0f, 18.0f, 2.95f, {0.0f, 0.0f, 0.0f}, 0.1f, tr::RenderMode::Shaded, true, false},
        {"Synthetic: Perspective Ramp", "", "ramp",
         0.0f, 24.0f, 3.4f, {0.0f, 0.0f, 0.0f}, 0.1f, tr::RenderMode::UVChecker, true, false},
        {"Synthetic: Z-Buffer Cross", "", "zbuffer",
         28.0f, 18.0f, 3.3f, {0.0f, 0.0f, 0.0f}, 0.1f, tr::RenderMode::Shaded, false, false},
        {"Synthetic: Near-Clip Tunnel", "", "clip",
         0.0f, 0.0f, 3.45f, {0.0f, 0.0f, -3.0f}, 0.35f, tr::RenderMode::UVChecker, false, false},
    };

    for (const auto& entry : candidates) {
        if (!entry.syntheticName.empty()) {
            list.push_back(entry);
        } else {
            std::string resolved = resolveAssetPath(entry.objRelPath);
            if (!resolved.empty()) {
                CatalogEntry copy = entry;
                copy.objRelPath = resolved;
                list.push_back(copy);
            }
        }
    }

    if (!customScene.empty()) {
        // Put matching synthetic scene first if requested via --scene
        for (size_t i = 0; i < list.size(); ++i) {
            if (list[i].syntheticName == customScene) {
                if (i != 0) {
                    std::swap(list[0], list[i]);
                }
                break;
            }
        }
    }

    return list;
}

void printHelp(const char* prog) {
    std::cout << "Usage: " << prog << " [options]\n"
              << "Interactive pure-CPU SDL2 viewer (pixel-blit only via SDL_UpdateTexture).\n"
              << "Options:\n"
              << "  --model <path.obj>      Load a custom Wavefront OBJ first in catalog\n"
              << "  --scene <name>          Start on synthetic scene (ramp|zbuffer|clip)\n"
              << "  --width <px>            Initial window width (default: 800)\n"
              << "  --height <px>           Initial window height (default: 800)\n"
              << "  --smoke-frames <N>      Render N frames headlessly/fast and exit\n"
              << "  --out <path.png>        Save last CPU framebuffer to PNG on exit\n"
              << "  --help, -h              Show this help message\n";
}

void printHotkeys() {
    std::cout << "\n[TinyRenderer SDL2 Viewer Controls]\n"
              << "  Mouse Left-Drag      Orbit camera (adaptive res while dragging)\n"
              << "  Right-Drag / Shift+L Pan target\n"
              << "  Mouse Wheel          Zoom distance\n"
              << "  1..7                 Mode: 1=Shaded 2=Wire 3=Wire+Shaded 4=Normal 5=UV 6=Checker 7=Depth\n"
              << "  M / ]  (Shift+M / [) Next / Previous model or synthetic scene\n"
              << "  P / Z / N / C        Toggle 1/w Persp / Z-Buffer / NormalMap / BackfaceCull\n"
              << "  F / V / S            Toggle Bilinear-Nearest / Flip-V / 2x SSAA (crisp refine)\n"
              << "  L                    Cycle lighting presets (Studio Key / Rim / Overhead)\n"
              << "  Space                Toggle turntable auto-rotation\n"
              << "  R                    Reset camera & rendering flags\n"
              << "  O / F12              Save CPU framebuffer PNG snapshot\n"
              << "  Esc / Q              Quit\n\n";
}

struct ViewerState {
    std::vector<CatalogEntry> catalog;
    int catalogIdx = 0;
    tr::Mesh mesh;

    float yawDeg = 24.0f;
    float pitchDeg = 10.0f;
    float dist = 2.75f;
    tr::Vec3 target{0.0f, 0.0f, 0.0f};

    tr::Camera cam;
    tr::RenderConfig cfg;
    tr::Framebuffer fb;
    tr::RenderStats stats;

    int winW = 800;
    int winH = 800;
    int preferredSSAA = 1;
    int lightPresetIdx = 0;

    bool draggingOrbit = false;
    bool draggingPan = false;
    bool autoRotate = false;
    bool dirty = true;
    bool pendingRefine = false;
    uint32_t lastInteractionTick = 0;
    int captureCount = 0;
    double smoothFps = 0.0;
};

void applyLightPreset(ViewerState& st, int idx) {
    st.lightPresetIdx = ((idx % kNumLightPresets) + kNumLightPresets) % kNumLightPresets;
    const LightPreset& lp = kLightPresets[st.lightPresetIdx];
    st.cfg.lightDir = lp.dir;
    st.cfg.fillLightDir = lp.fillDir;
    st.cfg.ambientStrength = lp.ambient;
    st.cfg.specularStrength = lp.specular;
    st.cfg.fillIntensity = lp.fill;
}

void resetCameraForCurrentEntry(ViewerState& st) {
    const CatalogEntry& e = st.catalog[st.catalogIdx];
    st.yawDeg = e.defaultYaw;
    st.pitchDeg = e.defaultPitch;
    st.dist = e.defaultDist;
    st.target = e.defaultTarget;
    st.cam.nearZ = e.defaultNearZ;
    st.cam.farZ = 100.0f;
    st.cam.fovYDeg = 45.0f;

    if (e.autoFrameCustom && !st.mesh.vertices.empty()) {
        tr::Vec3 center = (st.mesh.bboxMin + st.mesh.bboxMax) * 0.5f;
        tr::Vec3 ext = st.mesh.bboxMax - st.mesh.bboxMin;
        float maxExt = std::max({ext.x, ext.y, ext.z, 0.1f});
        st.target = center;
        st.dist = maxExt * 1.45f;
        st.cam.nearZ = std::max(0.01f, maxExt * 0.02f);
        st.cam.farZ = std::max(100.0f, maxExt * 40.0f);
    }

    st.cfg.mode = e.defaultMode;
    st.cfg.backfaceCull = e.defaultCull;
    st.cfg.perspectiveCorrect = true;
    st.cfg.enableZBuffer = true;
    st.cfg.enableNormalMap = true;
    st.cfg.flipV = true;
    st.cfg.filter = tr::FilterMode::Bilinear;
    applyLightPreset(st, 0);
}

bool loadCatalogIndex(ViewerState& st, int idx) {
    if (st.catalog.empty()) return false;
    int n = static_cast<int>(st.catalog.size());
    st.catalogIdx = ((idx % n) + n) % n;
    const CatalogEntry& e = st.catalog[st.catalogIdx];

    tr::Mesh loaded;
    if (!e.syntheticName.empty()) {
        if (e.syntheticName == "ramp") loaded = tr::createPerspectiveRampMesh();
        else if (e.syntheticName == "zbuffer") loaded = tr::createZBufferCrossMesh();
        else if (e.syntheticName == "clip") loaded = tr::createNearClipMesh();
        else return false;
    } else {
        std::string err;
        if (!loaded.loadOBJ(e.objRelPath, &err)) {
            std::cerr << "[TinyRenderer Viewer] Failed to load " << e.objRelPath << ": " << err << "\n";
            return false;
        }
    }

    st.mesh = std::move(loaded);
    resetCameraForCurrentEntry(st);
    st.dirty = true;
    st.pendingRefine = false;
    std::cout << "[Loaded] " << e.label << " (verts=" << st.mesh.vertices.size()
              << ", tris=" << st.mesh.triangles.size() << ")\n";
    return true;
}

void updateWindowTitle(SDL_Window* win, const ViewerState& st, bool interactivePass) {
    const CatalogEntry& e = st.catalog[st.catalogIdx];
    std::ostringstream oss;
    oss << std::fixed << std::setprecision(1)
        << "TinyRenderer CPU | " << e.label
        << " | " << tr::renderModeName(st.cfg.mode)
        << " | " << st.fb.width << "x" << st.fb.height << " SSAA " << st.cfg.ssaa << "x"
        << (interactivePass ? " [fast]" : "")
        << " | tris " << st.stats.rasterizedTriangles << "/" << st.stats.inputTriangles
        << " | " << st.stats.renderTimeMs << " ms (" << st.smoothFps << " FPS)"
        << " | ["
        << (st.cfg.perspectiveCorrect ? "P" : "-")
        << (st.cfg.enableZBuffer ? "Z" : "-")
        << (st.cfg.enableNormalMap ? "N" : "-")
        << (st.cfg.backfaceCull ? "C" : "-")
        << (st.cfg.filter == tr::FilterMode::Bilinear ? "B" : "n")
        << (st.cfg.flipV ? "V" : "-")
        << "]";
    SDL_SetWindowTitle(win, oss.str().c_str());
}

}  // namespace

int main(int argc, char** argv) {
    std::string customModel;
    std::string customScene;
    std::string outPath;
    int initW = 800;
    int initH = 800;
    int smokeFrames = 0;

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
            customModel = needVal("--model");
        } else if (arg == "--scene") {
            customScene = needVal("--scene");
        } else if (arg == "--width") {
            initW = std::max(128, std::stoi(needVal("--width")));
        } else if (arg == "--height") {
            initH = std::max(128, std::stoi(needVal("--height")));
        } else if (arg == "--smoke-frames") {
            smokeFrames = std::max(1, std::stoi(needVal("--smoke-frames")));
        } else if (arg == "--out") {
            outPath = needVal("--out");
        } else {
            std::cerr << "Unknown argument: " << arg << "\n";
            printHelp(argv[0]);
            return 1;
        }
    }

    ViewerState st;
    st.winW = initW;
    st.winH = initH;
    st.catalog = buildCatalog(customModel, customScene);
    if (st.catalog.empty()) {
        std::cerr << "No models or synthetic scenes available.\n";
        return 1;
    }

    if (!loadCatalogIndex(st, 0)) {
        bool loadedAny = false;
        for (int i = 1; i < static_cast<int>(st.catalog.size()); ++i) {
            if (loadCatalogIndex(st, i)) {
                loadedAny = true;
                break;
            }
        }
        if (!loadedAny) {
            return 1;
        }
    }

    SDL_SetMainReady();
    if (SDL_Init(SDL_INIT_VIDEO) != 0) {
        std::cerr << "SDL_Init failed: " << SDL_GetError() << "\n";
        return 1;
    }

    Uint32 winFlags = SDL_WINDOW_RESIZABLE;
    if (smokeFrames > 0) {
        winFlags |= SDL_WINDOW_HIDDEN;
    }
    SDL_Window* window = SDL_CreateWindow(
        "TinyRenderer CPU Viewer",
        SDL_WINDOWPOS_CENTERED,
        SDL_WINDOWPOS_CENTERED,
        st.winW,
        st.winH,
        winFlags
    );
    if (!window) {
        std::cerr << "SDL_CreateWindow failed: " << SDL_GetError() << "\n";
        SDL_Quit();
        return 1;
    }

    SDL_Renderer* sdlRenderer = SDL_CreateRenderer(
        window, -1, SDL_RENDERER_ACCELERATED | SDL_RENDERER_PRESENTVSYNC
    );
    if (!sdlRenderer) {
        sdlRenderer = SDL_CreateRenderer(window, -1, SDL_RENDERER_SOFTWARE);
    }
    if (!sdlRenderer) {
        std::cerr << "SDL_CreateRenderer failed: " << SDL_GetError() << "\n";
        SDL_DestroyWindow(window);
        SDL_Quit();
        return 1;
    }

    SDL_Texture* tex = nullptr;
    int texW = 0;
    int texH = 0;

    if (smokeFrames == 0) {
        printHotkeys();
    }

    bool running = true;
    int framesDone = 0;
    uint32_t lastAutoTick = SDL_GetTicks();

    while (running) {
        SDL_Event ev;
        bool hadEvent = false;

        auto handleEvent = [&](const SDL_Event& e) {
            if (e.type == SDL_QUIT) {
                running = false;
            } else if (e.type == SDL_WINDOWEVENT &&
                       (e.window.event == SDL_WINDOWEVENT_RESIZED ||
                        e.window.event == SDL_WINDOWEVENT_SIZE_CHANGED)) {
                st.winW = std::max(128, static_cast<int>(e.window.data1));
                st.winH = std::max(128, static_cast<int>(e.window.data2));
                st.dirty = true;
                st.pendingRefine = true;
                st.lastInteractionTick = SDL_GetTicks();
            } else if (e.type == SDL_MOUSEBUTTONDOWN) {
                SDL_Keymod mods = SDL_GetModState();
                if (e.button.button == SDL_BUTTON_RIGHT ||
                    (e.button.button == SDL_BUTTON_LEFT && (mods & KMOD_SHIFT))) {
                    st.draggingPan = true;
                } else if (e.button.button == SDL_BUTTON_LEFT) {
                    st.draggingOrbit = true;
                }
            } else if (e.type == SDL_MOUSEBUTTONUP) {
                if (e.button.button == SDL_BUTTON_LEFT) {
                    st.draggingOrbit = false;
                    st.draggingPan = false;
                } else if (e.button.button == SDL_BUTTON_RIGHT) {
                    st.draggingPan = false;
                }
                if (st.pendingRefine) {
                    st.lastInteractionTick = SDL_GetTicks();
                }
            } else if (e.type == SDL_MOUSEMOTION) {
                if (st.draggingOrbit) {
                    st.yawDeg -= static_cast<float>(e.motion.xrel) * 0.40f;
                    st.pitchDeg = tr::clampf(
                        st.pitchDeg + static_cast<float>(e.motion.yrel) * 0.40f,
                        -85.0f, 85.0f
                    );
                    st.dirty = true;
                    st.pendingRefine = true;
                    st.lastInteractionTick = SDL_GetTicks();
                } else if (st.draggingPan) {
                    st.cam.setOrbit(st.yawDeg, st.pitchDeg, st.dist, st.target);
                    tr::Vec3 fwd = (st.cam.target - st.cam.eye).normalized();
                    tr::Vec3 right = tr::cross(fwd, {0.0f, 1.0f, 0.0f}).normalized();
                    tr::Vec3 up = tr::cross(right, fwd).normalized();
                    float scale = st.dist * 0.002f;
                    st.target = st.target - right * (static_cast<float>(e.motion.xrel) * scale);
                    st.target += up * (static_cast<float>(e.motion.yrel) * scale);
                    st.dirty = true;
                    st.pendingRefine = true;
                    st.lastInteractionTick = SDL_GetTicks();
                }
            } else if (e.type == SDL_MOUSEWHEEL) {
                float dy = static_cast<float>(e.wheel.y);
                if (dy != 0.0f) {
                    float factor = std::pow(0.90f, dy);
                    st.dist = tr::clampf(st.dist * factor, 0.55f, 15.0f);
                    st.dirty = true;
                    st.pendingRefine = true;
                    st.lastInteractionTick = SDL_GetTicks();
                }
            } else if (e.type == SDL_KEYDOWN && e.key.repeat == 0) {
                SDL_Keycode sym = e.key.keysym.sym;
                bool shift = (e.key.keysym.mod & KMOD_SHIFT) != 0;
                switch (sym) {
                    case SDLK_ESCAPE:
                    case SDLK_q:
                        running = false;
                        break;
                    case SDLK_1:
                        st.cfg.mode = tr::RenderMode::Shaded;
                        st.dirty = true;
                        break;
                    case SDLK_2:
                        st.cfg.mode = tr::RenderMode::Wireframe;
                        st.dirty = true;
                        break;
                    case SDLK_3:
                        st.cfg.mode = tr::RenderMode::WireframeOverlay;
                        st.dirty = true;
                        break;
                    case SDLK_4:
                        st.cfg.mode = tr::RenderMode::Normal;
                        st.dirty = true;
                        break;
                    case SDLK_5:
                        st.cfg.mode = tr::RenderMode::UV;
                        st.dirty = true;
                        break;
                    case SDLK_6:
                        st.cfg.mode = tr::RenderMode::UVChecker;
                        st.dirty = true;
                        break;
                    case SDLK_7:
                        st.cfg.mode = tr::RenderMode::Depth;
                        st.dirty = true;
                        break;
                    case SDLK_m:
                        loadCatalogIndex(st, st.catalogIdx + (shift ? -1 : 1));
                        break;
                    case SDLK_RIGHTBRACKET:
                        loadCatalogIndex(st, st.catalogIdx + 1);
                        break;
                    case SDLK_LEFTBRACKET:
                        loadCatalogIndex(st, st.catalogIdx - 1);
                        break;
                    case SDLK_p:
                        st.cfg.perspectiveCorrect = !st.cfg.perspectiveCorrect;
                        st.dirty = true;
                        break;
                    case SDLK_z:
                        st.cfg.enableZBuffer = !st.cfg.enableZBuffer;
                        st.dirty = true;
                        break;
                    case SDLK_n:
                        st.cfg.enableNormalMap = !st.cfg.enableNormalMap;
                        st.dirty = true;
                        break;
                    case SDLK_c:
                        st.cfg.backfaceCull = !st.cfg.backfaceCull;
                        st.dirty = true;
                        break;
                    case SDLK_f:
                        st.cfg.filter = (st.cfg.filter == tr::FilterMode::Bilinear)
                                            ? tr::FilterMode::Nearest
                                            : tr::FilterMode::Bilinear;
                        st.dirty = true;
                        break;
                    case SDLK_v:
                        st.cfg.flipV = !st.cfg.flipV;
                        st.dirty = true;
                        break;
                    case SDLK_s:
                        st.preferredSSAA = (st.preferredSSAA == 1) ? 2 : 1;
                        st.dirty = true;
                        break;
                    case SDLK_l:
                        applyLightPreset(st, st.lightPresetIdx + 1);
                        std::cout << "[Light] " << kLightPresets[st.lightPresetIdx].name << "\n";
                        st.dirty = true;
                        break;
                    case SDLK_SPACE:
                        st.autoRotate = !st.autoRotate;
                        lastAutoTick = SDL_GetTicks();
                        if (!st.autoRotate) {
                            st.pendingRefine = true;
                            st.lastInteractionTick = lastAutoTick;
                        }
                        break;
                    case SDLK_r:
                        resetCameraForCurrentEntry(st);
                        st.dirty = true;
                        st.pendingRefine = false;
                        break;
                    case SDLK_o:
                    case SDLK_F12: {
                        std::ostringstream fn;
                        fn << "viewer_capture_" << (++st.captureCount) << ".png";
                        if (st.fb.savePNG(fn.str())) {
                            std::cout << "[Saved PNG] " << fn.str() << " (" << st.fb.width << "x" << st.fb.height << ")\n";
                        }
                        break;
                    }
                    default:
                        break;
                }
            }
        };

        if (smokeFrames == 0) {
            if (!st.dirty && !st.autoRotate) {
                if (SDL_WaitEventTimeout(&ev, 16)) {
                    handleEvent(ev);
                    hadEvent = true;
                }
            }
            while (SDL_PollEvent(&ev)) {
                handleEvent(ev);
                hadEvent = true;
            }
        } else {
            while (SDL_PollEvent(&ev)) {
                handleEvent(ev);
            }
        }
        (void)hadEvent;

        if (!running) break;

        uint32_t now = SDL_GetTicks();
        if (st.autoRotate && smokeFrames == 0) {
            float dt = std::min(0.05f, static_cast<float>(now - lastAutoTick) * 0.001f);
            lastAutoTick = now;
            if (dt > 0.0f) {
                st.yawDeg += dt * 36.0f;
                st.dirty = true;
            }
        }

        if (smokeFrames > 0) {
            st.yawDeg += (framesDone > 0) ? 8.0f : 0.0f;
            st.dirty = true;
        }

        bool needRefineNow = false;
        if (st.pendingRefine && !st.draggingOrbit && !st.draggingPan && !st.autoRotate) {
            if (now - st.lastInteractionTick >= 180) {
                needRefineNow = true;
                st.pendingRefine = false;
                st.dirty = true;
            }
        }

        if (st.dirty) {
            bool interactivePass = (st.draggingOrbit || st.draggingPan || st.autoRotate) && !needRefineNow;
            if (smokeFrames > 0) {
                interactivePass = false;
            }

            if (interactivePass) {
                float scale = 440.0f / static_cast<float>(std::max(st.winW, st.winH));
                st.cfg.width = std::max(160, static_cast<int>(std::round(st.winW * std::min(1.0f, scale))));
                st.cfg.height = std::max(160, static_cast<int>(std::round(st.winH * std::min(1.0f, scale))));
                st.cfg.ssaa = 1;
            } else {
                st.cfg.width = st.winW;
                st.cfg.height = st.winH;
                st.cfg.ssaa = st.preferredSSAA;
            }

            st.cam.setOrbit(st.yawDeg, st.pitchDeg, st.dist, st.target);
            tr::Mat4 model = tr::Mat4::identity();
            tr::Renderer::render(st.mesh, st.cam, model, st.cfg, st.fb, &st.stats);

            double instFps = (st.stats.renderTimeMs > 0.01) ? (1000.0 / st.stats.renderTimeMs) : 999.0;
            st.smoothFps = (st.smoothFps <= 0.0) ? instFps : (0.75 * st.smoothFps + 0.25 * instFps);

            if (!tex || texW != st.fb.width || texH != st.fb.height) {
                if (tex) SDL_DestroyTexture(tex);
                tex = SDL_CreateTexture(
                    sdlRenderer,
                    SDL_PIXELFORMAT_RGBA32,
                    SDL_TEXTUREACCESS_STREAMING,
                    st.fb.width,
                    st.fb.height
                );
                texW = st.fb.width;
                texH = st.fb.height;
            }

            if (tex && !st.fb.color.empty()) {
                SDL_UpdateTexture(tex, nullptr, st.fb.color.data(), st.fb.width * 4);
                SDL_RenderClear(sdlRenderer);
                SDL_RenderCopy(sdlRenderer, tex, nullptr, nullptr);
                SDL_RenderPresent(sdlRenderer);
            }

            updateWindowTitle(window, st, interactivePass);
            st.dirty = false;

            if (smokeFrames > 0) {
                ++framesDone;
                std::cout << std::fixed << std::setprecision(2)
                          << "[Smoke Frame " << framesDone << "/" << smokeFrames << "] "
                          << "model=" << st.catalog[st.catalogIdx].label
                          << " | res=" << st.fb.width << "x" << st.fb.height
                          << " | tris_drawn=" << st.stats.rasterizedTriangles
                          << " | time_ms=" << st.stats.renderTimeMs << "\n";
                if (framesDone >= smokeFrames) {
                    running = false;
                }
            }
        }
    }

    if (!outPath.empty() && !st.fb.color.empty()) {
        if (st.fb.savePNG(outPath)) {
            std::cout << "[Saved Output] " << outPath << " (" << st.fb.width << "x" << st.fb.height << ")\n";
        } else {
            std::cerr << "[Error] Failed to write PNG: " << outPath << "\n";
        }
    }

    if (tex) SDL_DestroyTexture(tex);
    SDL_DestroyRenderer(sdlRenderer);
    SDL_DestroyWindow(window);
    SDL_Quit();
    return 0;
}
