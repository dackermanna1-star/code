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
  if (uOver.w > 0.0) { // the low deck: soft rolls and hollows about a kilometre up, ragged dark scud beneath it when it rains
    float h2 = 1.1, t2 = -b + sqrt(b * b + 2.0 * R * h2 + h2 * h2), rn = uWet.z, near = smoothstep(0.03, 0.42, d.y); vec2 k = d.xz * t2 + vec2(uCT * 0.0050, uCT * 0.0032), wp = vec2(fb(k * 0.55 + 3.0), fb(k * 0.55 + 47.0)) - 0.5; float f1 = fb(k * 0.34 + wp * 1.5), f2 = fb(k * 1.15 + wp * 2.2 + 20.0), f3 = fb(k * vec2(3.4, 4.2) + wp * 3.0 + 60.0);
    float th = (f1 - 0.5) * 1.5 + (f2 - 0.5) * 0.75 + (f3 - 0.5) * 0.30, cov = smoothstep(0.94 - uOver.w * 1.30, 1.16 - uOver.w * 1.02, f1 * 0.62 + f2 * 0.38 + 0.12), scud = smoothstep(0.52, 0.80, fb(k * 0.95 + wp * 3.4 + vec2(uCT * 0.004, 0.0) + 130.0)) * rn; float gr = 0.50 + 0.50 * d.y, amp = mix(0.10, 0.34, near) * (1.0 - 0.25 * rn);
    vec3 c2 = uOver.rgb * gr * exp(-th * amp * 1.5) * (1.0 - 0.34 * scud * near); c2 *= 1.0 + (0.55 * pow(sat(c), 10.0) + 0.25 * pow(sat(c), 3.0)) * (1.0 - 0.75 * rn); float thin = 1.0 - smoothstep(0.45, 1.0, uOver.w); c2 += uSunCol.rgb * thin * (0.10 + 0.55 * exp(-cov * 2.0) * pow(sat(c * 0.5 + 0.5), 6.0) + 0.16 * (1.0 - cov)); // broken cloud catches the sun on its edges
    vec3 warm = uNight.x * vec3(0.074, 0.058, 0.046) * (0.60 + 0.35 * th) * (0.7 + 0.5 * pow(1.0 - sat(d.y), 3.0)); c2 += warm * 0.55; float a = cov; o = vec4(mix(o.rgb, c2, a), o.a * (1.0 - a)); }
}
#endif
