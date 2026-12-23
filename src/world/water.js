// Standing water: one level over all flooded cells. A volume of choppy water that loops in space and
// time gives the fine waves and the light they focus on the bottom; a small wave equation around the
// camera carries every step, splash and bullet. Blood spreads in it, light things float on it.
import * as THREE from 'three';
import { COMMON, CAMERA, VOXEL, PROBES, LIGHTS, BRDF } from '../render/glsl.js';
import { GI_SHADE } from '../render/gi.js';
import { LV_SAMPLE } from '../render/shaders.js';
import { Pass, target, V } from '../render/pass.js';
import { rand, clamp, hash1 } from '../core/math.js';

const TAU = Math.PI * 2, WN = 128, WF = 64; // texels, frames
const RN = 288, RS = 0.085, DROPS = 14, DYES = 6; // ripples: texels, metres per texel
export const DRY = -99;

let chop = null;
// r, g: slopes; b: light focused on the bottom (square root, mean 1/3); a: height
function choppy() {
  if (chop) return chop; const N = WN, n2 = N * N, D = new Uint8Array(n2 * WF * 4), W = []; let s = 11; const R = () => hash1(s++ * 1.37 + 0.11);
  while (W.length < 26) { const a = R() * TAU, k = 2 + 8.5 * R() ** 1.4, kx = Math.round(Math.cos(a) * k), kz = Math.round(Math.sin(a) * k), m = Math.hypot(kx, kz); if (m < 1.9) continue; W.push({ kx, kz, m, a: m ** -1.75 * (0.6 + 0.8 * R()), p: R() * TAU, n: Math.max(1, Math.round(2.05 * Math.sqrt(m))) }); }
  let v = 0; for (const w of W) v += (w.a * w.m) ** 2 / 4; v = 1 / Math.sqrt(v); for (const w of W) { w.sx = w.a * w.kx * v; w.sz = w.a * w.kz * v; w.h = w.a * v; w.cz = new Float32Array(N); w.sn = new Float32Array(N); for (let z = 0; z < N; z++) { w.cz[z] = Math.cos((TAU * w.kz * z) / N); w.sn[z] = Math.sin((TAU * w.kz * z) / N); } w.cx = new Float32Array(N); w.xx = new Float32Array(N); }
  const X = new Float32Array(n2), Z = new Float32Array(n2), H = new Float32Array(n2), C = new Float32Array(n2), B = new Float32Array(n2), foc = 0.0235 * N;
  for (let f = 0; f < WF; f++) {
    X.fill(0); Z.fill(0); H.fill(0); for (const w of W) { const ph = w.p - (TAU * w.n * f) / WF; for (let x = 0; x < N; x++) { const a = (TAU * w.kx * x) / N + ph; w.cx[x] = Math.cos(a); w.xx[x] = Math.sin(a); } const { cx, xx, cz, sn, sx, sz, h } = w; for (let z = 0, q = 0; z < N; z++) { const c = cz[z], d = sn[z]; for (let x = 0; x < N; x++, q++) { const si = xx[x] * c + cx[x] * d; X[q] -= sx * si; Z[q] -= sz * si; H[q] += h * (cx[x] * c - xx[x] * d); } } }
    // light through the surface: bent by the slope, piled up where the waves act as lenses
    C.fill(0); for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const q = z * N + x, qx = z * N + ((x + 1) & (N - 1)), qz = ((z + 1) & (N - 1)) * N + x; for (let k = 0; k < 4; k++) { const u = (k & 1) * 0.5, w = (k >> 1) * 0.5, sx = X[q] + (X[qx] - X[q]) * u + (X[qz] - X[q]) * w, sz = Z[q] + (Z[qx] - Z[q]) * u + (Z[qz] - Z[q]) * w; const px = x + u + sx * foc + N * 4, pz = z + w + sz * foc + N * 4, i = Math.floor(px), j = Math.floor(pz), a = px - i, b = pz - j, i0 = i & (N - 1), i1 = (i + 1) & (N - 1), j0 = (j & (N - 1)) * N, j1 = ((j + 1) & (N - 1)) * N; C[j0 + i0] += (1 - a) * (1 - b); C[j0 + i1] += a * (1 - b); C[j1 + i0] += (1 - a) * b; C[j1 + i1] += a * b; } }
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const q = z * N, a = (x + 1) & (N - 1), b = (x + N - 1) & (N - 1); B[q + x] = C[q + x] * 0.5 + (C[q + a] + C[q + b]) * 0.25; }
    for (let z = 0, o = f * n2 * 4; z < N; z++) { const a = ((z + 1) & (N - 1)) * N, b = ((z + N - 1) & (N - 1)) * N, q = z * N; for (let x = 0; x < N; x++, o += 4) { const c = (B[q + x] * 0.5 + (B[a + x] + B[b + x]) * 0.25) / 4; D[o] = clamp(127.5 + X[q + x] * 38, 0, 255); D[o + 1] = clamp(127.5 + Z[q + x] * 38, 0, 255); D[o + 2] = Math.min(255, Math.sqrt(c) * 85); D[o + 3] = clamp(127.5 + H[q + x] * 100, 0, 255); } }
  }
  const t = (chop = new THREE.Data3DTexture(D, N, N, WF)); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t;
}

