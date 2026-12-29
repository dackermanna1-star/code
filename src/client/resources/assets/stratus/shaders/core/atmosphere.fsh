#version 330

// Low-resolution ray march through ground fog, haze, rain curtains and the cloud layer.
//
// Single scattering with a constant ambient term. Sunlight is occluded by marching the surface height map towards the
// sun, so shafts follow terrain, trees and buildings as seen from above; overhangs are not resolved.
// Output: premultiplied in-scattered light, alpha = 1 - transmittance.

#moj_import <stratus:env.glsl>
#moj_import <stratus:surface.glsl>

uniform sampler2D DepthSampler;
uniform sampler2D StratusNoise;
uniform sampler2D StratusTop;
uniform sampler2D StratusGround;

in vec2 texCoord;
out vec4 fragColor;

float phase_hg(float cosTheta, float g) {
    float g2 = g * g;
    return (1.0 - g2) / (4.0 * 3.14159265 * pow(1.0 + g2 - 2.0 * g * cosTheta, 1.5));
}

float map_weight(vec2 relativeXZ) {
    float d = max(abs(relativeXZ.x), abs(relativeXZ.y));
    return 1.0 - smoothstep(StGround.z - 12.0, StGround.z, d);
}

float sun_visibility(vec3 world, vec3 relative) {
    if (StQuality.z < 0.5 || StSunDir.w < 0.01) return 1.0;
    float visible = 1.0;
    float d = 1.6;
    for (int i = 0; i < 4; i++) {
        vec3 offset = StSunDir.xyz * d;
        float weight = map_weight(relative.xz + offset.xz);
        if (weight <= 0.0) break;
        float top = st_decode_height(textureLod(StratusTop, (world.xz + offset.xz) / 256.0, 0.0).rg);
        visible *= 1.0 - weight * 0.9 * smoothstep(-0.4, 0.9, top - (world.y + offset.y));
        d *= 2.3;
    }
    return visible;
}

struct Medium {
    float density;
    float ambient;
    vec3 lamps;
};

Medium sample_fog(vec3 world, vec3 relative) {
    float weight = map_weight(relative.xz);
    vec4 groundTexel = textureLod(StratusGround, world.xz / 256.0, 0.0);
    float ground = mix(StGround.w, st_decode_height(groundTexel.rg), weight);
    float valley = mix(0.5, groundTexel.b, weight);
    float above = world.y - ground;

    // Below the highest solid surface means indoors or underground: weather fog stays outside.
    float outdoors = mix(1.0, smoothstep(-1.2, 0.1, above), weight);
    float haze = StFog.x * exp(-max(world.y - StGround.w, 0.0) / 90.0);

    // Drifting banks: 3D noise advected with the gust pattern, so fog visibly travels with the wind.
    vec3 q = vec3(world.xz - StScroll.xy, world.y * 1.8 - StCamera.w * 0.12).xzy;
    float banks = 0.65 * st_noise3(StratusNoise, q / 19.0) + 0.35 * st_noise3(StratusNoise, q / 7.0);
    float pooled = StFog.y * (0.35 + 1.5 * valley) * exp(-max(above, 0.0) / StFog.z);
    float ground_fog = pooled * smoothstep(0.18, 0.75, banks + 0.25 * (StFog.x > 0.012 ? 1.0 : 0.0));

    float curtain = 0.0;
    if (StFogFx.x > 0.0) {
        float cell = st_storm_cell(st_weather_field(StratusNoise, world.xz));
        // Columns of heavier rain that lean with the wind.
        vec2 lean = world.xz + StWind.xy * StWind.z * 0.08 * (world.y - StGround.w);
        float shaft = textureLod(StratusNoise, (lean - StScroll.xy) / 512.0, 0.0).a;
        // Thinned out with height. Rain is just as dense up there, but the cloud base should stay visible.
        float lower = 1.0 - 0.65 * smoothstep(15.0, 80.0, above);
        curtain = StFogFx.x * cell * (0.55 + 0.9 * shaft) * lower * step(world.y, StCloud.z + 6.0);
    }

    float cave = StFogFx.z * (1.0 - outdoors);
    return Medium((haze * (0.75 + 0.5 * banks) + ground_fog + curtain) * outdoors + cave, outdoors, st_lamp_light(groundTexel, above) * weight * outdoors);
}

