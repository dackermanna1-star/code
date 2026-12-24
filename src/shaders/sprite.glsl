#include "common"
#include "airfn"
// Tongues of flame (0), embers and sparks (1), drops (2), small puffs (3)
#ifdef VERT
layout(location = 0) in vec4 iA; layout(location = 1) in vec4 iB; layout(location = 2) in vec4 iC; layout(location = 3) in vec4 iD; // place, half width | speed, height | colour, strength | kind, seed, age 0..1, extra
out vec2 vUv; flat out vec4 vA; flat out vec4 vB; out float vZ;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; float k = iD.x; vec3 P = iA.xyz, m = P - uCam.xyz; float D = length(m); vec3 F = m / max(D, 1e-3), S = normalize(vec3(-F.z, 1e-5, F.x)), U = cross(S, F), W; if (U.y < 0.0) U = -U; vUv = c; vA = iC; vB = iD;
  if (k < 0.5) { vec3 up = normalize(vec3(0.0, 1.0, 0.0) + vec3(iB.x, 0.0, iB.z) * 0.28); vec3 X = normalize(cross(up, F)); up = normalize(mix(up, U, 0.25 * abs(F.y))); W = P + X * c.x * iA.w + up * (c.y * 0.5 + 0.42) * iB.w; }
  else if (k < 2.5) { vec3 v = iB.xyz * iB.w; float l = length(v), w = max(iA.w, D * 0.75 * uRes.w); vA.a *= min(1.0, sq(iA.w / w) * 2.0 + 0.02); vec3 Y = l > w ? v / l : U, X = normalize(cross(Y, F)); W = P + X * c.x * w + Y * c.y * (w + l * 0.5); }
  else { float a = iD.y * 6.28 + iD.z * (iD.y - 0.5) * 2.0; vec2 q = vec2(c.x * cos(a) - c.y * sin(a), c.x * sin(a) + c.y * cos(a)); W = P + (S * q.x + U * q.y) * iA.w; float g = pow(sat(dot(F, uSun.xyz)), 6.0); vA.rgb = iC.rgb * (shIrr(vec3(0, 1, 0)) * 0.95 + uSunCol.rgb * (0.42 + 0.9 * g)); }
  vZ = dot(W - uCam.xyz, -vec3(uView[0][2], uView[1][2], uView[2][2])); gl_Position = uVP * vec4(W, 1.0);
}
#else
in vec2 vUv; flat in vec4 vA; flat in vec4 vB; in float vZ; layout(location = 0) out vec4 o; uniform sampler2D tZ;
void main() {
  float k = vB.x, sd = vB.y, age = vB.z; float z = textureLod(tZ, gl_FragCoord.xy * uRes.zw, 0.0).r, soft;
  if (k < 0.5) { /* a tongue: wide at the foot, licking and torn at the tip */
    float y = vUv.y * 0.5 + 0.5, t = uCam.w * (1.5 + sd), x = vUv.x; vec2 q = vec2(x * 1.3 + sd * 37.0, y * 1.7 - t * 1.9 + sd * 11.0); x += (vn(q * 1.7) - 0.5) * 1.15 * y + (vn(q * 4.3 + 7.0) - 0.5) * 0.45 * y; float w = mix(0.78, 0.10, pow(y, 0.8)) * smoothstep(-0.05, 0.16, y), f = 1.0 - abs(x) / max(w, 1e-3), n = vn(q * vec2(2.3, 1.5) + 3.0) * 0.6 + vn(q * vec2(5.1, 2.9)) * 0.4; f = f * 0.9 + n * 0.75 - 0.42 - y * 0.62 - sq(age) * 0.9; if (f <= 0.0) discard; f = sat(f * 1.7); soft = sat((z - vZ) * 3.5 + 0.25) * smoothstep(0.12, 0.6, vZ); float life = smoothstep(0.0, 0.18, age) * vA.a; float T = f * (1.12 - 0.35 * y); vec3 c = ember(T * 1.05) * 11.0; c = mix(c, vec3(0.10, 0.22, 1.0) * 0.8, 0.35 * smoothstep(0.22, 0.0, y) * (1.0 - f)); float a = f * life * soft; o = vec4(fin(c * vA.rgb * a), 1.0 - 0.42 * a); return; }
  if (k < 1.5) { float r = dot(vUv, vUv); if (r > 1.0) discard; o = vec4(vA.rgb * vA.a * sq(1.0 - r) * smoothstep(0.0, 0.3, z - vZ + 0.25), 1.0); return; }
  float r = length(vUv); if (r > 1.0) discard; if (k < 2.5) { float a = (1.0 - r) * vA.a; if (k > 2.1) { /* a clot of spray, not one big drop */ float t = age * 9.0; a *= smoothstep(0.42, 0.78, vn(vec2(vUv.x * 3.1 + sd * 61.0, vUv.y * 6.0 + sd * 23.0 + t)) * 0.6 + vn(vec2(vUv.x * 7.3 - sd * 17.0, vUv.y * 13.0 + t * 1.7)) * 0.45); } o = vec4((shIrr(vec3(0, 1, 0)) * 0.6 + uSunCol.rgb * 0.18) * vA.rgb * a, 1.0 - a * 0.35); return; }
  float n = vn(vUv * 1.9 + sd * 57.0 + age * 0.6) * 0.6 + vn(vUv * 4.7 - sd * 31.0 - age) * 0.4; float a = vA.a * sq(1.0 - r * r) * smoothstep(0.12, 0.80, n + 0.28 * (1.0 - r)) * sat((z - vZ) * 2.0) * smoothstep(0.12, 0.75, vZ); o = vec4(fin(vA.rgb * a), 1.0 - a);
}
#endif
