import { SNX, SNY, SNZ, WORLD_MIN } from '../shared/grid';
import { HEAD, SCREEN } from './glsl';
import { GI, SUN } from './lighting.glsl';

const v3 = (a: readonly number[]): string => `vec3(${a.map((x) => x.toFixed(4)).join(', ')})`;
export const SMOKE_TILES_X = 8,
  SMOKE_TILES_Y = SNY / SMOKE_TILES_X;

/** Read the simulated smoke volume, stored as horizontal slices in a 2D atlas. */
export const SMOKE = /* glsl */ `
/** r: soot density, g: dust density, b: temperature, a: steam/none */
uniform sampler2D uSmoke;
uniform float uSmokeOn;
vec4 smokeAt(vec3 p) {
  if (uSmokeOn < 0.5) return vec4(0.0);
  vec3 c = p - ${v3(WORLD_MIN)};
  if (any(lessThan(c, vec3(0.6))) || any(greaterThan(c, ${v3([SNX - 0.6, SNY - 0.6, SNZ - 0.6])}))) return vec4(0.0);
  float y = c.y - 0.5, k = floor(y); vec2 q = c.xz; const vec2 S = vec2(${SNX * SMOKE_TILES_X}.0, ${SNZ * SMOKE_TILES_Y}.0);
  vec2 a = vec2(mod(k, ${SMOKE_TILES_X}.0), floor(k / ${SMOKE_TILES_X}.0)), b = vec2(mod(k + 1.0, ${SMOKE_TILES_X}.0), floor((k + 1.0) / ${SMOKE_TILES_X}.0));
  return mix(textureLod(uSmoke, (a * vec2(${SNX}.0, ${SNZ}.0) + q) / S, 0.0), textureLod(uSmoke, (b * vec2(${SNX}.0, ${SNZ}.0) + q) / S, 0.0), y - k);
}
`;

export const FOG = /* glsl */ `
/** density at the ground, height falloff, interior dust, anisotropy */
uniform vec4 uFog;
uniform vec3 uFogTint;
/** Colour and thickness of dust in the air. */
uniform vec4 uDust;
float phase(float c, float g) { float k = 1.0 - g * g, d = 1.0 + g * g - 2.0 * g * c; return k / (4.0 * PI * d * sqrt(d)); }
`;

export const GTAO_FS = /* glsl */ `
${HEAD}
${SCREEN}
uniform sampler2D tDepth, tNormal, tParams;
uniform vec4 uHalf;
uniform float uRadius;
out vec2 o;
vec3 posAt(vec2 uv, float z) { return vec3((uv * 2.0 - 1.0) * uTan * z, -z); }
float zAt(vec2 uv) { return linearZ(textureLod(tDepth, toTex(uv), 0.0).r); }
void main() {
  ivec2 fp = min(ivec2(gl_FragCoord.xy) * 2 + ivec2(int(uFrame) & 1, (int(uFrame) >> 1) & 1), ivec2(uRes.xy) - 1); vec2 uv = (vec2(fp) + 0.5) * uRes.zw;
  float d = texelFetch(tDepth, fp, 0).r, z = linearZ(d);
  if (d >= 1.0) { o = vec2(1.0, 1e4); return; }
  if (z > 110.0) { o = vec2(1.0, z); return; }
  vec3 P = posAt(uv, z), V = normalize(-P), N = normalize((uView * vec4(octDec(texelFetch(tNormal, fp, 0).xy), 0.0)).xyz);
  float R = min(uRadius, z * 0.9), px = R / (z * uTan.y) * 0.5; px = min(px, 0.22);
  float n0 = ign(gl_FragCoord.xy), n1 = fract(n0 * 7.31 + hash21(gl_FragCoord.xy + uFrame * 3.7)), ao = 0.0;
  for (int s = 0; s < SLICES; s++) {
    float phi = (float(s) + n0) * PI / float(SLICES); vec2 dir = vec2(cos(phi), sin(phi));
    vec3 D = vec3(dir, 0.0), ax = normalize(cross(D, V)), T = D - V * dot(D, V), pn = N - ax * dot(N, ax); float ln = length(pn), cn = clamp(dot(pn, V) / ln, 0.0, 1.0), n = sign(dot(T, pn)) * acos(cn);
    vec2 h = vec2(cos(n - PI * 0.5), cos(n + PI * 0.5)); vec2 low = h;
    vec2 st = dir * px * vec2(uTan.y / uTan.x, 1.0);
    for (int i = 0; i < STEPS; i++) {
      float t = (float(i) + n1) / float(STEPS); t = t * t + 0.012;
      vec3 a = posAt(uv - st * t, zAt(uv - st * t)) - P, b = posAt(uv + st * t, zAt(uv + st * t)) - P; vec2 l2 = vec2(dot(a, a), dot(b, b)), il = inversesqrt(l2 + 1e-8);
      vec2 c = vec2(dot(a, V), dot(b, V)) * il, w = clamp(1.0 - l2 / (R * R), 0.0, 1.0);
      c = mix(low, c, w); h = mix(max(h, c), mix(h, c, 0.12), step(c, h));
    }
    vec2 a = vec2(-1.0, 1.0) * acos(clamp(h, -1.0, 1.0)); a = n + clamp(a - n, -PI * 0.5, PI * 0.5);
    ao += ln * (cn * 2.0 + 2.0 * (a.x + a.y) * sin(n) - cos(2.0 * a.x - n) - cos(2.0 * a.y - n)) * 0.25;
  }
  o = vec2(saturate(ao / float(SLICES)), z);
}`;

