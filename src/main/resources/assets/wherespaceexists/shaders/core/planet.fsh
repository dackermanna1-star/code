#version 330

#moj_import <wherespaceexists:frame.glsl>
#moj_import <wherespaceexists:atmosphere.glsl>
#moj_import <wherespaceexists:clouds.glsl>

uniform sampler2D SkyView;
uniform sampler2D CloudMap;
#ifdef MASKED
uniform sampler2D ChunkMap;
#endif

in vec3 position;
in vec3 albedo;
in vec3 normal;
in vec3 sunlight;
in vec3 through;
in vec3 haze;
in float water;
in float shade;
in vec2 arc;
#ifdef BLOCKY
in vec2 cell;
in vec2 melt;
flat in ivec3 ring;
uniform sampler2D ColorMap;

vec3 colorOf(int level, ivec2 texel) {
    return texelFetch(ColorMap, (texel & 511) + ivec2(level % 4, level / 4) * 512, 0).rgb;
}
#endif

out vec4 fragColor;

void main() {
#ifdef MASKED
    // Real chunks are standing here. They always win.
    if (texture(ChunkMap, (arc + ChunkMask.xy) * ChunkMask.z).r > 0.5) discard;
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
    vec3 face = normalize(cross(dFdx(position), dFdy(position)));
    brightness = mix(dot(face * face, vec3(0.6, 1.0, 0.8)), shade, melt.y);
    if (face.y * face.y < 0.5) {
        // A wall belongs to the taller block behind it, not to whatever lies at its foot.
        face *= -sign(dot(face, position));
        ivec2 behind = ivec2(floor(cell - face.xz * 0.5));
        paint = colorOf(ring.x, behind);
        if (melt.x > 0.0) paint = mix(paint, colorOf(ring.x + 1, (behind >> 1) + ring.yz), melt.x);
        wet = 0.0;
    }
#endif
    vec3 vanilla = toLinear(paint * brightness * SkyLight.rgb);

    // From altitude, light the ground by the actual sun, so there is a true day side, night side and dusk line.
    vec3 base = toLinear(paint);
    base = mix(base, base * vec3(0.30, 0.42, 0.62), wet);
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
        physical += sunlight * glint * (0.02 + 0.98 * pow(1.0 - max(dot(halfway, Sun.xyz), 0.0), 5.0)) * step(0.0, sunHeight)
                * wet * shadow * 1.9;
    }

    vec3 color = mix(vanilla, physical, SkyLight.w);
    color = color * through + skyRadiance(SkyView, h, view, Sun.xyz) * haze;
    color = mix(color, toLinear(SkyLight.rgb * vec3(0.52, 0.56, 0.62)), Weather.x * (1.0 - Air.w) * (1.0 - through.g) * 0.8);
    fragColor = vec4(dither(toDisplay(color), gl_FragCoord.xy), 1.0);
}
