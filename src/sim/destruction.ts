import { Flag, Shape, type ElementInit, type ElementStore } from '../shared/elements';
import { FRAGS } from '../shared/fraglib';
import { Mat, MATERIALS } from '../shared/materials';
import type { Rng } from '../shared/rng';
import { clamp, qmul, qrotInv, qrotv, type Quat, type Vec3 } from '../shared/vec';
import { VoxelGrid } from '../shared/voxels';
import { ground, terrainHeight } from '../world/ground';
import { Blasts } from './blast';
import type { Bodies, Body, BodyKind } from './bodies';
import type { BondGraph, ElementGrid } from './bonds';
import { Collapse } from './collapse';
import { fracture } from './fracture';
import { Load } from './load';
import { PUFF, Puff, type Shot, type SimEvent, type SimQuality } from './protocol';
import { Rubble } from './rubble';
import { buildStructure } from './structure';

/** Velocity jump (m/s) below which a contact is not worth mentioning. */
const TOUCH = 0.8;

const volumeOf = (p: ElementInit): number =>
  8 * p.half[0] * p.half[1] * p.half[2] * (p.shape === Shape.Frag ? FRAGS[p.sub ?? 0]!.vol : 1);

/**
 * Everything that can break. Elements are either part of the standing castle (`structural`)
 * or belong to a rigid body; this class moves them from one state to the next and turns
 * impacts into damage. Blast waves, load paths and settled rubble have their own classes.
 */
export class Destruction {
  readonly graph: BondGraph;
  readonly grid: ElementGrid;
  readonly vox = new VoxelGrid();
  readonly load: Load;
  readonly collapse: Collapse;
  readonly blasts: Blasts;
  readonly rubble: Rubble;
  /** 1 while an element is part of the standing castle. */
  readonly structural: Uint8Array;
  /** Surface state, 0..255. */
  readonly soot: Uint8Array;
  readonly damage: Uint8Array;
  readonly burn: Uint8Array;
  readonly heat: Uint8Array;
  /** Elements whose surface state changed since the last message. */
  readonly look = new Set<number>();
  /** Elements that left the castle, and spheres (x, y, z, r) that cover them. */
  lost: number[] = [];
  lostAt: number[] = [];
  puffs: number[] = [];
  events: SimEvent[] = [];
  now = 0;
  /** Called when an element disappears, moves to another body or explodes. */
  onRemove: (i: number) => void = () => {};
  onExplosive: (i: number, delay: number) => void = () => {};
  onBlast: (p: Vec3, kg: number, conf: number, kind: Shot | 'keg') => void = () => {};
  /** Hanging things and doors let go when these elements leave the wall. */
  readonly holders = new Map<number, Body[]>();
  readonly hits: { pos: Vec3; speed: number; mass: number; a: number; b: number }[] = [];
  /** Terrain height including craters. */
  ground: (x: number, z: number) => number = terrainHeight;

  private readonly free: number[] = [];
  private readonly seen: Uint32Array;
  private stamp = 0;
  /** Bodies that lost a part and may have come apart. */
  private readonly recheck = new Set<Body>();
  private spawned = 0;

  constructor(
    readonly e: ElementStore,
    readonly bodies: Bodies,
    private readonly rng: Rng,
    public q: SimQuality,
    built: Float32Array | null,
  ) {
    const { graph, grid, ids } = buildStructure(e);
    this.graph = graph;
    this.grid = grid;
    this.load = new Load(q.maxActive);
    this.structural = new Uint8Array(e.cap);
    this.seen = new Uint32Array(e.cap);
    this.soot = new Uint8Array(e.cap);
    this.damage = new Uint8Array(e.cap);
    this.burn = new Uint8Array(e.cap);
    this.heat = new Uint8Array(e.cap);
    for (const i of ids) {
      this.structural[i] = 1;
      bodies.newElementMass(i);
      this.vox.stamp(e, i, 1);
      bodies.attach(i, null);
    }
    this.vox.fillGround(terrainHeight, ground().mat);
    this.collapse = new Collapse(this, ids, rng);
    this.collapse.build(built);
    this.blasts = new Blasts(this, rng);
    this.rubble = new Rubble(this);
  }
  setQuality(q: SimQuality): void {
    this.q = q;
    this.load.setMax(q.maxActive);
  }

