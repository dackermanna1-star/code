#version 330

#moj_import <minecraft:fog.glsl>
#moj_import <minecraft:dynamictransforms.glsl>

uniform sampler2D Sampler0;

in vec3 place;
in vec3 facing;
in vec4 tint;
in vec2 texel;
in vec4 wear;
in vec3 lit;
in float openSky;
in float sphericalVertexDistance;
in float cylindricalVertexDistance;

out vec4 fragColor;

// The texture matrix is not used for textures here; it carries the weather. See CarRenderTypes.
#define SUN      TextureMat[0].xyz
#define DAY      TextureMat[0].w
#define ZENITH   TextureMat[1].rgb
#define GLARE    TextureMat[1].w
#define WORLD    TextureMat[2].xyz
#define WET      TextureMat[2].w

#define PAINT 0
#define GLASS_TILE 2
#define CRACKED 3
#define HEADLIGHT 4
#define TAILLIGHT 5
#define CHROME 7
#define ALLOY 10
#define DISC 11
#define GAUGES 19
#define BARE 21
#define STRIPE 25

float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float clouds(vec2 p) {
    return noise(p) * 0.55 + noise(p * 2.3 + 7.1) * 0.3 + noise(p * 5.1 + 3.7) * 0.15;
}

// What a mirror pointing along r would show: sky, drifting clouds and an uneven horizon that slides past as you drive.
vec3 surroundings(vec3 r, float rough) {
    vec3 horizon = FogColor.rgb;
    float up = max(r.y, 0.0);
    vec3 sky = mix(horizon, ZENITH, pow(up, 0.55));
    vec2 plane = r.xz / (up + 0.25) * 1.3 + WORLD.xz * 0.035;
    float cloud = smoothstep(0.48, 0.80, clouds(plane)) * smoothstep(0.03, 0.30, up);
    sky = mix(sky, vec3(1.0) * (0.25 + 0.75 * DAY), cloud * 0.55 * (1.0 - rough));
    vec2 flat_ = normalize(r.xz + 1e-4);
    float line = 0.03 + 0.09 * noise(flat_ * 5.0 + WORLD.xz * 0.11) + 0.05 * noise(flat_ * 17.0 + WORLD.xz * 0.31);
    vec3 ground = mix(vec3(0.17, 0.18, 0.15), vec3(0.24, 0.23, 0.20), noise(r.xz / (abs(r.y) + 0.15) * 1.5 + WORLD.xz * 0.25)) * (0.10 + 0.90 * DAY);
    float soft = 0.02 + rough * 0.4;
    return mix(ground, sky, smoothstep(line - soft, line + soft, r.y));
}

