#include "common"
#include "gbuf"
#define T_TEX 0
#define T_PLAIN 1
#define T_WINDOW 2
#define T_PAINT 3
#define T_LAMP 4
#define T_LENS 5
#define T_FLAG 6
#define T_PTEX 7
uniform mat4 uSVP; uniform float uFade;
#ifdef VERT
layout(location = 0) in vec3 aPos; layout(location = 1) in vec2 aNrm; layout(location = 2) in vec2 aUv; layout(location = 3) in uvec4 aMat; layout(location = 4) in vec4 aCol; layout(location = 5) in vec4 aExt;
layout(location = 6) in vec4 iR0; layout(location = 7) in vec4 iR1; layout(location = 8) in vec4 iR2; layout(location = 9) in vec4 iCol; layout(location = 10) in vec4 iPar;
out vec3 vP; out vec3 vN; out vec2 vUv; out vec4 vCol; out vec4 vExt; out vec4 vC; out vec4 vQ; flat out uvec4 vMat; flat out vec4 vICol; flat out vec4 vIPar;
#ifdef FLAG
vec3 ripple(float k, vec2 uv, float t) { float a = 0.25 + 0.75 * uWind.z, b = uv.x * 13.0 + iPar.w * 9.0, g = 0.7 + 0.3 * sin(t * 0.6 + iPar.w * 20.0); return vec3(sin(t * 3.1 - b) * 0.10 + sin(t * 5.3 - b * 1.9 + uv.y * 11.0) * 0.035, sin(t * 2.3 - b * 0.7) * 0.03, sin(t * 2.7 - b * 1.2 + 1.0) * 0.06) * k * a * g; }
#endif
void main() {
  vec4 p = vec4(aPos, 1.0);
#ifdef FLAG
  vec4 pq = p; pq.xyz += ripple(aExt.x, aUv, uPrevCam.w); p.xyz += ripple(aExt.x, aUv, uCam.w);
#endif
#ifdef SHADOW
  vec3 w = vec3(dot(iR0, p), dot(iR1, p), dot(iR2, p)); vUv = aUv; vMat = aMat; vIPar = iPar; gl_Position = uSVP * vec4(w, 1.0);
#else
  vec3 w = vec3(dot(iR0, p), dot(iR1, p), dot(iR2, p)), n = octDec(aNrm); vP = w; vN = normalize(vec3(dot(iR0.xyz, n), dot(iR1.xyz, n), dot(iR2.xyz, n)));
  vUv = aUv; vCol = aCol; vExt = aExt; vMat = aMat; vICol = iCol; vIPar = iPar; gl_Position = uVP * vec4(w, 1.0); vC = uVPnj * vec4(w, 1.0);
#ifdef FLAG
  w = vec3(dot(iR0, pq), dot(iR1, pq), dot(iR2, pq)); vN = normalize(vN + 0.35 * aExt.x * vec3(cos(uCam.w * 3.1 - aUv.x * 13.0 - iPar.w * 9.0), 0.0, sin(uCam.w * 2.7 - aUv.x * 15.6)));
#endif
  vQ = uPrevVP * vec4(w, 1.0);
#endif
}
#else
#ifdef SHADOW
uniform sampler2DArray tA; in vec2 vUv; flat in uvec4 vMat; flat in vec4 vIPar;
void main() {
#ifdef CUTOUT
  if (int(vMat.y) == T_TEX && texture(tA, vec3(vUv, float(vMat.x))).a < 0.4) discard;
#endif
}
#else
uniform sampler2DArray tA, tB; uniform vec4 uMatI[48]; uniform vec4 uMatP[48]; // uv scale, normal strength, roughness gain, macro variation
uniform float uBias;
in vec3 vP; in vec3 vN; in vec2 vUv; in vec4 vCol; in vec4 vExt; in vec4 vC; in vec4 vQ; flat in uvec4 vMat; flat in vec4 vICol; flat in vec4 vIPar;

