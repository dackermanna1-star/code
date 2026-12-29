// Umbralight - shared frame data and voxel ray traversal.
//
// This text is inserted into vanilla and Sodium world shaders by ShaderPatcher and is also used by Umbralight's own
// passes, so everything is prefixed with "umbra_" and only GLSL 3.30 core features are used (macOS stops at GL 4.1).

#define UMBRA_SPOTS 4
#define UMBRA_POINTS 16
#define UMBRA_SHAPES 240

layout(std140) uniform UmbraFrame {
    ivec4 umbra_Mode;          // x: 0 passthrough, 1 world. y: spot count. z: point count. w: ray step budget
    ivec4 umbra_VolWrap;       // xyz: window origin modulo size. w: 1 if the voxel volume is usable
    ivec4 umbra_VolMask;       // xyz: window size - 1
    vec4 umbra_VolOffset;      // xyz: camera position relative to the window origin. w: haze brightness without sky
    vec4 umbra_VolScale;       // xyz: 1 / window size
    vec4 umbra_KeyDir;         // xyz: direction towards the sun or moon. w: 1 if the sky shadow map is usable
    vec4 umbra_KeyColor;       // rgb: linear irradiance of the sun or moon
    vec4 umbra_SkyAmbient;     // rgb: linear sky dome irradiance
    vec4 umbra_BaseAmbient;    // rgb: linear light floor. w: exposure
    vec4 umbra_Tone;           // x: scotopic colour shift. y: dither amount. z: block light gain. w: darkness effect
    vec4 umbra_Flicker;        // x, y: flame brightness noise. z: night vision amount. w: time in seconds
    vec4 umbra_ShadowRow[3];   // camera-relative position -> shadow map uv + depth
    vec4 umbra_ShadowInfo;     // x: texel size. y: blur radius in texels. z: normal offset in blocks
    vec4 umbra_SpotPos[UMBRA_SPOTS];    // xyz: camera-relative origin. w: range
    vec4 umbra_SpotDir[UMBRA_SPOTS];    // xyz: axis. w: cosine of the outer angle
    vec4 umbra_SpotColor[UMBRA_SPOTS];  // rgb: linear intensity. w: hotspot tightness
    vec4 umbra_SpotInfo[UMBRA_SPOTS];   // x: near exclusion radius. y: spill level. z: 1 if ray traced. w: beam haze
    vec4 umbra_PointPos[UMBRA_POINTS];   // xyz: camera-relative origin. w: range
    vec4 umbra_PointColor[UMBRA_POINTS]; // rgb: linear intensity. w: 1 if ray traced
    uvec4 umbra_Shapes[UMBRA_SHAPES / 2]; // two packed boxes per block shape
};

uniform usampler3D umbra_Voxels; // r: < 16 distance to the nearest occluder, >= 16 shape id + 16. g: self emission

uvec2 umbra_voxel(ivec3 cell) {
    return texelFetch(umbra_Voxels, (cell + umbra_VolWrap.xyz) & umbra_VolMask.xyz, 0).rg;
}

bool umbra_outside(ivec3 cell) {
    return any(lessThan(cell, ivec3(0))) || any(greaterThan(cell, umbra_VolMask.xyz));
}

// Stable per-position hash, used to punch light through leaf blocks.
float umbra_hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
}

// Entry distance of a ray into a box packed as six 5-bit coordinates in 1/16 block units, or -1.
float umbra_hit_box(uint box, vec3 origin, vec3 invDir) {
    if (box == 0u) return -1.0;
    vec3 lo = vec3((uvec3(box) >> uvec3(0u, 5u, 10u)) & 31u) * 0.0625;
    vec3 hi = vec3((uvec3(box) >> uvec3(15u, 20u, 25u)) & 31u) * 0.0625;
    vec3 a = (lo - origin) * invDir;
    vec3 b = (hi - origin) * invDir;
    vec3 near = min(a, b);
    vec3 far = max(a, b);
    float tNear = max(near.x, max(near.y, near.z));
    float tFar = min(far.x, min(far.y, far.z));
    // Rays that start inside a box came from its own surface and must be able to leave it.
    return (tNear <= tFar && tNear > 0.0) ? tNear : -1.0;
}

// Marches through the block shapes around the camera. Empty voxels store how far the nearest occluder is, so open
// space is crossed in large steps. Positions are relative to the window origin. Returns the hit distance or -1.
float umbra_march(vec3 origin, vec3 dir, float maxDist) {
    vec3 safeDir = mix(dir, vec3(1.0e-5), lessThan(abs(dir), vec3(1.0e-5)));
    vec3 invDir = 1.0 / safeDir;
    vec3 ahead = step(vec3(0.0), safeDir);
    float t = 0.0;
    for (int i = 0; i < umbra_Mode.w; ++i) {
        vec3 pos = origin + safeDir * t;
        ivec3 cell = ivec3(floor(pos));
        if (umbra_outside(cell)) return -1.0;
        uint code = umbra_voxel(cell).r;
        vec3 lo = vec3(cell);
        vec3 hi = lo + 1.0;
        if (code < 16u) {
            float skip = float(max(code, 1u)) - 1.0;
            lo -= skip;
            hi += skip;
        } else {
            uint shape = code - 16u;
            vec3 local = origin - lo;
            float hit;
            if (shape <= 1u) {
                hit = umbra_hit_box(0x21080000u, local, invDir);
                if (hit >= 0.0 && shape == 1u) {
                    vec3 at = floor((origin + safeDir * (hit + 0.002)) * 8.0 + vec3(umbra_VolWrap.xyz * 8));
                    if (umbra_hash(at) < 0.38) hit = -1.0;
                }
            } else {
                uvec4 pair = umbra_Shapes[shape >> 1u];
                uvec2 boxes = (shape & 1u) == 0u ? pair.xy : pair.zw;
                hit = umbra_hit_box(boxes.x, local, invDir);
                float second = umbra_hit_box(boxes.y, local, invDir);
                if (second >= 0.0 && (hit < 0.0 || second < hit)) hit = second;
            }
            if (hit >= 0.0) return hit < maxDist ? hit : -1.0;
        }
        vec3 exits = (mix(lo, hi, ahead) - origin) * invDir;
        t = max(t, min(exits.x, min(exits.y, exits.z))) + 0.0015;
        if (t >= maxDist) return -1.0;
    }
    return -1.0;
}

// Beam cross-section of a reflector torch: a tight hotspot inside a wide, softly bounded spill.
// "edge" is 0 on the axis and 1 at the outer angle.
float umbra_beam_profile(float edge, float tightness, float spill) {
    float hotspot = exp(-edge * edge * tightness);
    float corona = exp(-edge * edge * tightness * 0.22) * 0.20;
    float ring = 1.0 + 0.05 * cos(edge * 19.0) * (1.0 - edge);
    float rim = 1.0 - smoothstep(0.50, 1.0, edge);
    return (hotspot + (corona + spill) * ring) * rim;
}
