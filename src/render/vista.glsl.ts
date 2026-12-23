import { HEAD } from './glsl';
import { layer } from '../shared/layers';
import { GBUF_OUT, SURFACE } from './surface.glsl';

/** Shared by everything outside the tower. */
export const TOWN = /* glsl */ `
uniform sampler2D tTownSun; uniform mat4 uTownVP; uniform sampler3D uNoise;
/** Share of lit windows, strength of lamps, height of the sea, darkness 0..1. */
uniform vec4 uTown;
float sunTap(vec2 uv, float z) { return textureLod(tTownSun, uv, 0.0).r < z ? 0.0 : 1.0; }
/** Is this point of the town in the sun? */
float sunVis(vec3 p, vec3 n) {
  vec3 q = (uTownVP * vec4(p + n * 0.9 + uSunDir * 0.7, 1.0)).xyz * 0.5 + 0.5;
  if (any(lessThan(q, vec3(0.002))) || any(greaterThan(q, vec3(0.998)))) return 1.0;
  float a = ign(gl_FragCoord.xy) * 6.283; vec2 o = vec2(cos(a), sin(a)) / 2048.0;
  return (sunTap(q.xy + o, q.z) + sunTap(q.xy - o, q.z) + sunTap(q.xy + vec2(-o.y, o.x) * 0.6, q.z) + sunTap(q.xy + vec2(o.y, -o.x) * 0.6, q.z)) * 0.25;
}
/** Bright things at night write their light, everything else how much sun it gets. */
void town(vec3 c, float metal, vec3 n, float rough, float ao, float sun, vec3 light, vec2 motion) {
  float l = max(light.r, max(light.g, light.b));
  if (l > 0.004) writeG(light / l, 0.0, n, rough, 1.0, min(sqrt(l), 1.0), CLASS_LAMP, motion);
  else writeG(c, metal, n, rough, ao, sun, CLASS_FAR, motion);
}`;

const SHADOW_MAIN = (p: string): string => `gl_Position = uTownVP * vec4(${p}, 1.0);`;
const VSHEAD = `${HEAD}\nuniform mat4 uTownVP; uniform vec4 uTown;`;
export const DEPTH_FS = /* glsl */ `
precision highp float; out vec4 o; void main() { o = vec4(gl_FragCoord.z, 0.0, 0.0, 1.0); }`;

