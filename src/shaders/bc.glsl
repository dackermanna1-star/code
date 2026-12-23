// BC1 / BC3 block encoder: one RGBA32UI texel holds two BC1 blocks or one BC3 block.
#include "fsq"
#ifdef FRAG
uniform sampler2DArray tS;
#ifdef CHECK // typical difference between an array and its compressed copy, one pixel per layer (mean of eight samples)
out vec4 o; uniform sampler2DArray tC;
uniform float uLast;
void main() { float l = floor(gl_FragCoord.x), e = 0.0; for (int i = 0; i < 8; i++) { vec2 u = fract(vec2(0.37, 0.71) + float(i) * vec2(0.618, 0.382)); vec4 d = abs(textureLod(tS, vec3(u, l), uLast - 2.0) - textureLod(tC, vec3(u, l), uLast - 2.0)); e += max(max(d.r, d.g), max(d.b, d.a)) / 8.0; } o = vec4(e); }
#else
out highp uvec4 o; uniform vec4 uA; // level, layer, first row in the target, 0
#define uAt ivec4(uA)
vec3 enc(vec3 c) { return mix(1.055 * pow(max(c, 1e-6), vec3(1.0 / 2.4)) - 0.055, c * 12.92, lessThan(c, vec3(0.0031308))); }
const vec3 Q = vec3(31, 63, 31); vec3 p[16]; float al[16];
uint pack(vec3 c) { uvec3 q = uvec3(clamp(c, 0.0, 1.0) * Q + 0.5); return (q.r << 11) | (q.g << 5) | q.b; }
vec3 unpack(uint q) { return vec3(q >> 11, (q >> 5) & 63u, q & 31u) / Q; }
void load(ivec2 b) { ivec2 s = textureSize(tS, uAt.x).xy; for (int i = 0; i < 16; i++) { vec4 c = texelFetch(tS, ivec3(min(b * 4 + ivec2(i & 3, i >> 2), s - 1), uAt.y), uAt.x); p[i] = enc(c.rgb); al[i] = c.a; } }
uvec2 colour() {
  vec3 m = vec3(0), lo = vec3(1), hi = vec3(0); for (int i = 0; i < 16; i++) { m += p[i]; lo = min(lo, p[i]); hi = max(hi, p[i]); } m /= 16.0; vec3 d0 = vec3(0), d1 = vec3(0);
  for (int i = 0; i < 16; i++) { vec3 v = p[i] - m; d0 += v * v; d1 += v.xyz * v.yzx; } mat3 C = mat3(d0.x, d1.x, d1.z, d1.x, d0.y, d1.y, d1.z, d1.y, d0.z);
  vec3 a = hi - lo + 1e-4; for (int i = 0; i < 6; i++) { a = C * a; a /= max(max(abs(a.x), abs(a.y)), max(abs(a.z), 1e-9)); } a = dot(a, a) < 1e-6 ? vec3(0.577) : normalize(a);
  float t0 = 9.0, t1 = -9.0; for (int i = 0; i < 16; i++) { float t = dot(p[i] - m, a); t0 = min(t0, t); t1 = max(t1, t); } vec3 A = m + a * t1, B = m + a * t0; uint qa = 0u, qb = 0u, ix = 0u; float best = 1e9;
  for (int k = 0; k < 3; k++) {
    uint x = pack(A), y = pack(B), n = 0u; if (x < y) { uint t = x; x = y; y = t; } vec3 c0 = unpack(x), c1 = unpack(y), c2 = mix(c0, c1, 1.0 / 3.0), c3 = mix(c0, c1, 2.0 / 3.0); float er = 0.0, aa = 0.0, bb = 0.0, ab = 0.0; vec3 ax = vec3(0), bx = vec3(0);
    for (int i = 0; i < 16; i++) { vec3 v = p[i], w0 = v - c0, w1 = v - c1, w2 = v - c2, w3 = v - c3; vec4 e = vec4(dot(w0, w0), dot(w1, w1), dot(w2, w2), dot(w3, w3)); uint j = 0u; float b = e.x, w = 1.0; if (e.y < b) { b = e.y; j = 1u; w = 0.0; } if (e.z < b) { b = e.z; j = 2u; w = 2.0 / 3.0; } if (e.w < b) { b = e.w; j = 3u; w = 1.0 / 3.0; } n |= j << uint(i * 2); er += b; aa += w * w; bb += (1.0 - w) * (1.0 - w); ab += w * (1.0 - w); ax += v * w; bx += v * (1.0 - w); }
    if (er < best) { best = er; qa = x; qb = y; ix = x == y ? 0u : n; } float det = aa * bb - ab * ab; if (abs(det) < 1e-5) break; A = (ax * bb - bx * ab) / det; B = (bx * aa - ax * ab) / det;
  }
  return uvec2(qa | (qb << 16), ix);
}
uvec2 alpha() {
  float lo = 1.0, hi = 0.0; for (int i = 0; i < 16; i++) { lo = min(lo, al[i]); hi = max(hi, al[i]); } uint a0 = uint(hi * 255.0 + 0.5), a1 = uint(lo * 255.0 + 0.5); if (a0 == a1) return uvec2(a0 | (a1 << 8), 0u); float s = 7.0 / (hi - lo); uvec2 r = uvec2(a0 | (a1 << 8), 0u);
  for (int i = 0; i < 16; i++) { int k = int((hi - al[i]) * s + 0.5); uint j = k == 0 ? 0u : k == 7 ? 1u : uint(k + 1); int b = 16 + i * 3; if (b < 32) { r.x |= j << uint(b); if (b > 29) r.y |= j >> uint(32 - b); } else r.y |= j << uint(b - 32); } return r;
}
void main() {
  ivec2 b = ivec2(gl_FragCoord.xy) - ivec2(0, uAt.z);
#ifdef ALPHA
  load(b); o = uvec4(alpha(), colour());
#else
  load(b * ivec2(2, 1)); uvec2 l = colour(); load(b * ivec2(2, 1) + ivec2(1, 0)); o = uvec4(l, colour());
#endif
}
#endif
#endif