  // ------------------------------------------------------------ elements

  private alloc(init: ElementInit): number {
    const e = this.e;
    let i = this.free.pop();
    if (i === undefined) {
      if (e.n >= e.cap) return -1;
      i = e.n++;
    }
    e.set(i, init);
    this.soot[i] = this.damage[i] = this.burn[i] = this.heat[i] = 0;
    this.bodies.newElementMass(i);
    this.graph.head[i] = -1;
    return i;
  }
  /** Element slots that are still unused. */
  get spare(): number {
    return this.e.cap - this.e.n + this.free.length;
  }
  /** Whether another body may be set in motion in this step. */
  canSpawn(limit = 170): boolean {
    return (
      this.spawned < limit &&
      this.load.busy < 1.7 &&
      this.bodies.freeSlots > 8 &&
      this.bodies.all.size < this.q.maxBodies + 400
    );
  }
  private count(b: Body, shield: number): void {
    b.shield = shield;
    this.spawned++;
    this.load.add();
  }

  /** Take an element out of the standing castle without deleting it. */
  private unstructure(i: number): void {
    if (!this.structural[i]) return;
    this.structural[i] = 0;
    this.vox.stamp(this.e, i, -1);
    this.rubble.leave(i, false);
    this.grid.remove(i);
    this.collapse.leave(i);
    this.report(i);
    const held = this.holders.get(i);
    if (!held) return;
    this.holders.delete(i);
    for (const b of held) this.letGo(b);
  }
  /** Note the hole for light, sound and cloth. */
  private report(i: number): void {
    const { pos, half } = this.e,
      x = pos[i * 3]!,
      y = pos[i * 3 + 1]!,
      z = pos[i * 3 + 2]!,
      r = Math.max(half[i * 3]!, half[i * 3 + 1]!, half[i * 3 + 2]!),
      L = this.lostAt;
    this.lost.push(i);
    for (let k = 0; k < L.length; k += 4)
      if (Math.hypot(L[k]! - x, L[k + 1]! - y, L[k + 2]! - z) < 2) {
        L[k + 3] = Math.max(L[k + 3]!, r + 1);
        return;
      }
    L.push(x, y, z, r);
  }
  /** Release a door from its hinges or a chandelier from its chain. */
  letGo(b: Body): void {
    if (!b.joint || !this.bodies.all.has(b)) return;
    this.bodies.world.removeImpulseJoint(b.joint, true);
    b.joint = null;
    this.bodies.unhinge(b);
    this.events.push({ k: 'snap', pos: this.bodies.pose(b).T });
  }
  /** Delete an element for good. */
  remove(i: number): void {
    if (this.e.body[i] === -1) return;
    const b = this.bodies.bodyOf[i] ?? null;
    this.onRemove(i);
    this.unstructure(i);
    if (b?.frozen) {
      this.rubble.leave(i, true);
      this.grid.remove(i);
    }
    this.bodies.detach(i);
    this.forget(i);
    if (!b) return;
    const k = b.elems.indexOf(i);
    if (k >= 0) b.elems.splice(k, 1);
    b.mass -= this.bodies.mass[i]!;
    if (!b.elems.length) this.bodies.destroy(b);
    else {
      this.recheck.add(b);
      this.checkPins(b);
    }
  }
  private forget(i: number): void {
    this.graph.drop(i);
    this.e.body[i] = -1;
    this.bodies.changed.delete(i);
    this.bodies.removed.push(i);
    this.free.push(i);
    this.look.delete(i);
  }
  /** Turn a small piece into dust. */
  crumble(i: number): void {
    if (this.e.body[i] === -1) return;
    const size = Math.cbrt(this.e.boxVolume(i)) * 0.6;
    this.puff(Puff.Crush, this.bodies.worldPos(i), size, [0, 0.5, 0], this.e.mat[i]!, 0.03, 1);
    this.remove(i);
  }

