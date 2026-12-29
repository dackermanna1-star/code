#version 330

#moj_import <stratus:env.glsl>

in vec2 stUv;
in vec4 stColor;
in vec3 stRelative;
out vec4 fragColor;

float ellipse(vec2 p, vec2 center, vec2 radius) {
    return length((p - center) / radius);
}

void main() {
    vec2 p = stUv * 2.0 - 1.0;
    float shape = min(ellipse(p, vec2(0.0, 0.32), vec2(0.62, 0.56)), ellipse(p, vec2(0.0, -0.58), vec2(0.48, 0.34)));
    float tread = 0.8 + 0.2 * step(0.5, fract(p.y * 4.0));
    float alpha = (1.0 - smoothstep(0.75, 1.0, shape)) * tread * stColor.a * exp(-length(stRelative) * (StFog.x + StFog.y));
    if (alpha < 0.01) discard;
    fragColor = vec4(stColor.rgb, alpha);
}