export const AO_BLUR_FS = /* glsl */ `
${HEAD}
uniform sampler2D tAORaw; uniform vec4 uHalf;
out vec2 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), mx = ivec2(uHalf.xy) - 1; vec2 c = texelFetch(tAORaw, p, 0).rg; float s = 0.0, w = 0.0;
  for (int y = -2; y <= 1; y++) for (int x = -2; x <= 1; x++) { vec2 q = texelFetch(tAORaw, clamp(p + ivec2(x, y), ivec2(0), mx), 0).rg; float k = exp(-abs(q.y - c.y) / (c.y * 0.02 + 0.01)); s += q.x * k; w += k; }
  o = vec2(s / w, c.y);
}`;

export const SSR_FS = /* glsl */ `
${HEAD}
${SCREEN}
uniform sampler2D tDepth, tNormal, tParams, tHistory;
out vec4 o;
void main() {
  ivec2 fp = min(ivec2(gl_FragCoord.xy) * 2 + ivec2((int(uFrame) >> 1) & 1, int(uFrame) & 1), ivec2(uRes.xy) - 1); vec2 uv = (vec2(fp) + 0.5) * uRes.zw;
  vec4 g = texelFetch(tParams, fp, 0); float d = texelFetch(tDepth, fp, 0).r; o = vec4(0.0);
  int cl = int(g.a * 16.0 + 0.5); if (d >= 1.0 || g.r > 0.55 || cl == 3 || cl == 6) return;
  vec3 P = worldAt(uv, d), V = normalize(P - uCam), N = octDec(texelFetch(tNormal, fp, 0).xy);
  // Spread rays over the specular lobe.
  vec2 xi = vec2(ign(gl_FragCoord.xy), hash21(gl_FragCoord.xy + uFrame * 1.7)); float a = g.r * g.r, ct = sqrt((1.0 - xi.x) / (1.0 + (a * a - 1.0) * xi.x)), st = sqrt(1.0 - ct * ct), ph = xi.y * 6.2832;
  vec3 up = abs(N.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0), X = normalize(cross(up, N)), Y = cross(N, X), H = normalize(X * cos(ph) * st + Y * sin(ph) * st + N * ct), R = reflect(V, H);
  if (dot(R, N) <= 0.02) R = reflect(V, N);
  float z0 = linearZ(d), len = min(24.0, 3.0 + z0 * 2.0);
  vec4 A = uViewProj * vec4(P + N * (0.01 + z0 * 0.002), 1.0), B = uViewProj * vec4(P + R * len, 1.0);
  if (B.w < uNear) { float t = (A.w - uNear * 1.5) / (A.w - B.w); B = mix(A, B, t); }
  vec2 s0 = A.xy / A.w * 0.5 + 0.5, s1 = B.xy / B.w * 0.5 + 0.5; float k0 = 1.0 / A.w, k1 = 1.0 / B.w;
  vec2 dl = s1 - s0; float clip = 1.0; clip = min(clip, abs(dl.x) > 1e-5 ? ((dl.x > 0.0 ? 1.0 : 0.0) - s0.x) / dl.x : 1.0); clip = min(clip, abs(dl.y) > 1e-5 ? ((dl.y > 0.0 ? 1.0 : 0.0) - s0.y) / dl.y : 1.0);
  const int N1 = 22; float j = fract(xi.x * 5.3 + xi.y), prev = 0.0, hit = -1.0;
  for (int i = 0; i < N1; i++) {
    float t = clip * pow((float(i) + j + 0.15) / float(N1), 1.6), z = 1.0 / mix(k0, k1, t), s = linearZ(textureLod(tDepth, toTex(s0 + dl * t), 0.0).r), gap = z - s;
    if (gap > 0.0 && gap < 0.12 + z * 0.06 + abs(z - 1.0 / mix(k0, k1, prev)) * 1.2) { hit = t; break; }
    prev = t;
  }
  if (hit < 0.0) return;
  float lo = prev, hi = hit; for (int i = 0; i < 5; i++) { float m = (lo + hi) * 0.5, z = 1.0 / mix(k0, k1, m); if (z > linearZ(textureLod(tDepth, toTex(s0 + dl * m), 0.0).r)) hi = m; else lo = m; }
  vec2 huv = s0 + dl * hi; float hd = textureLod(tDepth, toTex(huv), 0.0).r; if (hd >= 1.0) return;
  vec4 q = uPrevViewProj * vec4(worldAt(huv, hd), 1.0); vec2 h = q.xy / q.w * 0.5 + 0.5;
  if (any(lessThan(h, vec2(0.0))) || any(greaterThan(h, vec2(1.0)))) return;
  vec2 e = smoothstep(vec2(0.0), vec2(0.08), h) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - h);
  o = vec4(min(textureLod(tHistory, h, 0.0).rgb, vec3(60.0)), e.x * e.y * smoothstep(0.55, 0.35, g.r));
}`;

