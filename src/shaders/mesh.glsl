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
#ifdef CAB
#include "shellfn"
#endif
#ifdef PIECE
#include "piecefn"
#endif
#if defined(DRIVE) || defined(CARP)
#define LAMPS
#endif
uniform mat4 uSVP; uniform float uFade;
#ifdef DRIVE
// a car on the move: one matrix per part. 0 body, 1-4 wheels (own frame: axle along x), 5 steering wheel, 6-7 spare
uniform vec4 uICol, uIPar; uniform vec4 uShut; // wheel samples within the shutter time, first one, stride
#define iCol uICol
#define iPar uIPar
#endif
#ifdef CARP
uniform vec4 uICol, uIPar; uniform mat4 uRM; /* a damaged car: PIECE geometry with the looks of a car. uRM: frame in which its dirt was laid down */
#endif
#ifdef VERT
layout(location = 0) in vec3 aPos; layout(location = 1) in vec2 aNrm; layout(location = 2) in vec2 aUv; layout(location = 3) in uvec4 aMat; layout(location = 4) in vec4 aCol; layout(location = 5) in vec4 aExt;
#ifdef DRIVE
uniform mat4 uPM[8], uPM0[8], uWI[4]; uniform vec4 uSpin, uSmear; out vec3 vLp; flat out float vShut;
#elif defined(PIECE)
layout(location = 11) in uint aPid; uniform sampler2D tPB, tPT; out vec3 vRest; out vec3 vRn; flat out vec4 vDm; flat out float vKd;
#ifdef CARP
out vec3 vLp;
#endif
// poses of bodies, table of pieces
#else
layout(location = 6) in vec4 iR0; layout(location = 7) in vec4 iR1; layout(location = 8) in vec4 iR2; layout(location = 9) in vec4 iCol; layout(location = 10) in vec4 iPar;
#endif
out vec3 vP; out vec3 vN; out vec2 vUv; out vec4 vCol; out vec4 vExt; out vec4 vC; out vec4 vQ; flat out uvec4 vMat; flat out vec4 vICol; flat out vec4 vIPar;
#ifdef FLAG
vec3 ripple(float k, vec2 uv, float t) { float a = 0.25 + 0.75 * uWind.z, b = uv.x * 13.0 + iPar.w * 9.0, g = 0.7 + 0.3 * sin(t * 0.6 + iPar.w * 20.0); return vec3(sin(t * 3.1 - b) * 0.10 + sin(t * 5.3 - b * 1.9 + uv.y * 11.0) * 0.035, sin(t * 2.3 - b * 0.7) * 0.03, sin(t * 2.7 - b * 1.2 + 1.0) * 0.06) * k * a * g; }
#endif
#ifdef DRIVE
void main() {
  vec4 p = vec4(aPos, 1.0); vec3 n = octDec(aNrm); int k = int(aExt.y * 255.0 + 0.5); vShut = float(gl_InstanceID);
  if (k > 0 && k < 5) { mat4 W = uWI[k - 1]; p = W * p; n = mat3(W) * n; float a = uSpin[k - 1] + uSmear[k - 1] * ((vShut + 0.5) / max(uShut.x, 1.0) - 0.5), c = cos(a), s = sin(a); p.yz = vec2(p.y * c - p.z * s, p.y * s + p.z * c); n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c); }
  vec3 w = (uPM[k] * p).xyz; vUv = aUv; vMat = aMat; vIPar = uIPar; vLp = aPos;
#ifdef SHADOW
  gl_Position = uSVP * vec4(w, 1.0);
#else
  vP = w; vN = normalize(mat3(uPM[k]) * n); vCol = aCol; vExt = aExt; vICol = uICol; gl_Position = uVP * vec4(w, 1.0); vC = uVPnj * vec4(w, 1.0); vQ = uPrevVP * vec4((uPM0[k] * p).xyz, 1.0);
