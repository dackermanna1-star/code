#include "common"
#include "fsq"
#ifdef FRAG
#include "shadowfn"
#include "gifn"
#include "brdf"
#include "beamfn"
uniform sampler2DArrayShadow tHS; uniform mat4 uHV[3];
in vec2 vUv; out vec4 o;
uniform sampler2D tAlb, tNrm, tMat, tEmi, tDepth, tAO, tAOZ;
uniform vec4 uLP[40], uLC[40]; uniform int uNL; // local lights: pos + radius, colour + cone
uniform float uContact; uniform int uNF; uniform sampler2D tO;
#include "airfn"
float fireShadow(vec3 P, vec3 N, vec3 l, float dl, float z, float n) { /* walls between here and a fire: through the cells of the air, then the small things on screen */
  if (uGd.x > 0.0) { vec3 c = (P + N * uGd.w * 0.75 - uOg.xyz) / uGd.w, e = c + l * (dl / uGd.w); if (all(greaterThan(c, vec3(0.0))) && all(lessThan(c, uGd.xyz))) { float D = max(dl / uGd.w - 1.6, 0.0); int k = int(min(26.0, D)) ; for (int i = 0; i < k; i++) { float t = 0.4 + (float(i) + n) * D / float(k); vec3 q = c + l * t; if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, uGd.xyz))) break; if (cel(tO, ivec3(q)).r > 0.5) return 0.0; } } }
  float len = min(dl * 0.85, 0.35 + z * 0.14); vec4 a = uVP * vec4(P + N * (0.01 + z * 0.0015), 1.0), b = uVP * vec4(P + l * len, 1.0); if (b.w < 0.1) return 1.0; vec3 s = a.xyz / a.w * 0.5 + 0.5, d = (b.xyz / b.w * 0.5 + 0.5 - s) / 9.0; for (int i = 0; i < 9; i++) { vec3 q = s + d * (float(i) + n); if (any(lessThan(q.xy, vec2(0.0))) || any(greaterThan(q.xy, vec2(1.0)))) break; float df = linZ(q.z) - linZ(textureLod(tDepth, q.xy, 0.0).r); if (df > 0.003 * z + 0.01 && df < 0.25 + 0.03 * z) return 0.0; } return 1.0;
}
float aoUp(vec2 uv, float z, out float raw) { // depth-aware upsample of half-res AO
  vec2 ts = vec2(textureSize(tAO, 0)), p = uv * ts - 0.5; ivec2 b = ivec2(floor(p)), m = ivec2(ts) - 1; vec2 f = p - floor(p); float s = 0.0, w = 0.0;
  for (int i = 0; i < 4; i++) { ivec2 q = clamp(b + ivec2(i & 1, i >> 1), ivec2(0), m); float zz = texelFetch(tAOZ, q, 0).r, bw = ((i & 1) == 1 ? f.x : 1.0 - f.x) * ((i >> 1) == 1 ? f.y : 1.0 - f.y) + 0.01, ww = bw / (0.02 + abs(zz - z) / z); s += texelFetch(tAO, q, 0).r * ww; w += ww; }
  raw = s / w; return raw;
}
float contact(vec3 P, vec3 N, float z, float noise) { // short screen-space march toward the sun: grass, leaves, trim
  float len = clamp(z * 0.035, 0.10, 0.75); vec4 a = uVP * vec4(P + N * z * 0.0012, 1.0), b = uVP * vec4(P + uSun.xyz * len, 1.0); vec3 s = a.xyz / a.w * 0.5 + 0.5, e = b.xyz / b.w * 0.5 + 0.5, d = (e - s) / 10.0; float occ = 0.0;
  for (int i = 0; i < 10; i++) { vec3 q = s + d * (float(i) + noise); if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) break; float dz = textureLod(tDepth, q.xy, 0.0).r; float a1 = linZ(q.z), a2 = linZ(dz), diff = a1 - a2; if (diff > 0.004 * z * 0.25 + 0.002 && diff < 0.10 + 0.02 * z) { occ = 1.0 - float(i) / 14.0; break; } }
  return 1.0 - occ;
}
vec3 multiAO(float v, vec3 a) { vec3 x = 2.0404 * a - 0.3324, y = -4.7951 * a + 0.6417, z = 2.7552 * a + 0.6903; return max(vec3(v), ((v * x + y) * v + z) * v); }
float beamShadow(int k, vec3 P, vec3 N, float noise) { vec4 s = uHV[k] * vec4(P + N * 0.03, 1.0); if (s.w <= 0.0) return 1.0; vec3 q = s.xyz / s.w * 0.5 + 0.5; if (any(lessThan(q.xy, vec2(0.0))) || any(greaterThan(q.xy, vec2(1.0)))) return 1.0; vec2 ts = 1.3 / vec2(textureSize(tHS, 0).xy); float v = 0.0; for (int i = 0; i < 5; i++) v += SHTEX(tHS, vec4(q.xy + vogel(i, 5.0, noise * 6.2831853) * ts, float(k), q.z - 0.00004)); return v * 0.2; }
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); float d = texelFetch(tDepth, px, 0).r; if (d >= 1.0) discard;
  vec4 A = texelFetch(tAlb, px, 0), Nv = texelFetch(tNrm, px, 0), M = texelFetch(tMat, px, 0); vec3 em = texelFetch(tEmi, px, 0).rgb; int id = int(M.a * 255.0 + 0.5); if (id == 7 || id == 8) em = vec3(0.0); /* the ground keeps its water data there */
  vec3 P = worldPos(vUv, d), N = octDec(Nv.xy), V = uCam.xyz - P; float dist = length(V); V /= dist; float z = linZ(d), noise = ignT(gl_FragCoord.xy), raw; vec3 L = uSun.xyz;
  bool fol = id == 2 || id == 5; float ao = aoUp(vUv, z, raw); float ndl = dot(N, L), th; vec3 alb = A.rgb * (1.0 - M.g);
  vec3 col = em; float sh = 0.0;
  if ((ndl > 0.0 || fol || id == 6) && luma(uSunCol.rgb) > 1e-4) { sh = sunShadow(P, fol ? L : N, z, noise, 1.0, th); if (sh > 0.01 && z < 60.0 && uContact > 0.0) sh *= mix(1.0, contact(P, N, z, noise), uContact * (id == 5 ? 0.35 : fol ? 0.55 : 1.0)); }
  if (id == 11 && uContact < -1.5) sh *= smoothstep(0.10, 0.45, A.a); vec3 sun = uSunCol.rgb * sh; float nl = sat(ndl), nv = max(abs(dot(N, V)), 1e-3); vec3 H = normalize(L + V); float nh = sat(dot(N, H)), vh = sat(dot(V, H));
  // ambient
  vec3 irr = giIrr(P, N, V); bool cab = id == 11; if (cab) { irr = irr * 0.30 + giIrr(P, normalize(vec3(N.x, 0.05, N.z + 1e-3)), V) * 0.40 + giIrr(P, vec3(0.0, -1.0, 0.0), V) * 0.45; irr = mix(irr, vec3(luma(irr)) * vec3(1.04, 1.0, 0.95), 0.72) * 1.2; ao = (0.10 + 0.90 * A.a) * mix(1.0, ao, 0.42); A.a = max(A.a, ao); } /* inside a car: light through its windows is known per vertex */ vec3 mao = multiAO(fol ? mix(min(ao, A.a), 1.0, 0.36) : min(ao, A.a), alb); /* the volume already darkens the inside of crowns */ vec3 amb = irr * alb * mao;
  if (fol) { // thin leaves: light both sides, glow when back-lit
    float t = M.b; vec3 tc = pow(max(alb, vec3(1e-4)), vec3(0.72)) * vec3(1.12, 1.18, 0.62); float back = sat(-ndl), fwd = pow(sat(dot(V, -L)), 5.0); float occ = mix(1.0, A.a, 0.75);
    col += sun * occ * (alb * (nl * (1.0 - t * 0.4) + 0.06) + tc * t * (back * 0.85 + 0.10 + fwd * 0.85)); vec3 irb = giIrr(P, -N, V); amb = (irr * (1.0 - t * 0.45) * alb + irb * tc * t * 0.55) * mao;
    float a = sq(max(M.r, 0.5)), f = pow(max(1.0 - vh, 0.0), 5.0) * 0.14 + 0.014; col += sun * occ * PI * min(dGGX(nh, a) * vSmith(nv, max(nl, 0.05), a), 0.9) * f * nl;
  } else {
    if (id == 6) col += sun * alb * (nl + 0.55 * sat(-ndl)); else col += sun * alb * nl;
    if (nl > 0.0 && sh > 0.0) {
      vec3 f0 = mix(vec3(0.04), A.rgb, M.g); float a = max(sq(M.r), 0.0025);
      if (id == 3) { col += sun * PI * dGGX(nh, a) * vSmith(nv, nl, a) * fSch(mix(vec3(0.03), A.rgb, M.g * 0.85), vh) * nl; a = max(sq(max(M.b, 0.05)), 0.0022); f0 = vec3(0.04); }
      col += sun * PI * min(dGGX(nh, a) * vSmith(nv, nl, a), 4000.0) * fSch(f0, vh) * nl;
    }
  }
  if (uWx.x > 0.0) amb += uWx.x * vec3(0.80, 0.88, 1.0) * sat(luma(irr) / max(luma(shIrr(N)), 1e-5)) * (0.35 + 0.65 * sat(N.y * 0.5 + 0.5)) * alb * mao; // lightning
  col += amb;
  for (int i = 0; i < uNL; i++) { // street lamps, porch lights
    vec3 l = uLP[i].xyz - P; float d2 = dot(l, l), r = uLP[i].w; if (d2 > r * r) continue; float dl = sqrt(d2); l /= dl; float at = sq(sat(1.0 - sq(d2 / (r * r)))) / (d2 + 0.6), cone = uLC[i].w > 0.0 ? smoothstep(uLC[i].w, uLC[i].w + 0.35, l.y) : 1.0; float k = at * cone * (cab ? A.a * 1.4 : 1.0); if (k < 1e-4) continue;
    float n1 = fol ? 0.35 + 0.65 * sat(dot(N, l)) : sat(dot(N, l)); if (i < uNF && uContact > -0.5) { k *= fireShadow(P, N, l, dl, z, noise); if (k <= 0.0) continue; } vec3 h = normalize(l + V); float a = max(sq(id == 3 ? 0.12 : M.r), 0.01); float sp = min(dGGX(sat(dot(N, h)), a) * vSmith(nv, max(n1, 0.02), a), 30.0) * 0.05; if (uWet.x > 0.0) { a = sq(id == 3 ? max(M.b, 0.05) : M.r) + 0.010; sp = mix(sp, PI * min(dGGX(sat(dot(N, h)), a) * vSmith(nv, max(n1, 0.02), a), 900.0) * fSch(vec3(0.03), sat(dot(V, h))).x * (fol ? (id == 5 ? 0.05 : 0.25) : id == 8 ? 0.10 : 1.0), uWet.x); } /* a wet road mirrors every lamp */
    col += uLC[i].rgb * k * n1 * (alb * mix(1.0, ao, 0.6) + sp);
  }
  for (int i = 0; i < uNH; i++) { // lamps of passing cars
    vec3 l, E = beamAt(i, P, l); if (maxc(E) < 2e-4) continue; if (cab) E *= A.a; float dn = dot(N, l), n1 = fol ? 0.30 + 0.70 * abs(dn) : sat(dn); int k = int(uHC[i].w); if (k >= 0) { float s = beamShadow(k, P, N, noise); if (s <= 0.0) continue; E *= s; }
    vec3 h = normalize(l + V); float g = sq(id == 3 ? max(M.b, 0.05) : M.r) + 0.012, sp = PI * min(dGGX(sat(dot(N, h)), g) * vSmith(nv, max(n1, 0.02), g), 700.0) * fSch(vec3(0.035), sat(dot(V, h))).x * (fol ? 0.15 : id == 8 ? 0.10 : 1.0) * smoothstep(-0.05, 0.02, dn); col += E * (n1 * alb * mix(1.0, ao, 0.6) + n1 * sp);
  }
  if (uContact < -1.5 && !fol && !cab) { /* a mirror has no reflection pass of its own: paint and glass take the light from where they would reflect it */ vec3 r = reflect(-V, N); float f = pow(1.0 - nv, 5.0); vec3 f0 = id == 3 ? vec3(0.05) + A.rgb * M.g * 0.6 : mix(vec3(0.03), A.rgb, M.g); col += giIrr(P, r, V) * (f0 + (id == 3 || id == 4 ? 0.7 : 0.15) * f) * mao * (id == 3 || id == 4 ? 1.0 : sq(1.0 - M.r)); }
  o = vec4(fin(col), min(ao, A.a));
}
#endif