float cloud_density(vec3 world, float height, bool detailed) {
    float field = st_weather_field(StratusNoise, world.xz);
    float strat = StCloud.y;
    // Closed decks sag and bulge, which is what gives a storm sky its texture from below.
    vec2 drifting = world.xz - StScroll.zw;
    float sag = 0.6 * textureLod(StratusNoise, drifting / 1024.0, 0.0).b + 0.4 * textureLod(StratusNoise, drifting / 512.0 + 0.37, 0.0).b;
    height -= (sag - 0.25) * 0.55 * smoothstep(0.35, 0.8, strat + 0.5 * StZenith.w);
    // Cumulus are domed with flat bases, stratus fills the layer evenly.
    float cumulus = smoothstep(0.0, 0.10, height) * (1.0 - smoothstep(0.25, 1.0, height));
    float stratus = smoothstep(0.0, 0.12, height) * (1.0 - smoothstep(0.65, 1.0, height));
    float profile = mix(cumulus, stratus, strat);
    float base = (field - (1.0 - StCloud.x)) / max(StCloud.x, 0.05);
    base = clamp(base * mix(2.2, 1.4, strat) + StCloud.x * StCloud.x * 0.35, 0.0, 1.0) * profile;
    if (base <= 0.0) return 0.0;

    vec3 q = vec3(world.x - StScroll.z, world.y - StCamera.w * 0.35, world.z - StScroll.w);
    float erosion = st_noise3(StratusNoise, q / 34.0) * 0.6;
    if (detailed) {
        erosion += st_noise3(StratusNoise, q / 13.0) * 0.28 + st_noise3(StratusNoise, q / 5.5) * 0.12;
    } else {
        erosion += 0.2;
    }
    return clamp(base - erosion * mix(0.62, 0.40, strat) * (1.15 - 0.5 * base), 0.0, 1.0);
}

void march_clouds(vec3 dir, float rayEnd, float dither, inout vec3 light, inout float transmittance) {
    float bottom = StCloud.z - StCamera.y;
    float topY = bottom + StCloud.w;
    float t0;
    float t1;
    if (abs(dir.y) < 1.0e-3) {
        if (bottom > 0.0 || topY < 0.0) return;
        t0 = 0.0;
        t1 = 600.0;
    } else {
        float a = bottom / dir.y;
        float b = topY / dir.y;
        t0 = max(min(a, b), 0.0);
        t1 = max(a, b);
    }

    float range = StCloudFx.x;
    t1 = min(min(t1, rayEnd), t0 + 700.0);
    if (t1 <= t0 || t0 > range) return;

    int steps = int(StQuality.y);
    float dt = (t1 - t0) / float(steps);
    float cosSun = dot(dir, StSunDir.xyz);
    float forward = 0.55 + 2.6 * phase_hg(cosSun, 0.62);
    float dark = StZenith.w;
    vec3 grey = vec3(st_luma(StHorizon.rgb));
    vec3 ambient = mix(StHorizon.rgb, grey, 0.35 + 0.4 * dark) * mix(1.12, 0.50, dark);
    vec3 sun = StSunColor.rgb * StSunDir.w * (1.0 - 0.8 * dark);
    // Large lighter and darker areas keep a closed deck from looking like a painted ceiling.
    vec2 entry = StCamera.xz + dir.xz * t0 - StScroll.zw;
    float mottle = 0.6 * textureLod(StratusNoise, entry / 1024.0, 0.0).b + 0.4 * textureLod(StratusNoise, entry / 512.0 + 0.37, 0.0).b;
    ambient *= mix(1.0, 0.50 + 0.95 * mottle, clamp(StCloud.y + 0.4 * dark, 0.0, 1.0));
    // Match extinction to the layer's thickness so thin fair-weather clouds are not see-through.
    float sigma = mix(0.075, 0.055, StCloud.y);

    float t = t0 + dt * dither;
    for (int i = 0; i < steps; i++, t += dt) {
        vec3 relative = dir * t;
        vec3 world = relative + StCamera.xyz;
        float height = (world.y - StCloud.z) / StCloud.w;
        float density = cloud_density(world, height, t < 900.0);
        if (density <= 0.004) continue;

        // Three taps towards the sun give self-shadowing.
        float shade = 0.0;
        if (StSunDir.w > 0.01) {
            for (int s = 1; s <= 3; s++) {
                float d = 7.0 * float(s * s);
                vec3 p = world + StSunDir.xyz * d;
                shade += cloud_density(p, (p.y - StCloud.z) / StCloud.w, false) * 7.0 * float(2 * s - 1);
            }
        }
        float direct = exp(-shade * 0.045) * (1.0 - 0.6 * exp(-density * 6.0));
        vec3 lit = ambient * (0.62 + 0.42 * height) + sun * direct * forward * 0.62;

        if (StLightning.w > 0.001) {
            float d = length(StLightning.xyz - relative);
            lit += vec3(0.75, 0.82, 1.0) * StLightning.w * exp(-d / 170.0) * 1.6;
        }

        // Aerial perspective: distant clouds sink into the horizon.
        float far = t / range;
        lit = mix(lit, StHorizon.rgb, clamp(far * far * 1.1, 0.0, 1.0));
        float extinction = density * sigma * (1.0 - smoothstep(0.7, 1.0, far));
        float stepT = exp(-extinction * dt);
        light += transmittance * (1.0 - stepT) * lit;
        transmittance *= stepT;
        if (transmittance < 0.02) break;
    }
}