// what every wet surface knows about the water
export const WET = /* glsl */ `
uniform mediump sampler3D uWaves; uniform sampler2D uWet; uniform vec4 uWetN, uChop; // cells x, z, cell size, height of the surface | two clocks (loops), wave strength, light
const mat2 CR = mat2(0.788, 0.616, -0.616, 0.788);
bool wetAt(vec2 p) { ivec2 c = ivec2(floor(p / uWetN.z)); return c.x >= 0 && c.y >= 0 && c.x < int(uWetN.x) && c.y < int(uWetN.y) && texelFetch(uWet, c, 0).r > 0.5; }
float nearWet(vec2 p) { return textureLod(uWet, p / (uWetN.xy * uWetN.z), 0.0).r; }
float focus(vec2 p, float lod) { float a = textureLod(uWaves, vec3(p * 0.43, uChop.x), lod).b, b = textureLod(uWaves, vec3(CR * p * 0.29 + 0.37, uChop.y), lod).b; a *= 3.0; b *= 3.0; float c = a * a * b * b; return c / (0.62 + 0.38 * c) * 1.02; }
// light on something under the surface
float caus(vec3 Q, float deep) { return mix(1.0, 0.36 + 0.80 * focus(Q.xz + deep * vec2(0.30, 0.19), 0.0), sat(deep * 3.4) * uChop.w); }
`;
// for walls and ceilings: light thrown up by the water; what lies under the surface loses its gloss
export const SHIMMER = /* glsl */ `{ float w = nearWet(vP.xz); if (vP.y < uWetN.w) { if (wetAt(vP.xz + Ng.xz * 0.06)) { rough = 0.9; nx *= 0.35; } }
  else if (w > 0.01) { float h = vP.y - uWetN.w; vec2 q = Ng.y < -0.5 ? vP.xz * 0.62 : vec2(vP.x + vP.z, h * 0.55 + 0.21 * (vP.x - vP.z)) * 0.8; float c = focus(q, 0.6 + h * 0.25); alb *= 1.0 + (min(c, 2.4) - 0.92) * 0.34 * w * uChop.w * (Ng.y > 0.5 ? 0.0 : 1.0);
    if (Ng.y < 0.5 && Ng.y > -0.5 && h < 0.5) { float k = (1.0 - smoothstep(0.0, 0.10 + 0.22 * vnoise(vec2((vP.x + vP.z) * 3.0, 4.0)), h)) * w; rough = mix(rough, 0.06, k); alb *= 1.0 - 0.14 * k; } } }`;

