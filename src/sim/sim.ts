import { packElements } from '../shared/packets';
import { Rng } from '../shared/rng';
import { clamp, type Vec3 } from '../shared/vec';
import type { WorldDef } from '../world/types';
import { Dig } from '../world/dig';
import { ground, terrainHeight } from '../world/ground';
import type { MapDef } from '../world/maps';
import { overpressure } from './blast';
import { Bodies, GROUPS, RAPIER, type Body } from './bodies';
import { Cloths } from './cloth';
import { Destruction } from './destruction';
import { Fire } from './fire';
import { Mechanisms } from './mechanisms';
import { Player } from './player';
import { Water } from './water';
import { CHARGE, Projectiles } from './projectiles';
import {
  FIRE,
  type ClothLayout,
  type MoveInput,
  type Shot,
  type SimEvent,
  type SimIn,
  type SimQuality,
  type StepMsg,
} from './protocol';

export const STEP = 1 / 60;
/** Milliseconds a step should stay within; the load solver takes what the rest leaves over. */
const BUDGET = 11;
const EXTENT = 48,
  RES = 97,
  CELL = (2 * EXTENT) / (RES - 1);

/** The whole simulated world. Free of worker globals so tests can drive it directly. */
export class Simulation {
  readonly world: WorldDef;
  readonly bodies: Bodies;
  readonly d: Destruction;
  readonly fire: Fire;
  readonly cloths: Cloths;
  readonly water: Water;
  readonly mech: Mechanisms;
  readonly player: Player;
  readonly shots: Projectiles;
  time = 0;
  steps = 0;
  private acc = 0;
  private rng: Rng;
  private fuses: { i: number; t: number }[] = [];
  private readonly dug = new Dig();
  private groundCol: RAPIER.Collider | null = null;
  /** Height of the untouched ground at every point of the collider, and steps until it is rebuilt. */
  private readonly virgin = new Float32Array(RES * RES);
  private reshape = 0;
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
  /** Bodies to report with the next message. */
  private readonly moved = new Set<Body>();
  /** Milliseconds per step: average of the last tick, and the last step alone. */
  private ms = 0;
  private cost = 0;
  private fireAt = 0;
  private fires: Float32Array | null = null;
  readonly height = (x: number, z: number): number => terrainHeight(x, z) - this.dug.at(x, z);

