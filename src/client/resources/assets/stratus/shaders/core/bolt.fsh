#version 330

#moj_import <stratus:env.glsl>

in vec2 stUv;
in vec4 stColor;
in vec3 stRelative;
out vec4 fragColor;

void main() {
    // u runs across the ribbon: a hot core inside a soft halo.
    float x = abs(stUv.x * 2.0 - 1.0);
    float core = 1.0 - smoothstep(0.05, 0.16, x);
    float halo = pow(1.0 - x, 3.0) * 0.38;
    float haze = exp(-length(stRelative) * (StFog.x + StFogFx.x * 0.35));
    fragColor = vec4(stColor.rgb * (core + halo) * stColor.a * haze, 1.0);
}
