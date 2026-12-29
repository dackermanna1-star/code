#version 330

#moj_import <minecraft:fog.glsl>
#moj_import <minecraft:dynamictransforms.glsl>
#moj_import <minecraft:projection.glsl>

uniform sampler2D Sampler0;
#ifdef SOFT
uniform sampler2D DepthSampler;
#endif

in vec4 dustColor;
in vec3 ambient;
in vec2 texCoord0;
in vec3 lightDir;
in float erosion;
in float heat;
in float softness;
in float viewDepth;
in float sphericalVertexDistance;
in float cylindricalVertexDistance;

out vec4 fragColor;

// Rough black-body ramp: white-hot through orange to dull red.
vec3 glow(float t) {
    return vec3(1.0, 0.80, 0.42) * smoothstep(0.45, 1.0, t) * 1.5
         + vec3(1.0, 0.42, 0.10) * smoothstep(0.12, 0.70, t) * 0.9
         + vec3(0.55, 0.10, 0.02) * smoothstep(0.0, 0.35, t) * 0.5;
}

void main() {
    vec4 tex = texture(Sampler0, texCoord0);
    // Dust disperses by thin parts opening up first, not by the whole puff fading evenly.
    float cover = smoothstep(erosion - 0.28, erosion + 0.30, tex.b + 0.30 * (1.0 - erosion));
    float alpha = tex.a * dustColor.a * cover;

#ifdef SOFT
    if (softness > 0.0) {
        float z = texelFetch(DepthSampler, ivec2(gl_FragCoord.xy), 0).r * 2.0 - 1.0;
        float scene = ProjMat[3][2] / (z + ProjMat[2][2]);
        alpha *= clamp((scene - viewDepth) / softness, 0.0, 1.0);
    }
#endif
    // Never let a puff pop against the near plane.
    alpha *= clamp((viewDepth - 0.15) * 0.9, 0.0, 1.0);
    if (alpha < 0.004) {
        discard;
    }

    vec2 n = tex.rg * 2.0 - 1.0;
    vec3 normal = vec3(n.x, -n.y, sqrt(max(1.0 - dot(n, n), 0.0)));
    float lit = dot(normal, lightDir);
    // Wrapped diffuse, plus light leaking through thin edges when the sun is behind the cloud.
    float diffuse = 0.80 + 0.34 * lit + 0.16 * max(-lightDir.z, 0.0) * (1.0 - tex.a);
    // Embers show through the cracks of cooling smoke.
    // The outside goes dark first, so the cooler a puff is, the more its glow retreats into the dense folds.
    float cooled = 1.0 - smoothstep(0.35, 0.85, heat);
    float core = mix(1.0, smoothstep(0.30, 0.85, tex.b), cooled);
    float ember = clamp(heat * (0.55 + 0.9 * tex.b) * mix(1.0, core, 0.6), 0.0, 1.2);
    vec3 color = dustColor.rgb * ambient * diffuse;
    color = mix(color, glow(ember), clamp(heat * 1.9, 0.0, 1.0) * core);

    fragColor = apply_fog(vec4(color, alpha), sphericalVertexDistance, cylindricalVertexDistance, FogEnvironmentalStart, FogEnvironmentalEnd, FogRenderDistanceStart, FogRenderDistanceEnd, FogColor) * ColorModulator;
}
