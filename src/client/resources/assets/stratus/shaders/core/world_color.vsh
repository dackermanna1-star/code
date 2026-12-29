#version 330

// Minimal camera-relative vertex stage for lightning bolts and footprints.

#moj_import <stratus:env.glsl>

in vec3 Position;
in vec2 UV0;
in vec4 Color;

out vec2 stUv;
out vec4 stColor;
out vec3 stRelative;

void main() {
    gl_Position = StViewProj * vec4(Position, 1.0);
    stUv = UV0;
    stColor = Color;
    stRelative = Position;
}
