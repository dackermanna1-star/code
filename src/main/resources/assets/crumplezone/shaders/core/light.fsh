#version 330

#moj_import <minecraft:fog.glsl>
#moj_import <minecraft:dynamictransforms.glsl>

uniform sampler2D Sampler0;

in vec4 tint;
in vec2 texel;
in float sphericalVertexDistance;
in float cylindricalVertexDistance;

out vec4 fragColor;

void main() {
    if (any(lessThan(texel, vec2(0.0))) || any(greaterThan(texel, vec2(1.0)))) {
        discard;
    }
    vec4 t = texture(Sampler0, texel);
    float mist = total_fog_value(sphericalVertexDistance, cylindricalVertexDistance, FogEnvironmentalStart, FogEnvironmentalEnd, FogRenderDistanceStart, FogRenderDistanceEnd) * FogColor.a;
    // Added to the picture, so fading into fog means fading to nothing.
    fragColor = vec4(t.rgb * t.a * tint.rgb * tint.a * (1.0 - mist), 1.0);
}
