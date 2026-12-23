// Everything opaque writes the same G-buffer. One shader family, assembled from defines:
//   BOX      instanced architecture: unit box corners + per-instance centre / half size (real bevels)
//   ARCH     textures projected along the world axes (walls, floors, ceilings); otherwise mesh UVs
//   LAMP     light diffuser that glows with its lamp's current colour
//   BULB     bulbs and shades: vertex colour = lamp index, share of its light, cloth, fade towards the rim
//   HOLES    destructible wall skin: a mask layer cuts holes
//   VIEWMODEL first-person weapon: its own field of view, pulled towards the eye so that it never clips
import * as THREE from 'three';
import { COMMON } from './glsl.js';
import { V } from './pass.js';

// uniforms every surface shares; the renderer updates them once per frame
export const shared = {
  uCurVP: V(new THREE.Matrix4()), uPrevVP: V(new THREE.Matrix4()), uPrevView: V(new THREE.Matrix4()), uProjNJ: V(new THREE.Matrix4()), uVm: V(new THREE.Vector4(1, 1, 0.35, 0)),
  uTime: V(0), uMasks: V(null), uRoomH: V(2.7), uLightC: V(null), uLod: V(0), uWind: V(0),
};

const VERT = /* glsl */ `
precision highp int; precision highp sampler2D;
uniform mat4 uCurVP, uPrevVP, uPrevView, uProjNJ; uniform vec4 uVm; uniform float uTime;
out vec3 vP, vN, vL; out vec2 vUv; out vec4 vC, vO; flat out vec4 vI; flat out vec3 vYaw;
#ifdef BOX
in vec3 aOff; in vec4 iPos, iHalf;
#endif
#ifdef IDATA
in vec4 iData;
#endif
#ifdef INST_PREV
in mat4 iPrev;
#endif
#ifdef MOVING
uniform mat4 uPrevModel;
#endif
#ifdef LAMP
uniform sampler2D uLightC; flat out vec3 vEm;
#endif
#ifdef BULB
uniform sampler2D uLightC; out vec3 vEb;
#endif
#ifdef VCOLOR
in vec4 color; out vec4 vCol;
#endif
#ifdef USE_SKINNING
uniform mat4 bindMatrix; uniform highp sampler2D boneTexture, uPrevBones;
mat4 boneM(highp sampler2D t, float i) { int s = textureSize(t, 0).x, j = int(i) * 4; ivec2 q = ivec2(j % s, j / s); return mat4(texelFetch(t, q, 0), texelFetch(t, q + ivec2(1, 0), 0), texelFetch(t, q + ivec2(2, 0), 0), texelFetch(t, q + ivec2(3, 0), 0)); }
#endif
#ifdef WOUNDS
uniform mat4 uRest; // mesh units -> metres in the resting stance
out vec3 vB;
#endif
VDECL
void main() {
  vUv = uv; vI = vec4(0.0); vYaw = vec3(1.0, 0.0, 0.0); vec3 lp = position, ln = normal; vec4 w, wp; vec3 n;
#ifdef VCOLOR
  vCol = color;
#endif
#ifdef IDATA
  vI = iData;
#endif
#ifdef BOX
  lp = position * iHalf.xyz + aOff; float cy = cos(iPos.w), sy = sin(iPos.w); vYaw = vec3(cy, sy, 1.0); mat3 Y = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy);
  w = vec4(Y * lp + iPos.xyz, 1.0); n = Y * ln; wp = w; vI.w = iHalf.w; vL = lp; vUv = position.xz;
#elif defined(USE_SKINNING)
  VDEFORM
  vec4 b = bindMatrix * vec4(lp, 1.0);
  #ifdef WOUNDS
  vB = (uRest * b).xyz;
  #endif
  mat4 m = boneM(boneTexture, skinIndex.x) * skinWeight.x + boneM(boneTexture, skinIndex.y) * skinWeight.y + boneM(boneTexture, skinIndex.z) * skinWeight.z + boneM(boneTexture, skinIndex.w) * skinWeight.w;
  w = m * b; n = mat3(m) * (mat3(bindMatrix) * ln); vL = lp;
  mat4 q = boneM(uPrevBones, skinIndex.x) * skinWeight.x + boneM(uPrevBones, skinIndex.y) * skinWeight.y + boneM(uPrevBones, skinIndex.z) * skinWeight.z + boneM(uPrevBones, skinIndex.w) * skinWeight.w; wp = q * b;
#elif defined(VWORLD)
  WORLDCODE
#else
  VDEFORM
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
  M = modelMatrix * instanceMatrix;
  #endif
  w = M * vec4(lp, 1.0); mat3 M3 = mat3(M); n = M3 * (ln / vec3(dot(M3[0], M3[0]), dot(M3[1], M3[1]), dot(M3[2], M3[2]))); vL = lp;
  #ifdef INST_PREV
  wp = iPrev * vec4(lp, 1.0);
  #elif defined(MOVING)
  wp = uPrevModel * vec4(lp, 1.0);
  #else
  wp = w;
  #endif
#endif
#ifdef LAMP
  vEm = texelFetch(uLightC, ivec2(0, int(vI.x + 0.5)), 0).rgb;
#endif
#ifdef BULB
  vEb = texelFetch(uLightC, ivec2(0, int(color.x + 0.5)), 0).rgb * color.y;
#endif
  vN = n; vP = w.xyz;
#ifdef VIEWMODEL
  vec3 s = vec3(uVm.xy, 1.0) * uVm.z; vec4 v = vec4((viewMatrix * w).xyz * s, 1.0); gl_Position = projectionMatrix * v; vC = uProjNJ * v; vO = uProjNJ * vec4((uPrevView * wp).xyz * s, 1.0);
#else
  gl_Position = projectionMatrix * viewMatrix * w; vC = uCurVP * w; vO = uPrevVP * wp;
#endif
#ifdef BULB
  if (color.z < -0.5 && max(vEb.r, max(vEb.g, vEb.b)) < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // the glow of a lamp that is a thing of its own
#endif
}`;

