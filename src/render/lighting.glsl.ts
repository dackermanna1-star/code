import { PNX, PNY, PNZ, PROBE, WORLD_MIN } from '../shared/grid';

const v3 = (a: readonly number[]): string => `vec3(${a.map((x) => x.toFixed(4)).join(', ')})`;

/** Diffuse global illumination from the probe lattice. */
export const GI = /* glsl */ `
/** rgb: mean radiance x validity, a: validity */
uniform sampler3D uProbeA;
/** xyz: mean light direction x validity (length = directionality), w: sky visibility x validity */
uniform sampler3D uProbeB;
uniform vec3 uAmbientFloor;
vec3 probeUv(vec3 p) { return (p - ${v3(WORLD_MIN)}) / ${v3([PNX * PROBE, PNY * PROBE, PNZ * PROBE])}; }
/** Irradiance / pi for a surface from L0 + luminance direction (Geomerics-style reconstruction). */
vec3 shIrradiance(vec3 L0, vec3 V, vec3 n) {
  float l = min(length(V), 0.98); vec3 d = V / max(l, 1e-4);
  float q = 0.5 * (1.0 + dot(n, d)), p = 1.0 + 2.0 * l, a = (1.0 - l) / (1.0 + l);
  return L0 * (a + (1.0 - a) * (p + 1.0) * pow(q, p));
}
struct Probe { vec3 L0; vec3 V; float sky; float valid; };
Probe probeAt(sampler3D A, sampler3D B, vec3 p) {
  vec3 uv = probeUv(p); vec4 a = textureLod(A, uv, 0.0), b = textureLod(B, uv, 0.0); float w = max(a.a, 1e-3);
  return Probe(a.rgb / w, b.xyz / w, saturate(b.w / w), a.a);
}
`;

/** Sun shadow maps with contact-hardening penumbrae and stained-glass transmission. */
export const SUN = /* glsl */ `
uniform sampler2D uSh0, uSh1, uSh2, uGlassMap;
uniform mat4 uSunVP0, uSunVP1, uSunVP2;
/** Per cascade: world size of the map, depth range, 1/resolution, reach */
uniform vec4 uSunInfo[3];
uniform float uSunSoft;
/** rgb: product of all panes crossed, a: depth of the first one */
vec3 glassTint(vec3 c) { vec4 g = textureLod(uGlassMap, c.xy, 0.0); return c.z > g.a + 0.0012 ? g.rgb : vec3(1.0); }
vec3 sunNdc(mat4 m, vec3 p) { return (m * vec4(p, 1.0)).xyz * 0.5 + 0.5; }
float pcss(sampler2D sh, vec3 c, vec4 info, float noise, float ndl, int taps) {
  float phi = noise * 6.2832, texel = info.z, bias = (0.012 + 1.6 * info.x * texel * (1.0 - ndl)) / info.y;
  // Average blocker distance decides the penumbra.
  float search = clamp(0.35 * uSunSoft / info.x, 2.0 * texel, 0.02), sum = 0.0, cnt = 0.0;
  for (int i = 0; i < 7; i++) { float r = sqrt((float(i) + 0.5) / 7.0), a = float(i) * 2.39996 + phi; float d = textureLod(sh, c.xy + vec2(cos(a), sin(a)) * r * search, 0.0).r; if (d < c.z - bias) { sum += d; cnt += 1.0; } }
  if (cnt < 0.5) return 1.0;
  float gap = (c.z - sum / cnt) * info.y, w = clamp(gap * 0.016 * uSunSoft / info.x, 1.1 * texel, search * 1.4), lit = 0.0;
  bias += w * info.x * 0.35 / info.y;
  for (int i = 0; i < taps; i++) { float r = sqrt((float(i) + noise) / float(taps)), a = float(i) * 2.39996 + phi; lit += step(c.z - bias, textureLod(sh, c.xy + vec2(cos(a), sin(a)) * r * w, 0.0).r); }
  return lit / float(taps);
}
/** Coloured sunlight reaching p. */
vec3 sunLight(vec3 p, vec3 n, float noise, int taps) {
  float ndl = dot(n, uSunDir);
  if (ndl <= 0.0 || uSunColor.r + uSunColor.g <= 0.0) return vec3(0.0);
  float d = distance(p, uCam) * (1.0 + (noise - 0.5) * 0.16); vec3 q = p + n * (0.015 + 0.03 * (1.0 - ndl)); float s;
  vec3 c = sunNdc(uSunVP2, q);
  if (any(greaterThan(abs(c.xy - 0.5), vec2(0.5)))) return uSunColor;
  vec3 tint = glassTint(c);
  if (d < uSunInfo[0].w) s = pcss(uSh0, sunNdc(uSunVP0, q), uSunInfo[0], noise, ndl, taps);
  else if (d < uSunInfo[1].w) s = pcss(uSh1, sunNdc(uSunVP1, q), uSunInfo[1], noise, ndl, taps);
  else s = pcss(uSh2, c, uSunInfo[2], noise, ndl, taps);
  return uSunColor * s * tint;
}
/** One-tap version for volumetrics and particles. */
vec3 sunFast(vec3 p) {
  vec3 c = sunNdc(uSunVP2, p);
  if (any(greaterThan(abs(c.xy - 0.5), vec2(0.5)))) return uSunColor;
  vec3 m = sunNdc(uSunVP1, p); bool inMid = all(lessThan(abs(m.xy - 0.5), vec2(0.49)));
  float s = inMid ? step(m.z - 0.0006, textureLod(uSh1, m.xy, 0.0).r) : step(c.z - 0.0008, textureLod(uSh2, c.xy, 0.0).r);
  return s > 0.0 ? uSunColor * glassTint(c) : vec3(0.0);
}
`;

