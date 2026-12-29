#version 330

// Lookups into the surface map plus the puddle model. The puddle mask is a pure function of world position and the
// current water level, so the terrain shader and the reflection pass agree on it without exchanging data.

struct StColumn {
    float top;
    int precipitation;  // 0 none, 1 rain, 2 snow
    int kind;
};

StColumn st_column(sampler2D topMap, vec2 worldXZ) {
    vec4 texel = texelFetch(topMap, ivec2(floor(worldXZ)) & (ST_MAP_SIZE - 1), 0);
    int flags = int(texel.a * 255.0 + 0.5);
    return StColumn(st_decode_height(texel.rg), flags & 3, (flags >> 2) & 7);
}

// Light of lamps near the ground, at a height above it. Warm like a torch; daylight drowns it out.
vec3 st_lamp_light(vec4 groundTexel, float above) {
    float level = groundTexel.a * exp(-max(above - 2.0, 0.0) / 4.0);
    return vec3(1.0, 0.60, 0.28) * level * level * (1.0 - 0.75 * StSunColor.w);
}

// 1 inside the area covered by the map, 0 outside.
float st_map_weight(vec2 relativeXZ) {
    float d = max(abs(relativeXZ.x), abs(relativeXZ.y));
    return 1.0 - smoothstep(StGround.z - 10.0, StGround.z, d);
}

float st_puddle_noise(sampler2D noiseTex, vec2 worldXZ) {
    float broad = textureLod(noiseTex, worldXZ / 128.0, 0.0).b;
    float fine = textureLod(noiseTex, worldXZ / 64.0, 0.0).a;
    return 0.72 * broad + 0.28 * fine;
}

// Water depth proxy: 0 dry, rising to 1 in the middle of a puddle.
float st_puddle(float noise, float affinity) {
    float level = StPrecip.w * StSurfaceFx.y * affinity * 1.2;
    return smoothstep(noise - 0.03, noise + 0.09, level);
}

// Normal perturbation by expanding rings where drops hit. Two offset layers hide the cell grid.
vec2 st_ripple_layer(vec2 p, float time, float amount) {
    vec2 cell = floor(p);
    vec2 local = fract(p) - 0.5;
    float seed = st_hash12(cell);
    float cycle = time * (0.9 + 0.5 * seed) + seed * 17.0;
    float age = fract(cycle);
    vec2 center = (st_hash22(cell + floor(cycle) * 13.0) - 0.5) * 0.5;
    if (st_hash12(cell * 1.7 + floor(cycle)) > amount) return vec2(0.0);
    vec2 d = local - center;
    float r = length(d);
    float wave = r - age * 0.42;
    float ring = sin(wave * 46.0) * smoothstep(0.09, 0.0, abs(wave)) * (1.0 - age) * smoothstep(0.5, 0.35, r);
    return d / max(r, 1.0e-3) * ring;
}

vec2 st_ripples(vec2 worldXZ, float amount) {
    if (amount <= 0.01) return vec2(0.0);
    float t = StCamera.w;
    return st_ripple_layer(worldXZ * 1.9, t, amount) + st_ripple_layer(worldXZ * 2.7 + vec2(7.3, 3.1), t + 0.37, amount);
}
