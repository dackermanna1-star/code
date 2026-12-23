// Shadow tiles: perspective depth maps for lamps near furniture, people and broken walls, and one for
// the weapon light. Static tiles are cached; tiles with moving casters are redrawn every frame.
import * as THREE from 'three';
import { V } from './pass.js';
import { boxGeometry } from './surface.js';

const VERT = /* glsl */ `
precision highp int; precision highp sampler2D;
#ifdef BOX
in vec3 aOff; in vec4 iPos, iHalf;
#endif
#ifdef USE_SKINNING
uniform mat4 bindMatrix; uniform highp sampler2D boneTexture;
mat4 boneM(highp sampler2D t, float i) { int s = textureSize(t, 0).x, j = int(i) * 4; ivec2 q = ivec2(j % s, j / s); return mat4(texelFetch(t, q, 0), texelFetch(t, q + ivec2(1, 0), 0), texelFetch(t, q + ivec2(2, 0), 0), texelFetch(t, q + ivec2(3, 0), 0)); }
#endif
void main() {
#ifdef BOX
  float cy = cos(iPos.w), sy = sin(iPos.w); vec3 lp = position * iHalf.xyz + aOff; gl_Position = projectionMatrix * viewMatrix * vec4(mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy) * lp + iPos.xyz, 1.0);
#elif defined(USE_SKINNING)
  vec4 b = bindMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * ((boneM(boneTexture, skinIndex.x) * skinWeight.x + boneM(boneTexture, skinIndex.y) * skinWeight.y + boneM(boneTexture, skinIndex.z) * skinWeight.z + boneM(boneTexture, skinIndex.w) * skinWeight.w) * b);
#elif defined(USE_INSTANCING)
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
#else
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
#endif
}`;
export const depthMat = (defines = {}) => new THREE.ShaderMaterial({ name: 'depth', glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: 'void main() {}', defines, side: THREE.DoubleSide, colorWrite: false });

// framebuffer with nothing but a depth texture
function depthTarget(g, size, bits = 16) {
  const d = new THREE.DepthTexture(size, size, bits === 16 ? THREE.UnsignedShortType : THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; d.needsUpdate = true; g.initTexture(d); const gl = g.getContext(), tex = g.properties.get(d).__webglTexture;
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (ok !== gl.FRAMEBUFFER_COMPLETE) console.warn('depth target incomplete', ok); g.state.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true }); g.setRenderTargetFramebuffer(rt, fb); return { rt, tex: d, size, fb };
}

