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

// one draw call per prop part; instances can be moved, hidden and recycled
export class PropBatch {
  constructor(name, cap, moving) {
    this.name = name; this.cap = cap; this.n = 0; this.free = []; this.moving = moving; this.meshes = PROPS[name].parts.map((p) => { const g = moving ? propGeo(p.key).clone() : propGeo(p.key); if (moving) g.setAttribute('iPrev', new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16)); const m = new THREE.InstancedMesh(g, propMat(p.key, moving), cap); m.count = 0; m.frustumCulled = false; m.matrixAutoUpdate = false; if (moving) m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return m; });
  }
  add(M) { const i = this.free.length ? this.free.pop() : this.n++; if (i >= this.cap) { this.n--; return -1; } this.set(i, M); if (this.moving) for (const m of this.meshes) M.toArray(m.geometry.attributes.iPrev.array, i * 16); for (const m of this.meshes) m.count = this.n; return i; }
  set(i, M) { for (const m of this.meshes) { m.setMatrixAt(i, M); m.instanceMatrix.needsUpdate = true; } }
  remove(i) { const Z = new THREE.Matrix4().makeScale(0, 0, 0); this.set(i, Z); this.free.push(i); }
  // called once per frame before new transforms are written: last frame's matrices become "previous"
  roll() { if (!this.moving) return; for (const m of this.meshes) { const p = m.geometry.attributes.iPrev; p.array.set(m.instanceMatrix.array.subarray(0, this.n * 16)); p.needsUpdate = true; } }
}
