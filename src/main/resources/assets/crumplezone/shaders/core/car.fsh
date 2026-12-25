#version 330

#moj_import <minecraft:fog.glsl>
#moj_import <minecraft:dynamictransforms.glsl>

uniform sampler2D Sampler0;

in float sphericalVertexDistance;
in float cylindricalVertexDistance;
in vec4 vertexColor; // alpha is how open the surface is to the sky
in vec2 texCoord0;
in vec3 worldNormal;
in vec3 viewRay;
in vec3 lightColor;
in vec3 state;
flat in int finish;
flat in vec4 sun;

out vec4 fragColor;

const int PAINT = 0, GLASS_PANE = 1, CHROME = 2, TRIM = 3, RUBBER = 4, ALLOY = 5, HEADLIGHT = 6, TAILLIGHT = 7, INDICATOR = 8, REVERSE = 9, CLOTH = 10,
    GRILLE = 11, PLATE = 12, UNDERBODY = 13, METAL = 14, GAUGE = 15, LEATHER = 16, DISC = 17, CALIPER = 18, CARBON = 19;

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

float fbm(vec2 p) {
    return noise(p) * 0.55 + noise(p * 2.13 + 7.0) * 0.28 + noise(p * 4.31 + 3.0) * 0.17;
}

bool textured(int f) {
    return f == RUBBER || f == HEADLIGHT || f == TAILLIGHT || f == GRILLE || f == PLATE || f == GAUGE;
}

// Four samples spread over the pixel's footprint, since the atlas has no mipmaps.
vec4 atlas(vec2 uv) {
    vec2 dx = dFdx(uv);
    vec2 dy = dFdy(uv);
    vec2 a = dx * 0.125 + dy * 0.375;
    vec2 b = dx * 0.375 - dy * 0.125;
    return (texture(Sampler0, uv + a) + texture(Sampler0, uv - a) + texture(Sampler0, uv + b) + texture(Sampler0, uv - b)) * 0.25;
}

// The world as a car sees it: sky, a few clouds, a ragged horizon and the ground.
vec3 surroundings(vec3 d, float blur) {
    vec3 horizon = FogColor.rgb;
    float bright = max(horizon.r, max(horizon.g, horizon.b));
    vec3 zenith = horizon * vec3(0.34, 0.52, 0.88);
    vec3 sky = mix(horizon * 1.06, zenith, smoothstep(0.0, 0.75, d.y));
    float cloud = smoothstep(0.52, 0.80, fbm(d.xz / (max(d.y, 0.0) + 0.22) * 0.9)) * smoothstep(0.04, 0.35, d.y);
    sky += vec3(bright) * cloud * 0.42 * (1.0 - blur);
    float ridge = 0.05 + 0.10 * noise(vec2(atan(d.x, d.z) * 6.0, 1.0)) + 0.03 * noise(vec2(atan(d.x, d.z) * 23.0, 5.0));
    vec3 land = horizon * vec3(0.27, 0.29, 0.24) * (0.75 + 0.5 * clamp(-d.y, 0.0, 1.0));
    float soft = 0.02 + blur * 0.6;
    return mix(land, sky, smoothstep(ridge - soft, ridge + soft, d.y));
}

