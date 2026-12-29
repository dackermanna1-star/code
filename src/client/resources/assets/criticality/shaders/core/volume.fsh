#version 330

#moj_import <criticality:frame.glsl>
#moj_import <criticality:detonation.glsl>
#moj_import <criticality:noise.glsl>
#moj_import <criticality:hdr.glsl>

// Raymarches one detonation: fireball, vortex cap, stem, dust skirt, blast front and vapour all live in a
// single density field so they shadow, occlude and blend into each other the way one body of gas does.
// Output is premultiplied HDR radiance plus opacity, composited over the scene by composite.fsh.

layout(std140) uniform CriticalityDetonation {
    Detonation D;
};

uniform sampler2D SceneDepth;
uniform sampler2D GroundMap;

in vec2 texCoord;
out vec4 fragColor;

const float FINE_DEPTH = 1.3;

struct Shape {
    float sdf;    // signed distance to the undisturbed hull
    float amp;    // billow displacement
    float soft;   // density ramp width
    float dust;   // 0 smoke, 1 soil
    float dens;   // density multiplier
    float body;   // 0 cap, 1 stem
};

// Terrain height relative to ground zero, so dust rolls over hills and pours into valleys.
float groundAt(vec2 xz) {
    if (D.Terrain.y < 0.5) {
        return 0.0;
    }
    vec2 uv = xz / D.Terrain.x * 0.5 + 0.5;
    vec2 edge = smoothstep(vec2(0.5), vec2(0.42), abs(uv - 0.5));
    return (textureLod(GroundMap, uv, 0.0).r * 255.0 - 128.0) * 0.5 * edge.x * edge.y;
}

float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

// The column leans and drifts with the wind; its foot stays at ground zero.
vec2 axisAt(float y) {
    float h = clamp(y / max(D.Cap.y, 1.0), 0.0, 1.2);
    return D.Cap.xz * h * h;
}

float capSdf(vec3 q) {
    float r = length(q.xz);
    float a = D.CapShape.x;
    float sq = D.CapShape.y;
    float ring = length(vec2(r - D.Cap.w, q.y / sq)) - a;
    vec3 rad = vec3(D.Cap.w + a * 0.55, D.CapShape.z, D.Cap.w + a * 0.55);
    vec3 e = vec3(q.x, q.y < 0.0 ? q.y * 2.6 : q.y, q.z);
    // First order ellipsoid distance: stays close to true distance even for flat anvils.
    float k0 = length(e / rad);
    float k1 = length(e / (rad * rad));
    float dome = k0 * (k0 - 1.0) / max(k1, 1e-5);
    return smin(ring * min(1.0, sq + 0.15), dome, a * 0.45);
}

float stemSdf(vec3 p, out float radius) {
    float top = max(D.Cap.y, 1.0);
    float h = clamp(p.y / top, 0.0, 1.0);
    radius = D.Stem.x * (1.0 + 0.07 * sin(h * 7.0 + D.Ground.w * 6.0));
    radius += D.Stem.y * exp(-h * 9.0);
    radius += D.Stem.z * h * h * h * h;
    float r = length(p.xz - axisAt(p.y));
    return max(r - radius, p.y - top);
}

float skirtSdf(vec3 p, float y, out float lift) {
    float r = length(p.xz);
    float x = clamp(r / max(D.Skirt.x, 1.0), 0.0, 1.0);
    // Tall rolling lip on the outside, thin drained sheet behind it.
    float profile = 0.34 + 0.66 * smoothstep(0.35, 0.86, x) + 0.6 * exp(-x * 6.0);
    lift = D.Skirt.y * profile;
    vec2 e = vec2(max(r - (D.Skirt.x - lift), 0.0), max(y, 0.0));
    return length(e) - lift;
}

float frontSdf(vec3 p, float y) {
    float r = length(p.xz);
    vec2 e = vec2((r - D.Front.x + D.Front.y * 0.6) / D.Front.y, max(y, 0.0) / D.Front.w);
    return (length(e) - 1.0) * min(D.Front.y, D.Front.w);
}

