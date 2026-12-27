#version 330

// Cloud map channels: r = weather systems, g = cloud clumps, b = fine detail, a = high thin cloud.
const float LARGE_PERIOD = 16384.0;
const float CLUMP_PERIOD = 4096.0;
const float DETAIL_PERIOD = 512.0;

// How much cloud there is above a point on the ground, 0..1. `softness` widens edges when seen from far away.
float cloudCover(sampler2D map, vec2 arc, float detail) {
    vec2 at = arc + CloudOrigin.xy;
    float systems = texture(map, at / LARGE_PERIOD).r;
    float clumps = texture(map, at / CLUMP_PERIOD).g;
    float cover = systems * 0.62 + clumps * 0.46 - 0.10;
    if (detail > 0.0) {
        cover += (texture(map, at / DETAIL_PERIOD).b - 0.5) * 0.34 * detail;
    }
    return cover + Weather.x * 0.45;
}

float cloudShadow(sampler2D map, vec2 arc, vec3 sun) {
    vec2 slide = sun.xz / max(sun.y, 0.25) * Weather.y;
    return smoothstep(0.50, 0.72, cloudCover(map, arc + slide, 0.0)) * 0.55 * Weather.w;
}
