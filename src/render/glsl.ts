/** GLSL building blocks shared by all passes. */

export const HEAD = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler3D; precision highp isampler2D; precision highp usampler2D;
uniform float uTime, uDt, uFrame, uNear, uFar, uAlpha;
uniform vec4 uRes, uOut;
uniform vec2 uUvScale, uTan, uJitter;
uniform mat4 uView, uProj, uViewProj, uInvViewProj, uCleanViewProj, uPrevViewProj;
uniform vec3 uCam, uCamFwd, uSunDir, uSunColor, uWind;
#define PI 3.14159265
#define saturate(x) clamp(x, 0.0, 1.0)
float sq(float x) { return x * x; }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec2 octEnc(vec3 n) { n /= abs(n.x) + abs(n.y) + abs(n.z); return n.z >= 0.0 ? n.xy : (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0); }
vec3 octDec(vec2 e) { vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y)); float t = max(-n.z, 0.0); n.xy += vec2(n.x >= 0.0 ? -t : t, n.y >= 0.0 ? -t : t); return normalize(n); }
/** Interleaved gradient noise, animated for temporal accumulation. */
float ign(vec2 p) { p += 5.588238 * mod(uFrame, 32.0); return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 hash31(float p) { vec3 q = fract(vec3(p) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
vec3 qrot(vec4 q, vec3 v) { vec3 t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
vec4 qmul(vec4 a, vec4 b) { return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
`;

/** Held things are drawn close to the eye so they never cut into walls; the picture is the same at any scale. */
export const SQUEEZE = 0.35;

export const SCREEN = /* glsl */ `
/** Screen uv (0..1 over the visible image) to uv inside the internal targets. */
vec2 toTex(vec2 uv) { return min(uv, 1.0 - 0.5 * uRes.zw) * uUvScale; }
float linearZ(float d) { return uNear * uFar / (uFar - d * (uFar - uNear)); }
vec3 worldAt(vec2 uv, float d) { vec4 p = uInvViewProj * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
vec3 viewRay(vec2 uv) { return worldAt(uv, 1.0) - uCam; }
`;

/** Tileable value noise helpers for shaders without a noise texture. */
export const NOISE = /* glsl */ `
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float n = dot(i, vec3(1.0, 57.0, 113.0));
  return mix(mix(mix(hash11(n), hash11(n + 1.0), f.x), mix(hash11(n + 57.0), hash11(n + 58.0), f.x), f.y),
             mix(mix(hash11(n + 113.0), hash11(n + 114.0), f.x), mix(hash11(n + 170.0), hash11(n + 171.0), f.x), f.y), f.z);
}
float fbm3(vec3 p) { return vnoise(p) * 0.5 + vnoise(p * 2.03 + 11.0) * 0.27 + vnoise(p * 4.07 + 31.0) * 0.15 + vnoise(p * 8.1 + 5.0) * 0.08; }
`;

/** Sky dome lookup. The panorama stores the upper hemisphere with e = (v/(1+v))^(1/2.2). */
export const SKY = /* glsl */ `
uniform sampler2D uSkyTex;
/** Panorama mapping, see skyBend(): sun elevation, lift, rotation (turns), sun azimuth. */
uniform vec4 uSkyParam;
uniform vec3 uSkyTint, uHorizon;
vec3 skyDecode(vec3 e) { vec3 v = pow(e, vec3(2.2)); return v / max(1.0 - v, vec3(0.004)); }
float skyBend(float e, float az) {
  float w = 0.5 + 0.5 * cos(az - uSkyParam.w), s = uSkyParam.x, k;
  if (e < s) { float x = e / s, x2 = x * x, x3 = x2 * x; k = (x3 - 2.0 * x2 + x) * 1.15 + 3.0 * x2 - 2.0 * x3 + (x3 - x2) * 0.45; } else { float u = (e - s) / (1.0 - s), u2 = u * u, u3 = u2 * u; k = 2.0 * u3 - 3.0 * u2 + 1.0 + (u3 - 2.0 * u2 + u) * 0.45 * (1.0 - s) / s; }
  return clamp(e - uSkyParam.y * w * w * k, 0.0, 1.0);
}
vec3 skyColor(vec3 d, float lod) {
  float az = atan(d.z, d.x), e = 1.0 - acos(clamp(d.y, 0.0, 1.0)) / (0.5 * PI);
  vec3 c = skyDecode(textureLod(uSkyTex, vec2(az / (2.0 * PI) + uSkyParam.z, skyBend(e, az)), lod).rgb) * uSkyTint;
  return d.y < 0.0 ? mix(c, uHorizon, saturate(-d.y * 12.0)) : c;
}
`;

export const BRDF = /* glsl */ `
float D_GGX(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
float V_Smith(float nv, float nl, float a) { float k = a * 0.5 + 1e-4; return 0.25 / ((nv * (1.0 - k) + k) * (nl * (1.0 - k) + k)); }
vec3 F_Schlick(vec3 f0, float vh) { float f = pow(1.0 - vh, 5.0); return f0 + (1.0 - f0) * f; }
/** Analytic split-sum (Karis mobile fit). */
vec3 envBrdf(vec3 f0, float rough, float nv) {
  vec4 r = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
  float a = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
  vec2 ab = vec2(-1.04, 1.04) * a + r.zw;
  return f0 * ab.x + ab.y;
}
/** Diffuse + specular for one light direction; returns radiance factor including n.l. */
vec3 shade(vec3 albedo, vec3 f0, float rough, vec3 n, vec3 v, vec3 l, float specScale) {
  float nl = dot(n, l);
  if (nl <= 0.0) return vec3(0.0);
  vec3 h = normalize(v + l);
  float nv = max(dot(n, v), 0.02), nh = saturate(dot(n, h)), vh = saturate(dot(v, h)), a = max(rough * rough, 0.012);
  vec3 F = F_Schlick(f0, vh);
  // Burley-style retro reflection keeps rough stone from looking like plastic.
  float fd90 = 0.5 + 2.0 * vh * vh * rough, fd = (1.0 + (fd90 - 1.0) * pow(1.0 - nl, 5.0)) * (1.0 + (fd90 - 1.0) * pow(1.0 - nv, 5.0));
  return (albedo * (1.0 - F) * fd / PI + F * min(D_GGX(nh, a) * V_Smith(nv, nl, a), 40.0) * specScale) * nl;
}
`;
