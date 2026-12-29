// Intermediate targets are RGBA16F where the backend allows it. The RGBA8 fallback stores a reversible
// tone-mapped square root instead, which keeps highlights above 1 and hides banding in the shadows.
#ifdef LDR_TARGETS
vec4 packHdr(vec4 c) {
    return vec4(sqrt(c.rgb / (1.0 + c.rgb)), c.a);
}
vec4 unpackHdr(vec4 c) {
    vec3 s = c.rgb * c.rgb;
    return vec4(s / max(1.0 - s, 1.0 / 64.0), c.a);
}
#else
vec4 packHdr(vec4 c) {
    return c;
}
vec4 unpackHdr(vec4 c) {
    return c;
}
#endif
