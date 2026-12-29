#version 330

#moj_import <criticality:frame.glsl>
#moj_import <criticality:hdr.glsl>

uniform sampler2D SceneDepth;
uniform sampler2D SmokePuffs;
uniform sampler2D Flames;

in vec2 spriteA;
in vec2 spriteB;
in float blend;
in vec4 tint;
in vec4 heat;
in vec3 position;
flat in int kind;
out vec4 fragColor;

void main() {
    vec2 uv = gl_FragCoord.xy / Screen.xy;
    float depth = textureLod(SceneDepth, uv, 0.0).r;
    float scene = depth >= 1.0 ? 1e6 : length(unproject(uv, depth));
    float soft = clamp((scene - length(position)) / heat.a, 0.0, 1.0);
    if (soft <= 0.0) {
        discard;
    }
    vec3 rgb;
    float alpha;
    if (kind == 1) {
        vec2 f = mix(texture(Flames, spriteA).rg, texture(Flames, spriteB).rg, blend);
        float body = f.r * tint.a * soft;
        // Flames emit and barely occlude; soot darkens only the cool outer sheath.
        rgb = incandescence(0.55 + 1.15 * f.g) * body * 1.1 * exp(-length(position) * Haze.w);
        alpha = body * 0.35;
    } else {
        vec3 s = texture(SmokePuffs, spriteA).rgb;
        alpha = s.r * tint.a * soft;
        rgb = tint.rgb * (0.45 + 1.1 * s.g) * alpha + heat.rgb * s.b * s.r * tint.a * soft;
    }
    if (alpha < 0.002) {
        discard;
    }
#ifdef LDR_TARGETS
    // Blending happens in the packed space of the fallback target, which is close enough for thin sprites.
    fragColor = vec4(sqrt(rgb / (1.0 + rgb)) * sqrt(alpha), alpha);
#else
    fragColor = vec4(rgb, alpha);
#endif
}
