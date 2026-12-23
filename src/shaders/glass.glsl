#include "common"
// Forward pass for car and lamp glass: output = reflection + transmittance * background
uniform vec4 uTint; // rgb veil, a = transmittance
#ifdef VERT
layout(location = 0) in vec3 aPos; layout(location = 1) in vec2 aNrm; layout(location = 4) in vec4 aCol; layout(location = 5) in vec4 aExt;
out vec3 vP; out vec3 vN; out vec4 vCol; flat out vec4 vIP; out float vH;
#ifdef DRIVE
uniform mat4 uPM[8]; uniform vec4 uIPar; out vec3 vLp; out vec3 vLn; void main() { vP = (uPM[0] * vec4(aPos, 1.0)).xyz; vLn = octDec(aNrm); vN = mat3(uPM[0]) * vLn; vLp = aPos; vCol = aCol; vIP = uIPar; vH = aExt.x * 8.0; gl_Position = uVP * vec4(vP, 1.0); }
#else
layout(location = 6) in vec4 iR0; layout(location = 7) in vec4 iR1; layout(location = 8) in vec4 iR2; layout(location = 10) in vec4 iPar;
void main() { vec4 p = vec4(aPos, 1.0); vec3 n = octDec(aNrm); vP = vec3(dot(iR0, p), dot(iR1, p), dot(iR2, p)); vN = vec3(dot(iR0.xyz, n), dot(iR1.xyz, n), dot(iR2.xyz, n)); vCol = aCol; vIP = iPar; vH = aExt.x * 8.0; gl_Position = uVP * vec4(vP, 1.0); }
#endif
#else
#include "brdf"
#include "gifn"
#include "probefn"
#include "rainfn"
#include "dropfn"
in vec3 vP; in vec3 vN; in vec4 vCol; flat in vec4 vIP; in float vH; layout(location = 0) out vec4 o; uniform sampler2D tEnv, tZ; uniform sampler2DArrayShadow tShC;
vec3 envSky(vec3 d) { float s = float(textureSize(tEnv, 0).x); vec2 uv = octEnc(d) * 0.5 + 0.5; return textureLod(tEnv, clamp(uv, 0.5 / s, 1.0 - 0.5 / s), 0.0).rgb; }
float shadow1(vec3 P, float z) { int c = z < uSplit.x ? 0 : z < uSplit.y ? 1 : z < uSplit.z ? 2 : 3; vec4 s = uShadowVP[c] * vec4(P + uSun.xyz * 0.06, 1.0); vec3 q = s.xyz * 0.5 + 0.5; return q.z >= 1.0 ? 1.0 : SHTEX(tShC, vec4(q.xy, float(c), q.z)); }
#ifdef DRIVE
in vec3 vLp; in vec3 vLn; uniform vec4 uWp, uWs, uWq; // wiper: running, blade position, place in the cycle, active share | windshield: bottom y z, top y z | half width, cycles per second, speed
float wiper(out float blade, out float smear) { // how long ago a blade passed (s)
  blade = 0.0; smear = 0.0; float since = 1e3; vec3 n = normalize(vLn); if (vLp.z < uWs.w - 0.12 || abs(n.z) < 0.22 || abs(n.x) > 0.86) return since; vec2 U = uWs.zw - uWs.xy; float L = length(U); U /= L; float u = dot(vLp.yz - uWs.xy, U);
  for (int j = 0; j < 2; j++) { vec2 d = vec2(vLp.x - uWq.x * (j == 0 ? 0.60 : -0.13), u + 0.035); float r = length(d), a = atan(d.y, -d.x), R1 = min(uWq.x * (j == 0 ? 0.98 : 0.86), L * 1.02), R0 = R1 * 0.20, p = (a - 0.075) / 1.60; float at = 0.075 + 1.60 * uWp.y, off = (a - at) * r; if (r > R0 && r < R1) { blade = max(blade, smoothstep(0.0075, 0.0045, abs(off))); if (p > 0.0 && p < 1.0 && uWp.x > 0.5) { float c1 = acos(1.0 - 2.0 * p) / 6.2831853, s = min(fract(uWp.z - c1 * uWp.w), fract(uWp.z - (1.0 - c1) * uWp.w)) / max(uWq.y, 0.05); since = min(since, s); smear = max(smear, exp(-s * 5.0) * (0.35 + 0.65 * vn(vec2(r * 90.0, 3.0)))); } } if (r < R1 * 0.62) blade = max(blade, smoothstep(0.0065, 0.0040, abs(off + 0.012 * (1.0 - r / R1)))); }
  return since;
}
#endif
void main() {
  vec3 N = normalize(vN), V = uCam.xyz - vP; float dist = length(V); V /= dist; float z = dot(vP - uCam.xyz, -vec3(uView[0][2], uView[1][2], uView[2][2])); if (dot(N, V) < 0.0) N = -N; vec3 bd = vec3(0.0); float blade = 0.0, smear = 0.0;
#ifdef DRIVE
  float since = wiper(blade, smear); if (uWet.x > 0.02) { float wl = uWet.x * rainAt(vP + N * 0.10); if (wl > 0.0) { wl *= 1.0 - exp(-since * (0.25 + 1.5 * uWet.z)); float ps = dist * 2.0 / (uProj[1][1] * uRes.y); vec3 n = normalize(vLn); bool fl = abs(n.y) > 0.8, sd = abs(n.x) > 0.6; vec3 T0 = normalize(abs(N.y) > 0.95 ? vec3(1, 0, 0) : cross(vec3(0, 1, 0), N)), U0 = cross(N, T0); vec2 q = fl ? vLp.xz : vec2(sd ? vLp.z : vLp.x, vLp.y * (sd ? 1.0 : 1.7)); bd = beads(q, ps, wl); vec3 r = runs(sd ? q + vec2(vLp.y * uWq.z * 0.05, 0.0) : q, ps, wl * (0.35 + 0.65 * uWet.z), uCam.w); if (!fl && r.z > 0.02) bd = r; N = normalize(N + (T0 * bd.x + U0 * bd.y) * 0.8); } }
#else
  if (uWet.x > 0.02) { float ex = rainAt(vP + N * 0.05); if (ex > 0.0) { float ps = dist * 2.0 / (uProj[1][1] * uRes.y), wl = uWet.x * ex; bool fl = N.y > 0.6; vec3 T0 = fl ? vec3(1, 0, 0) : normalize(cross(vec3(0, 1, 0), N)), U0 = fl ? vec3(0, 0, 1) : cross(N, T0); vec2 q = fl ? vP.xz : vec2(dot(vP, T0), dot(vP, U0)); bd = beads(q, ps, wl); if (!fl) { vec3 r = runs(q, ps, wl * (0.35 + 0.65 * uWet.z), uCam.w); if (r.z > 0.02) bd = r; } N = normalize(N + (T0 * bd.x + U0 * bd.y) * 0.8); } }
#endif
  float nv = max(dot(N, V), 1e-3); vec3 R = reflect(-V, N); float w;
  float inGI = giFade(vP); vec3 rad = envSky(R); if (inGI > 0.05) rad = mix(rad, probeRefl(vP, R, 0.02, ignT(gl_FragCoord.xy), w), inGI);
  float F = 0.04 + 0.96 * pow(max(1.0 - nv, 0.0), 5.0); F = F + F * (1.0 - F) * 0.8; // both faces of the pane
  float dust = (1.0 - 0.9 * uWet.x) * vIP.y * (0.35 + 0.65 * fbm2(vP.xz * 4.0 + vIP.w * 30.0)) * (0.25 + 0.75 * sat(N.y)); float sh = shadow1(vP, z); vec3 amb = giIrr(vP, N, V);
  vec3 H = normalize(V + uSun.xyz); float a = 0.0016 + dust * 0.02, sp = min(dGGX(sat(dot(N, H)), a) * vSmith(nv, sat(dot(N, uSun.xyz)), a), 3000.0) * (0.04 + 0.96 * pow(1.0 - sat(dot(V, H)), 5.0)) * PI * sat(dot(N, uSun.xyz)) * sh;
  float T = vCol.a * (1.0 - F) * (1.0 - dust * 0.45); vec3 veil = vec3(0.32, 0.29, 0.24) * dust * 0.40 * (uSunCol.rgb * sat(dot(N, uSun.xyz)) * sh + amb) + vCol.rgb * vCol.rgb * 0.05 * amb; { float lo = smoothstep(0.15, 0.95, -bd.y); veil += amb * bd.z * (0.015 + 0.20 * lo); T *= 1.0 - bd.z * (0.16 + 0.22 * smoothstep(0.1, 0.9, bd.y) + 0.20 * lo); } /* each drop holds an upside-down picture: ground above, sky below */
  veil += amb * smear * 0.035; T *= 1.0 - smear * 0.05; vec3 c = rad * F + uSunCol.rgb * sp + veil; c = mix(c, vec3(0.012) * amb + 0.02 * rad * F, blade); T *= 1.0 - blade; o = vec4(fin(c), T);
}
#endif
