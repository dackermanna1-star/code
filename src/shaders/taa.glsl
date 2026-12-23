#include "common"
#include "fsq"
#ifdef FRAG
in vec2 vUv; out vec4 o; uniform sampler2D tCur, tHist, tNrm, tDepth, tMat; uniform vec4 uOut; uniform float uReset;
vec3 yc(vec3 c) { return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); }
vec3 cy(vec3 c) { float t = c.x - c.z; return vec3(t + c.y, c.x + c.z, t - c.y); }
vec3 tm(vec3 c) { return c / (1.0 + luma(c)); } vec3 itm(vec3 c) { return c / max(1e-3, 1.0 - luma(c)); }
vec4 hist(vec2 uv) { // 5-tap Catmull-Rom; alpha is the sample weight gathered so far
  vec2 p = uv * uOut.xy, c = floor(p - 0.5) + 0.5, f = p - c, w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w12 = w1 + w2, t0 = (c - 1.0) * uOut.zw, t3 = (c + 2.0) * uOut.zw, t12 = (c + w2 / w12) * uOut.zw;
  vec4 mid = textureLod(tHist, t12, 0.0), r = vec4(textureLod(tHist, vec2(t12.x, t0.y), 0.0).rgb, 1.0) * (w12.x * w0.y) + vec4(textureLod(tHist, vec2(t0.x, t12.y), 0.0).rgb, 1.0) * (w0.x * w12.y) + vec4(mid.rgb, 1.0) * (w12.x * w12.y) + vec4(textureLod(tHist, vec2(t3.x, t12.y), 0.0).rgb, 1.0) * (w3.x * w12.y) + vec4(textureLod(tHist, vec2(t12.x, t3.y), 0.0).rgb, 1.0) * (w12.x * w3.y);
  return vec4(r.rgb / r.a, mid.a);
}
void main() {
  vec2 sp = vUv * uRes.xy; ivec2 c = ivec2(floor(sp)), m = ivec2(uRes.xy) - 1; vec2 jo = uJit.xy * uRes.xy; // sample positions carry the jitter offset
  vec3 sum = vec3(0), m1 = vec3(0), m2 = vec3(0), mn = vec3(1e9), mx = vec3(-1e9); float ws = 0.0, wm = 0.0, cd = 2.0; ivec2 cp = c; float sharp = uOut.x > uRes.x * 1.02 ? 2.2 : 2.6;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec2 q = clamp(c + ivec2(x, y), ivec2(0), m); vec3 s = yc(tm(fin(texelFetch(tCur, q, 0).rgb))); vec2 dl = vec2(q) + 0.5 - jo - sp; float w = exp(-dot(dl, dl) * sharp); sum += s * w; ws += w; wm = max(wm, w); m1 += s; m2 += s * s; mn = min(mn, s); mx = max(mx, s); float d = texelFetch(tDepth, q, 0).r; if (d < cd) { cd = d; cp = q; }
  }
  vec3 cur = sum / ws; m1 /= 9.0; vec3 sd = sqrt(max(vec3(0), m2 / 9.0 - m1 * m1)); vec2 vel = texelFetch(tNrm, cp, 0).zw; if (cd >= 1.0) { vec4 pc = uPrevVP * vec4(worldPos(vUv + uJit.xy, 1.0), 1.0); vel = vUv - (pc.xy / pc.w * 0.5 + 0.5); }
  float wf = clamp(wm * 1.15, 0.25, 1.0); vec2 pu = vUv - vel; bool off = pu.x < 0.0 || pu.y < 0.0 || pu.x > 1.0 || pu.y > 1.0; if (off || uReset > 0.5) { o = vec4(itm(cy(cur)), wf); return; }
  vec4 hs = hist(pu); vec3 h = yc(tm(fin(hs.rgb))); float mv = length(vel * uOut.xy); float g = mix(1.35, 0.9, sat(mv * 0.25)), rip = 0.0; if (uWet.z > 0.0) { vec4 wm = texelFetch(tMat, c, 0); rip = int(wm.a * 255.0 + 0.5) == 7 ? wm.b * smoothstep(60.0, 20.0, linZ(cd)) : 0.0; g = mix(g, 0.75, rip); } /* rings on puddles live for a few frames only */ vec3 lo = max(mn, m1 - sd * g), hi = min(mx, m1 + sd * g); vec3 ctr = 0.5 * (hi + lo), ex = 0.5 * (hi - lo) + 1e-5, v = h - ctr, u = abs(v / ex); float k = maxc(u); if (k > 1.0) h = ctr + v / k;
  float W = clamp(hs.a, 0.0, 40.0); if (!(W >= 0.0)) W = 0.0; W = W * (1.0 - 0.85 * smoothstep(1.5, 4.0, k) * sat(mv * 0.5 - 0.1)) + wf; // plain average first, so that ground uncovered by a turn of the head settles within a few frames
  float a = max(mix(0.055 + 0.055 * uWet.z, 0.13, sat(mv * 0.12)) * wf, wf / W); a = max(a, rip * 0.30); o = vec4(itm(cy(mix(h, cur, a))), W);
}
#endif