  puff(kind: number, p: Vec3, size: number, v: Vec3, mat: number, amount: number, extra = 0): void {
    if (this.puffs.length < PUFF * 700)
      this.puffs.push(kind, p[0], p[1], p[2], size, v[0], v[1], v[2], mat, amount, extra);
  }
  mark(i: number, d: number): void {
    this.damage[i] = Math.min(255, this.damage[i]! + d);
    this.look.add(i);
  }
  blacken(i: number, soot: number): void {
    if (soot <= this.soot[i]!) return;
    this.soot[i] = soot;
    this.look.add(i);
  }

  /** Break one element into pieces. `at` is the world-space hit point, `push` extra velocity. */
  shatter(i: number, at: Vec3 | null, force: number, push: Vec3): void {
    const { e, rng, load } = this;
    if (e.body[i] === -1) return;
    if (e.flags[i]! & Flag.Explosive) return this.onExplosive(i, 0.02 + rng.next() * 0.12);
    if (e.flags[i]! & Flag.Pane) return this.glass(i, push);
    const { p, q } = this.bodies.worldPose(i),
      b = this.bodies.bodyOf[i] ?? null,
      free = b && !b.frozen ? b : null,
      v: Vec3 = free ? this.bodies.velocityAt(free, p) : [0, 0, 0],
      local: Vec3 = at
        ? qrotInv(q, [at[0] - p[0], at[1] - p[1], at[2] - p[2]])
        : [rng.jitter(e.half[i * 3]! * 0.4), 0, 0],
      { parts, dust } = fracture(e, i, local, force, rng, this.q.minFragment);
    if (!parts.length && !dust) return;
    const mat = e.mat[i]!,
      kind = MATERIALS[mat]!.fracture === 'wood' ? Puff.Splinter : Puff.Break,
      volume = e.boxVolume(i),
      size = Math.cbrt(volume),
      speed = Math.hypot(...push),
      out: Vec3 = [v[0] + push[0], v[1] + push[1], v[2] + push[2]];
    this.events.push({ k: 'break', pos: p, mat, volume, speed });
    this.puff(kind, p, size, out, mat, volume + dust * 3, force);
    // With too much in the air already, blocks are knocked out whole.
    if (this.structural[i] && load.busy > 0.9 && rng.chance(load.busy - 0.4)) {
      this.release([i], push);
      return;
    }
    const F = free ? this.bodies.pose(free) : null,
      state = [this.soot[i]!, this.burn[i]!] as const;
    this.remove(i);
    const keep = Math.max(1, Math.round(parts.length * load.detail()));
    if (keep < parts.length) parts.sort((x, y) => volumeOf(y) - volumeOf(x));
    parts.forEach((part, n) => {
      if (n >= keep || !this.canSpawn()) {
        this.puff(kind, p, size * 0.6, push, mat, Math.min(0.02, volumeOf(part)), force);
        return;
      }
      const own = part.quat ?? [0, 0, 0, 1],
        r = F ? qrotv(F.R, part.pos) : part.pos,
        T: Vec3 = F ? [F.T[0] + r[0], F.T[1] + r[1], F.T[2] + r[2]] : r,
        R: Quat = F ? qmul(F.R, own) : own,
        o: Vec3 = [T[0] - p[0], T[1] - p[1], T[2] - p[2]],
        burst = (0.6 + force * 0.55 + speed * 0.22) / (Math.hypot(...o) + 0.05),
        j = 0.7 + rng.next() * 0.6,
        w = 1.5 + speed * 0.8;
      this.spawn(
        part,
        T,
        R,
        [v[0] + push[0] * j + o[0] * burst, v[1] + push[1] * j + o[1] * burst, v[2] + push[2] * j + o[2] * burst],
        [rng.jitter(w), rng.jitter(w), rng.jitter(w)],
        state,
      );
    });
  }
  /** A new piece on its own body. */
  private spawn(part: ElementInit, T: Vec3, R: Quat, v: Vec3, w: Vec3, [soot, burn]: readonly [number, number]): void {
    const k = this.alloc({ ...part, pos: [0, 0, 0], quat: [0, 0, 0, 1] });
    if (k < 0) return;
    this.soot[k] = soot;
    this.burn[k] = burn;
    if (soot || burn) this.look.add(k);
    const b = this.bodies.create([k], T, R, 'debris', v, w);
    if (b) return this.count(b, 0.12);
    this.e.body[k] = -1;
    this.free.push(k);
  }
  glass(i: number, push: Vec3): void {
    const { p, q } = this.bodies.worldPose(i),
      h = this.e.half,
      n = qrotv(q, [0, 0, 1]),
      area = 4 * h[i * 3]! * h[i * 3 + 1]!,
      v: Vec3 = [push[0] + n[0] * 0.3, push[1], push[2] + n[2] * 0.3];
    this.puff(Puff.Glass, p, Math.sqrt(area) / 2, v, this.e.sub[i]!, area, Math.atan2(n[0], n[2]));
    this.events.push({ k: 'glass', pos: p, area });
    this.remove(i);
  }