export const VOLUME_FS = /* glsl */ `
${HEAD}
${SCREEN}
${GI}
${SUN}
${FOG}
${SMOKE}
uniform sampler3D uProbeTA, uProbeTB, uNoise;
uniform sampler2D tDepth;
uniform vec4 uVol;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy * uVol.zw; float d = textureLod(tDepth, toTex(uv), 0.0).r;
  vec3 r = viewRay(uv); float rl = length(r); r /= rl;
  float zs = dot(r, uCamFwd), dist = d >= 1.0 ? 90.0 : min(linearZ(d) / zs, 90.0), noise = ign(gl_FragCoord.xy), T = 1.0; vec3 L = vec3(0.0);
  float cs = dot(r, uSunDir), ph = mix(phase(cs, uFog.w), phase(cs, -0.15), 0.35), prev = 0.0;
  for (int i = 0; i < VSTEPS; i++) {
    // Steps grow with distance: detail where the player looks closest.
    float f = (float(i) + noise) / float(VSTEPS), t = dist * f * mix(0.45, 1.0, f), dt = max(t - prev, 1e-3); prev = t; vec3 p = uCam + r * t;
    vec3 pu = probeUv(p); vec4 a = textureLod(uProbeTA, pu, 0.0), b = textureLod(uProbeTB, pu, 0.0); float w = max(a.a, 0.05), sky = saturate(b.w / w);
    vec3 drift = p - uWind * uTime * 0.35; float nz = textureLod(uNoise, drift * 0.045, 0.0).r * 0.7 + textureLod(uNoise, drift * 0.17 + 0.3, 0.0).g * 0.5;
    float dens = uFog.x * exp(-max(p.y, 0.0) * uFog.y) * nz * 1.6 + uFog.z * (1.0 - sky) * (0.4 + nz);
    vec4 sm = smokeAt(p); float soot = sm.r * (0.55 + nz * 0.8), dust = sm.g * uDust.a * (0.55 + nz * 0.8), ext = dens + soot * 1.1 + dust * 0.8;
    if (ext < 1e-5) continue;
    vec3 alb = (uFogTint * dens + vec3(0.2, 0.185, 0.17) * soot * 1.1 + uDust.rgb * dust * 0.8) / ext;
    vec3 E = a.rgb / w * (1.0 + 0.6 * dot(b.xyz / w, -r)) + sunFast(p + (noise - 0.5) * 0.1) * ph;
    // Fire inside thick smoke makes it glow.
    vec3 S = alb * E + vec3(1.0, 0.36, 0.08) * smoothstep(0.35, 1.6, sm.b) * sm.b * soot / ext * 0.5;
    float k = exp(-ext * dt); L += T * S * (1.0 - k); T *= k;
    if (T < 0.01) break;
  }
  o = vec4(L, T);
}`;

