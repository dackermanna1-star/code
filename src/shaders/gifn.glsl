uniform sampler3D tG0, tG1, tG2; // per colour channel: mean radiance, mean radiance vector
float giC(vec4 s, vec3 n) { float R = max(s.x, 1e-5), l = length(s.yzw), r = min(l / R, 0.98), q = max(0.5 * (1.0 + (l > 1e-6 ? dot(s.yzw / l, n) : 0.0)), 1e-5), p = 1.0 + 2.0 * r, a = (1.0 - r) / (1.0 + r); return R * (a + (1.0 - a) * (p + 1.0) * pow(q, p)); }
vec3 giUV(vec3 P) { vec3 u = (P - uGIMin.xyz) / uGISize.xyz; return u.xzy; }
float giFade(vec3 P) { vec3 a = (P - uGIMin.xyz), b = uGIMin.xyz + uGISize.xyz - P; vec3 m = min(a, b); return uGIMin.w * sat(min(m.x, m.z) / 6.0) * sat(m.y / 2.0 + 0.5); }
vec3 giIrr(vec3 P, vec3 N, vec3 V) { // irradiance / PI
  vec3 far = shIrr(N); float f = giFade(P); if (f <= 0.0) return far * mix(0.72, 1.0, sat(N.y * 0.5 + 0.5));
  vec3 u = giUV(P + N * uGISize.w * 0.62 + V * uGISize.w * 0.18); vec3 g = vec3(giC(textureLod(tG0, u, 0.0), N), giC(textureLod(tG1, u, 0.0), N), giC(textureLod(tG2, u, 0.0), N)); return mix(far * 0.85, g, f);
}
vec3 giMean(vec3 P) { vec3 u = giUV(P); return vec3(textureLod(tG0, u, 0.0).x, textureLod(tG1, u, 0.0).x, textureLod(tG2, u, 0.0).x); }
