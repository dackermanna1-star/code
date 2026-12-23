// The same weapons as the player's, as light world models: in other people's hands and on the floor.
import * as THREE from 'three';
import { assets } from '../core/assets.js';
import { surface } from '../render/surface.js';
import { wireMoving, rollMoving } from '../render/skin.js';

const GEO = {}; let meta = null, ready = null; const mats = new Map();
export const gunReady = async (key) => { await loadGuns(); await Promise.all(GEO[key].map((g) => mat(g.mat).ready)); };
// grip: palm of the shooting hand, fore: palm of the other hand; gun frame, metres from the muzzle
export const HOLD = {
  pistol: { grip: [0, -0.052, 0.158], fore: [0, -0.075, 0.15], short: true, id: 'p9' }, smg: { grip: [0, -0.07, 0.405], fore: [0, -0.045, 0.2], stock: 0.64, mag: [0, -0.2, 0.33], id: 'kv9' }, mp5: { grip: [0, -0.095, 0.5], fore: [0, -0.03, 0.24], stock: 0.86, mag: [0, -0.15, 0.36], id: 'mp5' }, remington: { rake: 42, grip: [0, -0.05, 0.72], fore: [0, -0.04, 0.36], mag: [0, -0.03, 0.55], id: 'm870' },
  ak74: { grip: [0, -0.09, 0.665], fore: [0, -0.02, 0.33], mag: [0, -0.14, 0.48], id: 'ak74' }, saiga: { grip: [0, -0.09, 0.68], fore: [0, -0.03, 0.35], mag: [0, -0.16, 0.44], id: 'saiga' }, acr: { grip: [0, -0.095, 0.62], fore: [0, -0.035, 0.31], mag: [0, -0.15, 0.45], id: 'acr' }, m24: { rake: 38, grip: [0, -0.075, 0.83], fore: [0, -0.05, 0.55], id: 'sr10' },
};
export function loadGuns() {
  return ready || (ready = (async () => {
    const [bin, m] = await Promise.all([assets.bytes('guns.bin'), assets.json('guns.json')]); meta = m; const buf = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength); for (const k in m) GEO[k] = m[k].groups.map((g) => { const e = new THREE.BufferGeometry(); const P = new THREE.BufferAttribute(new Int16Array(buf, g.p, g.nv * 4), 4, true), N = new THREE.BufferAttribute(new Int8Array(buf, g.n, g.nv * 4), 4, true), U = new THREE.BufferAttribute(new Int16Array(buf, g.u, g.nv * 2), 2, true); e.setAttribute('position', P); e.setAttribute('normal', N); e.setAttribute('uv', U); e.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, g.i, g.ni), 1)); return { geo: e, mat: g.mat, part: g.part }; });
  })());
}
const TILED = { 'part-steel': ['steel', { tint: [0.10, 0.10, 0.11], rough: [0.7, 0.2], metal: 0.85, flat: 0.3, avg: [0.5, 0.5, 0.5] }], 'part-paint_metal|grip': ['paint_metal', { tint: [0.045, 0.046, 0.05], rough: [0.55, 0.35], flat: 0.12, avg: [0.5, 0.5, 0.5] }] };
function mat(k) {
  let m = mats.get(k); if (m) return m; const t = TILED[k], uvs = 'uv *= 4.0;', sc = 'float sm = texture(uMasks, uv * 1.7).g; rough = clamp(rough + (sm - 0.42) * 0.3, 0.1, 1.0);';
  if (t) { m = surface({ name: 'gun-' + k, ...t[1], tile: 1, defines: { MOVING: 1 }, code: { fuv: 'vec3 tp = vL * 9.0, tn = abs(Ng); uv = tn.y > tn.x && tn.y > tn.z ? tp.xz : tn.x > tn.z ? tp.zy : tp.xy;', fsurf: sc } }); m.ready = assets.material(t[0]).then((q) => { m.uniforms.uMap.value = q.a; m.uniforms.uNra.value = q.n; }); }
  else { m = surface({ name: 'gun-' + k, rough: [0.72, 0.24], defines: { METALMAP: 1, MOVING: 1 }, code: { fuv: uvs, fsurf: sc } }); m.ready = assets.sheet('rig/' + k, { div: 4 }).then((q) => { m.uniforms.uMap.value = q.a; m.uniforms.uNra.value = q.n; }); }
  mats.set(k, m); return m;
}
const S14 = new THREE.Matrix4().makeScale(1.4, 1.4, 1.4);
export class WorldGun {
  constructor(R, key) { this.R = R; this.key = key; this.def = HOLD[key]; this.len = meta[key].len; this.m = new THREE.Matrix4(); this.meshes = GEO[key].map((g) => { const e = new THREE.Mesh(g.geo, mat(g.mat)); e.matrixAutoUpdate = false; e.matrixWorldAutoUpdate = false; wireMoving(e); e.userData.part = g.part; R.scene.add(e); return e; }); this.mag = true; this.cast = null; }
  // m: gun frame -> world
  set(m) { this.m.copy(m); for (const e of this.meshes) { rollMoving(e); e.matrixWorld.multiplyMatrices(m, S14); } }
  show(v, mag = true) { for (const e of this.meshes) e.visible = v && (mag || e.userData.part !== 'mag'); }
  fresh() { for (const e of this.meshes) e.userData.fresh = true; }
  // rigid body boxes in the gun frame
  boxes() { const g = this.def, L = this.len; return g.short ? [[-0.013, -0.03, 0, 0.013, 0.025, L], [-0.012, -0.11, L * 0.62, 0.012, -0.02, L]] : [[-0.02, -0.035, 0.02, 0.02, 0.045, L * 0.74], [-0.018, -0.13, L * 0.45, 0.018, -0.03, L * 0.72], [-0.018, -0.12, L * 0.74, 0.018, 0.02, L]]; }
  dispose() { for (const e of this.meshes) this.R.scene.remove(e); if (this.cast) this.R.shadows.remove(this.cast); }
}