  constructor(map: MapDef, props: ArrayBuffer, structure: ArrayBuffer | null, quality: SimQuality) {
    const w = (this.world = map.build()),
      h = new Uint32Array(props, 0, 4),
      hulls = new Float32Array(props, 16 + h[0]! + Math.ceil(h[1]! / 4) * 4, h[2]! / 4);
    this.rng = new Rng(0x5ed8);
    this.bodies = new Bodies(w.store, hulls);
    this.d = new Destruction(w.store, this.bodies, this.rng, quality, structure ? new Float32Array(structure) : null);
    this.d.ground = this.height;
    // Column-major: rows run along z, columns along x.
    for (let c = 0; c < RES; c++)
      for (let r = 0; r < RES; r++) this.virgin[r + c * RES] = terrainHeight(-EXTENT + c * CELL, -EXTENT + r * CELL);
    this.terrain();
    this.mech = new Mechanisms(w, this.bodies, this.d);
    this.fire = new Fire(this.bodies, this.d, this.rng);
    this.fire.max = quality.maxFires;
    this.fire.sources = w.lights
      .filter((l) => l.flame > 0)
      .map((l) => ({
        elem: l.elem,
        power: {
          torch: 260,
          brazier: 420,
          hearth: 420,
          chandelier: 190,
          candle: 150,
          forge: 300,
          gas: 420,
          electric: 0,
        }[l.kind],
        home: this.bodies.worldPos(l.elem),
        moved: -1,
      }));
    this.cloths = new Cloths(w.cloths, this.bodies, this.d, this.rng, this.height);
    this.cloths.enabled = quality.cloth;
    this.player = new Player(this.bodies, w.spawn.pos, this.height);
    this.player.onKick = (b) => this.d.rubble.wake(b);
    this.shots = new Projectiles(this.bodies, this.d, this.rng, this.height, () => undefined, this.fire);
    this.water = new Water(w.pools, this.bodies);
    this.d.onRemove = (i) => this.fire.reset(i);
    this.d.onExplosive = (i, delay) => {
      const f = this.fuses.find((x) => x.i === i);
      if (f) f.t = Math.min(f.t, delay);
      else this.fuses.push({ i, t: delay });
    };
    this.d.onBlast = (p, kg, conf, kind) => this.blast(p, kg, conf, kind);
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
    const { plate } = ground();
    if (plate) {
      if (this.groundCol) return;
      const pts = plate.outline.flatMap(([x, z]) => [x, plate.top, z, x, plate.top - 4, z]),
        d = RAPIER.ColliderDesc.convexHull(Float32Array.from(pts))!.setFriction(0.8).setCollisionGroups(GROUPS.static);
      this.groundCol = this.bodies.world.createCollider(d);
      return;
    }
    if (this.groundCol) this.bodies.world.removeCollider(this.groundCol, true);
    const h = this.virgin.slice();
    for (let c = 0; c < RES; c++)
      for (let r = 0; r < RES; r++) h[r + c * RES]! -= this.dug.at(-EXTENT + c * CELL, -EXTENT + r * CELL);
    const d = RAPIER.ColliderDesc.heightfield(RES - 1, RES - 1, h, { x: 2 * EXTENT, y: 1, z: 2 * EXTENT })
      .setFriction(0.9)
      .setRestitution(0)
      .setCollisionGroups(GROUPS.static);
    this.groundCol = this.bodies.world.createCollider(d);
  }

