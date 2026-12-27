#version 330

#moj_import <wherespaceexists:frame.glsl>
#moj_import <wherespaceexists:atmosphere.glsl>
#moj_import <wherespaceexists:clouds.glsl>

uniform sampler2D SkyView;
uniform sampler2D CloudMap;
#ifdef MASKED
#moj_import <wherespaceexists:chunks.glsl>
#endif

in vec3 position;
in vec3 albedo;
in vec3 normal;
in vec3 sunlight;
in vec3 through;
in float water;
in float shade;
in vec2 arc;
in float elevation;
#ifdef BLOCKY
in vec2 cell;
in vec2 melt;
in vec2 middle;
flat in ivec3 ring;
uniform sampler2D ColorMap;
uniform sampler2D HeightMap;

// Digging into a hillside: a little soil, then stone in faint layers.
vec3 underground(vec3 top, ivec2 texel) {
    vec4 h = texelFetch(HeightMap, (texel & 511) + ivec2(ring.x % 4, ring.x / 4) * 512, 0);
    // The surface byte is 64 where the ground covers rock, 32 for a tree standing on such ground, and 0 where the whole
    // column is one material.
    float kind = h.b * 255.0;
    if (kind < 16.0) return top;
    float below = dot(floor(h.rg * 255.0 + 0.5), vec2(256.0, 1.0)) / 32.0 - 512.0 - elevation;
    // Seen from the side through real water, the sea is as dark as its depths. The planet's water stands a sliver higher
    // than the real one, and that sliver has to look like the surface.
    if (kind > 80.0) return below < 0.15 ? top : top * vec3(0.10, 0.12, 0.16);
    if (kind < 48.0) return below < 6.0 ? top : vec3(0.42);
    bool soil = top.g > top.r * 1.04 && below < 3.0;
    float layer = fract(sin(floor(elevation) * 12.9898) * 43758.5453);
    vec3 rock = soil ? vec3(0.53, 0.38, 0.26) : vec3(0.49) * (0.92 + 0.14 * layer);
    return mix(top, rock, step(1.0, below));
}

vec3 colorOf(int level, ivec2 texel) {
    return texelFetch(ColorMap, (texel & 511) + ivec2(level % 4, level / 4) * 512, 0).rgb;
}
#endif

out vec4 fragColor;

void main() {
#ifdef BLOCKY
    vec3 face = normalize(cross(dFdx(position), dFdy(position)));
    face *= -sign(dot(face, position));
#endif
#ifdef MASKED
    // Real chunks are standing here. They always win.
#ifdef BLOCKY
    // Asked for the middle of a block, because on a border rounding could answer for the wrong chunk and leave a pinhole.
    // A wall belongs to the block behind it.
    if (hasSection(sectionsAt(face.y < 0.7 ? arc - face.xz * 0.5 : middle), sectionOf(elevation))) discard;
#else
    if (hasSection(sectionsAt(arc), sectionOf(elevation))) discard;
#endif
#endif

    vec3 n = normalize(normal);
    vec3 view = normalize(position);
    vec3 up = normalize(position + vec3(0.0, Planet.y + Planet.x, 0.0));
    Horizon h = horizonAt(Air.y);

    // Close by, match vanilla exactly so the edge of the real chunks cannot be found.
    float brightness = shade;
    float wet = water;
    vec3 paint = albedo;
#ifdef BLOCKY
    // Vanilla gives every face of a block a fixed brightness by direction.
    brightness = mix(dot(face * face, vec3(0.6, 1.0, 0.8)), shade, melt.y);
    if (face.y * face.y < 0.5) {
        // Colour comes from the block behind too, not from whatever lies at the wall's foot.
        ivec2 behind = ivec2(floor(cell - face.xz * 0.5));
        paint = underground(colorOf(ring.x, behind), behind);
        if (melt.x > 0.0) paint = mix(paint, colorOf(ring.x + 1, (behind >> 1) + ring.yz), melt.x);
        wet = 0.0;
    }
#endif
    vec3 vanilla = toLinear(paint * brightness * SkyLight.rgb);

    // From altitude, light the ground by the actual sun, so there is a true day side, night side and dusk line.
    vec3 base = toLinear(paint);
    base = mix(base, base * vec3(0.55, 0.80, 1.20), wet);
    float sunHeight = dot(up, Sun.xyz);
    float facing = max(dot(mix(n, up, wet), Sun.xyz), 0.0);
    float shadow = 1.0 - cloudShadow(CloudMap, arc, Sun.xyz, max(length(position) * 0.002, 32.0));
    vec3 direct = sunlight * facing * 1.25 * shadow;
    vec3 ambient = mix(vec3(0.16, 0.22, 0.34), vec3(0.24, 0.27, 0.32), shadow) * smoothstep(-0.12, 0.35, sunHeight);
    vec3 night = vec3(0.004, 0.006, 0.012) * (0.4 + abs(Moon.w) * max(dot(up, Moon.xyz), 0.0) * 1.6);
    vec3 physical = base * (direct + ambient + night);

    if (wet > 0.01) {
        vec3 mirrored = reflect(view, up);
        float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(-view, up), 0.0), 5.0);
        mirrored.y = abs(mirrored.y);
        vec3 reflected = skyRadiance(SkyView, h, mirrored, Sun.xyz) * smoothstep(-0.15, 0.1, sunHeight) * mix(1.0, 0.35, Air.w);
        physical = mix(physical, reflected, fresnel * 0.55 * wet);

        // Sun glint. Wind-roughened wet spreads it into the broad bright patch seen in photographs from orbit.
        vec3 halfway = normalize(Sun.xyz - view);
        float d = max(dot(halfway, up), 0.0);
        const float rough = 0.052;
        float k = d * d * (rough - 1.0) + 1.0;
        float glint = rough / (PI * k * k);
        physical += mix(sunlight, vec3(dot(sunlight, vec3(0.3, 0.5, 0.2))), 0.7) * glint * (0.02 + 0.98 * pow(1.0 - max(dot(halfway, Sun.xyz), 0.0), 5.0)) * step(0.0, sunHeight)
                * wet * shadow * 1.9;
    }

    // Vanilla blends fog into colours as displayed. Near the ground the planet does the same, so that both kinds of land
    // meet; higher up, light adds the way light really does.
    vec3 air = airColor(SkyView, h, view, Sun.xyz);
    vec3 nearby = mix(toDisplay(air), toDisplay(vanilla), through);
    vec3 color = mix(nearby, toDisplay(physical * through + air * (1.0 - through)), SkyLight.w);
    vec3 overcast = SkyLight.rgb * vec3(0.52, 0.56, 0.62);
    color = mix(color, overcast, Weather.x * (1.0 - Air.w) * (1.0 - through.g) * 0.8);
    fragColor = vec4(dither(color, gl_FragCoord.xy), 1.0);
}
