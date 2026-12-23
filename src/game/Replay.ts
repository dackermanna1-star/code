import { Quaternion, Vector3 } from 'three';
import type { VehicleSpec } from '../vehicle/specs';
import type { CarState, DamageView, WheelView } from '../vehicle/CarState';
import { CrushBody } from '../vehicle/Crush';
import type { PartId } from '../vehicle/DamageState';
import type { VehicleSim } from '../vehicle/VehicleSim';
import type { EventBus } from '../core/events';
import type { PropSystem, Debris } from '../sim/PropSystem';
import { PS } from '../sim/PropSystem';
import { clamp, lerp } from '../core/math';

/** Time-stamped rows of floats that can be sampled at any moment. */
class Track {
  d: Float32Array; n = 0; s = 0; constructor(public w: number) { this.d = new Float32Array((w + 1) * 64); }
  push(t: number, v: ArrayLike<number>) { const W = this.w + 1; if ((this.s + this.n + 1) * W > this.d.length) { if (this.s > this.n) { this.d.copyWithin(0, this.s * W, (this.s + this.n) * W); this.s = 0; } else { const q = new Float32Array(this.d.length * 2); q.set(this.d.subarray(this.s * W, (this.s + this.n) * W)); this.d = q; this.s = 0; } } const o = (this.s + this.n) * W; this.d[o] = t; for (let i = 0; i < this.w; i++) this.d[o + 1 + i] = v[i]; this.n++; }
  trim(t0: number) { while (this.n > 1 && this.d[(this.s + 1) * (this.w + 1)] < t0) { this.s++; this.n--; } }
  get first() { return this.d[this.s * (this.w + 1)]; } get last() { return this.d[(this.s + this.n - 1) * (this.w + 1)]; }
  /** Returns offsets of the rows around t and the blend between them. */
  at(t: number): [number, number, number] { const W = this.w + 1; let a = 0, b = this.n - 1; if (t <= this.first) return [this.s * W + 1, this.s * W + 1, 0]; if (t >= this.last) return [(this.s + b) * W + 1, (this.s + b) * W + 1, 0]; while (b - a > 1) { const m = (a + b) >> 1; if (this.d[(this.s + m) * W] <= t) a = m; else b = m; } const oa = (this.s + a) * W, ob = (this.s + b) * W, ta = this.d[oa], tb = this.d[ob]; return [oa + 1, ob + 1, clamp((t - ta) / (tb - ta || 1), 0, 1)]; }
}
const CW = 42; // floats per car row
export interface CarInfo { id: number; spec: VehicleSpec; paint: string; finish: number; seed: number; police: boolean; player: boolean; track: Track; snaps: { t: number; c: Float32Array; d: DamageView }[]; cv: number; dv: number; ref: object; removed: number }
export interface REvent { t: number; k: 'impact' | 'glass' | 'scrape' | 'break' | 'tyre'; pos: Vector3; n: Vector3; a: number; mat: string; type: string; player: boolean; i: number }
export interface DebInfo { id: number; kind: string; scale: Vector3; mesh: unknown; track: Track }
const row = new Float32Array(CW), SW: PartId[] = ['hood', 'trunk', 'doorL', 'doorR', 'doorRL', 'doorRR', 'bumperF', 'bumperR'];
const cloneD = (d: DamageView): DamageView => ({ version: d.version, parts: { ...d.parts }, glass: { ...d.glass }, lamps: { ...d.lamps }, swing: { ...d.swing }, wheels: d.wheels.map(w => ({ flat: w.flat, toe: w.toe, camber: w.camber, sus: w.sus, off: w.off })), scrape: { ...d.scrape } });

