// Ray-traced diffuse global illumination: a grid of probes (DDGI). Each probe keeps an octahedral map
// of the light arriving from every direction and of the distance to the walls, refreshed a few hundred
// probes at a time with rays through the voxel scene.
import * as THREE from 'three';
import { VOXEL, PROBES, LIGHTS, COMMON } from './glsl.js';
import { Pass, target, V } from './pass.js';

export const GI_SHADE = /* glsl */ `
uniform usampler2D uLampMap;
// what a ray sees: bounce light at the hit, or the lamp itself when lampW > 0
vec3 lampAt(vec3 h, float seenW) { ivec2 q = ivec2(h.xz / 0.2); uint m = texelFetch(uLampMap, q, 0).r; if (m == 0u) return vec3(0.0); int id = int(m) - 1; Lamp l = getLamp(id); vec3 U, W; lampAxes(l, U, W); vec3 d = h - l.p;
  if (abs(dot(d, U)) > l.hu || abs(dot(d, W)) > l.hv) return vec3(0.0); return texelFetch(uLightC, ivec2(0, id), 0).rgb * seenW; }
vec3 directAt(vec3 P, vec3 N, int maxN) {
  ivec2 c = ivec2(clamp(P.xz / uLightGN.z, vec2(0.0), uLightGN.xy - 1.0)); int K = int(uLightGN.w); vec3 s = vec3(0.0);
  for (int i = 0; i < K; i++) { if (i >= maxN) break; uint e = texelFetch(uLightG, ivec2(c.x * K + i, c.y), 0).r; if (e == 65535u) break; int id = int(e & 1023u); vec4 col = texelFetch(uLightC, ivec2(0, id), 0); if (col.w <= 0.0) continue;
    Lamp l = getLamp(id); vec3 d = P - l.p; float dist = length(d); if (dist > l.range) continue; vec3 L = d / dist; float cs = -dot(L, N); if (cs <= 0.0) continue; float g;
    if (l.type < 0.5) { float cl = dot(L, l.ax); if (cl <= 0.0) continue; float A = 4.0 * l.hu * l.hv; g = A * cl * cs / (PI * dist * dist + A); }
    else { g = cs / (PI * dist * dist + 0.05); if (l.type > 1.5) g *= smoothstep(l.tile.w - 0.12, l.tile.w + 0.12, dot(L, l.ax)); }
    g *= lampWindow(dist, l.range); float hd = length(d.xz); if ((e & 1024u) != 0u && hd > 0.15) g *= polarHard(float(id), d.xz, hd, P.y, l.p.y); s += col.rgb * g; }
  for (int k = 0; k < 4; k++) { if (uDynP[k].w <= 0.0) continue; vec3 d = P - uDynP[k].xyz; float dist = length(d); if (dist > uDynP[k].w) continue; float g = max(0.0, -dot(d / dist, N)) / (PI * dist * dist + 0.1) * lampWindow(dist, uDynP[k].w), hd = length(d.xz);
    if (uDynC[k].w >= 0.0 && hd > 0.15) g *= polarHard(uDynC[k].w, d.xz, hd, P.y, uDynP[k].y); s += uDynC[k].rgb * g; }
  return s;
}
`;

const RAYS_FRAG = VOXEL + PROBES + LIGHTS + GI_SHADE + /* glsl */ `
out vec4 o; uniform usampler2D uList; uniform mat3 uRot; uniform float uRays;
vec3 fib(float i, float n) { float ph = 2.0 * PI * fract(i * 0.61803398875), c = 1.0 - (2.0 * i + 1.0) / n, s = sqrt(max(0.0, 1.0 - c * c)); return vec3(cos(ph) * s, sin(ph) * s, c); }
void main() {
  float id = float(texelFetch(uList, ivec2(int(gl_FragCoord.y), 0), 0).r); float nxy = uPrN.x * uPrN.y; vec3 g = vec3(mod(mod(id, nxy), uPrN.x), floor(mod(id, nxy) / uPrN.x), floor(id / nxy));
  vec3 ro = probePos(g), rd = uRot * fib(floor(gl_FragCoord.x), uRays); Hit h = traceVox(ro, rd, 40.0, 72);
  if (h.t < 0.0) { o = vec4(0.0, 0.0, 0.0, 40.0); return; }
  if (h.t < 0.02) { o = vec4(0.0, 0.0, 0.0, 0.0); return; }
  vec3 P = ro + rd * h.t, c = vec3(0.0);
  if (h.n.y < -0.5) { float d = length(P - ro); c += lampAt(P, 1.0 - lampWindow(d, 7.6)); } // near lamps are direct light and must not count twice
  vec3 e = directAt(P + h.n * 0.02, h.n, 8) + sampleGI(P, h.n, -rd, h.n) * 0.97; c += h.alb * e;
  float m = max(c.r, max(c.g, c.b)); if (m > 6.0) c *= 6.0 / m; o = vec4(c, h.t);
}`;

