import { layer } from '../shared/layers';
import { PICTURES } from '../shared/tones';
import { HEAD } from './glsl';
import { GBUF_OUT, INSTANCE, SURFACE } from './surface.glsl';

/**
 * Vertex stage for every element. GEOM selects how local vertices are produced:
 * 0 box (corner signs, face axis), 1 mesh, 2 fracture library, 3 splintered timber.
 */
export const ELEMENT_VS = /* glsl */ `
${HEAD}
${INSTANCE}
#if GEOM == 0 || GEOM == 3
in vec4 aCorner;
#endif
#if GEOM == 3
in vec4 aSpike;   // cell y, cell z, cell hash, 0 body / 1 base / 2 tip
#endif
#if GEOM == 1
in vec3 aPos; in vec4 aNrm; in vec2 aUv; in float aLayer;
#ifdef TINTED
in vec4 aTint; out vec4 vTint; out float vPart;
#endif
uniform vec3 uMeshHalf;
#endif
#if GEOM == 2
uniform sampler2D uFragTex;
#endif
uniform sampler2D uMatTab;
uniform float uBevel;
#ifndef SHADOW
out vec3 vL, vN, vW; out vec4 vQ, vA, vB, vS, vH;
out vec2 vMotion;
#if GEOM == 1
out vec3 vUv;
#endif
#else
uniform mat4 uShadowVP;
#endif
#if defined(PANE)
out vec2 vPane; out float vDesign;
#endif

float h1(float n) { return fract(sin(n) * 43758.5453); }

void main() {
  float mat = mod(iMat.x, 64.0), seed = iMat.y;
  vec3 h = iHalf.xyz; vec3 p, n;
#if GEOM == 0 || GEOM == 3
  vec3 s = aCorner.xyz; int ax = int(aCorner.w + 0.5);
  vec4 m2 = texelFetch(uMatTab, ivec2(int(mat + 0.5), 2), 0);
  float mn = min(h.x, min(h.y, h.z));
  float b = min(m2.y, mn * 0.3) * uBevel;
  vec3 inset = vec3(b);
  if (ax == 0) inset.x = 0.0; else if (ax == 1) inset.y = 0.0; else inset.z = 0.0;
  p = s * (h - inset);
#ifndef SHADOW
  // Hand-cut stones: faces slightly proud, sunken and out of true.
  if (m2.z < 0.5 && mn > 0.1) {
    float k = seed * 0.013 + s.x * 1.7 + s.y * 3.1 + s.z * 5.3;
    p.z -= s.z * (h1(k) * 0.55 + h1(seed * 0.071 + s.z) * 0.45) * 0.022 * step(0.5, uBevel);
  }
#endif
  float right = step(0.0, s.x), tp = mix(iShape.x, iShape.y, right), sl = mix(iShape.z, iShape.w, right);
  p.x = p.x * (1.0 + tp * p.z / h.z) + sl * p.y / h.y;
  if (ax == 0) n = normalize(vec3(s.x, -s.x * sl / h.y, -h.x * tp / h.z)); else n = ax == 1 ? vec3(0.0, s.y, 0.0) : vec3(0.0, 0.0, s.z);
#if GEOM == 3
  float jag = floor(mod(iMat.x, 2048.0) / 512.0), leftJ = mod(jag, 2.0), rightJ = floor(jag / 2.0);
  if (aSpike.w > 0.5) {
    float on = s.x < 0.0 ? leftJ : rightJ, r = h1(seed * 0.37 + aSpike.z * 7.7 + s.x);
    float L = (0.06 + 0.94 * r * r) * min(0.5, 2.6 * max(h.y, h.z)) * on;
    vec2 yz = aSpike.xy;
    if (aSpike.w > 1.5) yz += (vec2(h1(seed + aSpike.z), h1(seed * 1.7 + aSpike.z)) - 0.5) * 0.3;
    p = vec3(s.x * (h.x + (aSpike.w > 1.5 ? L : 0.0)), yz * h.yz); n = vec3(0.0);
  }
#endif
#elif GEOM == 1
  p = aPos * (h / uMeshHalf); n = aNrm.xyz;
#else
  int cellId = int(iHalf.w + 0.5);
  vec4 t0 = texelFetch(uFragTex, ivec2(gl_VertexID * 2, cellId), 0), t1 = texelFetch(uFragTex, ivec2(gl_VertexID * 2 + 1, cellId), 0), c0 = texelFetch(uFragTex, ivec2(textureSize(uFragTex, 0).x - 1, cellId), 0);
  n = normalize(t1.xyz / h);
  p = (t0.xyz - c0.xyz) * h;
#endif

  vec3 wp, pp; vec4 q;
  if (iPos.w > 0.5) {
    vec3 bp; vec4 bq; bodyPose(iPos.w, uAlpha, bp, bq);
    q = qmul(bq, iQuat); wp = bp + qrot(bq, iPos.xyz + qrot(iQuat, p));
#ifndef SHADOW
    bodyPose(iPos.w, uAlpha - uStepsPerFrame, bp, bq);
    pp = bp + qrot(bq, iPos.xyz + qrot(iQuat, p));
#endif
  } else { q = iQuat; wp = iPos.xyz + qrot(iQuat, p); pp = wp; }

#ifdef SHADOW
  gl_Position = uShadowVP * vec4(wp, 1.0);
  #ifndef PANE
  gl_Position.z = max(gl_Position.z, -gl_Position.w);
  #endif
#else
  gl_Position = uViewProj * vec4(wp, 1.0);
  vL = p; vN = n; vW = wp; vQ = q;
  vA = vec4(mat, floor(mod(iMat.x, 512.0) / 64.0) + 8.0 * floor(iMat.x / 2048.0), seed, iPos.w > 0.5 ? 1.0 : 0.0);
  vB = vec4(mod(iMat.z, 256.0), floor(iMat.z / 256.0), mod(iMat.w, 256.0), floor(iMat.w / 256.0)) / 255.0;
  vS = iShape; vH = vec4(h, iHalf.w);
  vMotion = iPos.w > 0.5 ? motionOf(wp, pp) : vec2(0.0);
  #if GEOM == 1
  vUv = vec3(aUv.x * 8.0, 1.0 - aUv.y * 8.0, aLayer);
  #ifdef CYL
  // Grain runs along the axis; coordinates are in metres.
  vec4 mt = texelFetch(uMatTab, ivec2(int(mat + 0.5), 0), 0);
  vUv = aLayer < 0.5 ? vec3(p.y, aUv.x * 8.0 * 6.2832 * h.x, mt.x) : vec3(p.xz, mt.z); vUv.xy += h1(seed) * 7.0;
  #endif
  #ifdef TINTED
  vTint = aTint * 2.0; vPart = aNrm.w * 2.54;
  #endif
  #endif
  #if GEOM == 2
  // Texture coordinates continue those of the unbroken block.
  vL = t0.xyz * h; vA.w += t0.w * 2.0;
  #endif
#endif
#ifdef PANE
  float s0 = iMat.y; vec4 g = vec4(mod(s0, 16.0), mod(floor(s0 / 16.0), 16.0), mod(floor(s0 / 256.0), 16.0), floor(s0 / 4096.0));
  vPane = (g.xy + 0.5 + 0.5 * p.xy / h.xy) / g.zw; vDesign = iHalf.w;
#endif
}`;