const FRAG = /* glsl */ `
in vec3 vP, vN, vL; in vec2 vUv; in vec4 vC, vO; flat in vec4 vI; flat in vec3 vYaw;
layout(location = 0) out vec4 g0; layout(location = 1) out vec4 g1; layout(location = 2) out vec4 g2; layout(location = 3) out vec4 g3;
uniform sampler2D uMap, uNra, uMasks; uniform vec3 uTint; uniform vec4 uPbr; // rough scale, rough add, metal, bump
uniform vec4 uGrime; uniform vec4 uMisc; // emission, wet, sss, class
uniform float uTile, uTime, uRoomH; uniform vec4 uFlat;
#ifdef LAMP
flat in vec3 vEm;
#endif
#ifdef WOUNDS
in vec3 vB;
#endif
#ifdef VCOLOR
in vec4 vCol;
#endif
#ifdef BULB
in vec3 vEb;
#endif
#ifdef HOLES
uniform highp sampler2DArray uHoles; uniform vec4 uHoleS;
#endif
vec3 toLin(vec3 c) { return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }
FDECL
void main() {
  vec3 Ng = normalize(vN); vec3 T, B; vec2 uv;
#ifndef BOX
  if (!gl_FrontFacing) Ng = -Ng;
#endif
#ifdef ARCH
  vec3 ap = abs(Ng), P = vP, Nl = Ng;
  #ifdef LOCALUV
  P = vL + fract(vI.w * vec3(17.13, 0.0, 9.7)) * uTile; Nl = vec3(Ng.x * vYaw.x - Ng.z * vYaw.y, Ng.y, Ng.x * vYaw.y + Ng.z * vYaw.x); ap = abs(Nl);
  #endif
  if (ap.y > ap.x && ap.y > ap.z) { float s = sign(Nl.y); uv = vec2(P.x, -s * P.z); T = vec3(1.0, 0.0, 0.0); B = vec3(0.0, 0.0, -s); }
  else if (ap.x > ap.z) { float s = sign(Nl.x); uv = vec2(-s * P.z, P.y); T = vec3(0.0, 0.0, -s); B = vec3(0.0, 1.0, 0.0); }
  else { float s = sign(Nl.z); uv = vec2(s * P.x, P.y); T = vec3(s, 0.0, 0.0); B = vec3(0.0, 1.0, 0.0); }
  #ifdef LOCALUV
  T = vec3(T.x * vYaw.x + T.z * vYaw.y, T.y, T.z * vYaw.x - T.x * vYaw.y); B = vec3(B.x * vYaw.x + B.z * vYaw.y, B.y, B.z * vYaw.x - B.x * vYaw.y);
  #endif
  uv /= uTile;
#else
  uv = vUv * uTile; vec3 q0 = dFdx(vP), q1 = dFdy(vP); vec2 s0 = dFdx(uv), s1 = dFdy(uv); vec3 q1p = cross(q1, Ng), q0p = cross(Ng, q0); T = q1p * s0.x + q0p * s1.x; B = q1p * s0.y + q0p * s1.y; float dd = max(dot(T, T), dot(B, B)); float sc = dd == 0.0 ? 0.0 : inversesqrt(dd); T *= sc; B *= sc;
#endif
  FUV
  vec4 a = texture(uMap, uv), t = texture(uNra, uv);
#ifdef ALPHATEST
  if (a.a < 0.5) discard;
#endif
  vec3 alb = mix(uFlat.rgb, toLin(a.rgb), uFlat.w) * uTint; float rough = clamp(t.z * uPbr.x + uPbr.y, 0.04, 1.0), ao = t.w, metal = uPbr.z, emis = uMisc.x, wet = uMisc.y, sss = uMisc.z, cls = uMisc.w;
#ifdef METALMAP
  metal = a.a;
#endif
  vec2 nx = (t.xy * 2.0 - 1.0) * uPbr.w; vec3 N;
#ifdef HOLES
  vec2 hq = vec2(vI.z, vL.y + vI.y); HOLECODE
#endif
#ifdef GRIME
  { float m = fbm(vP.xz * 0.31 + vP.y * 0.23 + 3.7), m2 = vnoise(vP.xz * 1.7 + vP.yy * 1.3); alb *= 1.0 + uGrime.w * ((m - 0.5) * 0.85 + (m2 - 0.5) * 0.3);
    if (abs(Ng.y) < 0.5) { float al = abs(Ng.x) > 0.5 ? vP.z : vP.x, ln = floor(dot(abs(Ng), vP) * 2.0 + 0.5) * 3.7; vec4 k = texture(uMasks, vec2((al + ln) / 3.4, vP.y / uRoomH)); float k2 = texture(uMasks, vec2(al + ln * 1.7, vP.y) / 2.1).g; float w1 = smoothstep(0.42, 0.7, vnoise(vec2(al * 0.27 + ln, ln))), w2 = smoothstep(0.4, 0.66, vnoise(vec2(al * 0.21 - ln, ln + 9.0)));
      float dr = k.r * uGrime.x * w1, bl = k2 * uGrime.y, da = k.b * uGrime.z * w2; alb *= mix(vec3(1.0), vec3(0.62, 0.50, 0.33), sat(dr * 0.9)); alb *= mix(vec3(1.0), vec3(0.74, 0.68, 0.56), sat(bl * 0.6)); alb *= mix(vec3(1.0), vec3(0.50, 0.44, 0.30), sat(da)); rough = mix(rough, 0.36, sat(da * 0.45 + dr * 0.25));
      alb *= mix(0.86, 1.0, smoothstep(0.0, 0.22, vP.y)); }
    else { float k = texture(uMasks, vP.xz / 5.3).g, k3 = texture(uMasks, vP.zx / 13.1 + 0.37).g; float b = sat(k * 0.7 + k3 * 0.6 - 0.25); alb *= mix(vec3(1.0), vec3(0.60, 0.54, 0.42), sat(b * uGrime.y)); }
  }
#endif
#ifdef FLOORWET
  { float f = fbm(vP.xz * 0.19 + 11.0) + (vnoise(vP.xz * 1.1 + 5.0) - 0.5) * 0.10, g = vnoise(vP.xz * 3.3); float w = smoothstep(uGrime.x, uGrime.x + 0.09, f + (g - 0.5) * 0.12); wet = max(wet, w); alb *= mix(1.0, 0.52, w); rough = mix(rough, 0.34, w * 0.85); nx *= 1.0 - 0.45 * w; float pd = smoothstep(uGrime.x + 0.14, uGrime.x + 0.19, f + (g - 0.5) * 0.05); rough = mix(rough, 0.05, pd); nx *= 1.0 - pd; ao = mix(ao, 1.0, pd); alb *= mix(1.0, 0.8, pd); }
#endif
  FSURF
  N = normalize(T * nx.x + B * nx.y + Ng * sqrt(max(0.05, 1.0 - dot(nx, nx))));
#ifdef BULB
  { float e = max(vEb.r, max(vEb.g, vEb.b)), ct = max(vCol.z, 0.0), cl = mix(1.0, 0.55 + 0.75 * lum(a.rgb), ct) * mix(1.0, vCol.w, ct); if (e > 0.004) { alb = vEb / e; emis = min(e * cl, 26.0); cls = 2.0; N = Ng; } else { alb = mix(vec3(0.55, 0.54, 0.50), vec3(0.60, 0.50, 0.36) * a.rgb, ct); rough = mix(0.18, 0.9, ct); metal = 0.0; } }
#endif
#ifdef LAMP
  { vec2 q = vL.xz / max(vec2(0.01), vI.yz); float edge = 1.0 - smoothstep(0.90, 1.0, max(abs(q.x), abs(q.y))); float tubes = 0.80 + 0.20 * cos((q.x) * PI * 3.0) * (1.0 - smoothstep(0.8, 1.0, abs(q.y))); vec2 pr = abs(fract(vL.xz * 62.0) - 0.5); float prism = 0.95 + 0.10 * (pr.x + pr.y);
    float e = max(vEm.r, max(vEm.g, vEm.b)); alb = e > 0.02 ? vEm / e : vec3(0.72, 0.71, 0.66) * a.rgb; alb = mix(alb * vec3(0.72, 0.60, 0.42), alb, 0.62 + 0.38 * edge) ; float dust = texture(uMasks, vP.xz * 0.9).g; alb *= 1.0 - 0.32 * dust; emis = e * tubes * prism; rough = 0.42; metal = 0.0; if (e <= 0.02) alb *= 0.75; cls = e > 0.02 ? 2.0 : 0.0; N = Ng; ao = 1.0; }
#endif
  g0 = vec4(sqrt(clamp(alb, 0.0, 1.0)), ao); g1 = vec4(octEnc(N), rough, cls / 3.0); g2 = vec4(metal, emisEnc(emis), wet, sss);
  vec2 cu = vC.xy / vC.w, pr = vO.xy / vO.w; g3 = vec4((cu - pr) * 0.5, 0.0, 1.0);
}`;

