#version 330

#moj_import <criticality:frame.glsl>
#moj_import <criticality:detonation.glsl>
#moj_import <criticality:noise.glsl>
#moj_import <criticality:hdr.glsl>

// Final pass over the finished world image: shock refraction, heat shimmer, light cast by the fireball onto the
// terrain, the glowing crater, the volumetric layer, bloom and the thermal flash.

#define MAX_DETONATIONS 4

layout(std140) uniform CriticalityScene {
    Detonation Dets[MAX_DETONATIONS];
};

uniform sampler2D SceneColor;
uniform sampler2D SceneDepth;
uniform sampler2D Volume;
uniform sampler2D BloomTex;

in vec2 texCoord;
out vec4 fragColor;

vec2 project(vec3 p) {
    vec4 c = ViewProj * vec4(p, 1.0);
    return c.xy / max(c.w, 1e-3) * 0.5 + 0.5;
}

// Highlight shoulder. Applied as a difference so pixels without added light stay bit-exact.
vec3 shoulder(vec3 x) {
    const float a = 0.72;
    return mix(x, a + (1.0 - a) * (1.0 - exp(-(x - a) / (1.0 - a))), step(a, x));
}

// Screen space offset caused by the density jump in one shock front, and the brightness of its visible edge.
vec2 refraction(Detonation D, vec3 rd, float sceneDist, float strength, out float edge) {
    edge = 0.0;
    float R = D.Front.x;
    float w = max(D.Front.y * 0.42, 0.8);
    vec3 c = D.Origin.xyz;
    float tc = dot(c, rd);
    float camera = length(c);
    if (camera > R && tc > 0.0) {
        // Limb of the front seen from outside: longest path through the compressed shell, strongest bending.
        vec3 closest = rd * tc;
        vec3 radial = closest - c;
        float b = length(radial);
        float s = (b - R) / w;
        if (abs(s) < 3.0 && tc - sqrt(max(R * R - b * b, 0.0)) < sceneDist && closest.y > c.y - 4.0) {
            float shell = exp(-s * s);
            vec3 n = radial / max(b, 1e-3);
            vec2 dir = project(closest + n * w) - project(closest);
            edge = shell * strength;
            return dir * (-s * 1.6 * shell) * strength * 0.35;
        }
    }
    return vec2(0.0);
}

float sceneDistance(vec2 at) {
    float d = textureLod(SceneDepth, at, 0.0).r;
    return d >= 1.0 ? 1e5 : length(unproject(at, d));
}

// Brings the low resolution volume up to screen size without bleeding across terrain edges.
vec4 upsample(vec2 uv) {
    vec2 low = Screen.xy;
    vec2 texel = 1.0 / low;
    float ref = sceneDistance(uv);
    float a = sceneDistance(uv + vec2(-1.0, -1.0) * texel);
    float b = sceneDistance(uv + vec2(1.0, -1.0) * texel);
    float c = sceneDistance(uv + vec2(-1.0, 1.0) * texel);
    float d = sceneDistance(uv + vec2(1.0, 1.0) * texel);
    float spread = max(max(a, b), max(c, d)) - min(min(a, b), min(c, d));
    if (spread < ref * 0.12 + 0.5 && abs(a - ref) < ref * 0.12 + 0.5) {
        // Flat neighbourhood, the common case: four bilinear fetches form a 4x4 tent that also hides the dither.
        vec4 sum = unpackHdr(textureLod(Volume, uv + vec2(-0.75, -0.25) * texel, 0.0));
        sum += unpackHdr(textureLod(Volume, uv + vec2(0.25, -0.75) * texel, 0.0));
        sum += unpackHdr(textureLod(Volume, uv + vec2(0.75, 0.25) * texel, 0.0));
        sum += unpackHdr(textureLod(Volume, uv + vec2(-0.25, 0.75) * texel, 0.0));
        return sum * 0.25;
    }
    vec2 grid = uv * low - 0.5;
    vec2 base = floor(grid);
    vec2 f = grid - base;
    vec4 sum = vec4(0.0);
    float total = 0.0;
    for (int y = -1; y <= 2; y++) {
        for (int x = -1; x <= 2; x++) {
            vec2 o = vec2(x, y);
            vec2 at = (base + o + 0.5) * texel;
            if (at.x < 0.0 || at.y < 0.0 || at.x > 1.0 || at.y > 1.0) {
                continue;
            }
            vec2 e = (o - f) * 0.62;
            float w = exp(-dot(e, e) * 1.7);
            w *= 1.0 / (0.02 + abs(sceneDistance(at) - ref) / (ref * 0.08 + 0.5)) * 0.02 + 1e-4;
            sum += unpackHdr(texelFetch(Volume, ivec2(base + o), 0)) * w;
            total += w;
        }
    }
    return sum / max(total, 1e-6);
}