Shape hull(vec3 p) {
    vec3 q = p - D.Cap.xyz;
    Shape s;
    s.sdf = capSdf(q);
    s.amp = D.CapShape.w;
    s.soft = D.CapShape.x * mix(0.055, 0.6, D.Dust.w);
    s.dust = 0.0;
    s.dens = 1.0;
    s.body = 0.0;

    if (D.Stem.w > 0.0) {
        float radius;
        float d = stemSdf(p, radius);
        float k = D.CapShape.x * 0.5;
        // The hulls melt together over a wide zone, but the stem keeps its own finer texture right up into the cap.
        // The coarse billows of the cap would eat straight through it.
        float w = clamp(0.5 + 0.5 * (s.sdf - d) / (radius * 0.5), 0.0, 1.0);
        s.sdf = smin(s.sdf, d, k);
        s.amp = mix(s.amp, radius * 0.46, w);
        s.soft = mix(s.soft, radius * mix(0.16, 0.9, D.Dust.w), w);
        s.dust = w * smoothstep(1.0, 0.25, p.y / max(D.Cap.y, 1.0));
        s.dens = mix(1.0, D.Stem.w, w);
        s.body = w;
    }
    float low = max(D.Skirt.y * 2.5, D.Front.w * 2.0) + 48.0;
    float y = p.y < low ? p.y - groundAt(p.xz) : p.y;
    if (D.Skirt.z > 0.0 && y < D.Skirt.y * 2.5) {
        float lift;
        float d = skirtSdf(p, y, lift);
        float k = max(D.Skirt.y * 0.8, 1.0);
        float w = clamp(0.5 + 0.5 * (s.sdf - d) / k, 0.0, 1.0);
        s.sdf = smin(s.sdf, d, k);
        s.amp = mix(s.amp, lift * 0.85, w);
        s.soft = mix(s.soft, lift * 0.45, w);
        s.dust = max(s.dust, w);
        s.dens = mix(s.dens, D.Skirt.z, w);
        s.body = max(s.body, w);
    }
    if (D.Front.z > 0.0) {
        float d = frontSdf(p, y);
        if (d < s.sdf) {
            float k = clamp((s.sdf - d) / D.Front.w, 0.0, 1.0);
            s.sdf = d;
            s.amp = mix(s.amp, D.Front.w * 0.7, k);
            s.soft = mix(s.soft, D.Front.w * 0.8, k);
            s.dust = mix(s.dust, 1.0, k);
            s.dens = mix(s.dens, D.Front.z, k);
            s.body = mix(s.body, 1.0, k);
        }
    }
    return s;
}

// Velocity of the gas in noise space: a buoyant vortex ring fed by the stem, and outflow along the ground.
vec3 flow(vec3 p, float body) {
    vec3 q = p - D.Cap.xyz;
    float r = max(length(q.xz), 0.001);
    vec2 out2 = q.xz / r;
    float a = max(D.CapShape.x, 1.0);
    vec2 m = vec2(r - D.Cap.w, q.y / D.CapShape.y) / a;
    // Solid rotation in the core of the ring, falling off outside. Fastest, at Flow.x, near the surface.
    float swirl = D.Flow.x * 2.0 / (1.0 + dot(m, m));
    float vr = swirl * m.y * smoothstep(0.0, max(D.Cap.w, a) * 0.7, r);
    float vy = -swirl * m.x * D.CapShape.y;
    vec3 cap = vec3(out2.x * vr, vy, out2.y * vr);
    float low = smoothstep(D.Skirt.y * 2.0, 0.0, p.y) * step(0.001, D.Skirt.z);
    vec3 stem = mix(vec3(0.0, D.Flow.y, 0.0), vec3(out2.x, 0.25, out2.y) * D.Flow.y * 0.45, low);
    return mix(cap, stem, body);
}

struct Medium {
    float density;
    float billow;
    float depth;
    float dust;
};

