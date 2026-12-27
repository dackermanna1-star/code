#version 330

#moj_import <wherespaceexists:frame.glsl>
#moj_import <wherespaceexists:atmosphere.glsl>

uniform sampler2D SkyView;
uniform sampler2D CloudMap;

in vec2 uv;
out vec4 fragColor;

// The Milky Way: a soft band of light with darker lanes.
vec3 galaxy(vec3 dir) {
    float turn = Viewport.w;
    vec3 d = vec3(dir.x * cos(turn) + dir.y * sin(turn), dir.y * cos(turn) - dir.x * sin(turn), dir.z);
    vec3 pole = normalize(vec3(0.45, 0.35, 0.82));
    float latitude = dot(d, pole);
    float band = exp(-latitude * latitude * 26.0);
    if (band < 0.01) return vec3(0.0);
    vec3 a = normalize(cross(pole, vec3(0.0, 1.0, 0.0)));
    vec3 b = cross(pole, a);
    vec2 at = vec2(atan(dot(d, b), dot(d, a)) / (2.0 * PI) * 3.0, latitude * 0.9);
    vec4 noise = textureLod(CloudMap, at, 0.0);
    float lanes = smoothstep(0.30, 0.75, noise.g * 0.7 + noise.r * 0.4);
    return band * (0.25 + 0.75 * lanes) * mix(vec3(0.55, 0.62, 0.95), vec3(1.0, 0.86, 0.70), exp(-latitude * latitude * 120.0)) * 0.020;
}

void main() {
    vec4 far = InvViewProj * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
    vec3 dir = normalize(far.xyz / far.w);
    Horizon h = horizonAt(Air.y);
    vec3 color = skyRadiance(SkyView, h, dir, Sun.xyz);
    float zenith = acos(clamp(dir.y, -1.0, 1.0));
    float above = step(zenith, h.angle);

    // Overcast sky, from beneath the clouds only.
    float overcast = Weather.x * (1.0 - smoothstep(Weather.y, Weather.y + Weather.z * 2.0, Planet.y));
    color = mix(color, toLinear(SkyLight.rgb * vec3(0.52, 0.56, 0.62)), overcast * 0.85);

    // Looking down and seeing no ground means a real chunk is still missing a piece. Darkness suits a cave or a sea bed.
    float unfinished = smoothstep(h.angle + 0.05, h.angle + 0.12, zenith) * step(ChunkMask.w, 0.999);
    color = mix(color, toLinear(SkyLight.rgb * vec3(0.03, 0.05, 0.08)), unfinished);

    float glare = dot(color, vec3(0.3, 0.6, 0.1));
    float dark = exp(-glare * 60.0) * above * (1.0 - overcast);
    color += galaxy(dir) * dark;

    // Airglow: a thin shell of faint green light ninety kilometres up, drawn along the night side's edge.
    if (dir.y < 0.0 && Air.y > 5.0) {
        float lowest = (EARTH + Air.y) * sqrt(1.0 - dir.y * dir.y) - EARTH;
        float shell = exp(-pow((lowest - 88.0) / 7.0, 2.0)) + 0.35 * smoothstep(0.0, 60.0, lowest) * (1.0 - smoothstep(70.0, 95.0, lowest));
        color += vec3(0.20, 0.46, 0.24) * shell * 0.075 * dark * smoothstep(0.12, -0.12, dot(normalize(vec3(0.0, 1.0, 0.0) - dir * dir.y), Sun.xyz)) * smoothstep(5.0, 60.0, Air.y);
    }

    // The sun: a small disc too bright to look at, with the soft glare any eye or lens adds around it.
    float toSun = acos(clamp(dot(dir, Sun.xyz), -1.0, 1.0));
    float visible = above * (1.0 - overcast);
    // Seen through the air, the sun reddens and dims near the horizon. The sky table already knows by how much.
    float air = exp(-max(Air.y, 0.0) / 8.0);
    float slant = 1.0 / max(Sun.y + 0.15 * pow(max(3.885 + degrees(asin(clamp(Sun.y, -1.0, 1.0))), 0.1), -1.253), 0.026);
    vec3 tint = exp(-(RAYLEIGH * 8.0 + vec3(MIE_EXTINCT) * 1.2 + OZONE * 15.0) * slant * air);
    float disc = 1.0 - smoothstep(0.0215, 0.0235, toSun);
    float glow = 0.0011 / (toSun * toSun + 0.0009) + exp(-toSun * 9.0) * 0.10;
    color += tint * visible * (disc * 30.0 + glow * 0.55);

    // The moon: a lit sphere showing the correct phase, with the maria sketched in.
    float toMoon = acos(clamp(dot(dir, Moon.xyz), -1.0, 1.0));
    const float moonSize = 0.026;
    if (toMoon < moonSize && above > 0.5) {
        vec3 right = normalize(cross(Moon.xyz, vec3(0.0, 0.0, 1.0)));
        vec3 upward = cross(right, Moon.xyz);
        vec2 p = vec2(dot(dir, right), dot(dir, upward)) / sin(moonSize);
        float z = sqrt(max(0.0, 1.0 - dot(p, p)));
        // The illuminated fraction fixes how far round the terminator sits.
        float phase = acos(clamp(2.0 * abs(Moon.w) - 1.0, -1.0, 1.0));
        vec3 lightDir = vec3(sin(phase) * sign(Moon.w + 1e-4), 0.0, cos(phase));
        float lit = smoothstep(-0.03, 0.12, dot(vec3(p, z), lightDir));
        float maria = smoothstep(0.42, 0.66, textureLod(CloudMap, p * 0.11 + 0.37, 0.0).g);
        float craters = textureLod(CloudMap, p * 0.45 + 0.1, 0.0).b;
        vec3 face = vec3(0.86, 0.85, 0.82) * (0.62 + 0.30 * craters) * (1.0 - 0.42 * maria);
        float edge = 1.0 - smoothstep(moonSize * 0.965, moonSize, toMoon);
        vec3 shown = face * (lit * 0.85 + 0.006);
        color = mix(color, max(color, color * 0.6 + shown), edge * (1.0 - overcast));
    }
    color += vec3(0.5, 0.6, 0.8) * exp(-toMoon * 26.0) * 0.035 * abs(Moon.w) * dark;

    fragColor = vec4(dither(toDisplay(color), gl_FragCoord.xy), 1.0);
}
