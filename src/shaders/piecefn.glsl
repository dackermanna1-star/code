// surface damage of a piece: hairline cracks that open up, soot, charring that eats its way in from the edges, embers
#ifdef FRAG
float cellEdge(vec2 p) { // distance to the border between two irregular cells
  vec2 n = floor(p), f = fract(p), mg = vec2(0.0), mr = vec2(0.0); float md = 8.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), o = vec2(h12(n + g), h12(n + g + 37.7)), r = g + o - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
  md = 8.0; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(i, j), o = vec2(h12(n + g), h12(n + g + 37.7)), r = g + o - f; if (dot(mr - r, mr - r) > 1e-5) md = min(md, dot(0.5 * (mr + r), normalize(r - mr))); } return md;
}
vec2 planar(vec3 p, vec3 n) { vec3 a = abs(n); return a.y > 0.62 ? p.xz : a.x > a.z ? p.zy : p.xy; }
// st: char, glow, crack. grain: 1 = timber. Returns emission
vec3 wear(inout vec3 alb, inout vec3 n, inout float rough, inout float ao, inout float metal, vec3 st, vec3 rest, vec3 rn, vec3 view, float kind, vec2 gq, float seed) { /* kind: 0 tough stuff, 1 timber (gq runs along the grain), 2 mineral */
  vec3 em = vec3(0.0); float grain = kind > 0.5 && kind < 1.5 ? 1.0 : 0.0; vec2 q = planar(rest, rn); float px = length(view) * 0.0016;
  if (st.z > 0.02 && kind > 0.5) { float w = 0.0; if (grain > 0.5) { /* long checks along the grain, few and thin, that open where the load was */
      vec2 g = gq + vec2(seed * 31.0, seed * 17.0); float lane = floor(g.y * 26.0), f = abs(fract(g.y * 26.0 + (vn(vec2(g.x * 3.0, lane * 7.1)) - 0.5) * 0.8) - 0.5), on = smoothstep(1.04 - st.z * 0.62, 1.10 - st.z * 0.62, vn(vec2(g.x * 1.6 + lane * 3.7, lane * 1.3 + 0.5))), wd = 0.012 + 0.05 * st.z * vn(vec2(g.x * 4.0, lane)); w = on * (1.0 - smoothstep(wd, wd + 0.02 + px * 26.0, f)) * sat(wd / max(px * 26.0, 1e-4)); }
    else { vec2 u = q * 2.3 + (vec2(fbm2(q * 4.0), fbm2(q * 4.0 + 9.0)) - 0.5) * 0.9; float e = cellEdge(u) / 2.3, r = vn(q * 1.7 + seed * 23.0) * 0.8 + vn(q * 6.0) * 0.2, on = smoothstep(1.0 - st.z * 1.1, 1.25 - st.z * 1.1, r), wd = 0.0012 + 0.006 * st.z * vn(q * 9.0); w = on * (1.0 - smoothstep(wd, wd + max(px, 0.002), e)) * sat(wd / max(px, 1e-4)); float e2 = cellEdge(u * 2.7) / 6.2; w = max(w, 0.6 * smoothstep(0.75, 1.1, st.z + r * 0.4) * (1.0 - smoothstep(0.001, 0.001 + max(px, 0.002), e2)) * sat(0.001 / max(px, 1e-4) + 0.2)); }
    alb *= 1.0 - 0.82 * w; ao *= 1.0 - 0.6 * w; rough = mix(rough, 0.95, w); }
  if (st.x > 0.004) { float f = fbm2(q * 1.9) * 0.40 + fbm2(q * 7.0 + 5.0) * 0.32 + fbm2(q * vec2(23.0, 17.0) + 1.0) * 0.28, k = st.x * 1.45 - 0.14, soot = smoothstep(f - 0.42, f + 0.30, k), deep = smoothstep(f - 0.16, f + 0.17, st.x * 1.6 - 0.62); float al = 0.0; if (deep > 0.01 && grain > 0.5) { vec2 u = q * vec2(26.0, 34.0) * (0.8 + 0.3 * vn(q * 2.0)); float e = cellEdge(u); al = 1.0 - smoothstep(0.02, 0.16, e); n = normalize(n + (vec3(dFdx(e), dFdy(e), 0.0)) * 0.0); }
    vec3 c = mix(vec3(0.020, 0.018, 0.017), vec3(0.055, 0.052, 0.050), smoothstep(0.55, 0.85, vn(q * 21.0)) * deep * 0.6); c = mix(c, vec3(0.30, 0.29, 0.28), smoothstep(0.72, 0.95, fbm2(q * 9.0 + 3.0)) * deep * smoothstep(0.75, 1.0, st.x)); c *= 1.0 - 0.75 * al; alb = mix(alb, alb * vec3(0.30, 0.25, 0.21), soot * 0.9); alb *= 1.0 - 0.45 * smoothstep(0.35, 0.8, soot) * vn(q * vec2(5.0, 1.3)); alb = mix(alb, c, deep); rough = mix(rough, 0.92, max(soot * 0.7, deep)); metal *= 1.0 - 0.7 * soot; ao *= 1.0 - 0.3 * al * deep;
    if (st.y > 0.003) { float t = uCam.w, pl = vn(q * 11.0 + vec2(t * 0.21, -t * 0.33)) * 0.6 + vn(q * 37.0 + vec2(-t * 0.6, t * 0.4)) * 0.4, rim = smoothstep(0.055, 0.0, abs(f - (st.x * 1.6 - 0.66))), big = smoothstep(0.35, 0.75, vn(q * 2.3 + vec2(t * 0.05, seed * 7.0))), h = sat(st.y * big * (0.16 * smoothstep(0.5, 0.85, pl) + 1.0 * rim * pl + 1.0 * al * pl * deep)); em = vec3(1.0, 0.15 + 0.22 * h, 0.014 + 0.05 * h * h) * h * h * 17.0; } }
  return em;
}
#endif
