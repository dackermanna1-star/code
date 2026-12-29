// Umbralight - vertex side of the lighting hook.
// Vanilla multiplies the light map into the vertex colour. While the world is being drawn we hand the raw light levels
// and the camera-relative position to the fragment shader instead.

out vec2 umbra_Light;  // x: block light, y: sky light, both 0..1. Negative when the shader has no light input
out vec3 umbra_RelPos; // position relative to the camera, in world axes

vec4 umbra_take_light(vec4 vanilla, ivec2 packedLight) {
    umbra_Light = clamp(vec2(packedLight) / 240.0, 0.0, 1.0);
    return umbra_Mode.x == 0 ? vanilla : vec4(1.0);
}

// Sodium passes normalised coordinates that already point at texel centres.
vec4 umbra_take_light(vec4 vanilla, vec2 lightCoord) {
    umbra_Light = clamp((lightCoord * 256.0 - 8.0) / 240.0, 0.0, 1.0);
    return umbra_Mode.x == 0 ? vanilla : vec4(1.0);
}