// ------------------------------------------------------------------ land and water
export const LAND_VS = /* glsl */ `
${VSHEAD}
in vec3 position; out vec3 vW;
void main() { vW = vec3(position.x, uTown.z, position.z); gl_Position = uViewProj * vec4(vW, 1.0); }`;
export const LAND_FS = /* glsl */ `
${HEAD}
${GBUF_OUT}
${TOWN}
uniform sampler2D tNearC, tNearM, tWideC, tWideM, tSkyline;
uniform vec3 uNearAt, uWideAt; // corner x, corner z, 1 / size
uniform float uMain;
in vec3 vW;
float shoreAt(float x) { return -150.0 + 7.0 * sin(x / 310.0 + 1.0) + 3.0 * sin(x / 97.0); }
void main() {
  vec3 ray = normalize(vW - uCam); float L = (uTown.z - uCam.y) / ray.y; vec3 p = uCam + ray * L; vec2 q = p.xz;
  vec2 nu = (q - uNearAt.xy) * uNearAt.z, wu = (q - uWideAt.xy) * uWideAt.z, e = abs(nu - 0.5);
  float near = smoothstep(0.5, 0.485, max(e.x, e.y)), foot = L * uTan.y * 2.0 * uRes.w, slant = foot / max(-ray.y, 0.02);
  vec3 c = mix(texture(tWideC, wu).rgb, texture(tNearC, nu).rgb, near), m = mix(texture(tWideM, wu).rgb, texture(tNearM, nu).rgb, near);
  vec3 g1 = textureLod(uNoise, vec3(q * 0.013, 0.31), 0.0).rgb, g2 = textureLod(uNoise, vec3(q * 0.11, 0.77), 0.0).rgb;
  float land = smoothstep(0.42, 0.58, m.r), night = uTown.w;
  float sun = sunVis(p, vec3(0.0, 1.0, 0.0));
  if (land > ign(gl_FragCoord.xy) * 0.98 + 0.01) {
    c *= (0.86 + 0.28 * g1.r) * mix(1.0, 0.8 + 0.4 * g2.g, saturate(1.5 - foot));
    float d = q.y - shoreAt(q.x), rough = 0.92, tide = 3.0 + 2.5 * sin(uTime * 0.42 + g1.g * 9.0);
    if (d < 40.0) { float wet = smoothstep(tide + 5.0, tide, d); c *= 1.0 - 0.38 * wet; rough = mix(rough, 0.2, wet); }
    vec3 lamp = m.g > 0.5 ? vec3(0.1, 0.75, 0.85) * 0.5 * smoothstep(0.3, 0.7, night) : c * vec3(1.0, 0.68, 0.36) * sq(m.b) * 2.6 * smoothstep(0.45, 0.9, night);
    if (m.g > 0.5) rough = 0.12;
    town(c, 0.0, normalize(vec3((g2.rg - 0.5) * 0.12, 1.0).xzy), rough, 1.0, sun, lamp * night * uTown.y, vec2(0.0)); return;
  }
  // Water. Ripples too small to see become roughness instead.
  float d = shoreAt(q.x) - q.y; bool ocean = q.y < 100.0; float t = uTime, calm = ocean ? 1.0 : 0.62;
  vec2 s = vec2(0.0); float lost = 0.0;
  for (int i = 0; i < 4; i++) {
    float f = i == 0 ? 0.011 : i == 1 ? 0.034 : i == 2 ? 0.11 : 0.37, k = saturate(1.6 - slant * f * 5.0), a = i == 0 ? 0.05 : i == 1 ? 0.085 : i == 2 ? 0.11 : 0.12;
    vec2 u = q * f * (ocean ? vec2(0.55, 1.0) : vec2(1.0, 0.8)) + (ocean ? vec2(0.02, 0.09) : vec2(-0.05, -0.04)) * t * sqrt(f) * 1.6;
    if (k > 0.0) s += (textureLod(uNoise, vec3(u, t * 0.021 + float(i) * 0.37), 0.0).rg - 0.5) * 2.0 * a * k * calm; lost += sq(a * calm) * (1.0 - k * k) * 0.5;
  }
  // Swell running up the beach, breaking on the bar and washing out.
  float foam = 0.0;
  if (ocean && d < 420.0 && q.x < 1330.0) {
    float ph = d * 0.075 + t * 0.34 + g1.r * 2.2 + 0.6 * sin(q.x * 0.011), w = fract(ph), id = floor(ph), break_ = smoothstep(95.0, 30.0, d + 26.0 * (hash11(id) - 0.5) + 20.0 * sin(q.x * 0.02 + id * 2.1));
    s.y += 0.16 * cos(w * 6.283) * smoothstep(420.0, 60.0, d);
    foam = smoothstep(0.62, 0.98, w) * break_ * smoothstep(0.25, 0.6, g2.r + 0.25 * break_) + smoothstep(0.0, 0.5, w) * smoothstep(0.75, 0.25, w) * break_ * smoothstep(0.55, 0.75, g2.g) * 0.7;
    foam = max(foam, smoothstep(9.0, 1.0, d + 4.0 * sin(t * 0.42 + g1.g * 9.0)) * smoothstep(0.35, 0.6, g2.r + 0.1));
    foam *= mix(0.75, 1.0, saturate(2.0 - slant));
  }
  // White horses far out.
  if (ocean) foam = max(foam, smoothstep(0.8, 0.86, textureLod(uNoise, vec3(q * vec2(0.021, 0.05) + vec2(0.0, t * 0.03), t * 0.03), 0.0).r) * 0.5 * saturate(2.4 - slant * 0.4));
  // Sea grass, sand banks and drifting cloud shade.
  vec3 g3 = textureLod(uNoise, vec3(q * vec2(0.0021, 0.0034), 0.13), 0.0).rgb; float shallow = ocean ? smoothstep(900.0, 60.0, d) : 0.6;
  c *= mix(1.0, 0.62 + 0.76 * smoothstep(0.3, 0.7, g3.r * 0.65 + g1.r * 0.35), 0.35 + 0.35 * shallow); c = mix(c, vec3(0.86, 0.9, 0.9), saturate(foam));
  sun = mix(1.0, sun, 0.42);
  vec3 n = normalize(vec3(-s.x, 1.0, -s.y)); float rough = mix(sqrt(sqrt(0.0016 + 2.0 * lost)), 0.8, saturate(foam)), ao = 1.0; vec3 light = vec3(0.0);
  // The skyline stands on its head in the bay.
  if (q.y > 300.0 && ray.z > 0.02) {
    vec3 r = reflect(ray, normalize(vec3(-s.x * 0.3, 1.0, -s.y * 0.3))); float far = (uMain - q.y) / max(r.z, 0.05), x = q.x + r.x * far, y = r.y * far;
    float in_ = 0.0;
    for (int k = -2; k <= 2; k++) {
      float h = textureLod(tSkyline, vec2((x + float(k) * 9.0 - uWideAt.x) * uWideAt.z, 0.5), 0.0).r * 320.0;
      in_ += 0.2 * smoothstep(h * 1.3 + 4.0, h * 0.4, y) * step(2.0, h);
    }
    ao = mix(1.0, 0.62, in_ * smoothstep(0.75, 0.2, night));
    float lit = smoothstep(0.1, 0.45, night);
    if (lit > 0.0) {
      float k = x / 17.0, f = fract(k), col = mix(hash11(floor(k)), hash11(floor(k) + 1.0), f * f * (3.0 - 2.0 * f)), tint = hash11(floor(x / 70.0) + 3.0);
      light = mix(vec3(1.0, 0.66, 0.36), tint > 0.9 ? vec3(1.0, 0.4, 0.62) : vec3(0.62, 0.8, 1.0), smoothstep(0.72, 0.8, tint)) * in_ * col * col * 0.3 * lit * night * uTown.y * pow(1.0 - saturate(-ray.y), 5.0);
    }
  }
  town(c, 0.0, n, rough, ao, sun, light, vec2(0.0));
}`;

