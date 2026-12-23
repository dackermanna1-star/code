#include "common"
// Shade under a moving car: darkens the ambient term of the ground inside a box around it
#ifdef VERT
uniform mat4 uBM; uniform vec4 uHx; void main() { int i = gl_VertexID; int f = i / 6, k = i % 6; vec2 q = vec2(k == 1 || k == 2 || k == 4 ? 1.0 : -1.0, k == 2 || k == 4 || k == 5 ? 1.0 : -1.0); float s = (f & 1) == 0 ? 1.0 : -1.0; vec3 p = f < 2 ? vec3(q.x * s, q.y, s) : f < 4 ? vec3(s, q.y, -q.x * s) : vec3(q.x, s, -q.y * s); p = p * vec3(uHx.x + 0.75, 0.5, uHx.y + 0.75) + vec3(0.0, 0.18, 0.0); gl_Position = uVP * uBM * vec4(p, 1.0); }
#else
uniform mat4 uIB; uniform vec4 uHx; uniform sampler2D tDepth, tMat, tNrm; layout(location = 0) out vec4 o;
void main() { ivec2 px = ivec2(gl_FragCoord.xy); float d = texelFetch(tDepth, px, 0).r; if (d >= 1.0) discard; int id = int(texelFetch(tMat, px, 0).a * 255.0 + 0.5); if (id == 3 || id == 4 || id > 8) discard; vec3 P = worldPos(gl_FragCoord.xy * uRes.zw, d), q = (uIB * vec4(P, 1.0)).xyz; if (abs(q.y - 0.18) > 0.5) discard;
  vec3 N = octDec(texelFetch(tNrm, px, 0).xy); vec2 a = abs(q.xz); float cl = uHx.z, w = 0.16 + cl * 1.5, fx = smoothstep(uHx.x + w, uHx.x - w * 1.1, a.x), fz = smoothstep(uHx.y + w, uHx.y - w * 1.1, a.y), k = fx * fz * smoothstep(0.62, 0.05, q.y) * (0.35 + 0.65 * sat(N.y)); o = vec4(0.0, 0.0, 0.0, 1.0 - 0.93 * uHx.w * k * (2.0 - k)); }
#endif
