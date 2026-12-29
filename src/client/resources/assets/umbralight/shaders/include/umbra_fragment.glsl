// Umbralight - per-pixel lighting for terrain, entities and particles.

in vec2 umbra_Light;
in vec3 umbra_RelPos;

uniform sampler3D umbra_LightColor; // rgb: baked block light irradiance, a: validity (0 inside solid blocks)
uniform sampler3D umbra_LightDir;   // rgb: dominant light direction * directionality, a: share of light that flickers
uniform sampler2DShadow umbra_SkyShadow;

float umbra_dither(vec2 pixel) {
    return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
}

// Lambert term. "wrap" softens it for foliage, which is thin and lit through.
float umbra_lambert(vec3 n, vec3 l, float wrap) {
    return mix(max(dot(n, l), 0.0), 0.55 + 0.15 * abs(dot(n, l)), wrap);
}

float umbra_sky_shadow(vec3 rel, vec3 n, float skyLevel) {
    // Without a map entry, trust the sky light level: only positions open to the sky see the sun.
    float open = smoothstep(0.90, 0.99, skyLevel);
    if (umbra_KeyDir.w < 0.5) return open;
    vec4 p = vec4(rel + n * umbra_ShadowInfo.z, 1.0);
    vec3 s = vec3(dot(umbra_ShadowRow[0], p), dot(umbra_ShadowRow[1], p), dot(umbra_ShadowRow[2], p));
    vec2 border = abs(s.xy * 2.0 - 1.0);
    float inside = 1.0 - smoothstep(0.86, 0.98, max(border.x, border.y));
    if (inside <= 0.0) return open;
    float angle = umbra_dither(gl_FragCoord.xy) * 6.2831853;
    vec2 r = vec2(cos(angle), sin(angle)) * umbra_ShadowInfo.x * umbra_ShadowInfo.y;
    float lit = texture(umbra_SkyShadow, vec3(s.xy + r, s.z))
              + texture(umbra_SkyShadow, vec3(s.xy - r, s.z))
              + texture(umbra_SkyShadow, vec3(s.xy + vec2(-r.y, r.x) * 0.5, s.z))
              + texture(umbra_SkyShadow, vec3(s.xy + vec2(r.y, -r.x) * 0.5, s.z));
    // The map only knows blocks inside the window, so a fully enclosed position never receives sun.
    return mix(open, lit * 0.25 * smoothstep(0.02, 0.25, skyLevel), inside);
}

// What umbra_shade multiplied the colour with. Shaders of other mods can use it for things they add afterwards.
vec3 umbra_LightFactor = vec3(1.0);