void main() {
    vec3 n = normalize(worldNormal);
    vec3 v = normalize(viewRay);
    bool back = !gl_FrontFacing;

    if (back) {
        n = -n;
    }

    // Interpolated normals can end up facing away near silhouettes.
    float nv = dot(n, -v);

    if (nv < 0.02) {
        n = normalize(n - v * (0.02 - nv));
        nv = 0.02;
    }

    float open = vertexColor.a;
    float damage = state.x;
    float glow = state.y;
    float skyLight = state.z;
    vec3 base = vertexColor.rgb;

    if (textured(finish)) {
        base *= atlas(texCoord0).rgb;
    }

    float reflectance = 0.03;
    float gloss = 0.0;     // sharpness of reflections
    float metal = 0.0;
    float detail = clamp(1.0 - sphericalVertexDistance / 26.0, 0.0, 1.0);

    if (finish == PAINT) {
        if (back) {
            // Bare primer on the inside of panels.
            base = base * 0.16 + 0.035;
            reflectance = 0.02;
        } else {
            // Metallic flake under clear coat: brighter head on, deeper at a glance.
            base *= mix(0.72, 1.12, pow(nv, 0.8));
            base *= 1.0 + (hash(floor(texCoord0 * 700.0)) - 0.5) * 0.10 * detail * nv;
            reflectance = 0.045;
            gloss = 1.0;
        }
    } else if (finish == CHROME) {
        reflectance = 0.72;
        gloss = 1.0;
        metal = 1.0;
    } else if (finish == ALLOY) {
        reflectance = 0.34;
        gloss = 0.55;
        metal = 1.0;
    } else if (finish == METAL || finish == DISC) {
        reflectance = 0.16;
        gloss = 0.35;
        metal = 1.0;
    } else if (finish == HEADLIGHT || finish == TAILLIGHT || finish == INDICATOR || finish == REVERSE) {
        reflectance = 0.06;
        gloss = 1.0;
    } else if (finish == CARBON) {
        vec2 w = floor(texCoord0 * 220.0);
        base *= 0.8 + 0.4 * mod(w.x + w.y, 2.0) * detail;
        reflectance = 0.05;
        gloss = 0.9;
    } else if (finish == CALIPER) {
        reflectance = 0.05;
        gloss = 0.6;
    } else if (finish == CLOTH) {
        base *= 0.85 + 0.3 * mix(0.5, hash(floor(texCoord0 * 420.0)), detail);
    } else if (finish == TRIM) {
        reflectance = 0.035;
        gloss = 0.15;
    }

    float worn = 0.0;

    if (damage > 0.02 && !back && (finish == PAINT || finish == CHROME || finish == TRIM || finish == CARBON)) {
        // Creased panels lose their polish first, then their paint.
        float scuff = fbm(vec2(texCoord0.x * 9.0 + texCoord0.y * 2.0, texCoord0.y * 70.0)) * 0.6 + fbm(texCoord0 * 24.0) * 0.4;
        worn = smoothstep(0.86 - damage * 0.52, 0.98 - damage * 0.42, scuff);
        float grime = smoothstep(0.35, 0.8, fbm(texCoord0 * 6.0 + 11.0)) * damage;
        vec3 under = finish == PAINT ? mix(vec3(0.48, 0.49, 0.50), vec3(0.24, 0.20, 0.17), noise(texCoord0 * 40.0)) : base * 1.6 + 0.05;
        base = mix(base * (1.0 - grime * 0.45), under, worn * 0.85);
        gloss *= 1.0 - max(worn, grime * 0.6);
        reflectance = mix(reflectance, 0.05, worn);
    }

    // Diffuse light: what the block light map says, shaped by the sky above and the sun.
    float sunlit = sun.w * smoothstep(0.55, 1.0, skyLight);
    float facing = max(dot(n, sun.xyz), 0.0) * smoothstep(0.30, 0.72, open);
    float shaped = (0.50 + 0.17 * n.y + 0.05 * abs(n.z)) * (0.22 + 0.78 * open);
    vec3 light = lightColor * (shaped * mix(1.30, 1.06, sunlit) + facing * 0.52 * sunlit);
    vec3 color = base * light * (1.0 - metal * 0.55);

    // Reflections, by Schlick's approximation.
    vec3 r = reflect(v, n);
    float fresnel = reflectance + (1.0 - reflectance) * pow(1.0 - nv, 5.0) * (0.12 + 0.70 * gloss);
    float seen = open * open * mix(0.18, 1.0, skyLight);
    vec3 mirrored = surroundings(r, 1.0 - gloss) * seen + lightColor * 0.05;
    vec3 tint = metal > 0.0 ? base * 1.15 : vec3(1.0);
    color = mix(color, mirrored * tint, fresnel);

    float glint = max(dot(r, sun.xyz), 0.0);
    vec3 sunColor = mix(vec3(1.0, 0.62, 0.32), vec3(1.0, 0.96, 0.88), smoothstep(0.0, 0.45, sun.y));
    float sharp = pow(glint, 1400.0) * 5.0 + pow(glint, 160.0) * 0.42;
    float broad = pow(glint, 14.0) * 0.16;
    color += sunColor * mix(broad * (0.2 + metal + reflectance * 6.0) * 0.5, sharp, gloss) * sunlit * smoothstep(0.45, 0.8, open) * (gloss > 0.0 || metal > 0.0 ? 1.0 : 0.25);

#ifdef GLASS
    float alpha = back ? 0.20 : 0.30;
    vec3 tintColor = base * lightColor;
    vec3 coat = mirrored * fresnel * 1.7 + sunColor * sharp * sunlit;

    if (damage > 0.06) {
        // Cracks: the edges of irregular cells, finer where the blow was harder.
        vec2 q = texCoord0 * mix(5.0, 26.0, min(damage * 1.5, 1.0));
        vec2 cell = floor(q);
        float d1 = 9.0;
        float d2 = 9.0;

        for (int i = -1; i <= 1; i++) {
            for (int j = -1; j <= 1; j++) {
                vec2 c = cell + vec2(i, j);
                vec2 o = c + vec2(hash(c), hash(c + 17.3)) - q;
                float d = dot(o, o);

                if (d < d1) {
                    d2 = d1;
                    d1 = d;
                } else if (d < d2) {
                    d2 = d;
                }
            }
        }

        float edge = sqrt(d2) - sqrt(d1);
        float width = 0.03 + fwidth(edge) * 0.9;
        float crack = (1.0 - smoothstep(width * 0.4, width, edge)) * smoothstep(0.06, 0.2, damage);
        float haze = smoothstep(0.35, 0.95, damage) * 0.5;
        float white = max(crack * 0.8, haze);
        alpha = max(alpha, white);
        tintColor = mix(tintColor, lightColor * 0.85, white);
    }

    // Premultiplied, so that reflections stay bright however clear the glass is.
    vec4 result = vec4(tintColor * alpha + coat, clamp(alpha + fresnel * 0.6, 0.0, 1.0));
    float fogged = total_fog_value(sphericalVertexDistance, cylindricalVertexDistance, FogEnvironmentalStart, FogEnvironmentalEnd, FogRenderDistanceStart, FogRenderDistanceEnd) * FogColor.a;
    fragColor = vec4(mix(result.rgb, FogColor.rgb * result.a, fogged), result.a) * ColorModulator;
#else
    if (glow > 0.0) {
        vec3 lamp = base;

        if (finish == HEADLIGHT) {
            lamp = vec3(1.0, 0.97, 0.90) * smoothstep(0.15, 0.75, dot(base, vec3(0.333))) * 1.7;
        } else if (finish == TAILLIGHT) {
            lamp = base * vec3(2.6, 1.1, 1.1) + vec3(0.10, 0.0, 0.0);
        } else if (finish == INDICATOR) {
            lamp = vec3(1.5, 0.72, 0.12);
        } else if (finish == REVERSE) {
            lamp = vec3(1.4);
        } else if (finish == GAUGE) {
            lamp = base * 1.15;
        }

        color = finish == GAUGE ? max(color, lamp * glow) : mix(color, max(color, lamp), glow);
    }

    fragColor = apply_fog(vec4(color, 1.0) * ColorModulator, sphericalVertexDistance, cylindricalVertexDistance, FogEnvironmentalStart, FogEnvironmentalEnd,
        FogRenderDistanceStart, FogRenderDistanceEnd, FogColor);
#endif
}