void main() {
    ivec2 fullSize = textureSize(DepthSampler, 0);
    ivec2 pixel = clamp(ivec2(texCoord * vec2(fullSize)), ivec2(0), fullSize - 1);
    float depth = texelFetch(DepthSampler, pixel, 0).r;
    vec2 uv = (vec2(pixel) + 0.5) / vec2(fullSize);
    vec4 clip = StInvViewProj * vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0);
    vec3 position = clip.xyz / clip.w;
    bool sky = depth >= 1.0;
    vec3 dir = normalize(position);
    float rayLength = sky ? 1.0e6 : length(position);

    float dither = fract(st_dither(gl_FragCoord.xy) + StFrame.x);
    vec3 light = vec3(0.0);
    float transmittance = 1.0;

    if (StFogFx.w > 0.5) {
        float fogEnd = min(rayLength, StFog.w);
        int steps = int(StQuality.x);
        float cosSun = dot(dir, StSunDir.xyz);
        // Forward peak gives the glow around a low sun; the constant keeps shafts visible from the side.
        float phase = 0.09 + 0.34 * phase_hg(cosSun, 0.66) + 0.08 * phase_hg(cosSun, -0.2);
        // Under a dark deck the light comes in from the sides, so rays that look up gather less of it.
        vec3 ambient = mix(StHorizon.rgb, StZenith.rgb, 0.15) * (1.0 - 0.45 * StZenith.w * clamp(dir.y * 1.6, 0.0, 1.0));
        // Droplets scatter all colours alike, so thick fog is much greyer than clear air.
        ambient = mix(ambient, vec3(st_luma(ambient)) * 1.04, 0.20 + 0.55 * clamp((StFog.x + StFog.y * 0.4) / 0.025, 0.0, 1.0));
        vec3 sun = StSunColor.rgb * StSunDir.w * phase;
        float previous = 0.0;
        for (int i = 0; i < steps; i++) {
            float next = fogEnd * pow(float(i + 1) / float(steps), 1.7);
            float t = mix(previous, next, dither);
            float dt = next - previous;
            previous = next;
            vec3 relative = dir * t;
            vec3 world = relative + StCamera.xyz;
            Medium medium = sample_fog(world, relative);
            if (medium.density < 1.0e-5) continue;

            float lit = sun_visibility(world, relative);
            vec3 source = ambient * (0.80 + 0.20 * lit) + sun * lit;
            // Underground there is no skylight; mist only picks up nearby block light.
            source = mix(vec3(0.02, 0.022, 0.026) + vec3(0.16, 0.10, 0.05) * StCameraMotion.w, source, medium.ambient);
            source += medium.lamps * 0.85;
            if (StLightning.w > 0.001) {
                float d = length(StLightning.xyz - relative);
                source += vec3(0.75, 0.82, 1.0) * StLightning.w * medium.ambient * 0.6 / (1.0 + st_sq(d / 120.0));
            }

            float stepT = exp(-medium.density * dt);
            light += transmittance * (1.0 - stepT) * source;
            transmittance *= stepT;
            if (transmittance < 0.01) break;
        }

        // Beyond the marched range only averages are known, so the rest of the ray is integrated analytically.
        float startY = StCamera.y + dir.y * fogEnd;
        float climb = max(dir.y, 0.015);
        float rest = max(min(rayLength, 1800.0) - fogEnd, 0.0);
        float hazePath = min(rest, 90.0 / climb) * exp(-max(startY - StGround.w, 0.0) / 90.0);
        float curtainPath = min(rest, max(StCloud.z - startY, 0.0) / climb);
        float restT = exp(-(StFog.x * hazePath + StFogFx.x * 0.35 * curtainPath));
        light += transmittance * (1.0 - restT) * (ambient + sun);
        transmittance *= restT;
    }

    if (StCloudFx.z > 0.5 && transmittance > 0.02) {
        march_clouds(dir, sky ? 1.0e6 : rayLength, dither, light, transmittance);
    }

    // The target cannot store values above one, so roll highlights off instead of clipping them to white.
    float peak = max(light.r, max(light.g, light.b));
    if (peak > 0.75) {
        light *= (1.0 - 0.25 * exp(-(peak - 0.75) / 0.25)) / peak;
    }

    fragColor = vec4(light, 1.0 - transmittance);
}