/** Point lights: torches, candles, fires, explosions. */
export const LIGHTS = /* glsl */ `
#define MAX_LIGHTS 64
/** 3 texels per light: position + radius, colour + shadow layer, source size + bounce fill */
uniform sampler2D uLightTex;
/** Which lights touch each screen tile (two 32-bit masks). */
uniform highp usampler2D uTileTex;
/** Octahedral variance shadow maps traced through the voxel castle. */
uniform sampler2DArray uLightShadow;
uniform vec4 uTile; // tiles x, tiles y, 1/tile px, count
/** v runs from the light to the point, like the rays the map was traced with. */
float lightShadow(vec3 v, float dist, float radius, float layer) {
  if (layer < -0.5) return 1.0;
  vec2 e = octEnc(v) * 0.5 + 0.5;
  vec2 m = textureLod(uLightShadow, vec3(e * (62.0 / 64.0) + 1.0 / 64.0, layer), 0.0).rg; float t = dist / radius;
  if (t <= m.x + 0.02) return 1.0;
  float var = max(m.y - m.x * m.x, 0.0004), k = t - m.x;
  return smoothstep(0.25, 1.0, var / (var + k * k));
}
struct Light { vec3 pos; float radius; vec3 color; float layer; float size; float fill; };
Light getLight(int i) { vec4 a = texelFetch(uLightTex, ivec2(0, i), 0), b = texelFetch(uLightTex, ivec2(1, i), 0), c = texelFetch(uLightTex, ivec2(2, i), 0); return Light(a.xyz, a.w, b.rgb, b.w, c.x, c.y); }
float falloff(float d2, float radius, float size) { float w = saturate(1.0 - sq(d2 / (radius * radius))); return w * w / (d2 + size * size); }
`;

export const BLACKBODY = /* glsl */ `
/** Radiance colour of glowing matter, heat 0..1 ~ 700..1700 K, already in scene units. */
vec3 glow(float h) { float t = saturate(h); return vec3(1.0, 0.18 + 0.42 * t * t, 0.02 + 0.2 * t * t * t) * (t * t * t * 22.0 + t * t * 3.0); }
`;
