#include "common"
#include "gbuf"
// Street and yard surfaces. aMat: x = texture layer, y = surface (0 asphalt, 1 concrete, 2 yard, 3 paver), z = joint style, w = kerb paint
// aUv = street coordinates in metres (along, across). aExt: x = map row, y = edge grime, z = age, w = random
uniform mat4 uSVP;
#include "street"
#ifdef VERT
layout(location = 0) in vec3 aPos; layout(location = 1) in vec2 aNrm; layout(location = 2) in vec2 aUv; layout(location = 3) in uvec4 aMat; layout(location = 4) in vec4 aCol; layout(location = 5) in vec4 aExt;
out vec3 vP; out vec3 vN; out vec2 vUv; out vec4 vCol; out vec4 vExt; out vec4 vC; out vec4 vQ; flat out uvec4 vMat;
#ifndef SHADOW
#if SURF == 2
uniform sampler2D tYard; uniform vec4 uYardS;
#endif
#endif
void main() { vP = aPos; vN = octDec(aNrm); vUv = aUv; vCol = aCol; vExt = aExt; vMat = aMat;
#ifndef SHADOW
#if SURF == 2
  { vec4 y = textureLod(tYard, (aPos.xz - uYardS.xy) * uYardS.zw, 0.0); vP.y -= 0.03 * (1.0 - smoothstep(0.0, 0.3, max(y.a, y.r))); } // paving lies on top
#endif
#endif
#ifdef SHADOW
  gl_Position = uSVP * vec4(aPos, 1.0);
#else
  gl_Position = uVP * vec4(vP, 1.0); vC = uVPnj * vec4(vP, 1.0); vQ = uPrevVP * vec4(vP, 1.0);
#endif
}
#else
#ifdef SHADOW
void main() {}
#else
uniform sampler2DArray tA, tB, tBA, tBB; uniform sampler2D tMapA, tMapB, tYard, tScar; uniform vec4 uMapS, uYardS; uniform vec4 uMatP[48], uMatI[48], uBigI[4]; uniform float uBias;
in vec3 vP; in vec3 vN; in vec2 vUv; in vec4 vCol; in vec4 vExt; in vec4 vC; in vec4 vQ; flat in uvec4 vMat;
const mat2 R1 = mat2(0.8, 0.6, -0.6, 0.8);
struct Sf { vec3 a; vec3 n; float r; };
// two rotated copies of a texture blended by a wandering mask: hides the repeat
Sf tri2(sampler2DArray A, sampler2DArray B, vec2 uv, float l, float sc, float k) {
  vec2 u1 = uv * sc, u2 = R1 * uv * sc * 0.83 + 0.37; float m = smoothstep(0.38, 0.62, vn(uv * k) * 0.7 + vn(uv * k * 3.7) * 0.3); vec4 a = texture(A, vec3(u1, l), uBias), b = texture(A, vec3(u2, l), uBias), c = texture(B, vec3(u1, l), uBias), d = texture(B, vec3(u2, l), uBias);
  vec2 n2 = (d.xy * 2.0 - 1.0) * R1; vec2 n = mix(c.xy * 2.0 - 1.0, n2, m); Sf s; s.a = mix(a.rgb, b.rgb, m); s.n = vec3(n, sqrt(max(0.05, 1.0 - dot(n, n)))); s.r = mix(c.b, d.b, m); return s;
}
#if defined(HOLE) || SURF == 4
// craters: xy centre, z radius, w seed; second table x depth, y thickness of what lay on top. Kept in step with scars.js
uniform vec4 uCr[12], uCd[12]; uniform int uCn;
float tw(float x) { return abs(fract(x) - 0.5) * 4.0 - 1.0; }
float rim(float a, float s) { float q = a * 0.15915494; return 1.0 + 0.11 * tw(q * 2.0 + s * 7.31) + 0.08 * tw(q * 3.0 + s * 3.77) + 0.07 * tw(q * 5.0 + s * 5.13) + 0.05 * tw(q * 9.0 + s * 9.71) + 0.03 * tw(q * 17.0 + s * 2.39); }
float dig(int i, vec2 p) { vec2 d = p - uCr[i].xy; float l = length(d); if (l > uCr[i].z * 1.36) return 0.0; float r = l / (uCr[i].z * rim(atan(d.y, d.x), uCr[i].w)); if (r >= 1.0) return 0.0; float b = sat(1.0 - r * r / 0.7744); return uCd[i].y + uCd[i].x * b * (0.45 + 0.55 * b); }
#endif
// loose earth: rounded crumbs of very different size. xy slope, z height, w shade
vec4 clods(vec2 p) { vec4 r = vec4(0); float k = 5.0, a = 1.0, w = 0.0; for (int i = 0; i < 4; i++) { vec2 q = p * k + float(i) * 7.3, c = floor(q), f = q - c; float best = 0.0; vec2 sl = vec2(0); float sh = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = c + vec2(x, y), o = h22(g); float h = h12(g + 3.7); if (h < 0.45) continue; vec2 d = f - vec2(x, y) - 0.15 - o * 0.7; float R = 0.18 + 0.42 * (h - 0.45) / 0.55, e = 1.0 - dot(d, d) / (R * R); if (e > 0.0) { float H = sqrt(e) * R; if (H > best) { best = H; sl = d / max(0.25 * R, H); sh = o.x; } } } r.xy += sl * step(0.001, best) * (0.75 - 0.1 * float(i)) * step(r.z, best / k * 4.0); r.z = max(r.z, best / k * 4.0); r.w += sh * a; w += a; k *= 2.3; a *= 0.7; } r.w /= w; r.xy *= inversesqrt(1.0 + dot(r.xy, r.xy)); return r; }
float HWd(float t) { return abs(abs(t) - 5.5); }
float aline(float x, float w, float aa) { return 1.0 - smoothstep(w - aa * 0.5, w + aa * 0.5 + 1e-4, abs(x)); }
void main() {
#ifdef HOLE
  for (int i = 0; i < uCn; i++) if (dig(i, vP.xz) > 0.0) discard;
#endif
#if SURF == 4
  { float me = dig(0, vP.xz); for (int i = 1; i < uCn; i++) if (dig(i, vP.xz) > me) discard; }
#endif
  int st = int(vMat.z); vec3 N = normalize(vN), R = vP - uCam.xyz; vec2 uv = vUv, vel = velocity(vC, vQ); float dist = length(R), aa = max(length(dFdx(uv)), length(dFdy(uv)));
  vec2 mu = vec2((uv.x - uMapS.x) * uMapS.y, ((uv.y + 11.0) / 22.0 + vExt.x * 255.0) * 0.5); bool inMap = abs(uv.y) < 10.9 && vExt.x < 0.01; vec4 A = inMap ? texture(tMapA, mu) : vec4(1, 1, 0.5, 0), B = inMap ? texture(tMapB, mu) : vec4(0);
  vec4 Y = texture(tYard, (vP.xz - uYardS.xy) * uYardS.zw); vec3 alb; vec3 n = vec3(0, 0, 1), wat = vec3(0.0, 0.5, 1.0); float rough, ao = vCol.a; vec3 tint = vCol.rgb * vCol.rgb * 2.0;
  float nz = vn(uv * 38.0) * 0.6 + vn(uv * 97.0) * 0.4, big = fbm2(uv * 0.13 + 3.0), mid = fbm2(uv * vec2(0.9, 1.1)); float fine = sat(1.0 - aa * 26.0);
  float cd = A.r * 0.25 + (nz - 0.5) * 0.010 * fine; // distance to the nearest open crack
#if SURF == 0 // ---- asphalt
  {
    Sf s = tri2(tBA, tBB, uv, 0.0, 1.0 / 1.9, 0.31), o = tri2(tBA, tBB, uv.yx + 4.0, 1.0, 1.0 / 2.6, 0.23); float rav = smoothstep(0.42, 0.72, fbm2(uv * vec2(0.22, 0.6) + 40.0)) * 0.75; s.a = mix(s.a * uBigI[0].rgb, o.a * uBigI[1].rgb, rav); s.n = normalize(mix(s.n, o.n, rav)); s.r = mix(s.r, o.r, rav);
    float lu = luma(s.a); lu *= mix(1.0, pow(max(lu, 0.08), 0.75), 0.9); alb = mix(vec3(lu), s.a * lu / max(luma(s.a), 0.05), 0.5); alb *= vec3(0.146, 0.145, 0.142) * tint; float band = vn(vec2(uv.x * 0.045, uv.y * 1.7 + 9.0)) * 0.6 + vn(vec2(uv.x * 0.21, uv.y * 4.3)) * 0.4; alb *= 0.74 + 0.52 * band; alb *= 0.80 + 0.40 * big;
    float tone = (A.b - 0.5020) * 2.0; alb *= tone < 0.0 ? 1.0 + tone * 0.85 : 1.0 + tone * 0.45; s.n.xy *= 1.0 - 0.4 * sat(-tone);
    alb *= 1.0 - 0.46 * B.b * (0.65 + 0.7 * vn(vec2(uv.x * 0.9, uv.y * 8.0))); rough = s.r - 0.10 * B.b;
    vec3 dust = vec3(0.36, 0.315, 0.245); float di = sat(B.r * (0.55 + 0.9 * mid)); alb = mix(alb, dust * (0.75 + 0.5 * nz), di * 0.75); s.n.xy *= 1.0 - di * 0.5;
    float ab = min(aa, 0.18), inR = smoothstep(1.0, 0.86, A.r), inG = smoothstep(1.0, 0.86, A.g); float cw = 0.0032 + 0.004 * vn(uv * 2.7), cr = inR * (1.0 - smoothstep(cw, cw + max(0.004, ab * 1.1), cd)) * sat(0.010 / max(aa, 0.004)); float sp = (1.0 - smoothstep(0.0, 0.055, cd)); alb = mix(alb, alb * 1.16 + 0.012, sp * 0.45 * fine); alb = mix(alb, vec3(0.022, 0.020, 0.018) + di * dust * 0.25, cr * 0.92);
    vec2 g = vec2(dFdx(cd), dFdy(cd)); s.n = normalize(s.n + vec3(0.0, 0.0, 0.0)); float sd = A.g * 0.25 + (vn(uv * 9.0) - 0.5) * 0.030 + (nz - 0.5) * 0.008; float sl = inG * (1.0 - smoothstep(0.030, 0.034 + ab, sd)) * sat(0.075 / max(aa, 0.075)); float wear = smoothstep(0.35, 0.75, vn(uv * 5.0) * 0.6 + nz * 0.4); alb = mix(alb, mix(vec3(0.020, 0.020, 0.021), alb * 0.55, wear * 0.55), sl * 0.94); rough = mix(rough, 0.50 + 0.25 * wear, sl); s.n.xy *= 1.0 - sl * 0.72;
    float oil = sat(A.a * 1.25 * (0.55 + 0.75 * vn(uv * 6.0))); alb *= mix(vec3(1), vec3(0.30, 0.285, 0.27), oil); rough = mix(rough, 0.42, oil * 0.6); n = s.n; ao *= 1.0 - cr * 0.5; rough = clamp(rough, 0.55 - oil * 0.2, 0.98);
    float wet = smoothstep(0.25, 0.6, B.a + (mid - 0.5) * 0.35); alb *= mix(1.0, 0.42, wet); rough = mix(rough, 0.13 + 0.25 * nz, wet * smoothstep(0.55, 0.95, B.a)); n.xy *= 1.0 - wet * 0.55;
    // where water stands: shallow bowls worn into the asphalt, wheel paths, sunken patches, the low side next to the gutter
    { float at = abs(uv.y), low = fbm2(uv * vec2(0.13, 0.40) + 70.0) * 0.72 + vn(uv * vec2(0.55, 1.15) + 9.0) * 0.28; wat.x = 0.10 + 0.70 * smoothstep(0.40, 0.72, low) + 0.17 * smoothstep(3.3, 4.85, at) - 0.14 * (1.0 - smoothstep(0.2, 1.5, at)) + 0.10 * exp(-sq((at - 1.9) / 0.45)) + 0.16 * sat(-tone * 1.6) + (vn(uv * 2.6 + 3.0) - 0.5) * 0.13 + (vn(uv * 9.0) - 0.5) * 0.05 + cr * 0.16 - sl * 0.10; wat.y = sat(0.5 + (luma(s.a) - 0.75) * 0.6 + (nz - 0.5) * 0.9 * fine); }
  }
#elif SURF == 1 // ---- concrete
  {
    vec2 q = uv; if (st == 4) q.y += vP.y * 1.3; bool brm = vMat.x > 2u; Sf s = tri2(tBA, tBB, q + vExt.w * 17.0, 2.0, brm ? 1.0 / 2.3 : 1.0 / 1.7, 0.4); vec2 cell = vec2(0), f = vec2(9.0); float jw = 0.005, jd = 9.0;
    if (st == 1 || st == 4) { float k = 3.05; cell.x = floor(uv.x / k); f.x = (fract(uv.x / k) - 0.5) * k; jd = k * 0.5 - abs(f.x); } else if (st == 2) { float k = 1.52; cell = vec2(floor(uv.x / k), 0); f.x = (fract(uv.x / k) - 0.5) * k; jd = k * 0.5 - abs(f.x); } else if (st == 3) { float k = 3.0; cell = floor(uv / k); vec2 e = (0.5 - abs(fract(uv / k) - 0.5)) * k; jd = min(e.x, e.y); jw = 0.006; }
    float h = h12(cell + floor(vExt.w * 255.0) * 3.7 + vExt.x * 900.0), h2 = h12(cell * 1.7 + 9.1); alb = s.a * uBigI[2].rgb; float ck = 0.0;
    if (brm) { // drives: broomed across the way you drive, pass by pass, with a hairline crack here and there
      alb = mix(vec3(0.98), alb, 0.72); vec2 bq = st == 3 ? uv.yx : uv; float ps = floor(bq.x / 0.66 + 0.12 * sin(bq.y * 0.9)), pr = h12(vec2(ps, 3.0 + vExt.w * 90.0)); bq.y += pr * 3.0 + 0.006 * sin(bq.x * 2.3 + pr * 40.0) + bq.x * (pr - 0.5) * 0.05;
      vec2 f1 = vec2(bq.x * 3.0, bq.y * 210.0), f2 = vec2(bq.x * 1.7 + 7.0, bq.y * 74.0); float a1 = vn(f1), b1 = vn(f1 + vec2(0, 0.6)), a2 = vn(f2), b2 = vn(f2 + vec2(0, 0.6)), k1 = sat(1.5 - aa * 210.0), k2 = sat(1.6 - aa * 74.0), k3 = sat(1.6 - aa * 24.0);
      alb *= 1.0 + 0.20 * (a1 + b1 - 1.0) * k1 + 0.15 * (a2 + b2 - 1.0) * k2 + 0.13 * (vn(vec2(bq.x * 0.9, bq.y * 24.0)) - 0.5) * k3 + 0.07 * (pr - 0.5); float bn = (b1 - a1) * 0.42 * k1 + (b2 - a2) * 0.26 * k2; s.n = normalize(vec3(s.n.xy * 0.7 + (st == 3 ? vec2(bn, 0) : vec2(0, bn)), s.n.z));
      if (st == 3) { vec2 cl = floor(uv / 3.0), lu = uv - cl * 3.0; float r1 = h12(cl + floor(vExt.w * 255.0) * 5.3); if (r1 > 0.64) { vec2 w = h12(cl + 3.3) > 0.5 ? lu.yx : lu; float dd = abs(w.y - (0.7 + 1.6 * h12(cl + 7.7) + (h12(cl + 1.9) - 0.5) * 0.5 * (w.x - 1.5) + (vn(vec2(w.x * 1.7, r1 * 90.0)) - 0.5) * 0.6 + (vn(vec2(w.x * 9.0, r1 * 50.0)) - 0.5) * 0.10 + (vn(vec2(w.x * 43.0, r1 * 70.0)) - 0.5) * 0.024)), wd = 0.0010 + 0.0024 * vn(vec2(w.x * 3.0, r1 * 20.0)); ck = (1.0 - smoothstep(wd, wd + max(0.003, aa * 1.1), dd)) * sat(0.007 / max(aa, 0.003)); alb *= 1.0 - 0.16 * (1.0 - smoothstep(0.0, 0.045, dd)) * k3; } }
    } alb *= tint * 0.94; float lm = luma(alb); alb = mix(vec3(lm), alb, 0.8) * (0.86 + 0.24 * h) * mix(vec3(1), h2 > 0.5 ? vec3(1.03, 1.0, 0.95) : vec3(0.98, 1.0, 1.02), 0.7); n = s.n; rough = s.r;
    float blot = smoothstep(0.52, 0.85, fbm2(uv * 1.7 + 11.0)), age = vExt.z; alb *= 1.0 - 0.24 * blot * age; alb *= 0.90 + 0.20 * big; float jn = jd + (nz - 0.5) * 0.004, jm = (1.0 - smoothstep(jw, jw + max(0.004, aa), jn)) * sat(0.014 / max(aa, 0.004)); float je = 1.0 - smoothstep(0.0, 0.05, jd); alb *= 1.0 - je * 0.22 * age; alb = mix(alb, vec3(0.045, 0.038, 0.030), jm * 0.86); ao *= 1.0 - jm * 0.5; if (jd < 0.030 && fine > 0.0) { vec2 gd = st == 3 ? (0.5 - abs(fract(uv / 3.0) - 0.5)).x < (0.5 - abs(fract(uv / 3.0) - 0.5)).y ? vec2(sign(fract(uv.x / 3.0) - 0.5), 0) : vec2(0, sign(fract(uv.y / 3.0) - 0.5)) : vec2(sign(f.x), 0); n.xy += gd * (1.0 - jd / 0.030) * 0.55 * fine * vec2(1, -1); n = normalize(n); }
    float ab = min(aa, 0.18), inR = smoothstep(1.0, 0.86, A.r), cw = 0.0022 + 0.002 * vn(uv * 2.0), cr = inR * (1.0 - smoothstep(cw, cw + max(0.003, ab * 1.1), cd)) * sat(0.008 / max(aa, 0.003)); cr = max(cr, ck); alb = mix(alb, vec3(0.05, 0.043, 0.036), cr * 0.85); 
    float gum = 0.0; { vec2 gq = uv * 1.6, gi = floor(gq), gf = fract(gq) - 0.5; float gh = h12(gi + 71.0); if (gh > 0.80 && st == 2) { vec2 o = (h22(gi) - 0.5) * 0.7; gum = 1.0 - smoothstep(0.018, 0.030, length((gf - o) / 1.6) + (nz - 0.5) * 0.008); } } alb = mix(alb, vec3(0.085, 0.08, 0.078), gum * 0.75);
    float eg = vExt.y; if (st == 1 || st == 4) { float fl = 1.0 - smoothstep(0.0, 0.30, HWd(uv.y)); float gr = fl * (0.5 + 0.8 * mid) * (st == 4 ? 0.7 : 1.0); alb = mix(alb, alb * vec3(0.40, 0.355, 0.30), sat(gr) * 0.85); float bnd = smoothstep(0.35, 0.8, vn(vec2(uv.x * 0.7, uv.y * 14.0))); alb *= 1.0 - 0.18 * bnd; if (st == 4) { float sc = smoothstep(0.66, 0.86, vn(vec2(uv.x * 1.3, vP.y * 9.0)) * 0.65 + vn(vec2(uv.x * 9.0, vP.y * 40.0)) * 0.35) * (1.0 - sat(N.y)); alb = mix(alb, vec3(0.05), sc * 0.55); alb *= 0.92 + 0.16 * vn(uv * vec2(1.7, 1.0)); } }
    vec3 dust = vec3(0.34, 0.29, 0.22); float di = sat(B.r * (0.5 + 1.0 * mid)); alb = mix(alb, dust * (0.7 + 0.6 * nz), di * 0.72);
    if (vMat.w > 0u) { float wr = 0.30 + 0.34 * vn(vec2(uv.x * 0.11, 3.0)) + 0.16 * sat(N.y); float ch = smoothstep(wr - 0.05, wr + 0.13, vn(uv * vec2(3.1, 7.0)) * 0.42 + nz * 0.30 + vn(vec2(uv.x * 11.0, uv.y * 23.0 + vP.y * 31.0)) * 0.28 + 0.12); vec3 pc = vMat.w == 1u ? mix(vec3(0.33, 0.052, 0.040), vec3(0.42, 0.115, 0.085), mid) : vec3(0.72, 0.70, 0.64); alb = mix(alb, pc * (0.62 + 0.55 * nz) * (0.75 + 0.4 * big), ch * 0.88); rough = mix(rough, 0.66, ch); n.xy *= 1.0 - ch * 0.3; }
    float dk = sat(A.a * (0.6 + 0.8 * vn(uv * 5.0)) + Y.b * (inMap ? 0.0 : 1.0) * (0.5 + 0.8 * mid)); alb *= mix(vec3(1), vec3(0.36, 0.33, 0.29), dk * 0.85); rough = mix(rough, 0.5, dk * 0.4); alb *= 1.0 - 0.45 * B.b; alb *= mix(vec3(1), vec3(0.62, 0.56, 0.47), eg * (0.35 + 0.65 * mid));
    float wet = smoothstep(0.25, 0.6, B.a + (mid - 0.5) * 0.35); alb *= mix(1.0, 0.48, wet); rough = mix(clamp(rough, 0.5, 0.97), 0.10 + 0.22 * nz, wet * smoothstep(0.5, 0.95, B.a)); n.xy *= 1.0 - wet * 0.6;
    if (N.y > 0.9) { // sidewalk slabs settle and tilt; the gutter pan runs along the kerb
      vec2 tl = (vec2(h, h2) - 0.5) * vec2(f.x > 8.0 ? 0.0 : f.x, uv.y - floor(uv.y)) * 0.30; wat.x = 0.06 + 0.66 * smoothstep(0.42, 0.76, fbm2(uv * vec2(0.55, 0.8) + 31.0) * 0.65 + vn(uv * 1.7 + 4.0) * 0.35) + tl.x + tl.y + jm * 0.45 + cr * 0.2 + (vn(uv * 8.0) - 0.5) * 0.06; wat.y = nz;
      if (st == 1 && HWd(uv.y) < 0.7 && abs(uv.y) < 5.5) { float k = HWd(uv.y); wat.x = max(wat.x, 1.02 - k * 1.12 + (vn(uv * vec2(0.8, 3.0)) - 0.5) * 0.16); vec2 T = streetT(vP.xz); float gd = -dot(N.xz, T); wat.z = 1.0 - (inMap ? sign(gd) * sat(abs(gd) * 90.0) : 0.0) * sat(1.35 - k * 2.2); }
    }
  }
#elif SURF == 2 // ---- lawn, dry patches, planting beds
  {
    vec2 p = vP.xz; float nb = fbm2(p * 2.6) - 0.5, bed = smoothstep(0.42, 0.58, Y.r + nb * 0.32 + (nz - 0.5) * 0.18), dry = sat(smoothstep(0.35, 0.72, Y.g + nb * 0.5)); Sf g = tri2(tA, tB, p, 17.0, uMatP[17].x, 0.27), so = tri2(tA, tB, p + 7.0, 19.0, uMatP[19].x, 0.33); vec4 dr = texture(tA, vec3(p * uMatP[18].x, 18.0), uBias);
    float hue = fbm2(p * 0.35 + 60.0); vec3 ga = g.a * uMatI[17].rgb * mix(vec3(0.050, 0.080, 0.020), vec3(0.095, 0.112, 0.034), hue); dr.rgb *= uMatI[18].rgb * vec3(0.27, 0.21, 0.115); so.a *= uMatI[19].rgb * vec3(0.135, 0.092, 0.062); ga = mix(ga, dr.rgb, dry * 0.85); alb = mix(ga, so.a * tint * (0.85 + 0.3 * mid), bed); n = normalize(mix(g.n, so.n, bed)); n.xy *= 0.9; rough = mix(0.86, 0.94, bed); ao *= mix(0.92, 1.0, bed) * (1.0 - 0.35 * Y.b); alb *= 1.0 - 0.35 * Y.b;
    wat.x = 0.02 + mix(0.34, 0.60, max(bed, dry * 0.8)) * smoothstep(0.46, 0.80, fbm2(p * 0.62 + 12.0) * 0.7 + vn(p * 2.3) * 0.3); wat.y = nz;
  }
#elif SURF == 4 // ---- inside a crater: broken pavement over gravel over earth
  {
    float dep = vExt.x * 1.5, T = vExt.w * 0.25, up = abs(N.y); vec2 p = up > 0.35 ? vP.xz : vec2(vUv.x, vP.y); if (up <= 0.35) p *= 1.6; Sf so = tri2(tA, tB, p + 7.0, 19.0, uMatP[19].x, 0.33), gv = tri2(tA, tB, p, 20.0, uMatP[20].x * 1.4, 0.4); float n1 = vn(p * 7.0), n2 = vn(p * 19.0), n3 = vn(p * 47.0);
    so.a *= uMatI[19].rgb * mix(vec3(0.078, 0.052, 0.033), vec3(0.125, 0.088, 0.058), n1); gv.a *= uMatI[20].rgb * vec3(0.215, 0.185, 0.150); float pv = 1.0 - smoothstep(0.55, 0.85, vExt.y), base = pv * (1.0 - smoothstep(T + 0.10, T + 0.17, dep + (n1 - 0.5) * 0.10)) * (1.0 - vExt.z * 0.45);
    vec4 cl = clods(p), cb = clods(p * 0.55 + 9.0); alb = mix(so.a, gv.a, base) * (0.70 + 0.5 * cl.w); n = normalize(mix(so.n, gv.n, base)); rough = 0.95; n.xy = n.xy * 0.6 + cl.xy * 0.75 + cb.xy * 0.45; float stn = smoothstep(0.10, 0.16, cb.z) * step(0.55, cb.w); alb = mix(alb, vec3(0.21, 0.19, 0.165) * (0.6 + 0.7 * n3), stn * 0.7); ao *= 0.62 + 0.38 * smoothstep(0.0, 0.12, cl.z + cb.z);
    float wall = (1.0 - vExt.z) * (1.0 - smoothstep(T - 0.012, T + 0.006, dep + (n2 - 0.5) * 0.02)) * pv * (1.0 - smoothstep(0.5, 0.8, up)); vec3 sec = vExt.y < 0.25 ? mix(vec3(0.030, 0.029, 0.028), vec3(0.15, 0.14, 0.125), smoothstep(0.55, 0.75, n2 * 0.5 + n3 * 0.5)) : mix(vec3(0.27, 0.255, 0.225), vec3(0.40, 0.37, 0.32), n2) * (0.75 + 0.5 * n3); alb = mix(alb, sec, wall);
    float cr = pv * smoothstep(0.62, 0.70, vn(p * 5.3 + 11.0) * 0.6 + n2 * 0.4) * (1.0 - wall); alb = mix(alb, vExt.y < 0.25 ? vec3(0.052, 0.050, 0.048) * (0.7 + 0.8 * n3) : vec3(0.31, 0.29, 0.255) * (0.7 + 0.5 * n3), cr * 0.65); wat.x = dep > 0.03 ? 0.35 + 0.65 * smoothstep(0.35, 1.0, dep * 2.2) : 0.2; wat.y = nz; ao *= mix(1.0, 0.8, n1);
  }
#else // ---- brick, tile, gravel
  {
    int l = int(vMat.x); vec2 q = uv * uMatP[l].x; vec4 a = texture(tA, vec3(q, float(l)), uBias), b = texture(tB, vec3(q, float(l)), uBias); alb = a.rgb * uMatI[l].rgb * tint * (0.84 + 0.32 * mid); n = unpackN(b, 1.0); rough = b.b; float dk = sat(Y.b * (0.4 + 0.9 * mid)); alb *= mix(vec3(1), vec3(0.40, 0.36, 0.31), dk * 0.8); alb *= 1.0 - 0.3 * vExt.y; wat.x = 0.05 + 0.55 * smoothstep(0.45, 0.8, fbm2(uv * 0.7 + 8.0)); wat.y = nz;
  }
#endif
  { // what has happened here: loose earth, settled dust, soot, water
    vec4 Sc = texture(tScar, (vP.xz - uYardS.xy) * uYardS.zw); if (Sc.r + Sc.g + Sc.b + Sc.a > 0.004) { vec2 p = vP.xz; float m1 = vn(p * 3.1 + 5.0), m2 = vn(p * 13.0), m3 = vn(p * 61.0), g = m1 * 0.35 + m2 * 0.4 + m3 * 0.25;
#if SURF != 4
      vec4 cl = clods(p); float ea = smoothstep(0.02, 0.20, Sc.b * 1.25 - g * 0.75 - 0.30 + cl.z * 0.55 * smoothstep(0.02, 0.4, Sc.b)); alb = mix(alb, mix(vec3(0.060, 0.041, 0.027), vec3(0.125, 0.092, 0.064), cl.w) * (0.72 + 0.5 * m3), ea * 0.95); n.xy = mix(n.xy, cl.xy * 1.15, ea * 0.85); rough = mix(rough, 0.96, ea); ao *= 1.0 - 0.35 * ea * (1.0 - cl.z);
#endif
      float du = sat(Sc.g * (0.75 + 0.55 * m1)); alb = mix(alb, vec3(0.40, 0.375, 0.335) * (0.82 + 0.3 * m2), du * 0.86); rough = mix(rough, 0.95, du); n.xy *= 1.0 - du * 0.45; float so = sat(Sc.r * 1.25 - g * 0.32) ; alb = mix(alb, mix(vec3(0.016, 0.014, 0.012), vec3(0.045, 0.040, 0.036), m3), so * 0.95); rough = mix(rough, 0.93, so); float we = smoothstep(0.08, 0.42, Sc.a * (0.75 + 0.5 * m1)); alb *= mix(1.0, 0.45, we); rough = mix(rough, 0.07 + 0.12 * (1.0 - smoothstep(0.4, 0.9, Sc.a)), we); n.xy *= 1.0 - 0.9 * we * smoothstep(0.35, 0.8, Sc.a); } }
  n = normalize(n); vec3 nn = bump(N, R, uv, n); writeG(alb, ao, nn, vel, clamp(rough, 0.08, 1.0), 0.0, 0.0, SURF == 2 || SURF == 4 ? 8 : 7, max(wat, vec3(0.0)));
}
#endif
#endif
