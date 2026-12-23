import { Quaternion, Vector3 } from 'three';
import { NavGraph, Lane, linkPts, sample, type PathPt } from './Nav';
import { steerTo, driveSpeed } from './Driver';
import { CrushBody } from '../vehicle/Crush';
import { PARTS, PANES, LAMPS } from '../vehicle/DamageState';
import type { CarState, DamageView, WheelView } from '../vehicle/CarState';
import type { VehicleSim } from '../vehicle/VehicleSim';
import { pickTraffic, SPECS, type VehicleSpec } from '../vehicle/specs';
import { signalState } from '../world/CityPlan';
import { clamp, damp, RNG, wrapAngle } from '../core/math';

const pristine = new Map<string, { crush: CrushBody; dmg: DamageView }>();
export function pristineState(sp: VehicleSpec) { let p = pristine.get(sp.id); if (!p) { p = { crush: new CrushBody(sp.dims, sp.stiff, sp.mass), dmg: { version: 0, parts: Object.fromEntries(PARTS.map(k => [k, 0])), glass: Object.fromEntries(PANES.map(k => [k, 0])), lamps: Object.fromEntries(LAMPS.map(k => [k, false])), swing: {}, wheels: [0, 1, 2, 3].map(() => ({ flat: 0, toe: 0, camber: 0, sus: 0, off: false })), scrape: { front: 0, rear: 0, left: 0, right: 0 } } as unknown as DamageView }; pristine.set(sp.id, p); } return p; }
/** A car on rails: looks like a vehicle, costs almost nothing. */
export class RailCar implements CarState {
  pos = new Vector3(); quat = new Quaternion(); prevPos = new Vector3(); prevQuat = new Quaternion(); crush: CrushBody; dmg: DamageView; wheels: WheelView[]; lights = { head: false, brake: 0, reverse: false, turnL: false, turnR: false, hazard: false }; steerAngle = 0; driverless = false; siren = false;
  constructor(sp: VehicleSpec) { const p = pristineState(sp), d = sp.dims; this.crush = p.crush; this.dmg = p.dmg; this.wheels = [0, 1, 2, 3].map(i => ({ x: (i % 2 ? -1 : 1) * d.track / 2, z: i < 2 ? d.WB / 2 : -d.WB / 2, steer: 0, comp: 0, angle: 0, spin: 0 })); }
  place(x: number, y: number, z: number, yaw: number, pitch: number, v: number, steer: number, dt: number, R: number) { this.pos.set(x, y, z); Q1.setFromAxisAngle(UP, yaw); Q2.setFromAxisAngle(RIGHT, -Math.atan(pitch)); this.quat.multiplyQuaternions(Q1, Q2); this.prevPos.copy(this.pos); this.prevQuat.copy(this.quat); this.steerAngle = steer; this.wheels.forEach((w, i) => { w.spin = v / R; w.angle += (v / R) * dt; w.steer = i < 2 ? steer : 0; }); }
}
const UP = new Vector3(0, 1, 0), RIGHT = new Vector3(1, 0, 0), Q1 = new Quaternion(), Q2 = new Quaternion();

export interface Actor { x: number; y: number; z: number; vx: number; vz: number; r: number; siren: boolean; player: boolean; v: VehicleSim | null }
export type TMode = 'drive' | 'yield' | 'panic' | 'stopped' | 'wreck';
interface Res { car: TrafficCar; from: number; to: number; t: number; straight: boolean }
const P = { x: 0, y: 0, z: 0, h: 0, p: 0 }, P2 = { x: 0, y: 0, z: 0, h: 0, p: 0 };