void main() {
    ivec2 cell = ivec2(floor(texel * 8.0));
    int tile = cell.y * 8 + cell.x;
    vec2 local = fract(texel * 8.0);
    vec4 base = texture(Sampler0, texel);

    vec3 n = normalize(facing + vec3(0.0, 1e-5, 0.0));
    if (!gl_FrontFacing) {
        n = -n;
    }
    vec3 look = normalize(place);

    float damage = wear.x;
    float dirt = wear.y;
    float glow = wear.z;
    float burnt = wear.w;

    vec3 albedo = base.rgb * tint.rgb;
    float mirror = 0.012;
    float rough = 0.7;
    float shine = 0.05;
    float metal = 0.0;

    if (tile == PAINT || tile == STRIPE) {
        if (gl_FrontFacing) {
            mirror = 0.09;
            rough = 0.0;
            shine = 0.9;
            // Metallic flake, only resolved up close.
            float fade = clamp(1.0 - sphericalVertexDistance / 9.0, 0.0, 1.0);
            float flake = hash(floor(local * vec2(2600.0, 900.0)));
            albedo *= 1.0 + (flake - 0.5) * 0.10 * fade;
            if (damage > 0.02) {
                // Creased panels lose their polish, then their paint: primer first, then bright scratched steel.
                float grain = noise(local * vec2(38.0, 150.0)) * 0.6 + noise(local * vec2(150.0, 90.0)) * 0.4;
                float chips = noise(local * vec2(90.0, 45.0) + 13.0) * 0.65 + noise(local * vec2(310.0, 170.0)) * 0.35;
                float primer = smoothstep(1.02 - damage * 0.75, 1.10 - damage * 0.75, chips + 0.20);
                float steel = smoothstep(1.10 - damage * 0.62, 1.18 - damage * 0.62, grain + 0.25);
                albedo = mix(albedo, albedo * 0.72, damage * 0.7);
                albedo = mix(albedo, vec3(0.36, 0.35, 0.34), primer);
                albedo = mix(albedo, vec3(0.56, 0.57, 0.59) * (0.75 + 0.5 * grain), steel);
                metal = steel;
                float dull = clamp(damage * 0.85 + primer * 0.5, 0.0, 1.0);
                mirror *= 1.0 - 0.75 * dull;
                rough = mix(rough, 0.8, dull);
                shine *= 1.0 - 0.7 * dull;
            }
        } else {
            albedo = vec3(0.10, 0.10, 0.11);
            shine = 0.02;
        }
    } else if (tile == GLASS_TILE || tile == CRACKED) {
        mirror = 0.13;
        rough = 0.0;
        shine = 1.0;
    } else if (tile == CHROME) {
        mirror = 0.70;
        rough = 0.05;
        shine = 1.0;
    } else if (tile == ALLOY) {
        mirror = 0.26;
        rough = 0.35;
        shine = 0.8;
    } else if (tile == DISC || tile == BARE) {
        mirror = 0.22;
        rough = 0.6;
        shine = 0.5;
    } else if (tile == HEADLIGHT || tile == TAILLIGHT) {
        mirror = 0.12;
        rough = 0.0;
        shine = 0.8;
    }

    // Mud and dust collect low on the body and anywhere the clear coat has gone.
    if (dirt > 0.004) {
        float grime = clamp(dirt * 1.6 * (0.45 + 0.9 * noise(place.xy * 9.0 + place.zz * 7.0 + WORLD.xy)) , 0.0, 0.92);
        albedo = mix(albedo, vec3(0.30, 0.24, 0.17), grime * 0.8);
        mirror *= 1.0 - grime * 0.9;
        shine *= 1.0 - grime * 0.8;
        rough = mix(rough, 0.9, grime);
    }
    if (burnt > 0.004) {
        float soot = clamp(burnt * (1.1 + 0.5 * noise(local * 40.0)), 0.0, 1.0);
        albedo = mix(albedo, vec3(0.035, 0.032, 0.030) + 0.05 * noise(local * 90.0) * vec3(1.0, 0.55, 0.3), soot);
        mirror *= 1.0 - 0.95 * soot;
        shine *= 1.0 - 0.95 * soot;
    }
    // A wet car is a shiny car.
    mirror = mix(mirror, max(mirror, 0.06), WET * openSky);
    shine = mix(shine, max(shine, 0.5), WET * openSky);

    float facingEye = clamp(-dot(look, n), 0.0, 1.0);
    float fresnel = mirror + (1.0 - mirror) * pow(1.0 - facingEye, 5.0) * (mirror > 0.05 ? 0.75 : 0.04);
    vec3 r = reflect(look, n);

    float open = openSky * openSky;
    float sun = max(dot(n, SUN), 0.0) * DAY * open;
    float fill = 0.62 + 0.16 * n.y + 0.06 * n.x;
    vec3 diffuse = albedo * lit * (fill + 0.55 * sun);
    vec3 mirrored = surroundings(r, rough) * mix(vec3(1.0), albedo * 1.7, metal) * mix(max(max(lit.r, lit.g), lit.b) * 0.35, 1.0, open);
    float highlight = (pow(max(dot(r, SUN), 0.0), mix(420.0, 14.0, rough)) * 2.2 + pow(max(dot(r, SUN), 0.0), 26.0) * 0.16 * (1.0 - rough)) * shine * GLARE * open;

    vec3 color = diffuse * (1.0 - fresnel) + mirrored * fresnel + vec3(1.0, 0.95, 0.85) * highlight;

    if (glow > 0.0) {
        if (tile == HEADLIGHT) {
            float core = 1.0 - smoothstep(0.0, 0.75, length((local - 0.5) * vec2(1.0, 1.6)));
            color += vec3(1.0, 0.94, 0.80) * glow * (0.55 + 1.2 * core);
        } else if (tile == TAILLIGHT) {
            color += max(base.rgb - 0.12, 0.0) * vec3(1.6, 1.0, 1.0) * glow * 1.5;
        } else {
            color += base.rgb * tint.rgb * glow;
        }
    }

    float alpha = 1.0;
#ifdef GLASS
    // Premultiplied: reflections add to whatever is behind, tint darkens it.
    float body = clamp(base.a * tint.a, 0.0, 1.0);
    if (!gl_FrontFacing) {
        // Looking out from behind the wheel.
        body *= tile == CRACKED ? 0.8 : 0.22;
        fresnel *= 0.35;
        highlight *= 0.2;
    }
    body = max(body, clamp(dirt * 0.5 + burnt * 0.9, 0.0, 0.95));
    alpha = clamp(body + fresnel * (1.0 - body), 0.0, 1.0);
    color = diffuse * body * (1.0 - fresnel) + mirrored * fresnel + vec3(1.0, 0.95, 0.85) * highlight;
    float mist = total_fog_value(sphericalVertexDistance, cylindricalVertexDistance, FogEnvironmentalStart, FogEnvironmentalEnd, FogRenderDistanceStart, FogRenderDistanceEnd) * FogColor.a;
    fragColor = vec4(mix(color, FogColor.rgb * alpha, mist), alpha);
#else
    fragColor = apply_fog(vec4(color, 1.0), sphericalVertexDistance, cylindricalVertexDistance, FogEnvironmentalStart, FogEnvironmentalEnd, FogRenderDistanceStart, FogRenderDistanceEnd, FogColor);
#endif
}
