#pragma once

#include "core/mesh.h"

namespace tr {

// Creates a long tilted checkerboard plane spanning near-to-far depth to expose
// perspective-correct vs screen-affine UV interpolation errors and V-flip orientation.
Mesh createPerspectiveRampMesh();

// Creates two colored intersecting quads slicing through one another in 3D space
// to verify pixel-accurate z-buffer occlusion vs painter's / no-zbuffer failure.
Mesh createZBufferCrossMesh();

// Creates a checkered tunnel whose near rim extends across z_eye > -nearZ to verify
// homogeneous Sutherland-Hodgman near-plane clipping without 1/w blow-up.
Mesh createNearClipMesh();

}  // namespace tr