let white = null, flatN = null;
const tex1 = (r, g, b, a) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
export const whiteTex = () => white || (white = tex1(255, 255, 255, 255));
export const flatTex = () => flatN || (flatN = tex1(128, 128, 255, 255));

// o: {map, nra, tint, tile, rough:[scale, add], metal, bump, grime:[drips, blotches, damp, macro], emis, wet, sss, cls,
//     defines:{}, code:{vdecl, vdeform, fdecl, fuv, fsurf}, uniforms, side}
export function surface(o = {}) {
  const d = { ...(o.defines || {}) }; if (o.grime) d.GRIME = 1; const c = o.code || {};
  const put = (s) => s.replace('VDECL', () => c.vdecl || '').replaceAll('VDEFORM', () => c.vdeform || '').replace('WORLDCODE', () => c.vworld || '').replace('FDECL', () => c.fdecl || '').replace('FUV', () => c.fuv || '').replace('FSURF', () => c.fsurf || '').replace('HOLECODE', () => c.hole || '');
  const m = new THREE.ShaderMaterial({
    name: o.name || 'surface', glslVersion: THREE.GLSL3, vertexShader: put(VERT), fragmentShader: COMMON + put(FRAG), defines: d, side: o.side || THREE.FrontSide,
    uniforms: { ...shared, uMap: V(o.map || whiteTex()), uNra: V(o.nra || flatTex()), uTint: V(new THREE.Vector3(...(o.tint || [1, 1, 1]))), uPbr: V(new THREE.Vector4(o.rough ? o.rough[0] : 1, o.rough ? o.rough[1] : 0, o.metal || 0, o.bump ?? 1)),
      uGrime: V(new THREE.Vector4(...(o.grime || [0, 0, 0, 0]))), uMisc: V(new THREE.Vector4(o.emis || 0, o.wet || 0, o.sss || 0, o.cls || 0)), uTile: V(o.tile || 1), uFlat: V(new THREE.Vector4(...(o.avg || [0, 0, 0]), o.flat ?? 1)), ...(o.uniforms || {}) },
  });
  if (d.MOVING) m.uniforms.uPrevModel = V(new THREE.Matrix4()); if (o.skinned) m.uniforms.uPrevBones = V(null);
  return m;
}

