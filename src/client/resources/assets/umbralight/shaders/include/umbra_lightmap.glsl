// Umbralight - replaces the vanilla light map while the world is drawn, so geometry whose shaders are not patched
// (signs, name tags, shaders from other mods) follows the same day, night and torch brightness.

vec4 umbra_light_map(vec4 vanilla, vec2 uv) {
    if (umbra_Mode.x == 0) return vanilla;
    vec2 level = floor(uv * 16.0) / 15.0;
    // The user interface draws with full block and sky light and must stay white.
    if (level.x > 0.99 && level.y > 0.99) return vec4(1.0);
    vec3 light = umbra_BaseAmbient.rgb + umbra_SkyAmbient.rgb * umbra_sky_openness(level.y);
    light += umbra_KeyColor.rgb * (0.6 * smoothstep(0.90, 0.99, level.y));
    light += umbra_level_block_light(level.x) * umbra_Tone.z;
    return vec4(max(umbra_expose(umbra_apply_effects(light)), vec3(step(0.99, level.x) * 0.9)), 1.0);
}