  // ------------------------------------------------------------ structure

  /** Weaken the joints of a structural element. */
  weaken(i: number, amount: number, show = true): void {
    this.collapse.weaken(i, amount);
    if (show) this.mark(i, amount * 150);
  }
  /** Knock an element loose where it stands. */
  unbond(i: number): void {
    this.collapse.unbond(i);
    this.mark(i, 90);
  }
  detach(): void {
    this.collapse.detach();
  }

  /** Free a set of connected static elements as one rigid body. */
  release(elems: number[], push: Vec3 = [0, 0, 0]): void {
    const { e, bodies: B, graph: g, rng } = this;
    elems = elems.filter((i) => {
      if (e.flags[i]! & Flag.Pane) this.glass(i, [0, -1, 0]);
      return e.body[i] !== -1;
    });
    if (!elems.length) return;
    const T = this.centre(elems),
      inside = new Set(elems),
      bonds = new Set<number>();
    for (const i of elems) {
      this.unstructure(i);
      g.each(i, (k, o) => {
        if (inside.has(o)) bonds.add(k);
        else g.break(k);
      });
    }
    for (const i of elems) {
      B.detach(i);
      e.flags[i]! &= ~(Flag.Anchor | Flag.Ghost | Flag.Fixture);
    }
    this.rebase(elems, bonds, T);
    const w: Vec3 = [rng.jitter(0.12), rng.jitter(0.12), rng.jitter(0.12)],
      b = B.create(elems, T, [0, 0, 0, 1], 'debris', push, w);
    if (b) this.count(b, 0.25);
    else for (const i of elems) this.forget(i);
  }
  /** Centre of mass of elements that share one frame. */
  private centre(elems: number[]): Vec3 {
    const o: Vec3 = [0, 0, 0];
    let m = 0;
    for (const i of elems) {
      const k = this.bodies.mass[i]!;
      m += k;
      for (let c = 0; c < 3; c++) o[c]! += this.e.pos[i * 3 + c]! * k;
    }
    return [o[0] / m, o[1] / m, o[2] / m];
  }
  /** Express elements and the joints between them relative to `o`. */
  private rebase(elems: number[], bonds: Set<number>, o: Vec3): void {
    for (const i of elems) for (let c = 0; c < 3; c++) this.e.pos[i * 3 + c]! -= o[c]!;
    for (const k of bonds) for (let c = 0; c < 3; c++) this.graph.pt[k * 3 + c]! -= o[c]!;
  }

  // ------------------------------------------------------------ moving bodies