/** Rolling record of everything near the player, sampled 30 times a second. */
export class Recorder {
  window = 22; cars = new Map<object, CarInfo>(); props = new Map<number, Track>(); breaks: { t: number; i: number }[] = []; debris = new Map<number, DebInfo>(); events: REvent[] = []; private id = 1; private acc = 0; t = 0; t0 = 0; on = true;
  constructor(bus: EventBus, private ps: PropSystem) {
    const z = new Vector3(), ev = (e: Partial<REvent> & { k: REvent['k']; pos: Vector3 }) => { if (this.on) this.events.push({ t: this.t, n: z, a: 0, mat: 'metal', type: '', player: false, i: -1, ...e, pos: e.pos.clone() }); };
    bus.on('impact', e => ev({ k: 'impact', pos: e.pos, n: e.normal.clone(), a: e.vehicle.heft > 1 && e.other ? e.speed - e.ebs : e.ebs, mat: e.material, player: e.vehicle.isPlayer })); bus.on('scrape', e => ev({ k: 'scrape', pos: e.pos, n: e.vehicle.vel.clone(), a: e.speed })); bus.on('glassBreak', e => ev({ k: 'glass', pos: e.pos, n: e.vel.clone(), a: e.size })); bus.on('tireBlow', e => ev({ k: 'tyre', pos: e.vehicle.pos })); bus.on('propBreak', e => { ev({ k: 'break', pos: e.pos, n: e.vel.clone(), type: e.type, i: e.index }); if (this.on) this.breaks.push({ t: this.t, i: e.index }); });
  }
  clear() { this.cars.clear(); this.props.clear(); this.breaks.length = 0; this.debris.clear(); this.events.length = 0; this.t = 0; this.t0 = 0; this.acc = 0; }
  get start() { return Math.max(this.t0, this.t - this.window); }
  /** list = every visible car: owner object, visual identity and state. */
  update(dt: number, list: Iterable<[object, { sp: VehicleSpec; sim: CarState; paintHex: string; finish: number; seed: number }]>, fx: number, fz: number, player: object | null) {
    if (!this.on) return; this.t += dt; this.acc += dt; if (this.acc < 1 / 30) return; this.acc %= 1 / 30; const t = this.t, old = t - this.window - 1;
    for (const [k, v] of list) {
      const s = v.sim; if (Math.hypot(s.pos.x - fx, s.pos.z - fz) > 150) continue; let c = this.cars.get(k); if (!c) { c = { id: this.id++, spec: v.sp, paint: v.paintHex, finish: v.finish, seed: v.seed, police: !!v.sp.police, player: k === player, track: new Track(CW), snaps: [], cv: -1, dv: -1, ref: k, removed: 1e9 }; this.cars.set(k, c); }
      row[0] = s.pos.x; row[1] = s.pos.y; row[2] = s.pos.z; row[3] = s.quat.x; row[4] = s.quat.y; row[5] = s.quat.z; row[6] = s.quat.w; row[7] = s.steerAngle; for (let i = 0; i < 4; i++) { const w = s.wheels[i]; row[8 + i] = w.steer; row[12 + i] = w.comp; row[16 + i] = w.angle % 6283.18530718; row[20 + i] = w.spin; } const L = s.lights; row[24] = (L.head ? 1 : 0) | (L.brake ? 2 : 0) | (L.reverse ? 4 : 0) | (L.turnL ? 8 : 0) | (L.turnR ? 16 : 0) | (L.hazard ? 32 : 0) | (s.driverless ? 64 : 0) | (s.siren ? 128 : 0);
      const q = s as Partial<VehicleSim>; row[25] = q.rpm ?? 1500; row[26] = q.throttleEff ?? 0; let sl = 0, vent = 0; if (q.dormant === false && q.wheels) for (const w of q.wheels as VehicleSim['wheels']) if (w.contact && w.slip > 1.05) sl = Math.max(sl, clamp((w.slideV - 1.6) / 7, 0, 1)); if (q.dmg && 'temp' in q.dmg) { const D = q.dmg as VehicleSim['dmg']; vent = clamp((D.temp - 112) / 30, 0, 1) + (D.leak > 0 && D.coolant < 0.95 ? 0.3 : 0) + (D.engineDead ? 0.3 : 0); } row[27] = sl; row[28] = vent; row[29] = q.gear ?? 1; SW.forEach((p, i) => (row[30 + i] = s.dmg.swing[p] ?? 0)); row[38] = q.speed ?? s.wheels[0].spin * v.sp.dims.R; c.track.push(t, row); c.track.trim(old);
      if (s.crush.version !== c.cv || s.dmg.version !== c.dv) { c.cv = s.crush.version; c.dv = s.dmg.version; c.snaps.push({ t, c: s.crush.snapshot(), d: cloneD(s.dmg) }); while (c.snaps.length > 1 && c.snaps[1].t < old) c.snaps.shift(); }
    }
    for (const [k, c] of this.cars) if (c.track.last < old) this.cars.delete(k);
    this.ps.forEachAwake((i, p) => { let T = this.props.get(i); if (!T) this.props.set(i, (T = new Track(7))); T.push(t, [p.pos.x, p.pos.y, p.pos.z, p.quat.x, p.quat.y, p.quat.z, p.quat.w]); T.trim(old); });
    for (const d of this.ps.debris) { let q = this.debris.get(d.id); if (!q) this.debris.set(d.id, (q = { id: d.id, kind: d.kind, scale: d.scale.clone(), mesh: d.mesh, track: new Track(7) })); if (d.body.isSleeping() && q.track.n > 1 && q.track.last > t - 1) continue; q.track.push(t, [d.pos.x, d.pos.y, d.pos.z, d.quat.x, d.quat.y, d.quat.z, d.quat.w]); q.track.trim(old); }
    while (this.events.length && this.events[0].t < old) this.events.shift(); while (this.breaks.length && this.breaks[0].t < old) this.breaks.shift(); if (this.debris.size > 160) for (const [k, q] of this.debris) if (q.track.last < old && !this.ps.debris.some(d => d.id === k)) this.debris.delete(k);
  }
  /** Worst hit in the buffer, used to cue the replay up. */
  worst() { let b: REvent | null = null; for (const e of this.events) if (e.k === 'impact' && e.player && e.t > this.start && (!b || e.a > b.a)) b = e; return b; }
}

