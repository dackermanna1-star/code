// Shared GLSL. Everything is GLSL ES 3.00, highp. Chunks are plain strings joined by the passes.
export const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
precision highp sampler2DShadow; precision highp sampler2DArray; precision highp usampler2D;
#define PI 3.14159265359
#define sat(x) clamp(x, 0.0, 1.0)
float sq(float x) { return x * x; }
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec2 octEnc(vec3 n) {
  n /= abs(n.x) + abs(n.y) + abs(n.z);
  if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
  return n.xy * 0.5 + 0.5;
}
vec3 octDec(vec2 e) {
  e = e * 2.0 - 1.0; vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y)); float t = max(-n.z, 0.0);
  n.xy += vec2(n.x >= 0.0 ? -t : t, n.y >= 0.0 ? -t : t); return normalize(n);
}
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float hash13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float ign(vec2 p, float f) { p += 5.588238 * mod(f, 64.0); return fract(52.9829189 * fract(0.06711056 * p.x + 0.00583715 * p.y)); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y); }
float vnoise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s / 0.9375; }
// emission is stored as a log code next to the albedo it multiplies
float emisDec(float c) { return exp2(c * 10.0) - 1.0; }
float emisEnc(float e) { return log2(1.0 + e) / 10.0; }
`;

// camera reconstruction shared by all full-screen passes
export const CAMERA = /* glsl */ `
uniform vec3 uCam, uRay0, uRayX, uRayY, uFwd; uniform vec4 uProj; // near, far, frame, time
uniform vec4 uRes; // internal size, 1 / size
float linZ(float d) { float n = uProj.x, f = uProj.y; return 2.0 * n * f / (f + n - (d * 2.0 - 1.0) * (f - n)); }
vec3 viewRay(vec2 uv) { return uRay0 + uv.x * uRayX + uv.y * uRayY; }   // per metre of view depth
vec3 worldPos(vec2 uv, float z) { return uCam + viewRay(uv) * z; }
`;

export const GBUF = /* glsl */ `
uniform sampler2D uG0, uG1, uG2; uniform highp sampler2D uDepth;
struct Surf { vec3 alb; float ao; vec3 N; float rough; float metal; float emis; float wet; float sss; float cls; };
Surf readSurf(ivec2 p) {
  vec4 a = texelFetch(uG0, p, 0), b = texelFetch(uG1, p, 0), c = texelFetch(uG2, p, 0); Surf s;
  s.alb = a.rgb * a.rgb; s.ao = a.a; s.N = octDec(b.xy); s.rough = clamp(b.z, 0.03, 1.0); s.cls = floor(b.a * 3.0 + 0.5);
  s.metal = c.r; s.emis = emisDec(c.g); s.wet = c.b; s.sss = c.a; return s;
}
`;

// ---- voxel scene --------------------------------------------------------------------------------
// a = Chebyshev distance (in voxels) to the nearest solid voxel: the cube of that radius is empty, so
// the ray jumps to where it leaves the cube. Exact: no tunnelling through one-voxel walls.
// Empty voxels of the lowest and highest layer carry the colour of the floor and the ceiling there.
export const VOXEL = /* glsl */ `
uniform sampler3D uVox; uniform vec4 uVoxO; uniform vec3 uVoxN;
struct Hit { float t; vec3 n; vec3 alb; };
Hit traceVox(vec3 ro, vec3 rd, float tmax, int steps) {
  Hit h; h.t = -1.0; h.n = vec3(0.0); h.alb = vec3(0.0);
  vec3 p = (ro - uVoxO.xyz) / uVoxO.w; tmax /= uVoxO.w;
  vec3 s = vec3(rd.x < 0.0 ? -1.0 : 1.0, rd.y < 0.0 ? -1.0 : 1.0, rd.z < 0.0 ? -1.0 : 1.0);
  vec3 inv = 1.0 / max(abs(rd), vec3(1e-6)); vec3 pos = step(0.0, s);
  vec3 c = floor(p); float t = 0.0; vec3 n = vec3(0.0);
  for (int i = 0; i < steps; i++) {
    if (c.y < 0.0) { h.t = t * uVoxO.w; h.n = vec3(0.0, 1.0, 0.0); vec3 k = texelFetch(uVox, ivec3(clamp(c.x, 0.0, uVoxN.x - 1.0), 0, clamp(c.z, 0.0, uVoxN.z - 1.0)), 0).rgb; h.alb = k * k; return h; }
    if (c.y >= uVoxN.y) { h.t = t * uVoxO.w; h.n = vec3(0.0, -1.0, 0.0); vec3 k = texelFetch(uVox, ivec3(clamp(c.x, 0.0, uVoxN.x - 1.0), int(uVoxN.y) - 1, clamp(c.z, 0.0, uVoxN.z - 1.0)), 0).rgb; h.alb = k * k; return h; }
    if (c.x < 0.0 || c.z < 0.0 || c.x >= uVoxN.x || c.z >= uVoxN.z) { h.t = t * uVoxO.w; h.n = n; return h; }
    vec4 v = texelFetch(uVox, ivec3(c), 0);
    float r = floor(v.a * 255.0 + 0.5);
    if (r < 0.5) { h.t = t * uVoxO.w; h.n = n; h.alb = v.rgb * v.rgb; return h; }
    vec3 pl = clamp(mix(c - (r - 1.0), c + r, pos), vec3(0.0), uVoxN), tt = (pl - p) * s * inv;
    if (tt.x <= tt.y && tt.x <= tt.z) { t = tt.x; n = vec3(-s.x, 0.0, 0.0); c = floor(p + rd * t); c.x = s.x > 0.0 ? pl.x : pl.x - 1.0; }
    else if (tt.y <= tt.z) { t = tt.y; n = vec3(0.0, -s.y, 0.0); c = floor(p + rd * t); c.y = s.y > 0.0 ? pl.y : pl.y - 1.0; }
    else { t = tt.z; n = vec3(0.0, 0.0, -s.z); c = floor(p + rd * t); c.z = s.z > 0.0 ? pl.z : pl.z - 1.0; }
    if (t > tmax) return h;
  }
  return h;
}
`;

// ---- irradiance probes ----------------------------------------------------------------------------
export const PROBES = /* glsl */ `
uniform sampler2D uIrr, uVis; uniform vec4 uPrO, uPrS, uPrN; // origin; spacing; counts x,y,z + atlas columns
vec2 probeTile(vec3 g) { return vec2(g.x + g.y * uPrN.x, g.z); }
vec3 probePos(vec3 g) { return uPrO.xyz + g * uPrS.xyz; }
vec3 probeIrr(vec3 g, vec3 n) { // atlas tiles are 6x6 texels plus a border
  vec2 uv = (probeTile(g) * 8.0 + 1.0 + octEnc(n) * 6.0) / (vec2(uPrN.x * uPrN.y, uPrN.z) * 8.0); return textureLod(uIrr, uv, 0.0).rgb; }
