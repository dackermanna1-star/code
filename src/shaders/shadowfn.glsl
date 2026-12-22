uniform sampler2DArrayShadow tShC; uniform sampler2DArray tShD; uniform int uShTaps;
vec2 vogel(int i, float n, float rot) { float r = sqrt((float(i) + 0.5) / n), a = float(i) * 2.39996323 + rot; return r * vec2(cos(a), sin(a)); }
// returns visibility; thick = average distance to occluders (m), used for foliage/translucency
float sunShadow(vec3 P, vec3 N, float z, float noise, float softK, out float thick) {
  thick = 0.0; int c = z < uSplit.x * (0.88 + 0.12 * noise) ? 0 : z < uSplit.y * (0.88 + 0.12 * noise) ? 1 : z < uSplit.z * (0.88 + 0.12 * noise) ? 2 : 3;
  float tx = uTexel[c], ndl = dot(N, uSun.xyz); vec3 Q = P + N * tx * mix(2.4, 0.9, sat(ndl)) + uSun.xyz * tx * 0.8; vec4 s = uShadowVP[c] * vec4(Q, 1.0); vec3 q = s.xyz * 0.5 + 0.5;
  if (c == 3 && (any(lessThan(q.xy, vec2(0.002))) || any(greaterThan(q.xy, vec2(0.998))))) return 1.0; if (q.z >= 1.0) return 1.0;
  vec2 ts = vec2(textureSize(tShD, 0).xy); float toUv = 1.0 / (tx * ts.x), rot = noise * 6.2831853;
  if (c == 3) { float v = 0.0; for (int i = 0; i < 5; i++) v += SHTEX(tShC, vec4(q.xy + vogel(i, 5.0, rot) * 1.6 / ts, float(c), q.z)); return v * 0.2; }
  float search = (c == 0 ? 0.20 : c == 1 ? 0.24 : 0.36) * softK, sum = 0.0, cnt = 0.0; int nb = c == 0 ? 9 : 6;
  for (int i = 0; i < nb; i++) { float d = textureLod(tShD, vec3(q.xy + vogel(i, float(nb), rot) * search * toUv, float(c)), 0.0).r; if (d < q.z - 0.02 / uShZ[c]) { sum += d; cnt += 1.0; } }
  if (cnt < 0.5) return 1.0; float dist = (q.z - sum / cnt) * uShZ[c]; thick = dist;
  float w = clamp(dist * uSun.w * softK, tx * 0.9, search), v = 0.0; int n = c == 0 ? uShTaps : max(6, uShTaps - 4);
  for (int i = 0; i < n; i++) v += SHTEX(tShC, vec4(q.xy + vogel(i, float(n), rot + 1.3) * w * toUv, float(c), q.z)); return v / float(n);
}