// "albedo" is the textured surface colour before lighting. "terrain" is 1 for chunk geometry, 0 for everything else.
vec4 umbra_shade(vec4 color, float terrain) {
    if (umbra_Mode.x == 0 || umbra_Light.x < -0.5) return color;

    vec3 rel = umbra_RelPos;
    vec3 n = cross(dFdx(rel), dFdy(rel));
    float nLength = length(n);
    n = nLength > 1.0e-12 ? n / nLength : vec3(0.0, 1.0, 0.0);
    if (dot(n, rel) > 0.0) n = -n;
    vec3 axis = abs(n);
    float aligned = max(axis.x, max(axis.y, axis.z));
    float wrap = terrain * (1.0 - step(0.985, aligned));

    // Terrain vertices carry vanilla's fixed face shading. It is right for sky light, but it must not dim a wall that
    // a torch shines on directly, so direct light is divided by it.
    float direct = 1.0;
    if (terrain > 0.5 && wrap < 0.5) {
        direct = axis.y > 0.9 ? (n.y > 0.0 ? 1.0 : 3.4) : (axis.x > 0.9 ? 2.6 : 1.5);
    }

    float peak = max(color.r, max(color.g, color.b));
    float glow = 0.0;

    // --- Sky, sun and moon ---
    float openness = umbra_sky_openness(umbra_Light.y);
    vec3 light = umbra_BaseAmbient.rgb + umbra_SkyAmbient.rgb * openness;
    if (umbra_Light.y > 0.01) {
        float facing = umbra_lambert(n, umbra_KeyDir.xyz, wrap);
        if (facing > 0.0 && dot(umbra_KeyColor.rgb, vec3(1.0)) > 0.0) {
            light += umbra_KeyColor.rgb * (facing * direct * umbra_sky_shadow(rel, n, umbra_Light.y));
        }
    }

    vec3 skyLight = light;

    // --- Baked block light ---
    vec3 fallback = umbra_level_block_light(umbra_Light.x);
    vec3 v = rel + umbra_VolOffset.xyz;
    vec3 size = vec3(umbra_VolMask.xyz + 1);
    vec3 border = min(v, size - v);
    float inVolume = float(umbra_VolWrap.w) * clamp((min(border.x, min(border.y, border.z)) - 1.5) * 0.125, 0.0, 1.0);
    float flame = umbra_Light.x > 0.0 ? 0.6 : 0.0;
    if (inVolume > 0.0) {
        vec3 at = (v + n * (0.5 * (1.0 - wrap) * step(-0.5, terrain)) + vec3(umbra_VolWrap.xyz)) * umbra_VolScale.xyz;
        vec4 baked = texture(umbra_LightColor, at);
        vec4 lobe = texture(umbra_LightDir, at);
        float valid = smoothstep(0.02, 0.12, baked.a) * inVolume;
        float inverse = 1.0 / max(baked.a, 0.02);
        vec3 irradiance = baked.rgb * inverse;
        vec3 dir = (lobe.rgb * 2.0 - 1.0) * inverse; // solid neighbours store a neutral direction
        float focus = clamp(length(dir), 0.0, 1.0);
        float shape = mix(0.5 * (1.0 - focus) + max(dot(n, dir), 0.0), 0.62, wrap);
        if (terrain < -0.5) shape = 0.6;
        fallback = mix(fallback, irradiance * (shape * mix(1.0, direct, focus * 0.8)), valid);
        flame = mix(flame, clamp(lobe.a * inverse, 0.0, 1.0), valid);

        if (terrain > 0.5) {
            float emission = float(umbra_voxel(ivec3(floor(v - n * 0.04))).g) / 255.0;
            // Fully molten or burning blocks glow everywhere, others only where their texture is bright.
            float mask = emission > 0.97 ? 1.0 : smoothstep(0.42, 0.88, peak);
            glow = emission * mask * inVolume;
        }
    }
    if (terrain > 0.5) {
        glow = max(glow, (1.0 - inVolume) * smoothstep(0.95, 1.0, umbra_Light.x) * smoothstep(0.42, 0.88, peak));
    } else {
        glow = smoothstep(0.96, 1.0, umbra_Light.x) * mix(0.25 + 0.75 * smoothstep(0.35, 0.85, peak), 1.0, step(0.99, umbra_Light.y));
    }
    float noise = mix(umbra_Flicker.x, umbra_Flicker.y, 0.5 + 0.5 * sin(dot(v + vec3(umbra_VolWrap.xyz), vec3(0.31, 0.17, 0.23))));
    light += fallback * (umbra_Tone.z * (1.0 + noise * flame));

    // --- Hand-held and moving lights ---
    for (int i = 0; i < umbra_Mode.z; ++i) {
        vec3 to = umbra_PointPos[i].xyz - rel;
        float range = umbra_PointPos[i].w;
        float d2 = dot(to, to);
        if (d2 >= range * range) continue;
        float d = sqrt(d2) + 1.0e-4;
        vec3 l = to / d;
        float facing = umbra_lambert(n, l, max(wrap, 1.0 - smoothstep(0.1, 0.7, d)));
        if (facing <= 0.0) continue;
        float window = 1.0 - d2 / (range * range);
        vec3 add = umbra_PointColor[i].rgb * (facing * direct * window * window / (d2 + 0.75));
        if (umbra_PointColor[i].w > 0.5 && umbra_VolWrap.w == 1 && max(add.r, max(add.g, add.b)) > 0.0015) {
            if (umbra_march(v + n * 0.02, l, d - 0.35) >= 0.0) continue;
        }
        light += add;
    }

    // --- Flashlights ---
    for (int i = 0; i < umbra_Mode.y; ++i) {
        vec3 to = umbra_SpotPos[i].xyz - rel;
        float range = umbra_SpotPos[i].w;
        float d2 = dot(to, to);
        if (d2 >= range * range) continue;
        float d = sqrt(d2) + 1.0e-4;
        if (d < umbra_SpotInfo[i].x) continue;
        vec3 l = to / d;
        float cosAngle = -dot(l, umbra_SpotDir[i].xyz);
        float cosOuter = umbra_SpotDir[i].w;
        if (cosAngle <= cosOuter) continue;
        float facing = umbra_lambert(n, l, wrap);
        if (facing <= 0.0) continue;
        float edge = sqrt((1.0 - cosAngle) / (1.0 - cosOuter));
        float beam = umbra_beam_profile(edge, umbra_SpotColor[i].w, umbra_SpotInfo[i].y);
        float window = 1.0 - (d2 * d2) / (range * range * range * range);
        vec3 add = umbra_SpotColor[i].rgb * (facing * direct * beam * window * window / (d2 + 14.0));
        if (umbra_SpotInfo[i].z > 0.5 && umbra_VolWrap.w == 1 && max(add.r, max(add.g, add.b)) > 0.0015) {
            if (umbra_march(v + n * 0.02, l, d - 0.3) >= 0.0) continue;
        }
        light += add;
    }

    light = umbra_apply_effects(light);
    umbra_LightFactor = umbra_expose(light);
    vec3 lit = umbra_scotopic(color.rgb, light) * umbra_LightFactor;
    // Right next to lava or in the middle of a beam, surfaces look overexposed.
    vec3 local = (light - skyLight) * umbra_BaseAmbient.w;
    lit *= 1.0 + 0.55 * (1.0 - exp(-0.45 * max(max(local.r, max(local.g, local.b)) - 0.8, 0.0)));
    lit = max(lit, color.rgb * glow * 1.08);
    // Nights are only a few 8-bit steps bright, so gradients need dithering to stay smooth.
    lit += (umbra_dither(gl_FragCoord.xy + 17.0) - 0.5) * umbra_Tone.y;
    return vec4(max(lit, vec3(0.0)), color.a);
}

// Haze is lit by the sky, so it must not glow inside a dark cave. The render-distance fade keeps the horizon colour.
vec4 umbra_fog(vec4 fogColor, float cylindricalDistance, float renderStart, float renderEnd) {
    if (umbra_Mode.x == 0 || umbra_Light.x < -0.5) return fogColor;
    float horizon = clamp((cylindricalDistance - renderStart) / max(renderEnd - renderStart, 0.001), 0.0, 1.0);
    float sky = max(smoothstep(0.0, 0.6, umbra_Light.y), horizon);
    return vec4(fogColor.rgb * max(sky, umbra_VolOffset.w), fogColor.a);
}