export const COMPOSITE_FS = /* glsl */ `
${HEAD}
${SCREEN}
uniform sampler2D tLit, tDepth, tVolume, tParticles, tDistort;
uniform vec4 uVol, uHalf;
uniform vec2 uVolScale, uHalfScale;
/** Up to four expanding shock fronts: centre + radius, and their strength */
uniform vec4 uShock[4]; uniform float uShockK[4];
uniform vec3 uDusk;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy * uRes.zw; vec3 ray = normalize(viewRay(uv)); vec2 off = (textureLod(tDistort, min(uv, 1.0 - uHalf.zw * 0.5) * uHalfScale, 0.0).rg) * 0.05;
  float d0 = texelFetch(tDepth, ivec2(gl_FragCoord.xy), 0).r, z0 = linearZ(d0) / dot(ray, uCamFwd);
  for (int i = 0; i < 4; i++) if (uShockK[i] > 0.0) {
    // Refraction through the compressed shell behind a blast front.
    vec3 c = uShock[i].xyz - uCam; float b = dot(c, ray), h2 = dot(c, c) - b * b, R = uShock[i].w, h = sqrt(max(h2, 0.0)); if (b < 0.0 || h > R || b - sqrt(max(R * R - h2, 0.0)) > z0) continue;
    float w = 0.16 * R + 0.25, k = smoothstep(R - w, R, h) * smoothstep(R, R - w * 0.25, h); vec4 q = uCleanViewProj * vec4(uShock[i].xyz, 1.0); vec2 cs = q.xy / max(q.w, 0.1) * 0.5 + 0.5; off += normalize(uv - cs + 1e-5) * k * uShockK[i];
  }
  // Never look past the edge of the picture: there is nothing but smeared pixels.
  vec2 rim = mix(uv, 1.0 - uv, step(0.0, off)); off *= rim / (abs(off) + rim + 1e-5);
  vec2 suv = uv;
  if (dot(off, off) > 1e-8) { suv = clamp(uv + off, vec2(0.001), vec2(0.999)); if (linearZ(textureLod(tDepth, toTex(suv), 0.0).r) < 0.45 && d0 > 0.9) suv = uv; }
  // Alpha above one marks light that was not there a frame ago: sparks and lightning.
  vec4 lit = textureLod(tLit, toTex(suv), 0.0); vec3 c = lit.rgb;
  // Depth-aware upsampling of the fog buffer.
  float z = linearZ(d0); vec2 vp = uv * uVol.xy - 0.5; ivec2 b = ivec2(floor(vp)); vec2 f = fract(vp); vec4 v = vec4(0.0); float w = 1e-5;
  for (int i = 0; i < 4; i++) { ivec2 q = clamp(b + ivec2(i & 1, i >> 1), ivec2(0), ivec2(uVol.xy) - 1); vec2 g = mix(1.0 - f, f, vec2(i & 1, i >> 1)); float qz = linearZ(textureLod(tDepth, toTex((vec2(q) + 0.5) * uVol.zw), 0.0).r), k = (g.x * g.y + 0.02) / (0.02 + abs(qz - z) / z); v += texelFetch(tVolume, q, 0) * k; w += k; }
  // The fog is that in front of the surface; little of it lies in front of light much closer than that.
  v = mix(v / w, vec4(0.0, 0.0, 0.0, 1.0), 0.88 * saturate((lit.a - 1.0) * 2.6)); c = (c * v.a + v.rgb) * uDusk;
  vec4 p = textureLod(tParticles, min(uv, 1.0 - uHalf.zw * 0.5) * uHalfScale, 0.0);
  c = c * (1.0 - p.a) + p.rgb;
  o = vec4(max(c, 0.0), saturate(p.a * 0.85 + luma(p.rgb) * 0.2 + dot(off, off) * 900.0) + 2.0 * saturate(lit.a - 1.0));
}`;

