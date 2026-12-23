#include "common"
#ifndef SPRAY
#include "gbuf"
#endif
// Things that move on their own: falling leaves and petals (DRIFT), birds on the wing (BIRD), one rigid mesh (RIGID), sprinkler water (SPRAY)
#ifdef VERT
layout(location = 0) in vec3 aPos;
#if defined(DRIFT) || defined(SPRAY)
layout(location = 6) in vec4 iA; layout(location = 7) in vec4 iB; layout(location = 8) in vec4 iC; layout(location = 9) in vec4 iD;
out vec2 vUv; flat out vec4 vS;
#else
layout(location = 1) in vec2 aNrm; layout(location = 3) in uvec4 aMat; layout(location = 4) in vec4 aCol; layout(location = 5) in vec4 aExt; flat out uvec4 vMat; out vec4 vCol;
#endif
out vec3 vP; out vec3 vN; out vec4 vC; out vec4 vQ;
#ifdef DRIFT
// iA: start xyz, size. iB: landing xyz, kind (0 falls, 1 tumbles along the ground). iC: colour, seed. iD: period, scatter, spin, fall share
void place(float t, out vec3 p, out mat3 R, out float k) {
  float q = t / iD.x + iC.w * 17.0, c = floor(q), f = fract(q); vec2 h = h22(vec2(c, iC.w * 977.0)) - 0.5; float u = min(f / iD.w, 1.0), air; vec3 off = vec3(h.x, 0.0, h.y) * iD.y; float s = iC.w * 40.0 + c;
  if (iB.w < 0.5) { air = 1.0 - smoothstep(0.95, 1.0, u); p = mix(iA.xyz, iB.xyz, vec3(u * u, u, u * u)) + off; float a = t * (1.6 + 1.7 * iC.w) + s; p.xz += vec2(sin(a), cos(a * 0.83)) * (0.16 + 0.34 * iC.w) * air; p.y += sin(a * 2.0) * 0.07 * air; }
  else { float g = smoothstep(0.0, 1.0, u), hop = abs(sin(u * 23.0 + s)); air = (1.0 - smoothstep(0.92, 1.0, u)) * step(0.02, u); p = mix(iA.xyz, iB.xyz, g) + off * 0.3; p.y += hop * 0.09 * air * (0.4 + 0.6 * sin(u * 7.0)); }
  float y = s * 2.0 + t * iD.z * air, b = (sin(t * 2.7 + s) * 1.0 + 0.4) * air, d = (t * iD.z * 1.3 + s) * air * iB.w; vec3 F = vec3(cos(y), 0.0, sin(y)), U = vec3(0, 1, 0), S = cross(F, U); vec3 F2 = F * cos(b + d) + U * sin(b + d), U2 = cross(S, F2); R = mat3(S, U2, F2);
  k = smoothstep(0.0, 0.03, f) * smoothstep(1.0, 0.97, f);
}
void main() {
  vec3 p, q; mat3 R, R0; float k, k0; place(uCam.w, p, R, k); place(uPrevCam.w, q, R0, k0); float d = distance(p, uCam.xyz); k *= smoothstep(44.0, 34.0, d) * iA.w * (1.0 + 0.012 * d); vec3 l = vec3((aPos.x - 0.5) * 0.62, abs(aPos.x - 0.5) * 0.22, aPos.y - 0.5) * k;
  vP = p + R * l; vN = R * normalize(vec3(-0.4 * sign(aPos.x - 0.5), 1.0, 0.0)); vUv = aPos.xy; vS = iC; gl_Position = k <= 0.0 ? vec4(2, 2, 2, 1) : uVP * vec4(vP, 1.0); vC = uVPnj * vec4(vP, 1.0); vQ = uPrevVP * vec4(q + R0 * l, 1.0);
}
#elif defined(BIRD)
layout(location = 6) in vec4 iA; layout(location = 7) in vec4 iB; layout(location = 8) in vec4 iC; // centre xyz, radius | angular speed, phase, flap rate, size | colour, seed
vec3 fly(float t, vec3 l, vec3 n, out vec3 N) {
  float a = t * iB.x + iB.y, s = iC.w * 40.0, r = iA.w * (1.0 + 0.16 * sin(t * 0.21 + s)); vec3 p = iA.xyz + vec3(cos(a) * r, 2.2 * sin(t * 0.33 + s) + 1.2 * sin(t * 0.71 + s * 2.0), sin(a) * r) + vec3(sin(s), 0.6 * cos(s * 3.0), cos(s * 1.7)) * 3.6;
  vec3 F = normalize(vec3(-sin(a), 0.04 * cos(t * 0.33 + s), cos(a)) * sign(iB.x)), S = normalize(cross(vec3(0, 1, 0), F)); float bank = -0.42 * sign(iB.x); S = normalize(S + vec3(0, bank, 0)); vec3 U = cross(F, S);
  float go = smoothstep(-0.25, 0.35, sin(t * 0.43 + s)), fl = sin(t * iB.z + s * 3.0) * 0.75 * go + 0.12, w = l.x; float an = fl * aExt.x + fl * 0.5 * aExt.y; l.x = w * cos(an); l.y += abs(w) * sin(an); l *= iB.w; N = normalize(S * n.x + U * n.y + F * n.z); return p + S * l.x + U * l.y + F * l.z;
}
void main() { vec3 n = octDec(aNrm), N, Np; vP = fly(uCam.w, aPos, n, N); vec3 q = fly(uPrevCam.w, aPos, n, Np); vN = N; vCol = vec4(aCol.rgb * aCol.rgb * 2.0 * iC.rgb, aCol.a); vMat = aMat; gl_Position = uVP * vec4(vP, 1.0); vC = uVPnj * vec4(vP, 1.0); vQ = uPrevVP * vec4(q, 1.0); }
#elif defined(RIGID)
uniform mat4 uM, uM0;
void main() { vec4 p = vec4(aPos, 1.0); vP = (uM * p).xyz; vN = mat3(uM) * octDec(aNrm); vCol = vec4(aCol.rgb * aCol.rgb * 2.0, aCol.a); vMat = aMat; gl_Position = uVP * vec4(vP, 1.0); vC = uVPnj * vec4(vP, 1.0); vQ = uPrevVP * vec4((uM0 * p).xyz, 1.0); }
#else
// iA: nozzle xyz (20 cm above the lawn), heading. iB: random. a jet that sweeps back and forth and breaks into drops
void main() {
  float T = 1.02, k = uCam.w / T + iB.x, a = fract(k) * T, te = uCam.w - a, sw = sin(te * 0.55 + iA.x) * 1.35 + iA.w; float el = 0.62 + (iB.y - 0.5) * 0.10, sp = 7.6 * (1.0 + (iB.z - 0.5) * 0.24), an = sw + (iB.w - 0.5) * 0.07; vec3 v0 = vec3(cos(an) * cos(el), sin(el), sin(an) * cos(el)) * sp; float dr = 1.0 / (1.0 + 0.22 * a);
  vec3 p = iA.xyz + v0 * a * dr + vec3(0, -4.9 * a * a, 0) + vec3(uWind.x, 0, uWind.y) * uWind.z * a * a * 0.5, v = v0 * dr + vec3(0, -9.8 * a, 0); p += (vec3(iB.y, iB.z, iB.w) - 0.5) * a * 0.5; vec3 V = normalize(uCam.xyz - p), D = normalize(v), S = normalize(cross(D, V)); float w = 0.0035 + 0.006 * iB.y * a + distance(p, uCam.xyz) * 0.00045, L = 0.035 + 0.10 * iB.z;
  vP = p + S * (aPos.x - 0.5) * w * 2.0 + D * (aPos.y - 0.5) * L * 2.0; vN = V; vUv = aPos.xy; vS = vec4(a, iB.yzw); gl_Position = vP.y < iA.y - 0.2 || distance(p, uCam.xyz) > 60.0 ? vec4(2, 2, 2, 1) : uVP * vec4(vP, 1.0); vC = vQ = vec4(1);
}
#endif
#else
in vec3 vP; in vec3 vN; in vec4 vC; in vec4 vQ;
#ifdef SPRAY
in vec2 vUv; flat in vec4 vS; layout(location = 0) out vec4 o;
void main() { vec2 q = abs(vUv - 0.5) * 2.0; float a = (1.0 - q.x) * (1.0 - q.y * q.y) * 0.55 * smoothstep(0.0, 0.12, vS.x); vec3 V = normalize(vP - uCam.xyz); float c = dot(V, uSun.xyz); vec3 L = uSunCol.rgb * (0.10 + 1.9 * pow(sat(c), 14.0) + 0.35 * pow(sat(c), 3.0)) + shIrr(vec3(0, 1, 0)) * 0.55; o = vec4(L * a, 1.0 - a * 0.7); }
#elif defined(DRIFT)
in vec2 vUv; flat in vec4 vS;
void main() { float y = vUv.y, x = abs(vUv.x - 0.5) * 2.0, w = pow(max(sin(PI * pow(y, 0.8)), 0.0), 0.75); if (x > w) discard; vec3 R = vP - uCam.xyz, N = normalize(vN); if (dot(N, R) > 0.0) N = -N; float rib = 1.0 - smoothstep(0.02, 0.10, x); vec3 c = vS.rgb * (0.82 + 0.36 * vn(vUv * 9.0 + vS.w * 60.0)); c = mix(c, c * 1.3, rib * 0.5); writeG(c, 1.0, N, velocity(vC, vQ), 0.55, 0.0, 0.5, 2, vec3(0)); }
#else
flat in uvec4 vMat; in vec4 vCol;
void main() { vec3 N = normalize(vN); if (dot(N, vP - uCam.xyz) > 0.0) N = -N; vec3 em = vMat.y == 4u ? vCol.rgb * (0.4 + 24.0 * uNight.y) * step(0.94, fract(uCam.w * 0.9 + float(vMat.w) / 255.0)) : vec3(0); writeG(vCol.rgb, vCol.a, N, velocity(vC, vQ), max(0.08, float(vMat.z) / 255.0), float(vMat.w) / 255.0 * (vMat.y == 4u ? 0.0 : 1.0), 0.0, 1, em); }
#endif
#endif
