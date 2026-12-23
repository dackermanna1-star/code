#include "common"
// The panes as the driver sees them, drawn over the finished frame so that the temporal filter cannot smear single drops:
// every drop is a small lens that shows the street upside down, wipers clear their arcs, blades pass.
#ifdef VERT
layout(location = 0) in vec3 aPos; layout(location = 1) in vec2 aNrm; uniform mat4 uPM[8]; out vec3 vP; out vec3 vN; out vec3 vLp; out vec3 vLn;
void main() { vP = (uPM[0] * vec4(aPos, 1.0)).xyz; vLn = octDec(aNrm); vN = mat3(uPM[0]) * vLn; vLp = aPos; gl_Position = uVPnj * vec4(vP, 1.0); }
#else
in vec3 vP; in vec3 vN; in vec3 vLp; in vec3 vLn;
#include "dropfn"
#include "rainfn"
#include "wipefn"
layout(location = 0) out vec4 o; uniform sampler2D tHist, tDepth; uniform vec4 uOutS; uniform vec4 uAmb;
vec3 hits(vec2 p, float t, float dens) { // fresh impacts: a drop spreads and shrinks back within a tenth of a second
  vec3 r = vec3(0.0); for (int i = 0; i < 2; i++) { float s = i == 0 ? 0.045 : 0.030; vec2 q = p / s + float(i) * 5.7, c = floor(q); float h = h12(c + float(i) * 3.0), tt = t * (3.0 + 2.5 * h) + h * 9.0, n = floor(tt), u = tt - n; vec2 g = h22(c + n * 3.7); if (h12(g * 71.0 + c) > dens) continue; vec2 d = (fract(q) - 0.5 - (g - 0.5) * 0.6) * s; float R = 0.0065 * (0.35 + 0.65 * g.y) * (u < 0.12 ? u / 0.12 : 1.0 - 0.45 * smoothstep(0.12, 0.5, u)), l = length(d) / R; if (l < 1.0) r = vec3(d / R * mix(0.4, 1.0, l), (1.0 - smoothstep(0.8, 1.0, l)) * (1.0 - smoothstep(0.75, 1.0, u))); } return r;
}
void main() {
  vec2 uv = gl_FragCoord.xy * uOutS.zw; float d = texelFetch(tDepth, ivec2(uv * uRes.xy), 0).r; vec3 V = uCam.xyz - vP; float dist = length(V); V /= dist; float z = linZ(gl_FragCoord.z); if (linZ(d) < z - 0.012 - z * 0.01) discard;
  vec3 N = normalize(vN); if (dot(N, V) < 0.0) N = -N; float blade, smear, since = wiper(blade, smear); vec3 n = normalize(vLn); bool ws = n.z > 0.2 && vLp.z > uWs.w - 0.12, sd = abs(n.x) > 0.6; float ps = dist * 2.0 / (uProj[1][1] * uOutS.y), sp = uWq.z, ex = uWet.x > 0.01 ? rainAt(vP - N * 0.12) : 0.0;
  vec2 q = vec2(sd ? vLp.z * sign(vLp.x) : vLp.x, vLp.y * (sd ? 1.0 : 1.0 / max(sqrt(1.0 - n.y * n.y), 0.35))); vec3 bd = vec3(0.0); float cov = 0.0; vec2 off = vec2(0.0);
  if (ex > 0.0) {
    float fresh = 1.0 - exp(-since * (0.30 + 1.6 * uWet.z)), wl = uWet.x * ex * fresh; bd = beads(q, ps, wl); float up = ws ? smoothstep(9.0, 16.0, sp) : 0.0; vec2 rq = sd ? q + vec2(vLp.y * sp * 0.05 * -sign(vLp.x), 0.0) : up > 0.5 ? vec2(q.x, -q.y) : q; vec3 r = runs(rq, ps, wl * (0.30 + 0.70 * uWet.z), uCam.w * (1.0 + 0.10 * sp)); if (up > 0.5) r.y = -r.y; if (r.z > 0.02) bd = r; if (uWet.z > 0.02 && (ws || n.y > 0.3)) { vec3 h = hits(q, uCam.w, uWet.z * ex * (0.35 + 0.03 * sp)); if (h.z > 0.02) bd = h; }
    float film = ws ? smear * 0.35 : 0.0; off += film * vec2(vn(q * vec2(260.0, 14.0)) - 0.5, vn(q * vec2(240.0, 16.0) + 9.0) - 0.5) * 0.012;
  }
  float l = length(bd.xy), k = bd.z; vec2 asp = vec2(uOutS.y / uOutS.x, 1.0); vec3 c = vec3(0.0);
  if (k > 0.003) { /* inside a drop the picture is turned upside down and squeezed */ vec2 lens = -bd.xy * asp * (0.055 + 0.15 * sq(min(l, 1.0))); vec2 u = clamp(uv + lens, vec2(0.002), vec2(0.998)); c = textureLod(tHist, u, 0.0).rgb; float edge = smoothstep(0.62, 1.0, l); c *= 1.0 - 0.62 * edge; c += uAmb.rgb * 0.30 * smoothstep(0.35, 0.95, bd.y) * (1.0 - edge) * 0.35; /* sky glint on the upper rim */ cov = k; }
  if (cov < 0.999 && dot(off, off) > 0.0) { c = mix(textureLod(tHist, clamp(uv + off, vec2(0.002), vec2(0.998)), 0.0).rgb * 0.97 + uAmb.rgb * 0.012 * smear, c, cov); cov = 1.0; }
  if (blade > 0.0) { c = mix(c, uAmb.rgb * 0.010, blade); cov = mix(cov, 1.0, blade); } if (cov < 0.004) discard; o = vec4(fin(c) * cov, 1.0 - cov);
}
#endif