export const TAA_FS = /* glsl */ `
${HEAD}
${SCREEN}
uniform sampler2D tColor, tDepth, tMotion, tHistory;
uniform float uReset, uExposureHint;
layout(location = 0) out vec4 o; layout(location = 1) out vec2 oVel;
vec3 toY(vec3 c) { return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); }
vec3 fromY(vec3 c) { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
vec3 squash(vec3 c) { c *= uExposureHint; return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 unsquash(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 0.002) / uExposureHint; }
vec3 history(vec2 uv) {
  // Catmull-Rom in five bilinear taps.
  vec2 p = uv * uOut.xy, c = floor(p - 0.5) + 0.5, f = p - c, f2 = f * f, f3 = f2 * f;
  vec2 w0 = -0.5 * f3 + f2 - 0.5 * f, w1 = 1.5 * f3 - 2.5 * f2 + 1.0, w2 = -1.5 * f3 + 2.0 * f2 + 0.5 * f, w3 = 0.5 * f3 - 0.5 * f2, w12 = w1 + w2, t0 = (c - 1.0) * uOut.zw, t3 = (c + 2.0) * uOut.zw, t12 = (c + w2 / w12) * uOut.zw;
  vec3 s = squash(textureLod(tHistory, vec2(t12.x, t0.y), 0.0).rgb) * w12.x * w0.y + squash(textureLod(tHistory, vec2(t0.x, t12.y), 0.0).rgb) * w0.x * w12.y + squash(textureLod(tHistory, t12, 0.0).rgb) * w12.x * w12.y + squash(textureLod(tHistory, vec2(t3.x, t12.y), 0.0).rgb) * w3.x * w12.y + squash(textureLod(tHistory, vec2(t12.x, t3.y), 0.0).rgb) * w12.x * w3.y;
  return max(s / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), 0.0);
}
void main() {
  vec2 uv = gl_FragCoord.xy * uOut.zw, p = (uv + uJitter * 0.5) * uRes.xy; ivec2 c = ivec2(p), mx = ivec2(uRes.xy) - 1;
  vec3 m = vec3(0.0), m2 = vec3(0.0), s = vec3(0.0), lo = vec3(1e9), hi = vec3(-1e9); float ws = 0.0, wn = 0.0, react = 0.0, best = 2.0; ivec2 bp = clamp(c, ivec2(0), mx);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec2 q = clamp(c + ivec2(x, y), ivec2(0), mx); vec4 t = texelFetch(tColor, q, 0); vec3 k = toY(squash(t.rgb)); vec2 e = vec2(q) + 0.5 - p; float w = exp(-2.2 * dot(e, e)), d = texelFetch(tDepth, q, 0).r;
    s += k * w; ws += w; wn = max(wn, w); m += k; m2 += k * k; lo = min(lo, k); hi = max(hi, k); react = max(react, t.a); if (d < best) { best = d; bp = q; }
  }
  s /= ws; m /= 9.0; vec3 sd = sqrt(max(m2 / 9.0 - m * m, 0.0));
  vec3 wp = worldAt((vec2(bp) + 0.5) * uRes.zw, best); vec4 a = uCleanViewProj * vec4(wp, 1.0), b = uPrevViewProj * vec4(wp, 1.0);
  vec2 vel = best >= 1.0 ? vec2(0.0) : vec2(0.0); vel = (a.xy / a.w - b.xy / b.w) * 0.5 - texelFetch(tMotion, bp, 0).rg; vec2 h = uv - vel; oVel = vel;
  if (uReset > 0.5 || any(lessThan(h, vec2(0.0))) || any(greaterThan(h, vec2(1.0)))) { o = vec4(unsquash(max(fromY(s), 0.0)), 0.1); return; }
  float n = textureLod(tHistory, h, 0.0).a * 10.0; vec3 y = toY(history(h));
  // Clip history to the local colour distribution.
  float g = mix(1.35, 0.85, saturate(length(vel * uOut.xy) * 0.06)); vec3 e = sd * g + 0.002, q = y - m, u = abs(q / e); float mu = max(u.x, max(u.y, u.z)); vec3 y2 = mu > 1.0 ? m + q / mu : y;
  y2 = clamp(y2, lo - e * 0.25, hi + e * 0.25);
  float k = max(1.0 / (n + 1.0), 0.055) * mix(0.45, 1.0, wn); k = max(k, min(react * 0.28, 0.84)); k = mix(k, 0.35, saturate(length(vel * uOut.xy) / 60.0) * 0.4);
  float wa = k / (1.0 + s.x * 2.0), wb = (1.0 - k) / (1.0 + y2.x * 2.0); vec3 r = fromY((s * wa + y2 * wb) / (wa + wb));
  o = vec4(unsquash(clamp(r, 0.0, 0.998)), min(n + 1.0, 10.0) / 10.0);
}`;