// ---- box geometry with real bevels, sized per instance ------------------------------------------------
export function boxGeometry(bevel = 0) {
  const pos = [], nor = [], off = [], uv = [], idx = []; const key = new Map();
  for (let ax = 0; ax < 3; ax++) for (const s of [1, -1]) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3, base = pos.length / 3;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0], n = [0, 0, 0], o = [0, 0, 0]; p[ax] = s; p[u] = a; p[v] = b; n[ax] = s; o[u] = -a * bevel; o[v] = -b * bevel; key.set(`${p.join()}|${ax}`, pos.length / 3); pos.push(...p); nor.push(...n); off.push(...o); uv.push((a + 1) / 2, (b + 1) / 2); }
    if (s > 0) idx.push(base, base + 1, base + 2, base, base + 2, base + 3); else idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  if (bevel > 0) {
    const tri = (a, b, c) => { // wind so that the face looks outwards
      const P = (i) => [pos[i * 3] + off[i * 3], pos[i * 3 + 1] + off[i * 3 + 1], pos[i * 3 + 2] + off[i * 3 + 2]], A = P(a), B = P(b), C = P(c); const e = B.map((x, i) => x - A[i]), f = C.map((x, i) => x - A[i]); const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; if (n[0] * A[0] + n[1] * A[1] + n[2] * A[2] > 0) idx.push(a, b, c); else idx.push(a, c, b); };
    for (let e = 0; e < 3; e++) { const u = (e + 1) % 3, v = (e + 2) % 3; for (const a of [-1, 1]) for (const b of [-1, 1]) { const q = (k, ax) => { const p = [0, 0, 0]; p[e] = k; p[u] = a; p[v] = b; return key.get(`${p.join()}|${ax}`); }; const A = q(-1, u), B = q(1, u), C = q(1, v), D = q(-1, v); tri(A, B, C); tri(A, C, D); } }
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) { const k = [a, b, c].join(); tri(key.get(`${k}|0`), key.get(`${k}|1`), key.get(`${k}|2`)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aOff', new THREE.Float32BufferAttribute(off, 3)); g.setIndex(idx); return g;
}

// a growable set of instanced boxes: {x,y,z,yaw,hx,hy,hz,seed} plus optional 4 floats of data
export class Boxes {
  constructor(material, { bevel = 0, data = false, max = 0 } = {}) {
    this.items = []; this.material = material; this.data = data; this.max = max; this.base = boxGeometry(bevel); material.defines.BOX = 1; if (data) material.defines.IDATA = 1;
  }
  add(x, y, z, yaw, hx, hy, hz, seed = Math.random(), d = null) { this.items.push([x, y, z, yaw, hx, hy, hz, seed, d]); return this.items.length - 1; }
  addAABB(b, seed, d) { return this.add((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2, 0, (b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2, seed, d); }
  build() {
    const n = this.items.length, cap = Math.max(1, n, this.max), g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'uv', 'aOff']) g.setAttribute(k, this.base.attributes[k]); g.setIndex(this.base.index);
    const A = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), D = this.data ? new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4) : null;
    g.setAttribute('iPos', A); g.setAttribute('iHalf', B); if (D) g.setAttribute('iData', D); this.A = A; this.B = B; this.D = D; g.instanceCount = n; this.items.forEach((it, i) => this.set(i, it));
    this.geo = g; this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; return this.mesh;
  }
  set(i, it) { this.A.setXYZW(i, it[0], it[1], it[2], it[3]); this.B.setXYZW(i, it[4], it[5], it[6], it[7]); if (this.D && it[8]) this.D.setXYZW(i, ...it[8]); }
  // run-time additions and moves (needs `max` at construction)
  place(i, x, y, z, yaw, hx, hy, hz) { const it = this.items[i]; it[0] = x; it[1] = y; it[2] = z; it[3] = yaw; it[4] = hx; it[5] = hy; it[6] = hz; this.set(i, it); }
  refresh() { const n = Math.min(this.items.length, this.A.count); for (let i = this.geo.instanceCount; i < n; i++) this.set(i, this.items[i]); this.geo.instanceCount = n; this.touch(); }
  hide(i) { this.B.setXYZW(i, 0, 0, 0, 0); this.B.needsUpdate = true; this.A.setY(i, -50); this.A.needsUpdate = true; }
  touch() { this.A.needsUpdate = this.B.needsUpdate = true; if (this.D) this.D.needsUpdate = true; }
}
