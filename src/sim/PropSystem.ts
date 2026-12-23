import { Quaternion, Vector3 } from 'three';
import { RAPIER, PhysicsWorld, GR, type StaticMat } from './PhysicsWorld';
import type { EventBus } from '../core/events';
import type { PropRec } from '../world/CityPlan';
import { hash2 } from '../core/math';

export interface PropType {
  /** half extents (cylinder uses hx as radius) */
  hx: number; hy: number; hz: number; cyl?: boolean; mass: number;
  /** 0 = loose from the start, >0 = anchored until this many newtons */
  brk: number; mat: StaticMat;
  /** how it fails */
  fail?: 'topple' | 'shatter' | 'planks' | 'geyser';
  far?: number;
}
const P = (hx: number, hy: number, hz: number, mass: number, brk: number, mat: StaticMat, o: Partial<PropType> = {}): PropType => ({ hx, hy, hz, mass, brk, mat, ...o });
export const PROP_TYPES: Record<string, PropType> = {
  trashcan: P(0.29, 0.46, 0.29, 16, 0, 'metal', { cyl: true }),
  cone: P(0.17, 0.35, 0.17, 3.2, 0, 'plastic', { cyl: true }),
  drum: P(0.29, 0.5, 0.29, 12, 0, 'plastic', { cyl: true }),
  barricade: P(0.62, 0.52, 0.28, 18, 0, 'wood'),
  newsbox: P(0.25, 0.58, 0.22, 38, 0, 'metal'),
  cardbox: P(0.27, 0.27, 0.27, 2.2, 0, 'wood'),
  chair: P(0.26, 0.42, 0.26, 3, 0, 'plastic'),
  cart: P(0.3, 0.5, 0.46, 24, 0, 'metal'),
  pallet: P(0.55, 0.08, 0.5, 20, 0, 'wood'),
  barrel: P(0.29, 0.44, 0.29, 22, 0, 'metal', { cyl: true }),
  crate: P(0.45, 0.45, 0.45, 40, 0, 'wood'),
  tireStack: P(0.33, 0.42, 0.33, 34, 0, 'plastic', { cyl: true }),
  cementbag: P(0.3, 0.1, 0.2, 40, 0, 'plastic'),
  pipe: P(0.16, 0.16, 1.4, 85, 0, 'concrete'),
  dumpster: P(1.0, 0.68, 0.7, 420, 0, 'metal'),
  jersey: P(1.5, 0.42, 0.28, 1500, 0, 'concrete'),
  roadblock: P(1.2, 0.52, 0.3, 45, 0, 'plastic'),
  planter: P(0.55, 0.42, 0.55, 380, 0, 'concrete'),
  meter: P(0.09, 0.62, 0.09, 30, 26000, 'metal', { fail: 'topple' }),
  postbox: P(0.3, 0.62, 0.26, 75, 30000, 'metal', { fail: 'topple' }),
  mailbox: P(0.12, 0.6, 0.24, 14, 5000, 'wood', { fail: 'topple' }),
  hydrant: P(0.16, 0.42, 0.16, 85, 58000, 'metal', { cyl: true, fail: 'geyser' }),
  bench: P(0.8, 0.42, 0.28, 60, 17000, 'wood', { fail: 'topple' }),
  bollard: P(0.1, 0.5, 0.1, 60, 120000, 'metal', { cyl: true, fail: 'topple' }),
  streetSign: P(0.05, 1.5, 0.05, 26, 13000, 'metal', { fail: 'topple' }),
  stopSign: P(0.05, 1.3, 0.05, 22, 11000, 'metal', { fail: 'topple' }),
  lamp: P(0.11, 4.2, 0.11, 175, 50000, 'metal', { cyl: true, fail: 'topple', far: 1 }),
  parkLamp: P(0.08, 1.9, 0.08, 70, 52000, 'metal', { cyl: true, fail: 'topple', far: 1 }),
  lotLamp: P(0.2, 4.6, 0.2, 260, 130000, 'metal', { cyl: true, fail: 'topple', far: 1 }),
  signal: P(0.13, 3.2, 0.13, 260, 110000, 'metal', { cyl: true, fail: 'topple', far: 1 }),
  utility: P(0.16, 4.8, 0.16, 520, 215000, 'wood', { cyl: true, fail: 'topple', far: 1 }),
  tree: P(0.24, 2.2, 0.24, 900, 620000, 'wood', { cyl: true, far: 1 }),
  treeSmall: P(0.09, 1.9, 0.09, 110, 60000, 'wood', { cyl: true, fail: 'topple', far: 1 }),
  fenceWood: P(1.2, 0.85, 0.04, 34, 7000, 'wood', { fail: 'planks' }),
  fenceChain: P(1.5, 1.05, 0.04, 42, 24000, 'metal', { fail: 'topple' }),
  gateMetal: P(1.5, 1.1, 0.05, 90, 34000, 'metal', { fail: 'topple' }),
  railing: P(1.5, 0.55, 0.05, 70, 62000, 'metal', { fail: 'topple' }),
  scaffold: P(1.3, 1.0, 0.5, 60, 21000, 'metal', { fail: 'topple' }),
  busShelter: P(1.9, 1.25, 0.65, 160, 24000, 'glass', { fail: 'shatter' }),
  gasPump: P(0.4, 0.9, 0.28, 180, 82000, 'metal', { fail: 'topple' }),
  pylonSign: P(0.28, 3.6, 0.28, 700, 420000, 'metal', { fail: 'topple', far: 1 }),
  billboard: P(0.36, 4.6, 0.36, 1500, 560000, 'metal', { fail: 'topple', far: 1 }),
  trailer: P(1.28, 1.9, 6.1, 5200, 0, 'metal', { far: 1 }),
  storeGlass: P(1.1, 1.35, 0.03, 45, 5500, 'glass', { fail: 'shatter' }),
  rollDoor: P(1.7, 1.7, 0.05, 80, 30000, 'metal', { fail: 'topple' }),
};

