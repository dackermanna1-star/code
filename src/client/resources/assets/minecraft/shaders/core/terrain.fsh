#version 330

// Vanilla 1.21.11 terrain fragment shader extended with wetness, puddles, snow dusting, cloud shadows and lightning.

#moj_import <minecraft:fog.glsl>
#moj_import <minecraft:globals.glsl>
#moj_import <minecraft:chunksection.glsl>
#moj_import <stratus:env.glsl>
#moj_import <stratus:surface.glsl>

uniform sampler2D Sampler0;
uniform sampler2D StratusNoise;
uniform sampler2D StratusTop;

in float sphericalVertexDistance;
in float cylindricalVertexDistance;
in vec4 vertexColor;
in vec2 texCoord0;
in vec3 stRelative;
in vec3 stTint;
in float stSkyLight;
flat in vec3 stNormal;
flat in int stKind;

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

// How much a material darkens and how glossy its water film is, indexed by surface kind.
const float ST_DARKEN[8] = float[](0.30, 0.38, 0.33, 0.27, 0.06, 0.20, 0.0, 0.0);
const float ST_GLOSS[8] = float[](0.22, 0.30, 0.12, 0.50, 0.85, 0.30, 0.0, 0.0);

struct StExposure {
    float amount;       // 0 sheltered .. 1 open to the sky
    float wettable;     // 0 in biomes without rain
    float snowy;        // 1 where precipitation falls as snow
};

StExposure st_exposure(vec3 world, vec3 normal, float mapWeight) {
    float skyExposure = smoothstep(0.86, 0.95, stSkyLight);
    if (mapWeight <= 0.0) return StExposure(skyExposure, 1.0, 0.0);

    // Vertical faces are judged by the column in front of them.
    vec2 xz = world.xz + normal.xz * 0.5;
    StColumn column = st_column(StratusTop, xz);
    float open = step(column.top, world.y + 0.12);
    if (normal.y > 0.5) {
        // Drops blow in under the edge of a roof, so the dry line is soft and irregular.
        vec2 upwind = xz - StWind.xy * (0.35 + 0.05 * StWind.z) + (texture(StratusNoise, world.xz / 16.0).a - 0.5) * 0.5;
        float upwindTop = st_column(StratusTop, upwind).top;
        float nearEdge = step(upwindTop, world.y + 0.12);
        open = max(open * (upwindTop > world.y + 2.5 ? 0.55 : 1.0), nearEdge * 0.45 * step(0.5, stSkyLight));
    } else if (stKind == ST_KIND_FOLIAGE) {
        // Water trickles down through a canopy.
        open = max(open, 0.6 * smoothstep(0.55, 0.9, stSkyLight));
    }

    float amount = mix(skyExposure, open, mapWeight);
    return StExposure(amount, mix(1.0, column.precipitation == 0 ? 0.0 : 1.0, mapWeight), column.precipitation == 2 ? mapWeight : 0.0);
}

// Beads and runnels on window panes. Returns the brightness of the refracted highlight.
float st_window_drops(vec3 world, vec3 normal, float amount) {
    vec2 uv = vec2(dot(world.xz, vec2(-normal.z, normal.x)), world.y);
    // Static beads.
    vec2 beadCell = floor(uv * 11.0);
    vec2 beadPos = fract(uv * 11.0) - 0.5 - (st_hash22(beadCell) - 0.5) * 0.6;
    float bead = step(st_hash12(beadCell + 3.7), amount * 0.55) * smoothstep(0.16, 0.10, length(beadPos));
    // Runnels: a head slides down and leaves a thinning trail.
    float lane = floor(uv.x * 7.0);
    float seed = st_hash12(vec2(lane, 11.0));
    float run = fract(uv.y * 0.55 + StCamera.w * (0.10 + 0.22 * seed) + seed * 7.0);
    float wobble = sin(uv.y * 9.0 + seed * 40.0) * 0.12;
    float x = abs(fract(uv.x * 7.0) - 0.5 + wobble);
    float trail = smoothstep(0.10, 0.04, x) * smoothstep(0.28, 0.0, run) * step(seed, amount * 0.8);
    return max(bead, trail);
}

