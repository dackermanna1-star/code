import { packElements } from '../shared/packets';
import { Rng } from '../shared/rng';
import type { Vec3 } from '../shared/vec';
import type { WorldDef } from '../world/types';
import { buildCastle } from '../world/castle';
import { craterProfile, terrainHeight } from '../world/terrain';
import { Bodies, GROUPS, RAPIER } from './bodies';
import { Cloths } from './cloth';
import { Destruction, overpressure } from './destruction';
import { Fire } from './fire';
import { Mechanisms } from './mechanisms';
import { Player } from './player';
import { CHARGE, Projectiles } from './projectiles';
import {
  FIRE,
  type ClothLayout,
  type MoveInput,
  type SimEvent,
  type SimIn,
  type SimQuality,
  type StepMsg,
} from './protocol';

export const STEP = 1 / 60;
const EXTENT = 48,
  RES = 97;

/** The whole simulated world. Free of worker globals so tests can drive it directly. */
export class Simulation {
  readonly world: WorldDef;
  readonly bodies: Bodies;
  readonly d: Destruction;
  readonly fire: Fire;
  readonly cloths: Cloths;
  readonly mech: Mechanisms;
  readonly player: Player;
  readonly shots: Projectiles;
  time = 0;
  steps = 0;
  private acc = 0;
  private rng: Rng;
  private fuses: { i: number; t: number }[] = [];
  private readonly craters: { x: number; z: number; r: number; d: number }[] = [];
  private groundCol: RAPIER.Collider | null = null;
  private events: SimEvent[] = [];
  private move: MoveInput = {
    x: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    jump: false,
    crouch: false,
    sprint: false,
    fly: false,
    up: 0,
  };
  private moved = new Set<number>();
  private ms = 0;
  private fireAt = 0;
  private fires: Float32Array | null = null;
  readonly height = (x: number, z: number): number => {
    let h = terrainHeight(x, z);
    for (const c of this.craters) h -= craterProfile(Math.hypot(x - c.x, z - c.z) / c.r, c.d);
    return h;
  };

  constructor(seed: number, props: ArrayBuffer, structure: ArrayBuffer | null, quality: SimQuality) {
    const w = (this.world = buildCastle(seed)),
      h = new Uint32Array(props, 0, 4),
      hulls = new Float32Array(props, 16 + h[0]! + Math.ceil(h[1]! / 4) * 4, h[2]! / 4);
    this.rng = new Rng(seed ^ 0x5bd1);
    this.bodies = new Bodies(w.store, hulls);
    this.d = new Destruction(w.store, this.bodies, this.rng, quality, structure ? new Float32Array(structure) : null);
    this.d.ground = this.height;
    this.terrain();
    this.mech = new Mechanisms(w, this.bodies, this.d);
    this.fire = new Fire(this.bodies, this.d, this.rng);
    this.fire.max = quality.maxFires;
    this.fire.sources = w.lights
      .filter((l) => l.flame > 0)
      .map((l) => ({
        elem: l.elem,
        power: { torch: 260, brazier: 420, hearth: 420, chandelier: 190, candle: 150, forge: 300 }[l.kind],
        home: this.bodies.worldPos(l.elem),
        moved: -1,
      }));
    this.cloths = new Cloths(w.cloths, this.bodies, this.d, this.rng, this.height);
    this.cloths.enabled = quality.cloth;
    this.player = new Player(this.bodies, w.spawn.pos, this.height);
    this.shots = new Projectiles(this.bodies, this.d, this.rng, this.height, () => undefined);
    this.d.onRemove = (i) => this.fire.reset(i);
    this.d.onExplosive = (i, delay) => {
      const f = this.fuses.find((x) => x.i === i);
      if (f) f.t = Math.min(f.t, delay);
      else this.fuses.push({ i, t: delay });
    };
    this.d.onBlast = (p, kg, conf) => this.blast(p, kg, conf);
    // Warm start: contacts of resting furniture and the first broad phase are expensive.
    // Bodies created asleep keep stale contacts until they have slept through a second step.
    for (let i = 0; i < 2; i++) {
      this.bodies.step();
      for (const b of this.bodies.all) b.rb.sleep();
    }
    this.bodies.step();
    this.bodies.active.length = 0;
    this.bodies.changed.clear();
    for (const b of this.bodies.all) for (const i of b.elems) this.bodies.changed.add(i);
  }

