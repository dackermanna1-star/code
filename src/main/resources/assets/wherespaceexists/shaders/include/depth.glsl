#version 330

// Two depth buffers describe the scene: one for the planet, one for real chunks and entities.
uniform sampler2D PlanetDepth;
uniform sampler2D SceneDepth;

float distanceFrom(mat4 inverse, vec2 uv, float depth) {
    vec4 p = inverse * vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0);
    return length(p.xyz / p.w);
}

// Distance in blocks to whatever is visible at this pixel, or a huge number for open sky.
float sceneDistance(vec2 uv, ivec2 pixel) {
    float scene = texelFetch(SceneDepth, pixel, 0).r;
    if (scene < 1.0) return distanceFrom(InvSceneProj, uv, scene);
    float planet = texelFetch(PlanetDepth, pixel, 0).r;
    return planet < 1.0 ? distanceFrom(InvViewProj, uv, planet) : 1e9;
}