// Two half-period offset copies of the noise are advected and cross-faded, so the smoke keeps rolling for as
// long as the cloud lives without the texture ever being stretched apart.
// `foot` is the width of a pixel at this distance: detail that a pixel cannot resolve is faded to its mean, which
// keeps far clouds smooth instead of frayed.
Medium sampleMedium(vec3 p, Shape s, float foot) {
    float period = D.Flow.z;
    float cycle = D.Origin.w / period + D.Ground.w;
    float a = fract(cycle);
    float b = fract(cycle + 0.5);
    float wb = abs(2.0 * a - 1.0);
    vec3 v = flow(p, s.body) * period;
    float freq = 64.0 / D.Flow.w;
    vec3 base = p * freq + D.Ground.w * vec3(17.0, 5.0, 29.0);
    vec3 pa = base - v * freq * (a - 0.5);
    vec3 pb = base - v * freq * (b - 0.5) + 21.7;

    vec2 na = volumeNoise(pa);
    vec2 nb = volumeNoise(pb);
    float n = mix(na.x, nb.x, wb);
    // Averaging two decorrelated fields flattens them; restore the contrast.
    n = clamp((n - 0.5) * (1.12 + 0.42 * (1.0 - abs(1.0 - 2.0 * wb))) + 0.5, 0.0, 1.0);

    float d = s.sdf + s.amp * (0.62 - n) * 1.7;
    float ragged = s.amp * (0.30 + 0.9 * D.Dust.w);
    float cell = D.Flow.w / 25.0;
    float sharp = smoothstep(1.2, 4.0, cell / foot);
    if (d < ragged && Quality.z > 0.5 && sharp > 0.0) {
        float fine = wb < 0.5 ? volumeNoise(pa * 3.1 + 9.0).y : volumeNoise(pb * 3.1 + 9.0).y;
        float sharper = smoothstep(1.2, 4.0, cell / (2.7 * foot));
        if (Quality.z > 1.5 && sharper > 0.0) {
            fine = mix(fine, wb < 0.5 ? volumeNoise(pa * 8.3).y : volumeNoise(pb * 8.3).y, 0.32 * sharper);
        }
        // Billows are never deeper than they are wide, or the surface would dissolve into flakes.
        d += min(ragged, cell * FINE_DEPTH) * (0.55 - fine) * 1.25 * sharp;
    }

    Medium m;
    m.billow = n;
    m.depth = -d;
    m.density = smoothstep(0.0, s.soft, -d) * s.dens;
    m.dust = s.dust;
    return m;
}

// Cheap density for light taps: one fetch, no erosion.
float coarseDensity(vec3 p) {
    Shape s = hull(p);
    if (s.sdf > s.amp) {
        return 0.0;
    }
    float period = D.Flow.z;
    float a = fract(D.Origin.w / period + D.Ground.w);
    float wb = abs(2.0 * a - 1.0);
    float phase = wb < 0.5 ? a : fract(a + 0.5);
    float freq = 64.0 / D.Flow.w;
    vec3 q = p * freq + D.Ground.w * vec3(17.0, 5.0, 29.0) - flow(p, s.body) * period * freq * (phase - 0.5)
            + (wb < 0.5 ? 0.0 : 21.7);
    float d = s.sdf + s.amp * (0.62 - volumeNoise(q).x) * 1.7;
    return smoothstep(0.0, s.soft, -d) * s.dens;
}

// Every quality level integrates over the same distance. Fewer taps cost accuracy, but do not brighten the cloud.
float lightMarch(vec3 p, vec3 dir, float reach) {
    float tau = 0.0;
    float last = 0.0;
    int taps = int(Quality.y);
    float at = reach * 0.75 * pow(2.4, float(1 - taps));
    for (int i = 0; i < taps; i++) {
        tau += coarseDensity(p + dir * (last + at) * 0.5) * (at - last);
        last = at;
        at *= 2.4;
    }
    return tau * D.Smoke.w;
}

