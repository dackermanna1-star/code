#include "common"
#include "airfn"
#ifdef VERT
#if MODE == 1
layout(location = 0) in vec4 iA; layout(location = 1) in vec4 iB; layout(location = 2) in vec4 iC; layout(location = 3) in float iZ; // cell position, radius | push, expansion | soot, dust, heat, fuel | slice
out vec3 vC; flat out vec4 vA; flat out vec4 vB; flat out vec4 vD;
void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; vec2 c = clamp(iA.xy + q * iA.w, vec2(0.0), uGd.xy); vC = vec3(c, iZ + 0.5); vA = iA; vB = iB; vD = iC; gl_Position = vec4((tileOf(iZ) * uGd.xy + c) * uTl.zw * 2.0 - 1.0, 0.0, 1.0); }
#else
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }
#endif
#else
uniform highp sampler3D tN; uniform float uDt;
ivec3 here() { ivec2 p = ivec2(gl_FragCoord.xy), n = ivec2(uGd.xy), t = p / n; return ivec3(p - t * n, t.y * int(uTl.x) + t.x); }
#if MODE == 0 // carry everything along, then heat rises, wind pushes, fuel burns, dust sinks
layout(location = 0) out vec4 oV; layout(location = 1) out vec4 oD; uniform sampler2D tV, tD, tO, tVc, tDc; uniform vec4 uShift, uW, uDis; uniform int uPar; // cells the box has moved | wind, buoyancy | fading of soot, dust; rain
void main() {
  ivec3 i = here(); vec3 c = vec3(i) + 0.5; if (i.z >= int(uGd.z) || cel(tO, i).r > 0.5) { oV = vec4(0.0); oD = vec4(0.0); return; } float k = uDt / uGd.w; vec3 s = c + uShift.xyz; vec3 v0 = smp(tV, s).xyz, m = smp(tV, s - 0.5 * k * v0).xyz, b = s - k * m; float in1 = inBox(b);
  vec4 v = smp(tV, b), d = smp(tD, b); float gone = 1.0 / (1.0 + max(v.w, 0.0) * uDt); d.y = mix(d.y, smp(tD, b + vec3(0.0, uDis.w * k, 0.0)).y, 0.8); d *= gone; float hy = c.y * uGd.w; vec3 W = uW.xyz * pow(sat(hy / 9.0 + 0.04), 0.35); if (uPar > 0 && in1 < 1.0) { vec3 e = (uOg.xyz + (b - uShift.xyz) * uGd.w - uG[5].xyz) / uG[3].w; v = mix(smpC(tVc, e), v, in1); d = mix(smpC(tDc, e) * inBoxG(e, uG[3].xyz), d, in1); } else { d *= in1; v.xyz = mix(W, v.xyz, in1); }
  vec3 P = uOg.xyz + c * uGd.w; vec3 n = texture(tN, P * 0.043 + vec3(0.0, -uOg.w * 0.05, uOg.w * 0.021)).xyz - 0.5, n2 = texture(tN, P * 0.13 + vec3(uOg.w * 0.06, -uOg.w * 0.11, 0.0)).yzx - 0.5; float T = d.z;
  float burn = min(d.w, uDt * 4.2 * d.w + uDt * 0.05) * smoothstep(0.10, 0.22, T + d.w * 0.02); d.w -= burn; d.w *= exp(-uDt * 0.4); T += burn * 1.15; d.x += burn * 1.25; float ex = burn * 1.6 / max(uDt, 1e-3);
  T = max(0.0, T - uDt * (0.35 * T + 1.7 * T * T + 0.02)); v.y += uDt * (uW.w * T - 0.35 * d.x - 0.9 * d.y); v.xyz += (W - v.xyz) * (1.0 - exp(-uDt * 0.22)); v.xyz += (n * 1.0 + n2 * 1.5) * uDt * (26.0 * T + 1.6 * min(d.x + d.y, 2.0) + 0.7 * length(v.xyz)); float sp = length(v.xyz); v.xyz *= exp(-uDt * 0.12) / (1.0 + uDt * 0.24 * max(sp - 1.5, 0.0)); sp = length(v.xyz); if (sp > 45.0) v.xyz *= 45.0 / sp;
  d.x *= exp(-uDt * uDis.x); d.y *= exp(-uDt * uDis.y); d.z = T; d.xyw = max(d.xyw - 2e-5, vec3(0.0)); oV = vec4(v.xyz, ex); oD = min(d, vec4(24.0, 24.0, 2.6, 30.0)); if (!(dot(oD, vec4(1.0)) < 1e3) || !(dot(oV, oV) < 1e6)) { oV = vec4(0.0); oD = vec4(0.0); }
}
#elif MODE == 1 // things that blow, smoke, burn or shed dust
in vec3 vC; flat in vec4 vA; flat in vec4 vB; flat in vec4 vD; layout(location = 0) out vec4 oV; layout(location = 1) out vec4 oD;
void main() { float r = length(vC - vA.xyz) / vA.w; if (r >= 1.0) discard; float w = sq(1.0 - r * r) * (0.35 + 1.3 * texture(tN, (uOg.xyz / uGd.w + vC) * 0.17 + vA.xyz * 0.31 + uOg.w).x); oV = vB * w; oD = vD * w; }
#elif MODE == 2 // divergence; solid cells are marked
layout(location = 0) out vec4 o; uniform sampler2D tV, tO, tP;
void main() { ivec3 i = here(); if (i.z >= int(uGd.z) || cel(tO, i).r > 0.5) { o = vec4(0.0, 1e3, 0.0, 1.0); return; } vec4 c = cel(tV, i); float d = cel(tV, i + ivec3(1, 0, 0)).x - cel(tV, i - ivec3(1, 0, 0)).x + cel(tV, i + ivec3(0, 1, 0)).y - (i.y == 0 ? 0.0 : cel(tV, i - ivec3(0, 1, 0)).y) + cel(tV, i + ivec3(0, 0, 1)).z - cel(tV, i - ivec3(0, 0, 1)).z; o = vec4(cel(tP, i).x * 0.92, 0.5 * d - c.w * uGd.w, 0.0, 1.0); if (cel(tP, i).y > 500.0) o.x = 0.0; }
#elif MODE == 3 // pressure
layout(location = 0) out vec4 o; uniform sampler2D tP; ivec3 I, N; float C;
float at(ivec3 d) { ivec3 q = I + d; if (q.y < 0) return C; if (any(lessThan(q.xz, ivec2(0))) || any(greaterThanEqual(q, N))) return 0.0; vec2 p = cel(tP, q).xy; return p.y > 500.0 ? C : p.x; }
void main() { I = here(); N = ivec3(uGd.xyz); vec2 c = cel(tP, I).xy; if (c.y > 500.0) { o = vec4(c, 0.0, 1.0); return; } C = c.x; float s = at(ivec3(1, 0, 0)) + at(ivec3(-1, 0, 0)) + at(ivec3(0, 1, 0)) + at(ivec3(0, -1, 0)) + at(ivec3(0, 0, 1)) + at(ivec3(0, 0, -1)); o = vec4((s - c.y) / 6.0, c.y, 0.0, 1.0); }
#elif MODE == 4 // take the pressure gradient out; nothing blows through walls
layout(location = 0) out vec4 o; uniform sampler2D tV, tP; ivec3 I, N; float C;
vec2 at(ivec3 d) { ivec3 q = I + d; if (q.y < 0) return vec2(C, 1e3); if (any(lessThan(q.xz, ivec2(0))) || any(greaterThanEqual(q, N))) return vec2(0.0); vec2 p = cel(tP, q).xy; return p.y > 500.0 ? vec2(C, 1e3) : p; }
void main() { I = here(); N = ivec3(uGd.xyz); vec2 c = cel(tP, I).xy; if (c.y > 500.0) { o = vec4(0.0); return; } C = c.x; vec2 a = at(ivec3(-1, 0, 0)), b = at(ivec3(1, 0, 0)), d = at(ivec3(0, -1, 0)), e = at(ivec3(0, 1, 0)), f = at(ivec3(0, 0, -1)), g = at(ivec3(0, 0, 1)); vec3 v = cel(tV, I).xyz - 0.5 * vec3(b.x - a.x, e.x - d.x, g.x - f.x); if (a.y > 500.0) v.x = max(v.x, 0.0); if (b.y > 500.0) v.x = min(v.x, 0.0); if (d.y > 500.0) v.y = max(v.y, 0.0); if (e.y > 500.0) v.y = min(v.y, 0.0); if (f.y > 500.0) v.z = max(v.z, 0.0); if (g.y > 500.0) v.z = min(v.z, 0.0); o = vec4(v, cel(tV, I).w); }
#else // how much sun and sky reaches every cell, and how far the glow of the fire carries
layout(location = 0) out vec4 o; uniform sampler2D tD, tL, tO; uniform vec4 uShift;
float ext(vec3 c) { vec2 d = smp(tD, c).xy; return d.x + d.y * 0.8; }
void main() {
  ivec3 i = here(); vec3 c = vec3(i) + 0.5, s = uSun.xyz; float od = 0.0, t = 0.9, l = 1.0; for (int k = 0; k < 7; k++) { vec3 q = c + s * t; if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, uGd.xyz))) break; od += ext(q) * l; l *= 1.45; t += l; } float up = 0.0; up = ext(c + vec3(0, 1.5, 0)) * 1.8 + ext(c + vec3(1.2, 4.0, 0.6)) * 3.0 + ext(c + vec3(-1.5, 8.5, -1.0)) * 5.0;
  vec4 p = smp(tL, c + uShift.xyz); float g = 0.0; vec3 b = c + uShift.xyz; g += smp(tL, b + vec3(1.6, 0, 0)).z + smp(tL, b - vec3(1.6, 0, 0)).z + smp(tL, b + vec3(0, 1.6, 0)).z + smp(tL, b - vec3(0, 1.6, 0)).z + smp(tL, b + vec3(0, 0, 1.6)).z + smp(tL, b - vec3(0, 0, 1.6)).z; vec4 d = smp(tD, c); float e = d.z * d.z * d.z * 2.6; g = mix(g / 6.0 * 0.90, p.z, 0.2) + e * 0.35; g *= exp(-0.10 * (d.x + d.y)); o = vec4(mix(p.x, exp(-od * uGd.w * 0.62), 0.4), mix(p.y, exp(-up * uGd.w * 0.38), 0.3), min(g, 60.0), 1.0); if (!(o.z < 1e3)) o = vec4(1.0, 1.0, 0.0, 1.0);
}
#endif
#endif