const TILE_VERT = /* glsl */ `
precision highp float; precision highp int; precision highp usampler2D;
in vec3 position; uniform usampler2D uList; uniform vec4 uPrN; uniform float uTile; flat out int vRow; flat out vec2 vOrg;
void main() { float id = float(texelFetch(uList, ivec2(gl_InstanceID, 0), 0).r); float nxy = uPrN.x * uPrN.y; vec2 t = vec2(mod(id, nxy), floor(id / nxy)); vRow = gl_InstanceID; vOrg = t * uTile;
  gl_Position = vec4((t + position.xy) / vec2(nxy, uPrN.z) * 2.0 - 1.0, 0.0, 1.0); }`;
const TILE_FRAG = (vis) => COMMON + /* glsl */ `
flat in int vRow; flat in vec2 vOrg; out vec4 o; uniform sampler2D uRaysT; uniform mat3 uRot; uniform float uRays, uKeep, uMaxD;
vec3 fib(float i, float n) { float ph = 2.0 * PI * fract(i * 0.61803398875), c = 1.0 - (2.0 * i + 1.0) / n, s = sqrt(max(0.0, 1.0 - c * c)); return vec3(cos(ph) * s, sin(ph) * s, c); }
void main() {
  const int N = ${vis ? 14 : 6}; ivec2 q = ivec2(gl_FragCoord.xy - vOrg) - 1;
  if (q.x < 0 || q.x >= N) { q.x = clamp(q.x, 0, N - 1); q.y = N - 1 - q.y; } if (q.y < 0 || q.y >= N) { q.y = clamp(q.y, 0, N - 1); q.x = N - 1 - q.x; }
  vec3 d = octDec((vec2(q) + 0.5) / float(N)), s = vec3(0.0); float ws = 0.0; int n = int(uRays);
  for (int i = 0; i < n; i++) { vec4 r = texelFetch(uRaysT, ivec2(i, vRow), 0); vec3 rd = uRot * fib(float(i), uRays); float w = max(0.0, dot(d, rd));
    ${vis ? 'w = pow(w, 48.0); float t = min(r.a, uMaxD); s += vec3(t, t * t, 0.0) * w;' : 's += r.rgb * w;'} ws += w; }
  o = vec4(s / max(ws, 1e-5), 1.0 - uKeep);
}`;

