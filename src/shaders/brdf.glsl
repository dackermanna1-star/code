float dGGX(float nh, float a) { float a2 = a * a, d = (nh * a2 - nh) * nh + 1.0; return a2 / (PI * d * d + 1e-7); }
float vSmith(float nv, float nl, float a) { return 0.5 / mix(2.0 * nl * nv, nl + nv, a); }
vec3 fSch(vec3 f0, float vh) { float f = pow(max(1.0 - vh, 0.0), 5.0); return f0 + (vec3(1.0) - f0) * f; }
vec2 envBRDF(float r, float nv) { const vec4 c0 = vec4(-1, -0.0275, -0.572, 0.022), c1 = vec4(1, 0.0425, 1.04, -0.04); vec4 k = r * c0 + c1; float a = min(k.x * k.x, exp2(-9.28 * nv)) * k.x + k.y; return vec2(-1.04, 1.04) * a + k.zw; }
