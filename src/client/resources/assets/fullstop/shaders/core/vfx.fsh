#version 330

// Every effect in the mod goes through this one shader, so light and smoke can be depth-sorted together.
// info.x = additivity (0-255) | softness (0-31) << 8
// info.y = erosion   (0-255) | atlas cell (0-15, 16 = whole texture) << 8

uniform sampler2D Sampler0;
uniform sampler2D SceneDepth;

layout(std140) uniform VfxInfo {
    vec4 Lens; // near, far, time, unused
};

in vec2 local;
in vec4 tint;
flat in ivec2 info;

out vec4 fragColor;

float viewDistance(float depth) {
    float z = depth * 2.0 - 1.0;
    return 2.0 * Lens.x * Lens.y / (Lens.y + Lens.x - z * (Lens.y - Lens.x));
}

void main() {
    int cell = info.y >> 8;
    vec2 uv = local;
    if (cell < 16) {
        uv = clamp(fract(local), 0.004, 0.996);
        uv = (uv + vec2(cell & 3, cell >> 2)) * 0.25;
    }
    vec4 tex = texture(Sampler0, uv);

    // dissolve from the thin parts inward rather than fading uniformly
    float erode = float(info.y & 255) / 255.0;
    float a = tex.a * smoothstep(erode, min(1.0, erode + 0.3), tex.a + 0.0001);
    a *= tint.a;

    int soft = (info.x >> 8) & 31;
    if (soft > 0) {
        float behind = viewDistance(texelFetch(SceneDepth, ivec2(gl_FragCoord.xy), 0).r) - viewDistance(gl_FragCoord.z);
        a *= clamp(behind / (float(soft) * 0.25), 0.0, 1.0);
    }
    float add = float(info.x & 255) / 255.0;
    // smoke thins out right in front of the lens instead of blinding the player
    if (soft > 0) a *= mix(smoothstep(0.5, 4.0, viewDistance(gl_FragCoord.z)), 1.0, add);
    if (a < 0.002) discard;

    fragColor = vec4(tex.rgb * tint.rgb * a, a * (1.0 - add));
}