#endif
}
#elif defined(PIECE)
void main() { // every piece looks up the body that carries it
  vec4 t = texelFetch(tPT, ivec2(int(aPid & 511u), int(aPid >> 9u)), 0); vUv = aUv; vMat = aMat; vIPar = vec4(1.0, 0.12, 0.55, fract(float(aPid) * 0.618034)); vKd = floor(t.w * 0.5 + 1e-4); vDm = vec4(t.yz, t.w - vKd * 2.0, vIPar.w);
#ifdef CARP
  vIPar = uIPar; vDm.w = uIPar.w; vLp = aPos;
#endif
  if (t.x < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  int s = int(t.x) * 8; ivec2 b = ivec2(s & 511, s >> 9); vec4 p = vec4(aPos, 1.0), r0 = texelFetch(tPB, b, 0), r1 = texelFetch(tPB, b + ivec2(1, 0), 0), r2 = texelFetch(tPB, b + ivec2(2, 0), 0); vec3 w = vec3(dot(r0, p), dot(r1, p), dot(r2, p));
#ifdef SHADOW
  gl_Position = uSVP * vec4(w, 1.0);
#else
  vec4 q0 = texelFetch(tPB, b + ivec2(3, 0), 0), q1 = texelFetch(tPB, b + ivec2(4, 0), 0), q2 = texelFetch(tPB, b + ivec2(5, 0), 0), o = texelFetch(tPB, b + ivec2(6, 0), 0); vec3 n = octDec(aNrm); vRn = n; vRest = aPos + o.xyz; vP = w; vN = normalize(vec3(dot(r0.xyz, n), dot(r1.xyz, n), dot(r2.xyz, n))); vCol = aCol; vExt = aExt; vICol = vec4(1.0); gl_Position = uVP * vec4(w, 1.0); vC = uVPnj * vec4(w, 1.0); vQ = uPrevVP * vec4(dot(q0, p), dot(q1, p), dot(q2, p), 1.0);
#ifdef CARP
  vICol = uICol; vRest = (uRM * vec4(aPos, 1.0)).xyz;
#endif
#endif
}
#else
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
#endif
#else
#ifdef SHADOW
uniform sampler2DArray tA; in vec2 vUv; flat in uvec4 vMat; flat in vec4 vIPar;
#ifdef CAB
in vec3 vLp;
#endif
void main() {
#ifdef CAB
  if (ownInside(vLp)) discard; /* the model's own simple interior */
#endif
#ifdef CUTOUT
  if (int(vMat.y) == T_TEX && texture(tA, vec3(vUv, float(vMat.x))).a < 0.4) discard;
#endif
}
#else
uniform sampler2DArray tA, tB; uniform vec4 uMatI[48]; uniform vec4 uMatP[48]; // uv scale, normal strength, roughness gain, macro variation
uniform float uBias;
in vec3 vP; in vec3 vN; in vec2 vUv; in vec4 vCol; in vec4 vExt; in vec4 vC; in vec4 vQ; flat in uvec4 vMat; flat in vec4 vICol; flat in vec4 vIPar;
#ifdef PIECE
in vec3 vRest; in vec3 vRn; flat in vec4 vDm; flat in float vKd;
#define REST vRest
#else
#define REST vP
#endif
#ifdef DRIVE
flat in float vShut;
#endif
#ifdef LAMPS
#include "dropfn"
in vec3 vLp;
uniform vec4 uLampA, uLampB, uAxis; uniform float uDry; // low beam, side lamps, brake, tail | left, right, reverse, daytime lamps | forward direction, 1 = red indicators
vec3 lampGlow(vec3 t) { // a lens is lit where its picture is red, amber or clear, according to the lamp behind it
  float mx = maxc(t), mn = min(t.r, min(t.g, t.b)), sa = mx > 0.0 ? (mx - mn) / mx : 0.0; bool red = sa > 0.6 && t.r > t.g && t.g < t.r * 0.17, amb = sa > 0.6 && t.r > t.g && !red, clr = sa < 0.45; bool fr = vLp.z > 0.0, lf = vLp.x > 0.0; vec3 V = normalize(uCam.xyz - vP); float c = dot(uAxis.xyz, V) * (fr ? 1.0 : -1.0), body = smoothstep(0.004, 0.10, mx), sig = lf ? uLampB.x : uLampB.y; float soft = 0.18 + 0.82 * sat(c), k = 0.35 + 0.65 * smoothstep(0.0, 0.5, mx);
  if (fr) { if (clr) { if (vLp.y < 0.5) return vec3(0.0); float on = pow(sat(c), 40.0); vec3 w = mix(vec3(1.0, 0.80, 0.56), vec3(0.92, 0.97, 1.0), uDry < 0.0 ? 0.0 : fract(vIPar.w * 5.3)); return w * k * (uLampA.x * (2.2 * soft + 70.0 * on) + uLampB.w * (1.6 * soft + 9.0 * pow(sat(c), 8.0))); } if (amb) return vec3(1.0, 0.36, 0.03) * k * soft * (0.7 * uLampA.y + 7.5 * sig); return vec3(0.0); }
  if (red) { float b = uLampA.z; if (uAxis.w > 0.5) b = max(uLampA.z * (1.0 - step(0.001, sig + (lf ? uLampB.x : uLampB.y))), sig); return vec3(1.0, 0.022, 0.012) * k * soft * (0.75 * uLampA.w + 6.5 * b); } if (amb) return vec3(1.0, 0.33, 0.02) * k * soft * 7.0 * sig; if (clr) return vec3(1.0, 0.93, 0.82) * k * soft * 6.0 * uLampB.z; return vec3(0.0);
}
#endif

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
#ifdef CAB
  float cabD = cabinDepth(vLp); if (ownInside(vLp)) discard;
#endif
#ifdef DRIVE
  { float fd = vIPar.x, fn = ignT(gl_FragCoord.xy); if (fd < 0.999 && (fd >= 0.0 ? fn >= fd : fn < -fd)) discard; if (uShut.x > 1.5 && vExt.y > 0.002 && vExt.y < 0.018 && int(fract(fn * 7.0 + 0.37) * uShut.x) != int(vShut)) discard; }
#endif
#ifdef FADE
  { float fd = vIPar.x * uFade, fn = ignT(gl_FragCoord.xy); if (fd >= 0.0 ? fn >= fd : fn < -fd) discard; }
#endif
  int ty = int(vMat.y); vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 R = vP - uCam.xyz; vec2 vel = velocity(vC, vQ); vec3 em = vec3(0), tint = vCol.rgb * vCol.rgb * 2.0; float seed = vIPar.w; // tints are stored as sqrt(c / 2)
#ifdef CAB
  if (cabD > -0.012 && vLp.y > uQB.x - 0.03) { writeG(vec3(0.012), 0.5, N, vel, 0.6, 0.0, 0.0, 11, vec3(0.0)); return; } /* window frames as seen from the seat */
#endif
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
#if defined(ARCH) || (defined(PIECE) && !defined(CARP))
    // weathering: macro tone, splash-back dirt at grade, run-off streaks under eaves and sills
#ifdef PIECE
    vec3 WN = vRn;
#else
    vec3 WN = N;
#endif
    vec2 m = abs(WN.y) > 0.6 ? REST.xz : vec2(REST.x + REST.z, REST.y); float mac = fbm2(m * 0.55) - 0.47, fine = fbm2(m * 3.1 + 40.0); alb *= 1.0 + mac * P.w * 1.6;
    float hg = vExt.x * 8.0; float base = (1.0 - smoothstep(0.0, 0.18 + 0.55 * fine, hg)) * step(0.004, vExt.x + vExt.z) * step(abs(WN.y), 0.7); alb = mix(alb, alb * vec3(0.52, 0.45, 0.36), base * 0.62 * vExt.z);
    float st = vExt.y; if (st > 0.0 && abs(WN.y) < 0.5) { float col = vn(vec2(m.x * 9.0, m.y * 0.35)) * 0.6 + vn(vec2(m.x * 27.0, m.y * 0.8)) * 0.4; float run = smoothstep(0.52, 0.92, col) * st * st; alb *= mix(vec3(1), vec3(0.60, 0.56, 0.50), run * 0.75 * vExt.z); }
    rough = sat(rough + base * 0.1);
#endif
#ifdef PIECE
    em = wear(alb, n, rough, ao, metal, vDm.xyz, vRest, vRn, R, vKd, l == 8 ? vec2(-vUv.y, vUv.x) : vUv, vDm.w);
#endif
#ifndef ARCH
    if (leaf) { writeG(alb * 1.15, mix(0.4, 1.0, ao), n, vel, max(0.42, rough), 0.0, 0.5, 2, em); return; }
#endif
#ifdef CARP
    if (vExt.y > 0.02) { float k = vExt.y * smoothstep(0.55, 0.75, vn(vRest.xy * 40.0 + vRest.zx * 23.0)); alb = mix(alb, alb * 0.6 + 0.09, k * 0.6); rough = mix(rough, 0.85, k); }
#endif
#ifdef LAMPS
    if (vExt.w > 0.002 && vLp.z < 0.0) em += alb * vec3(1.0, 0.9, 0.72) * 0.30 * uLampA.w; if (uWet.x > 0.001) { float o = uDry > 0.5 ? 0.0 : uWet.x; alb *= 1.0 - 0.22 * o; rough = mix(rough, min(rough, 0.24), o * 0.8); writeG(alb, ao, n, vel, max(0.05, rough), metal, 0.0, 10, em); return; }
#endif
    writeG(alb, ao, n, vel, max(0.05, rough), metal, 0.0, 1, em);
  } else if (ty == T_PLAIN || ty == T_FLAG) {
    vec3 alb = tint; float rough = float(vMat.z) / 255.0, metal = float(vMat.w) / 255.0; float k = vn(vUv * 7.0) * 0.5 + vn(vUv * 23.0) * 0.5;
    alb *= 0.93 + 0.14 * k; float hg = vExt.x * 8.0; alb = mix(alb, alb * vec3(0.55, 0.47, 0.38), (1.0 - smoothstep(0.0, 0.3, hg + k * 0.15)) * vExt.z * step(0.004, vExt.x) * 0.6); rough = sat(rough + (k - 0.5) * 0.12);
#ifdef LAMPS
#ifdef PIECE
    { float pao = vCol.a; vec3 pn = N; em = wear(alb, pn, rough, pao, metal, vDm.xyz, vRest, vRn, R, vKd, planar(vRest, vRn).yx, vDm.w); }
#endif
    if (uWet.x > 0.001) { float o = uDry > 0.5 ? 0.0 : uWet.x; writeG(alb * (1.0 - 0.2 * o), vCol.a, N, vel, max(0.05, mix(rough, min(rough, 0.22), o * 0.8)), metal, 0.0, 10, em); return; }
#endif
#if defined(PIECE) && !defined(CARP)
    { float pao = vCol.a; vec3 pn = N; em = wear(alb, pn, rough, pao, metal, vDm.xyz, vRest, vRn, R, vKd, planar(vRest, vRn).yx, vDm.w); }
#endif
    writeG(alb, vCol.a, N, vel, max(0.05, rough), metal, 0.0, ty == T_FLAG ? 6 : 1, em);
  } else if (ty == T_PAINT || ty == T_PTEX) { // vExt.x height, instance: colour, iPar.y dust, iPar.z metallic flake amount
    float dust = vIPar.y, pm = 1.0, ro = 0.42; vec3 pc = vICol.rgb * vICol.rgb, c = pc * tint; if (ty == T_PTEX) { vec4 a = texture(tA, vec3(vUv, vMat.x), uBias), b = texture(tB, vec3(vUv, vMat.x), uBias); pm = sat((1.0 - a.a) * 2.2 - 0.05); c = a.rgb * mix(vec3(1.0), pc, pm); ro = mix(b.b, 0.42, pm); } 
#if defined(DRIVE)
    vec3 dp = vLp;
#else
    vec3 dp = REST;
#endif
    vec2 q = dp.xz * 3.0 + seed * 40.0; float dn = fbm2(q) * 0.6 + fbm2(vec2(dp.x + dp.z, dp.y) * 5.0 + seed * 9.0) * 0.4;
    float up = sat(N.y) * 0.8 + 0.2, low = 1.0 - smoothstep(0.15, 0.75, vExt.x * 8.0); float d = sat(dust * (up * 0.65 + low * 1.1) * (0.45 + 0.9 * dn)); c = mix(c, vec3(0.30, 0.265, 0.215), d * 0.55); float coat = mix(0.30, 0.03, pm) + d * 0.42;
#ifdef CARP
    { /* bent sheet metal: the lacquer cracks and scales off along the creases, first to the primer, then to the steel */
      vec2 s = planar(vRest, vRn); float dm = vExt.y; if (!gl_FrontFacing) { c = c * 0.35 + 0.012; pm = 0.0; coat = 0.6; ro = 0.7; }
      if (dm > 0.02) { float a = fbm2(s * 21.0 + seed * 9.0) * 0.74 + vn(vec2(s.x * 9.0 + s.y * 5.0, s.y * 170.0 - s.x * 40.0)) * 0.36, w = fwidth(a) * 0.7 + 0.012, th = 1.03 - 0.52 * dm, fl = smoothstep(th - w, th + w, a), br = smoothstep(th + 0.10 - w, th + 0.10 + w, a), sc = smoothstep(0.80, 0.95, vn(vec2(s.x * 3.0 + s.y * 2.0, s.y * 310.0 + s.x * 55.0))) * smoothstep(0.10, 0.45, dm);
        c *= 1.0 - 0.20 * dm; c = mix(c, c * 0.5 + 0.16, sc * 0.7 * pm); c = mix(c, mix(vec3(0.17, 0.175, 0.18), vec3(0.20, 0.10, 0.065), step(0.6, fract(seed * 3.7))), fl * pm); c = mix(c, vec3(0.36, 0.35, 0.34), br * pm); coat = mix(coat, 0.55, max(fl, sc * 0.6) * pm); ro = mix(ro, 0.5, fl); pm *= 1.0 - fl; } }
#endif
#ifdef CARP
    if (vDm.x > 0.004) { float pr = mix(ro, 0.6, d), pao = vCol.a, pme = 0.5; vec3 pn = N; em = wear(c, pn, pr, pao, pme, vDm.xyz, vRest, vRn, R, 0.0, vec2(0.0), vDm.w); vec2 s = planar(vRest, vRn); float k = smoothstep(0.55, 0.93, vDm.x), q1 = fbm2(s * 4.3 + seed * 7.0), q2 = vn(s * 33.0); c = mix(c, mix(vec3(0.185, 0.175, 0.165), vec3(0.19, 0.082, 0.036), smoothstep(0.40, 0.62, q1)) * (0.55 + 0.75 * q2), k * 0.8 * smoothstep(0.25, 0.5, q1 + q2 * 0.25)); /* burnt bare: ash and quick rust */ writeG(c, vCol.a, N, vel, max(pr, 0.75 * k), 0.0, 0.0, 1, em); return; }
#endif
#ifdef LAMPS
    if (uWet.x > 0.001) { // the paint carries its own drops: they travel with the car
      float wl = uWet.x, ps = length(R) * 2.0 / (uProj[1][1] * uRes.y), fz = sat(ps * 110.0); vec3 bN = normalize(cross(dFdx(vLp), dFdy(vLp))); bool fl = abs(bN.y) > 0.55; vec2 bp = fl ? vLp.xz : vec2(abs(bN.x) > 0.6 ? vLp.z : vLp.x, vLp.y); vec3 b = beads(bp, ps, wl); vec3 T = normalize(abs(N.y) > 0.9 ? vec3(1, 0, 0) : cross(vec3(0, 1, 0), N)), U = cross(N, T); d *= 1.0 - 0.7 * wl; c = mix(c, vec3(0.30, 0.265, 0.215), 0.0) * (1.0 - 0.14 * wl);
      writeG(c, vCol.a, normalize(N + (T * b.x + U * b.y) * 0.6), vel, mix(ro, 0.35, wl * 0.6), vIPar.z * pm * (1.0 - d), mix(mix(coat, 0.035 + 0.10 * fz, wl), 0.02, b.z), 9, em); return; }
#endif
#if defined(PIECE) && !defined(CARP)
    if (vDm.x > 0.004) { float pr = mix(ro, 0.6, d), pao = vCol.a, pme = 0.5; vec3 pn = N; em = wear(c, pn, pr, pao, pme, vDm.xyz, vRest, vRn, R, 0.0, vec2(0.0), vDm.w); writeG(c, vCol.a, N, vel, pr, 0.0, 0.0, 1, em); return; }
#endif
    writeG(c, vCol.a, N, vel, mix(ro, 0.6, d), vIPar.z * pm * (1.0 - d), coat, 3, em);
  } else if (ty == T_LAMP) {
    writeG(tint * 0.7, 1.0, N, vel, 0.35, 0.0, 0.0, 1, tint * uNight.y * (float(vMat.z) / 16.0));
  } else { // T_LENS: textured headlight / tail light under clear plastic
    int l = int(vMat.x); vec4 a = texture(tA, vec3(vUv, float(l)), uBias);
#ifdef CARP
    if (vDm.z > 0.5 || vExt.y > 0.42 || vDm.x > 0.3) { /* smashed: splinters of the lens around a dark hole with bits of reflector */
      vec2 s = planar(vRest, vRn) * 26.0; float e = cellEdge(s + seed * 31.0), h = h12(floor(s * 0.8 + 3.0) + floor(seed * 91.0)), hole = step(0.42, h12(floor(s * 0.55) + floor(seed * 57.0))); vec3 k = mix(a.rgb * tint, vec3(0.022) + 0.30 * step(0.86, h), hole) * (0.45 + 0.55 * smoothstep(0.0, 0.10, e)); k *= 1.0 - 0.85 * smoothstep(0.1, 0.6, vDm.x); writeG(k, 0.8, normalize(N + (vec3(h, h12(floor(s) + 9.0), h12(floor(s) + 4.0)) - 0.5) * 0.9), vel, 0.3 + 0.3 * hole, hole * step(0.86, h), 0.1, 1, vec3(0.0)); return; }
#endif
#ifdef LAMPS
    em = lampGlow(a.rgb); writeG(a.rgb * tint, 1.0, N, vel, 0.25, float(vMat.w) / 255.0, 0.02, uWet.x > 0.001 ? 9 : 3, em);
#else
    writeG(a.rgb * tint, 1.0, N, vel, 0.25, float(vMat.w) / 255.0, 0.02, 3, em);
#endif
  }
#endif
}
#endif
#endif