vec3 st_shade_surface(vec3 color, vec3 albedo, vec3 world, vec3 normal, out float windowDrops) {
    windowDrops = 0.0;
    vec3 viewDir = normalize(stRelative);
    float distanceXZ = length(stRelative.xz);
    float light = clamp(st_luma(vertexColor.rgb) / max(st_luma(stTint), 0.05), 0.0, 1.0);

    // Drifting cloud shadows. Skylight keeps them out of interiors.
    if (StCloudFx.y > 0.0) {
        float sunlit = StSunDir.w * smoothstep(0.75, 0.97, stSkyLight);
        if (sunlit > 0.01) {
            color *= 1.0 - StCloudFx.y * sunlit * st_cloud_shadow(StratusNoise, world);
        }
    }

    float wetGlobal = StPrecip.z * StSurfaceFx.x;
    float snowGlobal = StGround.y * StSurfaceFx.w;
    bool water = stKind == ST_KIND_WATER;
    if (wetGlobal + snowGlobal > 0.01 && (stKind != ST_KIND_INERT) && stSkyLight > 0.2) {
        StExposure exposure = st_exposure(world, normal, st_map_weight(stRelative.xz));
        float rainAmount = clamp(StPrecip.x * 1.4, 0.0, 1.0) * exposure.wettable * (1.0 - exposure.snowy);
        float detail = texture(StratusNoise, world.xz / 32.0 + world.y / 24.0).a;

        if (water) {
            // Lakes only need rings; the tint and transparency stay vanilla.
            if (normal.y > 0.7 && distanceXZ < 48.0) {
                vec2 ripple = st_ripples(world.xz, rainAmount * exposure.amount);
                float glint = max(dot(ripple, normalize(vec2(0.6, 0.8))), 0.0);
                color += st_sky(StratusNoise, world, vec3(0.0, 1.0, 0.0)) * glint * 0.35 * (1.0 - distanceXZ / 48.0);
            }
        } else {
            float wet = wetGlobal * exposure.amount * exposure.wettable * (1.0 - exposure.snowy);
            if (abs(normal.y) < 0.5) {
                // Walls: the windward side gets soaked, streaks run down the lee side.
                float windward = clamp(0.5 - 0.7 * dot(normal.xz, StWind.xy), 0.0, 1.0);
                float streak = texture(StratusNoise, vec2(dot(world.xz, vec2(-normal.z, normal.x)) / 12.0, world.y / 160.0)).a;
                wet *= mix(0.25 + 0.55 * streak, 1.0, windward);
            } else if (normal.y < -0.5) {
                wet *= 0.15;
            }

            float puddle = 0.0;
            float mud = 0.0;
            if (normal.y > 0.9 && stKind != ST_KIND_FOLIAGE && wet > 0.05) {
                float affinity = textureLod(StratusTop, world.xz / 256.0, 0.0).b;
                affinity = mix(0.45, affinity, st_map_weight(stRelative.xz));
                puddle = st_puddle(st_puddle_noise(StratusNoise, world.xz), affinity) * smoothstep(0.4, 0.8, exposure.amount);
                if (stKind == ST_KIND_SOIL) {
                    mud = StGround.x * exposure.amount * smoothstep(0.25, 0.75, detail + 0.35 * puddle);
                }
            }

            // A soaked porous material scatters less light: darker and slightly more saturated.
            float soak = wet * (0.75 + 0.35 * detail);
            float base = ST_DARKEN[stKind];
            if (stKind == ST_KIND_SOIL) {
                // Turf: the biome tint tells grass-covered faces from bare soil. Blades hold less water than earth.
                float turf = smoothstep(0.08, 0.25, 1.0 - min(stTint.r, min(stTint.g, stTint.b)) / max(max(stTint.r, max(stTint.g, stTint.b)), 0.01));
                base = mix(base, 0.23, turf);
                mud *= 1.0 - 0.75 * turf;
            }
            float darken = clamp(base * soak + 0.22 * mud + 0.16 * puddle, 0.0, 0.7);
            color = max(mix(vec3(st_luma(color)), color, 1.0 + 0.22 * soak), 0.0) * (1.0 - darken);
            color = mix(color, color * vec3(0.92, 0.80, 0.66), mud * 0.7);

            float gloss = ST_GLOSS[stKind] * wet * (0.6 + 0.5 * detail) + mud * 0.25;
            float film = max(gloss, puddle);
            if (film > 0.02 && StSurfaceFx.z > 0.5) {
                vec3 n = normal;
                if (puddle > 0.0) {
                    vec2 ripple = distanceXZ < 40.0 ? st_ripples(world.xz, rainAmount) * (1.0 - distanceXZ / 40.0) : vec2(0.0);
                    float chop = min(StWind.z / 40.0, 0.35);
                    vec2 waves = (texture(StratusNoise, (world.xz - StScroll.xy * 0.5) / 5.0).ba - 0.5) * chop * 0.10;
                    n = normalize(vec3(ripple.x * 0.16 + waves.x, 1.0, ripple.y * 0.16 + waves.y));
                }

                float facing = clamp(-dot(viewDir, n), 0.0, 1.0);
                // Rough wet ground has a dim, wide reflection; puddles are smooth water.
                float grazing = pow(1.0 - facing, 5.0);
                // Water reflects about 4% when seen from above, but the real sky is also many times brighter than wet
                // ground. A frame without high dynamic range cannot show that ratio, so the puddle floor is raised.
                float fresnel = mix(0.04 + 0.45 * grazing, 0.26 + 0.70 * grazing, puddle);
                vec3 reflected = reflect(viewDir, n);
                reflected.y = abs(reflected.y);
                float skyVisible = smoothstep(0.55, 0.95, stSkyLight);
                vec3 mirror = st_sky(StratusNoise, world, reflected);
                float sunGlint = pow(max(dot(reflected, StSunDir.xyz), 0.0), mix(60.0, 700.0, puddle)) * StSunDir.w;
                mirror += StSunColor.rgb * sunGlint * mix(0.5, 3.0, puddle);
                color = mix(color, mirror, clamp(fresnel * film * skyVisible, 0.0, 0.92));
            }

            if (snowGlobal > 0.01 && exposure.snowy > 0.5 && normal.y > 0.5) {
                // Dusting grows from scattered patches to a closed blanket.
                float cover = smoothstep(detail - 0.12, detail + 0.12, snowGlobal * 1.15) * exposure.amount;
                cover *= stKind == ST_KIND_FOLIAGE ? 0.75 : 0.95;
                color = mix(color, vec3(0.93, 0.96, 1.0) * light, cover);
            }

            if (stKind == ST_KIND_SMOOTH && abs(normal.y) < 0.5 && distanceXZ < 24.0 && rainAmount > 0.02) {
                // Seen from indoors the visible face belongs to the dry side, so also test the far side of the pane.
                // Wind carries some drops in under an overhanging roof.
                float outside = max(exposure.amount, step(st_column(StratusTop, world.xz - normal.xz * 1.5).top, world.y + 0.12));
                outside = max(outside, 0.6 * step(st_column(StratusTop, world.xz - normal.xz * 2.6).top, world.y + 0.12));
                outside = max(outside, 0.6 * step(st_column(StratusTop, world.xz + normal.xz * 2.6).top, world.y + 0.12));
                windowDrops = st_window_drops(world, normal, rainAmount * outside) * outside * (1.0 - distanceXZ / 24.0);
            }
        }
    }

    if (StLightning.w > 0.001) {
        vec3 toFlash = StLightning.xyz - stRelative;
        float d = length(toFlash);
        float falloff = StLightning.w / (1.0 + st_sq(d / 110.0));
        float facing = 0.45 + 0.55 * max(dot(normal, toFlash / d), 0.0);
        color += albedo * vec3(0.78, 0.86, 1.0) * falloff * facing * smoothstep(0.35, 0.95, stSkyLight);
    }

    return color;
}

