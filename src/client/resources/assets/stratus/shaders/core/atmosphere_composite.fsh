#version 330

// Upsamples the atmosphere buffer without bleeding across depth edges and blends it over the scene.

#moj_import <stratus:env.glsl>

uniform sampler2D DepthSampler;
uniform sampler2D AtmosphereSampler;

in vec2 texCoord;
out vec4 fragColor;

float view_distance(float depth) {
    return 1.0 / max(1.0 - depth, 1.0e-6);
}

void main() {
    ivec2 lowSize = textureSize(AtmosphereSampler, 0);
    ivec2 fullSize = textureSize(DepthSampler, 0);
    float center = view_distance(texelFetch(DepthSampler, ivec2(gl_FragCoord.xy), 0).r);
    vec2 coord = texCoord * vec2(lowSize) - 0.5;
    ivec2 base = ivec2(floor(coord));
    vec2 f = coord - vec2(base);

    vec4 sum = vec4(0.0);
    float total = 0.0;
    vec4 nearest = vec4(0.0);
    float best = 1.0e9;
    for (int i = 0; i < 4; i++) {
        ivec2 o = ivec2(i & 1, i >> 1);
        ivec2 p = clamp(base + o, ivec2(0), lowSize - 1);
        vec2 uv = (vec2(p) + 0.5) / vec2(lowSize);
        float d = view_distance(texelFetch(DepthSampler, clamp(ivec2(uv * vec2(fullSize)), ivec2(0), fullSize - 1), 0).r);
        float difference = abs(d - center) / center;
        vec4 value = texelFetch(AtmosphereSampler, p, 0);
        float weight = (o.x == 0 ? 1.0 - f.x : f.x) * (o.y == 0 ? 1.0 - f.y : f.y) * exp(-difference * 8.0);
        sum += value * weight;
        total += weight;
        if (difference < best) {
            best = difference;
            nearest = value;
        }
    }

    vec4 result = total > 1.0e-3 ? sum / total : nearest;
    float grain = (st_dither(gl_FragCoord.xy) - 0.5) / 255.0;
    fragColor = vec4(result.rgb + grain, result.a);
}