vec2 probeVis(vec3 g, vec3 d) {
  vec2 uv = (probeTile(g) * 16.0 + 1.0 + octEnc(d) * 14.0) / (vec2(uPrN.x * uPrN.y, uPrN.z) * 16.0); return textureLod(uVis, uv, 0.0).rg; }
vec3 gGloss; // second lookup along the mirror direction, same weights
vec3 sampleGI(vec3 P, vec3 N, vec3 V, vec3 R) {
  vec3 B = P + N * 0.14 + V * 0.10;                                  // bias off the surface
  vec3 f = (B - uPrO.xyz) / uPrS.xyz, b = clamp(floor(f), vec3(0.0), uPrN.xyz - 2.0), a = clamp(f - b, 0.0, 1.0);
  vec3 sum = vec3(0.0), su2 = vec3(0.0); float ws = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 o = vec3(float(i & 1), float((i >> 1) & 1), float((i >> 2) & 1)), g = b + o;
    vec3 pp = probePos(g), tp = pp - P; vec3 tri = mix(1.0 - a, a, o);
    float w = sq(max(0.0001, dot(normalize(tp), N) * 0.5 + 0.5)) + 0.12;
    vec3 bp = B - pp; float d = length(bp); vec2 m = probeVis(g, bp / max(d, 1e-4));
    if (d > m.x) { float var = abs(m.x * m.x - m.y) + 0.002; float ch = var / (var + sq(d - m.x)); w *= max(0.02, ch * ch * ch); }
    w = max(1e-5, w); if (w < 0.2) w *= w * w / 0.04;
    w *= tri.x * tri.y * tri.z + 1e-4;
    sum += sqrt(probeIrr(g, N)) * w; ws += w;
#ifdef GLOSS
    su2 += sqrt(probeIrr(g, R)) * w;
#endif
  }
  sum /= ws; su2 /= ws; gGloss = su2 * su2; return sum * sum;
}
// cheaper: trilinear only, for fog, particles and ray hits far from the camera
vec3 sampleGIFast(vec3 P, vec3 N) {
  vec3 f = (P - uPrO.xyz) / uPrS.xyz, b = clamp(floor(f + 0.5), vec3(0.0), uPrN.xyz - 1.0); return probeIrr(b, N);
}
`;

// ---- lights ---------------------------------------------------------------------------------------
// uLightT rows: 0 pos, range | 1 axis (unit, the way the lamp faces), type | 2 half extents u, v, yaw, source radius |
// 3 static tile, dynamic tile, tan(half fov), -.  uLightC: colour (already flickered), w = on
// type 0 rectangular panel (colour = radiance), 1 omni bulb, 2 cone (colour = intensity)
export const LIGHTS = /* glsl */ `
uniform sampler2D uLightT, uLightC, uPolar; uniform usampler2D uLightG;
uniform vec4 uLightGN;           // cells x, z, cell size, list length
uniform vec4 uDynP[4], uDynC[4]; // muzzle flashes, explosions, fires: pos + range, colour + polar row
struct Lamp { vec3 p; float range; vec3 ax; float type; float hu, hv, yaw, r; vec4 tile; };
Lamp getLamp(int i) { vec4 a = texelFetch(uLightT, ivec2(0, i), 0), b = texelFetch(uLightT, ivec2(1, i), 0), c = texelFetch(uLightT, ivec2(2, i), 0);
  Lamp l; l.p = a.xyz; l.range = a.w; l.ax = b.xyz; l.type = b.w; l.hu = c.x; l.hv = c.y; l.yaw = c.z; l.r = c.w; l.tile = texelFetch(uLightT, ivec2(3, i), 0); return l; }