const VERT = /* glsl */ `out vec3 vP; uniform vec4 uWetN; void main() { vP = vec3(position.x, uWetN.w, position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`;
const HEAD = CAMERA + VOXEL + PROBES + LIGHTS + GI_SHADE + LV_SAMPLE + BRDF + WET + /* glsl */ `
out vec4 o; uniform sampler2D uHz, uLit, uFogT, uRip; uniform vec4 uRipO; uniform mat4 uVPj; uniform vec3 uEdge, uBed, uAbs, uSct; uniform float uMurk;
vec3 seen(vec3 c, float path, float down, vec3 L) { return c * exp(-uAbs * (path + down * 0.75)) + L * uSct * (1.0 - exp(-uMurk * path)); }
`;
const FRAG = HEAD + /* glsl */ `in vec3 vP;
vec4 ripple(vec2 p) { vec2 q = (p - uRipO.xy) * uRipO.z; float e = uRipO.w; vec2 a = min(q, 1.0 - q); float k = smoothstep(0.0, 0.08, min(a.x, a.y)); if (k <= 0.0) return vec4(0.0);
  float x1 = textureLod(uRip, q + vec2(e, 0.0), 0.0).r, x0 = textureLod(uRip, q - vec2(e, 0.0), 0.0).r, z1 = textureLod(uRip, q + vec2(0.0, e), 0.0).r, z0 = textureLod(uRip, q - vec2(0.0, e), 0.0).r; return vec4(vec2(x1 - x0, z1 - z0) * (0.5 / ${RS.toFixed(4)}), textureLod(uRip, q, 0.0).b, 1.0) * k; }
// the room above, seen along a ray that leaves the surface: the picture where it helps, the voxels elsewhere
vec3 beyond(vec3 P, vec3 R) { float up = max(0.0, 0.02 - P.y) / max(R.y, 0.02); vec3 ro = P + R * up; if (!wetAt(ro.xz)) return uEdge * lightVol(vec3(ro.x, 0.25, ro.z)) * 1.3;
  Hit g = traceVox(ro, R, 42.0, 60); if (g.t < 0.0) return vec3(0.0); vec3 q = ro + R * g.t, c = g.alb * (probeIrr(clamp(floor((q + g.n * 0.5 - uPrO.xyz) / uPrS.xyz + 0.5), vec3(0.0), uPrN.xyz - 1.0), g.n) + lightVol(q + g.n * 0.3) * (g.n.y < -0.5 ? 0.12 : 1.4)); if (g.n.y < -0.5) c += lampAt(q, 1.0); return c; }
vec3 trace(vec3 P, vec3 R, float z, float rn, bool below) {
  float dt = 0.05 + z * 0.018, lt = 0.0, t = dt * (0.35 + rn), k = 0.0; vec3 c = vec3(0.0);
  for (int i = 0; i < 18; i++) { vec4 cp = uVPj * vec4(P + R * t, 1.0); if (cp.w <= 0.05) break; vec2 uv = cp.xy / cp.w * 0.5 + 0.5; if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) break; float zs = textureLod(uHz, uv, 0.0).r, df = cp.w - zs;
    if (df > 0.0 && df < dt * 1.5 + 0.14 + 0.03 * zs) { float a = lt, b = t; for (int j = 0; j < 5; j++) { float m = (a + b) * 0.5; vec4 c2 = uVPj * vec4(P + R * m, 1.0); vec2 u2 = c2.xy / c2.w * 0.5 + 0.5; if (c2.w > textureLod(uHz, u2, 0.0).r) { b = m; uv = u2; } else a = m; }
      vec2 e = smoothstep(vec2(0.0), vec2(0.07), uv) * smoothstep(vec2(0.0), vec2(0.07), 1.0 - uv); k = e.x * e.y; c = textureLod(uLit, uv, 0.0).rgb; if (below) { vec3 q = P + R * b; float d = max(uWetN.w - q.y, 0.0); c = seen(c * caus(q, d), b, d, lightVol(vec3(P.x, 0.3, P.z))); } break; }
    lt = t; t += dt; dt *= 1.31; }
  if (k > 0.995) return c; if (below) { float s = 1.25 / max(-R.y, 0.08); vec3 q = P + R * s, L = lightVol(vec3(P.x, 0.3, P.z)); return mix(seen(uBed * L * 0.9 * caus(q, 1.25), s, 1.25, L), c, k); } return mix(beyond(P, R), c, k); }
void main() {
  vec2 uv = gl_FragCoord.xy * uRes.zw; vec3 D = vP - uCam; float dist = length(D), zw = dot(D, uFwd); D /= dist; float rn = ign(gl_FragCoord.xy, uProj.z); vec4 rp = ripple(vP.xz);
  vec2 s = ((texture(uWaves, vec3(vP.xz * 0.43, uChop.x)).rg - 0.5) + (texture(uWaves, vec3(CR * vP.xz * 0.29 + 0.37, uChop.y)).rg - 0.5) * 1.2 * CR) * 3.36 * uChop.z + rp.xy; s = clamp(s, -0.9, 0.9); vec3 N = normalize(vec3(-s.x, 1.0, -s.y)); vec3 L0 = lightVol(vec3(vP.x, 0.3, vP.z));
  vec2 of = vec2(dot(vec3(N.x, 0.0, N.z), normalize(uRayX)), dot(vec3(N.x, 0.0, N.z), normalize(uRayY))); vec3 bl = vec3(0.30, 0.008, 0.004) * (L0 * 0.6 + 0.02); float dye = 1.0 - exp(-rp.z * 2.2);
  if (uCam.y >= uWetN.w) {
    float z0 = textureLod(uHz, uv, 0.0).r; vec2 u1 = uv + of * min(max(z0 - zw, 0.0), 1.3) * 0.30 / (0.5 + zw * 0.35); float z1 = textureLod(uHz, u1, 0.0).r; if (z1 < zw + 0.02 || u1.x < 0.0 || u1.y < 0.0 || u1.x > 1.0 || u1.y > 1.0) { u1 = uv; z1 = z0; }
    vec3 Q = worldPos(u1, z1); float deep = max(uWetN.w - Q.y, 0.0), path = max(z1 - zw, 0.0) * length(viewRay(u1)); vec3 c = seen(textureLod(uLit, u1, 0.0).rgb * caus(Q, deep), path, deep, L0); c = mix(c, bl, dye * sat(path * 2.2));
    vec3 R = reflect(D, N); R.y = max(R.y, 0.012); R = normalize(R); float nv = max(dot(N, -D), 0.0), F = 0.02 + 0.98 * pow(1.0 - nv, 5.0); F *= smoothstep(0.0, 0.05, path); c = mix(c, trace(vP, R, zw, rn, false), F);
    for (int k = 0; k < 4; k++) { if (uDynP[k].w <= 0.0) continue; vec3 l = uDynP[k].xyz - vP; float q = length(l); if (q > uDynP[k].w) continue; vec3 H = normalize(l / q - D); c += uDynC[k].rgb * lampWindow(q, uDynP[k].w) / (q * q + 0.2) * pow(max(dot(N, H), 0.0), 420.0) * 5.0; }
    vec4 f = textureLod(uFogT, uv, 0.0); o = vec4(min(c, vec3(30.0)) * f.a + f.rgb, 0.22); return; }
  // from below: the room through Snell's window, a mirror around it
  float ci = max(dot(D, N), 0.0), st = 1.777 * (1.0 - ci * ci), F = 1.0; vec3 c = vec3(0.0); if (st < 1.0) { float ct = sqrt(1.0 - st), rs = (1.333 * ci - ct) / (1.333 * ci + ct), rq = (ci - 1.333 * ct) / (ci + 1.333 * ct); F = 0.5 * (rs * rs + rq * rq); c = trace(vP, normalize(D * 1.333 + N * (ct - 1.333 * ci)), zw, rn, false); }
  if (F > 0.03) { vec3 R = reflect(D, N); R.y = min(R.y, -0.02); c = mix(c, trace(vP, normalize(R), zw, rn, true), F); } c = mix(c, bl, dye * 0.8); o = vec4(min(seen(c, dist, 0.0, L0), vec3(30.0)), 0.22); }`;