  private terrain(): void {
    if (this.groundCol) this.bodies.world.removeCollider(this.groundCol, true);
    const n = RES - 1,
      h = new Float32Array(RES * RES),
      s = (2 * EXTENT) / n;
    for (let j = 0; j < RES; j++) for (let i = 0; i < RES; i++) h[i + j * RES] = 0;
    // Column-major: rows run along z, columns along x.
    for (let c = 0; c < RES; c++)
      for (let r = 0; r < RES; r++) h[r + c * RES] = this.height(-EXTENT + c * s, -EXTENT + r * s);
    const d = RAPIER.ColliderDesc.heightfield(n, n, h, { x: 2 * EXTENT, y: 1, z: 2 * EXTENT })
      .setFriction(0.9)
      .setRestitution(0)
      .setCollisionGroups(GROUPS.static);
    this.groundCol = this.bodies.world.createCollider(d);
  }

  private blast(p: Vec3, kg: number, conf: number): void {
    this.fire.blast(p, kg);
    this.cloths.blast(p, kg);
    this.shots.blast(p, kg);
    const e = this.player.eye,
      d: Vec3 = [e[0] - p[0], e[1] - 0.5 - p[1], e[2] - p[2]],
      l = Math.hypot(...d) + 0.05,
      w3 = Math.cbrt(kg);
    if (l > 24) return;
    const P =
      overpressure(Math.max(0.5, l) / w3) *
      (1 + conf) *
      Math.exp(-2.2 * Math.max(0, this.d.vox.thickness(p[0], p[1], p[2], e[0], e[1], e[2]) - 0.25));
    if (!this.move.fly) this.player.blast(P, [d[0] / l, d[1] / l, d[2] / l], p);
  }

  handle(m: SimIn): void {
    switch (m.t) {
      case 'shot':
        this.shots.fire(m.kind, m.pos, m.vel, m.fuse);
        break;
      case 'detonate':
        this.shots.detonate();
        break;
      case 'boom':
        this.d.explode(m.pos, m.kg, null, 'keg', [0, 1, 0], 0);
        break;
      case 'use':
        this.use(m.dir);
        break;
      case 'godmode':
        this.player.invulnerable = m.on;
        break;
      case 'quality':
        this.d.q = m.quality;
        this.fire.max = m.quality.maxFires;
        this.cloths.enabled = m.quality.cloth;
        break;
    }
  }
  private use(dir: Vec3): void {
    const p = this.player;
    if (p.held) {
      const b = p.held;
      p.held = null;
      if (this.bodies.all.has(b)) {
        const s = 9 / (1 + b.mass / 25),
          v = p.vel;
        b.rb.setLinvel({ x: v[0] + dir[0] * s, y: v[1] * 0.3 + dir[1] * s + 1, z: v[2] + dir[2] * s }, true);
        b.vx = v[0] + dir[0] * s;
        b.vy = dir[1] * s + 1;
        b.vz = v[2] + dir[2] * s;
        b.shield = 0.03;
      }
      return;
    }
    const h = p.look(dir);
    if (!h.body) return;
    if (h.kind === 1) this.mech.use(h.body, p.pos);
    else if (h.kind === 2 && this.bodies.thaw(h.body)) {
      p.held = h.body;
      h.body.rb.wakeUp();
    }
  }

  /** Advance by real time and return what changed, or null when no step was due. */
  tick(dt: number, scale: number, move: MoveInput, maxSteps = 3): StepMsg | null {
    this.move = move;
    this.acc = Math.min(this.acc + dt * scale, STEP * (maxSteps + 0.5));
    let n = 0;
    const t0 = performance.now();
    while (this.acc >= STEP - 1e-6 && n < maxSteps) {
      this.acc -= STEP;
      this.step();
      n++;
    }
    if (!n) return null;
    this.ms = (performance.now() - t0) / n;
    return this.message();
  }