export const MOTION_BLUR_FS = /* glsl */ `
${HEAD}
uniform sampler2D tColor, tVel; uniform float uShutter;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy * uOut.zw, v = textureLod(tVel, uv, 0.0).rg * uShutter; float l = length(v * uOut.xy); vec3 c = textureLod(tColor, uv, 0.0).rgb;
  if (l > 2.0) { v *= min(1.0, 0.045 / length(v)); float n = ign(gl_FragCoord.xy) - 0.5; vec3 s = c; for (int i = 0; i < 7; i++) s += textureLod(tColor, uv + v * ((float(i) + n - 3.0) / 7.0), 0.0).rgb; c = s / 8.0; }
  o = vec4(c, 1.0);
}`;

export const BLOOM_DOWN_FS = /* glsl */ `
${HEAD}
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uKaris;
out vec3 o;
vec3 s(vec2 uv) { return min(textureLod(tSrc, uv, 0.0).rgb, vec3(400.0)); }
vec3 avg(vec3 a, vec3 b, vec3 c, vec3 d) { if (uKaris < 0.5) return (a + b + c + d) * 0.25; vec4 w = 1.0 / (1.0 + vec4(luma(a), luma(b), luma(c), luma(d)) * uKaris); return (a * w.x + b * w.y + c * w.z + d * w.w) / dot(w, vec4(1.0)); }
void main() {
  vec2 uv = gl_FragCoord.xy * uTexel * 2.0, t = uTexel;
  vec3 a = s(uv + t * vec2(-1, -1)), b = s(uv + t * vec2(1, -1)), c = s(uv + t * vec2(-1, 1)), d = s(uv + t), e = s(uv), n = s(uv + t * vec2(0, 2)), S = s(uv - t * vec2(0, 2)), w = s(uv - t * vec2(2, 0)), E = s(uv + t * vec2(2, 0));
  o = avg(a, b, c, d) * 0.5 + (avg(s(uv + t * vec2(-2, 2)), n, w, e) + avg(s(uv + t * 2.0), n, E, e) + avg(s(uv - t * 2.0), S, w, e) + avg(s(uv + t * vec2(2, -2)), S, E, e)) * 0.125;
}`;
export const BLOOM_UP_FS = /* glsl */ `
${HEAD}
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uGain;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy * uTexel * 0.5, t = uTexel; vec3 c = textureLod(tSrc, uv, 0.0).rgb * 4.0;
  for (int i = 0; i < 4; i++) { vec2 e = vec2(i & 1, i >> 1) * 2.0 - 1.0; c += textureLod(tSrc, uv + e * t, 0.0).rgb; c += textureLod(tSrc, uv + (i < 2 ? vec2(e.x, 0.0) : vec2(0.0, e.x)) * t, 0.0).rgb * 2.0; }
  o = vec4(c / 16.0 * uGain, uGain);
}`;