/** Stand-in for a vehicle during playback. */
export class Ghost implements CarState {
  pos = new Vector3(); quat = new Quaternion(); prevPos = this.pos; prevQuat = this.quat; crush: CrushBody; dmg: DamageView; wheels: WheelView[]; lights = { head: false, brake: 0, reverse: false, turnL: false, turnR: false, hazard: false }; steerAngle = 0; driverless = false; siren = false; rpm = 0; throttle = 0; slide = 0; vent = 0; gear = 1; speed = 0; private snap: unknown = null; private ver = 0; visible = true;
  constructor(public info: CarInfo) { const s = info.spec, d = s.dims; this.crush = new CrushBody(d, s.stiff, s.mass); this.dmg = cloneD(info.snaps[0].d); this.wheels = [0, 1, 2, 3].map(i => ({ x: ((i % 2 ? -1 : 1) * d.track) / 2, z: i < 2 ? d.WB / 2 : -d.WB / 2, steer: 0, comp: 0, angle: 0, spin: 0 })); }
  apply(t: number) {
    const c = this.info, T = c.track, [a, b, k] = T.at(t), D = T.d; this.visible = t >= T.first - 0.05 && t <= T.last + 0.05; const m = (i: number) => lerp(D[a + i], D[b + i], k); this.pos.set(m(0), m(1), m(2)); this.quat.set(D[a + 3], D[a + 4], D[a + 5], D[a + 6]).slerp(Q.set(D[b + 3], D[b + 4], D[b + 5], D[b + 6]), k); this.steerAngle = m(7); for (let i = 0; i < 4; i++) { const w = this.wheels[i]; w.steer = m(8 + i); w.comp = m(12 + i); w.spin = m(20 + i); const da = D[b + 16 + i] - D[a + 16 + i]; w.angle = Math.abs(da) > 3000 ? D[a + 16 + i] : D[a + 16 + i] + da * k; }
    const f = D[a + 24] | 0, L = this.lights; L.head = !!(f & 1); L.brake = f & 2 ? 1 : 0; L.reverse = !!(f & 4); L.turnL = !!(f & 8); L.turnR = !!(f & 16); L.hazard = !!(f & 32); this.driverless = !!(f & 64); this.siren = !!(f & 128); this.rpm = m(25); this.throttle = m(26); this.slide = m(27); this.vent = D[a + 28]; this.gear = D[a + 29]; this.speed = m(38);
    let s = c.snaps[0]; for (const q of c.snaps) { if (q.t <= t + 0.001) s = q; else break; } if (s !== this.snap) { this.snap = s; this.crush.restore(s.c); this.dmg = cloneD(s.d); this.dmg.version = ++this.ver; } SW.forEach((p, i) => (this.dmg.swing[p] = m(30 + i)));
  }
}
const Q = new Quaternion();
export interface DebrisView { id: number; kind: string; mesh: unknown; pos: Vector3; quat: Quaternion; ppos: Vector3; pquat: Quaternion; scale: Vector3 }
/** Plays a recording back through the normal renderer. The live world stays frozen underneath. */
export class Playback {
  t: number; start: number; end: number; speed = 0.25; playing = true; ghosts: Ghost[] = []; player: Ghost | null = null; debris: DebrisView[] = []; private saved = new Map<number, { p: Vector3; q: Quaternion; pp: Vector3; pq: Quaternion; s: PS }>(); private lastT: number; onEvent: (e: REvent) => void = () => {}; onSeek: () => void = () => {};
  constructor(public rec: Recorder, private ps: PropSystem) {
    this.end = rec.t; this.start = rec.start; for (const c of rec.cars.values()) if (c.track.n > 1 && c.track.last > this.start) { const g = new Ghost(c); this.ghosts.push(g); if (c.player) this.player = g; } const w = rec.worst(); this.t = this.lastT = clamp((w?.t ?? this.end - 5) - 2.2, this.start, this.end - 0.1);
    const save = (i: number) => { if (this.saved.has(i)) return; const p = ps.props[i]; this.saved.set(i, { p: p.pos.clone(), q: p.quat.clone(), pp: p.ppos.clone(), pq: p.pquat.clone(), s: p.state }); }; for (const i of rec.props.keys()) save(i); for (const b of rec.breaks) save(b.i); this.apply();
  }
  seek(t: number) { this.t = this.lastT = clamp(t, this.start, this.end); this.onSeek(); this.apply(); }
  /** Returns the game-time step that was played. */
  update(dt: number) { if (!this.playing) return 0; const n = this.t + dt * this.speed; if (n >= this.end) { this.t = this.end; this.playing = false; } else this.t = n; const d = this.t - this.lastT; for (const e of this.rec.events) if (e.t > this.lastT && e.t <= this.t) this.onEvent(e); this.lastT = this.t; this.apply(); return d; }
  private apply() {
    const t = this.t; for (const g of this.ghosts) g.apply(t); const P = this.ps.props, broke = new Map<number, number>(); for (const b of this.rec.breaks) broke.set(b.i, b.t);
    for (const [i, s] of this.saved) { const p = P[i], bt = broke.get(i), T = this.rec.props.get(i); if (bt !== undefined && t < bt) { p.state = PS.Intact; p.pos.set(p.x, p.y + p.def.hy, p.z); p.quat.setFromAxisAngle(UP, p.yaw); } else if (T && T.n && s.s !== PS.Gone) { const [a, b, k] = T.at(t), D = T.d; p.state = PS.Dynamic; p.pos.set(lerp(D[a], D[b], k), lerp(D[a + 1], D[b + 1], k), lerp(D[a + 2], D[b + 2], k)); p.quat.set(D[a + 3], D[a + 4], D[a + 5], D[a + 6]).slerp(Q.set(D[b + 3], D[b + 4], D[b + 5], D[b + 6]), k); } else { p.state = s.s; p.pos.copy(s.p); p.quat.copy(s.q); } p.ppos.copy(p.pos); p.pquat.copy(p.quat); this.ps.moved.add(p.type); }
    this.debris.length = 0; for (const d of this.rec.debris.values()) { const T = d.track; if (!T.n || t < T.first) continue; const [a, b, k] = T.at(t), D = T.d, pos = new Vector3(lerp(D[a], D[b], k), lerp(D[a + 1], D[b + 1], k), lerp(D[a + 2], D[b + 2], k)), quat = new Quaternion(D[a + 3], D[a + 4], D[a + 5], D[a + 6]).slerp(Q.set(D[b + 3], D[b + 4], D[b + 5], D[b + 6]), k); this.debris.push({ id: d.id, kind: d.kind, mesh: d.mesh, pos, quat, ppos: pos, pquat: quat, scale: d.scale }); }
  }
  /** Put the live props back exactly as they were. */
  finish() { for (const [i, s] of this.saved) { const p = this.ps.props[i]; p.pos.copy(s.p); p.quat.copy(s.q); p.ppos.copy(s.pp); p.pquat.copy(s.pq); p.state = s.s; this.ps.moved.add(p.type); } }
  impacts() { return this.rec.events.filter(e => e.k === 'impact' && e.player && e.a > 2.5 && e.t > this.start); }
}
const UP = new Vector3(0, 1, 0);
export type { Debris };