  step(): void {
    const dt = STEP,
      { bodies: B, d, player: P, move } = this;
    this.time += dt;
    this.steps++;
    for (const f of this.fuses) f.t -= dt;
    const due = this.fuses.filter((f) => f.t <= 0);
    this.fuses = this.fuses.filter((f) => f.t > 0);
    for (const f of due)
      if (d.e.body[f.i] !== -1) {
        const p = B.worldPos(f.i),
          m = d.e.mat[f.i]!;
        d.remove(f.i);
        d.explode(p, 11, null, 'keg', [0, 1, 0], m);
      }
    P.step(dt, move);
    this.shots.step(dt);
    const cp = Math.cos(move.pitch);
    P.carry(dt, [-Math.sin(move.yaw) * cp, Math.sin(move.pitch), -Math.cos(move.yaw) * cp]);
    B.step();
    P.struck();
    d.impacts(dt);
    d.step(dt, 3.2);
    this.fire.extra = this.cloths.flames;
    this.fire.step(dt);
    this.cloths.step(dt);
    if (this.steps % 6 === 0) {
      d.tidy(dt * 6, P.eye);
      if (d.lost.length) this.cloths.lost(d.lost, d.lostAt);
      if (this.fires) this.cloths.scorch(this.fires, FIRE);
    }
    for (const b of B.active) this.moved.add(b.slot);
    for (const src of [d, P, this.shots, this.mech, this.fire] as { events: SimEvent[] }[]) {
      for (const e of src.events) {
        this.events.push(e);
        if (e.k === 'crater') this.dig(e);
      }
      src.events = [];
    }
    for (const h of d.hits) this.events.push({ k: 'hit', ...h });
    d.hits.length = 0;
  }
  private dig(e: { pos: Vec3; r: number; depth: number }): void {
    this.craters.push({ x: e.pos[0], z: e.pos[2], r: e.r, d: e.depth });
    this.terrain();
  }

  /** Collect everything that happened since the last message. */
  message(): StepMsg {
    const { bodies: B, d } = this,
      bodies: number[] = [],
      slots = new Map<number, (typeof B.active)[number]>();
    for (const b of B.all) if (b.slot) slots.set(b.slot, b);
    for (const s of this.moved) {
      const b = slots.get(s);
      if (!b) continue;
      const { T, R } = B.pose(b);
      bodies.push(s, T[0], T[1], T[2], R[0], R[1], R[2], R[3]);
    }
    this.moved.clear();
    const ids: number[] = [];
    for (const i of B.changed) {
      if (d.e.body[i]! < 0) continue;
      ids.push(i);
      const b = B.bodyOf[i];
      if (b && b.slot && !bodies.some((x, k) => k % 8 === 0 && x === b.slot)) {
        const { T, R } = B.pose(b);
        bodies.push(b.slot, T[0], T[1], T[2], R[0], R[1], R[2], R[3]);
      }
    }
    const look: number[] = [];
    for (const i of d.look) if (d.e.body[i] !== -1) look.push(i, d.soot[i]!, d.damage[i]!, d.burn[i]!, d.heat[i]!);
    if (this.time - this.fireAt > 0.095) {
      this.fireAt = this.time;
      this.fires = this.fire.write(90);
    }
    const m: StepMsg = {
      t: 'step',
      step: this.steps,
      time: this.time,
      ms: this.ms,
      bodies: Float32Array.from(bodies),
      player: this.player.write(),
      proj: this.shots.write(),
      born: ids.length ? packElements(d.e, ids) : null,
      gone: B.removed.length ? Int32Array.from(B.removed) : null,
      lost: d.lost.length ? Int32Array.from(d.lost) : null,
      lostAt: d.lostAt.length ? Float32Array.from(d.lostAt) : null,
      look: look.length ? Int32Array.from(look) : null,
      puffs: d.puffs.length ? Float32Array.from(d.puffs) : null,
      fires: this.fireAt === this.time ? (this.fires?.slice() ?? null) : null,
      cloth: this.cloths.write(),
      events: this.events,
      active: B.active.length,
      total: B.all.size,
      solving: d.solving,
      loose: d.e.n,
    };
    B.changed.clear();
    B.removed.length = 0;
    d.lost = [];
    d.lostAt = [];
    d.look.clear();
    d.puffs = [];
    this.events = [];
    return m;
  }
  get layout(): ClothLayout {
    return this.cloths.layout;
  }
  dispose(): void {
    this.bodies.world.free();
  }
}
export { CHARGE };
