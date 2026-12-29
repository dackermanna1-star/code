#version 330

// Removes the ray-march noise: a depth-aware 3x3 blur followed by clamped temporal accumulation.

#moj_import <stratus:env.glsl>

uniform sampler2D DepthSampler;
uniform sampler2D CurrentSampler;
uniform sampler2D HistorySampler;

in vec2 texCoord;
out vec4 fragColor;

float depth_at(ivec2 lowPixel, ivec2 lowSize, ivec2 fullSize) {
    vec2 uv = (vec2(lowPixel) + 0.5) / vec2(lowSize);
    return texelFetch(DepthSampler, clamp(ivec2(uv * vec2(fullSize)), ivec2(0), fullSize - 1), 0).r;
}

void main() {
    ivec2 lowSize = textureSize(CurrentSampler, 0);
    ivec2 fullSize = textureSize(DepthSampler, 0);
    ivec2 pixel = ivec2(gl_FragCoord.xy);
    float centerDepth = depth_at(pixel, lowSize, fullSize);
    // 1 / (1 - depth) is proportional to view distance for a perspective projection.
    float centerDistance = 1.0 / max(1.0 - centerDepth, 1.0e-6);

    vec4 sum = vec4(0.0);
    vec4 low = vec4(1.0);
    vec4 high = vec4(0.0);
    float total = 0.0;
    for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
            ivec2 p = clamp(pixel + ivec2(x, y), ivec2(0), lowSize - 1);
            vec4 value = texelFetch(CurrentSampler, p, 0);
            float d = 1.0 / max(1.0 - depth_at(p, lowSize, fullSize), 1.0e-6);
            float similar = exp(-abs(d - centerDistance) / centerDistance * 5.0);
            float weight = similar * ((x == 0 && y == 0) ? 1.5 : 1.0);
            sum += value * weight;
            total += weight;
            low = min(low, value);
            high = max(high, value);
        }
    }

    vec4 current = sum / total;
    vec2 uv = (vec2(pixel) + 0.5) / vec2(lowSize);
    float depth = min(centerDepth, 0.99999);
    vec4 position = StInvViewProj * vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0);
    vec4 before = StReproject * vec4(position.xyz / position.w, 1.0);
    vec2 beforeUv = before.xy / before.w * 0.5 + 0.5;
    float weight = StFrame.y;
    if (before.w <= 0.0 || any(lessThan(beforeUv, vec2(0.0))) || any(greaterThan(beforeUv, vec2(1.0)))) {
        weight = 0.0;
    }

    vec4 history = clamp(textureLod(HistorySampler, beforeUv, 0.0), low, high);
    // Half a code value of noise stops 8-bit history from freezing short of its target.
    float grain = (st_dither(gl_FragCoord.yx + StFrame.x * 61.0) - 0.5) / 255.0;
    fragColor = mix(current, history, weight) + grain;
}
