#define STB_IMAGE_IMPLEMENTATION
#define STB_IMAGE_WRITE_IMPLEMENTATION

#include "core/image.h"

#include <algorithm>
#include <cmath>
#include <cstring>

#include "stb_image.h"
#include "stb_image_write.h"

namespace tr {

void Framebuffer::resize(int w, int h) {
    if (width == w && height == h &&
        color.size() == static_cast<size_t>(w) * h * 4 &&
        depth.size() == static_cast<size_t>(w) * h) {
        return;
    }
    width = w;
    height = h;
    color.assign(static_cast<size_t>(w) * h * 4, 0);
    depth.assign(static_cast<size_t>(w) * h, 1.0f);
}

void Framebuffer::clear(uint8_t r, uint8_t g, uint8_t b, uint8_t a) {
    const size_t total = static_cast<size_t>(width) * height;
    for (size_t i = 0; i < total; ++i) {
        size_t idx = i * 4;
        color[idx + 0] = r;
        color[idx + 1] = g;
        color[idx + 2] = b;
        color[idx + 3] = a;
        depth[i] = 1.0f;
    }
}

void Framebuffer::setPixel(int x, int y, const Vec3& rgb) {
    if (x < 0 || x >= width || y < 0 || y >= height) {
        return;
    }
    size_t idx = (static_cast<size_t>(y) * width + x) * 4;
    color[idx + 0] = static_cast<uint8_t>(clampf(rgb.x, 0.0f, 1.0f) * 255.0f + 0.5f);
    color[idx + 1] = static_cast<uint8_t>(clampf(rgb.y, 0.0f, 1.0f) * 255.0f + 0.5f);
    color[idx + 2] = static_cast<uint8_t>(clampf(rgb.z, 0.0f, 1.0f) * 255.0f + 0.5f);
    color[idx + 3] = 255;
}

void Framebuffer::setPixelRGBA(int x, int y, uint8_t r, uint8_t g, uint8_t b, uint8_t a) {
    if (x < 0 || x >= width || y < 0 || y >= height) {
        return;
    }
    size_t idx = (static_cast<size_t>(y) * width + x) * 4;
    color[idx + 0] = r;
    color[idx + 1] = g;
    color[idx + 2] = b;
    color[idx + 3] = a;
}

Framebuffer Framebuffer::downsample2x2() const {
    Framebuffer out;
    int outW = std::max(1, width / 2);
    int outH = std::max(1, height / 2);
    out.resize(outW, outH);
    for (int y = 0; y < outH; ++y) {
        for (int x = 0; x < outW; ++x) {
            int sx = x * 2;
            int sy = y * 2;
            int r = 0, g = 0, b = 0, a = 0;
            float dMin = 1.0f;
            for (int dy = 0; dy < 2; ++dy) {
                for (int dx = 0; dx < 2; ++dx) {
                    int ix = std::min(sx + dx, width - 1);
                    int iy = std::min(sy + dy, height - 1);
                    size_t idx = static_cast<size_t>(iy) * width + ix;
                    size_t cIdx = idx * 4;
                    r += color[cIdx + 0];
                    g += color[cIdx + 1];
                    b += color[cIdx + 2];
                    a += color[cIdx + 3];
                    dMin = std::min(dMin, depth[idx]);
                }
            }
            size_t oIdx = static_cast<size_t>(y) * outW + x;
            out.color[oIdx * 4 + 0] = static_cast<uint8_t>((r + 2) / 4);
            out.color[oIdx * 4 + 1] = static_cast<uint8_t>((g + 2) / 4);
            out.color[oIdx * 4 + 2] = static_cast<uint8_t>((b + 2) / 4);
            out.color[oIdx * 4 + 3] = static_cast<uint8_t>((a + 2) / 4);
            out.depth[oIdx] = dMin;
        }
    }
    return out;
}

bool Framebuffer::savePNG(const std::string& path) const {
    if (width <= 0 || height <= 0 || color.empty()) {
        return false;
    }
    int ok = stbi_write_png(path.c_str(), width, height, 4, color.data(), width * 4);
    return ok != 0;
}

bool Texture::loadFromFile(const std::string& path) {
    int w = 0, h = 0, comp = 0;
    stbi_uc* pixels = stbi_load(path.c_str(), &w, &h, &comp, 4);
    if (!pixels || w <= 0 || h <= 0) {
        if (pixels) {
            stbi_image_free(pixels);
        }
        return false;
    }
    width = w;
    height = h;
    channels = comp;
    size_t bytes = static_cast<size_t>(w) * h * 4;
    data.resize(bytes);
    std::memcpy(data.data(), pixels, bytes);
    stbi_image_free(pixels);
    return true;
}

void Texture::createCheckerboard(int size, int cells, bool withOrientationTint) {
    width = size;
    height = size;
    channels = 4;
    data.resize(static_cast<size_t>(size) * size * 4);
    int cellPx = std::max(1, size / std::max(1, cells));
    for (int y = 0; y < size; ++y) {
        for (int x = 0; x < size; ++x) {
            int cx = x / cellPx;
            int cy = y / cellPx;
            bool white = ((cx + cy) % 2) == 0;
            uint8_t r = white ? 235 : 38;
            uint8_t g = white ? 235 : 42;
            uint8_t b = white ? 235 : 52;
            if (withOrientationTint) {
                float ny = static_cast<float>(y) / static_cast<float>(size);
                // Top of image (ny close to 0 -> OBJ v close to 1) warm coral marker;
                // Bottom of image (ny close to 1 -> OBJ v close to 0) cool cyan marker.
                if (ny < 0.15f && white) {
                    r = 245;
                    g = 125;
                    b = 110;
                } else if (ny > 0.85f && white) {
                    r = 110;
                    g = 195;
                    b = 245;
                }
            }
            size_t idx = (static_cast<size_t>(y) * size + x) * 4;
            data[idx + 0] = r;
            data[idx + 1] = g;
            data[idx + 2] = b;
            data[idx + 3] = 255;
        }
    }
}

namespace {
inline Vec4 readTexel(const Texture& t, int x, int y) {
    int wx = ((x % t.width) + t.width) % t.width;
    int wy = ((y % t.height) + t.height) % t.height;
    size_t idx = (static_cast<size_t>(wy) * t.width + wx) * 4;
    constexpr float kInv255 = 1.0f / 255.0f;
    return {t.data[idx + 0] * kInv255, t.data[idx + 1] * kInv255,
            t.data[idx + 2] * kInv255, t.data[idx + 3] * kInv255};
}
}  // namespace

Vec4 Texture::sampleRGBA(float u, float v, FilterMode filter, bool flipV) const {
    if (empty()) {
        return {1.0f, 1.0f, 1.0f, 1.0f};
    }
    float wu = u - std::floor(u);
    float wv = v - std::floor(v);
    float vv = flipV ? (1.0f - wv) : wv;

    if (filter == FilterMode::Nearest) {
        int ix = std::min(width - 1, std::max(0, static_cast<int>(wu * width)));
        int iy = std::min(height - 1, std::max(0, static_cast<int>(vv * height)));
        return readTexel(*this, ix, iy);
    }

    float fx = wu * static_cast<float>(width) - 0.5f;
    float fy = vv * static_cast<float>(height) - 0.5f;
    int x0 = static_cast<int>(std::floor(fx));
    int y0 = static_cast<int>(std::floor(fy));
    float tx = fx - static_cast<float>(x0);
    float ty = fy - static_cast<float>(y0);

    Vec4 c00 = readTexel(*this, x0, y0);
    Vec4 c10 = readTexel(*this, x0 + 1, y0);
    Vec4 c01 = readTexel(*this, x0, y0 + 1);
    Vec4 c11 = readTexel(*this, x0 + 1, y0 + 1);
    return lerp(lerp(c00, c10, tx), lerp(c01, c11, tx), ty);
}

Vec3 Texture::sampleRGB(float u, float v, FilterMode filter, bool flipV) const {
    return sampleRGBA(u, v, filter, flipV).xyz();
}

Vec3 Texture::sampleNormalTangent(float u, float v, FilterMode filter, bool flipV) const {
    Vec3 s = sampleRGB(u, v, filter, flipV);
    return Vec3{s.x * 2.0f - 1.0f, s.y * 2.0f - 1.0f, s.z * 2.0f - 1.0f};
}

}  // namespace tr
