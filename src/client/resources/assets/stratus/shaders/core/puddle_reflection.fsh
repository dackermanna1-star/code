#version 330

// Screen-space reflections restricted to puddles. The terrain shader has already mirrored the sky; this pass replaces
// that with scene content wherever the traced ray finds something on screen.

#moj_import <stratus:env.glsl>
#moj_import <stratus:surface.glsl>

uniform sampler2D DepthSampler;
uniform sampler2D SceneSampler;
uniform sampler2D StratusNoise;
uniform sampler2D StratusTop;

in vec2 texCoord;
out vec4 fragColor;

vec3 position_at(vec2 uv, float depth) {
    vec4 p = StInvViewProj * vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0);
    return p.xyz / p.w;
}

void main() {
    float depth = texelFetch(DepthSampler, ivec2(gl_FragCoord.xy), 0).r;
    if (depth >= 1.0) discard;

    vec3 relative = position_at(texCoord, depth);
    float distanceXZ = length(relative.xz);
    if (distanceXZ > 56.0 || relative.y > -0.15) discard;

    vec3 world = relative + StCamera.xyz;
    StColumn column = st_column(StratusTop, world.xz);
    // Only the upper face of the highest block can hold a puddle; this also rejects mobs and plants standing in it.
    if (abs(world.y - column.top) > 0.04 || column.precipitation != 1) discard;

    float affinity = textureLod(StratusTop, world.xz / 256.0, 0.0).b;
    float puddle = st_puddle(st_puddle_noise(StratusNoise, world.xz), affinity);
    if (puddle < 0.05) discard;

    vec2 ripple = st_ripples(world.xz, clamp(StPrecip.x * 1.4, 0.0, 1.0)) * clamp(1.0 - distanceXZ / 40.0, 0.0, 1.0);
    vec3 normal = normalize(vec3(ripple.x * 0.10, 1.0, ripple.y * 0.10));
    vec3 viewDir = normalize(relative);
    vec3 dir = reflect(viewDir, normal);

    float travelled = 0.12;
    float stride = 0.35;
    float jitter = 0.5 + 0.5 * st_dither(gl_FragCoord.xy);
    bool hit = false;
    vec2 hitUv = vec2(0.0);
    for (int i = 0; i < 18; i++) {
        float t = travelled + stride * jitter;
        vec4 clip = StViewProj * vec4(relative + dir * t, 1.0);
        if (clip.w <= 0.0) break;
        vec3 ndc = clip.xyz / clip.w;
        if (any(greaterThan(abs(ndc.xy), vec2(1.0)))) break;
        vec2 uv = ndc.xy * 0.5 + 0.5;
        float sceneDepth = textureLod(DepthSampler, uv, 0.0).r;
        if (sceneDepth < 1.0) {
            float sceneDistance = length(position_at(uv, sceneDepth));
            float behind = length(relative + dir * t) - sceneDistance;
            if (behind > 0.0 && behind < stride * 1.6 + 0.4) {
                hit = true;
                hitUv = uv;
                break;
            }
        }
        travelled += stride;
        stride *= 1.28;
    }

    if (!hit) discard;

    float facing = clamp(-dot(viewDir, normal), 0.0, 1.0);
    float fresnel = 0.06 + 0.90 * pow(1.0 - facing, 5.0);
    vec2 edge = smoothstep(vec2(0.0), vec2(0.08), hitUv) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - hitUv);
    float alpha = puddle * clamp(fresnel * 1.6, 0.0, 0.9) * edge.x * edge.y * (1.0 - smoothstep(40.0, 56.0, distanceXZ));
    fragColor = vec4(textureLod(SceneSampler, hitUv, 0.0).rgb, alpha);
}
