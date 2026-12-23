/** Material sampling shared by elements, props and terrain. */
export const SURFACE = /* glsl */ `
uniform sampler2DArray uHeroC, uHeroN, uHeroM, uDetC, uDetN, uDetM;
/** Tiling 3D noise: r low, g mid, b high frequency, a cellular. */
uniform sampler3D uNoise;
/** World-space soot, 1 m cells. */
uniform sampler3D uSoot;
/** Row 0: layer codes side/top/end/inner. Row 1: tint, variation. Row 2: roughness, bevel, kind, wear. Row 3: palette. Row 4: gain, glow, joint, underside. */
uniform sampler2D uMatTab;
/** Metres per tile and array slot for each layer code. */
uniform sampler2D uLayerTab;

struct Tex { vec3 c; vec3 n; float ao, metal, h, rough; };
Tex fetchLayer(float code, vec2 uv, vec2 dx, vec2 dy) {
  Tex t; vec3 c; vec2 n; vec4 m; float slot = texelFetch(uLayerTab, ivec2(int(code + 0.5), 0), 0).g;
  if (code > 63.5) {
    vec3 p = vec3(uv, slot);
    c = textureGrad(uDetC, p, dx, dy).rgb; n = textureGrad(uDetN, p, dx, dy).rg; m = textureGrad(uDetM, p, dx, dy);
  } else {
    vec3 p = vec3(uv, slot);
    c = textureGrad(uHeroC, p, dx, dy).rgb; n = textureGrad(uHeroN, p, dx, dy).rg; m = textureGrad(uHeroM, p, dx, dy);
  }
  n = n * 2.0 - 1.0;
  t.c = c; t.n = vec3(n, sqrt(max(0.0, 1.0 - dot(n, n)))); t.ao = m.r; t.metal = m.g; t.h = m.b; t.rough = m.a;
  return t;
}
float layerScale(float code) { return texelFetch(uLayerTab, ivec2(int(code + 0.5), 0), 0).r; }

/** Fraction of the sky visible from a point, from the GI probes. */
uniform sampler3D uProbeB;
uniform float uProbeSky;
float skyVis(vec3 wp) { vec4 b = textureLod(uProbeB, (wp + vec3(48.0, 4.0, 48.0)) / vec3(96.0, 33.0, 96.0), 0.0); return uProbeSky > 0.5 ? saturate(b.w * 2.5) : 1.0; }

float sootAt(vec3 wp, vec3 n) {
  vec3 uvw = (wp + n * 0.6 - vec3(-48.0, -4.0, -48.0)) / vec3(96.0, 32.0, 96.0);
  return textureLod(uSoot, uvw, 0.0).r;
}

/** Soot, char and embers shared by all solid surfaces. */
void applyFire(inout vec3 c, inout float rough, inout float metal, inout float heat, float soot, float burn, float hot, vec3 p, float h) {
  float n = textureLod(uNoise, p * 0.9, 0.0).g * 0.6 + textureLod(uNoise, p * 3.1, 0.0).b * 0.4;
  float s = smoothstep(0.25, 0.95, soot * 1.5 + (n - 0.5) * 0.9 * step(0.02, soot));
  c = mix(c, vec3(0.022, 0.02, 0.018) + c * 0.05, s * 0.93); rough = mix(rough, 0.94, s); metal *= 1.0 - s * 0.8;
  if (burn > 0.01) {
    float b = smoothstep(0.0, 0.5, burn * 1.6 - n * 0.75);
    // Alligator cracks of charred wood glow while hot.
    float cell = textureLod(uNoise, p * vec3(2.6, 3.4, 3.4), 0.0).a, crack = 1.0 - smoothstep(0.02, 0.24, cell);
    c = mix(c, mix(vec3(0.018), vec3(0.05), h), b); rough = mix(rough, 0.86, b);
    heat = max(heat, hot * b * (crack * 0.9 + 0.12) * (0.75 + 0.25 * sin(uTime * 2.3 + p.x * 9.0 + n * 20.0)));
  } else if (hot > 0.01) {
    // Stone that something very bright has just passed: a dark crust with molten veins that close as it cools.
    float cell = textureLod(uNoise, p * vec3(1.7, 2.1, 1.9), 0.0).a, vein = 1.0 - smoothstep(0.02, 0.06 + 0.3 * hot * hot, cell + (n - 0.5) * 0.12);
    float area = smoothstep(0.78, 0.22, n - hot * 0.38), m = area * (0.34 * hot * hot + 0.9 * vein);
    heat = max(heat, hot * (0.5 + 0.5 * hot) * m * (0.88 + 0.12 * sin(uTime * 1.7 + p.x * 5.0 + n * 16.0)));
    c = mix(c, vec3(0.03, 0.026, 0.024), 0.85 * area * min(1.0, hot * 1.6)); rough = mix(rough, 0.42, hot * m * 0.6);
  }
}
`;

/** G-buffer layout. */
export const GBUF_OUT = /* glsl */ `
layout(location = 0) out vec4 gAlbedo;  // sqrt albedo, metalness
layout(location = 1) out vec4 gNormal;  // octahedral world normal
layout(location = 2) out vec4 gParams;  // roughness, occlusion, heat, class / 16
layout(location = 3) out vec4 gMotion;  // screen motion relative to the static world
#define CLASS_SOLID 0.0
#define CLASS_THIN 1.0
#define CLASS_GLASS 2.0
#define CLASS_HANDS 3.0
#define CLASS_DYNAMIC 4.0
#define CLASS_LAMP 5.0 // glows by itself: heat = brightness
#define CLASS_FAR 6.0 // town far below: heat = share of sunlight, no probes or lamps
void writeG(vec3 albedo, float metal, vec3 n, float rough, float ao, float heat, float cls, vec2 motion) {
  gAlbedo = vec4(sqrt(saturate(albedo)), metal); gNormal = vec4(octEnc(n), 0.0, 1.0);
  gParams = vec4(clamp(rough, 0.03, 1.0), ao, heat, cls / 16.0); gMotion = vec4(motion, 0.0, 1.0);
}
`;

/** Instance decoding and rigid-body interpolation for the vertex stage. */
export const INSTANCE = /* glsl */ `
in vec4 iPos;    // xyz, body slot (0 = static)
in vec4 iQuat;
in vec4 iHalf;   // half extents, sub id
in vec4 iShape;  // taperL, taperR, slantL, slantR
in vec4 iMat;    // mat + pattern*64 + jag*512 + tone*2048, seed, soot + damage*256, burn + heat*256
uniform sampler2D uBodies;
uniform float uStepsPerFrame;
void bodyPose(float slot, float a, out vec3 p, out vec4 q) {
  int b = int(slot + 0.5); ivec2 t = ivec2((b & 63) * 4, b >> 6);
  vec4 p0 = texelFetch(uBodies, t, 0), q0 = texelFetch(uBodies, t + ivec2(1, 0), 0), p1 = texelFetch(uBodies, t + ivec2(2, 0), 0), q1 = texelFetch(uBodies, t + ivec2(3, 0), 0);
  p = mix(p0.xyz, p1.xyz, a); q = normalize(mix(dot(q0, q1) < 0.0 ? -q0 : q0, q1, a));
}
vec2 motionOf(vec3 now, vec3 before) {
  vec4 a = uPrevViewProj * vec4(now, 1.0), b = uPrevViewProj * vec4(before, 1.0);
  return a.w > 0.02 && b.w > 0.02 ? (b.xy / b.w - a.xy / a.w) * 0.5 : vec2(0.0);
}
`;
