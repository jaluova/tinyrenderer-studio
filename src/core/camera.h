#pragma once

#include <cmath>

#include "core/math.h"

namespace tr {

struct Camera {
    Vec3 eye{0.0f, 0.0f, 3.0f};
    Vec3 target{0.0f, 0.0f, 0.0f};
    Vec3 up{0.0f, 1.0f, 0.0f};
    float fovYDeg = 45.0f;
    float nearZ = 0.1f;
    float farZ = 100.0f;

    void setOrbit(float yawDeg, float pitchDeg, float distance, const Vec3& tgt = {0.0f, 0.0f, 0.0f}) {
        target = tgt;
        float clampedPitch = clampf(pitchDeg, -89.0f, 89.0f);
        float yaw = degToRad(yawDeg);
        float pitch = degToRad(clampedPitch);
        float cosP = std::cos(pitch);
        eye = target + Vec3{
            distance * cosP * std::sin(yaw),
            distance * std::sin(pitch),
            distance * cosP * std::cos(yaw),
        };
        up = {0.0f, 1.0f, 0.0f};
    }

    Mat4 viewMatrix() const { return Mat4::lookAt(eye, target, up); }

    Mat4 projMatrix(float aspect) const {
        return Mat4::perspective(degToRad(fovYDeg), aspect, nearZ, farZ);
    }
};

}  // namespace tr