void main() {
    vec2 uv = texCoord;
    float depth = textureLod(SceneDepth, uv, 0.0).r;
    vec3 rd = worldRay(uv);
    vec3 pos = unproject(uv, depth);
    bool sky = depth >= 1.0;
    float dist = sky ? 1e9 : length(pos);
    int count = int(Clock.z);

    // --- Refraction. ---
    vec2 bend = vec2(0.0);
    float rim = 0.0;
    if (Post.y > 0.0) {
        for (int i = 0; i < count; i++) {
            Detonation D = Dets[i];
            float strength = D.Terrain.z * Post.y;
            float edge;
            bend += refraction(D, rd, dist, strength, edge);
            rim += edge;

            // The front sweeping over the ground.
            if (!sky) {
                vec2 h = pos.xz - D.Origin.xz;
                float r = length(h);
                float s = (r - D.Front.x) / max(D.Front.y * 0.5, 1.0);
                if (abs(s) < 3.0) {
                    vec3 out3 = vec3(h.x, 0.0, h.y) / max(r, 1e-3);
                    bend += (project(pos + out3) - uv) * (-s * exp(-s * s)) * strength * 0.8;
                }
            }

            // Hot air above the fireball and the burnt ground shimmers.
            float heat = max(D.Ground.y, clamp(D.Fire.w * 0.45, 0.0, 1.0));
            if (heat > 0.02) {
                vec2 o = D.Origin.xz;
                float th = max(dot(o, rd.xz) / max(dot(rd.xz, rd.xz), 1e-4), 0.0);
                vec3 q = rd * min(th, dist);
                float across = length(q.xz - o) / max(D.Ground.x, 1.0);
                float up = max(q.y - D.Origin.y, 0.0) / max(D.Ground.x * 0.9, 1.0);
                float amount = heat * exp(-across * across * 1.6) * exp(-up * up * 1.4) * smoothstep(0.0, 1.0, min(th, dist) / 40.0);
                if (amount > 0.01) {
                    vec3 np = vec3(uv * vec2(Screen.z / Screen.w, 1.0) * 150.0, 0.0) - vec3(0.0, Clock.x * 26.0, -Clock.x * 7.0);
                    vec2 n = vec2(volumeNoise(np).x, volumeNoise(np.zxy + 31.0).x) - 0.5;
                    bend += n * amount * 0.0055 * Post.y;
                }
            }
        }
        bend = clamp(bend, -0.035, 0.035);
        // Never drag a nearby foreground object into the distortion.
        vec2 at = clamp(uv + bend, 0.001, 0.999);
        float d2 = textureLod(SceneDepth, at, 0.0).r;
        if (d2 < 1.0 && length(unproject(at, d2)) < min(dist, 1e5) * 0.6) {
            bend = vec2(0.0);
        }
        uv = clamp(uv + bend, 0.001, 0.999);
    }

    vec3 scene = textureLod(SceneColor, uv, 0.0).rgb;
    vec3 added = vec3(0.0);

    // --- Light cast on the terrain. The world has no G-buffer, so normals come from depth. ---
    if (!sky && Post.w > 0.0) {
        vec2 px = 1.0 / Screen.zw;
        vec3 xr = unproject(texCoord + vec2(px.x, 0.0), textureLod(SceneDepth, texCoord + vec2(px.x, 0.0), 0.0).r) - pos;
        vec3 xl = pos - unproject(texCoord - vec2(px.x, 0.0), textureLod(SceneDepth, texCoord - vec2(px.x, 0.0), 0.0).r);
        vec3 yu = unproject(texCoord + vec2(0.0, px.y), textureLod(SceneDepth, texCoord + vec2(0.0, px.y), 0.0).r) - pos;
        vec3 yd = pos - unproject(texCoord - vec2(0.0, px.y), textureLod(SceneDepth, texCoord - vec2(0.0, px.y), 0.0).r);
        vec3 dx = dot(xr, xr) < dot(xl, xl) ? xr : xl;
        vec3 dy = dot(yu, yu) < dot(yd, yd) ? yu : yd;
        vec3 normal = normalize(cross(dx, dy) + vec3(0.0, 1e-9, 0.0));

        float peak = max(scene.r, max(scene.g, scene.b));
        vec3 albedo = mix(scene / max(peak, 0.02) * 0.32, scene, 0.35 + 0.4 * peak);
        for (int i = 0; i < count; i++) {
            Detonation D = Dets[i];
            float power = max(D.Glow.r, max(D.Glow.g, D.Glow.b));
            if (power > 0.02) {
                vec3 l = D.Origin.xyz + D.GlowPos.xyz - pos;
                float d = length(l);
                float R = D.Glow.w;
                float falloff = R * R / (d * d + R * R * 0.6) * exp(-d * Haze.w * 0.6);
                float facing = dot(normal, l / d);
                // An area light wraps around edges once you are close to it.
                float wrap = clamp(R / d, 0.0, 0.7);
                float lambert = clamp((facing + wrap) / (1.0 + wrap), 0.0, 1.0);
                float shadow = 1.0;
                int taps = int(Quality.w);
                if (taps > 0 && lambert > 0.0 && D.Origin.w < 12.0) {
                    float stepLen = min(d, 26.0) / float(taps);
                    float at = stepLen * (0.25 + dither(gl_FragCoord.xy, Clock.y));
                    for (int k = 0; k < taps; k++) {
                        vec3 q = pos + normal * 0.06 + l / d * at;
                        vec4 c = ViewProj * vec4(q, 1.0);
                        if (c.w <= 0.05) {
                            break;
                        }
                        vec2 suv = c.xy / c.w * 0.5 + 0.5;
                        if (suv.x <= 0.0 || suv.y <= 0.0 || suv.x >= 1.0 || suv.y >= 1.0) {
                            break;
                        }
                        float blocker = textureLod(SceneDepth, suv, 0.0).r;
                        if (blocker < 1.0) {
                            float gap = length(q) - length(unproject(suv, blocker));
                            if (gap > 0.12 && gap < 3.0 + stepLen) {
                                shadow = 0.12 + 0.88 * smoothstep(0.55, 1.0, at / min(d, 26.0));
                                break;
                            }
                        }
                        at += stepLen;
                    }
                }
                added += albedo * D.Glow.rgb * falloff * (lambert * shadow + 0.10) * Post.w;
            }
            // Fused, still glowing ground.
            if (D.Ground.y > 0.01 && D.Ground.z > 1.0) {
                vec3 g = pos - D.Origin.xyz;
                float r = length(g.xz) / D.Ground.z;
                if (r < 1.25 && g.y < 6.0) {
                    vec3 cell = floor(g * 4.0 + 0.01) / 4.0;
                    float n = volumeNoise(cell * 2.7 + D.Ground.w * 50.0).x;
                    float t = D.Ground.y * smoothstep(1.25, 0.2, r) * (0.45 + 0.95 * n) * (1.0 - 0.4 * LightColor.w);
                    added += incandescence(t * 1.05) * 0.55 * smoothstep(0.25, 0.5, t);
                }
            }
        }
    }

    vec4 volume = upsample(uv);

    // --- Glare around the luminous source and the thermal flash itself. ---
    vec3 flash = vec3(0.0);
    for (int i = 0; i < count; i++) {
        Detonation D = Dets[i];
        vec3 c = D.Origin.xyz + D.GlowPos.xyz;
        float d = max(length(c), 1.0);
        float cosA = dot(rd, c / d);
        float ang = acos(clamp(cosA, -1.0, 1.0));
        float size = D.Glow.w / d;
        // Forward scattering in the air: tight halo plus a broad skirt.
        float halo = exp(-ang / (0.05 + size * 0.9)) * 0.55 + exp(-ang / (0.35 + size * 1.6)) * 0.12;
        float air = 1.0 - exp(-min(dist, d) * (Haze.w * 2.0 + 0.0012));
        added += D.Glow.rgb * halo * (0.10 + 0.9 * air) * 0.10 * Post.x;
        // Whiteout: saturates everything when you look at it, still lights up the world when you do not.
        float gaze = 0.16 + 0.84 * smoothstep(-0.35, 0.95, cosA);
        flash += D.GlowPos.w * gaze * mix(vec3(1.0), normalize(D.Glow.rgb + 0.001) * 1.6, 0.25);
    }

    vec3 bloom = unpackHdr(texture(BloomTex, texCoord)).rgb * Post.z;

    vec3 behind = scene + added;
    vec3 lit = behind * (1.0 - volume.a) + volume.rgb + bloom;
    lit += Haze.rgb * min(rim, 1.0) * 0.16 * (1.0 - volume.a);
    vec3 result = scene * (1.0 - volume.a);
    result += shoulder(lit) - shoulder(result);
    result = 1.0 - (1.0 - clamp(result, 0.0, 1.0)) * exp(-flash * 3.2 * Post.x);

    // Break up 8 bit banding in the smooth gradients, only where something was added.
    float touched = step(0.0003, volume.a + luma(added) + luma(flash) + luma(bloom));
    result += (dither(gl_FragCoord.xy, 0.0) - 0.5) / 255.0 * touched;
    fragColor = vec4(result, 1.0);
}
