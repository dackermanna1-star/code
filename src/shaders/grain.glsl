// Surfaces inside a car as tiling height fields: normal, tone and gloss of leather, plastic, cloth, carpet, lining, wood, perforated leather.
#include "fsq"
#ifdef FRAG
precision highp float; in vec2 vUv; out vec4 o; uniform int uL;
float h1(vec2 p, vec2 m) { p = mod(p, m); vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h2(vec2 p, vec2 m) { return vec2(h1(p, m), h1(p + 57.0 * m, m * 200.0 + 0.0) * 0.0 + h1(mod(p, m) + 19.7, vec2(1e5))); }
float vn(vec2 p, vec2 m) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i, m), h1(i + vec2(1, 0), m), f.x), mix(h1(i + vec2(0, 1), m), h1(i + vec2(1, 1), m), f.x), f.y); }
float fb(vec2 p, vec2 m) { return vn(p, m) * 0.5 + vn(p * 2.0, m * 2.0) * 0.25 + vn(p * 4.0, m * 4.0) * 0.125 + 0.0625; }
vec2 cell(vec2 p, vec2 m) { vec2 i = floor(p), f = p - i; float a = 9.0, b = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), c = g + 0.15 + 0.7 * h2(i + g, m) - f; float d = dot(c, c); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return sqrt(vec2(a, b)); }
// x height, y tone (0.5 neutral), z gloss factor (0.5 neutral)
vec3 mat(vec2 u) {
  if (uL == 0 || uL == 7) { vec2 w = u + 0.010 * vec2(fb(u * 8.0, vec2(8.0)), fb(u * 8.0 + 3.0, vec2(8.0))); vec2 c = cell(w * 44.0, vec2(44.0)), c2 = cell(w * 90.0 + 0.5, vec2(90.0)); float k = smoothstep(0.02, 0.30, c.y - c.x), k2 = smoothstep(0.0, 0.35, c2.y - c2.x), wr = fb(u * vec2(6.0, 14.0), vec2(6.0, 14.0)); float h = 0.62 * k + 0.22 * k2 + 0.35 * wr; vec3 r = vec3(h, 0.40 + 0.12 * k + 0.06 * (wr - 0.5), 0.56 - 0.10 * k); if (uL == 7) { vec2 q = u * 20.0; q.x += 0.5 * mod(floor(q.y), 2.0); float d = length(fract(q) - 0.5), e = smoothstep(0.14, 0.19, d); r = mix(vec3(-1.4, 0.06, 0.9), r, e); } return r; }
  if (uL == 1) { vec2 c = cell(u * 64.0, vec2(64.0)); float k = smoothstep(0.0, 0.42, c.y - c.x), n = vn(u * 200.0, vec2(200.0)); return vec3(0.75 * k + 0.12 * n, 0.44 + 0.08 * k, 0.55 - 0.07 * k); }
  if (uL == 2) { float n = vn(u * 128.0, vec2(128.0)) * 0.6 + vn(u * 256.0, vec2(256.0)) * 0.4; return vec3(0.30 * n, 0.48 + 0.04 * n, 0.5); }
  if (uL == 3) { vec2 q = u * 48.0; vec2 i = floor(q), f = fract(q) - 0.5; float o = mod(i.x + i.y, 2.0), t = o > 0.5 ? f.x : f.y, s = o > 0.5 ? f.y : f.x; float h = cos(t * 2.9) * (0.72 + 0.28 * cos(s * 3.1)), y = h1(o > 0.5 ? vec2(3.0, i.y) : vec2(i.x, 7.0), vec2(48.0)), z = h1(i, vec2(48.0)), fr = vn(u * 256.0, vec2(256.0)); return vec3(1.1 * h + 0.3 * fr, 0.30 + 0.20 * h + 0.10 * (y - 0.5) + 0.10 * (z - 0.5) + 0.05 * fr, 0.5); }
  if (uL == 4) { vec2 c = cell(u * 56.0, vec2(56.0)); float t = 1.0 - smoothstep(0.0, 0.62, c.x), n = vn(u * 170.0, vec2(170.0)), l = fb(u * 5.0, vec2(5.0)); return vec3(1.6 * t + 0.8 * n, 0.24 + 0.30 * t * (0.6 + 0.8 * n) + 0.16 * (l - 0.5), 0.5); }
  if (uL == 5) { vec2 q = u * 70.0; q.x += 0.5 * mod(floor(q.y), 2.0); vec2 f = fract(q) - 0.5; float d = 1.0 - smoothstep(0.12, 0.52, length(f)), n = vn(u * 200.0, vec2(200.0)); return vec3(0.42 * d + 0.35 * n, 0.42 + 0.09 * d + 0.05 * n, 0.5); }
  float w = fb(u * vec2(2.0, 5.0), vec2(2.0, 5.0)), w2 = fb(u * vec2(3.0, 24.0) + w * 0.0, vec2(3.0, 24.0)), r = sin((u.y * 9.0 + 0.55 * sin(u.x * 6.2831853) + w * 1.8) * 6.2831853) * 0.5 + 0.5, p = smoothstep(0.62, 0.9, vn(u * vec2(24.0, 220.0), vec2(24.0, 220.0))); float t = 0.24 + 0.34 * r * (0.5 + w2) + 0.18 * (w2 - 0.5) - 0.12 * p; return vec3(0.0, t, 0.5);
}
void main() { vec2 e = vec2(1.0 / 512.0, 0.0); vec3 m = mat(vUv); float s = uL == 4 ? 1.6 : uL == 3 ? 1.5 : uL == 2 ? 0.55 : 1.0, dx = mat(vUv + e.xy).x - mat(vUv - e.xy).x, dy = mat(vUv + e.yx).x - mat(vUv - e.yx).x; vec3 n = normalize(vec3(-dx * s, -dy * s, 1.0)); o = vec4(n.xy * 0.5 + 0.5, m.y, m.z); }
#endif
