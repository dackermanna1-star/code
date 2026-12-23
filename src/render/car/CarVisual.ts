import * as THREE from 'three';
import type { VehicleSpec } from '../../vehicle/specs';
import type { CarState, DamageView } from '../../vehicle/CarState';
import type { CrushBody } from '../../vehicle/Crush';
import type { PartId } from '../../vehicle/DamageState';
import { buildCar, PI, MT, type CarModel, type BodyMesh } from './CarGeo';
import { carDepthMaterial, carMaterial, glassMaterial, newCarUniforms, LT, type CarUniforms } from './CarMaterial';
import { Deformer } from './Deform';
import type { WheelPool } from './Wheels';
import { hash2 } from '../../core/math';

const cache = new Map<string, CarModel>();
export function carModel(sp: VehicleSpec, lod: 0 | 1 | 2): CarModel { const k = sp.id + lod; let m = cache.get(k); if (!m) { m = buildCar(sp.body, sp.dims, { lod, police: sp.police, taxi: sp.id === 't_taxi' }); cache.set(k, m); } return m; }
export function toGeometry(b: BodyMesh, own: boolean) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(own ? b.pos.slice() : b.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(own ? b.nrm.slice() : b.nrm, 3)); g.setAttribute('aInfo', new THREE.BufferAttribute(b.info, 4)); g.setAttribute('aUv', new THREE.BufferAttribute(b.uv, 2)); g.setAttribute('aDmg', new THREE.BufferAttribute(new Float32Array(b.pos.length / 3), 1)); g.setIndex(new THREE.BufferAttribute(b.idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 4.6); return g;
}
const shared = new Map<string, { body: THREE.BufferGeometry; glass: THREE.BufferGeometry }>();
function sharedGeo(sp: VehicleSpec, lod: 0 | 1 | 2) { const k = sp.id + lod; let s = shared.get(k); if (!s) { const m = carModel(sp, lod); s = { body: toGeometry(m.body, false), glass: toGeometry(m.glass, false) }; shared.set(k, s); } return s; }
const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), E = new THREE.Euler(), ONE = new THREE.Vector3(1, 1, 1), FL = new THREE.Matrix4().makeRotationY(Math.PI);

