#version 330

#moj_import <wherespaceexists:frame.glsl>

uniform sampler2D PlanetDepth;
uniform sampler2D ChunkMap;

in vec2 uv;

// Copies the planet's surface into vanilla's depth buffer, converting between their two depth ranges.
void main() {
    float depth = texelFetch(PlanetDepth, ivec2(gl_FragCoord.xy), 0).r;
    float converted = ((depth * 2.0 - 1.0) * CloudOrigin.z + CloudOrigin.w) * 0.5 + 0.5;
    if (depth >= 1.0 || converted >= 1.0) discard;
    // Finished chunks speak for themselves.
    vec4 p = InvViewProj * vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0);
    if (texture(ChunkMap, (p.xz / p.w + ChunkMask.xy) * ChunkMask.z).a > 0.5) discard;
    gl_FragDepth = converted;
}
