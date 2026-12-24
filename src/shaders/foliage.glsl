#include "common"
#include "gbuf"
#include "windfn"
#ifdef PIECE
#include "piecefn"
#endif
// Leaf cards, fronds and bark. aCol: rgb tint, a = canopy occlusion. aExt: wind weights height, branch, flutter, phase
uniform mat4 uSVP; uniform sampler2DArray tA, tB; uniform float uBias; 
#define SHARP 1.6 // leaves are sampled finer than one texel per pixel; the temporal filter averages them
uniform vec4 uLeafP[24]; // normal strength, roughness, translucency, spare
#ifdef VERT
layout(location = 0) in vec3 aPos; layout(location = 1) in vec2 aNrm; layout(location = 2) in vec2 aUv; layout(location = 3) in uvec4 aMat; layout(location = 4) in vec4 aCol; layout(location = 5) in vec4 aExt;
layout(location = 6) in vec4 iR0; layout(location = 7) in vec4 iR1; layout(location = 8) in vec4 iR2; layout(location = 9) in vec4 iCol; layout(location = 10) in vec4 iPar;
out vec3 vP; out vec3 vN; out vec2 vUv; out vec4 vCol; out vec4 vC; out vec4 vQ; flat out uvec4 vMat; flat out vec2 vF; out vec4 vRs; flat out vec4 vDm; // vRs: place in the undamaged plant, phase; vDm: char, glow, leaves lost, seed
#ifdef PIECE
layout(location = 11) in uint aPid; uniform sampler2D tPB, tPT; uniform vec3 uO; out vec3 vRn;
#endif
#ifdef GRASS
uniform sampler2D tYard; uniform vec4 uYardS;
#endif
#ifdef PIECE
void main() { // broken plants: every vertex rides on the body its branch belongs to
  vUv = aUv; vMat = aMat; vF = vec2(1.0, iPar.w); vec4 t = texelFetch(tPT, ivec2(int(aPid & 511u), int(aPid >> 9u)), 0); vDm = vec4(t.yz, t.w - floor(t.w * 0.5 + 1e-4) * 2.0, iPar.w); if (t.x < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 p = vec4(aPos, 1.0); vec3 l = vec3(dot(iR0, p), dot(iR1, p), dot(iR2, p)), n = octDec(aNrm); n = normalize(vec3(dot(iR0.xyz, n), dot(iR1.xyz, n), dot(iR2.xyz, n))); float sc = length(vec3(iR0.x, iR1.x, iR2.x)); vRs = vec4(l, aExt.w); vRn = n;
  int s = int(t.x) * 8; ivec2 b = ivec2(s & 511, s >> 9); vec4 r0 = texelFetch(tPB, b, 0), r1 = texelFetch(tPB, b + ivec2(1, 0), 0), r2 = texelFetch(tPB, b + ivec2(2, 0), 0), h = vec4(l, 1.0); vec3 w = vec3(dot(r0, h), dot(r1, h), dot(r2, h)), T = vec3(r0.w, r1.w, r2.w); float up = distance(T, uO) < 0.002 && r1.y > 0.99999 ? 1.0 : 0.0;
  vec4 ww = vec4(aExt.x * aExt.x * iPar.y * up, aExt.y * 0.32 * sc * mix(0.3, 1.0, up), aExt.z * 0.035 * sc, aExt.w);
#ifdef SHADOW
  gl_Position = uSVP * vec4(w + windOffset(w, uO, ww, uCam.w), 1.0);
#else
  vec4 a0 = texelFetch(tPB, b + ivec2(3, 0), 0), a1 = texelFetch(tPB, b + ivec2(4, 0), 0), a2 = texelFetch(tPB, b + ivec2(5, 0), 0); vec3 q = vec3(dot(a0, h), dot(a1, h), dot(a2, h)), lag = clamp((q - w) * 2.2, -0.35, 0.35) * aExt.y * aExt.y * 2.0; /* boughs trail behind while they fall */
  vec3 c = w + lag + windOffset(w, uO, ww, uCam.w); q += lag + windOffset(w, uO, ww, uPrevCam.w); vP = c; vN = normalize(vec3(dot(r0.xyz, n), dot(r1.xyz, n), dot(r2.xyz, n))); vCol = vec4(aCol.rgb * aCol.rgb * iCol.rgb * iCol.rgb * 4.0, aCol.a); gl_Position = uVP * vec4(c, 1.0); vC = uVPnj * vec4(c, 1.0); vQ = uPrevVP * vec4(q, 1.0);
#endif
}
#else
void main() {
  vec4 p = vec4(aPos, 1.0); vec3 w = vec3(dot(iR0, p), dot(iR1, p), dot(iR2, p)), root = vec3(iR0.w, iR1.w, iR2.w), n = octDec(aNrm); float sc = length(vec3(iR0.x, iR1.x, iR2.x));
  vec4 ww = vec4(aExt.x * aExt.x * iPar.y, aExt.y * 0.32 * sc, aExt.z * 0.035 * sc, aExt.w); vec3 c = w + windOffset(w, root, ww, uCam.w);
vec3 mv = vec3(0);
#ifdef GRASS
  if (iPar.y > 0.5) { // cells on the edge of a lawn: blades rooted just outside gather on the edge and spill over the concrete, all others outside fold away
    vec4 r = vec4(aUv.x, 0.0, aUv.y, 1.0); vec2 g = vec2(dot(iR0, r), dot(iR2, r)), q = (g - uYardS.xy) * uYardS.zw, e = uYardS.zw * 0.07; float k = textureLod(tYard, q, 0.0).a, rn = fract(sin(dot(aUv, vec2(127.1, 311.7))) * 43758.5);
    vec2 d = vec2(textureLod(tYard, q + vec2(e.x, 0.0), 0.0).a - textureLod(tYard, q - vec2(e.x, 0.0), 0.0).a, textureLod(tYard, q + vec2(0.0, e.y), 0.0).a - textureLod(tYard, q - vec2(0.0, e.y), 0.0).a);
    float s = (k - 0.5) * 0.25; // the mask ramps over a quarter metre, so this is metres inside the edge
    if (k < mix(0.06, 0.46, smoothstep(0.35, 0.7, vn(g * 3.1)))) c = vec3(g.x, dot(iR1, r) - 0.2, g.y);
    else if (s < 0.05) { vec2 o = d / max(length(d), 1e-4); float t = s < 0.0 ? 0.024 * rn - 0.004 : s, f = 1.0 - max(t, 0.0) / 0.05, v = aPos.y * 22.0, b = sat(t / 0.046); mv.xz = o * (t - s) - o * v * v * f * (0.006 + 0.026 * rn * rn); mv.y = -v * v * f * 0.006 - max(iPar.y - 2.0, 0.0) * (1.0 - sqrt(b * (2.0 - b))); c += mv; }
  }
#endif
  vUv = aUv; vMat = aMat; vF = vec2(iPar.x, iPar.w); vRs = vec4(aPos, aExt.w); vDm = vec4(floor(iPar.z) / 63.0, 0.0, fract(iPar.z), iPar.w); /* damage done to a plant that still stands */
#ifdef SHADOW
  gl_Position = uSVP * vec4(c, 1.0);
#else
  vec3 q = w + windOffset(w, root, ww, uPrevCam.w) + mv; vP = c; vN = normalize(vec3(dot(iR0.xyz, n), dot(iR1.xyz, n), dot(iR2.xyz, n))); vCol = vec4(aCol.rgb * aCol.rgb * iCol.rgb * iCol.rgb * 4.0, aCol.a);
  gl_Position = uVP * vec4(c, 1.0); vC = uVPnj * vec4(c, 1.0); vQ = uPrevVP * vec4(q, 1.0);
#endif
}
#endif
#else
in vec2 vUv; flat in uvec4 vMat; flat in vec2 vF; in vec4 vRs; flat in vec4 vDm;
#ifdef PIECE
in vec3 vRn;
#endif
// leaves go one by one, whole sprays before others: > 0 where this one is gone
float lost() { float k = max(vDm.z, smoothstep(0.10, 0.62, vDm.x)); if (k < 0.004) return -1.0; float n = vn(vUv * 6.0 + vec2(vRs.w * 57.0, vRs.w * 31.0 + vDm.w * 9.0)) * 0.55 + vn(vRs.xz * 2.3 + vec2(vRs.y * 1.9, vRs.y * -2.7) + vDm.w * 17.0) * 0.45; return k * 0.92 - smoothstep(0.12, 0.88, n); }
#ifdef SHADOW
void main() { if (vMat.y == 1u) { vec2 du = dFdx(vUv), dv = dFdy(vUv); float l = 0.5 * log2(max(dot(du, du), dot(dv, dv)) * 262144.0 + 1e-6), a = texture(tA, vec3(vUv, float(vMat.x))).a; if (a < mix(0.40, 0.06 + 0.88 * ign(gl_FragCoord.xy), smoothstep(0.8, 3.2, l))) discard; if (lost() > 0.0) discard; } }
#else
in vec3 vP; in vec3 vN; in vec4 vCol; in vec4 vC; in vec4 vQ;
void main() {
  { float fn = ignT(gl_FragCoord.xy); if (vF.x >= 0.0 ? fn >= vF.x : fn < -vF.x) discard; }
  vec3 uvl = vec3(vUv, float(vMat.x)); float lb = uBias - (vMat.y == 1u ? SHARP : 0.0); vec4 a = texture(tA, uvl, lb);
#ifdef GRASS
  const bool leaf = true, grass = true;
#else
  const bool grass = false; bool leaf = vMat.y >= 1u;
#endif
 
  vec3 R0 = vP - uCam.xyz, fc = cross(dFdx(R0), dFdy(R0)); float ed = abs(dot(fc, R0)) / max(length(fc) * length(R0), 1e-12);
  float lod = 0.0; if (leaf && !grass) { // sharp cut-outs up close, stochastic coverage once leaves shrink below a pixel (resolved by the temporal filter)
    vec2 du = dFdx(vUv), dv = dFdy(vUv); lod = max(0.0, 0.5 * log2(max(dot(du, du), dot(dv, dv)) * 262144.0 + 1e-6) + lb); float ns = ignT(gl_FragCoord.xy + 17.0), w = max(fwidth(a.a), 0.03), c = (a.a - 0.42) / w + 0.5, k = smoothstep(0.8, 3.0, lod);
    if (mix(c - 0.15 - 0.7 * ns, a.a * 1.06 - 0.03 - 0.94 * ns, k) < 0.0) discard;
    bool crown = vMat.x < 9u || vMat.x == 10u || vMat.x == 12u || vMat.x == 13u || vMat.x > 19u; if (vMat.x >= 6u && vMat.x != 19u && ed < 0.46 && sat((vn(vUv * 13.0) - 0.5) * 1.5 + 0.5) + 0.12 * ignT(gl_FragCoord.yx + 9.0) - 0.06 > (crown ? smoothstep(0.12, 0.46, ed) : smoothstep(0.05, 0.28, ed))) discard; } // clusters seen edge-on would smear into streaks
  vec3 em = vec3(0.0); float gone = -1.0; if (leaf && !grass) { gone = lost(); if (gone > 0.0) discard; }
  vec4 b = texture(tB, uvl, lb), P = uLeafP[int(vMat.x)]; vec3 N = normalize(vN), R = vP - uCam.xyz; vec2 vel = velocity(vC, vQ);
  if (grass) { // blade: colour follows the lawn beneath it, darker towards the root
    float hue = fbm2(vP.xz * 0.35 + 60.0); vec3 g = mix(vec3(0.056, 0.092, 0.021), vec3(0.108, 0.130, 0.037), hue) * vCol.rgb * 1.22; vec3 fN = normalize(cross(dFdx(R), dFdy(R))); fN *= sign(dot(fN, -R)); vec3 n = normalize(mix(fN, N, 0.8)); writeG(g, vCol.a, n, vel, 0.5, 0.0, 0.5, 5, vec3(0));
  } else if (leaf) {
    vec3 fN = normalize(cross(dFdx(R), dFdy(R))); fN *= sign(dot(fN, -R)); // face normal toward viewer
    vec3 n = normalize(mix(fN, N * (dot(N, -R) < 0.0 && dot(N, fN) < -0.35 ? -1.0 : 1.0), 0.62)); n = normalize(n + (bump(fN, R, vUv, unpackN(b, P.x)) - fN) * 1.15);
    float h = h13(floor(vP * 1.7)) - 0.5; vec3 alb = a.rgb * (0.55 + 1.12 * dot(a.rgb, vec3(0.36, 0.5, 0.14))) * vCol.rgb; alb *= 1.0 + h * 0.22; alb = mix(alb, alb * vec3(1.18, 1.04, 0.62), sat(h * 1.4) * 0.6);
    if (vDm.x > 0.01) { float k = vDm.x + 0.25 * (vn(vRs.xz * 3.1 + vRs.y * 2.0) - 0.5), y = dot(alb, vec3(0.4, 0.5, 0.1)); alb = mix(alb, vec3(1.25, 0.80, 0.38) * y, smoothstep(0.02, 0.22, k)); alb = mix(alb, vec3(0.012, 0.010, 0.009), smoothstep(0.18, 0.55, k)); em = vec3(1.0, 0.26, 0.03) * 9.0 * vDm.y * smoothstep(-0.05, 0.0, gone) * smoothstep(0.45, 0.85, vn(vRs.xz * 1.7 + vRs.y + uCam.w * 0.35)); }
    writeG(alb, mix(0.22, 1.0, vCol.a), n, vel, min(0.85, P.y + 0.05 * lod), 0.0, P.z * (1.0 - sat(vDm.x * 2.0)), 2, em);
  } else if (vMat.x >= 6u) { // heart of a shrub: the leaves one layer further in, seen through the gaps
    vec3 n = bump(N, R, vUv, unpackN(b, 1.6 * P.x)); vec3 alb = a.rgb * vCol.rgb * mix(0.30, 1.05, smoothstep(0.15, 0.6, a.a)) * (0.75 + 0.5 * vn(vP.xz * 9.0 + vP.y * 7.0)); float hk = max(vDm.z, vDm.x); if (hk > 0.02) { /* stripped: bare twigs with daylight between them */ vec2 g = vec2(vUv.x * 9.0 + 1.6 * vn(vUv * 5.0), vUv.y * 9.0 + 1.6 * vn(vUv * 5.0 + 7.0)); float tw = min(abs(fract(g.x + g.y * 0.35) - 0.5), abs(fract(g.x * 0.6 - g.y * 0.8) - 0.5)); if (hk * 1.25 - 0.25 > vn(vUv * 3.0 + vDm.w * 40.0) * 0.7 + 0.3 * step(tw, 0.13)) discard; alb = mix(alb, vec3(0.105, 0.075, 0.050) * (0.5 + 0.9 * vn(vUv * vec2(40.0, 11.0))) * (tw < 0.13 ? 1.0 : 0.35), smoothstep(0.1, 0.55, hk)); } alb = mix(alb, vec3(0.013, 0.011, 0.010), smoothstep(0.08, 0.5, vDm.x)); writeG(alb, vCol.a * mix(0.55, 1.0, smoothstep(0.15, 0.6, a.a)), n, vel, 0.85, 0.0, P.z * 0.5, 2, vec3(0));
  } else { vec3 n = bump(N, R, vUv, unpackN(b, P.x)); vec3 alb = a.rgb * vCol.rgb * (0.85 + 0.3 * vn(vP.xz * 3.0 + vP.y)); float rg = mix(1.0, max(0.5, b.b), sat(vCol.a * 1.6 - 0.45)), ao = vCol.a, mt = 0.0;
#ifdef PIECE
    if (vDm.x > 0.004) em = wear(alb, n, rg, ao, mt, vec3(vDm.xy, 0.0), vRs.xyz, vRn, R, 1.0, vUv, vDm.w);
#endif
    writeG(alb, ao, n, vel, rg, 0.0, 0.0, 1, em); }
}
#endif
#endif