// ------------------------------------------------------------------ houses
export const BLOCK_VS = /* glsl */ `
${VSHEAD}
in vec4 aRing; /* angle in quarter turns, corner x, corner z, top */ in vec2 aCap; /* corner number, roof */
in vec4 i0; /* centre x, foot y, centre z, turn */ in vec4 i1; /* width, height, depth, corner radius */ in vec4 i2; /* colour, style */ in float i3; /* seed */
#ifndef SHADOW
out vec3 vW, vN; out vec3 vF; /* along the wall, height, on the roof */ out vec2 vR; flat out vec4 vS, vD; flat out vec3 vZ;
#endif
void main() {
  vec2 h = i1.xz * 0.5; float r = min(i1.w, min(h.x, h.y) - 0.1), a = aRing.x * 0.5 * PI, c = cos(i0.w), s = sin(i0.w); vec2 n = vec2(cos(a), sin(a));
  vec2 l = aRing.yz * (h - r) + n * r; vec3 p = vec3(l.x, i1.y * aRing.w, l.y);
  vec3 w = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z) + vec3(i0.x, i0.y + uTown.z, i0.z);
#ifdef SHADOW
  ${SHADOW_MAIN('w')}
#else
  float k = aCap.x, arc = r * 0.5 * PI, W = i1.x - 2.0 * r, D = i1.z - 2.0 * r;
  float base = k < 0.5 ? 0.0 : k < 1.5 ? W : k < 2.5 ? W + D : k < 3.5 ? 2.0 * W + D : 2.0 * (W + D);
  vec3 nn = aCap.y > 0.5 ? vec3(0.0, 1.0, 0.0) : vec3(n.x, 0.0, n.y);
  vN = vec3(c * nn.x + s * nn.z, nn.y, -s * nn.x + c * nn.z); vF = vec3(base + aRing.x * arc, p.y, aCap.y); vR = l; vS = i2; vD = vec4(i1.xyz, i3); vZ = i0.xyz; vW = w;
  gl_Position = uViewProj * vec4(w, 1.0);
#endif
}`;
export const FACADE = /* glsl */ `
uniform vec4 uLit; // colour of evening light behind glass, share of curtains
vec3 windowLight(vec2 cell, float seed, vec2 foot) {
  // Far away several windows fall into one pixel; they are gathered into larger ones.
  vec2 q = exp2(ceil(log2(max(vec2(1.0), foot * 1.2)))); cell = floor(cell / q); float a = hash21(cell * vec2(1.13, 2.71) + seed * 71.3), b = hash21(cell.yx * 3.17 + seed * 23.9), f = hash21(vec2(cell.y, seed * 97.0));
  float share = uTown.x * (0.55 + 0.9 * f), on = smoothstep(share, share - 0.02, a) + 0.0, few = min(1.0, q.x * q.y - 1.0); on = mix(on, share * (0.35 + 1.5 * b), few * 0.6);
  return mix(vec3(1.0, 0.66, 0.34), b > 0.84 ? vec3(0.62, 0.8, 1.0) : vec3(1.0, 0.8, 0.58), step(0.55, b)) * on * (0.1 + 0.9 * b * b * b);
}
/** One storey behind a balcony: what the eye meets there, seen through the opening. */
void loggia(inout vec3 c, inout float rough, inout float ao, inout float sun, inout float metal, inout vec3 light, vec3 wall, float u, float y, float fl, float deep, float pane, vec3 dir, float sn, float seed, vec2 cell, vec2 foot) {
  float top = fl - 0.3, t = deep / max(dir.z, 0.12), y2 = y + dir.y * t, u2 = u + dir.x * t; light = vec3(0.0); metal = 0.0;
  if (y2 < 0.0) { float k = saturate(-y / dir.y / max(t, 0.01)); c = wall * 0.62; rough = 0.8; ao = mix(0.85, 0.5, k); float z = k * deep; sun *= sn > 0.02 ? step(z * uSunDir.y / sn, top) : 0.0; return; }
  if (y2 > top) { c = wall; ao = 0.42; rough = 0.9; sun = 0.0; light = vec3(1.0, 0.75, 0.5) * uTown.x * 0.05 * uTown.w; return; }
  float g = abs(fract(u2 / pane) - 0.5) * pane, w = fwidth(u2 / pane) * pane, frame = smoothstep(pane * 0.5 - 0.05 - w, pane * 0.5 - 0.05, g) * saturate(0.6 / (w + 0.3)); float h = hash21(floor(vec2(u2 / pane, cell.y)) + seed * 37.0);
  c = mix(vec3(0.05, 0.065, 0.075), vec3(0.72, 0.68, 0.6), step(1.0 - uLit.w, h) * 0.55); c = mix(c, vec3(0.7), frame * 0.6); rough = mix(0.08, 0.6, frame); metal = 0.35 * (1.0 - frame); ao = 0.62;
  sun *= sn > 0.02 ? step(y2 + deep * uSunDir.y / sn, top) : 0.0;
  light = windowLight(vec2(floor(u2 / pane), cell.y), seed, vec2(foot.x / pane, foot.y / fl)) * (1.0 - frame);
}
`;
export const BLOCK_FS = /* glsl */ `
${HEAD}
${GBUF_OUT}
${TOWN}
${FACADE}
in vec3 vW, vN; in vec3 vF; in vec2 vR; flat in vec4 vS, vD; flat in vec3 vZ;
void main() {
  vec3 n = normalize(vN), ray = vW - uCam; float L = length(ray); ray /= L; float foot = L * uTan.y * 2.0 * uRes.w, seed = vD.w; int st = int(vS.a + 0.5); vec3 wall = vS.rgb, c = wall, light = vec3(0.0);
  float rough = 0.85, ao = 1.0, metal = 0.0, sun = sunVis(vW, n), grime = textureLod(uNoise, vec3(vF.x * 0.05, vF.y * 0.03, seed * 7.0), 0.0).r; vec2 f2 = vec2(foot / max(-dot(ray, n), 0.1), foot);
  if (vF.z > 0.5) {
    // Roof: parapet, gravel or decking, plant and pools.
    vec2 q = vR, e = vD.xz * 0.5 - abs(q); float edge = min(e.x, e.y); vec3 k = textureLod(uNoise, vec3(q * 0.21, seed), 0.0).rgb;
    c = mix(vec3(0.62, 0.61, 0.58), vec3(0.42, 0.42, 0.41), step(0.6, fract(seed * 7.7))) * (0.8 + 0.4 * k.r); if (st == 4 && fract(seed * 5.3) > 0.45) c = vec3(0.5, 0.24, 0.15) * (0.75 + 0.5 * k.g) * (0.85 + 0.15 * step(0.5, fract(q.x * 1.6)));
    vec2 id = floor(q / 4.6); float h = hash21(id + seed * 91.0); vec2 b = abs(fract(q / 4.6) - 0.5) * 4.6;
    if (edge > 2.5 && h > 0.72 && st != 4) { float in_ = step(max(b.x - 0.4 * h, b.y), 1.0); c = mix(c, vec3(0.3), 0.5 * step(max(b.x - 0.4 * h, b.y), 1.35)); c = mix(c, vec3(0.7, 0.71, 0.72) * (0.75 + 0.25 * step(0.5, fract(b.x * 2.0))), in_); }
    if (edge < 0.5) c = wall * 0.95;
    if ((st == 1 || st == 0) && vD.y > 26.0 && fract(seed * 13.1) > 0.62) { vec2 o = abs(q - vD.xz * vec2(0.18, 0.1)) - vD.xz * vec2(0.17, 0.12); float s = max(o.x, o.y); c = mix(c, vec3(0.75, 0.66, 0.52), step(s, 1.6)); if (s < 0.0) { c = vec3(0.12, 0.55, 0.6); rough = 0.15; light = vec3(0.1, 0.7, 0.85) * 0.5 * uTown.w; } }
    town(c, 0.0, n, rough, ao, sun, light * uTown.y, vec2(0.0)); return;
  }
  vec3 T = vec3(-n.z, 0.0, n.x), dir = vec3(dot(ray, T), ray.y, -dot(ray, n)); float sn = dot(uSunDir, n);
  float fl = st == 0 ? 3.7 : st == 2 ? 3.4 : st == 3 ? 3.6 : st == 5 ? 2.9 : 3.1; fl = vD.y / max(1.0, floor(vD.y / fl + 0.5));
  float u = vF.x, v = vF.y, fi = floor(v / fl), y = v - fi * fl, rest = vD.y - v, thin = saturate(1.4 - f2.y / fl * 1.6); vec2 cell = vec2(floor(u / 3.0), fi + floor(vZ.y));
  if (st == 0) {
    float pane = 1.5 + floor(fract(seed * 3.3) * 3.0) * 0.4, id = floor(u / pane), gx = abs(fract(u / pane) - 0.5) * pane, h = hash21(vec2(id, fi) + seed * 53.0), band = smoothstep(0.75, 0.7, y) * thin;
    float mull = smoothstep(pane * 0.5 - 0.06 - f2.x, pane * 0.5 - 0.05, gx) * saturate(0.5 / (f2.x + 0.25));
    c = wall * mix(0.85, 1.1, band) * (0.85 + 0.3 * h * thin); metal = 0.72; rough = 0.07 + 0.12 * band; c = mix(c, vec3(0.6), mull * 0.45); rough = mix(rough, 0.4, mull);
    if (h > 0.8 && y > 0.75) { c = mix(c, vec3(0.55, 0.53, 0.5), 0.55 * thin); metal *= 0.5; }
    n = normalize(n + (vec3(hash21(vec2(id, fi) + 3.1), hash21(vec2(fi, id) + 7.7), hash21(vec2(id, fi) + 11.3)) - 0.5) * 0.02 * thin);
    light = windowLight(vec2(id, cell.y), seed, vec2(f2.x / pane, f2.y / fl)) * (1.0 - band) * (1.0 - mull);
  } else if (st == 1) {
    float bay = 6.4 + 2.0 * fract(seed * 9.1), bu = fract(u / bay) * bay, solid = fract(seed * 17.0) > 0.5 ? step(bay * 0.72, bu) : 0.0;
    vec3 slab = wall * (0.9 + 0.12 * grime);
    if (solid > 0.5) { c = slab; float g = step(abs(bu - bay * 0.86), 0.55) * step(abs(y - 1.75), 0.75) * thin; c = mix(c, vec3(0.08, 0.1, 0.12), g); rough = mix(rough, 0.1, g); light = windowLight(vec2(floor(u / bay) + 0.3, cell.y), seed + 0.2, f2 / vec2(bay, fl)) * g; }
    else if (y > fl - 0.3 && thin > 0.05) c = slab;
    else { loggia(c, rough, ao, sun, metal, light, slab, u, y, fl, 1.7, 1.45, dir, sn, seed, cell, f2); if (y < 1.1) { float k = fract(seed * 29.0) > 0.35 ? 0.3 : 0.92; c = mix(c, k > 0.5 ? slab : vec3(0.55, 0.68, 0.7), k); if (k > 0.5) { ao = 1.0; rough = 0.8; metal = 0.0; sun = sunVis(vW, n); light *= 0.0; } } }
    c = mix(slab * 0.62, c, 0.25 + 0.75 * saturate(thin * 1.5));
  } else {
    // Plaster walls with windows: art deco, offices, villas, ships.
    float bay = st == 3 ? 2.6 : st == 5 ? 3.0 : 2.9 + 0.8 * fract(seed * 9.1), bu = abs(fract(u / bay) - 0.5) * bay, wide = st == 3 ? 0.95 : st == 5 ? 1.05 : st == 4 ? 1.0 : mix(0.65, 1.15, step(0.5, fract(seed * 6.7))), lo = st == 4 ? 0.3 : 1.0, hi = fl - (st == 3 ? 0.55 : 0.75);
    vec2 d = vec2(bu - wide, abs(y - (lo + hi) * 0.5) - (hi - lo) * 0.5); float w = smoothstep(f2.x * 0.6 + 0.02, -f2.x * 0.6 - 0.02, d.x) * smoothstep(f2.y * 0.6 + 0.02, -f2.y * 0.6 - 0.02, d.y);
    c = wall * (0.88 + 0.18 * grime); float sill = step(0.0, d.y) * step(d.y, 0.22) * step(d.x, 0.35) * thin;
    if (st == 2) { c *= mix(1.0, 1.1, sill); if (fract(seed * 4.7) > 0.5) c = mix(c, vec3(0.92), 0.7 * smoothstep(0.0, 0.1, y - (fl - 0.45)) * thin); if (rest < 0.9) c = mix(c, vec3(0.93), 0.75); }
    if (st == 5) { c = mix(c, vec3(0.12, 0.2, 0.36), step(v, 5.0) * step(vZ.y, 1.0)); }
    float shade_ = sn > 0.02 ? step(hi - y, 0.35 * uSunDir.y / sn) : 0.0;
    c = mix(c, vec3(0.06, 0.08, 0.095) * (0.7 + 0.8 * hash21(vec2(floor(u / bay), fi) + seed * 11.0)), w * 0.92); rough = mix(rough, 0.1, w); metal = 0.3 * w; sun *= 1.0 - shade_ * w; ao = 1.0 - 0.25 * w;
    light = windowLight(vec2(floor(u / bay), cell.y), seed, vec2(f2.x / bay, f2.y / fl)) * w * (st == 5 ? 1.6 : 1.0);
  }
  ao *= 0.55 + 0.45 * smoothstep(0.0, 9.0, vF.y + vZ.y);
  town(c, metal, n, rough, ao, sun, light * uTown.y * uTown.w, vec2(0.0));
}`;