// everything under water while the camera is under it too
const FILL = HEAD + /* glsl */ `void main() { vec2 uv = gl_FragCoord.xy * uRes.zw; float z = textureLod(uHz, uv, 0.0).r; vec3 Q = worldPos(uv, z); if (Q.y > uWetN.w) discard; float d = length(Q - uCam), dn = uWetN.w - Q.y; o = vec4(min(seen(textureLod(uLit, uv, 0.0).rgb * caus(Q, dn), d, dn, lightVol(vec3(uCam.x, 0.3, uCam.z))), vec3(30.0)), 0.1); }`;
const FULL = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const RIPPLE = /* glsl */ `out vec4 o; uniform sampler2D uPrev, uWet; uniform vec4 uWetN, uOff, uOrg; uniform vec4 uDrop[${DROPS}], uDye[${DYES}]; // shift x, z (texels), damping, speed | origin x, z, texel, -
bool wet(vec2 w) { ivec2 c = ivec2(floor(w / uWetN.z)); return c.x >= 0 && c.y >= 0 && c.x < int(uWetN.x) && c.y < int(uWetN.y) && texelFetch(uWet, c, 0).r > 0.5; }
vec4 at(ivec2 p) { ivec2 m = textureSize(uPrev, 0); return p.x < 0 || p.y < 0 || p.x >= m.x || p.y >= m.y ? vec4(0.0) : texelFetch(uPrev, p, 0); }
void main() { ivec2 p = ivec2(gl_FragCoord.xy), q = p + ivec2(uOff.xy); vec2 w = uOrg.xy + gl_FragCoord.xy * uOrg.z; if (!wet(w)) { o = vec4(0.0); return; } vec4 c = at(q); float s = 0.0, d = 0.0;
  for (int i = 0; i < 4; i++) { ivec2 k = i == 0 ? ivec2(1, 0) : i == 1 ? ivec2(-1, 0) : i == 2 ? ivec2(0, 1) : ivec2(0, -1); vec4 n = wet(w + vec2(k) * uOrg.z) ? at(q + k) : c; s += n.r; d += n.b; }
  float h = c.r + (c.r - c.g) * uOff.z + uOff.w * (s - 4.0 * c.r); h *= 0.9992; float b = (c.b * 0.80 + d * 0.05) * 0.9996;
  for (int i = 0; i < ${DROPS}; i++) { if (uDrop[i].w == 0.0) continue; vec2 e = (w - uDrop[i].xy) / uDrop[i].z; float r = dot(e, e); if (r < 4.0) h += uDrop[i].w * (1.0 - 2.0 * r) * exp(-2.0 * r); }
  for (int i = 0; i < ${DYES}; i++) { if (uDye[i].w == 0.0) continue; vec2 e = (w - uDye[i].xy) / uDye[i].z; float r = dot(e, e); if (r < 4.0) b += uDye[i].w * exp(-2.0 * r); }
  o = vec4(clamp(h, -0.4, 0.4), c.r, min(b, 3.0), 1.0); }`;

