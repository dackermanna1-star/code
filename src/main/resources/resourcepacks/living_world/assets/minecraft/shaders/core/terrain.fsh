#version 330

#moj_import <minecraft:fog.glsl>
#moj_import <minecraft:globals.glsl>
#moj_import <minecraft:chunksection.glsl>

uniform sampler2D Sampler0;

in float sphericalVertexDistance;
in float cylindricalVertexDistance;
in vec4 vertexColor;
in vec2 texCoord0;
in vec3 viewPos;
in vec3 surfacePos;
flat in vec3 surfaceNormal;
in float exposure;

out vec4 fragColor;

vec4 sampleNearest(sampler2D sampler, vec2 uv, vec2 pixelSize, vec2 du, vec2 dv, vec2 texelScreenSize) {
    // Convert our UV back up to texel coordinates and find out how far over we are from the center of each pixel
    vec2 uvTexelCoords = uv / pixelSize;
    vec2 texelCenter = round(uvTexelCoords) - 0.5f;
    vec2 texelOffset = uvTexelCoords - texelCenter;

    // Move our offset closer to the texel center based on texel size on screen
    texelOffset = (texelOffset - 0.5f) * pixelSize / texelScreenSize + 0.5f;
    texelOffset = clamp(texelOffset, 0.0f, 1.0f);

    uv = (texelCenter + texelOffset) * pixelSize;
    return textureGrad(sampler, uv, du, dv);
}

vec4 sampleNearest(sampler2D source, vec2 uv, vec2 pixelSize) {
    vec2 du = dFdx(uv);
    vec2 dv = dFdy(uv);
    vec2 texelScreenSize = sqrt(du * du + dv * dv);
    return sampleNearest(source, uv, pixelSize, du, dv, texelScreenSize);
}

// Rotated Grid Super-Sampling
vec4 sampleRGSS(sampler2D source, vec2 uv, vec2 pixelSize) {
    vec2 du = dFdx(uv);
    vec2 dv = dFdy(uv);

    vec2 texelScreenSize = sqrt(du * du + dv * dv);
    float maxTexelSize = max(texelScreenSize.x, texelScreenSize.y);

    float minPixelSize = min(pixelSize.x, pixelSize.y);

    float transitionStart = minPixelSize * 1.0;
    float transitionEnd = minPixelSize * 2.0;
    float blendFactor = smoothstep(transitionStart, transitionEnd, maxTexelSize);

    float duLength = length(du);
    float dvLength = length(dv);
    float minDerivative = min(duLength, dvLength);
    float maxDerivative = max(duLength, dvLength);

    float effectiveDerivative = sqrt(minDerivative * maxDerivative);

    float mipLevelExact = max(0.0, log2(effectiveDerivative / minPixelSize));

    float mipLevelLow = floor(mipLevelExact);
    float mipLevelHigh = mipLevelLow + 1.0;
    float mipBlend = fract(mipLevelExact);

    const vec2 offsets[4] = vec2[](
    vec2(0.125, 0.375),
    vec2(-0.125, -0.375),
    vec2(0.375, -0.125),
    vec2(-0.375, 0.125)
    );

    vec4 rgssColorLow = vec4(0.0);
    vec4 rgssColorHigh = vec4(0.0);
    for (int i = 0; i < 4; ++i) {
        vec2 sampleUV = uv + offsets[i] * pixelSize;
        rgssColorLow += textureLod(source, sampleUV, mipLevelLow);
        rgssColorHigh += textureLod(source, sampleUV, mipLevelHigh);
    }
    rgssColorLow *= 0.25;
    rgssColorHigh *= 0.25;

    vec4 rgssColor = mix(rgssColorLow, rgssColorHigh, mipBlend);

    vec4 nearestColor = sampleNearest(source, uv, pixelSize, du, dv, texelScreenSize);

    return mix(nearestColor, rgssColor, blendFactor);
}

float hash(vec2 p) {
    p = fract(p * vec2(0.1031, 0.1030));
    p += dot(p, p.yx + 33.33);
    return fract((p.x + p.y) * p.x * 57.31);
}

float valueNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// Expanding rings where drops land. One drop per cell and round, on the block's own pixel grid.
float ripples(vec2 p, float rain) {
    float clock = GameTime * 1500.0;
    float sum = 0.0;
    for (int k = 0; k < 2; k++) {
        vec2 q = p * 1.7 + float(k) * 13.7;
        vec2 cell = floor(q);
        float phase = clock + hash(cell + 7.0);
        float round_ = floor(phase), age = phase - round_;
        vec2 at = vec2(hash(cell + round_ * 0.37), hash(cell.yx + round_ * 0.71 + 3.0)) * 0.6 + 0.2;
        float d = length(q - cell - at);
        sum += step(hash(cell + round_), rain) * smoothstep(0.07, 0.0, abs(d - age * 0.42)) * (1.0 - age);
    }
    return sum;
}

// Rain darkens what it soaks into and leaves a film on level ground that mirrors the sky at low angles.
vec3 wet(vec3 color, float wetness, float rain) {
    float amount = wetness * exposure;
    float level_ = smoothstep(0.6, 0.95, surfaceNormal.y);
    vec2 p = (floor(surfacePos.xz * 16.0 + 0.001) + 0.5) / 16.0;
    float film = level_ * smoothstep(0.42, 0.62, valueNoise(p * 0.37) * 0.7 + valueNoise(p * 1.9) * 0.3 + (wetness - 1.0) * 0.4);
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    vec3 soaked = mix(vec3(luma), color, 1.18) * mix(0.80, 0.62, film);
    color = mix(color, soaked, amount);
    vec3 view = normalize(viewPos);
    float facing = clamp(-view.y, 0.0, 1.0);
    float fresnel = 0.05 + 0.75 * pow(1.0 - facing, 4.0);
    vec3 sky = FogColor.rgb * (0.65 + 0.35 * luma);
    color = mix(color, sky, amount * film * fresnel);
    if (rain > 0.0 && level_ > 0.0 && dot(viewPos, viewPos) < 900.0) {
        color += sky * ripples(p, rain) * (0.10 + 0.16 * film) * amount * level_;
    }
    return color;
}

void main() {
    vec4 color = ((UseRgss & 1) == 1 ? sampleRGSS(Sampler0, texCoord0, 1.0f / TextureSize) : sampleNearest(Sampler0, texCoord0, 1.0f / TextureSize)) * vertexColor;
    int wetness = (UseRgss >> 16) & 255;
    if (wetness > 0 && exposure > 0.0) {
        color.rgb = wet(color.rgb, float(wetness) / 255.0, float((UseRgss >> 24) & 127) / 127.0);
    }
    color = mix(FogColor * vec4(1, 1, 1, color.a), color, ChunkVisibility);
#ifdef ALPHA_CUTOUT
    if (color.a < ALPHA_CUTOUT) {
        discard;
    }
#endif
    fragColor = apply_fog(color, sphericalVertexDistance, cylindricalVertexDistance, FogEnvironmentalStart, FogEnvironmentalEnd, FogRenderDistanceStart, FogRenderDistanceEnd, FogColor);
}