// ------------------------------------------------------------------ our own tower
export const TOWER_VS = /* glsl */ `
${VSHEAD}
in vec3 position; in vec3 normal; in vec2 aPart; /* part, metres along the wall */
in float i0; /* floor height */
#ifndef SHADOW
out vec3 vW, vN; out vec3 vP; flat out float vI;
#endif
void main() {
  vec3 w = position + vec3(0.0, i0, 0.0);
#ifdef SHADOW
  ${SHADOW_MAIN('w')}
#else
  vW = w; vN = normal; vP = vec3(aPart, position.y); vI = i0; gl_Position = uViewProj * vec4(w, 1.0);
#endif
}`;
export const TOWER_FS = /* glsl */ `
${HEAD}
${GBUF_OUT}
${TOWN}
${FACADE}
in vec3 vW, vN; in vec3 vP; flat in float vI;
void main() {
  vec3 n = normalize(vN), ray = vW - uCam; float L = length(ray), foot = L * uTan.y * 2.0 * uRes.w; ray /= L; int part = int(vP.x + 0.5); vec3 light = vec3(0.0), c = vec3(0.8, 0.79, 0.76); float rough = 0.6, metal = 0.0, ao = 1.0, sun = sunVis(vW, n);
  if (part == 1) {
    float pane = 1.4, g = abs(fract(vP.y / pane) - 0.5) * pane, frame = smoothstep(pane * 0.5 - 0.04 - foot, pane * 0.5 - 0.04, g), h = hash21(vec2(floor(vP.y / pane), vI));
    c = mix(vec3(0.05, 0.07, 0.08), vec3(0.75, 0.72, 0.66), step(0.55, h) * 0.5); c = mix(c, vec3(0.5, 0.42, 0.3), frame); rough = mix(0.05, 0.3, frame); metal = 0.4; ao = 0.5;
    light = windowLight(vec2(floor(vP.y / 4.2), vI), 0.37, vec2(foot / 4.2, 0.0)) * (1.0 - frame) * uTown.y * uTown.w;
  } else if (part == 2) {
    if (ign(gl_FragCoord.xy + 17.0) > 0.42 && vP.z < 1.0) discard;
    c = vP.z > 1.0 ? vec3(0.62, 0.52, 0.36) : vec3(0.36, 0.5, 0.52); rough = 0.1; metal = 0.3;
  } else if (n.y < -0.5) { ao = 0.5; } else if (n.y > 0.5) { c = vec3(0.6, 0.48, 0.34); rough = 0.5; ao = 0.7; }
  town(c, metal, n, rough, ao, sun, light, vec2(0.0));
}`;