export class GI {
  constructor(level, vox, lights, { rays = 112, perFrame = 256 } = {}) {
    const step = level.theme.probeStep || 2, cs = level.cs; this.rays = rays; this.level = level;
    this.nx = Math.max(2, Math.floor((level.nx - 1) / step) + 1); this.nz = Math.max(2, Math.floor((level.nz - 1) / step) + 1); this.ny = level.H < 3.4 ? 2 : level.H < 5.5 ? 3 : 4;
    this.count = this.nx * this.ny * this.nz; this.per = Math.min(perFrame, this.count);
    const y0 = 0.5, dy = (level.H - 0.6 - y0) / (this.ny - 1);
    this.uPrO = V(new THREE.Vector4(cs * 0.5, y0, cs * 0.5, 0)); this.uPrS = V(new THREE.Vector4(cs * step, dy, cs * step, 0)); this.uPrN = V(new THREE.Vector4(this.nx, this.ny, this.nz, 0));
    this.irr = target(this.nx * this.ny * 8, this.nz * 8); this.vis = target(this.nx * this.ny * 16, this.nz * 16, { format: 'rg' });
    this.rayT = target(rays, this.per, { filter: 'nearest' });
    this.ids = new Uint16Array(this.per); this.listT = new THREE.DataTexture(this.ids, this.per, 1, THREE.RedIntegerFormat, THREE.UnsignedShortType); this.listT.internalFormat = 'R16UI'; this.listT.unpackAlignment = 1; this.listT.needsUpdate = true;
    this.uRot = V(new THREE.Matrix3()); this.uRays = V(rays); this.cursor = 0; this.boost = 0;
    this.uniforms = { uIrr: V(this.irr.texture), uVis: V(this.vis.texture), uPrO: this.uPrO, uPrS: this.uPrS, uPrN: this.uPrN };
    const vu = this.voxU = { uVox: V(vox.tex), uVoxO: V(new THREE.Vector4(vox.ox, vox.oy, vox.oz, 0.2)), uVoxN: V(new THREE.Vector3(vox.nx, vox.ny, vox.nz)), uFloorCol: V(new THREE.Vector3(...level.theme.floorCol)), uCeilCol: V(new THREE.Vector3(...level.theme.ceilCol)) };
    const lu = this.lightU = { uLightT: V(lights.texT), uLightC: V(lights.texC), uPolar: V(lights.texP), uLightG: V(lights.texG), uLightGN: V(lights.gn), uDynP: V(lights.uP), uDynC: V(lights.uC), uLampMap: V(lights.texM) };
    this.pRays = new Pass('gi-rays', RAYS_FRAG, { ...this.uniforms, ...vu, ...lu, uList: V(this.listT), uRot: this.uRot, uRays: this.uRays });
    const quad = new THREE.InstancedBufferGeometry(); quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3]); quad.instanceCount = this.per; this.quad = quad;
    const mk = (vis) => new THREE.RawShaderMaterial({ name: vis ? 'gi-vis' : 'gi-irr', glslVersion: THREE.GLSL3, vertexShader: TILE_VERT, fragmentShader: TILE_FRAG(vis), depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uList: V(this.listT), uPrN: this.uPrN, uTile: V(vis ? 16 : 8), uRaysT: V(this.rayT.texture), uRot: this.uRot, uRays: this.uRays, uKeep: V(0), uMaxD: V(Math.hypot(cs * step, cs * step, dy) * 1.5) } });
    this.mIrr = mk(false); this.mVis = mk(true); this.scene = new THREE.Scene(); this.mesh = new THREE.Mesh(quad, this.mIrr); this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.cam = new THREE.Camera(); this.fresh = true; this.rounds = 0;
  }
  // which probes to refresh: half of the budget near the viewer, half marching through the whole level
  choose(cx, cz) {
    const n = this.per; let k = 0;
    if (cx !== undefined && this.count > n) {
      const s = this.uPrS.value.x, gx = Math.round((cx - this.uPrO.value.x) / s), gz = Math.round((cz - this.uPrO.value.z) / s), r = 5, side = 2 * r + 1, m = side * side * this.ny; this.nearC = this.nearC || 0;
      for (; k < n / 2; k++) { const q = this.nearC++ % m, x = (q % side) - r + gx, z = (Math.floor(q / side) % side) - r + gz, y = Math.floor(q / (side * side)); if (x < 0 || z < 0 || x >= this.nx || z >= this.nz) { this.ids[k] = this.cursor++ % this.count; continue; } this.ids[k] = z * this.nx * this.ny + y * this.nx + x; }
    }
    for (; k < n; k++) this.ids[k] = this.cursor++ % this.count; this.listT.needsUpdate = true;
  }
  update(r, keep, cx, cz) {
    this.choose(cx, cz); const q = new THREE.Quaternion(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); this.uRot.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q));
    this.pRays.render(r, this.rayT);
    this.mIrr.uniforms.uKeep.value = keep; this.mesh.material = this.mIrr; r.setRenderTarget(this.irr); r.render(this.scene, this.cam);
    this.mVis.uniforms.uKeep.value = Math.min(keep, 0.96); this.mesh.material = this.mVis; r.setRenderTarget(this.vis); r.render(this.scene, this.cam);
  }
  // several full rounds at load time so that light has bounced around before the first frame
  *converge(r, rounds = 24) {
    if (this.fresh) { this.fresh = false; for (const t of [this.irr, this.vis]) { r.setRenderTarget(t); r.setClearColor(0, 0); r.clear(true, false, false); } }
    const batches = Math.ceil(this.count / this.per); for (let k = 0; k < rounds; k++) { for (let b = 0; b < batches; b++) { this.update(r, k === 0 ? 0 : Math.min(0.9, k / (k + 1.6))); yield (k + b / batches) / rounds; } }
  }
  dispose() { this.irr.dispose(); this.vis.dispose(); this.rayT.dispose(); this.listT.dispose(); this.quad.dispose(); this.mIrr.dispose(); this.mVis.dispose(); this.pRays.mat.dispose(); }
}
