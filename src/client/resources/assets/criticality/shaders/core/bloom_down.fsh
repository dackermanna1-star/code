#version 330

#moj_import <criticality:hdr.glsl>

// Progressive downsample. The first level keeps only light bright enough to scatter in a lens.
uniform sampler2D Source;

layout(std140) uniform CriticalityBloom {
    vec4 Bloom; // xy: source texel size, z: threshold (0 = plain downsample), w: unused
};

in vec2 texCoord;
out vec4 fragColor;

vec3 tap(vec2 o) {
    vec3 c = unpackHdr(texture(Source, texCoord + o * Bloom.xy)).rgb;
    if (Bloom.z > 0.0) {
        float peak = max(c.r, max(c.g, c.b));
        c *= smoothstep(Bloom.z, Bloom.z * 3.0, peak);
        // Karis weighting stops single hot pixels from flickering.
        c /= 1.0 + peak * 0.12;
    }
    return c;
}

void main() {
    vec3 c = tap(vec2(0.0)) * 0.25;
    c += (tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0))) * 0.125;
    c += (tap(vec2(-2.0, 0.0)) + tap(vec2(2.0, 0.0)) + tap(vec2(0.0, -2.0)) + tap(vec2(0.0, 2.0))) * 0.0625;
    fragColor = packHdr(vec4(c, 1.0));
}
