// Per-frame constants shared by every Criticality pass. Mirrors FrameUniforms.java.
// All positions are camera relative, which keeps 32 bit floats precise at any world coordinate.
layout(std140) uniform CriticalityFrame {
    mat4 InvViewProj;
    mat4 ViewProj;
    vec4 Screen;        // xy: size of the current target, zw: size of the main target
    vec4 LightDir;      // xyz: towards sun or moon, w: direct light strength
    vec4 LightColor;    // rgb: direct light colour, w: rain level
    vec4 SkyLight;      // rgb: ambient from above, w: distance at which the terrain ends
    vec4 GroundLight;   // rgb: bounce from below, w: night factor
    vec4 Haze;          // rgb: aerial perspective colour, w: extinction per block
    vec4 Clock;         // x: animation time (s), y: dither phase, z: detonation count, w: exposure
    vec4 Quality;       // x: march steps, y: light taps, z: detail octaves, w: contact shadow taps
    vec4 Post;          // x: flash gain, y: distortion gain, z: bloom gain, w: terrain light gain
};

const float PI = 3.14159265;

vec3 worldRay(vec2 uv) {
    vec4 far = InvViewProj * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
    return normalize(far.xyz / far.w);
}

// Camera relative position of a depth buffer sample.
vec3 unproject(vec2 uv, float depth) {
    vec4 p = InvViewProj * vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0);
    return p.xyz / p.w;
}

// Interleaved gradient noise: cheap, and spreads banding evenly over a 3x3 footprint.
float dither(vec2 px, float phase) {
    return fract(52.9829189 * fract(dot(px + 5.588238 * phase, vec2(0.06711056, 0.00583715))));
}

float luma(vec3 c) {
    return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

// Wien-style incandescence. 0.35 is a dull ember, 1 is orange flame, 3 and above reads as white plasma.
vec3 incandescence(float t) {
    t = max(t, 0.04);
    return min(exp(vec3(3.0) - vec3(3.0, 4.05, 5.9) / t), vec3(24.0));
}

// Where the terrain ends at the render distance, everything close to the ground fades out like an object behind the horizon.
// Otherwise the foot of a distant cloud would float in front of an empty sky.
float horizonVeil(float height, vec3 view) {
    float d = length(view.xz);
    return 1.0 - smoothstep(0.80, 1.05, d / SkyLight.w) * smoothstep(1.0, 0.2, max(height, 0.0) / (10.0 + 0.09 * d));
}