// Wilson cloud, pileus and condensation rings: thin, bright, purely scattering vapour.
float vapour(vec3 p) {
    float total = 0.0;
    if (D.Vapour.z > 0.0) {
        float r = length(p - vec3(0.0, D.GlowPos.y * 0.5, 0.0));
        float shell = 1.0 - clamp(abs(r - D.Vapour.x) / D.Vapour.y, 0.0, 1.0);
        // The dome only condenses in humid layers, which gives it a flat, banded underside.
        float band = smoothstep(0.02, 0.2, p.y / D.Vapour.x);
        total += shell * shell * band * D.Vapour.z;
    }
    vec3 q = p - D.Cap.xyz;
    if (D.Vapour.w > 0.0) {
        float top = D.CapShape.z * 1.18;
        float r = length(q.xz) / (D.Cap.w + D.CapShape.x * 0.8);
        float sheet = 1.0 - clamp(abs(q.y - top * (1.05 - 0.55 * r * r)) / (D.CapShape.x * 0.16), 0.0, 1.0);
        total += sheet * smoothstep(1.0, 0.45, r) * D.Vapour.w;
    }
    if (D.Rings.z > 0.0) {
        vec2 c = axisAt(p.y);
        float r = length(p.xz - c);
        for (int i = 0; i < 2; i++) {
            float h = D.Rings.x * (i == 0 ? 1.0 : 0.62);
            float rr = D.Rings.y * (i == 0 ? 1.0 : 0.72);
            vec2 e = vec2((r - rr) / (D.Rings.w * 3.2), (p.y - h) / D.Rings.w);
            total += smoothstep(1.0, 0.0, length(e)) * D.Rings.z;
        }
    }
    return total;
}

bool slab(vec3 ro, vec3 rd, out vec2 span) {
    // Vertical cylinder around everything this detonation can currently fill.
    float R = D.Bounds.x;
    float a = dot(rd.xz, rd.xz);
    float b = dot(ro.xz, rd.xz);
    float c = dot(ro.xz, ro.xz) - R * R;
    float disc = b * b - a * c;
    if (disc < 0.0) {
        return false;
    }
    disc = sqrt(disc);
    span = a > 1e-6 ? vec2(-b - disc, -b + disc) / a : (c < 0.0 ? vec2(0.0, 1e6) : vec2(1.0, 0.0));
    float iy = abs(rd.y) > 1e-5 ? 1.0 / rd.y : 1e5;
    vec2 ys = (vec2(D.Bounds.z, D.Bounds.y) - ro.y) * iy;
    span = vec2(max(max(span.x, min(ys.x, ys.y)), 0.0), min(span.y, max(ys.x, ys.y)));
    return span.y > span.x;
}

float phaseHG(float c, float g) {
    float g2 = g * g;
    return (1.0 - g2) / pow(max(1.0 + g2 - 2.0 * g * c, 1e-3), 1.5);
}