export class TrafficCar {
  lane!: Lane; next: Lane | null = null; link: PathPt[] | null = null; onLink = false; s = 0; v = 0; lat = 0; latT = 0; hint = 0; mode: TMode = 'drive'; modeT = 0; rail: RailCar; sim: VehicleSim | null = null; v0k: number; acc = 0; brake = false; blockedT = 0; waitT = 0; turn = 0; horn = 0; res = -1; gap: number; laneT = 0; id: number; dead = false; seed: number; laneChange: { from: Lane; t: number } | null = null; police = false; private static n = 1; lastHit = 0;
  constructor(public spec: VehicleSpec, r: RNG) { this.id = TrafficCar.n++; this.rail = new RailCar(spec); this.v0k = r.range(0.86, 1.12); this.gap = r.range(1.6, 3); this.seed = r.next(); }
  get state(): CarState { return this.sim ?? this.rail; }
  get half() { return this.spec.dims.L / 2; }
}
/** Civilian traffic. Cars near the player are simulated in full; the rest follow their lanes on rails. */
export class Traffic {
  cars: TrafficCar[] = []; private rng = new RNG(77); private res = new Map<number, Res[]>(); private byLane = new Map<Lane, TrafficCar[]>(); target = 40; patrols = 0; time = 0; private spawnT = 0; near = 72; far = 98; maxLive = 13; onHorn: (c: TrafficCar) => void = () => {}; frozen = false; wrecks = 0;
  constructor(public nav: NavGraph, private make: (sp: VehicleSpec, x: number, y: number, z: number, yaw: number, v: number) => VehicleSim, private drop: (v: VehicleSim) => void, private groundY: (x: number, y: number, z: number) => number, private onAdd: (c: TrafficCar) => void, private onRemove: (c: TrafficCar) => void) {}
  clear() { for (const c of [...this.cars]) this.remove(c); this.res.clear(); }
  remove(c: TrafficCar) { if (c.sim) { this.drop(c.sim); c.sim = null; } this.release(c); this.cars.splice(this.cars.indexOf(c), 1); c.dead = true; this.onRemove(c); }
  /** Hand a car over to another system without destroying it. */
  detach(c: TrafficCar) { this.release(c); this.cars.splice(this.cars.indexOf(c), 1); c.dead = true; }
  private release(c: TrafficCar) { if (c.res < 0) return; const l = this.res.get(c.res); if (l) { const i = l.findIndex(r => r.car === c); if (i >= 0) l.splice(i, 1); } c.res = -1; }
  /** Fill the streets around a point. */
  populate(x: number, z: number, min = 35) { for (let i = 0; i < this.target * 4 && this.cars.length < this.target; i++) this.trySpawn(x, z, min, 250, null); }
  private trySpawn(x: number, z: number, r0: number, r1: number, fwd: { x: number; z: number } | null) {
    const L = this.nav.lanes[this.rng.int(0, this.nav.lanes.length - 1)]; const near = (l: Lane) => { const p = l.pts[(l.pts.length / 2) | 0]; return Math.abs(p.x - x) < r1 + 200 && Math.abs(p.z - z) < r1 + 200; }; let lane: Lane | null = near(L) ? L : null; for (let k = 0; k < 24 && !lane; k++) { const q = this.nav.lanes[this.rng.int(0, this.nav.lanes.length - 1)]; if (near(q)) lane = q; } if (!lane || lane.len < 14) return null; if (lane.edge.kind === 'street' && this.rng.chance(0.35)) return null;
    const s = this.rng.range(6, lane.len - 4); sample(lane.pts, s, P); const dx = P.x - x, dz = P.z - z, d = Math.hypot(dx, dz); if (d < r0 || d > r1) return null; if (fwd && d < 165 && (dx * fwd.x + dz * fwd.z) / d > 0.3) return null; for (const c of this.cars) if (Math.hypot(c.state.pos.x - P.x, c.state.pos.z - P.z) < 11) return null;
    const cop = this.patrols > 0 && this.cars.filter(q => q.police).length < this.patrols, sp = cop ? (this.rng.chance(0.25) ? SPECS.cop_suv : SPECS.cop_sedan) : pickTraffic(this.rng.next()), c = new TrafficCar(sp, this.rng); c.police = cop; if (cop) c.v0k = 0.95; c.lane = lane; c.s = s; c.v = lane.edge.speed * 0.7; this.pickNext(c); this.place(c, 0); this.cars.push(c); this.onAdd(c); return c;
  }
  private pickNext(c: TrafficCar) {
    const l = c.lane, ex = this.nav.exits(l), two = l.edge.lanes > 1; const ok = ex.filter(e => !two || e.turn === 0 || (e.turn > 0 ? l.k === 0 : l.k === l.edge.lanes - 1)); const w = (e: { e: { kind: string }; turn: number }) => (e.turn === 0 ? 3 : 1) * (e.e.kind === 'street' ? 0.7 : e.e.kind === 'ramp' ? 0.8 : 1.4); const pool = ok.length ? ok : ex; if (!pool.length) { c.next = null; c.link = null; return; }
    let t = 0; for (const e of pool) t += w(e); let r = this.rng.next() * t, pick = pool[0]; for (const e of pool) if ((r -= w(e)) <= 0) { pick = e; break; } const n = pick.e.lanes, k = pick.turn > 0 ? 0 : pick.turn < 0 ? n - 1 : Math.min(l.k, n - 1); c.next = this.nav.lane(pick.e.id, pick.d, k) ?? null; c.turn = pick.turn; const A = l.pts[l.pts.length - 1]; c.link = c.next ? linkPts(A, l.h1, c.next.pts[0], c.next.h0) : null;
  }
  private path(c: TrafficCar, s: number, out: typeof P) { // position s metres along the car's current route
    if (c.onLink) { const L = c.link![c.link!.length - 1].s; if (s <= L || !c.next) sample(c.link!, Math.min(s, L), out, c.hint); else sample(c.next.pts, s - L, out); } else if (s <= c.lane.len || !c.link) sample(c.lane.pts, Math.min(s, c.lane.len), out, c.hint); else { const q = s - c.lane.len, L = c.link[c.link.length - 1].s; if (q < L) sample(c.link, q, out); else if (c.next) sample(c.next.pts, q - L, out); }
    if (c.lat) { out.x += -Math.cos(out.h) * c.lat; out.z += Math.sin(out.h) * c.lat; }
  }
  private place(c: TrafficCar, dt: number) { this.path(c, c.s + c.spec.dims.WB / 2, P); this.path(c, Math.max(0, c.s - c.spec.dims.WB / 2), P2); const x = (P.x + P2.x) / 2, z = (P.z + P2.z) / 2, dx = P.x - P2.x, dz = P.z - P2.z, l = Math.hypot(dx, dz) || 1, y0 = this.groundY(P.x, P.y + 1, P.z), y1 = this.groundY(P2.x, P2.y + 1, P2.z); const yaw = Math.atan2(dx, dz); c.rail.place(x, (y0 + y1) / 2 + 0.01, z, yaw, (y0 - y1) / l, c.v, clamp(wrapAngle(P.h - yaw) * 1.6, -0.6, 0.6), dt, c.spec.dims.R); }
  private advance(c: TrafficCar) { if (!c.onLink && c.s > c.lane.len) { if (!c.link || !c.next) { c.dead = true; return; } c.s -= c.lane.len; c.onLink = true; c.hint = 0; } if (c.onLink) { const L = c.link![c.link!.length - 1].s; if (c.s > L) { c.s -= L; c.lane = c.next!; c.onLink = false; c.hint = 0; this.pickNext(c); } } if (!c.onLink && c.res >= 0 && c.s > 5 + c.half) this.release(c); }
  /** Two movements through a junction cross unless they are parallel or peel apart. */
  private conflict(a: Res, from: number, to: number, straight: boolean) { if (a.from === from) return false; const opp = Math.abs(wrapAngle(a.from - from)) > 2.4; if (opp && a.straight && straight) return false; const right = (f: number, t: number) => wrapAngle(t - f) < -0.6; if (opp && ((right(a.from, a.to) && (straight || right(from, to))) || (right(from, to) && a.straight))) return false; if (right(from, to) && right(a.from, a.to)) return false; if (right(from, to) && Math.abs(wrapAngle(a.to - to)) > 0.8) return false; if (right(a.from, a.to) && Math.abs(wrapAngle(a.to - to)) > 0.8) return false; return true; }
  private mayEnter(c: TrafficCar, dist: number, dt: number): boolean {
    if (c.res === c.lane.end) return true; const n = this.nav.plan.nodes[c.lane.end], nx = c.next!; if (c.lane.edge.kind === 'highway' && nx.edge.kind === 'highway') return true; if (c.lane.edge.kind === 'highway' && nx.edge.kind === 'ramp') return true;
    const ns = Math.abs(Math.cos(c.lane.h1)) > 0.7; if (n.signal) { const st = signalState(this.time, n.i, n.j, ns ? 0 : 1); const rightOnRed = st === 2 && c.turn < 0 && c.v < 0.6 && c.waitT > 1.6; if (st === 2 && !rightOnRed) return false; if (st === 1 && dist > (c.v * c.v) / 7) return false; } else if (n.stop && c.waitT < 0.9 + c.seed * 0.8) return false;
    const L = this.res.get(n.id) ?? []; if (!this.res.has(n.id)) this.res.set(n.id, L); for (let i = L.length - 1; i >= 0; i--) { L[i].t += dt; if (L[i].t > 14 || L[i].car.dead) L.splice(i, 1); } if (dist > Math.max(7, c.v * 1.7)) return true; const str = c.turn === 0; for (const r of L) if (r.car !== c && this.conflict(r, c.lane.h1, nx.h0, str)) return false;
    if (c.turn > 0 && n.signal) for (const o of this.cars) { if (o === c || o.onLink || o.lane.end !== n.id || o.turn > 0 || Math.abs(wrapAngle(o.lane.h1 - c.lane.h1)) < 2.4) continue; const d = o.lane.len - o.s; if (d < 9 + o.v * 2.6 && o.v > 2.5) return false; } // gap in oncoming traffic
    const q = this.byLane.get(nx); if (q) for (const o of q) if (o.s < c.spec.dims.L + 6 && o.v < 2) return false; L.push({ car: c, from: c.lane.h1, to: nx.h0, t: 0, straight: str }); c.res = n.id; return true;
  }
  /** Called at the AI rate. */
  think(dt: number, actors: Actor[], px: number, pz: number, fwd: { x: number; z: number }) {
    this.time += dt; this.byLane.clear(); for (const c of this.cars) if (c.mode !== 'wreck' && !c.onLink) { const l = this.byLane.get(c.lane); if (l) l.push(c); else this.byLane.set(c.lane, [c]); } for (const l of this.byLane.values()) l.sort((a, b) => a.s - b.s); this.wrecks = 0; let live = 0; for (const c of this.cars) if (c.sim) live++;
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i], pos = c.state.pos, d = Math.hypot(pos.x - px, pos.z - pz); if (c.dead || d > 330 || (d > 210 && this.cars.length > this.target) || (c.mode === 'wreck' && d > 190)) { this.remove(c); continue; }
      if (!c.sim && d < this.near && live < this.maxLive) { const r = c.rail; c.sim = this.make(c.spec, r.pos.x, this.groundY(r.pos.x, r.pos.y + 1, r.pos.z) + 0.01, r.pos.z, Math.atan2(2 * (r.quat.w * r.quat.y + r.quat.x * r.quat.z), 1 - 2 * (r.quat.x ** 2 + r.quat.y ** 2)), c.v); c.sim.tag = 'traffic'; Object.assign(c.sim.lights, r.lights); live++; }
      else if (c.sim && d > this.far && c.sim.crush.version === 0 && c.mode !== 'wreck') { this.drop(c.sim); c.sim = null; live--; }
      if (c.mode === 'wreck') { this.wrecks++; const v = c.sim!; v.ctrl.throttle = 0; v.ctrl.brake = v.speed > 1 ? 0.35 : 0.6; v.ctrl.steer *= 0.9; v.lights.hazard = !v.dmg.lamps.tailL; continue; }
      this.decide(c, dt, actors);
    }
    this.spawnT -= dt; if (this.spawnT <= 0 && this.cars.length < this.target) { this.spawnT = 0.12; this.trySpawn(px, pz, 125, 270, fwd); }
  }
  private decide(c: TrafficCar, dt: number, actors: Actor[]) {
    const st = c.state, sim = c.sim; c.modeT += dt; c.horn = Math.max(0, c.horn - dt); if (sim) { // keep the route parameter in step with where the physics put the car
      let bs = c.s, bd = 1e9; for (let q = -4; q <= 9; q += 1) { const s = Math.max(0, c.s + q * Math.max(0.35, Math.abs(c.v) * dt * 0.7)); this.path(c, s, P); const e = (P.x - st.pos.x) ** 2 + (P.z - st.pos.z) ** 2; if (e < bd) { bd = e; bs = s; } } c.s = bs; c.v = Math.max(0, sim.speed); this.advance(c); if (c.dead) return;
      if (sim.lastHitT < 0.2 && sim.lastHitSpeed > 2.2 && c.lastHit !== sim.lastHitSpeed) { c.lastHit = sim.lastHitSpeed; if (sim.lastHitSpeed > 7 || sim.dmg.health < 0.72 || sim.dmg.disabled) { c.mode = 'wreck'; this.release(c); return; } c.mode = 'stopped'; c.modeT = 0; c.horn = 1.2; this.onHorn(c); }
      if (bd > 60 || sim.up.y < 0.5) { c.blockedT += dt; if (c.blockedT > 5 || sim.up.y < 0.4) { c.mode = 'wreck'; this.release(c); return; } }
    }
    const kind = c.lane.edge.kind; let v0 = c.lane.edge.speed * c.v0k * (1 - this.slow), a = 9; if (c.onLink) v0 = Math.min(v0, c.turn === 0 ? v0 : c.turn > 0 ? 7 : 5.2); const rem = c.onLink ? 0 : c.lane.len - c.s - c.half; if (!c.onLink && c.turn !== 0 && rem < 40 && c.next?.edge.kind !== 'ramp') v0 = Math.min(v0, Math.sqrt((c.turn > 0 ? 49 : 27) + 2 * 2.2 * Math.max(0, rem)));
    // --- leader, across the junction if needed
    let gap = 1e9, lv = 0; const lead = (o: TrafficCar, g: number) => { if (g > -1 && g < gap) { gap = Math.max(0.1, g); lv = o.v; } }; const list = c.onLink ? (c.next ? this.byLane.get(c.next) : null) : this.byLane.get(c.lane);
    if (list) for (const o of list) { if (o === c) continue; const base = c.onLink ? c.link![c.link!.length - 1].s - c.s : -c.s; if (c.onLink || o.s > c.s) { lead(o, o.s + base - o.half - c.half); break; } } if (!c.onLink && gap > 60 && c.next) { const q = this.byLane.get(c.next); if (q?.length) lead(q[0], c.lane.len - c.s + (c.link?.[c.link.length - 1].s ?? 0) + q[0].s - q[0].half - c.half); } if (c.onLink) for (const o of this.cars) if (o !== c && o.onLink && o.next === c.next && o.lane === c.lane && o.s > c.s) lead(o, o.s - c.s - o.half - c.half);
    // --- anything physically in the way: player, police, wrecks
    this.path(c, c.s, P); const hx = Math.sin(P.h), hz = Math.cos(P.h), W = c.spec.dims.W / 2; let siren: Actor | null = null, threat: Actor | null = null;
    for (const o of actors) { if (o.v && o.v === sim) continue; const dx = o.x - st.pos.x, dz = o.z - st.pos.z, dd = Math.hypot(dx, dz); if (dd > 70 || Math.abs(o.y - st.pos.y) > 3.5) continue; const f = dx * hx + dz * hz, l = -dx * hz + dz * hx; if (f > 0 && dd < 45) { this.path(c, c.s + f, P2); const off = Math.hypot(o.x - P2.x, o.z - P2.z); if (off < W + o.r * 0.55 + 0.35) { const g = f - c.half - o.r, ov = o.vx * hx + o.vz * hz; if (g < gap) { gap = Math.max(0.1, g); lv = Math.max(0, ov); } } } const cl = -(dx * (o.vx - hx * c.v) + dz * (o.vz - hz * c.v)) / Math.max(dd, 1); if (o.siren && dd < 55 && (f < 8 || cl > 6)) siren = o; if (cl > 11 && dd < 26 && dd / cl < 1.5 && Math.abs(l) < 6) threat = o; }
    // --- mood
    if (c.mode === 'stopped') { if (c.modeT > 6 + c.seed * 6) c.mode = 'drive'; v0 = 0; } else if (threat && c.mode !== 'panic') { c.mode = 'panic'; c.modeT = 0; c.horn = 1.1; this.onHorn(c); } else if (c.mode === 'panic') { if (c.modeT > 2.4) c.mode = 'drive'; } else if (siren && kind !== 'ramp') { if (c.mode !== 'yield') { c.mode = 'yield'; c.modeT = 0; } } else if (c.mode === 'yield' && c.modeT > 3.5) c.mode = 'drive';
    if (c.mode === 'yield') { v0 = Math.min(v0, c.onLink || rem < 6 ? 6 : 2.2); c.latT = c.onLink ? 0 : Math.max(0, c.lane.edge.hw - (c.lane.edge.kind === 'ramp' ? 0 : c.lane.edge.laneOff[c.lane.k]) - W - 0.5) * (c.lane.k === c.lane.edge.lanes - 1 ? 0.75 : 0.35); if (siren) c.modeT = Math.min(c.modeT, 2.5); } else if (c.mode === 'panic') { v0 = Math.min(v0, c.modeT < 1.5 ? 0 : 4); c.latT = c.onLink ? 0 : 0.9; } else c.latT = 0;
    c.lat = damp(c.lat, c.latT, 1.1, dt * (0.3 + Math.min(1, c.v / 5)));
    // --- junction
    if (!c.onLink && c.next) { const stop = rem - 0.4; if (rem < 45 && !this.mayEnter(c, Math.max(0, rem), dt)) { if (stop < gap) { gap = Math.max(0.05, stop + c.gap * 0.6); lv = 0; } if (rem < 5 && c.v < 0.5) c.waitT += dt; } else if (rem < 3) c.waitT = 0; if (rem > 8) c.waitT = 0; }
    // --- intelligent driver model
    const T = 1.35, am = 2.1, b = 2.7, ss = c.gap + Math.max(0, c.v * T + (c.v * (c.v - lv)) / (2 * Math.sqrt(am * b))); a = v0 < 0.1 ? -6 : am * (1 - (c.v / v0) ** 4); if (gap < 1e8) a = Math.min(a, am * (1 - (ss / gap) ** 2)); if (v0 > 0.1 && c.v > v0) a = Math.max(a, -4); a = clamp(a, c.mode === 'panic' ? -8.5 : -7.5, am); c.acc = a;
    if (c.v < 0.4 && gap < 6 && c.mode === 'drive') c.blockedT += dt; else c.blockedT = Math.max(0, c.blockedT - dt * 2); if (c.blockedT > 9 && c.seed > 0.4 && c.horn <= 0) { c.horn = 0.7; c.blockedT = 4; this.onHorn(c); }
    // --- overtake slow or stationary traffic on multi-lane roads
    c.laneT -= dt; if (!c.onLink && c.lane.edge.lanes > 1 && c.laneT <= 0 && c.mode === 'drive' && rem > 38 && gap < 24 && lv < v0 * 0.65) { const k = c.lane.k ? 0 : 1, o = this.nav.lane(c.lane.edge.id, c.lane.dir, k); if (o) { const q = this.byLane.get(o) ?? []; let ok = true; for (const w of q) { const g = w.s - c.s; if (g > -13 - w.v * 0.6 && g < 14) ok = false; } for (const w of actors) { this.path(c, c.s, P); const dx = w.x - P.x, dz = w.z - P.z; if (Math.hypot(dx, dz) < 13) ok = false; } if (ok) { const w = o.edge.laneOff[1] - o.edge.laneOff[0]; c.lat += (c.lane.k > k ? 1 : -1) * w; c.lane = o; c.s = Math.min(c.s, o.len); this.pickNext(c); c.laneT = 6; } } }
    const L = st.lights; L.head = this.lightsOn; L.brake = a < -0.8 || c.v < 0.2 ? 1 : 0; const sig = !c.onLink && rem < 34 ? c.turn : c.onLink ? c.turn : 0; L.turnL = sig > 0 || (c.laneT > 4 && c.lat > 0.4); L.turnR = sig < 0 || (c.laneT > 4 && c.lat < -0.4); L.hazard = c.mode === 'stopped';
    if (sim) { const la = 3.6 + c.v * 0.55; this.path(c, c.s + la, P); if (c.mode === 'panic' && c.modeT < 0.9) { P.x += -Math.cos(P.h) * 1.4; P.z += Math.sin(P.h) * 1.4; } steerTo(sim, P.x, P.z); if (c.v < 0.3 && (a <= 0.02 || v0 < 0.1)) { sim.ctrl.throttle = 0; sim.ctrl.brake = 0.5; } else { const want = c.v + a * 0.6; driveSpeed(sim, Math.max(0, want), 0.9); if (a < -2) { sim.ctrl.throttle = 0; sim.ctrl.brake = clamp(-a / (sim.spec.brakeG * 9), 0.1, 1); } } }
  }
  slow = 0; lightsOn = false;
  /** Advance rail cars every frame so they stay smooth. */
  move(dt: number) { for (const c of this.cars) { if (c.sim || c.mode === 'wreck') continue; c.v = Math.max(0, c.v + c.acc * dt); c.s += c.v * dt; this.advance(c); if (!c.dead) this.place(c, dt); } }
}