/** Bare floor of the lowest storey: concrete that nothing can break. */
export const PLATE_FS = /* glsl */ `
${HEAD}
${SURFACE}
${GBUF_OUT}
#define L_CONCRETE ${layer('concrete')}.0
in vec3 vW, vN; in vec3 vP; flat in float vI;
void main() {
  vec3 n = normalize(vN), c = vec3(0.78, 0.77, 0.74); float rough = 0.7, ao = 1.0, h = 0.5, metal = 0.0, heat = 0.0;
  if (n.y > 0.5) {
    vec2 p = vW.xz; float s = 1.0 / layerScale(L_CONCRETE); Tex t = fetchLayer(L_CONCRETE, p * s, dFdx(p) * s, dFdy(p) * s);
    vec3 k = textureLod(uNoise, vW * 0.09, 0.0).rgb; c = t.c * (0.75 + 0.5 * k.r); rough = t.rough; ao = t.ao; h = t.h;
    vec2 g = abs(fract(p / 3.0) - 0.5) * 3.0; float j = 1.5 - max(g.x, g.y), w = fwidth(p.x) + fwidth(p.y); c *= 1.0 - 0.55 * (1.0 - smoothstep(0.004, 0.006 + w, j)) * 0.01 / (0.01 + w);
    n = normalize(vec3(t.n.x, t.n.z, -t.n.y));
  }
  applyFire(c, rough, metal, heat, sootAt(vW, n), 0.0, 0.0, vW, h);
  writeG(c, 0.0, n, rough, ao, heat, CLASS_SOLID, vec2(0.0));
}`;