/** Eye adaptation in a single pixel. */
export const EXPOSURE_FS = /* glsl */ `
${HEAD}
uniform sampler2D tSrc, tPrev; uniform vec4 uMeter; // key, min, max, reset
out vec4 o;
void main() {
  float s = 0.0, w = 0.0;
  for (int y = 0; y < 9; y++) for (int x = 0; x < 14; x++) { vec2 uv = (vec2(x, y) + 0.5) / vec2(14.0, 9.0), c = uv - vec2(0.5, 0.46); float k = exp(-dot(c, c) * 5.0) + 0.12; s += clamp(log2(luma(textureLod(tSrc, uv, 0.0).rgb) + 1e-4), -9.0, 5.0) * k; w += k; }
  float want = log2(clamp(uMeter.x / exp2(s / w), uMeter.y, uMeter.z)), prev = texelFetch(tPrev, ivec2(0), 0).r;
  if (uMeter.w > 0.5 || isnan(prev)) { o = vec4(want); return; }
  // Eyes adapt to bright light faster than to darkness.
  o = vec4(mix(prev, want, 1.0 - exp(-uDt * (want < prev ? 3.2 : 1.5))));
}`;

export const FINAL_FS = /* glsl */ `
${HEAD}
uniform sampler2D tColor, tBloom, tExposure;
/** exposure compensation, bloom, sharpening, grain */
uniform vec4 uLook;
/** vignette, concussion 0..1, health loss 0..1, chromatic fringe */
uniform vec4 uLens;
uniform vec3 uFlash;
/** Left half: telescope, right half: reflex sight. */
uniform sampler2D tReticle;
/** x: how far the telescope covers the picture, y: opening radius, z: illumination */
uniform vec4 uScope;
/** Reflex window: centre and axes over half size in weapon space; aim point tangent, strength, weapon zoom. */
uniform vec3 uSightO, uSightX, uSightY; uniform vec4 uSightA;
out vec4 o;
/** AgX (B. Wrensch's fit), punchy look. */
/** Contrast, colourfulness and gain of the finished picture. */
uniform vec3 uGrade;
vec3 agx(vec3 c) {
  c = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104) * c;
  c = clamp((log2(max(c, 1e-7)) + 12.47393) / 16.5, 0.0, 1.0); vec3 x2 = c * c, x4 = x2 * x2;
  c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
  float l = luma(c); c = max(vec3(0.0), uGrade.z * (l + uGrade.y * (pow(max(c, 0.0), vec3(uGrade.x)) - l)));
  return mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116) * c;
}
vec3 px(ivec2 p) { return texelFetch(tColor, clamp(p, ivec2(0), ivec2(uOut.xy) - 1), 0).rgb; }
void main() {
  vec2 uv = gl_FragCoord.xy * uOut.zw, q = uv - 0.5; ivec2 p = ivec2(gl_FragCoord.xy); float r2 = dot(q, q), ex = exp2(texelFetch(tExposure, ivec2(0), 0).r) * uLook.x;
  vec3 c = px(p);
  float fr = uLens.w + uLens.y * 0.006;
  if (fr > 1e-5) { c.r = textureLod(tColor, uv + q * fr * (0.2 + r2), 0.0).r; c.b = textureLod(tColor, uv - q * fr * (0.2 + r2), 0.0).b; }
  // Contrast-adaptive sharpening on a tone-compressed cross.
  vec3 a = px(p + ivec2(0, 1)), b = px(p + ivec2(1, 0)), d = px(p - ivec2(0, 1)), e = px(p - ivec2(1, 0)); vec4 lv = vec4(luma(a), luma(b), luma(d), luma(e)) * ex; lv = lv / (1.0 + lv); float lc = luma(c) * ex, mc = lc / (1.0 + lc);
  float mn = min(mc, min(min(lv.x, lv.y), min(lv.z, lv.w))), mx = max(mc, max(max(lv.x, lv.y), max(lv.z, lv.w))), amt = sqrt(saturate(min(mn, 1.0 - mx) / max(mx, 1e-4))) * uLook.z, k = -0.2 * amt, ns = (mc + (lv.x + lv.y + lv.z + lv.w) * k) / (1.0 + 4.0 * k);
  ns = clamp(ns, mn, mx); float tl = ns / max(1.0 - ns, 1e-3); c *= lc > 1e-6 ? tl / lc : 1.0;
  if (uLens.y > 0.01) { vec3 s = c; for (int i = 0; i < 8; i++) { float t = float(i) * 0.785 + uTime; s += textureLod(tColor, uv + vec2(cos(t), sin(t)) * 0.012 * uLens.y * (0.3 + r2 * 3.0), 0.0).rgb; } c = mix(c, s / 9.0, saturate(uLens.y * 1.4)); }
  c = mix(c, textureLod(tBloom, uv, 0.0).rgb, uLook.y);
  c *= ex; c *= 1.0 - uLens.x * smoothstep(0.12, 0.62, r2); c += uFlash;
  float hurt = uLens.z * (0.35 + 0.9 * smoothstep(0.05, 0.5, r2)); c = mix(c, luma(c) * vec3(1.0, 0.12, 0.06), saturate(hurt) * 0.75); c = mix(c, vec3(luma(c)), uLens.y * 0.45);
  vec3 v = saturate(agx(c));
  if (uSightA.z > 0.001) {
    vec2 at = q * 2.0 * uTan; vec3 d3 = vec3(at / uSightA.w, -1.0), N = cross(uSightX, uSightY), h = d3 * (dot(uSightO, N) / dot(d3, N)) - uSightO; vec2 l = vec2(dot(h, uSightX), dot(h, uSightY)); vec2 e2 = fwidth(l) + 1e-4;
    float w = smoothstep(1.0, 1.0 - e2.x * 1.5, abs(l.x)) * smoothstep(1.0, 1.0 - e2.y * 1.5, abs(l.y)) * smoothstep(1.2217, 1.2217 - (e2.x + e2.y), abs(l.x) + 0.4717 * l.y);
    if (w > 0.0) { v *= mix(vec3(1.0), vec3(0.9, 0.95, 0.97), w); v += vec3(0.012, 0.016, 0.022) * w * saturate(l.y * 0.6 + 0.5); vec2 t = (at - uSightA.xy) / 0.32 + 0.5; if (all(lessThan(abs(t - 0.5), vec2(0.499)))) { float a = textureLod(tReticle, vec2(0.5 + t.x * 0.5, t.y), 0.0).r * w * uSightA.z; v = mix(v, vec3(1.0, 0.13, 0.05), a) + vec3(0.25, 0.02, 0.0) * a; } }
  }
  if (uScope.x > 0.001) {
    vec2 s = vec2(q.x * uOut.x * uOut.w, q.y); float R = uScope.y * mix(1.7, 1.0, uScope.x), rr = length(s) / R, edge = smoothstep(1.0, 0.975, rr); vec2 t = s / uScope.y * 0.5 + 0.5;
    v *= 1.0 - 0.5 * smoothstep(0.72, 1.0, rr) * uScope.x; float a = all(lessThan(abs(t - 0.5), vec2(0.499))) ? texture(tReticle, vec2(t.x * 0.5, t.y)).r * uScope.x * edge : 0.0;
    v = mix(v, mix(vec3(0.012), vec3(0.85, 0.12, 0.03), uScope.z), a); v = mix(v, vec3(0.0015), (1.0 - edge) * smoothstep(0.0, 0.5, uScope.x));
  }
  float n = hash21(gl_FragCoord.xy + mod(uFrame, 64.0) * 7.13) + hash21(gl_FragCoord.xy * 1.37 + mod(uFrame, 61.0) * 3.7) - 1.0;
  v += n * (uLook.w * (0.35 + 0.65 * (1.0 - luma(v))) + 0.6 / 255.0);
  o = vec4(v, 1.0);
}`;
