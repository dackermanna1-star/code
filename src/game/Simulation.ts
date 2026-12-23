import { Vector3 } from 'three';
import { CityPlan } from '../world/CityPlan';
import { Ground, newHit } from '../world/Ground';
import { PhysicsWorld, RAPIER, GR, DT } from '../sim/PhysicsWorld';
import { PropSystem, PS } from '../sim/PropSystem';
import { CrushSolver } from '../sim/CrushSolver';
import { Wreckage } from '../sim/Wreckage';
import { EventBus } from '../core/events';
import { VehicleSim } from '../vehicle/VehicleSim';
import type { VehicleSpec } from '../vehicle/specs';
import { NavGraph } from '../ai/Nav';
import { Traffic, type Actor, type TrafficCar } from '../ai/Traffic';
import { Police, type Cop } from '../ai/Police';

export interface SimHooks { onTraffic(c: TrafficCar, added: boolean): void; onCop(c: Cop, added: boolean): void; onPatrolAdopted(from: TrafficCar, to: Cop): void }
const AI_DT = 1 / 30;
/** The whole game world with no rendering, so it runs the same in the browser and in tests. */
export class Simulation {
  plan = new CityPlan(); ground = new Ground(this.plan); bus = new EventBus(); pw: PhysicsWorld; props: PropSystem; solver: CrushSolver; wreck: Wreckage; nav: NavGraph; traffic: Traffic; police: Police;
  vehicles: VehicleSim[] = []; player: VehicleSim | null = null; time = 0; view = { x: 0, z: 1 }; hooks: SimHooks = { onTraffic: () => {}, onCop: () => {}, onPatrolAdopted: () => {} };
  /** patrol cars react to what they see (free roam) */
  law = true; private aiT = 0; private ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }); private hit = newHit(); private reports = 0; private speeding = 0; private runtimeProps: number[] = []; private strayT = 0;
  constructor() {
    this.pw = new PhysicsWorld(this.plan, this.ground); this.props = new PropSystem(this.pw, this.bus, this.plan.props); this.solver = new CrushSolver(this.pw, this.props, this.bus); this.wreck = new Wreckage(this.ground, this.bus, this.props); this.nav = new NavGraph(this.plan);
    const gy = (x: number, y: number, z: number) => this.groundY(x, y, z);
    this.traffic = new Traffic(this.nav, (sp, x, y, z, yaw, v) => this.make(sp, x, y, z, yaw, v), v => this.drop(v), gy, c => this.hooks.onTraffic(c, true), c => this.hooks.onTraffic(c, false));
    this.police = new Police(this.nav, {
      make: (sp, x, y, z, yaw, v) => this.make(sp, x, y, z, yaw, v), drop: v => this.drop(v), groundY: gy, los: (a, b) => this.los(a, b), ray: (x, y, z, dx, dz, len) => this.cast(x, y, z, dx, 0, dz, len), onAdd: c => this.hooks.onCop(c, true), onRemove: c => this.hooks.onCop(c, false), others: () => this.vehicles,
      addProp: (type, x, z, yaw, y) => { const i = this.props.add({ type, x, z, yaw, abs: y } as never); this.runtimeProps.push(i); return i; }, removeProp: i => this.props.remove(i),
    }, this.bus);
    this.bus.on('impact', e => { const p = this.player; if (!p) return; const mine = e.vehicle === p; if (!mine || e.speed < 2.5) return; if (e.other?.isPolice) this.offence(5 + e.speed * 0.4, true); else if (e.other) this.offence(2 + e.speed * 0.25, e.other.tag !== 'parked' || e.speed > 6); });
    this.bus.on('propBreak', e => { if (this.player && e.pos.distanceTo(this.player.pos) < 12) this.offence(1.2, false); });
  }
  static async create() { await PhysicsWorld.init(); return new Simulation(); }
  groundY(x: number, y: number, z: number) { return this.ground.sample(x, y, z, this.hit).h; }
  make(sp: VehicleSpec, x: number, y: number, z: number, yaw: number, v = 0) { const s = new VehicleSim(sp, this.pw, this.bus, x, y, z, yaw); s.teleport(x, y, z, yaw, v); this.vehicles.push(s); return s; }
  drop(v: VehicleSim) { const i = this.vehicles.indexOf(v); if (i >= 0) this.vehicles.splice(i, 1); v.destroy(); }
  /** Distance travelled before hitting a wall (or len). */
  cast(x: number, y: number, z: number, dx: number, dy: number, dz: number, len: number, g = GR.rayStatic) { const l = Math.hypot(dx, dy, dz) || 1; this.ray.origin = { x, y, z }; this.ray.dir = { x: dx / l, y: dy / l, z: dz / l }; const h = this.pw.world.castRay(this.ray, len, true, undefined, g); return h ? h.timeOfImpact : len; }
  los(a: Vector3, b: Vector3) { const l = a.distanceTo(b); return this.cast(a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z, l) >= l - 0.6; }

  private seenByPatrol() { const p = this.player!; let best: TrafficCar | null = null, bd = 95; for (const c of this.traffic.cars) { if (!c.police || !c.sim) continue; const d = c.sim.pos.distanceTo(p.pos); if (d < bd && this.los(c.sim.pos.clone().setY(c.sim.pos.y + 1.3), p.pos.clone().setY(p.pos.y + 1.1))) { bd = d; best = c; } } return best; }
  private offence(h: number, serious: boolean) {
    const P = this.police; if (P.state !== 'none') { P.offence(h); return; } if (!this.law) return; this.reports += h; const w = this.seenByPatrol(); if (w && (serious || this.reports > 4)) this.engage(w); else if (this.reports > 34) this.startPursuit(1);
  }
  private engage(first: TrafficCar) { this.startPursuit(1); void first; }
  /** Patrol cars close enough join straight away; the rest arrive by radio. */
  startPursuit(level = 1) { this.reports = 0; this.police.start(level); const p = this.player; if (!p) return; for (const c of [...this.traffic.cars]) if (c.police && c.sim && c.sim.pos.distanceTo(p.pos) < 160 && c.mode !== 'wreck') { const v = c.sim; this.traffic.detach(c); c.sim = null; const cop = this.police.adopt(v); this.hooks.onPatrolAdopted(c, cop); } }

  /** One fixed physics step. */
  step() {
    this.time += DT; this.aiT += DT; const p = this.player; if (this.aiT >= AI_DT - 1e-6) { this.aiT -= AI_DT; this.think(AI_DT); }
    for (const v of this.vehicles) v.step(DT); if (this.police.strips.length) this.police.checkStrips(this.vehicles);
    this.solver.step(this.vehicles, DT); this.pw.step(); this.props.step(DT, p?.pos.x ?? 0, p?.pos.z ?? 0); if (p) { this.wreck.focus.copy(p.pos); this.wreck.fluids.rain = this.ground.puddles > 0.05 ? this.ground.wet : 0; this.wreck.update(DT, this.time, this.vehicles, p.pos.x, p.pos.z); }
  }
  /** Bring render-facing state up to date after the last step of a frame. */
  sync() { for (const v of this.vehicles) if (!v.dormant) v.readBody(); }
  private think(dt: number) {
    const p = this.player; if (!p) return; const T = this.traffic; T.time = this.time - dt; const actors: Actor[] = []; const pv = Math.abs(p.speed);
    for (const v of this.vehicles) { const t = v.tag === 'traffic'; if (t && v.lastHitT > 60 && v.driverless === false && T.cars.some(c => c.sim === v && c.mode !== 'wreck')) continue; actors.push({ x: v.pos.x, y: v.pos.y, z: v.pos.z, vx: v.vel.x, vz: v.vel.z, r: v.spec.dims.W / 2 + 0.9, siren: v.siren, player: v === p, v }); }
    T.think(dt, actors, p.pos.x, p.pos.z, this.view); this.police.think(dt, p, this.view);
    if (this.law && this.police.state === 'none') { this.reports = Math.max(0, this.reports - dt * 0.25); const h = pv > 14 ? this.nav.locate(p.pos.x, p.pos.y, p.pos.z, 14) : null, lim = h ? this.plan.edges[h.edge].speed : 13; if (pv > lim * 1.55 + 3) this.speeding += dt; else this.speeding = Math.max(0, this.speeding - dt); if (this.speeding > 1.2) { const w = this.seenByPatrol(); if (w) { this.speeding = 0; this.engage(w); } else this.speeding = 0.9; } }
    this.strayT -= dt; if (this.strayT <= 0) { this.strayT = 0.5; for (const v of this.vehicles) if (!v.dormant && v !== p && !v.isPolice && (v.driverless || T.cars.some(c => c.sim === v && c.mode === 'wreck')) && v.vel.lengthSq() < 0.02 && v.lastHitT > 2.5 && v.contactT > 1) v.rest(); }
  }
  /** Back to an untouched city. */
  resetWorld() { this.wreck.clear(); this.police.clear(); this.traffic.clear(); for (const i of this.runtimeProps) if (this.props.props[i].state !== PS.Gone) this.props.remove(i); this.props.resetAll(); for (const i of this.runtimeProps) this.props.remove(i); this.reports = 0; this.speeding = 0; }
}