void lampAxes(Lamp l, out vec3 U, out vec3 V) {
  if (abs(l.ax.y) > 0.9) { U = vec3(cos(l.yaw), 0.0, sin(l.yaw)); V = vec3(-U.z, 0.0, U.x); } else { U = normalize(vec3(-l.ax.z, 0.0, l.ax.x)); V = vec3(0.0, 1.0, 0.0); } }
// how the lamp's own housing shapes its light: a reflector's cone, or a cloth shade open above and below. L points away from it
float lampShape(Lamp l, vec3 L) { return l.type > 1.5 ? smoothstep(l.tile.w - 0.12, l.tile.w + 0.12, dot(L, l.ax)) : l.hu > 0.5 ? mix(0.30, 1.30, smoothstep(0.48, 0.74, abs(L.y))) : 1.0; }
float lampWindow(float d, float range) { float x = d / range; x *= x; return sq(sat(1.0 - x * x)); }
vec3 edgeF(vec3 a, vec3 b) { float x = dot(a, b), y = abs(x), v = 0.8543985 + (0.4965155 + 0.0145206 * y) * y, w = 3.4175940 + (4.1616724 + y) * y, t = v / w;
  return cross(a, b) * (x > 0.0 ? t : 0.5 * inversesqrt(max(1.0 - x * x, 1e-7)) - t); }
