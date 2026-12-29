#version 330

// Per-frame environment state. The layout is written by EnvironmentUniforms.java; keep both in sync.
layout(std140) uniform StratusEnv {
    mat4 StViewProj;        // camera-relative world space -> clip space
    mat4 StInvViewProj;
    vec4 StCamera;          // xz: camera position modulo 4096, y: true height, w: animation time in seconds
    vec4 StCameraMotion;    // xyz: camera velocity (blocks/s), w: block light at the camera (0..1)
    vec4 StWind;            // xy: direction, z: speed (blocks/s), w: gustiness
    vec4 StScroll;          // xy: gust pattern offset, zw: cloud pattern offset
    vec4 StDrift;           // xy: accumulated downwind drift of rain, zw: of snow (all modulo 4096)
    vec4 StPrecip;          // x: intensity at the camera, y: front severity, z: wetness, w: puddle level
    vec4 StGround;          // x: mud, y: snow cover, z: map radius, w: mean ground height
    vec4 StMotion;          // x: vegetation motion, y: vegetation distance, z: water motion, w: rain on foliage
    vec4 StSunDir;          // xyz: direction towards the brighter of sun and moon, w: direct light strength
    vec4 StSunColor;        // rgb, w: daylight (0 night .. 1 day)
    vec4 StZenith;          // rgb, w: storm darkness
    vec4 StHorizon;         // rgb, w: vanilla render distance in blocks
    vec4 StFog;             // x: haze extinction, y: ground fog extinction, z: ground fog height, w: ray range
    vec4 StCloud;           // x: cover, y: stratiform, z: base height, w: thickness
    vec4 StCloudFx;         // x: view range, y: shadow strength, z: 1 if volumetric clouds are on, w: 1 if localized weather is on
    vec4 StLightning;       // xyz: camera-relative position, w: power
    vec4 StQuality;         // x: fog steps, y: cloud steps, z: light shafts, w: low-res pixel size
    vec4 StSurfaceFx;       // x: wet surfaces, y: puddles, z: reflections, w: snow
    vec4 StFogFx;           // x: extinction inside a full rain curtain, y: snow share, z: cave mist, w: fog on/off
    vec4 StFrame;           // x: temporal jitter, y: history weight, zw: screen size
    mat4 StReproject;       // camera-relative world space of this frame -> clip space of the previous frame
};

#define ST_MAP_SIZE 256
#define ST_KIND_POROUS 0
#define ST_KIND_SOIL 1
#define ST_KIND_SAND 2
#define ST_KIND_STONE 3
#define ST_KIND_SMOOTH 4
#define ST_KIND_FOLIAGE 5
#define ST_KIND_WATER 6
#define ST_KIND_INERT 7

float st_sq(float x) { return x * x; }

float st_luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

float st_hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

vec2 st_hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}

vec3 st_hash31(float p) {
    vec3 p3 = fract(vec3(p) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xxy + p3.yzz) * p3.zyx);
}

// Interleaved gradient noise; its error is easy to remove with a small blur.
float st_dither(vec2 pixel) {
    return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
}

float st_decode_height(vec2 rg) {
    return dot(rg, vec2(255.0 * 256.0, 255.0)) / 16.0 - 2048.0;
}

// 3D value noise from one bilinear fetch: the green channel holds the next z slice.
float st_noise3(sampler2D noiseTex, vec3 p) {
    vec3 i = floor(p);
    vec3 f = p - i;
    f = f * f * (3.0 - 2.0 * f);
    vec2 uv = i.xy + vec2(37.0, 17.0) * i.z + f.xy;
    vec2 rg = textureLod(noiseTex, (uv + 0.5) / 256.0, 0.0).yx;
    return mix(rg.x, rg.y, f.z);
}

// Broad field shared by clouds, storm cells and cloud shadows. Matches WeatherSimulator.stormCell().
float st_weather_field(sampler2D noiseTex, vec2 worldXZ) {
    vec2 p = worldXZ - StScroll.zw;
    return 0.65 * textureLod(noiseTex, p / 4096.0, 0.0).b + 0.35 * textureLod(noiseTex, p / 1024.0, 0.0).b;
}

float st_storm_cell(float field) {
    if (StCloudFx.w < 0.5) return 1.0;
    float cell = clamp((field - (0.85 - StPrecip.y)) / 0.45, 0.0, 1.0);
    return mix(0.3, 1.0, cell * cell * (3.0 - 2.0 * cell));
}

// Fraction of the sun blocked by clouds above a point, cheap enough for terrain shading.
float st_cloud_shadow(sampler2D noiseTex, vec3 world) {
    vec2 toCloud = StSunDir.xz / max(StSunDir.y, 0.2) * max(StCloud.z - world.y, 0.0);
    float field = st_weather_field(noiseTex, world.xz + toCloud);
    return smoothstep(1.02 - StCloud.x, 1.22 - StCloud.x, field + 0.08);
}

// Sky as seen by reflections: gradient plus the cloud deck drifting overhead.
vec3 st_sky(sampler2D noiseTex, vec3 world, vec3 dir) {
    float up = clamp(dir.y, 0.0, 1.0);
    vec3 sky = mix(StHorizon.rgb, StZenith.rgb, sqrt(up));
    vec2 hit = world.xz + dir.xz / max(up, 0.12) * max(StCloud.z - world.y, 16.0);
    float cover = smoothstep(1.0 - StCloud.x - 0.06, 1.0 - StCloud.x + 0.16, st_weather_field(noiseTex, hit));
    vec3 cloud = mix(StHorizon.rgb * 1.12, StHorizon.rgb * 0.55, StZenith.w) + StSunColor.rgb * StSunDir.w * 0.18 * (1.0 - StZenith.w);
    return mix(sky, cloud, cover * 0.85 * smoothstep(0.02, 0.2, up));
}
