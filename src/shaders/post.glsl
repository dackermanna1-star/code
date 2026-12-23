#include "common"
#include "fsq"
#ifdef FRAG
in vec2 vUv; out vec4 o; uniform sampler2D tSrc; uniform vec4 uTx; // 1/src size, params
#if MODE == 0
void main() { // bloom downsample, 13 tap, first level suppresses fireflies
  vec2 t = uTx.xy; vec3 a = textureLod(tSrc, vUv + t * vec2(-2, 2), 0.0).rgb, b = textureLod(tSrc, vUv + t * vec2(0, 2), 0.0).rgb, c = textureLod(tSrc, vUv + t * vec2(2, 2), 0.0).rgb, d = textureLod(tSrc, vUv + t * vec2(-2, 0), 0.0).rgb, e = textureLod(tSrc, vUv, 0.0).rgb, f = textureLod(tSrc, vUv + t * vec2(2, 0), 0.0).rgb, g = textureLod(tSrc, vUv + t * vec2(-2, -2), 0.0).rgb, h = textureLod(tSrc, vUv + t * vec2(0, -2), 0.0).rgb, i = textureLod(tSrc, vUv + t * vec2(2, -2), 0.0).rgb, j = textureLod(tSrc, vUv + t * vec2(-1, 1), 0.0).rgb, k = textureLod(tSrc, vUv + t * vec2(1, 1), 0.0).rgb, l = textureLod(tSrc, vUv + t * vec2(-1, -1), 0.0).rgb, m = textureLod(tSrc, vUv + t * vec2(1, -1), 0.0).rgb;
  vec3 g0 = (j + k + l + m) * 0.25, g1 = (a + b + d + e) * 0.25, g2 = (b + c + e + f) * 0.25, g3 = (d + e + g + h) * 0.25, g4 = (e + f + h + i) * 0.25;
  if (uTx.z > 0.5) { float w0 = 1.0 / (1.0 + luma(g0) * uMisc.w), w1 = 1.0 / (1.0 + luma(g1) * uMisc.w), w2 = 1.0 / (1.0 + luma(g2) * uMisc.w), w3 = 1.0 / (1.0 + luma(g3) * uMisc.w), w4 = 1.0 / (1.0 + luma(g4) * uMisc.w); o = vec4((g0 * w0 * 0.5 + (g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) * 0.125) / (w0 * 0.5 + (w1 + w2 + w3 + w4) * 0.125), 1); }
  else o = vec4(g0 * 0.5 + (g1 + g2 + g3 + g4) * 0.125, 1);
}
#elif MODE == 1
void main() { vec2 t = uTx.xy; vec3 s = textureLod(tSrc, vUv, 0.0).rgb * 4.0; s += (textureLod(tSrc, vUv + vec2(t.x, 0), 0.0).rgb + textureLod(tSrc, vUv - vec2(t.x, 0), 0.0).rgb + textureLod(tSrc, vUv + vec2(0, t.y), 0.0).rgb + textureLod(tSrc, vUv - vec2(0, t.y), 0.0).rgb) * 2.0; s += textureLod(tSrc, vUv + t, 0.0).rgb + textureLod(tSrc, vUv - t, 0.0).rgb + textureLod(tSrc, vUv + vec2(t.x, -t.y), 0.0).rgb + textureLod(tSrc, vUv + vec2(-t.x, t.y), 0.0).rgb; o = vec4(s / 16.0 * uTx.z, 1); }
#elif MODE == 2
uniform sampler2D tPrev, tDepth; // adaptive exposure: centre-weighted log average, stored as 1x1
void main() { float s = 0.0, w = 0.0; for (int y = 0; y < 12; y++) for (int x = 0; x < 16; x++) { vec2 u = (vec2(x, y) + 0.5) / vec2(16, 12); vec2 q = u - vec2(0.5, 0.42); float k = exp(-dot(q, q) * 3.2) * (u.y > 0.62 ? 0.55 : 1.0); if (uTx.x > 0.0 && linZ(textureLod(tDepth, u, 0.0).r) < uTx.x) k *= 0.16; /* a driver's eyes are set for the road */ float l = log2(clamp(luma(textureLod(tSrc, u, 0.0).rgb), 1e-3, 40.0)); s += l * k; w += k; } float a = exp2(s / w), p = texelFetch(tPrev, ivec2(0), 0).r; o = vec4(uTx.z > 0.5 ? a : mix(p, a, uTx.w)); }
#else
uniform sampler2D tBloom, tExp; uniform vec3 uWB; uniform vec4 uGr0, uGr1; // exposure comp, contrast, saturation, warmth | vignette, grain, sharpen, bloom
vec3 agx(vec3 v) {
  const mat3 m = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104); v = m * v; v = clamp((log2(max(v, vec3(1e-10))) + 12.47393) / (4.026069 + 12.47393), 0.0, 1.0);
  vec3 x2 = v * v, x4 = x2 * x2; v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + 0.4298 * x2 + 0.1191 * v - 0.00232; return v;
}
vec3 agxOut(vec3 v) { const mat3 m = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116); return max(m * v, vec3(0)); }
void main() {
  vec2 q = vUv - 0.5; float r2 = dot(q, q); vec2 ca = q * r2 * 0.0035; vec3 c = textureLod(tSrc, vUv, 0.0).rgb; c.r = textureLod(tSrc, vUv + ca, 0.0).r; c.b = textureLod(tSrc, vUv - ca, 0.0).b;
  if (uGr1.z > 0.0) { vec3 n = textureLod(tSrc, vUv + vec2(0, uTx.y), 0.0).rgb, s = textureLod(tSrc, vUv - vec2(0, uTx.y), 0.0).rgb, e = textureLod(tSrc, vUv + vec2(uTx.x, 0), 0.0).rgb, w = textureLod(tSrc, vUv - vec2(uTx.x, 0), 0.0).rgb; float lc = luma(c), a = luma(n), b = luma(s), d = luma(e), f = luma(w), mn = min(lc, min(min(a, b), min(d, f))), mx = max(lc, max(max(a, b), max(d, f))); float amp = sqrt(sat(min(mn, 1.0 / max(uMisc.w, 1e-4) * 6.0 - mx) / max(mx, 1e-4))); float k = -amp * mix(0.0, 0.2, uGr1.z); float l2 = max((lc + (a + b + d + f) * k) / (1.0 + 4.0 * k), 0.0); c *= clamp(l2 / max(lc, 1e-5), 0.5, 2.0); }
  vec3 bl = textureLod(tBloom, vUv, 0.0).rgb; c = mix(c, bl, uGr1.w); float ex = texelFetch(tExp, ivec2(0), 0).r; c = c * 0.985 + ex * vec3(0.0085, 0.0095, 0.0115); // light scattered inside the lens lifts the deepest shadows
  c *= uWB * uGr0.x * uMisc.w / max(pow(ex, 0.82), 0.02);
  c *= mix(1.0, 1.0 - r2 * 1.35, uGr1.x); c *= mix(vec3(1), vec3(1.045, 1.0, 0.925), uGr0.w);
  vec3 v = agx(c); v = (v - 0.48) * uGr0.y + 0.48; float l = luma(v); v = l + (v - l) * uGr0.z; v += vec3(-0.006, 0.0, 0.010) * (1.0 - smoothstep(0.0, 0.45, l)) + vec3(0.004, 0.002, -0.005) * smoothstep(0.5, 1.0, l); v = pow(max(agxOut(max(v, vec3(0))), vec3(0)), vec3(2.2)); v = mix(v * 12.92, 1.055 * pow(max(v, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, v));
  float g = h12(gl_FragCoord.xy + fract(uCam.w) * 411.0) + h12(gl_FragCoord.xy * 1.3 + 77.0 + fract(uCam.w * 1.7) * 311.0) - 1.0; v += g * (uGr1.y * (0.4 + 0.6 * (1.0 - l)) + 0.5 / 255.0); o = vec4(v, 1);
}
#endif
#endif