  /** Split a body whose parts are no longer connected. */
  separate(b: Body): void {
    const B = this.bodies;
    if (b.elems.length < 2 || !B.all.has(b)) return;
    const parts = this.connected(b);
    if (parts.length < 2 || !this.rubble.wake(b)) return;
    parts.sort((x, y) => y.length - x.length);
    const { T, R } = B.pose(b),
      t = b.rb.angvel(),
      w: Vec3 = [t.x, t.y, t.z],
      kind = b.kind === 'door' || b.kind === 'hanging' ? 'debris' : b.kind;
    for (const part of parts.slice(1)) {
      if (B.freeSlots < 4) break;
      const o = this.centre(part),
        r = qrotv(R, o),
        P: Vec3 = [T[0] + r[0], T[1] + r[1], T[2] + r[2]],
        v = B.velocityAt(b, P),
        bonds = new Set<number>();
      for (const i of part) {
        this.graph.each(i, (k) => bonds.add(k));
        B.detach(i, false);
      }
      this.rebase(part, bonds, o);
      const n = B.create(part, P, R, kind, v, w);
      if (n) this.count(n, 0.08);
    }
    b.elems = b.elems.filter((i) => B.bodyOf[i] === b);
    b.mass = b.elems.reduce((m, i) => m + B.mass[i]!, 0);
    this.checkPins(b);
  }
  /** Groups of elements of a body that still hang together. */
  private connected(b: Body): number[][] {
    const { seen, graph, bodies } = this,
      s = ++this.stamp,
      out: number[][] = [];
    for (const i of b.elems) {
      if (seen[i] === s) continue;
      const c = [i];
      seen[i] = s;
      for (let h = 0; h < c.length; h++)
        graph.each(c[h]!, (_, o) => {
          if (seen[o] === s || bodies.bodyOf[o] !== b) return;
          seen[o] = s;
          c.push(o);
        });
      out.push(c);
    }
    return out;
  }
  private checkPins(b: Body): void {
    if (b.joint && b.pins && !b.pins.some((i) => this.bodies.bodyOf[i] === b)) this.letGo(b);
  }
  /** Break joints of one part of a body by chance. */
  shake(b: Body, i: number, chance: number): void {
    this.graph.each(i, (k) => {
      if (this.rng.next() < chance) this.graph.break(k);
    });
    this.recheck.add(b);
  }

  /** Break the joints of a compound body around the point of impact. */
  private crack(b: Body, from: number, dv: number): void {
    const { e, graph: g, seen, rng } = this,
      s = ++this.stamp,
      tough = 1 + Math.max(0, this.load.busy - 0.5),
      q: [number, number][] = [[from, dv / 1.5 / tough]];
    seen[from] = s;
    let cut = false;
    for (let h = 0; h < q.length; h++) {
      const [i, E] = q[h]!,
        a = MATERIALS[e.mat[i]!]!.sound;
      g.each(i, (k, o) => {
        const c = MATERIALS[e.mat[o]!]!.sound,
          kind = a === 'stone' && c === 'stone' ? 1 : a === 'metal' && c === 'metal' ? 6 : 1.9,
          hard = kind * (1 - 0.7 * g.dmg[k]!);
        if (rng.next() < clamp(E / hard - 0.5, 0, 0.96)) {
          g.break(k);
          cut = true;
        } else g.dmg[k] = Math.min(1, g.dmg[k]! + (0.2 * E) / hard);
        if (seen[o] !== s && E * 0.74 > 0.45) {
          seen[o] = s;
          q.push([o, E * 0.74]);
        }
      });
    }
    if (cut) this.recheck.add(b);
  }

