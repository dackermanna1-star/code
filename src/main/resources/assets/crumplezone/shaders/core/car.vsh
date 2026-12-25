#version 330

#moj_import <minecraft:fog.glsl>
#moj_import <minecraft:dynamictransforms.glsl>
#moj_import <minecraft:projection.glsl>

in vec3 Position;
in vec4 Color;
in vec2 UV0;
in ivec2 UV1;
in ivec2 UV2;
in vec3 Normal;

uniform sampler2D Sampler2;

out vec3 place;
out vec3 facing;
out vec4 tint;
out vec2 texel;
// damage, dirt, glow, burnt
out vec4 wear;
out vec3 lit;
out float openSky;
out float sphericalVertexDistance;
out float cylindricalVertexDistance;

void main() {
    gl_Position = ProjMat * ModelViewMat * vec4(Position, 1.0);
    sphericalVertexDistance = fog_spherical_distance(Position);
    cylindricalVertexDistance = fog_cylindrical_distance(Position);
    place = Position;
    facing = Normal;
    tint = Color;
    texel = UV0;
    wear = vec4(UV1.x & 255, UV1.x >> 8, UV1.y & 255, UV1.y >> 8) / vec4(255.0, 127.0, 255.0, 127.0);
    // Sampled smoothly: vanilla snaps to whole light levels, which would show as bands on a curved door.
    lit = texture(Sampler2, clamp((vec2(UV2) + 8.0) / 256.0, vec2(0.5 / 16.0), vec2(15.5 / 16.0))).rgb;
    openSky = clamp(float(UV2.y) / 240.0, 0.0, 1.0);
}
