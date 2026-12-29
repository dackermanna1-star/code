// Umbralight - light level curves and exposure shared by the fragment shader and the light map.

// Block light estimated from the 0..15 light level alone. Used outside the voxel volume and when it is disabled.
vec3 umbra_level_block_light(float level) {
    float energy = pow(level, 4.6) * 1.35;
    vec3 tint = mix(vec3(1.0, 0.40, 0.13), vec3(1.0, 0.68, 0.38), level * level);
    return tint * energy;
}

// How much of the sky dome a position with the given sky light level can see.
float umbra_sky_openness(float level) {
    return level * level * (0.2 + 0.8 * level);
}

// Linear irradiance -> multiplier for display-referred texture colours.
vec3 umbra_expose(vec3 light) {
    vec3 x = max(light, vec3(0.0)) * umbra_BaseAmbient.w * 1.15;
    // Compressing each channel alone turns bright orange light yellow. Compress the brightness and keep most of the hue.
    float peak = max(x.r, max(x.g, x.b)) + 1.0e-6;
    vec3 hue = x * ((1.0 - exp(-peak)) / peak);
    vec3 mapped = mix(1.0 - exp(-x), hue, 0.8);
    return pow(mapped, vec3(1.0 / 2.2)) * 1.03;
}

vec3 umbra_apply_effects(vec3 light) {
    // Night vision lifts the scene evenly; the Darkness effect takes light away.
    light += vec3(0.42, 0.45, 0.50) * umbra_Flicker.z;
    return light * (1.0 - umbra_Tone.w);
}

// Under very little light the eye loses colour and shifts towards blue.
vec3 umbra_scotopic(vec3 color, vec3 light) {
    float level = dot(light, vec3(0.2126, 0.7152, 0.0722));
    float rods = (1.0 - smoothstep(0.0015, 0.035, level)) * umbra_Tone.x;
    float grey = dot(color, vec3(0.20, 0.60, 0.20));
    return mix(color, grey * vec3(0.80, 0.97, 1.28), rods);
}
