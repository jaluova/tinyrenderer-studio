#pragma once

#include <cstdint>
#include <string>
#include <vector>

#include "core/math.h"

namespace tr {

enum class FilterMode { Nearest, Bilinear };

struct Framebuffer {
    int width = 0;
    int height = 0;
    std::vector<uint8_t> color;  // RGBA8, size width * height * 4
    std::vector<float> depth;    // [0.0 = near, 1.0 = far], size width * height

    void resize(int w, int h);
    void clear(uint8_t r, uint8_t g, uint8_t b, uint8_t a = 255);
    void setPixel(int x, int y, const Vec3& rgb);
    void setPixelRGBA(int x, int y, uint8_t r, uint8_t g, uint8_t b, uint8_t a = 255);
    Framebuffer downsample2x2() const;
    bool savePNG(const std::string& path) const;
};

struct Texture {
    int width = 0;
    int height = 0;
    int channels = 0;
    std::vector<uint8_t> data;  // Stored uniformly as RGBA8

    bool empty() const { return width <= 0 || height <= 0 || data.empty(); }
    bool loadFromFile(const std::string& path);
    void createCheckerboard(int size, int cells, bool withOrientationTint = true);

    Vec4 sampleRGBA(float u, float v, FilterMode filter, bool flipV = true) const;
    Vec3 sampleRGB(float u, float v, FilterMode filter, bool flipV = true) const;
    Vec3 sampleNormalTangent(float u, float v, FilterMode filter, bool flipV = true) const;
};

}  // namespace tr