export const TILE = 512, NA = 8, NB = 4;
export class Shadows {
  constructor(R) {
    this.R = R; const g = this.g = R.gl; this.A = depthTarget(g, TILE * NA); this.B = depthTarget(g, TILE * NB); this.F = depthTarget(g, 1024, 24); R.shU.uShA.value = this.A.tex; R.shU.uShB.value = this.B.tex; R.shU.uShN.value.set(NA, NB, 1 / (TILE * NA), 1 / (TILE * NB)); R.flU.uFlSh.value = this.F.tex;
    this.scene = new THREE.Scene(); this.scene.matrixAutoUpdate = false; this.cam = new THREE.PerspectiveCamera(60, 1, 0.05, 14); this.cam.matrixAutoUpdate = false; this.flCam = new THREE.PerspectiveCamera(60, 1, 0.12, 40);
    this.casters = new Set(); this.pool = new Map(); this.mat = depthMat(); this.mBox = depthMat({ BOX: 1 }); this.slots = new Array(NA * NA).fill(-1); this.dynSlots = new Array(NB * NB).fill(-1); this.stale = new Set(); this.still = []; this.walls = [];
  }
  // o: {geo, matrix, x, y, z, r, dynamic} or {mesh (skinned), x, y, z, r, dynamic:true}
  add(o) { this.casters.add(o); if (!o.dynamic) this.invalidate(o.x, o.z, o.r); return o; }
  remove(o) { this.casters.delete(o); if (!o.dynamic) this.invalidate(o.x, o.z, o.r); }
  invalidate(x, z, r = 1) { const L = this.R.lights; if (!L) return; L.list.forEach((l, i) => { if (l.tileA >= 0 && Math.hypot(l.x - x, l.z - z) < l.range + r) this.stale.add(i); }); }
  reset() { this.near = null; this.slots.fill(-1); this.dynSlots.fill(-1); this.stale.clear(); this.casters.clear(); for (const p of this.pool.values()) { this.scene.remove(p); p.dispose(); } this.pool.clear(); for (const m of [...this.still, ...this.walls]) this.scene.remove(m); this.still.length = this.walls.length = 0; this.counts = []; }
  // fixed casters that are not in the lamps' wall maps: low boxes, broken walls. count(lamp) says how many of them matter to it
  keep(mesh, count, torch = true) { mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.visible = false; this.scene.add(mesh); this.still.push(mesh); if (torch) this.walls.push(mesh); (this.counts || (this.counts = [])).push(count); }
  begin() { for (const m of this.scene.children) m.visible = false; for (const p of this.pool.values()) p.count = 0; }
  draw(o) {
    if (o.mesh) { let m = o.shadow; if (!m) { m = o.shadow = new THREE.SkinnedMesh(o.mesh.geometry, this.mat); m.bindMode = o.mesh.bindMode; m.bind(o.mesh.skeleton, o.mesh.bindMatrix); m.frustumCulled = false; m.matrixAutoUpdate = false; this.scene.add(m); } m.visible = true; return; }
    let p = this.pool.get(o.geo); if (!p) { p = new THREE.InstancedMesh(o.geo, this.mat, 64); p.frustumCulled = false; p.matrixAutoUpdate = false; p.count = 0; this.pool.set(o.geo, p); this.scene.add(p); } if (p.count >= 64) return; p.setMatrixAt(p.count++, o.matrix); p.visible = true; p.instanceMatrix.needsUpdate = true;
  }
  // points the shadow camera along the lamp's axis with the same frame the shader rebuilds
  aim(l) {
    const c = this.cam, ax = new THREE.Vector3(...l.ax), up = Math.abs(ax.y) > 0.9 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0), r = new THREE.Vector3().crossVectors(ax, up).normalize(), u = new THREE.Vector3().crossVectors(r, ax); const m = c.matrixWorld; m.makeBasis(r, u, ax.clone().negate()); m.setPosition(l.x, l.y - (l.kind === 0 && l.ax[1] < -0.9 ? 0.03 : 0), l.z); c.matrixWorldAutoUpdate = false; c.matrixWorldInverse.copy(m).invert(); c.near = 0.05; c.far = 14; c.fov = (Math.atan(l.tan) * 360) / Math.PI; c.aspect = 1; c.updateProjectionMatrix();
  }
  tile(T, n, k) { const x = (k % n) * TILE, y = Math.floor(k / n) * TILE; T.rt.viewport.set(x, y, TILE, TILE); T.rt.scissor.set(x, y, TILE, TILE); T.rt.scissorTest = true; this.g.setRenderTarget(T.rt); this.g.clear(false, true, false); }
  hits(l, o) { const dx = o.x - l.x, dz = o.z - l.z; return dx * dx + dz * dz < (l.range + o.r) ** 2 && o.y - o.r < l.y; }
  update(cam, fl) {
    const L = this.R.lights, p = cam.matrixWorld.elements, cx = p[12], cz = p[14]; this.drawn = 0;
    // which lamps deserve tiles: near the viewer, with something to cast
    if (!this.near || this.R.frame % 12 === 1) { this.near = L.list.map((l, i) => [Math.hypot(l.x - cx, l.z - cz), i]).filter((q) => q[0] < 17 && L.list[q[1]].cur > 0.004).sort((a, b) => a[0] - b[0]); }
    const stat = [], dyn = []; for (const o of this.casters) (o.dynamic ? dyn : stat).push(o);
    let made = 0; const want = new Set();
    for (const [d, i] of this.near) { const l = L.list[i]; if (want.size >= NA * NA) break; if (d > 15) continue; if (l.nStat === undefined || this.stale.has(i)) l.nStat = stat.reduce((n, o) => n + (this.hits(l, o) ? 1 : 0), 0) + (this.counts || []).reduce((n, f) => n + f(l), 0); if (l.nStat) want.add(i); else if (l.tileA >= 0) { this.slots[l.tileA] = -1; l.tileA = -1; L.writeRow(i); } }
    for (const i of want) { const l = L.list[i]; const fresh = l.tileA < 0; if (!fresh && !this.stale.has(i)) continue; if (made >= (this.budget || 6)) break; if (fresh) { let k = this.slots.indexOf(-1); if (k < 0) { k = this.slots.findIndex((q) => !want.has(q)); if (k < 0) break; const o = L.list[this.slots[k]]; if (o) { const j = this.slots[k]; o.tileA = -1; L.writeRow(j); } } this.slots[k] = i; l.tileA = k; L.writeRow(i); }
      this.stale.delete(i); made++; this.begin(); this.aim(l); for (const o of stat) if (this.hits(l, o)) this.draw(o); for (const m of this.still) m.visible = true; this.tile(this.A, NA, l.tileA); this.g.render(this.scene, this.cam); this.drawn++; }
    // moving casters: nearest lamps first
    const used = new Array(NB * NB).fill(false); let nd = 0; const act = [];
    if (dyn.length) for (const [d, i] of this.near) { if (nd >= NB * NB || d > 13) break; const l = L.list[i]; const mine = dyn.filter((o) => this.hits(l, o)); if (mine.length) { act.push([i, mine]); nd++; } }
    const keep = new Set(act.map((a) => a[0])); this.dynSlots.forEach((q, k) => { if (q >= 0 && !keep.has(q)) { L.list[q].tileB = -1; L.writeRow(q); this.dynSlots[k] = -1; } else if (q >= 0) used[k] = true; });
    for (const [i, mine] of act) { const l = L.list[i]; if (l.tileB < 0) { const k = this.dynSlots.indexOf(-1); if (k < 0) continue; this.dynSlots[k] = i; l.tileB = k; L.writeRow(i); } this.begin(); this.aim(l); for (const o of mine) this.draw(o); for (const m of this.still) m.visible = false; this.tile(this.B, NB, l.tileB); this.g.render(this.scene, this.cam); this.drawn++; }
    // weapon light
    const U = this.R.flU; if (fl && fl.on > 0.01) {
      const c = this.flCam, a = fl.dir, up = Math.abs(a.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); c.position.copy(fl.pos); c.up.copy(up); c.lookAt(fl.pos.x + a.x, fl.pos.y + a.y, fl.pos.z + a.z); c.fov = (Math.acos(fl.cos) * 360) / Math.PI; c.updateProjectionMatrix(); c.updateMatrixWorld(true);
      this.begin(); for (const o of this.casters) { const dx = o.x - fl.pos.x, dy = o.y - fl.pos.y, dz = o.z - fl.pos.z, t = dx * a.x + dy * a.y + dz * a.z; if (t > -o.r && t < 26 && dx * dx + dy * dy + dz * dz - t * t < (o.r + Math.max(0, t) * 0.62 + 0.2) ** 2) this.draw(o); }
      for (const m of this.walls) m.visible = true; const f = this.F; f.rt.viewport.set(0, 0, f.size, f.size); f.rt.scissorTest = false; this.g.setRenderTarget(f.rt); this.g.clear(false, true, false); this.g.render(this.scene, c); for (const m of this.walls) m.visible = false;
      U.uFlVP.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); U.uFlP.value.set(fl.pos.x, fl.pos.y, fl.pos.z, fl.on * fl.power); U.uFlD.value.set(a.x, a.y, a.z, fl.cos); U.uFlC.value.set(...fl.color, 1 / f.size);
    } else U.uFlP.value.w = 0;
  }
  // box sets that cast from the weapon light (all walls) and from lamps (low and damaged walls)
  boxSet(geoSrc) { const m = new THREE.Mesh(geoSrc, this.mBox); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; this.scene.add(m); return m; }
}
export { boxGeometry };