const FLOATS = { wood: 1.7, plastic: 2.2, card: 1.7, cloth: 1.25, drum: 2.2, metal: 0.3, ceramic: 0.35, glass: 0.4, flesh: 1.05, rubber: 1.5 };
const LIMB = [1.16, 1.24, 1.02, 0.98, 0.98, 0.9, 0.9, 0.94, 0.94, 0.86, 0.86, 0.8, 0.8]; // lungs up, legs down

export class Water {
  constructor(W) { this.w = W; this.on = false; this.time = 0; this.u = { uWaves: V(), uWet: V(), uWetN: V(new THREE.Vector4(1, 1, 1, DRY)), uChop: V(new THREE.Vector4(0, 0.3, 0.03, 1)) }; this.drops = []; this.dyes = []; this.afloat = new Set(); this.wild = 0; this.o = [0, 0]; }
  // textures that the walls need, before anything is built
  build() {
    const L = this.w.level; this.on = !!(L.wet && L.wet.some((v) => v)); if (!this.on) return; const D = new Uint8Array(L.nx * L.nz); for (let i = 0; i < D.length; i++) D[i] = L.wet[i] ? 255 : 0; const t = (this.map = new THREE.DataTexture(D, L.nx, L.nz, THREE.RedFormat, THREE.UnsignedByteType)); t.unpackAlignment = 1; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    const u = this.u; u.uWaves.value = choppy(); u.uWet.value = t; u.uWetN.value.set(L.nx, L.nz, L.cs, L.sea); this.drops.length = this.dyes.length = 0; this.afloat.clear(); this.wild = 0; this.org = null;
  }
  // needs lamps and probes, so it is made on first use
  make() {
    const W = this.w, R = W.R, L = W.level, th = W.theme.water, gi = W.gi, P = [], I = []; for (const [a, b, c, d] of L.rects((i, j) => L.wet[j * L.nx + i])) { const n = P.length / 3; P.push(a * L.cs, 0, b * L.cs, c * L.cs, 0, b * L.cs, c * L.cs, 0, d * L.cs, a * L.cs, 0, d * L.cs); I.push(n, n + 2, n + 1, n, n + 3, n + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); this.cells = []; for (let c = 0; c < L.wet.length; c++) if (L.wet[c]) this.cells.push(c); this.rA = target(RN, RN, { type: 'half', format: 'rgba' }); this.rB = target(RN, RN, { type: 'half', format: 'rgba' }); R.clearRT(this.rA); R.clearRT(this.rB);
    const c3 = (a) => V(new THREE.Vector3(...a)), U = { ...R.camU, ...gi.uniforms, ...gi.voxU, ...gi.lightU, ...R.lvU, ...this.u, uLV: R.hU.uLV, uFogT: R.hU.uFogT, uHz: R.hU.uHz, uLit: R.hU.uLit, uVPj: R.uVPj, uRip: V(this.rA.texture), uRipO: V(new THREE.Vector4(0, 0, 1 / (RN * RS), 1 / RN)), uEdge: c3(th.edge), uBed: c3(th.bed), uAbs: c3(th.absorb), uSct: c3(th.scatter), uMurk: V(th.murk) }; this.U = U;
    const mk = (vertexShader, frag, o) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader: COMMON + frag, uniforms: U, depthWrite: false, blending: THREE.NoBlending, ...o });
    this.mesh = new THREE.Mesh(g, mk(VERT, FRAG, { name: 'water', side: THREE.DoubleSide, transparent: true })); this.mesh.renderOrder = 1; const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.fill = new THREE.Mesh(f, mk(FULL, FILL, { name: 'underwater', depthTest: false, transparent: true })); this.fill.renderOrder = 0;
    for (const m of [this.mesh, this.fill]) { m.frustumCulled = false; m.matrixAutoUpdate = false; R.water.add(m); } const vs = (n) => V(Array.from({ length: n }, () => new THREE.Vector4())); this.pass = new Pass('ripple', RIPPLE, { uPrev: V(), uWet: this.u.uWet, uWetN: this.u.uWetN, uOff: V(new THREE.Vector4(0, 0, 0.995, 0.052)), uOrg: V(new THREE.Vector4(0, 0, RS, 0)), uDrop: vs(DROPS), uDye: vs(DYES) });
  }
  // height of the surface over a point, DRY where there is none; metres of water standing there
  at(x, z) { if (!this.on) return DRY; const L = this.w.level, c = L.cellOf(x, z); return c >= 0 && L.wet[c] ? L.sea : DRY; }
  deep(x, z) { if (!this.on) return 0; const L = this.w.level, c = L.cellOf(x, z); return c >= 0 && L.wet[c] ? Math.max(0, L.sea + L.pit[c]) : 0; }
  under(x, y, z) { return this.on && y < this.at(x, z); }
  // something pushed the surface: radius, height; blood in it
  hit(x, z, r, k) { if (this.on && this.at(x, z) > DRY && this.drops.length < 60) this.drops.push([x, z, r, k]); }
  dye(x, z, r, k) { if (this.on && this.at(x, z) > DRY && this.dyes.length < 30) this.dyes.push([x, z, r, k]); }
  stir(k) { this.wild = Math.min(1, this.wild + k); }
  cull(S) { if (this.mesh) this.mesh.visible = S.any(this.cells); }
  frame(dt, cam) {
    if (!this.on) return; if (!this.mesh) { if (!this.w.gi) return; this.make(); } const L = this.w.level, u = this.u, th = this.w.theme.water, R = this.w.R; this.time += dt; this.wild = Math.max(0, this.wild - dt * 0.16); this.clock = (this.clock || 0) + dt * (1 + this.wild * 0.5); u.uChop.value.set((this.clock / 7.2) % 1, (this.clock / 9.7 + 0.31) % 1, th.chop * (1 + this.wild * 2.6), th.light ?? 1); u.uWetN.value.w = L.sea;
    const p = cam.position, under = this.under(p.x, p.y, p.z); this.fill.visible = under; if (!this.mesh.visible && !under) { this.drops.length = 0; if (this.dyes.length > 8) this.dyes.length = 8; return; }
    this.acc = Math.min(0.05, (this.acc || 0) + dt); let n = 0; const g = R.gl, q = this.pass.u;
    while (this.acc >= 1 / 60 && n < 3) {
      this.acc -= 1 / 60; n++; const ox = Math.round(p.x / RS - RN / 2), oz = Math.round(p.z / RS - RN / 2), [px, pz] = this.org || [ox, oz]; this.org = [ox, oz]; q.uOff.value.x = ox - px; q.uOff.value.y = oz - pz; q.uOrg.value.set(ox * RS, oz * RS, RS, 0); q.uPrev.value = this.rA.texture;
      for (let i = 0; i < DROPS; i++) { const d = this.drops.pop(); if (d) q.uDrop.value[i].set(d[0], d[1], Math.max(d[2], RS * 1.3), d[3]); else q.uDrop.value[i].w = 0; } for (let i = 0; i < DYES; i++) { const d = this.dyes.pop(); if (d) q.uDye.value[i].set(...d); else q.uDye.value[i].w = 0; }
      this.pass.render(g, this.rB); [this.rA, this.rB] = [this.rB, this.rA]; } this.U.uRip.value = this.rA.texture; if (this.org) { this.U.uRipO.value.x = this.org[0] * RS; this.U.uRipO.value.y = this.org[1] * RS; }
  }
  // ---- what floats ----
  buoy(p) { const d = p.def; return d.float ? (d.float > 1 ? d.float : 3) : FLOATS[d.snd || d.s] ?? 0.8; }
  step(dt, P) {
    if (!this.on) return; const W = this.w, ph = W.phys, L = W.level, sea = L.sea, c = this._c || (this._c = new THREE.Vector3()), v = this._v || (this._v = {}); this.tick = (this.tick || 0) + 1;
    for (const p of W.props.awake) { if (p.fixed || !p.alive) continue; p.center(c); if (c.y - p.r > sea + 0.02 || this.at(c.x, c.z) === DRY) { if (p.wetIn) { p.wetIn = 0; this.afloat.delete(p); } continue; }
      if (!p.wetIn) { p.wetIn = 1; this.afloat.add(p); ph.vel(p.body, v); if (v.y < -0.8) this.onSplash && this.onSplash(c.x, sea, c.z, clamp(-v.y * 0.18 * Math.sqrt(p.r * 2.2), 0.15, 1.5), p); }
      const far = Math.hypot(c.x - P.x, c.z - P.z) > 24; if (far && p.y > -1.2 && this.tick % 60 === 0) { ph.sleep(p.body); continue; }
      const t = this.time, sw = Math.sin(t * 1.3 + c.x * 1.1 + c.z * 0.7) * 0.012 + Math.sin(t * 2.1 - c.x * 0.8 + c.z * 1.4) * 0.007; ph.float(p.body, c.x, sea + sw * (1 + this.wild * 3), c.z, Math.cos(t * 1.1 + c.x) * 0.03, Math.sin(t * 1.4 + c.z) * 0.03, this.buoy(p), 0.55, 0.12, dt);
      if (this.tick % 14 === 0 && !far) { ph.vel(p.body, v); const s = Math.hypot(v.x, v.y, v.z); if (s > 0.25) this.hit(c.x, c.z, clamp(p.r * 0.7, 0.12, 0.5), -clamp(s * 0.01, 0.002, 0.02)); } }
    if (this.tick % 30 === 0) for (const p of this.afloat) { if (!p.alive) { this.afloat.delete(p); continue; } if (p.rest && Math.hypot(p.x - P.x, p.z - P.z) < 20) W.props.wakeup(p); }
  }
  // a body: thirteen parts, each with its own lift
  body(rag, dt) { if (!this.on || rag.parked) return 0; const ph = this.w.phys, sea = this.w.level.sea, o = this._o || (this._o = {}); let n = 0; for (let i = 0; i < rag.h.length; i++) { const h = rag.h[i]; ph.read(h, o); if (o.y > sea + 0.12 || this.at(o.x, o.z) === DRY) continue; n++; ph.float(h, o.x, sea - 0.03, o.z, 0, 0, LIMB[i] ?? 1, 0.9, 0.35, dt); if (i === 1) { rag.wx = o.x; rag.wz = o.z; } } return n; }
  clear() { for (const m of [this.mesh, this.fill]) if (m) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } this.mesh = this.fill = null; if (this.rA) { this.rA.dispose(); this.rB.dispose(); this.rA = this.rB = null; } if (this.pass) { this.pass.mat.dispose(); this.pass = null; } if (this.map) { this.map.dispose(); this.map = null; } this.afloat.clear(); this.on = false; this.u.uWetN.value.set(1, 1, 1, DRY); }
}
export { rand };
