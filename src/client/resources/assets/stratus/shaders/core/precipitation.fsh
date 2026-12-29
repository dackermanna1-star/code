#version 330

in vec2 stUv;
flat in vec4 stColor;
out vec4 fragColor;

void main() {
#ifdef SNOW
    float shape = 1.0 - smoothstep(0.35, 1.0, length(stUv));
#else
    // Brightest at the leading end, like a motion-blurred lens-shaped drop.
    float along = smoothstep(-1.0, -0.2, -stUv.y) * 0.55 + 0.45;
    float shape = (1.0 - stUv.x * stUv.x) * (1.0 - pow(abs(stUv.y), 6.0)) * along;
#endif
    fragColor = vec4(stColor.rgb, stColor.a * shape);
    if (fragColor.a < 0.003) discard;
}
