#include "common"
// Forward pass for car and lamp glass: output = reflection + transmittance * background
uniform vec4 uTint; // rgb veil, a = transmittance
#if defined(DRIVE) || defined(PIECE)
#define CARG
#endif
#ifdef VERT
layout(location = 0) in vec3 aPos; layout(location = 1) in vec2 aNrm; layout(location = 4) in vec4 aCol; layout(location = 5) in vec4 aExt;
out vec3 vP; out vec3 vN; out vec4 vCol; flat out vec4 vIP; out float vH;
#ifdef PIECE
layout(location = 11) in uint aPid; uniform sampler2D tPB, tPT; uniform vec4 uIPar; out vec3 vLp; out vec3 vLn; flat out vec4 vDm;
void main() { // a pane of a damaged car
  vec4 t = texelFetch(tPT, ivec2(int(aPid & 511u), int(aPid >> 9u)), 0); vLn = octDec(aNrm); vLp = aPos; vCol = aCol; vIP = uIPar; vH = aExt.x * 8.0; vDm = vec4(t.yz, t.w - floor(t.w * 0.5 + 1e-4) * 2.0, 0.0); if (t.x < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  int s = int(t.x) * 8; ivec2 b = ivec2(s & 511, s >> 9); vec4 p = vec4(aPos, 1.0), r0 = texelFetch(tPB, b, 0), r1 = texelFetch(tPB, b + ivec2(1, 0), 0), r2 = texelFetch(tPB, b + ivec2(2, 0), 0); vP = vec3(dot(r0, p), dot(r1, p), dot(r2, p)); vN = vec3(dot(r0.xyz, vLn), dot(r1.xyz, vLn), dot(r2.xyz, vLn)); gl_Position = uVP * vec4(vP, 1.0);
}
#elif defined(DRIVE)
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
#ifdef PIECE
uniform vec4 uCk[6]; flat in vec4 vDm;
#endif
#ifdef CARG
in vec3 vLp; in vec3 vLn;
#include "wipefn"
#ifdef CAB
#include "shellfn"
uniform vec4 uDash, uRoofC; // colour of the dashboard and its height in the world; colour of the lining
#endif
#endif
#ifdef PIECE
// cracks in laminated glass: rays that run out from each blow, joined by broken rings, white and crushed in the middle. xy: tilt of the splinters, z: how much is crack
vec3 star(float px) {
  vec3 o = vec3(0.0), n = normalize(vLn), T = normalize(cross(vec3(0.0, 1.0, 0.0), n)), U = cross(n, T); if (vLn.z < 0.15) return o;
  for (int i = 0; i < 6; i++) { float Rr = uCk[i].w; if (Rr <= 0.0) continue; vec3 d = vLp - uCk[i].xyz; vec2 q = vec2(dot(d, T), dot(d, U)); float r = length(q), id = float(i) * 7.3 + Rr * 31.0; if (r > Rr * 1.25) continue;
    float n0 = 13.0 + floor(h12(vec2(id, 1.0)) * 6.0), a = (atan(q.y, q.x) / 6.28318 + 0.5) * n0 + (vn(q * 9.0 + id) - 0.5) * 0.7 * smoothstep(0.0, 0.25, r), k = floor(a), f = fract(a), j = 0.5 + (h12(vec2(k, id)) - 0.5) * 0.7, far = Rr * (0.35 + 0.9 * h12(vec2(k, id + 3.0))), w = 0.0007 + 0.0012 * smoothstep(0.35, 0.0, r / Rr), aa = max(px, 0.0004), l = abs(f - j) * 6.28318 * r / n0;
    float c = (1.0 - smoothstep(w, w + aa, l)) * step(r, far) * sat(w / aa * 1.5 + 0.12); float side = step(j, f) + k; for (int m = 0; m < 5; m++) { float g = float(m), rk = Rr * (0.05 + 0.085 * g + 0.045 * g * g * 0.5) * (0.86 + 0.28 * h12(vec2(side, id + g * 5.0))), e = abs(r - rk * (1.0 + 0.05 * sin(f * 6.28))); c = max(c, (1.0 - smoothstep(w, w + aa, e)) * step(0.22 + 0.13 * g, h12(vec2(side + g * 17.0, id + 11.0))) * sat(w / aa * 1.5 + 0.12)); }
    float z = 1.0 - smoothstep(0.02, 0.045 + 0.05 * Rr, r); c = max(c, z * (0.45 + 0.55 * vn(q * 330.0))); vec2 t = vec2(h12(vec2(side, floor(r / (Rr * 0.16)) + id)), h12(vec2(side + 5.0, floor(r / (Rr * 0.16)) + id))) - 0.5; o.xy += t * (1.0 - smoothstep(Rr * 0.5, Rr, r)) * (0.10 + 0.9 * z); o.z = max(o.z, c); }
  return o;
}
#endif
#ifdef CAB
void main() { // seen from the driver's seat: the pane mirrors the dashboard and the lining, not the sky; drops and blades follow after the temporal filter
  vec3 N = normalize(vN), V = uCam.xyz - vP; float dist = length(V); V /= dist; float z = dot(vP - uCam.xyz, -vec3(uView[0][2], uView[1][2], uView[2][2])); if (dot(N, V) < 0.0) N = -N; bool ws = vLn.z > 0.2 && vLp.z > uWs.w - 0.12; float nv = max(dot(N, V), 1e-3), F = 0.04 + 0.96 * pow(max(1.0 - nv, 0.0), 5.0); F += F * (1.0 - F) * 0.8;
  vec3 R = reflect(-V, N), up = giIrr(vP + vec3(0.0, 0.3, 0.0), vec3(0, 1, 0), V), rad = uRoofC.rgb * up * 0.10; if (R.y < -0.02) { vec3 Q = vP + R * min((uDash.w - vP.y) / R.y, 3.0); float s = luma(uSunCol.rgb) > 1e-4 ? shadow1(Q, z) : 0.0; rad = uDash.rgb * (up * 0.38 + uSunCol.rgb * sat(uSun.y) * s); }
  float sh = shadow1(vP - N * 0.02, z), dust = vIP.y * (0.35 + 0.65 * fbm2(vLp.xy * 5.0 + vIP.w * 30.0)) * (ws ? 1.0 : 0.7) * (1.0 - 0.9 * uWet.x), fw = sat(dot(-V, uSun.xyz)); vec3 veil = uSunCol.rgb * sh * dust * (0.0045 + 0.030 * pow(fw, 6.0) + 0.25 * pow(fw, 60.0)) + up * dust * 0.006;
  float T = max(vCol.a, ws ? 0.90 : vLp.z > uQB.w ? 0.80 : 0.50) * (1.0 - F) * (1.0 - 0.10 * dust);
#ifdef PIECE
  { vec3 k = star(dist * 2.0 / (uProj[1][1] * uRes.y)); veil += k.z * (up * 0.055 + uSunCol.rgb * sh * (0.012 + 0.10 * pow(fw, 4.0))) + rad * length(k.xy) * 0.25; T *= 1.0 - 0.72 * k.z; float so = smoothstep(0.02, 0.7, vDm.x) * (0.6 + 0.4 * fbm2(vLp.xy * 7.0)); T *= 1.0 - 0.95 * so; veil *= 1.0 - 0.8 * so; }
#endif
  if (ws && vLp.y > uWs.z - 0.055) { float k = smoothstep(uWs.z - 0.055, uWs.z, vLp.y); T *= mix(1.0, 0.62, k); } /* shade band along the top */ vec3 tn = mix(vec3(1.0), vec3(0.955, 1.0, 0.972), ws ? 0.5 : 1.0); o = vec4(fin(rad * F + veil * tn), T);
}
#else
void main() {
  vec3 N = normalize(vN), V = uCam.xyz - vP; float dist = length(V); V /= dist; float z = dot(vP - uCam.xyz, -vec3(uView[0][2], uView[1][2], uView[2][2])); if (dot(N, V) < 0.0) N = -N; vec3 bd = vec3(0.0); float blade = 0.0, smear = 0.0;
#ifdef CARG
  float since = wiper(blade, smear); if (uWet.x > 0.02) { float wl = uWet.x * rainAt(vP + N * 0.10); if (wl > 0.0) { wl *= 1.0 - exp(-since * (0.25 + 1.5 * uWet.z)); float ps = dist * 2.0 / (uProj[1][1] * uRes.y); vec3 n = normalize(vLn); bool fl = abs(n.y) > 0.8, sd = abs(n.x) > 0.6; vec3 T0 = normalize(abs(N.y) > 0.95 ? vec3(1, 0, 0) : cross(vec3(0, 1, 0), N)), U0 = cross(N, T0); vec2 q = fl ? vLp.xz : vec2(sd ? vLp.z : vLp.x, vLp.y * (sd ? 1.0 : 1.7)); bd = beads(q, ps, wl); vec3 r = runs(sd ? q + vec2(vLp.y * uWq.z * 0.05, 0.0) : q, ps, wl * (0.35 + 0.65 * uWet.z), uCam.w); if (!fl && r.z > 0.02) bd = r; N = normalize(N + (T0 * bd.x + U0 * bd.y) * 0.8); } }
#else
  if (uWet.x > 0.02) { float ex = rainAt(vP + N * 0.05); if (ex > 0.0) { float ps = dist * 2.0 / (uProj[1][1] * uRes.y), wl = uWet.x * ex; bool fl = N.y > 0.6; vec3 T0 = fl ? vec3(1, 0, 0) : normalize(cross(vec3(0, 1, 0), N)), U0 = fl ? vec3(0, 0, 1) : cross(N, T0); vec2 q = fl ? vP.xz : vec2(dot(vP, T0), dot(vP, U0)); bd = beads(q, ps, wl); if (!fl) { vec3 r = runs(q, ps, wl * (0.35 + 0.65 * uWet.z), uCam.w); if (r.z > 0.02) bd = r; } N = normalize(N + (T0 * bd.x + U0 * bd.y) * 0.8); } }
#endif
#ifdef PIECE
  vec3 ck = star(dist * 2.0 / (uProj[1][1] * uRes.y)); { vec3 A = normalize(abs(N.y) > 0.95 ? vec3(1, 0, 0) : cross(vec3(0, 1, 0), N)); N = normalize(N + (A * ck.x + cross(N, A) * ck.y) * 0.35); }
#endif
  float nv = max(dot(N, V), 1e-3); vec3 R = reflect(-V, N); float w;
  float inGI = giFade(vP); vec3 rad = envSky(R); if (inGI > 0.05) rad = mix(rad, probeRefl(vP, R, 0.02, ignT(gl_FragCoord.xy), w), inGI);
  float F = 0.04 + 0.96 * pow(max(1.0 - nv, 0.0), 5.0); F = F + F * (1.0 - F) * 0.8; // both faces of the pane
  float dust = (1.0 - 0.9 * uWet.x) * vIP.y * (0.35 + 0.65 * fbm2(vP.xz * 4.0 + vIP.w * 30.0)) * (0.25 + 0.75 * sat(N.y)); float sh = shadow1(vP, z); vec3 amb = giIrr(vP, N, V);
  vec3 H = normalize(V + uSun.xyz); float a = 0.0016 + dust * 0.02, sp = min(dGGX(sat(dot(N, H)), a) * vSmith(nv, sat(dot(N, uSun.xyz)), a), 3000.0) * (0.04 + 0.96 * pow(1.0 - sat(dot(V, H)), 5.0)) * PI * sat(dot(N, uSun.xyz)) * sh;
  float T = vCol.a * (1.0 - F) * (1.0 - dust * 0.45); vec3 veil = vec3(0.32, 0.29, 0.24) * dust * 0.40 * (uSunCol.rgb * sat(dot(N, uSun.xyz)) * sh + amb) + vCol.rgb * vCol.rgb * 0.05 * amb; { float lo = smoothstep(0.15, 0.95, -bd.y); veil += amb * bd.z * (0.015 + 0.20 * lo); T *= 1.0 - bd.z * (0.16 + 0.22 * smoothstep(0.1, 0.9, bd.y) + 0.20 * lo); } /* each drop holds an upside-down picture: ground above, sky below */
#ifdef PIECE
  { veil += ck.z * (amb * 0.16 + uSunCol.rgb * sh * 0.05 * (0.3 + 0.7 * sat(dot(N, uSun.xyz)))); T *= 1.0 - 0.75 * ck.z; float so = smoothstep(0.02, 0.7, vDm.x) * (0.6 + 0.4 * fbm2(vLp.xy * 7.0 + vLp.z)); T *= 1.0 - 0.95 * so; rad *= 1.0 - 0.7 * so; }
#endif
  veil += amb * smear * 0.035; T *= 1.0 - smear * 0.05; vec3 c = rad * F + uSunCol.rgb * sp + veil; c = mix(c, vec3(0.012) * amb + 0.02 * rad * F, blade); T *= 1.0 - blade; o = vec4(fin(c), T);
}
#endif
#endif