  /** Turn velocity jumps into damage, sound and dust. */
  impacts(dt: number): void {
    const { bodies: B, e } = this,
      hits: typeof this.hits = [],
      g = 9.81 * dt;
    // Whole elements that may still break in this step.
    let smash = Math.round(14 * this.load.detail());
    for (const b of [...B.active]) {
      const v = b.rb.linvel(),
        w = b.rb.angvel(),
        jump = Math.hypot(v.x - b.vx, v.y - b.vy + g, v.z - b.vz),
        twist = Math.hypot(w.x - b.wx, w.y - b.wy, w.z - b.wz);
      b.vx = v.x;
      b.vy = v.y;
      b.vz = v.z;
      b.wx = w.x;
      b.wy = w.y;
      b.wz = w.z;
      b.age += dt;
      const slow = v.x * v.x + v.y * v.y + v.z * v.z < 0.03 && w.x * w.x + w.y * w.y + w.z * w.z < 0.1;
      b.calm = slow && !b.held ? b.calm + dt : 0;
      if (b.shield > 0) {
        b.shield -= dt;
        continue;
      }
      const i = b.hitElem;
      if (i < 0 || B.bodyOf[i] !== b) continue;
      const arm = Math.max(e.half[i * 3]!, e.half[i * 3 + 1]!, e.half[i * 3 + 2]!),
        dv = Math.max(jump, twist * arm * 0.35);
      if (dv < TOUCH) continue;
      const mat = e.mat[i]!,
        def = MATERIALS[mat]!,
        o = b.hitOther,
        pos = B.worldPos(i);
      hits.push({ pos, speed: dv, mass: b.mass, a: mat, b: o >= 0 ? e.mat[o]! : Mat.Earth });
      if (dv > 1.6) {
        const size = Math.min(1.6, Math.cbrt(b.mass / 2000));
        this.puff(Puff.Impact, pos, size, [v.x * 0.2, 0.4, v.z * 0.2], mat, Math.min(0.4, (b.mass * dv) / 60000), dv);
      }
      if (o >= 0 && dv > 1 && this.dent(b, o, pos, dv, smash > 0)) smash--;
      if (b.elems.length > 1 && dv > 1.5) this.crack(b, i, dv);
      if (def.fracture !== 'none' && smash > 0 && dv > def.vBreak * (0.75 + 0.5 * this.rng.next())) {
        if (e.shape[i] === Shape.Frag || e.shape[i] === Shape.Piece) {
          if (dv > def.vBreak * 1.7) this.crumble(i);
        } else {
          smash--;
          this.shatter(i, null, dv / def.vBreak, [0, 0, 0]);
        }
      }
      if (e.flags[i]! & Flag.Explosive && dv > 11) this.onExplosive(i, 0.05);
    }
    hits.sort((x, y) => y.mass * y.speed - x.mass * x.speed);
    this.hits.push(...hits.slice(0, 14));
  }
  /** Damage what a moving body ran into. Returns true when it broke. */
  private dent(b: Body, o: number, pos: Vec3, dv: number, mayBreak: boolean): boolean {
    const { bodies: B, e } = this,
      other = B.bodyOf[o];
    if (other?.frozen && b.mass * dv > other.mass * 1.5) this.rubble.stir(other);
    if (!this.structural[o]) return false;
    if (e.flags[o]! & Flag.Pane) {
      this.glass(o, [b.vx, b.vy, b.vz]);
      return false;
    }
    let m = B.mass[o]!;
    this.graph.each(o, (_, k) => {
      m += B.mass[k]! * 0.45;
    });
    const f = (b.mass * dv) / m / MATERIALS[e.mat[o]!]!.vBreak;
    if (f > 1.15 && mayBreak) {
      this.shatter(o, pos, Math.min(3, f), [b.vx * 0.3, b.vy * 0.3, b.vz * 0.3]);
      return true;
    }
    if (f > 0.18) this.weaken(o, f * 0.5);
    return false;
  }

  // ------------------------------------------------------------ frame

  /** Advance by one step. `budget` is what the load solver may use, in milliseconds. */
  step(dt: number, budget: number): void {
    this.now += dt;
    this.spawned = 0;
    this.rubble.step();
    this.blasts.step(dt);
    for (const b of this.recheck) this.separate(b);
    this.recheck.clear();
    this.collapse.step(budget);
  }
  bodyAt(i: number): BodyKind | 'static' {
    return this.bodies.bodyOf[i]?.kind ?? 'static';
  }
}
