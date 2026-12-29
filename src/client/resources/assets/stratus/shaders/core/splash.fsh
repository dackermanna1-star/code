#version 330

in vec2 stUv;
flat in vec4 stColor;
flat in vec3 stShape;
out vec4 fragColor;

void main() {
    float alpha;
    float age = stShape.x;
    if (stShape.y > 0.5) {
        float r = length(stUv);
        alpha = smoothstep(0.62, 0.82, r) * (1.0 - smoothstep(0.86, 1.0, r));
    } else {
        // Five droplets on ballistic arcs.
        vec2 p = vec2(stUv.x, stUv.y * 0.5 + 0.5);
        alpha = 0.0;
        for (int i = 0; i < 5; i++) {
            float a = (float(i) - 2.0) * 0.42 + sin(stShape.z * 40.0 + float(i) * 2.4) * 0.2;
            float rise = 2.6 * (0.7 + 0.3 * cos(stShape.z * 23.0 + float(i) * 4.1));
            vec2 center = vec2(a * (0.25 + age), rise * age * (1.0 - age));
            float radius = mix(0.17, 0.07, age);
            alpha = max(alpha, 1.0 - smoothstep(radius * 0.5, radius, length((p - center) * vec2(1.0, 0.8))));
        }
    }

    fragColor = vec4(stColor.rgb, stColor.a * alpha);
    if (fragColor.a < 0.01) discard;
}
