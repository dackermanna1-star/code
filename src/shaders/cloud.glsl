#include "common"
#include "fsq"
#ifdef FRAG
// Thin high cloud (cirrus wisps + a little altocumulus) on a curved shell, stored as a hemispheric map.
in vec2 vUv; out vec4 o; uniform float uCover, uCT; uniform sampler2D tSkyView;
float n3(vec2 p) { return vn(p); }
float fb(vec2 p) { float s = 0.0, a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 6; i++) { s += a * n3(p); p = m * p + 3.1; a *= 0.52; } return s; }
void main() {
  vec2 q = vUv * 2.0 - 1.0; float r2 = dot(q, q); if (r2 > 1.0) { o = vec4(0, 0, 0, 1); return; } vec3 d = vec3(2.0 * q.x, 1.0 - r2, 2.0 * q.y) / (1.0 + r2); float R = 6360.0, H = 9.0, b = R * d.y, t = -b + sqrt(b * b + 2.0 * R * H + H * H); vec2 p = d.xz * t; p += vec2(uCT * 0.012, uCT * 0.004);
  vec2 w = vec2(fb(p * 0.05 + 7.0), fb(p * 0.05 + 31.0)) - 0.5; vec2 ax = normalize(vec2(0.86, 0.5)); vec2 a = vec2(dot(p, ax), dot(p, vec2(-ax.y, ax.x))) + w * 9.0; float str = fb(vec2(a.x * 0.045, a.y * 0.34) + w * 1.3), mask = smoothstep(0.50 - uCover * 0.22, 0.80 - uCover * 0.12, fb(p * 0.021 + 90.0)); float ci = pow(sat(str * 1.55 - 0.42), 1.8) * mask;
  float fib = fb(vec2(a.x * 0.16, a.y * 1.4)); ci *= 0.55 + 0.9 * fib; float ac = smoothstep(0.60, 0.95, fb(p * 0.32 + w * 3.0)) * smoothstep(0.55 - uCover * 0.15, 0.85, fb(p * 0.035 + 11.0)) * 0.7; float od = (ci * 1.15 + ac) * (0.6 + 0.4 * sat(d.y * 3.0));
  float T = exp(-od), c = dot(d, uSun.xyz), g = 0.82, ph = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5) * 0.08 + 0.34; vec3 amb = uSH[0].rgb * 0.282 * 1.15 * uNight.w; vec3 L = mix(uSunCol.rgb, vec3(luma(uSunCol.rgb)), 0.7 * smoothstep(0.12, 0.55, uSun.y)) * ph * 0.8 + amb; o = vec4(L * (1.0 - T), T);
}
#endif