export const enum PS { Intact, Dynamic, Settled, Gone }
export interface Prop {
  type: string; def: PropType; v: number; state: PS;
  x: number; y: number; z: number; yaw: number;
  pos: Vector3; quat: Quaternion;
  body: RAPIER.RigidBody | null; col: RAPIER.Collider | null;
  still: number; load: number; dirty: boolean; anchored: boolean; ppos: Vector3; pquat: Quaternion; id: number; dead?: boolean;
}
export interface Debris { body: RAPIER.RigidBody; kind: string; pos: Vector3; quat: Quaternion; scale: Vector3; life: number; color: number; mesh: unknown; id: number; mat: StaticMat; ppos: Vector3; pquat: Quaternion; under?: boolean }

const CELL = 24, key = (a: number, b: number) => a * 4096 + b;
/**
 * Street furniture. Records are always drawable; only those near the player own a collider or rigid body.
 * Whatever gets knocked over stays where it landed.
 */
export class PropSystem {
  props: Prop[] = [];
  debris: Debris[] = [];
  maxDebris = 90;
  version = 0;
  /** types with something moving this frame; the renderer drains it */
  moved = new Set<string>();
  private cells = new Map<number, number[]>();
  private live = new Set<number>();
  private t = 0; private debrisId = 1;
  constructor(public pw: PhysicsWorld, public bus: EventBus, recs: PropRec[]) {
    for (const r of recs) this.add(r);
  }
  add(r: PropRec) {
    const def = PROP_TYPES[r.type]; if (!def) throw new Error('unknown prop ' + r.type);
    const y = r.abs ?? this.pw.ground.heightAt(r.x, r.z) + (r.y ?? 0);
    const p: Prop = {
      type: r.type, def, v: r.v ?? 0, state: PS.Intact, x: r.x, y, z: r.z, yaw: r.yaw, pos: new Vector3(r.x, y + def.hy, r.z), quat: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), r.yaw),
      body: null, col: null, still: 0, load: 0, dirty: false, anchored: def.brk > 0 || r.type === 'tree', ppos: new Vector3(), pquat: new Quaternion(), id: this.props.length,
    };
    p.ppos.copy(p.pos); p.pquat.copy(p.quat);
    const i = this.props.length; this.props.push(p);
    const k = key(Math.floor(r.x / CELL), Math.floor(r.z / CELL)), l = this.cells.get(k); if (l) l.push(i); else this.cells.set(k, [i]);
    this.version++;
    return i;
  }
  private rehash(i: number, ox: number, oz: number) {
    const p = this.props[i], a = key(Math.floor(ox / CELL), Math.floor(oz / CELL)), b = key(Math.floor(p.pos.x / CELL), Math.floor(p.pos.z / CELL));
    if (a === b) return;
    const l = this.cells.get(a); if (l) { const q = l.indexOf(i); if (q >= 0) l.splice(q, 1); }
    const m = this.cells.get(b); if (m) m.push(i); else this.cells.set(b, [i]);
  }
  private shape(d: PropType) { return d.cyl ? RAPIER.ColliderDesc.cylinder(d.hy, d.hx) : RAPIER.ColliderDesc.cuboid(d.hx, d.hy, d.hz); }
  private spawn(i: number) {
    const p = this.props[i], d = p.def;
    if (p.body || p.col || p.state === PS.Gone) return;
    this.live.add(i);
    if (p.anchored && p.state === PS.Intact) {
      const c = this.pw.world.createCollider(this.shape(d).setTranslation(p.pos.x, p.pos.y, p.pos.z).setRotation(p.quat).setCollisionGroups(d.brk > 0 ? GR.post : GR.fixed).setFriction(0.4));
      p.col = c; this.pw.colliderProp.set(c.handle, i); this.pw.colliderMat.set(c.handle, d.mat);
    } else this.makeBody(i, true);
  }
  private makeBody(i: number, asleep: boolean) {
    const p = this.props[i], d = p.def, heavy = d.mass >= 160 && d.brk <= 0; // toppled posts are pushed aside, not treated as obstacles
    const b = this.pw.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.pos.x, p.pos.y, p.pos.z).setRotation(p.quat).setAngularDamping(0.35).setLinearDamping(0.12).setSleeping(asleep).setCcdEnabled(d.mass < 8 && !asleep));
    const c = this.pw.world.createCollider(this.shape(d).setMass(d.mass).setCollisionGroups(heavy ? GR.heavy : GR.prop).setFriction(d.mass > 1000 ? 0.75 : 0.5).setRestitution(d.mat === 'plastic' ? 0.35 : 0.15), b);
    p.body = b; p.col = c; this.pw.colliderProp.set(c.handle, i); this.pw.colliderMat.set(c.handle, d.mat);
    this.live.add(i);
  }
  private despawn(i: number) {
    const p = this.props[i];
    if (p.col) { this.pw.colliderProp.delete(p.col.handle); this.pw.colliderMat.delete(p.col.handle); }
    if (p.body) this.pw.world.removeRigidBody(p.body); else if (p.col) this.pw.world.removeCollider(p.col, false);
    p.body = null; p.col = null; this.live.delete(i);
  }
  near(x: number, z: number, r: number, fn: (i: number, p: Prop) => void) {
    for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) {
      const l = this.cells.get(key(a, b)); if (l) for (const i of l) fn(i, this.props[i]);
    }
  }
  /** Break an anchored prop. impulse = momentum handed over by the vehicle. */
  break(i: number, dir: Vector3, speed: number, at: Vector3) {
    const p = this.props[i], d = p.def;
    if (p.state !== PS.Intact || !p.anchored) return 0;
    this.despawn(i);
    const vel = dir.clone().multiplyScalar(speed);
    this.bus.emit('propBreak', { type: p.type, pos: p.pos.clone(), vel, index: i });
    this.version++;
    if (d.fail === 'planks' || d.fail === 'shatter') {
      p.state = PS.Gone; p.dirty = true;
      if (d.fail === 'planks') for (let k = 0; k < 6; k++) {
        const o = new Vector3((k - 2.5) * 0.38, (hash2(i, k) - 0.5) * 0.5, 0).applyQuaternion(p.quat).add(p.pos);
        this.spawnDebris('plank', o, p.quat, new Vector3(0.14, 1.5 * (0.5 + hash2(k, i) * 0.5), 0.025), vel.clone().multiplyScalar(0.5 + hash2(i, k + 9) * 0.6).add(new Vector3(0, 1.5 + hash2(k, i + 3) * 3, 0)), 4, 0x7a6248, 'wood');
      }
      return d.mass * speed * 0.6;
    }
    p.state = PS.Dynamic; p.dirty = true;
    this.makeBody(i, false);
    const b = p.body!, tall = d.hy > 1.2, f = tall ? 0.55 : 0.85, v = Math.min(speed, 34) * f;
    b.setLinvel({ x: dir.x * v, y: 1.2 + v * 0.1, z: dir.z * v }, true);
    // struck low: the base is kicked out from under the top
    const w = tall ? (v / d.hy) * 0.9 : v * 0.5, r = hash2(i, 5) - 0.5;
    b.setAngvel({ x: -dir.z * w, y: r * 2, z: dir.x * w }, true);
    void at;
    return d.mass * v;
  }
  spawnDebris(kind: string, pos: Vector3, quat: Quaternion, half: Vector3, vel: Vector3, mass: number, color: number, mat: StaticMat, mesh: unknown = null) {
    if (this.debris.length >= this.maxDebris) { const o = this.debris.shift()!; this.pw.world.removeRigidBody(o.body); }
    const b = this.pw.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation(quat).setLinvel(vel.x, vel.y, vel.z)
      .setAngvel({ x: (Math.random() - 0.5) * 14, y: (Math.random() - 0.5) * 10, z: (Math.random() - 0.5) * 14 }).setAngularDamping(0.5).setLinearDamping(0.15));
    this.pw.world.createCollider(RAPIER.ColliderDesc.cuboid(Math.max(half.x, 0.02), Math.max(half.y, 0.02), Math.max(half.z, 0.02)).setMass(mass).setCollisionGroups(GR.debris).setFriction(0.5).setRestitution(0.25), b);
    const d: Debris = { body: b, kind, pos: pos.clone(), quat: quat.clone(), scale: half.clone().multiplyScalar(2), life: 0, color, mesh, id: this.debrisId++, mat, ppos: pos.clone(), pquat: quat.clone() };
    this.debris.push(d);
    return d;
  }
  /** Panels below a car stop colliding with it until it has rolled clear. */
  yieldTo(cars: { pos: Vector3; up: Vector3; fwd: Vector3; left: Vector3; dormant: boolean; spec: { dims: { L: number; W: number } } }[]) {
    for (const d of this.debris) { let under = d.life < 0.12; for (const c of cars) { const x = d.pos.x - c.pos.x, y = d.pos.y - c.pos.y, z = d.pos.z - c.pos.z; if (x * x + z * z > 14) continue; const q = c.spec.dims, r = Math.min(0.5, d.scale.length() * 0.3); if (x * c.up.x + y * c.up.y + z * c.up.z < 0.5 && Math.abs(x * c.left.x + y * c.left.y + z * c.left.z) < q.W / 2 + r && Math.abs(x * c.fwd.x + y * c.fwd.y + z * c.fwd.z) < q.L / 2 + r * 0.6) { under = true; break; } } if (under !== !!d.under) { d.under = under; d.body.collider(0).setCollisionGroups(under ? GR.crushed : GR.debris); } }
  }
  forEachAwake(fn: (i: number, p: Prop) => void) { for (const i of this.live) { const p = this.props[i]; if (p.body && !p.body.isSleeping()) fn(i, p); } }
  step(dt: number, x: number, z: number) {
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 0.2;
      this.near(x, z, 85, (i, p) => { if (!p.body && !p.col && p.state !== PS.Gone && Math.hypot(p.pos.x - x, p.pos.z - z) < 85) this.spawn(i); });
      for (const i of [...this.live]) { const p = this.props[i]; if (Math.hypot(p.pos.x - x, p.pos.z - z) > 105) { if (p.state === PS.Dynamic) p.state = PS.Settled; this.despawn(i); } }
    }
    const knocked: number[] = [];
    for (const i of this.live) {
      const p = this.props[i]; p.load = 0;
      const b = p.body; if (!b) continue; if (b.isSleeping()) { if (p.ppos.x !== p.pos.x || p.ppos.y !== p.pos.y || p.ppos.z !== p.pos.z) { p.ppos.copy(p.pos); p.pquat.copy(p.quat); this.moved.add(p.type); } continue; }
      p.ppos.copy(p.pos); p.pquat.copy(p.quat); this.moved.add(p.type);
      const t = b.translation(), q = b.rotation(), ox = p.pos.x, oz = p.pos.z;
      p.pos.set(t.x, t.y, t.z); p.quat.set(q.x, q.y, q.z, q.w); p.dirty = true; if (p.state === PS.Intact) p.state = PS.Dynamic;
      this.rehash(i, ox, oz);
      if (p.def.mass >= 160 && p.def.brk <= 0) { const v = b.linvel(), sp = Math.hypot(v.x, v.z); if (sp > 2.5) this.near(t.x, t.z, 3, (j, o) => { if (o.state === PS.Intact && o.anchored && o.def.brk > 0 && (p.def.mass * sp) / 0.02 > o.def.brk && Math.hypot(o.pos.x - t.x, o.pos.z - t.z) < Math.max(p.def.hx, p.def.hz) + o.def.hx + 0.15) knocked.push(j, v.x / sp, v.z / sp, sp); }); }
      if (t.y < -30) { p.state = PS.Gone; this.despawn(i); }
    }
    for (let k = 0; k < knocked.length; k += 4) this.break(knocked[k], new Vector3(knocked[k + 1], 0, knocked[k + 2]), knocked[k + 3] * 0.8, this.props[knocked[k]].pos); // shoved dumpsters and barriers take posts down
    for (let k = this.debris.length - 1; k >= 0; k--) {
      const d = this.debris[k]; d.life += dt; d.ppos.copy(d.pos); d.pquat.copy(d.quat);
      if (!d.body.isSleeping()) { const t = d.body.translation(), q = d.body.rotation(); d.pos.set(t.x, t.y, t.z); d.quat.set(q.x, q.y, q.z, q.w); }
      if (d.life > 420 || d.pos.y < -30) { this.pw.world.removeRigidBody(d.body); this.debris.splice(k, 1); }
    }
  }
  /** Put everything back where it was. */
  resetAll() {
    for (const i of [...this.live]) this.despawn(i);
    this.props.forEach((p, i) => {
      if (p.dead) return;
      const ox = p.pos.x, oz = p.pos.z;
      p.pos.set(p.x, p.y + p.def.hy, p.z); p.quat.setFromAxisAngle(new Vector3(0, 1, 0), p.yaw); if (p.state !== PS.Intact) p.dirty = true; p.state = PS.Intact; p.ppos.copy(p.pos); p.pquat.copy(p.quat); this.rehash(i, ox, oz);
    });
    for (const d of this.debris) this.pw.world.removeRigidBody(d.body);
    this.debris = []; this.t = 0; this.version++;
  }
  /** Take a runtime prop out for good; resetAll will not bring it back. */
  remove(i: number) { const p = this.props[i]; this.despawn(i); p.dead = true; p.state = PS.Gone; p.dirty = true; this.version++; }
}