  private blast(p: Vec3, kg: number, conf: number, kind: Shot | 'keg'): void {
    // Neither the Hollow Purple nor Red is hot: hardly anything catches fire.
    this.fire.blast(p, kind === 'purple' || kind === 'red' ? 0.6 : kind === 'beam' ? kg * 0.3 : kg);
    this.cloths.blast(p, kg);
    this.water.blast(p, kg);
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
      case 'end':
        this.shots.end(m.kind);
        break;
      case 'boom':
        this.d.blasts.explode(m.pos, m.kg, null, 'keg', [0, 1, 0], 0);
        break;
      case 'use':
        this.use(m.dir);
        break;
      case 'godmode':
        this.player.invulnerable = m.on;
        break;
      case 'quality':
        this.d.setQuality(m.quality);
        this.fire.max = m.quality.maxFires;
        this.cloths.enabled = m.quality.cloth;
        break;
    }
  }
  private use(dir: Vec3): void {
    const p = this.player;
    if (p.held) {
      const b = p.held;
      p.drop();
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
    else if (h.kind === 2 && this.d.rubble.wake(h.body)) p.take(h.body);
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
    const start = performance.now(),
      spent = (): number => performance.now() - start;
    this.time += dt;
    this.steps++;
    d.load.begin(B.active.length, this.cost);
    for (const f of this.fuses) f.t -= dt;
    const due = this.fuses.filter((f) => f.t <= 0);
    this.fuses = this.fuses.filter((f) => f.t > 0);
    for (const f of due)
      if (d.e.body[f.i] !== -1) {
        const p = B.worldPos(f.i),
          m = d.e.mat[f.i]!;
        d.remove(f.i);
        d.blasts.explode(p, 11, null, 'keg', [0, 1, 0], m);
      }
    P.wet = this.water.depth(P.pos);
    P.step(dt, move);
    const cp = Math.cos(move.pitch),
      dir: Vec3 = [-Math.sin(move.yaw) * cp, Math.sin(move.pitch), -Math.cos(move.yaw) * cp];
    if (P.dead > 0) for (const k of ['beam', 'blue'] as const) this.shots.end(k);
    this.shots.step(dt, { eye: P.eye, dir });
    this.pierce(dt);
    P.carry(dt, [...dir]);
    B.step();
    this.water.step(dt);
    P.struck();
    d.impacts(dt);
    d.step(dt, clamp(BUDGET - spent(), 1, 4));
    const slack = d.collapse.took;
    this.fire.extra = this.cloths.flames;
    this.fire.step(dt);
    this.cloths.step(dt);
    if (this.steps % 6 === 0) {
      d.rubble.tidy(dt * 6, P.eye);
      if (d.lost.length) this.cloths.lost(d.lost, d.lostAt);
      if (this.fires) this.cloths.scorch(this.fires, FIRE);
    }
    for (const b of B.active) this.moved.add(b);
    for (const src of [d, P, this.shots, this.mech, this.fire, this.water] as { events: SimEvent[] }[]) {
      for (const e of src.events) {
        if (e.k === 'crater' || e.k === 'cut') {
          if (!ground().soft) continue;
          this.dig(e);
        }
        this.events.push(e);
      }
      src.events = [];
    }
    if (this.reshape && --this.reshape === 0) this.terrain();
    for (const h of d.hits) this.events.push({ k: 'hit', ...h });
    d.hits.length = 0;
    this.cost = spent() - Math.max(0, slack - 1);
  }
  private dig(e: Extract<SimEvent, { k: 'crater' | 'cut' }>): void {
    if (e.k === 'cut') this.dug.cut(e.pos, e.to, e.r);
    else this.dug.crater(e.pos[0], e.pos[2], e.r, e.depth);
    // A furrow grows for many steps: the collider follows a few times per second.
    if (!this.reshape) this.reshape = e.k === 'cut' ? 5 : 1;
    this.d.rubble.dug(e.pos, e.r + 0.4);
  }
  /** What a Hollow Purple does to cloth and to anyone in its way. */
  private pierce(dt: number): void {
    for (const s of this.shots.paths()) this.cloths.pierce(s.p, s.v, s.r, s.back);
    const w = this.shots.well;
    if (w) this.cloths.draw(w.p, w.k);
    const P = this.player,
      at = this.shots.swallowed([P.pos[0], P.pos[1] + 0.9, P.pos[2]], dt);
    if (at && !this.move.fly) P.hurt(1000, at, 1);
  }

  /** Collect everything that happened since the last message. */
  message(): StepMsg {
    const { bodies: B, d, moved } = this,
      bodies: number[] = [],
      ids: number[] = [];
    for (const i of B.changed) {
      if (d.e.body[i]! < 0) continue;
      ids.push(i);
      const b = B.bodyOf[i];
      if (b?.slot) moved.add(b);
    }
    for (const b of moved) {
      if (!b.slot || !B.all.has(b)) continue;
      const { T, R } = B.pose(b);
      bodies.push(b.slot, T[0], T[1], T[2], R[0], R[1], R[2], R[3]);
    }
    moved.clear();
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
      water: this.water.levels(),
      events: this.events,
      active: B.active.length,
      total: B.all.size,
      solving: d.collapse.solving,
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

/**
 * Fight a short battle in a building that is thrown away afterwards. The first explosion would
 * otherwise stall while the browser compiles the code it needs.
 */
export function rehearse(map: MapDef, props: ArrayBuffer, structure: ArrayBuffer | null, quality: SimQuality): void {
  const s = new Simulation(map, props, structure, quality),
    move: MoveInput = { x: 0, z: -1, yaw: 0, pitch: 0, jump: false, crouch: false, sprint: true, fly: false, up: 0 };
  for (let i = 0; i < 16; i++) {
    for (const a of map.rehearsal)
      if (a.at === i)
        s.handle(
          'boom' in a
            ? { t: 'boom', pos: a.pos, kg: a.boom }
            : { t: 'shot', kind: a.shot, pos: a.pos, vel: a.vel, fuse: a.fuse ?? 0 },
        );
    s.tick(STEP, 1, move);
  }
  s.dispose();
}
export { CHARGE };