// vector form factor of the panel seen from P (length = share of the cosine-weighted hemisphere)
vec3 rectF(vec3 P, Lamp l, vec3 U, vec3 V) {
  vec3 d = l.p - P, u = U * l.hu, v = V * l.hv; vec3 a = normalize(d - u - v), b = normalize(d + u - v), c = normalize(d + u + v), e = normalize(d - u + v);
  vec3 F = edgeF(a, b) + edgeF(b, c) + edgeF(c, e) + edgeF(e, a); return dot(F, d) < 0.0 ? -F : F; }
float horizonF(vec3 F, vec3 N, float wrap) { float l = length(F), z = (dot(F, N) + wrap * l) / (1.0 + wrap); return max((l * l + z) / (l + 1.0), 0.0); }
// one-tap version for fog and bounce rays
float polarHard(float row, vec2 dl, float d, float y, float ly) {
  vec4 c = textureLod(uPolar, vec2(atan(dl.y, dl.x) / (2.0 * PI), (row + 0.5) / float(textureSize(uPolar, 0).y)), 0.0); float inv = 1.0 / max(0.05, d - 0.12);
  if (c.x > inv) return 0.0; if (c.y > inv) { float t = max(c.y * d, 1.0); return ly + (y - ly) / t > c.z ? 0.0 : 1.0; } return 1.0; }