void main() {
    vec3 rd = worldRay(texCoord);
    vec3 ro = -D.Origin.xyz;
    vec2 span;
    fragColor = vec4(0.0);
    if (!slab(ro, rd, span)) {
        return;
    }

    float depth = textureLod(SceneDepth, texCoord, 0.0).r;
    if (depth < 1.0) {
        span.y = min(span.y, length(unproject(texCoord, depth)));
    }
    if (span.y <= span.x) {
        return;
    }

    float cone = 2.0 * length(dFdy(rd)) + 1e-5;
    float grain = dither(gl_FragCoord.xy, Clock.y);
    int steps = int(Quality.x);
    float feature = max(D.CapShape.x, 1.0);
    float t = span.x;
    float trans = 1.0;
    vec3 radiance = vec3(0.0);
    float cosSun = dot(rd, LightDir.xyz);
    float forward = 0.72 * phaseHG(cosSun, 0.45) + 0.28 * phaseHG(cosSun, -0.25);
    float weightDepth = 0.0;
    float weight = 0.0;
    bool inside = false;
    t += grain * feature * 0.05;

    bool thin = D.Vapour.z + D.Vapour.w + D.Rings.z > 0.0;
    float thinStep = feature * 0.22;

    for (int i = 0; i < steps; i++) {
        if (t > span.y || trans < 0.012) {
            break;
        }
        vec3 p = ro + rd * t;
        Shape s = hull(p);
        float reach = s.amp * 1.25;
        float fine = clamp(min(s.soft, s.amp) * 0.42, 0.25, feature * 0.16) + t * 0.0012;
        float stride;

        if (s.sdf < reach) {
            // Short steps while the ray is still near the visible surface, longer ones deep inside.
            stride = fine * mix(1.5, 0.55, trans) * (0.85 + 0.3 * grain);
            Medium m = sampleMedium(p, s, t * cone);
            if (m.density > 0.004) {
                float sigma = m.density * D.Smoke.w * horizonVeil(p.y, rd * t);
                float absorb = 1.0 - exp(-sigma * stride);

                // Direct light with a two-octave multiple scattering approximation.
                float tau = lightMarch(p, LightDir.xyz, feature);
                float direct = 0.82 * exp(-tau) + 0.34 * exp(-tau * 0.22);
                float powder = 1.0 - 0.55 * exp(-m.depth / (s.soft + 0.01) * 2.0);
                float hollow = smoothstep(0.1, 0.8, m.billow);
                float up = 0.5 + 0.5 * clamp((p.y - D.Cap.y) / (feature * 1.4), -1.0, 1.0);
                float bury = exp(-max(m.depth, 0.0) / (feature * 0.5));
                vec3 ambient = mix(GroundLight.rgb, SkyLight.rgb, mix(0.35 + 0.65 * up, 0.8, s.dust))
                        * (0.50 + 0.50 * hollow) * (0.62 + 0.38 * bury);

                vec3 albedo = mix(D.Smoke.rgb, D.Dust.rgb, m.dust);
                albedo *= 0.8 + 0.4 * m.billow;
                vec3 light = LightColor.rgb * LightDir.w * direct * powder * (0.75 + 0.9 * forward) + ambient;

                // Incandescence: hottest in the vortex core, visible through the gaps between cooler billows.
                float core = 0.0;
                if (D.Fire.w > 0.05) {
                    vec3 q = p - D.Cap.xyz;
                    float rr = length(vec2(length(q.xz) - D.Cap.w * 0.75, q.y / D.CapShape.y)) / feature;
                    float inner = exp(-rr * rr * 0.55);
                    float up2 = clamp(p.y / max(D.Cap.y, 1.0), 0.0, 1.0);
                    float column = 0.62 * up2 * up2 * exp(-pow(length(p.xz - axisAt(p.y)) / (D.Stem.x * 0.9 + 1.0), 2.0));
                    float hot = max(inner, column);
                    // Cooling smoke crusts over from the outside: billow tops go dark first, creases stay white hot.
                    float age = smoothstep(4.2, 1.5, D.Fire.w);
                    float open = smoothstep(0.78, 0.22, m.billow) * smoothstep(-0.02, 0.22, m.depth / feature + 0.10);
                    core = D.Fire.w * hot * mix(1.0, 0.16 + 1.05 * open, age);
                    vec3 self = incandescence(core) * D.Fire.rgb;
                    // Light leaking out of the core also warms the surrounding smoke.
                    self += D.Glow.rgb * albedo * exp(-rr * 1.7) * 0.055;
                    radiance += trans * absorb * self * step(0.12, core);
                }
                // The flash and fireball light the dust below and around them.
                vec3 toGlow = D.GlowPos.xyz - p;
                float gl2 = dot(toGlow, toGlow) / (D.Glow.w * D.Glow.w);
                light += D.Glow.rgb * 0.22 / (1.0 + gl2 * 2.0) * (0.35 + 0.65 * hollow) * smoothstep(0.0, 0.7, gl2);

                radiance += trans * absorb * albedo * light;
                weightDepth += trans * absorb * t;
                weight += trans * absorb;
                trans *= 1.0 - absorb;
            } else {
                // Between the billows. The displaced distance is steeper than a true one, hence the safety factor.
                stride = max(stride, -m.depth * 0.42);
            }
        } else {
            stride = max((s.sdf - reach) * 0.85, fine);
        }

        if (thin) {
            stride = min(stride, thinStep + t * 0.004);
            float v = vapour(p);
            if (v > 0.002) {
                float absorb = 1.0 - exp(-v * stride * D.Smoke.w * 0.16);
                vec3 light = LightColor.rgb * LightDir.w * (0.35 + 0.5 * forward) + SkyLight.rgb * 1.1 + D.Glow.rgb * 0.05;
                radiance += trans * absorb * light * 0.92;
                weightDepth += trans * absorb * t;
                weight += trans * absorb;
                trans *= 1.0 - absorb;
            }
        }
        t += stride;
    }

    float alpha = (1.0 - trans) * D.Bounds.w;
    radiance *= D.Bounds.w;
    if (weight > 0.0) {
        // Aerial perspective: distant clouds sink into the haze, except where they out-shine it.
        float haze = 1.0 - exp(-weightDepth / weight * Haze.w);
        radiance = mix(radiance, Haze.rgb * alpha, haze);
    }
    fragColor = packHdr(vec4(radiance, alpha));
}