export const ELEMENT_FS = /* glsl */ `
${HEAD}
${SURFACE}
${GBUF_OUT}
in vec3 vL, vN, vW; in vec4 vQ, vA, vB, vS, vH;
in vec2 vMotion;
#if GEOM == 1
in vec3 vUv;
#ifdef TINTED
in vec4 vTint; in float vPart;
#endif
#endif

vec3 mortar(float n) { return mix(vec3(0.20, 0.175, 0.14), vec3(0.34, 0.31, 0.26), n); }

const float PICS[15] = float[15](${PICTURES.map((p) => `${layer(p)}.0`).join(', ')});

void main() {
  int mi = int(vA.x + 0.5); float seed = vA.z, pt = floor(vA.y + 0.5), pat = mod(pt, 8.0); int tone = int(pt / 8.0);
  vec4 m0 = texelFetch(uMatTab, ivec2(mi, 0), 0), m1 = texelFetch(uMatTab, ivec2(mi, 1), 0), m2 = texelFetch(uMatTab, ivec2(mi, 2), 0), m4 = texelFetch(uMatTab, ivec2(mi, 4), 0);
  vec3 dye = tone > 0 && m2.z != 5.0 ? texelFetch(uMatTab, ivec2(tone, 3), 0).rgb * m4.x : m1.rgb;
  float dynamic = mod(vA.w, 2.0), soot = vB.x, damage = vB.y, burn = vB.z, hot = vB.w;
  vec3 r3 = hash31(seed + 0.5);
  vec3 dLx = dFdx(vL), dLy = dFdy(vL);
  vec3 L = vL, c, nl; float rough, ao = 1.0, metal, height = 0.5, heat = 0.0;

#if GEOM == 1
  vec2 uv = vUv.xy; float layer = floor(vUv.z + 0.5);
  #ifdef CYL
  uv /= layerScale(layer);
  #endif
  Tex t = fetchLayer(layer, uv, dFdx(uv), dFdy(uv));
  #ifdef CUT
  if (texelFetch(uLayerTab, ivec2(int(layer), 0), 0).b > 0.5 && t.h < 0.4) discard;
  #endif
  // Screen-space cotangent frame: props have their own unwrapped uvs.
  vec3 N = normalize(vN); vec2 du = dFdx(uv), dv = dFdy(uv);
  vec3 a1 = cross(dLy, N), a2 = cross(N, dLx), T = a1 * du.x + a2 * dv.x, B = a1 * du.y + a2 * dv.y;
  float inv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
  nl = normalize(T * inv * t.n.x + B * inv * t.n.y + N * t.n.z);
  c = t.c * (1.0 + (r3.x - 0.5) * 0.14); rough = t.rough; ao = t.ao; metal = t.metal; height = t.h;
  #ifdef CYL
  c *= dye; rough *= m2.x;
  #endif
  #ifdef TINTED
  c *= vTint.rgb; rough = min(rough * vTint.a, 1.0);
  #endif
  #ifndef CYL
  if (tone > 0
    #ifdef TINTED
    && vPart < 0.5
    #endif
  ) c *= dye / m4.x;
  #endif
#else
  vec3 N = dot(vN, vN) < 0.05 ? normalize(cross(dLx, dLy)) : normalize(vN), a = abs(N);
  bool spike = dot(vN, vN) < 0.05;
  int ax = a.z >= max(a.x, a.y) - 0.001 ? 2 : a.y >= a.x ? 1 : 0;
  #if GEOM == 2
  bool inner = vA.w > 1.5;
  #else
  bool inner = spike;
  #endif
  float layer = inner ? m0.w : ax == 2 ? m0.x : ax == 1 ? (N.y > 0.0 ? m0.y : m4.w >= 0.0 ? m4.w : m0.x) : m0.z;
  vec3 T = ax == 0 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), B = ax == 1 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec2 uv = ax == 2 ? L.xy : ax == 1 ? L.xz : L.zy, dx = ax == 2 ? dLx.xy : ax == 1 ? dLx.xz : dLx.zy, dy = ax == 2 ? dLy.xy : ax == 1 ? dLy.xz : dLy.zy;

  // Distance to the element's own edges on this face.
  vec3 q = L / vH.xyz;
  float xl = -vH.x * (1.0 + vS.x * q.z) + vS.z * q.y, xr = vH.x * (1.0 + vS.y * q.z) + vS.w * q.y;
  vec3 e3 = vec3(min(L.x - xl, xr - L.x), vH.yz - abs(L.yz));
  float edge = ax == 2 ? min(e3.x, e3.y) : ax == 1 ? min(e3.x, e3.z) : min(e3.y, e3.z);
  float jd = 1e3, cellId = 0.0; vec2 jdir = vec2(0.0);
  float kind = m2.z;

  // Smaller stones on one block: identical to subStones() in shared/elements.ts.
  if (kind < 0.5 && pat > 0.5 && pat < 3.5 && !inner && ax != 0) {
    float r1 = (mod(seed, 256.0) / 255.0 - 0.5) * 0.5, r2 = (floor(seed / 256.0) / 255.0 - 0.5) * 0.5;
    if (pat < 1.5) { jd = abs(q.x - r1) * vH.x; cellId = step(r1, q.x); jdir = vec2(sign(q.x - r1), 0.0); }
    else if (pat < 2.5) {
      bool up = q.y > 0.0; float j = up ? r1 * 0.8 - 0.18 : r2 * 0.8 + 0.18, d1 = abs(q.x - j) * vH.x, d2 = ax == 2 ? abs(q.y) * vH.y : 1e3;
      cellId = (up ? 0.0 : 2.0) + step(j, q.x); jd = min(d1, d2); jdir = d1 < d2 ? vec2(sign(q.x - j), 0.0) : vec2(0.0, sign(q.y));
    } else {
      float j = r1 * 0.6 - 0.1, d1 = abs(q.x - j) * vH.x; jd = d1; jdir = vec2(sign(q.x - j), 0.0); cellId = step(j, q.x);
      if (q.x > j && ax == 2) { float d2 = abs(q.y) * vH.y; if (d2 < jd) { jd = d2; jdir = vec2(0.0, sign(q.y)); } cellId += step(0.0, q.y); }
    }
  }
  bool books = pat > 3.5 && pat < 4.5 && ax != 0 && kind > 0.5 && kind < 2.5;
  vec3 rc = hash31(seed + cellId * 17.3 + 3.0);
  float sc = 1.0 / layerScale(layer);
  vec2 off = rc.xy * 9.0 + (ax == 1 ? 0.37 : 0.0), flip = kind < 0.5 ? vec2(rc.z > 0.5 ? 1.0 : -1.0, rc.x > 0.5 ? 1.0 : -1.0) : vec2(1.0);
  Tex t = fetchLayer(layer, uv * sc * flip + off, dx * sc * flip, dy * sc * flip);
  t.n.xy *= flip;
  c = t.c * dye; rough = t.rough * m2.x; ao = t.ao; metal = t.metal; height = t.h;
  vec3 nz1 = textureLod(uNoise, L * 0.31 + r3 * 5.0, 0.0).rgb, nz2 = textureLod(uNoise, L * 1.9 + r3 * 3.0, 0.0).rgb;
  float px = length(dLx) + length(dLy);
  vec2 tilt = vec2(0.0);

  if (kind < 0.5) {
    // ---- stone
    float v = (rc.x - 0.5) * 2.0 * m1.w + (nz1.r - 0.5) * 0.5;
    c *= (1.0 + v) * mix(vec3(1.06, 1.0, 0.9), vec3(0.93, 1.0, 1.08), rc.y * 0.6 + nz1.g * 0.4);
    tilt += (rc.yz - 0.5) * 0.09;
    if (inner) { c *= 1.12; rough = max(rough, 0.8); }
    else {
      float w = (height - 0.5) * 0.02 + (nz2.g - 0.5) * 0.026, d = min(edge, jd), aa = px * 0.7;
      float groove = 1.0 - smoothstep(0.004 - aa, 0.021 + aa, d + w);
      groove *= 0.021 / (0.021 + aa * 0.5);
      if (jd < edge) tilt += jdir * groove * 0.9;
      // Knocked-off arrises show paler stone.
      float chip = smoothstep(0.05, 0.0, edge + w * 1.6) * smoothstep(0.45, 0.7, nz2.b) * (1.0 - groove);
      c = mix(c, c * 1.35 + 0.03, chip * 0.6);
      if (m2.w > 0.5) { c = mix(c, mortar(nz2.b) * (0.6 + 0.4 * height), groove * 0.85); rough = mix(rough, 0.96, groove); metal *= 1.0 - groove; }
      ao *= 1.0 - groove * 0.62;
      t.n.xy *= 1.0 - groove * 0.5;
    }
  } else if (kind < 1.5) {
    // ---- timber
    c *= 1.0 + (rc.x - 0.5) * 2.0 * m1.w + (nz1.r - 0.5) * 0.35;
    if (inner) { c = c * 1.9 + vec3(0.05, 0.03, 0.012); rough = 0.85; }
    else {
      float aa = px * 0.7, g = 1.0 - smoothstep(0.0, 0.012 + aa, edge + (nz2.g - 0.5) * 0.008); g *= 0.012 / (0.012 + aa * 0.6);
      c *= 1.0 - g * 0.55; ao *= 1.0 - g * 0.5;
      // Iron nails at the ends of boards.
      if (ax == 1 && vH.y < 0.06 && vH.x > 0.3 && m2.w > 0.5) {
        vec2 k = vec2(vH.x - abs(L.x) - 0.07, abs(L.z) - vH.z * 0.55); float d = length(k);
        float nail = 1.0 - smoothstep(0.006 - aa * 0.4, 0.0085 + aa * 0.4, d);
        c = mix(c, vec3(0.05, 0.045, 0.04), nail); rough = mix(rough, 0.55, nail); metal = max(metal, nail * 0.8); ao *= 1.0 - 0.35 * smoothstep(0.02, 0.008, d) * (1.0 - nail);
      }
    }
  } else if (kind > 3.5) {
    // ---- modern: true surfaces and thin crisp joints
    c *= 1.0 + (rc.x - 0.5) * 2.0 * m1.w + (nz1.r - 0.5) * m1.w;
    if (ax == 1 && N.y < 0.0 && m4.w >= 0.0) c *= 1.2;
    if (kind > 4.5 && !inner) {
      // Pictures, rugs and screens show one image across their widest face; the weave lies on top.
      bool flat2 = vH.y < min(vH.x, vH.z);
      if (flat2 ? ax == 1 && N.y > 0.0 : ax == 2 && N.z > 0.0) {
        vec2 pv = flat2 ? vec2(q.x, -q.z) : q.xy, pd = flat2 ? vec2(vH.x, -vH.z) : vH.xy;
        Tex pic = fetchLayer(PICS[tone], pv * 0.5 + 0.5, dx / (2.0 * pd), dy / (2.0 * pd));
        c = pic.c * mix(1.0, t.c.g * m4.x, m4.y > 0.0 ? 0.0 : 0.35); rough = m4.y > 0.0 ? 0.12 : mix(pic.rough, t.rough, 0.3); metal = pic.metal; ao = pic.ao; t.n.xy = t.n.xy * (m4.y > 0.0 ? 0.0 : 0.5) + pic.n.xy;
        if (m4.y > 0.0) c *= pat > 4.5 && (dynamic < 0.5 || pat > 5.5) ? 1.0 : 0.02;
      } else if (m4.y <= 0.0) c = t.c * m4.x * vec3(0.55, 0.51, 0.45);
    }
    if (inner) rough = max(rough, 0.7);
    else {
      if (m4.z > 0.0 && dynamic < 0.5) {
        float aa = px * 0.6, w = m4.z, g = (1.0 - smoothstep(w - aa * 0.5, w + aa, edge)) * w / (w + aa * 0.7);
        c *= 1.0 - g * 0.7; ao *= 1.0 - g * 0.5; rough = mix(rough, 0.8, g);
        tilt += (rc.yz - 0.5) * 0.004;
      }
      if (metal < 0.5 && m2.y > 0.01) ao *= 0.8 + 0.2 * smoothstep(0.0, m2.y * 1.6, edge);
      if (pat > 6.5 && ax == 2) { c = vec3(0.84, 0.87, 0.87); metal = 1.0; rough = 0.035; ao = 1.0; t.n.xy = vec2(0.0); }
    }
  } else {
    c *= 1.0 + (rc.x - 0.5) * 2.0 * m1.w + (nz1.r - 0.5) * 0.25;
    if (books) {
      // Row of spines: width, height and leather colour differ per volume.
      float w = 0.052, x = L.x / w + r3.x * 7.0, i = floor(x), f = fract(x); vec3 rb = hash31(i * 3.7 + seed);
      float hgt = vH.y * (1.0 - rb.y * 0.36) * 2.0 - vH.y, gap = smoothstep(0.0, 0.09, min(f, 1.0 - f));
      vec3 dye = rb.x < 0.3 ? vec3(0.34, 0.08, 0.05) : rb.x < 0.5 ? vec3(0.08, 0.13, 0.09) : rb.x < 0.68 ? vec3(0.07, 0.09, 0.17) : vec3(0.30, 0.19, 0.10);
      if (tone > 0) dye = rb.x < 0.42 ? vec3(0.62, 0.6, 0.55) : rb.x < 0.56 ? vec3(0.05) : rb.x < 0.68 ? vec3(0.42, 0.33, 0.22) : rb.x < 0.78 ? vec3(0.06, 0.1, 0.2) : rb.x < 0.88 ? vec3(0.4, 0.12, 0.05) : vec3(0.16, 0.24, 0.17);
      c = (tone > 0 ? vec3(0.42) : t.c) * dye * (0.7 + 0.7 * rb.z) * 1.6;
      if (ax == 2) {
        tilt.x += (f - 0.5) * 1.5; ao *= gap;
        float band = smoothstep(0.03, 0.02, abs(abs(L.y + 0.01) - vH.y * 0.42)) + smoothstep(0.012, 0.006, abs(L.y - vH.y * 0.1));
        if (rb.z > 0.45 && tone == 0) { c = mix(c, vec3(0.75, 0.52, 0.18), band * 0.85); metal = max(metal, band * 0.8); rough = mix(rough, 0.4, band); }
        if (L.y > hgt) { c = vec3(0.008); ao = 0.1; rough = 1.0; }
      } else if (ax == 1 && N.y > 0.0) { c = vec3(0.42, 0.36, 0.25) * (0.8 + 0.4 * fract(L.x * 90.0)); ao *= gap * 0.6; rough = 0.95; metal = 0.0; }
    }
    ao *= 0.75 + 0.25 * smoothstep(0.0, 0.03, edge);
  }

  // Damp and moss creep up from the ground and settle on ledges.
  if (kind < 0.5 && dynamic < 0.5 && !inner) {
    vec3 n0 = qrot(vQ, N); float up = n0.y, low = smoothstep(2.6, -0.4, vW.y - (nz1.b - 0.5) * 3.0);
    float grow = low * 0.75 + saturate(up) * 0.35 * step(3.0, vW.y) - 0.42 + (textureLod(uNoise, vW * 0.21, 0.0).r - 0.5) * 1.5 + (0.5 - height) * 0.35;
    float ms = smoothstep(0.1, 0.42, grow) * m2.w * skyVis(vW + n0 * 0.8);
    if (ms > 0.01) { c = mix(c, vec3(0.055, 0.072, 0.022) * (0.55 + nz2.r + height * 0.5), ms * 0.75); rough = mix(rough, 0.97, ms); }
    // Rain streaks and grime.
    float streak = textureLod(uNoise, vec3(vW.x * 0.9 + vW.z * 0.9, vW.y * 0.07, 0.3), 0.0).g;
    c *= mix(1.0, 0.68, smoothstep(0.5, 0.78, streak) * (ax == 1 ? 0.2 : 0.8) * m2.w);
  }
  // Cracks grow with damage.
  if (damage > 0.02 && !inner) {
    float k = textureLod(uNoise, L * 1.35 + r3 * 7.0, 0.0).a + (nz2.g - 0.5) * 0.12, w = 0.012 + damage * 0.045, crack = 1.0 - smoothstep(0.0, w + px, k);
    crack *= smoothstep(0.0, 0.25, damage + nz1.g * 0.4 - 0.25); c *= 1.0 - crack * 0.85; ao *= 1.0 - crack * 0.6;
  }
  vec3 Tn = normalize(T - N * dot(T, N)), Bn = normalize(B - N * dot(B, N));
  nl = normalize(Tn * (t.n.x + tilt.x) + Bn * (t.n.y + tilt.y) + N * t.n.z);
#endif

  vec3 n = normalize(qrot(vQ, nl));
  if (dynamic < 0.5) soot = max(soot, sootAt(vW, n));
  applyFire(c, rough, metal, heat, soot, burn, hot, L + r3, height);
  #if GEOM == 2 || GEOM == 1
  if (hot > 0.0 && metal > 0.5) heat = max(heat, hot);
  #endif
  float cls = dynamic > 0.5 ? CLASS_DYNAMIC : CLASS_SOLID;
  // Lit: glows while fixed to the building and fed with power. Lamp: wherever it is.
  if (m4.y > 0.0 && pat > 4.5 && (dynamic < 0.5 || pat > 5.5)) { cls = CLASS_LAMP; heat = m4.y * (1.0 - soot * 0.9); }
  #ifdef TINTED
  if (vPart > 1.5) {
    if (pat > 4.5 && (dynamic < 0.5 || pat > 5.5)) { cls = CLASS_LAMP; heat = 1.0 - soot * 0.9; } else c *= 0.55;
  }
  #endif
  writeG(c, metal, n, rough, ao, heat, cls, vMotion);
}`;

