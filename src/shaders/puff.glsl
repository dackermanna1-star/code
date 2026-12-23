#include "common"
#include "beamfn"
// Spray behind tyres, tyre smoke (kind 0) and leaves whirled up by a passing car (kind 1); glare of lamps that point at the eye (kind 2)
#ifdef VERT
layout(location = 0) in vec4 iA; layout(location = 1) in vec4 iB; layout(location = 2) in vec4 iC; // place, size | stretch, opacity | colour, kind + seed
uniform sampler2D tZ; out vec2 vUv; flat out vec4 vL; flat out vec3 vS; out float vZ;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; float kd = floor(iC.w), sd = fract(iC.w); vec3 P = iA.xyz, m = P - uCam.xyz; float D = length(m); vec3 F = m / max(D, 1e-3), S = normalize(vec3(-F.z, 1e-5, F.x)), U = cross(S, F); if (U.y < 0.0) U = -U; vUv = c; vS = vec3(kd, sd, iB.w); vec3 W;
  if (kd > 1.5) { float a = 0.0; vec4 q = uVPnj * vec4(P, 1.0); vec2 t = q.xy / q.w * 0.5 + 0.5, px = 2.5 * uRes.zw; for (int i = 0; i < 5; i++) { vec2 o = i == 0 ? vec2(0) : vec2(i == 1 ? 1 : i == 2 ? -1 : 0, i == 3 ? 1 : i == 4 ? -1 : 0); a += step(q.w - 0.7, textureLod(tZ, t + o * px, 0.0).r) * 0.2; } if (q.w < 0.3 || any(lessThan(t, vec2(0.0))) || any(greaterThan(t, vec2(1.0)))) a = 0.0; W = P - F * 0.4 + (S * c.x + U * c.y) * iA.w * D; vL = vec4(iC.rgb, iB.w * a); }
  else if (kd > 0.5) { float a = uCam.w * (5.0 + 7.0 * sd) + sd * 40.0; vec3 X = normalize(vec3(cos(a), 0.5 * sin(a * 0.7), sin(a))), Y = normalize(cross(X, vec3(sin(a * 0.6), 0.9, cos(a * 0.8)))); W = P + (X * c.x + Y * c.y * 0.62) * iA.w; vec3 N = normalize(cross(X, Y)); vL = vec4(iC.rgb * (shIrr(vec3(0, 1, 0)) + uSunCol.rgb * abs(dot(N, uSun.xyz)) * 0.7), iB.w); }
  else { vec3 v = iB.xyz; float sl = length(v); vec3 X = S, Y = U; if (sl > 0.02) { Y = v / sl; X = normalize(cross(Y, F)); } W = P + X * c.x * iA.w + Y * c.y * (iA.w + sl); vec3 l, L = shIrr(vec3(0, 1, 0)) * 1.05 + uSunCol.rgb * (0.25 + 1.4 * pow(sat(dot(F, uSun.xyz)), 8.0)); for (int i = 0; i < min(uNH, 10); i++) { vec3 E = beamAt(i, P, l); L += E * (0.20 + 1.6 * pow(sat(dot(F, l)), 4.0)); } vL = vec4(L * iC.rgb, iB.w); }
  vZ = dot(W - uCam.xyz, -vec3(uView[0][2], uView[1][2], uView[2][2])); gl_Position = uVP * vec4(W, 1.0); if (kd > 1.5) gl_Position.z = -gl_Position.w * 0.999;
}
#else
in vec2 vUv; flat in vec4 vL; flat in vec3 vS; in float vZ; layout(location = 0) out vec4 o; uniform sampler2D tZ;
void main() {
  float r = length(vUv), a = vL.a; if (a <= 0.001) discard;
  if (vS.x > 1.5) { if (r > 1.0) discard; float an = atan(vUv.y, vUv.x), g = exp(-r * 26.0) * 1.6 + 0.020 / (0.012 + r * r * 3.0) * sq(1.0 - r) * 0.16; float st = 0.0; for (int i = 0; i < 3; i++) { float q = an + float(i) * 1.0472 + 0.35; float w = abs(sin(q)) * r; st += exp(-w * 95.0) * sq(1.0 - r); } o = vec4(fin(vL.rgb * a * (g + st * 0.045)), 1.0); return; }
  if (vS.x > 0.5) { float e = abs(vUv.y) - 0.95 * (1.0 - vUv.x * vUv.x); if (e > 0.0) discard; o = vec4(vL.rgb * (0.75 + 0.25 * step(0.06, abs(vUv.y))) * a, 1.0 - a); return; }
  if (r > 1.0) discard; float n = vn(vUv * 2.3 + vS.y * 57.0) * 0.6 + vn(vUv * 5.7 - vS.y * 31.0) * 0.4, z = textureLod(tZ, gl_FragCoord.xy * uRes.zw, 0.0).r; a *= sq(1.0 - r * r) * smoothstep(0.15, 0.75, n + 0.25 * (1.0 - r)) * sat((z - vZ) * 3.0) * smoothstep(0.25, 1.2, vZ); o = vec4(fin(vL.rgb * a), 1.0 - a);
}
#endif
