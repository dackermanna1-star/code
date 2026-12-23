#include "common"
#include "fsq"
#ifdef FRAG
// Turns the dry G-buffer into a wet one: soaked and darkened materials, a glossy film, puddles with rain rings, running gutters, beads on paint and glass.
// The ground writes water data into the emissive target (ids 7 paving, 8 soil): r = how readily water stands here, g = fine relief, b = 1 + signed flow along the kerb.
#include "rainfn"
#include "dropfn"
#include "street"
in vec2 vUv; layout(location = 0) out vec4 oA; layout(location = 1) out vec4 oN; layout(location = 2) out vec4 oM;
uniform sampler2D tAlb, tNrm, tMat, tEmi, tDepth; uniform float uLive; // 0 for reflection probes: no moving detail
vec2 rings(vec2 p, float t, float dens, float px) { // slope of the circular waves around drop impacts
  vec2 g = vec2(0.0); mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    float s = 0.155 + 0.055 * float(i), k = sat(1.5 - px / 0.0055); if (k <= 0.0) break; p = m * p + 3.7; vec2 q = p / s, c = floor(q); float h = h12(c + float(i) * 13.7), tt = t * (1.25 + 0.5 * h) + h * 7.0, n = floor(tt), u = tt - n; vec2 r = h22(c + n * 5.31 + float(i) * 31.0); if (h12(r * 91.0 + c) > dens) continue;
    vec2 d = (q - c - 0.5 - (r - 0.5) * 0.42) * s; float l = length(d), e = l - u * 0.27 * s * 1.05 - 0.004, w = 0.0060 + 0.006 * u, a = (1.0 - u) * sqrt(1.0 - u) * smoothstep(0.0, 0.06, u) * smoothstep(0.5 * s, 0.32 * s, l); vec2 v = d / max(l, 1e-4) * (e / w) * exp(-sq(e / w)) * a * k * 0.95; for (int j = 0; j < i; j++) v = v * m; g += v; 
  }
  return g;
}
vec2 slope(vec2 p) { float e = 0.35, a = vn(p); return vec2(vn(p + vec2(e, 0.0)) - a, vn(p + vec2(0.0, e)) - a) / e; }
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); float d = texelFetch(tDepth, px, 0).r; vec4 A = texelFetch(tAlb, px, 0), Q = texelFetch(tNrm, px, 0), M = texelFetch(tMat, px, 0); oA = A; oN = Q; oM = M; if (d >= 1.0) return;
  int id = int(M.a * 255.0 + 0.5); vec3 P = worldPos(vUv, d), N = octDec(Q.xy); float z = linZ(d), ps = z * 2.0 / (uProj[1][1] * uRes.y), noise = ignT(gl_FragCoord.xy); if (id == 11) return; if (id > 8) { oM.a = (id == 9 ? 3.0 : 1.0) / 255.0; return; } /* a moving car brings its own water */ bool soil = id == 8, pave = id == 7, leaf = id == 2 || id == 5; vec3 W = pave || soil ? texelFetch(tEmi, px, 0).rgb : vec3(0.3, 0.5, 1.0);
  // shelter
  vec3 B = P + N * (abs(N.y) > 0.6 ? 0.06 : 0.20); float ex = 0.0, a0 = noise * 6.2831853; for (int i = 0; i < 3; i++) { float a = a0 + float(i) * 2.0944; ex += rainAt(B + vec3(cos(a), 0.0, sin(a)) * (0.10 + 0.13 * float(i)) * (leaf ? 0.3 : 1.0)); } ex /= 3.0; if (ex <= 0.0) return;
  float wl = uWet.x, rain = uWet.z, up = N.y; vec2 q = abs(N.y) > 0.6 ? P.xz : vec2(P.x + P.z, P.y); float far = sat(ps * 30.0), fine = mix(vn(q * 47.0) * 0.6 + vn(q * 111.0) * 0.4, 0.5, far), slow = pave || soil ? sat(1.05 - W.x) : vn(q * 1.3) * 0.7 + 0.15;
  float w = smoothstep(0.0, 0.2, wl * 1.22 - mix(fine, slow, 0.55) * 0.95) * ex; // the first drops leave spots; high ground dries first
  vec3 alb = A.rgb; float rough = M.r, metal = M.g, prm = M.b, ao = A.a; float t = uCam.w;
  if (leaf) { w = wl * ex; alb = mix(alb, pow(max(alb, vec3(1e-4)), vec3(1.10)) * 0.92, w); rough = mix(rough, id == 5 ? 0.52 : 0.33, w); }
  else if (id == 3 || id == 4) {
    w = wl * ex; bool flat1 = N.y > 0.55; vec3 T = flat1 ? vec3(1, 0, 0) : normalize(cross(vec3(0, 1, 0), N)), U = flat1 ? vec3(0, 0, 1) : cross(N, T); vec2 p = flat1 ? P.xz : vec2(dot(P, T), P.y / max(U.y, 0.3)); vec3 b = beads(p, ps, w * (id == 4 ? 0.75 : 1.0)); if (!flat1 && uLive > 0.5) { vec3 r = runs(p, ps, w * (0.35 + 0.65 * rain), t); b = mix(b, r, step(0.02, r.z)); }
    vec2 dance = flat1 && uLive > 0.5 ? rings(P.xz, t, rain * 0.9, ps) * 0.35 : vec2(0.0); N = normalize(N + (T * b.x + U * b.y) * 0.72 + vec3(-dance.x, 0.0, -dance.y)); float fz = sat(ps * 110.0); /* beads too small to see blur the reflection instead */
    if (id == 3) { alb *= mix(1.0, 0.86, w); prm = mix(mix(prm, 0.035 + 0.10 * fz, w), 0.02, b.z); rough = mix(rough, 0.35, w * 0.6); } else rough = mix(mix(rough, 0.05 + 0.10 * fz, w), 0.02, b.z);
  } else {
    float por = sat((rough - 0.30) / 0.45) * (1.0 - metal); if (pave) por = max(por, 0.85); float side = smoothstep(0.75, 0.35, up); if (side > 0.0) { float run = smoothstep(0.30, 0.68, vn(vec2(q.x * 4.0, q.y * 0.45)) * 0.6 + vn(vec2(q.x * 17.0, q.y * 1.3)) * 0.4 + (wl - 0.6) * 0.35 + rain * 0.12); w *= mix(1.0, 0.25 + 0.75 * run, side); }
    vec3 soak = alb * mix(0.88, soil ? 0.50 : pave ? 0.38 : 0.46, por); float l = luma(soak); soak = max(mix(vec3(l), soak, pave ? 1.04 : 1.18), vec3(0.0)); if (pave) { float s = max(luma(soak), 1e-4), c = s > 0.05 ? 0.05 + (s - 0.05) * 0.50 : s; soak *= c / s; } /* the film hides the contrast of single stones */ alb = mix(alb, soak, w); float rw = pave ? 0.150 + 0.11 * W.y + 0.07 * vn(P.xz * 1.7) - 0.035 * rain : soil ? 0.42 : mix(0.20, mix(0.30, 0.46, side), por); rough = mix(rough, min(rough, rw), w);
    N = normalize(mix(N, normalize(N * vec3(0.55, 1.0, 0.55) + (side > 0.0 ? N * 0.8 : vec3(0.0))), w * por)); if (id == 6) rough = 0.55;
    if (!(pave || soil)) W.x = up > 0.985 ? 0.12 + 0.62 * smoothstep(0.35, 0.75, vn(P.xz * 2.1 + 5.0) * 0.7 + vn(P.xz * 7.0) * 0.3) : 0.0;
    float th = 1.0 - uWet.y * 0.74, dp = W.x - th - (W.y - 0.5) * 0.055, pud = smoothstep(-0.015, 0.045, dp) * smoothstep(0.15, 0.75, ex) * step(0.01, W.x);
    float fl = W.z - 1.0, fa = abs(fl);
    if (pud > 0.001) {
      float dep = sat(dp * 4.0); vec2 g = vec2(0.0); alb = mix(alb, vec3(luma(alb)) * vec3(1.0, 0.995, 0.97), 0.45 * pud);
      if (uLive > 0.5) { float live = rainAt(P + vec3(0.0, 0.05, 0.0)); if (rain > 0.0) g += rings(P.xz, t, (0.12 + 0.88 * rain) * live, ps) * (0.55 + 0.45 * dep); float k = sat(1.4 - ps * 26.0); if (k > 0.0) { g += slope(P.xz * 5.0 + uWind.xy * t * 1.3) * 0.012 * uWind.z * k; }
        if (fa > 0.02) { vec2 T = streetT(P.xz), S = vec2(-T.y, T.x); float sp = t * 0.62 * sign(fl), kk = sat(1.4 - ps * 40.0), u = dot(P.xz, T), v = dot(P.xz, S); vec2 f1 = slope(vec2(u * 3.1 - sp * 3.1, v * 17.0)), f2 = slope(vec2(u * 8.0 - sp * 11.0 + 5.0, v * 31.0 + 0.6 * sin(u * 2.0))); vec2 f = f1 * vec2(0.5, 1.0) * 0.10 + f2 * vec2(0.6, 1.0) * 0.07; g += (T * f.x + S * f.y) * fa * kk; float foam = smoothstep(0.74, 0.92, vn(vec2(u * 9.0 - sp * 9.0, v * 26.0)) * 0.65 + vn(vec2(u * 31.0 - sp * 31.0, v * 60.0)) * 0.35) * fa * kk * rain; alb = mix(alb, vec3(0.42, 0.40, 0.36), foam * 0.35); } }
      N = normalize(mix(N, normalize(vec3(-g.x, 1.0, -g.y)), pud)); rough = mix(rough, 0.028 + 0.10 * rain * sat(ps * 60.0) + 0.02 * fa, pud); alb = mix(alb, alb * mix(vec3(0.74), vec3(0.42, 0.43, 0.42), dep) + vec3(0.0036, 0.0035, 0.0031) * dep, pud); alb *= 1.0 + clamp((g.x * 0.8 + g.y * 0.6) * 2.0, -0.5, 0.9) * pud; /* light bent by the ripples dances on the bottom */ metal *= 1.0 - pud; prm = pave ? pud : prm; ao = mix(ao, 1.0, pud * 0.7);
    } else if (pave) prm = 0.0;
    if (uLive > 0.5 && rain > 0.15 && up > 0.8 && ps > 0.004) { vec2 c = floor(P.xz / 0.11); float n = floor(t * 13.0 + h12(c) * 5.0), h = h12(c + n * 1.7); if (h < rain * 0.15) { vec2 o = (P.xz / 0.11 - c - 0.5) / (0.10 + 0.3 * sat(ps * 12.0)); alb = mix(alb, vec3(0.46), exp(-dot(o, o)) * 0.17 * ex * sat(ps * 250.0 - 1.0) * sat(2.0 - ps * 22.0)); } } // spray too small for sprites
  }
  oA = vec4(alb, ao); oN = vec4(octEnc(N), Q.zw); oM = vec4(rough, metal, prm, M.a);
}
#endif