/** Leaded stained-glass panes: opaque in the G-buffer, lit from behind by the lighting pass. */
export const PANE_FS = /* glsl */ `
${HEAD}
${SURFACE}
${GBUF_OUT}
in vec3 vL, vN, vW; in vec4 vQ, vA, vB, vS, vH;
in vec2 vMotion, vPane; in float vDesign;
uniform sampler2DArray uGlass;
void main() {
  vec4 g = texture(uGlass, vec3(vPane, vDesign));
  float lead = g.a;
  vec3 w = textureLod(uNoise, vec3(vPane * vec2(3.0, 7.0), vDesign * 0.17), 0.0).rgb, q = textureLod(uNoise, vec3(floor(vPane * vec2(12.0, 26.0)) * 0.37, 0.4), 0.0).rgb;
  vec3 n = normalize(vN + vec3((w.xy - 0.5) * 0.16 + (q.xy - 0.5) * 0.22, 0.0) * (1.0 - lead));
  n = normalize(qrot(vQ, n));
  float soot = sootAt(vW, n);
  writeG(mix(g.rgb * (1.0 - soot * 0.8), vec3(0.09, 0.09, 0.1), lead), 0.0, n, mix(0.08 + soot * 0.6, 0.6, lead), 1.0, 0.0, lead > 0.5 ? CLASS_SOLID : CLASS_GLASS, vMotion);
}`;

export const SHADOW_FS = /* glsl */ `precision mediump float; void main() {}`;
/** Colour of sunlight after passing a window, rendered into the castle-wide shadow map. */
export const PANE_SHADOW_FS = /* glsl */ `
precision highp float; precision highp sampler2DArray;
in vec2 vPane; in float vDesign; uniform sampler2DArray uGlass; out vec4 o;
void main() { vec4 g = texture(uGlass, vec3(vPane, vDesign)); o = vec4(g.rgb * (1.0 - g.a), gl_FragCoord.z); }`;