interface Level { body: THREE.Mesh; glass: THREE.Mesh; own: boolean; defB: Deformer | null; defG: Deformer | null; ver: number; src: CrushBody | null }
/** Everything drawn for one vehicle. Pristine cars share geometry; the first dent gives a car its own copy. */
export class CarVisual {
  group = new THREE.Group(); u: CarUniforms; private levels: (Level | null)[] = [null, null, null]; lod: 0 | 1 | 2 = 1; private mat: THREE.Material; private gmat: THREE.Material; private dmat: THREE.Material;
  steering: THREE.Mesh | null = null; cluster: THREE.Mesh | null = null; seed: number; pos = new THREE.Vector3(); quat = new THREE.Quaternion(); cockpit = false; private dver = -1; private lastD: unknown = null; model: CarModel;
  paintHex = ''; finish = 0;
  /** showroom animation: target and current opening angle per panel */
  openT: Partial<Record<PartId, number>> = {}; private open: Partial<Record<PartId, number>> = {};
  constructor(public sp: VehicleSpec, public sim: CarState, paint: string, private pool: WheelPool, parent: THREE.Object3D, seed = Math.random()) {
    this.seed = seed; this.u = newCarUniforms(); this.identity(paint, seed); this.mat = carMaterial(this.u); this.gmat = glassMaterial(this.u); this.dmat = carDepthMaterial(this.u); this.model = carModel(sp, 1); parent.add(this.group); this.group.matrixAutoUpdate = false;
  }
  private identity(paint: string, seed: number) {
    const u = this.u, sp = this.sp, d = sp.dims; this.seed = seed; u.uSeed.value = seed * 17; this.setPaint(paint); u.uCar.value.set(d.WB / 2 + d.FO, d.L, d.H, d.belt); u.uPlateN.value = sp.police ? 7 : Math.floor(seed * 7); u.uDirt.value = sp.police ? 0.2 : sp.player ? 0.12 : 0.15 + hash2(seed * 91, 3) * 0.6;
    const s = carModel(sp, 1).shape; u.uCols.value[2].set(s.seats); if (sp.police === 'patrol' || sp.police === 'suv') u.uLiv.value.set(1, d.WB / 2 - d.R - 0.14, s.cFront[0] + 0.02, 1); else if (sp.id === 't_taxi') u.uLiv.value.set(2, d.WB / 2 + d.FO, d.WB / 2 + d.FO - d.L, 0);
  }
  /** Reuse this visual for another car of the same model. Only pristine visuals are recycled. */
  recycle(sim: CarState, paint: string, seed: number) { this.sim = sim; this.identity(paint, seed); this.dver = -1; this.lastD = null; this.cockpit = false; this.show(true); }
  get pristine() { return this.levels.every(L => !L?.own); }
  show(on: boolean) { this.group.visible = on; }
  setPaint(hex: string, finish = 0) { this.paintHex = hex; this.finish = finish; const u = this.u, c = new THREE.Color(hex); u.uPaint.value.copy(c); const l = c.r * 0.3 + c.g * 0.6 + c.b * 0.1; if (finish === 2) u.uPaint2.value.set(0, 0.62, 0.06, 0); else if (finish === 1) u.uPaint2.value.set(0, 0.5, 1, 0); else u.uPaint2.value.set(l > 0.6 ? 0.08 : 0.42, l > 0.6 ? 0.5 : 0.4, 1, 0); }
  private level(l: 0 | 1 | 2): Level {
    let L = this.levels[l]; if (L) return L; const g = sharedGeo(this.sp, l), body = new THREE.Mesh(g.body, this.mat), glass = new THREE.Mesh(g.glass, this.gmat); body.castShadow = true; body.receiveShadow = true; body.customDepthMaterial = this.dmat; glass.renderOrder = 4; body.matrixAutoUpdate = glass.matrixAutoUpdate = false; this.group.add(body, glass); L = { body, glass, own: false, defB: null, defG: null, ver: -1, src: null }; this.levels[l] = L;
    if (l === 2 && !this.steering) this.buildCabin(); return L;
  }
  private buildCabin() {
    const m = carModel(this.sp, 2), r = m.steer.r, g = new THREE.TorusGeometry(r, 0.0165, 10, 36); const parts = [g]; const box = (w: number, h: number, t: number, x: number, y: number, a: number) => { const b = new THREE.BoxGeometry(w, h, t); b.translate(x, y, 0.012); b.rotateZ(a); return b; }; parts.push(box(0.15, 0.1, 0.05, 0, -0.005, 0) as never, box(r * 0.95, 0.032, 0.016, r * 0.5, 0, 0) as never, box(r * 0.95, 0.032, 0.016, -r * 0.5, 0, 0) as never, box(r * 0.95, 0.04, 0.016, r * 0.5, 0, -Math.PI / 2) as never);
    const mat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.55 }); const grp = new THREE.Mesh(parts[0], mat); for (const p of parts.slice(1)) grp.add(new THREE.Mesh(p, mat)); grp.position.set(m.steer.x, m.steer.y, m.steer.z); grp.rotation.order = 'YXZ'; this.steering = grp; this.group.add(grp);
  }
  /** Gives this car private geometry the first time it is dented. */
  private own(l: 0 | 1 | 2, c: CrushBody) { const L = this.level(l), m = carModel(this.sp, l); if (!L.own) { L.own = true; L.body.geometry = toGeometry(m.body, true); L.glass.geometry = toGeometry(m.glass, true); L.defB = new Deformer(m.body, c, this.sp.dims); L.defG = new Deformer(m.glass, c, this.sp.dims); } return L; }
  private deform(l: 0 | 1 | 2) {
    const c = this.sim.crush, L = this.level(l); if (L.ver === c.version && L.src === c) return; if (!L.own && c.version === 0) { L.ver = 0; L.src = c; return; } const O = this.own(l, c); O.ver = c.version; O.src = c;
    for (const [mesh, def] of [[O.body, O.defB!], [O.glass, O.defG!]] as const) { const p = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, n = mesh.geometry.getAttribute('normal') as THREE.BufferAttribute, d = mesh.geometry.getAttribute('aDmg') as THREE.BufferAttribute; def.apply(c, p.array as Float32Array, n.array as Float32Array, d.array as Float32Array); p.needsUpdate = n.needsUpdate = d.needsUpdate = true; }
  }
  /** alpha interpolates between the last two physics steps. */
  update(alpha: number, camPos: THREE.Vector3, player: boolean, hiDist: number, midDist: number, time: number) {
    const v = this.sim; this.pos.lerpVectors(v.prevPos, v.pos, alpha); this.quat.slerpQuaternions(v.prevQuat, v.quat, alpha); this.group.matrix.compose(this.pos, this.quat, ONE); this.group.matrixWorldNeedsUpdate = true;
    const dist = this.pos.distanceTo(camPos), l: 0 | 1 | 2 = player || dist < hiDist ? 2 : dist < midDist ? 1 : 0; this.lod = l; this.level(l); this.deform(l); this.levels.forEach((L, k) => { if (L) L.body.visible = L.glass.visible = k === l; }); if (this.steering) this.steering.visible = l === 2;
    this.lights(time); const D = v.dmg; if (D.version !== this.dver || D !== this.lastD) { this.dver = D.version; this.lastD = D; this.damage(D); } this.parts(D);
    if (this.steering && l === 2) { const s = carModel(this.sp, 2).steer; this.steering.rotation.set(-s.tilt, Math.PI, v.steerAngle * 13); this.steering.matrixWorldNeedsUpdate = true; }
    if (dist < 160) this.wheels(l, alpha, player);
  }
  private lights(time: number) {
    const v = this.sim, L = v.lights, a = this.u.uLt.value, on = L.head ? 1 : 0, bl = Math.floor(time * 2.8) % 2 === 0 ? 1 : 0; a[LT.low] = on; a[LT.park] = v.driverless && !L.head ? 0 : 1; a[LT.tail] = on; a[LT.brake] = L.brake ? 1 : 0; a[LT.turnL] = L.turnL || L.hazard ? bl : 0; a[LT.turnR] = L.turnR || L.hazard ? bl : 0; a[LT.reverse] = L.reverse ? 1 : 0; a[LT.police] = v.siren ? 1 : 0; a[LT.screen] = v.driverless ? 0 : 1;
  }
  private damage(D: DamageView) {
    const u = this.u; u.uBrk.value.set(+D.lamps.headL, +D.lamps.headR, +D.lamps.tailL, +D.lamps.tailR); const g = D.glass, p = u.uPane.value; p[0] = g.windshield; p[1] = g.rearGlass; p[2] = g.glassFL; p[3] = g.glassFR; p[4] = g.glassRL; p[5] = g.glassRR; u.uScr.value.set(D.scrape.front, D.scrape.rear, D.scrape.left, D.scrape.right);
  }
  private parts(D: DamageView) {
    const P = this.u.uPart.value, H = this.model.hinge; for (const k in PI) { const i = PI[k as keyof typeof PI]; if (i === 0) continue; if (i === PI.driver) { if (this.cockpit || this.sim.driverless) P[i].makeScale(0, 0, 0); else P[i].identity(); continue; } const st = D.parts[k as PartId]; if (st === 0 && (this.openT[k as PartId] || this.open[k as PartId])) { const h = H[i], g = this.openT[k as PartId] ?? 0; let o = this.open[k as PartId] ?? 0; o += (g - o) * 0.09; if (Math.abs(o) < 0.003 && !g) o = 0; this.open[k as PartId] = o; if (!h) continue; const a = o * h.dir; if (h.axis === 'x') M.makeRotationX(a); else M.makeRotationY(a); P[i].makeTranslation(h.p[0], h.p[1], h.p[2]).multiply(M).multiply(M2.makeTranslation(-h.p[0], -h.p[1], -h.p[2])); } else if (st === 0) { if (P[i].elements[0] !== 1 || P[i].elements[5] !== 1) P[i].identity(); } else if (st === 2) P[i].makeScale(0, 0, 0); else { const h = H[i], a = (D.swing[k as PartId] ?? 0) * (h?.dir ?? 1); if (!h) continue; if (h.axis === 'x') M.makeRotationX(a); else M.makeRotationY(a); P[i].makeTranslation(h.p[0], h.p[1], h.p[2]).multiply(M).multiply(M2.makeTranslation(-h.p[0], -h.p[1], -h.p[2])); if (k.startsWith('bumper')) { M.makeRotationZ((D.swing[k as PartId] ?? 0) * 0.35 * (k === 'bumperF' ? 1 : -1)); P[i].multiply(M); } } }
  }
  private wheels(l: number, alpha: number, player: boolean) {
    const v = this.sim, sp = this.sp, D = v.dmg; for (let i = 0; i < 4; i++) { const w = v.wheels[i], dw = D.wheels[i]; if (dw.off) continue; const left = i % 2 === 0; const o = { x: 0, y: 0, z: 0 }; Deformer.point(v.crush, w.x, 0.4, w.z, o); const cs = v.crush.avg(left ? 'left' : 'right', i < 2 ? 0.45 : -1.01, i < 2 ? 1.01 : -0.45) * 0.55; const y = sp.dims.R + w.comp - dw.sus * 0.1; E.set(0, (i < 2 ? w.steer : 0) + dw.toe, 0, 'YXZ'); E.z = dw.camber * 1.0; Q.setFromEuler(E); V.set(w.x - Math.sign(w.x) * cs, y, o.z); M.compose(V, Q, ONE).premultiply(this.group.matrix); const cal = l === 2 ? (left ? CAL.copy(M) : CAL.copy(M).multiply(FL)) : null; const spin = w.angle; M2.makeRotationX(spin); const W = WM.copy(M).multiply(M2); if (!left) W.multiply(FL); if (dw.flat > 0.02) { const s = 1 - 0.13 * dw.flat; SQ.makeScale(1 + 0.2 * dw.flat, s, 1); W.copy(M).multiply(SQ).multiply(M2); if (!left) W.multiply(FL); } this.pool.add(sp, l, W, w.spin, cal); } void alpha; void player;
  }
  /** World position of a point given in rest body space, following the dents. */
  worldPoint(p: readonly number[], out: THREE.Vector3) { Deformer.point(this.sim.crush, p[0], p[1], p[2], out); return out.applyMatrix4(this.group.matrix); }
  /** Freeze one panel in its current shape so it can fly off as debris. */
  extract(part: number): { mesh: THREE.Object3D; center: THREE.Vector3; half: THREE.Vector3 } | null {
    const l = this.lod === 0 ? 1 : this.lod, L = this.own(l, this.sim.crush); this.deform(l); const m = carModel(this.sp, l), root = new THREE.Group(), bb = new THREE.Box3();
    const cu: CarUniforms = { ...this.u, uPart: { value: Array.from({ length: 14 }, () => new THREE.Matrix4()) }, uLt: { value: new Float32Array(10) }, uPane: { value: this.u.uPane.value.slice() }, uBrk: { value: this.u.uBrk.value.clone() }, uScr: { value: this.u.uScr.value.clone() } };
    for (const [mesh, src, mat] of [[L.body, m.body, carMaterial(cu)], [L.glass, m.glass, glassMaterial(cu)]] as const) { const idx = src.partIndex.get(part); if (!idx) continue; const map = new Map<number, number>(), order: number[] = [], ni = new Uint32Array(idx.length); idx.forEach((k, i) => { let q = map.get(k); if (q === undefined) { q = order.length; map.set(k, q); order.push(k); } ni[i] = q; }); const g = new THREE.BufferGeometry(); for (const [name, size] of [['position', 3], ['normal', 3], ['aInfo', 4], ['aUv', 2], ['aDmg', 1]] as const) { const a = mesh.geometry.getAttribute(name).array as Float32Array, b = new Float32Array(order.length * size); order.forEach((k, i) => { for (let c = 0; c < size; c++) b[i * size + c] = a[k * size + c]; }); g.setAttribute(name, new THREE.BufferAttribute(b, size)); } g.setIndex(new THREE.BufferAttribute(ni, 1)); g.computeBoundingBox(); if (src === m.body) bb.copy(g.boundingBox!); const o = new THREE.Mesh(g, mat); o.castShadow = src === m.body; root.add(o); }
    if (bb.isEmpty()) return null; const c = bb.getCenter(new THREE.Vector3()), h = bb.getSize(new THREE.Vector3()).multiplyScalar(0.5); for (const o of root.children) o.position.copy(c).negate(); return { mesh: root, center: c, half: h };
  }
  dispose() { this.group.removeFromParent(); for (const L of this.levels) if (L?.own) { L.body.geometry.dispose(); L.glass.geometry.dispose(); } this.mat.dispose(); this.gmat.dispose(); this.dmat.dispose(); }
}
const WM = new THREE.Matrix4(), CAL = new THREE.Matrix4(), SQ = new THREE.Matrix4(); void MT;
