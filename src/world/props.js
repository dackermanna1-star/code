// Prop library: geometry, materials, and instanced batches of everything that stands around.
import * as THREE from 'three';
import { assets } from '../core/assets.js';
import { surface } from '../render/surface.js';

export let PROPS = null; const geos = new Map(), mats = new Map();
const LOOK = { default: { rough: [1, 0] }, cloth: { rough: [0.9, 0.12] } };

export async function loadProps() {
  if (PROPS) return PROPS; const [t, g] = await Promise.all([assets.json('props.json'), assets.glb('props.glb')]); g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => { if (o.isMesh) geos.set(o.name.replace(/_(\d+)$/, '~$1').replace('~~', '~'), bake(o)); }); g.scene.traverse((o) => { if (o.isMesh && o.userData.name) geos.set(o.userData.name, geos.get(o.name)); });
  PROPS = t; for (const f of late) f(); return t;
}
// quantised attributes -> plain floats in the prop's own space, image-up texture coordinates
export function bake(o) {
  const s = o.geometry, n = s.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), a = s.attributes;
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld); P.set([v.x, v.y, v.z], i * 3); v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); N.set([v.x, v.y, v.z], i * 3); if (a.uv) { U[i * 2] = a.uv.getX(i); U[i * 2 + 1] = 1 - a.uv.getY(i); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(s.index); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
export const propGeo = (key) => { const k = key.replace('~', '~'); if (!geos.has(k)) throw new Error('no prop geometry ' + key); return geos.get(k); };
export const propKeys = () => [...geos.keys()];
// a prop we shape ourselves: its definition, its geometry and what it is made of
const own = new Map(), late = []; export const later = (f) => (PROPS ? f() : late.push(f));
export function ownProp(name, def, geo, mat, force) { if (PROPS[name] && (!force || own.has(name))) return; PROPS[name] = def; geos.set(def.parts[0].key, geo); own.set(def.parts[0].key, mat); }
export function propMat(key, moving) {
  const k = key + (moving ? '|m' : ''); if (mats.has(k)) return mats.get(k); if (own.has(key)) { const m = own.get(key)(moving); mats.set(k, m); return m; } const m = surface({ name: 'prop-' + key, defines: { METALMAP: 1, ...(moving ? { INST_PREV: 1 } : {}) }, ...LOOK.default }); m.ready = assets.sheet('prop/' + key.replace('~', '-')).then((t) => { m.uniforms.uMap.value = t.a; m.uniforms.uNra.value = t.n; }); mats.set(k, m); return m;
}

// one draw call per prop part. All transforms stay here; the GPU only receives the instances in sight.
// The vertex data is shared with the shadow passes, so only what belongs to the batch is ever freed.
export class PropBatch {
  constructor(name, cap, parts, box) {
    const P = PROPS[name], b = box || [P.min, P.max]; this.name = name; this.parts = parts || P.parts.map((p) => [propGeo(p.key), propMat(p.key, true)]); this.c = [0, 1, 2].map((i) => (b[0][i] + b[1][i]) / 2); this.r = Math.hypot(...[0, 1, 2].map((i) => (b[1][i] - b[0][i]) / 2)); this.rh = Math.hypot((b[1][0] - b[0][0]) / 2, (b[1][2] - b[0][2]) / 2);
    this.n = 0; this.free = []; this.cnt = -1; this.ver = -1; this.dirty = true; this.meshes = []; this.alloc(cap);
  }
  alloc(cap) {
    const M = new Float32Array(cap * 16), O = new Float32Array(cap * 16), on = new Uint8Array(cap); if (this.M) { M.set(this.M); O.set(this.O); on.set(this.on); } this.M = M; this.O = O; this.on = on; this.pick = new Int32Array(cap).fill(-1); this.cap = cap; const up = this.meshes.length && this.meshes[0].parent; this.release();
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16); this.B = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16); this.A.setUsage(THREE.DynamicDrawUsage); this.B.setUsage(THREE.DynamicDrawUsage);
    this.meshes = this.parts.map(([g, mat]) => { const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); o.setAttribute('iPrev', this.B); const m = new THREE.InstancedMesh(o, mat, 0); m.instanceMatrix = this.A; m.count = 0; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; if (up) up.add(m); return m; }); this.cnt = -1; this.dirty = true;
  }
  release() { for (const m of this.meshes) { m.removeFromParent(); m.dispose(); const g = m.geometry; for (const k of Object.keys(g.attributes)) if (k !== 'iPrev') g.deleteAttribute(k); g.index = null; g.dispose(); } this.meshes = []; }
  add(M) { if (!this.free.length && this.n >= this.cap) this.alloc(this.cap * 2); const i = this.free.length ? this.free.pop() : this.n++; M.toArray(this.M, i * 16); M.toArray(this.O, i * 16); this.on[i] = 1; this.dirty = true; return i; }
  set(i, M) { M.toArray(this.M, i * 16); this.dirty = true; }
  remove(i) { this.on[i] = 0; this.free.push(i); this.dirty = true; }
  // called once per frame before new transforms are written: last frame's matrices become "previous"
  roll() { this.O.set(this.M.subarray(0, this.n * 16)); this.dirty = true; }
  // S: what the camera sees (sight.js). Buffers are only touched when the picked set or a transform changed
  cull(S) {
    if (S.ver === this.ver && !this.dirty) return; this.ver = S.ver; const { M, O, on, pick, n } = this, [cx, cy, cz] = this.c; let k = 0, same = !this.dirty;
    for (let i = 0, q = 0; i < n; i++, q += 16) { if (!on[i]) continue; const x = M[q] * cx + M[q + 4] * cy + M[q + 8] * cz + M[q + 12], y = M[q + 1] * cx + M[q + 5] * cy + M[q + 9] * cz + M[q + 13], z = M[q + 2] * cx + M[q + 6] * cy + M[q + 10] * cz + M[q + 14]; if (!S.ball(x, y, z, this.r) || !S.cell(x, z, M[q + 5] > 0.9 ? this.rh : this.r)) continue; if (pick[k] !== i) { same = false; pick[k] = i; } k++; }
    this.dirty = false; if (same && k === this.cnt) return; this.cnt = k; const a = this.A.array, b = this.B.array; for (let j = 0; j < k; j++) { const s = pick[j] * 16, d = j * 16; for (let e = 0; e < 16; e++) { a[d + e] = M[s + e]; b[d + e] = O[s + e]; } }
    if (k) for (const t of [this.A, this.B]) { t.clearUpdateRanges(); t.addUpdateRange(0, k * 16); t.needsUpdate = true; } for (const m of this.meshes) { m.count = k; m.visible = k > 0; }
  }
}
