#version 330

#moj_import <minecraft:fog.glsl>
#moj_import <minecraft:dynamictransforms.glsl>

in float sphericalVertexDistance;
in float cylindricalVertexDistance;
in vec4 vertexColor;
in vec3 fromLamp;
in vec3 lampNormal;
flat in float high;

out vec4 fragColor;

void main() {
    if (fromLamp.z < 0.05) {
        discard;
    }

    float d = length(fromLamp);
    vec2 a = fromLamp.xy / fromLamp.z;
    // Dipped beams are cut off just below level, a touch higher on the kerb side.
    float cut = mix(0.012 + 0.05 * smoothstep(0.02, 0.25, -a.x), 0.22, high);
    float lid = 1.0 - smoothstep(cut - 0.03, cut + 0.02, a.y);
    float wide = exp(-a.x * a.x / 0.16) * 0.62 + exp(-a.x * a.x / 0.02) * mix(0.55, 1.1, high);
    float deep = exp(min(a.y, 0.0) * 2.4);
    float reach = mix(9.0, 17.0, high);
    float fall = 1.0 / (1.0 + (d * d) / (reach * reach));
    float facing = clamp(dot(normalize(lampNormal), -fromLamp / d) * 5.0 + 0.1, 0.0, 1.0);
    float level = clamp(wide * lid * deep * fall * facing * 1.25, 0.0, 1.0) * smoothstep(0.05, 0.9, fromLamp.z);
    float end = mix(27.0, 42.0, high);
    level *= 1.0 - smoothstep(end * 0.6, end * 0.97, fromLamp.z);
    float fogged = total_fog_value(sphericalVertexDistance, cylindricalVertexDistance, FogEnvironmentalStart, FogEnvironmentalEnd, FogRenderDistanceStart, FogRenderDistanceEnd);
    fragColor = vec4(vertexColor.rgb * level * (1.0 - fogged * FogColor.a), 1.0) * ColorModulator;
}
