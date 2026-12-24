#include "common"
// Crumbs, splinters, shards, flakes: one irregular eight-sided stone that every instance squeezes into its own shape
#ifdef VERT
layout(location = 6) in vec4 iA; layout(location = 7) in vec4 iB; layout(location = 8) in vec4 iC; layout(location = 9) in vec4 iD; layout(location = 10) in vec3 iE; // place, seed | turn | half sizes, kind | colour, char | speed
out vec3 vP; out vec4 vC, vQ; flat out vec4 vK; flat out vec3 vT; out vec3 vL; uniform float uFar;
vec3 rot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  const vec3 O[6] = vec3[6](vec3(1, 0, 0), vec3(0, 1, 0), vec3(0, 0, 1), vec3(-1, 0, 0), vec3(0, -1, 0), vec3(0, 0, -1)); const int T[24] = int[24](0, 1, 2, 1, 3, 2, 3, 4, 2, 4, 0, 2, 1, 0, 5, 3, 1, 5, 4, 3, 5, 0, 4, 5); int id = T[gl_VertexID % 24]; float s = iA.w, k = iC.w; vec3 j = vec3(h12(vec2(s * 91.7, float(id) + 0.5)), h12(vec2(s * 37.1, float(id) + 7.5)), h12(vec2(s * 53.3, float(id) + 13.5))) - 0.5;
  float D = length(iA.xyz - uCam.xyz), big = max(iC.x, iC.z); if (D > uFar || D > big * uRes.y * 3.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 p = O[id] + j * (k > 2.5 && k < 3.5 ? vec3(0.9, 0.25, 0.9) : vec3(0.75, 0.6, 0.75)); if (k > 3.5 && k < 4.5) p.y += (p.x * p.x - 0.4) * 1.5; /* curled flake */ vec3 l = p * iC.xyz, W = iA.xyz + rot(iB, l); vP = W; vL = l; vK = vec4(k, s, iD.w, 0.0); vT = iD.rgb; vC = uVPnj * vec4(W, 1.0); vQ = uPrevVP * vec4(W - iE, 1.0); gl_Position = uVP * vec4(W, 1.0);
}
#else
#include "gbuf"
in vec3 vP; in vec4 vC, vQ; flat in vec4 vK; flat in vec3 vT; in vec3 vL;
void main() {
  vec3 N = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(N, vP - uCam.xyz) > 0.0) N = -N; float k = vK.x, n = vn(vL.xz * 260.0 + vK.y * 91.0) * 0.6 + vn(vL.zy * 700.0) * 0.4; vec3 a = vT * (0.72 + 0.5 * n); float r = 0.92; int id = 1; if (k < 0.5) r = 0.95; else if (k < 1.5) { a = vT * (0.75 + 0.5 * vn(vec2(vL.x * 20.0, vL.z * 900.0) + vK.y * 7.0)); r = 0.8; } else if (k < 2.5) { float g = pow(1.0 - abs(dot(N, normalize(uCam.xyz - vP))), 2.0); a = mix(vec3(0.030, 0.050, 0.042), vec3(0.30, 0.40, 0.36), 0.25 + 0.5 * g); r = 0.06; id = 4; } else if (k < 3.5) r = 0.7;
  float c = vK.z; a = mix(a, vec3(0.022) * (0.6 + 0.8 * n), sat(c * 1.5 - 0.5 * n)); vec3 em = vec3(0.0); if (c > 1.0) em = vec3(1.0, 0.24, 0.03) * sq(c - 1.0) * 9.0 * (0.4 + n); if (uWet.x > 0.0 && id != 4) { a *= mix(1.0, 0.62, uWet.x); r = mix(r, 0.35, uWet.x * 0.7); } writeG(a, 0.92, N, velocity(vC, vQ), r, 0.0, 0.0, id, em);
}
#endif
