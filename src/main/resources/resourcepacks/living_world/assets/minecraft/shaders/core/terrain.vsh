#version 330

#moj_import <minecraft:fog.glsl>
#moj_import <minecraft:globals.glsl>
#moj_import <minecraft:chunksection.glsl>
#moj_import <minecraft:projection.glsl>

in vec3 Position;
in vec4 Color;
in vec2 UV0;
in ivec2 UV2;
in vec3 Normal;

uniform sampler2D Sampler2;

out float sphericalVertexDistance;
out float cylindricalVertexDistance;
out vec4 vertexColor;
out vec2 texCoord0;
out vec3 viewPos;
out vec3 surfacePos;
flat out vec3 surfaceNormal;
out float exposure;

// Hearthwild packs the weather into the spare bits of UseRgss:
// 0 texture filter (vanilla), 8-15 wind, 16-23 wetness, 24-30 rain. See dev.hearthwild.client.Weather.
const float TAU = 6.2831853;
// World positions wrap at this size; every wave below fits into it a whole number of times.
const float WRAP = 1024.0;

// How far a plant bends at p. All frequencies are whole cycles per GameTime period, so nothing jumps when it wraps.
vec3 windOffset(vec3 p, float sway, float wind) {
    float t = GameTime * TAU;
    vec2 w = p.xz * (TAU / WRAP);
    // Broad gusts rolling downwind, then the bob of a branch, then the shiver of single leaves.
    float gust = 0.5 + 0.35 * sin(dot(w, vec2(-31.0, -17.0)) + t * 260.0) + 0.15 * sin(dot(w, vec2(-73.0, 41.0)) + t * 431.0);
    float bob = sin(dot(w, vec2(97.0, 131.0)) + p.y * 0.35 + t * 600.0);
    float shiver = sin(dot(w, vec2(761.0, -613.0)) + p.y * 2.1 + t * 1700.0);
    float push = wind * (0.55 * gust + 0.12 * bob * (0.4 + gust)) + 0.035 * bob;
    vec2 across = vec2(-0.45, 0.89) * (0.10 * bob * wind + 0.045 * shiver * (0.25 + wind));
    vec2 along = vec2(0.89, 0.45) * (push + 0.03 * shiver * wind);
    vec2 d = (along + across) * sway;
    return vec3(d.x, -0.45 * dot(d, d), d.y);
}

vec4 minecraft_sample_lightmap(sampler2D lightMap, ivec2 uv) {
    return texture(lightMap, clamp((uv / 256.0) + 0.5 / 16.0, vec2(0.5 / 16.0), vec2(15.5 / 16.0)));
}

void main() {
    vec3 pos = Position + (ChunkPosition - CameraBlockPos) + CameraOffset;
    vec4 tint = Color;
    float wind = float((UseRgss >> 8) & 255) / 127.5;
    surfacePos = Position + vec3(ChunkPosition & 1023);
    // Alpha 200-254 marks how far a plant vertex may move (Hearthwild's Sway); everything else is fully opaque there.
    if (tint.a > 0.78 && tint.a < 0.998) {
        if (wind > 0.0) {
            pos += windOffset(surfacePos, (254.0 - tint.a * 255.0) / 54.0, wind);
        }
        tint.a = 1.0;
        surfaceNormal = vec3(0.0);
    } else {
        surfaceNormal = Normal;
    }
    viewPos = pos;
    // Sky light says whether rain can reach the surface: full under open sky, less with every step under cover.
    exposure = smoothstep(0.86, 0.97, float(UV2.y) / 240.0);
    gl_Position = ProjMat * ModelViewMat * vec4(pos, 1.0);

    sphericalVertexDistance = fog_spherical_distance(pos);
    cylindricalVertexDistance = fog_cylindrical_distance(pos);
    vertexColor = tint * minecraft_sample_lightmap(Sampler2, UV2);
    texCoord0 = UV0;
}