void main() {
    vec4 texel = UseRgss == 1 ? sampleRGSS(Sampler0, texCoord0, 1.0f / TextureSize) : sampleNearest(Sampler0, texCoord0, 1.0f / TextureSize);
    vec4 color = texel * vertexColor;

    vec3 normal = stNormal;
    if (stKind == ST_KIND_WATER) {
        // Fluid meshes always claim to face up.
        normal = normalize(cross(dFdx(stRelative), dFdy(stRelative)));
        normal *= dot(normal, stRelative) > 0.0 ? -1.0 : 1.0;
    }

    float windowDrops;
    color.rgb = st_shade_surface(color.rgb, texel.rgb * stTint, stRelative + StCamera.xyz, normal, windowDrops);
    if (windowDrops > 0.35) {
        // Clear glass is cut out, so drops have to bring their own coverage.
        color = vec4(mix(color.rgb, mix(StHorizon.rgb, StZenith.rgb, 0.4) * 1.1, 0.75), max(color.a, 0.8));
    }

    color = mix(FogColor * vec4(1, 1, 1, color.a), color, ChunkVisibility);
#ifdef ALPHA_CUTOUT
    if (color.a < ALPHA_CUTOUT) {
        discard;
    }
#endif
    fragColor = apply_fog(color, sphericalVertexDistance, cylindricalVertexDistance, FogEnvironmentalStart, FogEnvironmentalEnd, FogRenderDistanceStart, FogRenderDistanceEnd, FogColor);
}
