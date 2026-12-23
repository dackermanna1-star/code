layout(std140) uniform Frame {
  mat4 uVP;        // jittered view-projection
  mat4 uVPnj;      // current, no jitter
  mat4 uPrevVP;    // previous, no jitter
  mat4 uInvVP;     // inverse of uVP
  mat4 uView;
  mat4 uProj;
  mat4 uInvProj;
  vec4 uCam;       // xyz, time
  vec4 uPrevCam;   // xyz, previous time
  vec4 uSun;       // direction to the light, w = tan(angular radius)
  vec4 uSunCol;    // rgb irradiance at ground, w = 1 when it is the sun (0 = moon)
  vec4 uRes;       // w, h, 1/w, 1/h
  vec4 uJit;       // jitter xy (uv), previous jitter xy
  vec4 uWind;      // dir xz, strength, gustiness
  vec4 uMisc;      // near, far, frame index, exposure
  mat4 uShadowVP[4];
  vec4 uSplit;     // cascade far distances
  vec4 uTexel;     // world-space texel size per cascade
  vec4 uGIMin;     // xyz min, w = enabled
  vec4 uGISize;    // xyz size, w = probe spacing
  vec4 uFog;       // density at ground, 1/scale height, mie anisotropy, shaft strength
  vec4 uNight;     // night 0..1, lamp intensity, window glow, sky gain
  vec4 uSH[9];     // sky irradiance SH (cosine convolved)
  vec4 uGround;    // average ground bounce rgb, w unused
  vec4 uShZ;       // cascade depth ranges (m)
  mat4 uRainVP;    // looks down along the falling rain: what it sees gets wet
  vec4 uWet;       // surface wetness, puddle level, rain falling now, wind-driven share
  vec4 uWx;        // lightning radiance, bolt azimuth, bolt seed, bolt visibility
  vec4 uOver;      // radiance of the overcast at the zenith, cloud cover
};
#define PI 3.14159265359
#define SHTEX(t, p) textureGrad(t, p, vec2(0.0), vec2(0.0))
#define sat(x) clamp(x, 0.0, 1.0)
float sq(float x) { return x * x; }
float maxc(vec3 v) { return max(v.x, max(v.y, v.z)); }
vec3 fin(vec3 c) { return dot(c, vec3(1.0)) < 1e5 ? max(c, vec3(0.0)) : vec3(0.0); } // drops NaN and infinity before a temporal filter could spread them
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec2 octEnc(vec3 n) { // pole = +Y so ground/decal normals blend linearly
  n /= abs(n.x) + abs(n.y) + abs(n.z);
  return n.y >= 0.0 ? n.xz : (1.0 - abs(n.zx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.z >= 0.0 ? 1.0 : -1.0);
}
vec3 octDec(vec2 e) {
  vec3 n = vec3(e.x, 1.0 - abs(e.x) - abs(e.y), e.y);
  if (n.y < 0.0) n.xz = (1.0 - abs(n.zx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.z >= 0.0 ? 1.0 : -1.0);
  return normalize(n);
}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float ignT(vec2 p) { return ign(p + 5.588238 * mod(uMisc.z, 64.0)); }
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float h13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }
float fbm2(vec2 p) { return vn(p) * 0.5 + vn(p * 2.03 + 17.1) * 0.25 + vn(p * 4.01 - 9.7) * 0.125 + 0.0625; }
float linZ(float d) { float n = uMisc.x, f = uMisc.y; return 2.0 * n * f / (f + n - (d * 2.0 - 1.0) * (f - n)); }
vec3 worldPos(vec2 uv, float d) { vec4 p = uInvVP * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
vec3 shIrr(vec3 n) { // irradiance / PI is folded in: result multiplies albedo directly
  vec3 r = uSH[0].rgb * 0.282095 + 0.488603 * (uSH[1].rgb * n.y + uSH[2].rgb * n.z + uSH[3].rgb * n.x)
    + 1.092548 * (uSH[4].rgb * n.x * n.y + uSH[5].rgb * n.y * n.z + uSH[7].rgb * n.x * n.z) + uSH[6].rgb * 0.315392 * (3.0 * n.z * n.z - 1.0) + uSH[8].rgb * 0.546274 * (n.x * n.x - n.y * n.y);
  return max(r, vec3(0.0));
}
