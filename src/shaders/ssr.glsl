#include "common"
#include "fsq"
#ifdef FRAG
in vec2 vUv; out vec4 o; uniform sampler2D tNrm, tMat, tDepth, tZ, tHist;
void main() {
  ivec2 px = ivec2(vUv * uRes.xy); float d = texelFetch(tDepth, px, 0).r; o = vec4(0); if (d >= 1.0) return; vec4 M = texelFetch(tMat, px, 0); int id = int(M.a * 255.0 + 0.5); float rough = id == 3 ? M.b : M.r; if (rough > mix(0.34, 0.46, uWet.x)) return;
  vec3 P = worldPos(vUv, d), N = octDec(texelFetch(tNrm, px, 0).xy), V = normalize(P - uCam.xyz), R = reflect(V, N); float z = linZ(d); if (z > mix(70.0, 130.0, uWet.x)) return; float n = ignT(gl_FragCoord.xy); { float a = rough * rough, u = 0.82 * fract(n * 7.77), r = a * sqrt(u / (1.0 - u)), ph = 6.2831853 * n; vec3 up = abs(N.y) < 0.99 ? vec3(0, 1, 0) : vec3(1, 0, 0), T = normalize(cross(up, N)), B = cross(N, T); vec3 S = reflect(V, normalize(N + (T * cos(ph) + B * sin(ph)) * r)); if (dot(S, N) > 0.01) R = S; }
  float len = mix(min(28.0, z * 1.6 + 5.0), min(64.0, z * 2.6 + 9.0), uWet.x); vec4 a = uVP * vec4(P + N * 0.012 * z * 0.3, 1.0), b = uVP * vec4(P + R * len, 1.0); if (b.w < uMisc.x * 1.2) { float k = (a.w - uMisc.x * 1.2) / (a.w - b.w); b = mix(a, b, k); }
  // perspective-correct march in screen space
  vec3 s0 = vec3(a.xy / a.w * 0.5 + 0.5, 1.0 / a.w), s1 = vec3(b.xy / b.w * 0.5 + 0.5, 1.0 / b.w); vec2 dl = abs(s1.xy - s0.xy) * uRes.xy; float steps = clamp(max(dl.x, dl.y) / 5.0, 8.0, 40.0), pt = 0.0; bool hit = false; float t = 0.0;
  for (int i = 0; i < 40; i++) { if (float(i) >= steps) break; t = pow((float(i) + 0.4 + n * 0.6) / steps, 1.25); vec3 s = mix(s0, s1, t); if (s.x < 0.0 || s.y < 0.0 || s.x > 1.0 || s.y > 1.0) return; float rz = 1.0 / s.z, sz = textureLod(tZ, s.xy, 0.0).r, df = rz - sz; float th = 0.12 + rz * 0.03 + abs(rz - 1.0 / mix(s0.z, s1.z, pt)); if (df > 0.0 && df < th) { hit = true; break; } pt = t; }
  if (!hit) return; float lo = pt, hi = t; for (int i = 0; i < 5; i++) { float m = (lo + hi) * 0.5; vec3 s = mix(s0, s1, m); if (1.0 / s.z > textureLod(tZ, s.xy, 0.0).r) hi = m; else lo = m; }
  vec3 s = mix(s0, s1, hi); float dd = textureLod(tDepth, s.xy, 0.0).r; if (dd >= 1.0) return; vec3 H = worldPos(s.xy, dd); vec3 hn = octDec(textureLod(tNrm, s.xy, 0.0).xy); if (dot(hn, R) > 0.15) return; vec4 pc = uPrevVP * vec4(H, 1.0); vec2 pu = pc.xy / pc.w * 0.5 + 0.5; vec2 e = min(pu, 1.0 - pu); float f = sat(min(e.x, e.y) * 14.0) * sat(min(min(s.x, 1.0 - s.x), min(s.y, 1.0 - s.y)) * 14.0);
  if (f <= 0.0) return; f *= 1.0 - smoothstep(mix(0.2, 0.34, uWet.x), mix(0.34, 0.46, uWet.x), rough); o = vec4(min(textureLod(tHist, pu, 0.0).rgb, vec3(60.0)) * f, f); // premultiplied, so that blurring does not drag in black
}
#endif
