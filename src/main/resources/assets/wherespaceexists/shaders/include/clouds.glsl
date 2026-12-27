#version 330

// Cloud map channels: r = weather systems, g = cloud clumps, b = fine detail, a = high thin cloud.
const float LARGE_PERIOD = 16384.0;
const float CLUMP_PERIOD = 4096.0;
const float DETAIL_PERIOD = 512.0;
const float CLOUD_TEXELS = 512.0;

float cloudLod(float footprint, float period) {
    return log2(max(footprint * CLOUD_TEXELS / period, 1.0));
}

// How much cloud there is above a point on the ground. Above about 0.5 a cloud forms. `footprint` is the size of a
// pixel in blocks there, which picks a matching level of blur so distant clouds never shimmer.
float cloudCover(sampler2D map, vec2 arc, float footprint, float detail, float level) {
    vec2 at = arc + CloudOrigin.xy;
    float systems = textureLod(map, at / LARGE_PERIOD, cloudLod(footprint, LARGE_PERIOD)).r;
    float clumps = textureLod(map, at / CLUMP_PERIOD, cloudLod(footprint, CLUMP_PERIOD)).g;
    float cover = systems * 0.60 + clumps * 0.50 - 0.10;
    if (detail > 0.01) {
        // Unrelated patterns stacked in layers and blended with height: three-dimensional billows from a flat texture.
        const vec2 STRIDE = vec2(0.371, 0.173);
        float slice = level * 5.0;
        float blend = smoothstep(0.0, 1.0, fract(slice));
        float lod = cloudLod(footprint, DETAIL_PERIOD);
        float below = textureLod(map, at / DETAIL_PERIOD + floor(slice) * STRIDE, lod).b;
        float above = textureLod(map, at / DETAIL_PERIOD + (floor(slice) + 1.0) * STRIDE, lod).b;
        cover += (mix(below, above, blend) - 0.5) * 0.45 * detail;
    }
    return cover + Weather.x * 0.45;
}

float cloudShadow(sampler2D map, vec2 arc, vec3 sun, float footprint) {
    vec2 slide = sun.xz / max(sun.y, 0.25) * Weather.y;
    return smoothstep(0.52, 0.74, cloudCover(map, arc + slide, footprint, 0.0, 0.0)) * 0.6 * Weather.w;
}
