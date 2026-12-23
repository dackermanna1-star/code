import * as THREE from 'three';
import type { CityPlan } from '../world/CityPlan';
import { pickTraffic, SPECS, type VehicleSpec } from '../vehicle/specs';
import type { VehicleSim } from '../vehicle/VehicleSim';
import { carModel, toGeometry } from '../render/car/CarVisual';
import { PI } from '../render/car/CarGeo';
import { carMaterial, glassMaterial, newCarUniforms } from '../render/car/CarMaterial';
import { wheelGeometry } from '../render/car/Wheels';
import { shapeFor } from '../render/car/shapes';

export interface ParkedRec { x: number; y: number; z: number; yaw: number; spec: VehicleSpec; paint: THREE.Color; hex: string; sim: VehicleSim | null; moved: boolean; m: THREE.Matrix4 }
interface Batch { spec: VehicleSpec; lod: 0 | 1; body: THREE.InstancedMesh; glass: THREE.InstancedMesh; wheels: THREE.InstancedMesh; paint: THREE.InstancedBufferAttribute; ids: number[] }
/** Kerbside cars: instanced until something is about to hit them, then promoted to full vehicles. */
export class Parked {
  recs: ParkedRec[] = []; private cells = new Map<number, number[]>(); private batches = new Map<string, Batch>(); private lx = 1e9; private lz = 1e9; private dirty = true; live = new Set<number>(); range = 260; mid = 50; keep = 1;
  constructor(plan: CityPlan, groundY: (x: number, z: number) => number, private scene: THREE.Object3D, private make: (r: ParkedRec) => VehicleSim, private drop: (r: ParkedRec) => void) {
    plan.parked.forEach((p, i) => { let sp = pickTraffic(p.type); if (sp.id === 't_box') sp = SPECS.t_van; const hex = sp.paint[p.seed % sp.paint.length], y0 = groundY(p.x + Math.sin(p.yaw) * 1.4, p.z + Math.cos(p.yaw) * 1.4), y1 = groundY(p.x - Math.sin(p.yaw) * 1.4, p.z - Math.cos(p.yaw) * 1.4), xl = groundY(p.x + Math.cos(p.yaw) * 0.8, p.z - Math.sin(p.yaw) * 0.8), xr = groundY(p.x - Math.cos(p.yaw) * 0.8, p.z + Math.sin(p.yaw) * 0.8); const y = (y0 + y1) / 2, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan((y0 - y1) / 2.8), p.yaw, Math.atan((xl - xr) / 1.6), 'YXZ')); const m = new THREE.Matrix4().compose(new THREE.Vector3(p.x, y, p.z), q, new THREE.Vector3(1, 1, 1)); this.recs.push({ x: p.x, y, z: p.z, yaw: p.yaw, spec: sp, paint: new THREE.Color(hex), hex, sim: null, moved: false, m }); const k = this.ck(p.x, p.z), l = this.cells.get(k); if (l) l.push(i); else this.cells.set(k, [i]); });
  }
  private ck(x: number, z: number) { return (Math.floor(x / 40) + 100) * 1000 + Math.floor(z / 40) + 100; }
  private near(x: number, z: number, r: number, fn: (i: number, q: ParkedRec) => void) { for (let a = -Math.ceil(r / 40); a <= Math.ceil(r / 40); a++) for (let b = -Math.ceil(r / 40); b <= Math.ceil(r / 40); b++) { const l = this.cells.get(this.ck(x + a * 40, z + b * 40)); if (l) for (const i of l) fn(i, this.recs[i]); } }
  private batch(sp: VehicleSpec, lod: 0 | 1) {
    const k = sp.id + lod; let b = this.batches.get(k); if (b) return b; const M = carModel(sp, lod), cap = lod ? 46 : 260, u = newCarUniforms(), d = sp.dims, s = shapeFor(sp.body, d); u.uCar.value.set(d.WB / 2 + d.FO, d.L, d.H, d.belt); u.uCols.value[0].set(s.rimColor); u.uCols.value[1].set(s.caliper); u.uCols.value[2].set(s.seats); u.uDirt.value = 0.35; u.uPlateN.value = 3; if (sp.id === 't_taxi') u.uLiv.value.set(2, d.WB / 2 + d.FO, d.WB / 2 + d.FO - d.L, 0);
    const bodyG = toGeometry(M.body, false); { const idx: number[] = []; for (const [p, a] of M.body.partIndex) if (p !== PI.driver) for (const v of a) idx.push(v); bodyG.setIndex(idx); } const paint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); paint.setUsage(THREE.DynamicDrawUsage); bodyG.setAttribute('aPaint', paint);
    const wg = wheelGeometry(sp, lod), off = [[1, 1], [-1, 1], [1, -1], [-1, -1]], parts: THREE.BufferGeometry[] = []; for (const [sx, sz] of off) { const g = wg.clone(); if (sx < 0) g.rotateY(Math.PI); g.translate((sx * d.track) / 2, d.R, (sz * d.WB) / 2); parts.push(g); } const w4 = merge(parts); w4.setAttribute('aWheel', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4));
    const mk = (g: THREE.BufferGeometry, m: THREE.Material, sh: boolean) => { const o = new THREE.InstancedMesh(g, m, cap); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.castShadow = sh; o.receiveShadow = true; o.count = 0; this.scene.add(o); return o; };
    b = { spec: sp, lod, body: mk(bodyG, carMaterial(u, 'parked'), true), glass: mk(toGeometry(M.glass, false), glassMaterial(u, true), false), wheels: mk(w4, carMaterial(u, 'wheel'), false), paint, ids: [] }; b.glass.renderOrder = 4; b.wheels.instanceMatrix = b.glass.instanceMatrix = b.body.instanceMatrix; this.batches.set(k, b); return b;
  }
  /** movers = positions of everything fast enough to hit a parked car. */
  update(px: number, pz: number, movers: { x: number; z: number; r: number }[], maxLive = 9) {
    for (const m of movers) this.near(m.x, m.z, m.r, (i, q) => { if (!q.sim && this.live.size < maxLive + 6 && Math.hypot(q.x - m.x, q.z - m.z) < m.r) { q.sim = this.make(q); this.live.add(i); this.dirty = true; } });
    for (const i of this.live) { const q = this.recs[i], v = q.sim!; if (v.crush.version > 0 || Math.hypot(v.pos.x - q.x, v.pos.z - q.z) > 0.4) q.moved = true; const d = Math.hypot(v.pos.x - px, v.pos.z - pz); let close = false; for (const m of movers) if (Math.hypot(v.pos.x - m.x, v.pos.z - m.z) < m.r + 9) close = true; if ((!q.moved && !close) || (q.moved && d > 200)) { this.drop(q); q.sim = null; this.live.delete(i); this.dirty = true; if (q.moved) q.moved = true; } }
    if (!this.dirty && Math.hypot(px - this.lx, pz - this.lz) < 6) return; this.dirty = false; this.lx = px; this.lz = pz; for (const b of this.batches.values()) b.ids.length = 0;
    this.near(px, pz, this.range, (i, q) => { if (q.sim || q.moved) return; if (this.keep < 1 && (i * 0.618) % 1 > this.keep) return; const d = Math.hypot(q.x - px, q.z - pz); if (d > this.range) return; let b = this.batch(q.spec, d < this.mid ? 1 : 0); if (b.ids.length >= b.body.instanceMatrix.count) { if (b.lod === 0) return; b = this.batch(q.spec, 0); if (b.ids.length >= b.body.instanceMatrix.count) return; } b.ids.push(i); });
    for (const b of this.batches.values()) { b.ids.forEach((i, k) => { const q = this.recs[i]; q.m.toArray(b.body.instanceMatrix.array, k * 16); b.paint.setXYZ(k, q.paint.r, q.paint.g, q.paint.b); }); const n = b.ids.length; b.body.count = b.glass.count = b.wheels.count = n; b.body.visible = b.glass.visible = b.wheels.visible = n > 0; b.body.instanceMatrix.needsUpdate = true; b.paint.needsUpdate = true; }
  }
  reset() { for (const i of [...this.live]) { const q = this.recs[i]; this.drop(q); q.sim = null; } this.live.clear(); for (const q of this.recs) q.moved = false; this.dirty = true; }
}
function merge(gs: THREE.BufferGeometry[]) { const o = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'aInfo', 'aUv']) { const a = gs.map(g => g.getAttribute(n)), k = a[0].itemSize, out = new Float32Array(a.reduce((s, q) => s + q.count, 0) * k); let p = 0; for (const q of a) { out.set(q.array as Float32Array, p); p += q.array.length; } o.setAttribute(n, new THREE.BufferAttribute(out, k)); } const idx: number[] = []; let b = 0; for (const g of gs) { const I = g.index!; for (let i = 0; i < I.count; i++) idx.push(I.getX(i) + b); b += g.getAttribute('position').count; } o.setIndex(idx); return o; }