// ------------------------------------------------------------------ small things
/** Things of one shape: palms, trees, parasols, people. Colour from the shape or from the thing. */
export const THING_VS = /* glsl */ `
${VSHEAD}
in vec3 position; in vec3 normal; in vec4 aTint; /* colour, share of own colour */
in vec4 i0; /* place, turn */ in vec4 i1; /* colour, size */ in float i2; /* length */
#ifdef MOVE
in vec4 i3; /* direction x z, speed, way */
#endif
#ifndef SHADOW
out vec3 vW, vN, vC; out vec4 vCur, vOld; out vec3 vL; flat out float vK;
#endif
void main() {
  float c = cos(i0.w), s = sin(i0.w); vec3 l = position * i1.w; l.x *= i2; vec3 at = i0.xyz, old;
#ifdef SWAY
  l.xz += vec2(sin(uTime * 1.3 + i0.x), cos(uTime * 1.1 + i0.z)) * 0.010 * l.y;
#endif
#ifdef MOVE
  float d = mod(uTime * i3.z + i0.y * i3.w, i3.w), e = d - i3.z * min(uDt, 0.05); old = vec3(at.x + i3.x * e, 0.0, at.z + i3.y * e); at = vec3(at.x + i3.x * d, 0.0, at.z + i3.y * d);
#endif
  vec3 r = vec3(c * l.x + s * l.z, l.y, -s * l.x + c * l.z); at.y += uTown.z; vec3 w = at + r;
#ifdef SHADOW
  ${SHADOW_MAIN('w')}
#else
  vN = vec3(c * normal.x + s * normal.z, normal.y, -s * normal.x + c * normal.z); vC = mix(aTint.rgb, i1.rgb, aTint.a); vW = w; vL = position; vK = fract(i0.x * 0.37 + i0.z * 0.71);
#ifdef MOVE
  old.y = at.y; vCur = uPrevViewProj * vec4(w, 1.0); vOld = uPrevViewProj * vec4(old + r, 1.0);
#else
  vCur = vOld = vec4(1.0);
#endif
  // A small step towards the eye keeps low things in front of the ground they stand on.
  gl_Position = uViewProj * vec4(w + (uCam - w) * 0.006, 1.0);
#endif
}`;
export const THING_FS = /* glsl */ `
${HEAD}
${GBUF_OUT}
${TOWN}
in vec3 vW, vN, vC; in vec4 vCur, vOld; in vec3 vL; flat in float vK;
void main() {
  vec3 n = normalize(vN), c = vC, light = vec3(0.0); if (dot(n, uCam - vW) < 0.0) n = -n; float rough = 0.8, ao = 1.0; vec2 mo = vec2(0.0);
#ifdef LEAF
  float g = textureLod(uNoise, vW * 0.4, 0.0).g; c *= 0.6 + 0.8 * g; n = normalize(n + vec3(0.0, 0.35, 0.0)); ao = 0.55 + 0.45 * saturate(vL.y * 0.25);
#endif
#ifdef WAKE
  float w = textureLod(uNoise, vec3(vL.x * 9.0 + uTime * 0.2, vL.z * 5.0, vK), 0.0).r, k = saturate(1.0 + vL.x) * (0.35 + 0.65 * smoothstep(0.35, 0.95, abs(vL.z) * 2.0)); if (w * 1.15 + ign(gl_FragCoord.xy) * 0.25 > k) discard; c = vec3(0.82, 0.88, 0.9); n = vec3(0.0, 1.0, 0.0);
#endif
#ifdef MOVE
  mo = (vOld.xy / vOld.w - vCur.xy / vCur.w) * 0.5;
#endif
#ifdef CAR
  if (vL.y > 0.95 && vL.y < 1.36 && vN.y < 0.7) { c = vec3(0.05, 0.06, 0.07); } rough = 0.22;
  if (uTown.w > 0.15 && abs(vL.x) > 2.05 && vL.y < 0.95) light = vL.x > 0.0 ? vec3(1.0, 0.93, 0.8) : vec3(1.0, 0.06, 0.03) * 0.6;
#endif
#ifdef BOAT
  if (uTown.w > 0.15 && vL.y > 0.12 && vN.y < 0.5 && vL.y < 0.2) light = vec3(1.0, 0.75, 0.45) * 0.4;
#endif
  town(c, 0.0, n, rough, ao, sunVis(vW, n), light * uTown.w * uTown.y, mo);
}`;