#ifdef WIN
// Procedural interior seen through a window: blinds / curtains just behind the pane, then a parallax room.
vec3 interior(vec2 p, vec3 d, vec2 size, float rnd, out float cover) {
  float kind = fract(rnd * 7.31), r2 = fract(rnd * 13.7), r3 = fract(rnd * 29.3); vec3 sky = uSH[0].rgb * 0.282, sunIn = uSunCol.rgb * 0.02;
  float day = 1.0 - uNight.x; cover = 0.0; float r5 = fract(rnd * 5.17), r6 = fract(rnd * 43.7); vec3 lamp = mix(vec3(1.0, 0.56, 0.25), vec3(1.0, 0.78, 0.53), r6 * r6) * step(0.30, r5) * (0.5 + r3);
  if (r5 > 0.90) lamp = vec3(0.30, 0.46, 1.0) * (0.10 + 0.55 * sq(vn(vec2(uCam.w * 2.3, rnd * 91.0))) + 0.18 * step(0.55, vn(vec2(uCam.w * 0.7, rnd * 57.0)))); /* somebody is watching television */
  lamp *= uNight.z; float dz = max(-d.z, 0.04);
  vec2 q = p + d.xy / dz * 0.07; vec3 cloth = mix(vec3(0.80, 0.76, 0.68), mix(vec3(0.58, 0.54, 0.48), vec3(0.75, 0.72, 0.70), r3), step(0.5, r2));
  if (q.x > 0.0 && q.x < size.x && q.y > 0.0 && q.y < size.y) {
    if (kind < 0.34) { // horizontal blinds
      float drop = mix(0.25, 1.0, smoothstep(0.1, 0.6, r2)); if (q.y > size.y * (1.0 - drop)) { float s = fract(q.y / 0.035), aa = fwidth(q.y / 0.035); float gap = smoothstep(0.16 + aa, 0.16, s) * (1.0 - sat(aa * 1.2)); cover = 1.0 - gap * 0.9; vec3 c = vec3(0.82, 0.80, 0.75) * (0.62 + 0.38 * s); return c * (sky * 0.55 + sunIn) * day + lamp * (c * 0.11 + 0.26 * gap); }
    } else if (kind < 0.80) { // drapes
      float open = mix(0.12, 0.46, r2), x = q.x / size.x; float side = min(x, 1.0 - x);
      if (side < open || r2 < 0.12) { float f = q.x * 46.0 + sin(q.x * 9.0 + rnd * 20.0) * 2.0, s = 0.5 + 0.5 * sin(f), aa = sat(fwidth(f) * 0.35); s = mix(s, 0.5, aa); cover = 1.0; vec3 c = cloth * (0.45 + 0.55 * s); return c * (sky * 0.5 + sunIn) * day + c * lamp * (0.17 + 0.05 * s); }
    } else if (kind < 0.90) { float h = mix(0.45, 0.9, r2); if (q.y > size.y * (1.0 - h)) { cover = 1.0; vec3 c = vec3(0.86, 0.82, 0.72); return c * (sky * 0.6 + sunIn) * day + c * lamp * 0.19; } }
  }
  // room box: x in [-1.4, size+1.4], y in [-0.95, 1.75], z depth 4.2
  vec3 lo = vec3(-1.4 - r2, -0.95, -4.2 - r3), hi = vec3(size.x + 1.2 + r3, max(1.8, size.y + 0.4), 0.0), o = vec3(p, 0.0), inv = 1.0 / (d + vec3(1e-5)); vec3 tb = max((lo - o) * inv, (hi - o) * inv); float t = min(tb.x, min(tb.y, tb.z)); vec3 h = o + d * t;
  vec3 wall = mix(vec3(0.62, 0.58, 0.50), vec3(0.55, 0.60, 0.62), r3), c = wall; if (t == tb.y) c = d.y < 0.0 ? vec3(0.26, 0.17, 0.10) : vec3(0.75);
  if (t == tb.z) { vec2 g = h.xy - vec2(lo.x, lo.y); if (abs(g.x - 1.1 - r2) < 0.42 && g.y < 2.05) c = vec3(0.16, 0.11, 0.08); if (abs(g.x - 3.0 - r3) < 0.5 && abs(g.y - 1.5) < 0.33) c = mix(vec3(0.10, 0.12, 0.16), vec3(0.5, 0.35, 0.2), vn(h.xy * 6.0)); }
  if (h.y < -0.25 && h.z < -1.6 && abs(h.x - size.x * 0.5) < 1.1) c = mix(vec3(0.20, 0.18, 0.17), vec3(0.35, 0.30, 0.24), r2); // sofa mass
  float fall = exp(h.z * 0.55) * 0.30 + 0.02; return c * (sky * fall * day + lamp * (0.25 + 0.35 * exp(-abs(h.z + 2.0))));
}
#endif
void main() {
#ifdef FADE
  { float fd = vIPar.x * uFade, fn = ignT(gl_FragCoord.xy); if (fd >= 0.0 ? fn >= fd : fn < -fd) discard; }
#endif
  int ty = int(vMat.y); vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 R = vP - uCam.xyz; vec2 vel = velocity(vC, vQ); vec3 em = vec3(0), tint = vCol.rgb * vCol.rgb * 2.0; float seed = vIPar.w; // tints are stored as sqrt(c / 2)
#ifndef ARCH
  if (vIPar.z < 0.0) tint *= vICol.rgb * vICol.rgb * 2.0;
#endif
#ifdef WIN
  { // vUv = metres from lower-left corner, vCol.rg = pane size / 8 m, vCol.b = random
    vec3 dp1 = dFdx(R), dp2 = dFdy(R); vec3 up = vec3(0, 1, 0), T = normalize(cross(up, N)); vec3 V = normalize(R); vec3 d = vec3(dot(V, T), V.y, dot(V, N)); d = normalize(vec3(d.xy * 0.75, d.z)); float cv; vec2 size = vCol.rg * 8.0;
    vec3 inn = interior(vUv, d, size, vCol.b, cv);
    float dust = fbm2(vUv * 2.3 + vCol.b * 50.0), wob = 0.006; vec3 n = normalize(N + T * (vn(vUv * 1.7 + vCol.b * 9.0) - 0.5) * wob + up * (vn(vUv * 1.3 + 7.0 + vCol.b * 5.0) - 0.5) * wob);
    writeG(vec3(0.010) + 0.012 * dust, 1.0, n, vel, 0.04 + 0.05 * dust, 0.0, 0.0, 4, inn * 0.86);
  }
#else
  if (ty == T_TEX) {
    int l = int(vMat.x); vec4 P = uMatP[l]; vec2 uv = vUv * P.x;
#ifndef ARCH
    bool leaf = vExt.w > 0.9; if (vExt.w > 0.002 && !leaf) uv += vec2(floor(seed * 6.0) / 6.0, floor(fract(seed * 37.0) * 16.0) / 16.0); // every car gets its own licence plate
#endif
    vec4 a = texture(tA, vec3(uv, float(l)), uBias), b = texture(tB, vec3(uv, float(l)), uBias);
#ifdef CUTOUT
    { float cv = 1.0;
#ifndef ARCH
      if (leaf) { vec2 du = dFdx(uv) * 512.0, dv = dFdy(uv) * 512.0; cv += 0.3 * max(0.0, 0.5 * log2(max(dot(du, du), dot(dv, dv)) + 1e-6)); } /* small leaves keep their area with distance */
#endif
      if (a.a * cv < 0.45) discard; }
#endif
    vec3 alb = min(a.rgb * uMatI[l].rgb * tint, vec3(0.92)); vec3 n = bump(N, R, uv, unpackN(b, P.y)); float rough = sat(b.b * P.z), ao = vCol.a, metal = 0.0;
#ifndef ARCH
    rough *= float(vMat.z) / 255.0; metal = sat((1.0 - b.a) * 2.0) * float(vMat.w) / 255.0;
#endif
#ifdef ARCH
    // weathering: macro tone, splash-back dirt at grade, run-off streaks under eaves and sills
    vec2 m = abs(N.y) > 0.6 ? vP.xz : vec2(vP.x + vP.z, vP.y); float mac = fbm2(m * 0.55) - 0.47, fine = fbm2(m * 3.1 + 40.0); alb *= 1.0 + mac * P.w * 1.6;
    float hg = vExt.x * 8.0; float base = (1.0 - smoothstep(0.0, 0.18 + 0.55 * fine, hg)) * step(0.004, vExt.x + vExt.z) * step(abs(N.y), 0.7); alb = mix(alb, alb * vec3(0.52, 0.45, 0.36), base * 0.62 * vExt.z);
    float st = vExt.y; if (st > 0.0 && abs(N.y) < 0.5) { float col = vn(vec2(m.x * 9.0, m.y * 0.35)) * 0.6 + vn(vec2(m.x * 27.0, m.y * 0.8)) * 0.4; float run = smoothstep(0.52, 0.92, col) * st * st; alb *= mix(vec3(1), vec3(0.60, 0.56, 0.50), run * 0.75 * vExt.z); }
    rough = sat(rough + base * 0.1);
#endif
#ifndef ARCH
    if (leaf) { writeG(alb * 1.15, mix(0.4, 1.0, ao), n, vel, max(0.42, rough), 0.0, 0.5, 2, em); return; }
#endif
    writeG(alb, ao, n, vel, max(0.05, rough), metal, 0.0, 1, em);
  } else if (ty == T_PLAIN || ty == T_FLAG) {
    vec3 alb = tint; float rough = float(vMat.z) / 255.0, metal = float(vMat.w) / 255.0; float k = vn(vUv * 7.0) * 0.5 + vn(vUv * 23.0) * 0.5;
    alb *= 0.93 + 0.14 * k; float hg = vExt.x * 8.0; alb = mix(alb, alb * vec3(0.55, 0.47, 0.38), (1.0 - smoothstep(0.0, 0.3, hg + k * 0.15)) * vExt.z * step(0.004, vExt.x) * 0.6); rough = sat(rough + (k - 0.5) * 0.12);
    writeG(alb, vCol.a, N, vel, max(0.05, rough), metal, 0.0, ty == T_FLAG ? 6 : 1, em);
  } else if (ty == T_PAINT || ty == T_PTEX) { // vExt.x height, instance: colour, iPar.y dust, iPar.z metallic flake amount
    float dust = vIPar.y, pm = 1.0, ro = 0.42; vec3 pc = vICol.rgb * vICol.rgb, c = pc * tint; if (ty == T_PTEX) { vec4 a = texture(tA, vec3(vUv, vMat.x), uBias), b = texture(tB, vec3(vUv, vMat.x), uBias); pm = sat((1.0 - a.a) * 2.2 - 0.05); c = a.rgb * mix(vec3(1.0), pc, pm); ro = mix(b.b, 0.42, pm); } vec2 q = vP.xz * 3.0 + seed * 40.0; float dn = fbm2(q) * 0.6 + fbm2(vec2(vP.x + vP.z, vP.y) * 5.0 + seed * 9.0) * 0.4;
    float up = sat(N.y) * 0.8 + 0.2, low = 1.0 - smoothstep(0.15, 0.75, vExt.x * 8.0); float d = sat(dust * (up * 0.65 + low * 1.1) * (0.45 + 0.9 * dn)); c = mix(c, vec3(0.30, 0.265, 0.215), d * 0.55);
    writeG(c, vCol.a, N, vel, mix(ro, 0.6, d), vIPar.z * pm * (1.0 - d), mix(0.30, 0.03, pm) + d * 0.42, 3, em);
  } else if (ty == T_LAMP) {
    writeG(tint * 0.7, 1.0, N, vel, 0.35, 0.0, 0.0, 1, tint * uNight.y * (float(vMat.z) / 16.0));
  } else { // T_LENS: textured headlight / tail light under clear plastic
    int l = int(vMat.x); vec4 a = texture(tA, vec3(vUv, float(l)), uBias); writeG(a.rgb * tint, 1.0, N, vel, 0.25, float(vMat.w) / 255.0, 0.02, 3, em);
  }
#endif
}
#endif
#endif
