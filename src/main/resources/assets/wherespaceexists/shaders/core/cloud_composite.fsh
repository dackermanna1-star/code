#version 330

#moj_import <wherespaceexists:frame.glsl>
#moj_import <wherespaceexists:depth.glsl>

uniform sampler2D Clouds;

in vec2 uv;
out vec4 fragColor;

// Scales the half-resolution clouds up. Where a ridge or a block crosses the pixel, it takes the cloud sample whose
// depth matches this side of the edge, so outlines stay crisp instead of growing halos.
void main() {
    vec2 size = vec2(textureSize(Clouds, 0));
    vec2 at = uv * size - 0.5;
    ivec2 corner = ivec2(floor(at));
    float here = sceneDistance(uv, ivec2(gl_FragCoord.xy));
    float best = 1e20;
    float worst = 0.0;
    vec4 nearest = vec4(0.0);
    for (int i = 0; i < 4; i++) {
        ivec2 texel = clamp(corner + ivec2(i & 1, i >> 1), ivec2(0), ivec2(size) - 1);
        vec2 center = (vec2(texel) + 0.5) / size;
        float away = abs(log2(sceneDistance(center, ivec2(center * Viewport.xy)) / here));
        worst = max(worst, away);
        if (away < best) {
            best = away;
            nearest = texelFetch(Clouds, texel, 0);
        }
    }
    // Four soft samples average out the noise that hides the steps through the cloud.
    vec2 half_ = 0.5 / size;
    vec4 smoothed = 0.25 * (texture(Clouds, uv + half_) + texture(Clouds, uv - half_)
            + texture(Clouds, uv + vec2(half_.x, -half_.y)) + texture(Clouds, uv + vec2(-half_.x, half_.y)));
    fragColor = worst < 0.2 ? smoothed : nearest;
}
