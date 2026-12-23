import { GI, LIGHTS, SUN } from './lighting.glsl';
import { BRDF, HEAD, SKY } from './glsl';

/**
 * Clear and tinted glass, drawn over the lit picture: what it mirrors is added, what it holds
 * back is taken from the picture behind it.
 */
export const CLEAR_FS = /* glsl */ `
${HEAD}
${SKY}
${BRDF}
${GI}
${SUN}
${LIGHTS}
uniform sampler3D uNoise, uSoot;
uniform sampler2D uMatTab;
in vec3 vL, vN, vW; in vec4 vQ, vA, vB, vS, vH;
#if GEOM == 1
in vec3 vUv;
#endif
out vec4 o;
int lsb(uint m) { uint b = m & (~m + 1u); return int(log2(float(b)) + 0.5); }
void main() {
  int tone = int(floor(vA.y + 0.5) / 8.0);
  vec3 dye = tone > 0 ? texelFetch(uMatTab, ivec2(tone, 3), 0).rgb : vec3(0.86, 0.96, 0.94);
  float damage = vB.y;
  vec3 N = normalize(vN), ripple = textureLod(uNoise, vL * vec3(0.7, 0.45, 0.7) + vA.z * 0.013, 0.0).rgb - 0.5;
  bool pane = GEOM == 0 && min(vH.x, min(vH.y, vH.z)) < 0.016;
  vec3 n = normalize(qrot(vQ, normalize(N + (pane ? ripple * 0.006 : ripple * 0.02)))), v = normalize(uCam - vW);
  float nv = max(abs(dot(n, v)), 0.03);
  if (dot(n, v) < 0.0) n = -n;
  float F = 0.045 + 0.955 * pow(1.0 - nv, 5.0); F = min(F * 1.7, 1.0); // both faces of the sheet
  vec3 r = reflect(-v, n); Probe p = probeAt(uProbeA, uProbeB, vW + n * 0.6);
  vec3 inside = shIrradiance(p.L0, p.V * 0.8, r) + uAmbientFloor;
  float open = smoothstep(0.03, 0.45, p.sky * (0.4 + 0.6 * saturate(r.y * 1.5 + 0.5)));
  vec3 env = mix(inside, skyColor(normalize(vec3(r.x, max(r.y, 0.01), r.z)), 1.0), open);
  vec3 c = env * F;
  float hold = tone > 0 ? 0.42 + 0.3 * (1.0 - luma(dye)) : 0.05;
  hold = mix(hold, 1.0, F);
  vec3 body = tone > 0 ? dye * (inside * 0.55 + env * 0.12) : vec3(0.0);
#if GEOM == 0
  // Cut edges gather light and show the green of the glass.
  vec3 a = abs(N), h = vH.xyz; float thin = min(h.x, min(h.y, h.z));
  float along = dot(a, h);
  if (pane && along > thin * 1.5) { body = dye * vec3(0.42, 0.72, 0.62) * inside * 1.6 + env * 0.25; hold = 0.85; }
  else if (pane) {
    vec3 q = h - abs(vL); float e = min(a.x > 0.5 ? 9.0 : q.x, min(a.y > 0.5 ? 9.0 : q.y, a.z > 0.5 ? 9.0 : q.z)), px = fwidth(e) + 1e-5;
    float rim = 1.0 - smoothstep(0.002, 0.004 + px, e); rim *= 0.004 / (0.004 + px * 0.5);
    body += rim * (inside * vec3(0.5, 0.8, 0.7) + env * 0.15); hold = max(hold, rim * 0.6);
  }
#else
  float rim = pow(1.0 - nv, 2.5); body += dye * inside * rim * 0.7; hold = max(hold, rim * 0.7);
#endif
  if (damage > 0.02) {
    float cell = textureLod(uNoise, vL * vec3(1.4, 1.1, 1.4) + vA.z * 0.031, 0.0).a, w = 0.008 + 0.03 * damage, k = 1.0 - smoothstep(w * 0.4, w + fwidth(cell), cell);
    k *= smoothstep(0.0, 0.3, damage); body += k * (inside + env * 0.4) * 0.8; hold = max(hold, k * 0.8);
  }
  float soot = max(vB.x, textureLod(uSoot, (vW + n * 0.6 - vec3(-48.0, -4.0, -48.0)) / vec3(96.0, 32.0, 96.0), 0.0).r);
  soot = smoothstep(0.1, 0.9, soot); hold = mix(hold, 0.92, soot); body = mix(body, inside * 0.02, soot);
  // Sun and lamps glint.
  float g = 0.12, nl = dot(n, uSunDir);
  if (nl > 0.0) { vec3 hv = normalize(v + uSunDir); float d = D_GGX(saturate(dot(n, hv)), 0.0035); if (d > 0.02) c += sunFast(vW + n * 0.05) * min(d * V_Smith(nv, nl, 0.0035) * F_Schlick(vec3(0.05), saturate(dot(v, hv))).x * nl, 60.0); }
  uvec2 mask = texelFetch(uTileTex, ivec2(gl_FragCoord.xy * uTile.z), 0).rg;
  for (int w = 0; w < 2; w++) {
    uint m = w == 0 ? mask.x : mask.y;
    for (int guard = 0; m != 0u && guard < 32; guard++) {
      int i = lsb(m); m &= m - 1u; Light l = getLight(i + w * 32);
      vec3 q = l.pos - vW; float d2 = dot(q, q), nl2 = dot(n, q);
      if (d2 > l.radius * l.radius || nl2 <= 0.0) continue;
      float dist = sqrt(d2); vec3 L = q / dist, hv = normalize(v + L); float ra = 0.0025 + sq(saturate(l.size / dist)) * 0.2;
      float s = D_GGX(saturate(dot(n, hv)), ra) * V_Smith(nv, nl2 / dist, ra) * F_Schlick(vec3(0.05), saturate(dot(v, hv))).x * nl2 / dist;
      c += l.color * falloff(d2, l.radius, l.size) * min(s, 30.0);
    }
  }
  o = vec4(min(c * (1.0 - soot) + body, vec3(300.0)), hold);
}`;