// how much of the lamp is seen past the walls: angular PCF over the polar map of 1 / wall distance
float polarSoft(float row, vec2 dl, float d, float y, float ly, float srcR, float nz, vec3 N) {
  float a = atan(dl.y, dl.x) / (2.0 * PI), v = (row + 0.5) / float(textureSize(uPolar, 0).y), inv = 1.0 / max(0.05, d - 0.05);
  vec2 dir = dl / max(d, 1e-4), nh = abs(N.x) > 0.9 ? vec2(sign(N.x), 0.0) : abs(N.z) > 0.9 ? vec2(0.0, sign(N.z)) : vec2(0.0); float D = -dot(nh, dl); // a wall receiver follows its own plane
  bool pl = D > 0.02; vec2 pr = vec2(-dir.y, dir.x);
#define RECV(o) (pl ? max(dot(dir + pr * ((o) * 2.0 * PI), -nh), 0.0) / D * 1.012 + 0.012 : inv)
  float ds = clamp(srcR * inv * 0.12, 0.002, 0.06);     // search half width in turns
  vec4 c = textureLod(uPolar, vec2(a, v), 0.0); float b1 = textureLod(uPolar, vec2(a - ds, v), 0.0).x, b2 = textureLod(uPolar, vec2(a + ds, v), 0.0).x, vis = 1.0;
  float bl = 0.0; if (c.x > RECV(0.0)) bl = c.x; if (b1 > RECV(-ds)) bl = max(bl, b1); if (b2 > RECV(ds)) bl = max(bl, b2);
  if (bl > 0.0) {
    float w = clamp(srcR * (bl - 1.0 / max(d, 0.05)) * 0.159, 0.0006, 0.07), s = 0.0;
    for (int i = 0; i < 4; i++) { float o = ((float(i) + nz) * 0.5 - 1.0) * w; s += step(textureLod(uPolar, vec2(a + o, v), 0.0).x, RECV(o)); }
    vis = s * 0.25;
  }
  if (c.y > inv && vis > 0.0) { // beyond a doorway: the header cuts the light off
    float t = clamp(c.y * d, 1.0, 40.0), hy = ly + (y - ly) / t, pen = srcR * (1.0 - 1.0 / t) * 0.6 + 0.015; vis *= 1.0 - smoothstep(c.z - pen, c.z + pen, hy);
  }
  return vis;
}
`;
// perspective shadow tiles for everything that is not a full-height wall
export const TILES = /* glsl */ `
uniform highp sampler2D uShA, uShB; uniform vec4 uShN; // tiles per side of atlas a / b, 1/size a, 1/size b
#define NEAR_SH 0.05
#define FAR_SH 14.0
const vec2 PD[12] = vec2[12](vec2(-0.326, -0.406), vec2(-0.840, -0.074), vec2(-0.696, 0.457), vec2(-0.203, 0.621), vec2(0.962, -0.195), vec2(0.473, -0.480), vec2(0.519, 0.767), vec2(0.185, -0.893), vec2(0.507, 0.064), vec2(0.896, 0.412), vec2(-0.322, -0.933), vec2(-0.792, -0.598));
float shFetch(bool dyn, vec2 uv) { return dyn ? textureLod(uShB, uv, 0.0).r : textureLod(uShA, uv, 0.0).r; }
float tileShadow(bool dyn, float tile, vec3 L, vec3 ax, float tanF, float srcR, float nz, vec3 N) {
  vec3 up = abs(ax.y) > 0.9 ? vec3(0.0, 0.0, -1.0) : vec3(0.0, 1.0, 0.0), R = normalize(cross(ax, up)), U = cross(R, ax);
  L += N * (0.01 + 0.012 * length(L)); float z = dot(L, ax); if (z < 0.1) return 1.0;
  vec2 q = vec2(dot(L, R), dot(L, U)) / (z * tanF); if (max(abs(q.x), abs(q.y)) > 0.985) return 1.0;
  float n = dyn ? uShN.y : uShN.x, px = dyn ? uShN.w : uShN.z; vec2 org = vec2(mod(tile, n), floor(tile / n)) / n;
  float K = 2.0 * FAR_SH * NEAR_SH / (FAR_SH - NEAR_SH), A = (FAR_SH + NEAR_SH) / (FAR_SH - NEAR_SH);
  float a = nz * 6.2831853, ca = cos(a), sa = sin(a); mat2 M = mat2(ca, sa, -sa, ca); float lim = 0.99, bias = 0.012 + 0.006 * z;
  float sr = clamp(srcR * 0.45 / (z * tanF), px * n * 3.0, 0.12), bz = 0.0, bn = 0.0;
  for (int i = 0; i < 5; i++) { vec2 uv = org + (clamp(q + M * PD[i * 2] * sr, -lim, lim) * 0.5 + 0.5) / n; float dz = K / (A - (shFetch(dyn, uv) * 2.0 - 1.0)); if (dz < z - bias) { bz += dz; bn += 1.0; } }
  if (bn < 0.5) return 1.0; bz /= bn;
  float rad = clamp(srcR * (z - bz) / bz / (z * tanF), px * n * 1.2, 0.14), s = 0.0;
  for (int i = 0; i < 9; i++) { vec2 uv = org + (clamp(q + M * PD[i] * rad, -lim, lim) * 0.5 + 0.5) / n; s += step(z - bias, K / (A - (shFetch(dyn, uv) * 2.0 - 1.0))); }
  return s / 9.0;
}
`;
export const BRDF = /* glsl */ `
float D_GGX(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
float V_Smith(float nv, float nl, float a) { float a2 = a * a; return 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2) + 1e-5); }
vec3 F_Schlick(vec3 f0, float vh) { return f0 + (1.0 - f0) * pow(1.0 - vh, 5.0); }
vec3 envBRDF(vec3 f0, float rough, float nv) { vec4 r = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04); float a004 = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
  vec2 ab = vec2(-1.04, 1.04) * a004 + r.zw; return f0 * ab.x + ab.y; }
`;

export const FSQ_VERT = /* glsl */ `out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
