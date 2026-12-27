#version 330

// Everything the planet, sky and clouds need to know about this frame.
layout(std140) uniform PlanetFrame {
    mat4 ViewProj;       // camera-relative world space to clip space, with the planet's own depth range
    mat4 InvViewProj;
    mat4 InvSceneProj;   // clip space back to camera-relative world space, for vanilla's own depth range
    vec4 Planet;         // radius, camera altitude above sea level, terrain height scale, seconds
    vec4 Air;            // km of real Earth per block, camera altitude in km, exposure, 0..1 "in space"
    vec4 Sun;            // direction to the sun, brightness of the night sky
    vec4 Moon;           // direction to the moon, illuminated fraction
    vec4 SkyLight;       // colour of open sky in the vanilla lightmap, 0..1 blend towards physical lighting
    vec4 Weather;        // rain 0..1, cloud base altitude, cloud thickness, cloud opacity
    vec4 CloudOrigin;    // camera position within the cloud map (xy), scale and offset from planet depth to vanilla depth (zw)
    vec4 ChunkMask;      // camera position within the chunk mask, 1/mask size in blocks, 0..1 fade from chunks to planet
    vec4 Viewport;       // width, height, smooth-level morph start, star rotation
    vec4 Levels[8];      // spacing, fade-in 0..1, 1 if blocky, 1 if a coarser level exists
};

const float EARTH = 6360.0;       // km, solid ground
const float AIR_TOP = 6460.0;     // km, edge of the modelled atmosphere
const float PI = 3.14159265;

vec3 toLinear(vec3 c) {
    return pow(max(c, 0.0), vec3(2.2));
}

// Leaves ordinary block colours exactly as vanilla draws them and rolls off only what would clip.
vec3 toDisplay(vec3 c) {
    const float knee = 0.72;
    c = max(c, 0.0);
    vec3 shoulder = knee + (1.0 - knee) * (1.0 - exp(-(c - knee) / (1.0 - knee)));
    c = mix(c, shoulder, step(knee, c));
    return pow(c, vec3(1.0 / 2.2));
}

// Breaks up banding in smooth gradients.
vec3 dither(vec3 c, vec2 pixel) {
    float n = fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
    return c + (n - 0.5) / 255.0;
}
