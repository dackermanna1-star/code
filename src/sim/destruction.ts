import { Flag, Shape, type ElementInit, type ElementStore } from '../shared/elements';
import { Mat, MATERIALS } from '../shared/materials';
import type { Rng } from '../shared/rng';
import { clamp, qmul, qrotInv, qrotv, type Quat, type Vec3 } from '../shared/vec';
import { VoxelGrid } from '../shared/voxels';
import { terrainHeight } from '../world/terrain';
import { Bodies, type Body, type BodyKind } from './bodies';
import type { BondGraph, ElementGrid } from './bonds';
import { fracture } from './fracture';
import { Puff, type Shot, type SimEvent, type SimQuality } from './protocol';
import { StressSolver } from './stress';
import { buildStructure } from './structure';

const DT = 1 / 60,
  SOUND = 340;

/** Free-air side-on overpressure in kPa at scaled distance Z (m/kg^1/3), Brode's fit. */
export function overpressure(Z: number): number {
  const z = Math.max(Z, 0.05),
    a = 0.975 / z + 1.455 / (z * z) + 5.85 / z ** 3 - 0.019;
  return 100 * (a < 10 ? Math.max(a, 0) : 6.7 / z ** 3 + 1);
}

interface Wave {
  p: Vec3;
  kg: number;
  w3: number;
  dir: Vec3 | null;
  conf: number;
  t: number;
  r: number;
  max: number;
  hits: { i: number; d: number }[];
  at: number;
  bodies: Set<Body>;
}

export class Destruction {
  readonly graph: BondGraph;
  readonly grid: ElementGrid;
  readonly stress: StressSolver;
  readonly vox = new VoxelGrid();
  /** 1 while an element is part of the standing castle. */
  readonly structural: Uint8Array;
  readonly soot: Uint8Array;
  readonly damage: Uint8Array;
  readonly burn: Uint8Array;
  readonly heat: Uint8Array;
  readonly look = new Set<number>();
  lost: number[] = [];
  lostAt: number[] = [];
  puffs: number[] = [];
  events: SimEvent[] = [];
  /** Called when an element disappears, moves to another body or explodes. */
  onRemove: (i: number) => void = () => {};
  onExplosive: (i: number, delay: number) => void = () => {};
  onBlast: (p: Vec3, kg: number, conf: number) => void = () => {};
  private readonly free: number[] = [];
  private readonly waves: Wave[] = [];
  private readonly pending = new Set<number>();
  private inWork: number[] = [];
  private graphDirty = false;
  private readonly seen: Uint32Array;
  private stamp = 0;
  private readonly queue: Int32Array;
  private readonly recheck = new Set<Body>();
  private spawned = 0;
  private creakAt = 0;
  now = 0;
  private readonly structure: number[];
  /** Hanging things and doors let go when these elements leave the wall. */
  readonly holders = new Map<number, Body[]>();
  readonly hits: { pos: Vec3; speed: number; mass: number; a: number; b: number }[] = [];
  /** Terrain height including craters. */
  ground: (x: number, z: number) => number = terrainHeight;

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
    this.structure = ids;
    this.stress = new StressSolver(e, graph);
    this.structural = new Uint8Array(e.cap);
    this.seen = new Uint32Array(e.cap);
    this.queue = new Int32Array(e.cap);
    this.soot = new Uint8Array(e.cap);
    this.damage = new Uint8Array(e.cap);
    this.burn = new Uint8Array(e.cap);
    this.heat = new Uint8Array(e.cap);
    for (const i of ids) {
      this.structural[i] = 1;
      bodies.newElementMass(i);
      this.stress.mass[i] = bodies.mass[i]!;
      this.vox.stamp(e, i, 1);
      bodies.attach(i, null);
    }
    this.vox.fillGround(terrainHeight, Mat.Earth);
    if (built && built.length === ids.length * 6)
      ids.forEach((i, k) => {
        for (let c = 0; c < 6; c++) this.stress.u[i * 6 + c] = built[k * 6 + c]!;
      });
    else {
      this.stress.begin(ids);
      while (!this.stress.step(1000, 4000));
    }
    this.stress.u0.set(this.stress.u);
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
  /** Take an element out of the standing castle without deleting it. */
  private unstructure(i: number): void {
    if (!this.structural[i]) return;
    this.structural[i] = 0;
    this.vox.stamp(this.e, i, -1);
    this.grid.remove(i);
    const p = this.e.pos,
      x = p[i * 3]!,
      y = p[i * 3 + 1]!,
      z = p[i * 3 + 2]!;
    this.lost.push(i);
    const r = Math.max(this.e.half[i * 3]!, this.e.half[i * 3 + 1]!, this.e.half[i * 3 + 2]!),
      L = this.lostAt;
    let near = false;
    for (let k = 0; k < L.length; k += 4)
      if (Math.hypot(L[k]! - x, L[k + 1]! - y, L[k + 2]! - z) < 2) {
        L[k + 3] = Math.max(L[k + 3]!, r + 1);
        near = true;
        break;
      }
    if (!near) L.push(x, y, z, r);
    this.graph.each(i, (_, o) => {
      if (this.structural[o]) this.pending.add(o);
    });
    this.graphDirty = true;
    const held = this.holders.get(i);
    if (held) {
      this.holders.delete(i);
      for (const b of held) this.letGo(b);
    }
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
    this.graph.drop(i);
    this.bodies.detach(i);
    this.e.body[i] = -1;
    this.bodies.changed.delete(i);
    this.bodies.removed.push(i);
    this.free.push(i);
    this.look.delete(i);
    if (b) {
      const k = b.elems.indexOf(i);
      if (k >= 0) b.elems.splice(k, 1);
      b.mass -= this.bodies.mass[i]!;
      if (!b.elems.length) this.bodies.destroy(b);
      else {
        this.recheck.add(b);
        this.checkPins(b);
      }
    }
  }
  private canSpawn(limit = 170): boolean {
    return this.spawned < limit && this.bodies.freeSlots > 8 && this.bodies.all.size < this.q.maxBodies + 400;
  }

  puff(kind: number, p: Vec3, size: number, v: Vec3, mat: number, amount: number, extra = 0): void {
    if (this.puffs.length < 11 * 700)
      this.puffs.push(kind, p[0], p[1], p[2], size, v[0], v[1], v[2], mat, amount, extra);
  }

  /** Break one element into pieces. `at` is the world-space hit point, `push` extra velocity. */
  shatter(i: number, at: Vec3 | null, force: number, push: Vec3): void {
    const e = this.e;
    if (e.body[i] === -1) return;
    const mat = e.mat[i]!,
      def = MATERIALS[mat]!;
    if (e.flags[i]! & Flag.Explosive) {
      this.onExplosive(i, 0.02 + this.rng.next() * 0.12);
      return;
    }
    if (e.flags[i]! & Flag.Pane) {
      this.glass(i, push);
      return;
    }
    const { p, q } = this.bodies.worldPose(i),
      b = this.bodies.bodyOf[i] ?? null,
      v0: Vec3 = b && !b.frozen ? this.bodies.velocityAt(b, p) : [0, 0, 0];
    const local = at
      ? qrotInv(q, [at[0] - p[0], at[1] - p[1], at[2] - p[2]])
      : ([this.rng.jitter(e.half[i * 3]! * 0.4), 0, 0] as Vec3);
    const F = b && !b.frozen ? this.bodies.pose(b) : null,
      B = fracture(e, i, local, force, this.rng, this.q.minFragment),
      vol = e.boxVolume(i),
      soot = this.soot[i]!,
      burn = this.burn[i]!,
      size = Math.cbrt(vol),
      sp = Math.hypot(push[0], push[1], push[2]);
    if (!B.parts.length && !B.dust) return;
    this.events.push({ k: 'break', pos: p, mat, volume: vol, speed: sp });
    this.puff(
      def.fracture === 'wood' ? Puff.Splinter : Puff.Break,
      p,
      size,
      [v0[0] + push[0], v0[1] + push[1], v0[2] + push[2]],
      mat,
      vol + B.dust * 3,
      force,
    );
    this.remove(i);
    for (const part of B.parts) {
      if (!this.canSpawn()) {
        this.puff(def.fracture === 'wood' ? Puff.Splinter : Puff.Break, p, size * 0.6, push, mat, 0.02, force);
        continue;
      }
      const T: Vec3 = F
          ? (() => {
              const r = qrotv(F.R, part.pos);
              return [F.T[0] + r[0], F.T[1] + r[1], F.T[2] + r[2]];
            })()
          : part.pos,
        R: Quat = F ? qmul(F.R, part.quat ?? [0, 0, 0, 1]) : (part.quat ?? [0, 0, 0, 1]);
      const k = this.alloc({ ...part, pos: [0, 0, 0], quat: [0, 0, 0, 1] });
      if (k < 0) break;
      this.soot[k] = soot;
      this.burn[k] = burn;
      if (soot || burn) this.look.add(k);
      const o: Vec3 = [T[0] - p[0], T[1] - p[1], T[2] - p[2]],
        ol = Math.hypot(...o) + 0.05,
        s = 0.6 + force * 0.55 + sp * 0.22,
        j = 0.7 + this.rng.next() * 0.6;
      const v: Vec3 = [
          v0[0] + push[0] * j + (o[0] / ol) * s,
          v0[1] + push[1] * j + (o[1] / ol) * s,
          v0[2] + push[2] * j + (o[2] / ol) * s,
        ],
        w = 1.5 + sp * 0.8;
      const nb = this.bodies.create([k], T, R, 'debris', v, [
        this.rng.jitter(w),
        this.rng.jitter(w),
        this.rng.jitter(w),
      ]);
      if (!nb) {
        this.e.body[k] = -1;
        this.free.push(k);
        break;
      }
      nb.shield = 0.12;
      this.spawned++;
    }
  }
  glass(i: number, push: Vec3): void {
    const { p, q } = this.bodies.worldPose(i),
      h = this.e.half,
      n = qrotv(q, [0, 0, 1]),
      area = 4 * h[i * 3]! * h[i * 3 + 1]!;
    this.puffs.push(
      Puff.Glass,
      p[0],
      p[1],
      p[2],
      Math.sqrt(area) / 2,
      push[0] + n[0] * 0.3,
      push[1],
      push[2] + n[2] * 0.3,
      this.e.sub[i]!,
      area,
      Math.atan2(n[0], n[2]),
    );
    this.events.push({ k: 'glass', pos: p, area });
    this.remove(i);
  }

  // ------------------------------------------------------------ structure

  /** Free a set of connected static elements as one rigid body. */
  private release(elems: number[], push: Vec3 | null = null): Body | null {
    const e = this.e,
      B = this.bodies;
    elems = elems.filter((i) => {
      if (e.flags[i]! & Flag.Pane) {
        this.glass(i, [0, -1, 0]);
        return false;
      }
      return e.body[i] !== -1;
    });
    if (!elems.length) return null;
    const T: Vec3 = [0, 0, 0];
    let m = 0;
    for (const i of elems) {
      const w = B.mass[i]!;
      m += w;
      for (let c = 0; c < 3; c++) T[c]! += e.pos[i * 3 + c]! * w;
    }
    T[0] /= m;
    T[1] /= m;
    T[2] /= m;
    const inside = new Set(elems),
      bonds = new Set<number>();
    for (const i of elems) {
      this.unstructure(i);
      this.graph.each(i, (k, o) => {
        if (inside.has(o)) bonds.add(k);
        else this.graph.break(k);
      });
    }
    for (const k of bonds) for (let c = 0; c < 3; c++) this.graph.pt[k * 3 + c]! -= T[c]!;
    for (const i of elems) {
      B.detach(i);
      for (let c = 0; c < 3; c++) e.pos[i * 3 + c]! -= T[c]!;
      e.flags[i]! &= ~(Flag.Anchor | Flag.Ghost | Flag.Fixture);
    }
    const b = B.create(elems, T, [0, 0, 0, 1], 'debris', push ?? [0, 0, 0], [
      this.rng.jitter(0.12),
      this.rng.jitter(0.12),
      this.rng.jitter(0.12),
    ]);
    if (!b) {
      for (const i of elems) {
        e.body[i] = 0;
        this.graph.drop(i);
        B.removed.push(i);
        e.body[i] = -1;
        this.free.push(i);
      }
      return null;
    }
    b.shield = 0.25;
    this.spawned++;
    return b;
  }

  /** Find everything that lost its connection to the ground and let it fall in chunks. */
  private detachFloating(): number {
    const { e, graph, structural, seen, queue } = this,
      s = ++this.stamp;
    let n = 0;
    for (const i of this.structure)
      if (structural[i] && e.flags[i]! & Flag.Anchor) {
        seen[i] = s;
        queue[n++] = i;
      }
    for (let h = 0; h < n; h++)
      for (let l = graph.head[queue[h]!]!; l >= 0; l = graph.link(l)) {
        const k = l >> 1;
        if (!graph.alive[k]) continue;
        const o = l & 1 ? graph.a[k]! : graph.b[k]!;
        if (seen[o] !== s && structural[o]) {
          seen[o] = s;
          queue[n++] = o;
        }
      }
    const floating: number[] = [];
    for (const i of this.structure) if (structural[i] && seen[i] !== s) floating.push(i);
    if (!floating.length) return 0;
    let total = 0,
      count = 0;
    const mid: Vec3 = [0, 0, 0];
    for (const i of floating) {
      if (seen[i] === s || !structural[i]) continue;
      // One connected piece.
      if (!this.canSpawn(330)) {
        this.graphDirty = true;
        break;
      }
      const comp = [i];
      seen[i] = s;
      for (let h = 0; h < comp.length; h++)
        graph.each(comp[h]!, (_, o) => {
          if (seen[o] !== s && structural[o]) {
            seen[o] = s;
            comp.push(o);
          }
        });
      for (const j of comp) {
        const m = this.bodies.mass[j]!;
        total += m;
        for (let c = 0; c < 3; c++) mid[c]! += e.pos[j * 3 + c]! * m;
      }
      for (const c of this.chunk(comp)) {
        this.release(c);
        count++;
      }
    }
    if (total > 60)
      this.events.push({ k: 'collapse', pos: [mid[0] / total, mid[1] / total, mid[2] / total], mass: total, count });
    return floating.length;
  }

  /** Cut a falling piece of the castle into lumps; big collapses keep big lumps that break on landing. */
  private chunk(comp: number[]): number[][] {
    const n = comp.length;
    if (n < 3) return n === 2 && this.rng.chance(0.5) ? [[comp[0]!], [comp[1]!]] : [comp];
    const load = this.bodies.active.length / this.q.maxActive,
      typical = Math.max(1, n ** 0.62 * (0.5 + 1.6 * load)),
      left = new Set(comp),
      out: number[][] = [];
    for (const start of [...comp].sort(() => this.rng.next() - 0.5)) {
      if (!left.has(start)) continue;
      const want = Math.max(1, Math.round(typical * this.rng.range(0.12, 2.1))),
        part = [start];
      left.delete(start);
      for (let h = 0; h < part.length && part.length < want; h++)
        this.graph.each(part[h]!, (_, o) => {
          if (part.length < want && left.has(o)) {
            left.delete(o);
            part.push(o);
          }
        });
      out.push(part);
    }
    return out;
  }

  /** Report that the surroundings of an element carry changed loads. */
  touch(i: number): void {
    if (this.structural[i]) this.pending.add(i);
  }

  /** Weaken the joints of a structural element; returns true when any broke. */
  weaken(i: number, amount: number, show = true): boolean {
    let cut = false;
    const g = this.graph;
    g.each(i, (k, o) => {
      g.dmg[k] = Math.min(1, g.dmg[k]! + amount * (0.6 + 0.8 * this.rng.next()));
      if (g.dmg[k]! > 0.93) {
        g.break(k);
        cut = true;
        if (this.structural[o]) this.pending.add(o);
      }
    });
    if (cut) this.graphDirty = true;
    this.pending.add(i);
    if (show) this.mark(i, amount * 150);
    return cut;
  }
  private mark(i: number, d: number): void {
    this.damage[i] = Math.min(255, this.damage[i]! + d);
    this.look.add(i);
  }

  /** Run the load solver for a few milliseconds and break what is overloaded. */
  structureStep(budget: number): void {
    const { stress: S, e, graph: g } = this;
    if (this.graphDirty) {
      this.graphDirty = false;
      this.detachFloating();
      if (S.active) {
        S.active = false;
        for (const i of this.inWork) this.pending.add(i);
      }
    }
    if (!S.active) {
      if (!this.pending.size) return;
      const mask = new Uint8Array(64 * 64),
        r = 7 / 1.5;
      this.inWork = [...this.pending];
      for (const i of this.pending) {
        if (!this.structural[i]) continue;
        const cx = (e.pos[i * 3]! + 48) / 1.5,
          cz = (e.pos[i * 3 + 2]! + 48) / 1.5;
        for (let z = Math.max(0, Math.floor(cz - r)); z <= Math.min(63, cz + r); z++)
          for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(63, cx + r); x++)
            if ((x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2 < r * r) mask[z * 64 + x] = 1;
      }
      this.pending.clear();
      const nodes: number[] = [];
      for (const i of this.structure)
        if (
          this.structural[i] &&
          mask[
            clamp(Math.floor((e.pos[i * 3 + 2]! + 48) / 1.5), 0, 63) * 64 +
              clamp(Math.floor((e.pos[i * 3]! + 48) / 1.5), 0, 63)
          ]
        )
          nodes.push(i);
      if (!nodes.length) return;
      S.begin(nodes);
    }
    if (!S.step(budget, 420)) return;
    // Converged: let overloaded joints fail, worst first, then go round again.
    let worst = 0;
    const bad: { k: number; r: number; axial: number; tension: boolean }[] = [];
    let creak = -1,
      load = 0;
    S.evaluate((k, r, axial, tension) => {
      if (r > worst) worst = r;
      if (r > 1) bad.push({ k, r, axial, tension });
      else if (r > 0.72 && r > load) {
        load = r;
        creak = k;
      }
    });
    const cut = Math.max(1, worst * 0.45);
    for (const b of bad) {
      if (b.r < cut) continue;
      const a = g.a[b.k]!,
        c = g.b[b.k]!;
      // A bed joint that opens on one side still carries the weight above it.
      if (b.tension && !g.crack[b.k] && b.axial < 0 && b.r < 3) {
        g.crack[b.k] = 1;
        this.mark(a, 26);
        this.mark(c, 26);
      } else {
        g.break(b.k);
        this.graphDirty = true;
        this.mark(a, 40);
        this.mark(c, 40);
      }
      this.pending.add(a);
      this.pending.add(c);
      if (b.r > load) {
        load = b.r;
        creak = b.k;
      }
    }
    if (creak >= 0 && this.now > this.creakAt) {
      this.creakAt = this.now + 0.25 + this.rng.next() * 0.9;
      const a = g.a[creak]!;
      this.events.push({
        k: 'creak',
        pos: [e.pos[a * 3]!, e.pos[a * 3 + 1]!, e.pos[a * 3 + 2]!],
        load: Math.min(2, load),
        wood: MATERIALS[e.mat[a]!]!.sound === 'wood',
      });
      if (load > 1)
        this.puff(
          Puff.Slide,
          [e.pos[a * 3]!, e.pos[a * 3 + 1]!, e.pos[a * 3 + 2]!],
          0.4,
          [0, -0.6, 0],
          e.mat[a]!,
          0.02,
        );
    }
  }
  get solving(): number {
    return this.stress.active ? this.stress.nodes.length : 0;
  }

  // ------------------------------------------------------------ moving bodies

  /** Split a body whose parts are no longer connected. */
  separate(b: Body): void {
    if (b.elems.length < 2 || !this.bodies.all.has(b)) return;
    const s = ++this.stamp,
      comps: number[][] = [];
    for (const i of b.elems) {
      if (this.seen[i] === s) continue;
      const c = [i];
      this.seen[i] = s;
      for (let h = 0; h < c.length; h++)
        this.graph.each(c[h]!, (_, o) => {
          if (this.seen[o] !== s && this.bodies.bodyOf[o] === b) {
            this.seen[o] = s;
            c.push(o);
          }
        });
      comps.push(c);
    }
    if (comps.length < 2) return;
    if (b.frozen && !this.bodies.thaw(b)) return;
    comps.sort((x, y) => y.length - x.length);
    const { T, R } = this.bodies.pose(b),
      e = this.e,
      w = b.rb.angvel(),
      W: Vec3 = [w.x, w.y, w.z];
    for (let n = 1; n < comps.length; n++) {
      const c = comps[n]!;
      if (this.bodies.freeSlots < 4) break;
      const o: Vec3 = [0, 0, 0];
      let m = 0;
      for (const i of c) {
        const k = this.bodies.mass[i]!;
        m += k;
        for (let a = 0; a < 3; a++) o[a]! += e.pos[i * 3 + a]! * k;
      }
      o[0] /= m;
      o[1] /= m;
      o[2] /= m;
      const r = qrotv(R, o),
        P: Vec3 = [T[0] + r[0], T[1] + r[1], T[2] + r[2]],
        v = this.bodies.velocityAt(b, P),
        bonds = new Set<number>();
      for (const i of c) {
        this.graph.each(i, (k) => bonds.add(k));
        this.bodies.detach(i, false);
        for (let a = 0; a < 3; a++) e.pos[i * 3 + a]! -= o[a]!;
      }
      for (const k of bonds) for (let a = 0; a < 3; a++) this.graph.pt[k * 3 + a]! -= o[a]!;
      const nb = this.bodies.create(c, P, R, b.kind === 'door' || b.kind === 'hanging' ? 'debris' : b.kind, v, W);
      if (nb) {
        nb.shield = 0.08;
        this.spawned++;
      }
    }
    const main = new Set(comps[0]);
    b.elems = b.elems.filter((i) => main.has(i));
    b.mass = 0;
    for (const i of b.elems) b.mass += this.bodies.mass[i]!;
    this.checkPins(b);
  }
  private checkPins(b: Body): void {
    if (b.joint && b.pins && !b.pins.some((i) => this.bodies.bodyOf[i] === b)) this.letGo(b);
  }

  /** Break the joints of a compound body around the point of impact. */
  private crack(b: Body, from: number, dv: number): void {
    const s = ++this.stamp,
      q: [number, number][] = [[from, dv / 1.5]];
    this.seen[from] = s;
    let cut = false;
    const e = this.e;
    for (let h = 0; h < q.length; h++) {
      const [i, E] = q[h]!;
      this.graph.each(i, (k, o) => {
        const f = MATERIALS[e.mat[i]!]!,
          g = MATERIALS[e.mat[o]!]!,
          hard =
            (f.sound === 'stone' && g.sound === 'stone' ? 1 : f.sound === 'metal' && g.sound === 'metal' ? 6 : 1.9) *
            (1 - 0.7 * this.graph.dmg[k]!);
        if (this.rng.next() < clamp(E / hard - 0.5, 0, 0.96)) {
          this.graph.break(k);
          cut = true;
        } else this.graph.dmg[k] = Math.min(1, this.graph.dmg[k]! + (0.2 * E) / hard);
        if (this.seen[o] !== s && E * 0.74 > 0.45) {
          this.seen[o] = s;
          q.push([o, E * 0.74]);
        }
      });
    }
    if (cut) this.recheck.add(b);
  }

  /** Turn velocity jumps into damage, sound and dust. */
  impacts(dt: number): void {
    const B = this.bodies,
      e = this.e,
      hits: typeof this.hits = [],
      g = 9.81 * dt;
    let smash = 0;
    for (const b of [...B.active]) {
      const v = b.rb.linvel(),
        w = b.rb.angvel(),
        dx = v.x - b.vx,
        dy = v.y - b.vy + g,
        dz = v.z - b.vz,
        dw = Math.hypot(w.x - b.wx, w.y - b.wy, w.z - b.wz);
      b.vx = v.x;
      b.vy = v.y;
      b.vz = v.z;
      b.wx = w.x;
      b.wy = w.y;
      b.wz = w.z;
      b.age += dt;
      if (b.shield > 0) {
        b.shield -= dt;
        continue;
      }
      const i = b.hitElem;
      if (i < 0 || B.bodyOf[i] !== b) continue;
      const h = e.half,
        arm = Math.max(h[i * 3]!, h[i * 3 + 1]!, h[i * 3 + 2]!),
        dv = Math.max(Math.hypot(dx, dy, dz), dw * arm * 0.35);
      if (dv < 0.8) continue;
      const def = MATERIALS[e.mat[i]!]!,
        o = b.hitOther,
        pos = B.worldPos(i),
        om = o >= 0 ? e.mat[o]! : Mat.Earth;
      hits.push({ pos, speed: dv, mass: b.mass, a: e.mat[i]!, b: om });
      if (dv > 1.6)
        this.puff(
          Puff.Impact,
          pos,
          Math.min(1.6, Math.cbrt(b.mass / 2000)),
          [v.x * 0.2, 0.4, v.z * 0.2],
          e.mat[i]!,
          Math.min(0.4, (b.mass * dv) / 60000),
          dv,
        );
      // The thing that was struck.
      if (o >= 0 && this.structural[o] && dv > 1) {
        if (e.flags[o]! & Flag.Pane) this.glass(o, [b.vx, b.vy, b.vz]);
        else {
          let m = B.mass[o]!;
          this.graph.each(o, (_, k) => {
            m += B.mass[k]! * 0.45;
          });
          const od = MATERIALS[e.mat[o]!]!,
            f = (b.mass * dv) / m / od.vBreak;
          if (f > 1.15 && smash < 14) {
            smash++;
            this.shatter(o, pos, Math.min(3, f), [b.vx * 0.3, b.vy * 0.3, b.vz * 0.3]);
          } else if (f > 0.18) this.weaken(o, f * 0.5);
        }
      }
      if (b.elems.length > 1) {
        if (dv > 1.5) this.crack(b, i, dv);
      }
      if (dv > def.vBreak * (0.75 + 0.5 * this.rng.next()) && smash < 14 && def.fracture !== 'none') {
        if (e.shape[i] === Shape.Frag || e.shape[i] === Shape.Piece) {
          if (dv > def.vBreak * 1.7) {
            this.puff(Puff.Crush, pos, Math.cbrt(e.boxVolume(i)) * 0.6, [0, 0.5, 0], e.mat[i]!, 0.03, dv);
            this.remove(i);
          }
        } else {
          smash++;
          this.shatter(i, null, dv / def.vBreak, [0, 0, 0]);
        }
      }
      if (e.flags[i]! & Flag.Explosive && dv > 11) this.onExplosive(i, 0.05);
    }
    hits.sort((x, y) => y.mass * y.speed - x.mass * x.speed);
    for (let k = 0; k < Math.min(14, hits.length); k++) this.hits.push(hits[k]!);
  }

  // ------------------------------------------------------------ blast

  /** Start an explosion. `dir` adds the jet of a shaped charge. */
  explode(p: Vec3, kg: number, dir: Vec3 | null, kind: Shot | 'keg', normal: Vec3, mat: number): void {
    // Walls close by reflect and hold the pressure.
    let hit = 0,
      near = 0;
    const N = 26;
    for (let k = 0; k < N; k++) {
      const y = 1 - (2 * (k + 0.5)) / N,
        r = Math.sqrt(1 - y * y),
        a = k * 2.39996,
        t = this.vox.trace(
          p[0] + normal[0] * 0.3,
          p[1] + normal[1] * 0.3,
          p[2] + normal[2] * 0.3,
          r * Math.cos(a),
          y,
          r * Math.sin(a),
          9,
        );
      if (t >= 0) {
        hit++;
        near += 1 - t / 9;
      }
    }
    const conf = clamp((hit / N) * 0.6 + (near / N) * 0.7 - 0.35, 0, 1),
      w3 = Math.cbrt(kg),
      max = Math.min(26, 12.5 * w3),
      ground = p[1] - this.ground(p[0], p[2]);
    const wave: Wave = { p, kg, w3, dir, conf: 1 + 1.3 * conf, t: 0, r: 0, max, hits: [], at: 0, bodies: new Set() };
    this.grid.sphere(p[0], p[1], p[2], max, (i, d) => {
      if (
        this.structural[i] &&
        (d < 4.2 * w3 || this.e.flags[i]! & Flag.Pane || MATERIALS[this.e.mat[i]!]!.pJoint < 200)
      )
        wave.hits.push({ i, d });
    });
    wave.hits.sort((a, b) => a.d - b.d);
    this.waves.push(wave);
    this.events.push(
      { k: 'boom', pos: p, kg, kind, normal, mat, confined: conf, ground: ground < 1.2 },
      { k: 'scorch', pos: p, r: 1.25 * w3 + 0.4, amount: Math.min(1, 0.45 + kg * 0.06) },
    );
    if (ground < 0.9 && kg >= 1.5)
      this.events.push({
        k: 'crater',
        pos: [p[0], this.ground(p[0], p[2]), p[2]],
        r: 0.62 * w3,
        depth: 0.2 * w3 * (1 - ground / 0.9),
      });
    this.onBlast(p, kg, conf);
    this.advance(0);
  }
  private pressure(w: Wave, d: number, x: number, y: number, z: number, own: number): number {
    let P = overpressure(Math.max(d, 0.12) / w.w3) * w.conf;
    const dx = x - w.p[0],
      dy = y - w.p[1],
      dz = z - w.p[2],
      l = Math.hypot(dx, dy, dz) + 1e-6;
    if (l > 0.9) {
      const t = Math.max(0, this.vox.thickness(w.p[0], w.p[1], w.p[2], x, y, z) - own - 0.3);
      P *= Math.exp(-1.7 * t);
    }
    if (w.dir && l < 3.4) {
      const c = (dx * w.dir[0] + dy * w.dir[1] + dz * w.dir[2]) / l;
      if (c > 0.86) P = Math.max(P, 9000 * ((c - 0.86) / 0.14) * (1 - l / 3.4) + P);
    }
    return P;
  }
  private advance(dt: number): void {
    const e = this.e,
      B = this.bodies;
    for (let k = this.waves.length - 1; k >= 0; k--) {
      const w = this.waves[k]!;
      w.t += dt;
      w.r = SOUND * (w.t + DT * 0.5);
      for (; w.at < w.hits.length && w.hits[w.at]!.d <= w.r; w.at++) {
        const { i, d } = w.hits[w.at]!;
        if (!this.structural[i]) continue;
        const o = i * 3,
          x = e.pos[o]!,
          y = e.pos[o + 1]!,
          z = e.pos[o + 2]!,
          m = MATERIALS[e.mat[i]!]!,
          own = Math.min(1.2, (e.half[o]! + e.half[o + 1]! + e.half[o + 2]!) / 3),
          P = this.pressure(w, d, x, y, z, own) * (0.7 + 0.6 * this.rng.next());
        const l = Math.hypot(x - w.p[0], y - w.p[1], z - w.p[2]) + 0.1,
          u: Vec3 = [(x - w.p[0]) / l, (y - w.p[1]) / l, (z - w.p[2]) / l];
        if (e.flags[i]! & Flag.Pane) {
          if (P > m.pBreak) this.glass(i, [u[0] * Math.min(14, P / 6), u[1] * 3, u[2] * Math.min(14, P / 6)]);
          continue;
        }
        if (e.flags[i]! & Flag.Explosive && P > m.pBreak) {
          this.onExplosive(i, 0.03 + d * 0.02);
          continue;
        }
        if (P > m.pCrush) {
          const s = Math.min(18, 3 + P / 1500);
          if (this.rng.chance(0.55)) this.shatter(i, w.p, 3, [u[0] * s, u[1] * s, u[2] * s]);
          else {
            this.puff(
              Puff.Crush,
              [x, y, z],
              Math.cbrt(e.boxVolume(i)),
              [u[0] * s, u[1] * s, u[2] * s],
              e.mat[i]!,
              e.boxVolume(i),
              3,
            );
            this.remove(i);
          }
        } else if (P > m.pBreak) {
          const s = Math.min(16, this.kick(w, d, i));
          this.shatter(i, w.p, 1 + (P / m.pBreak) * 0.5, [u[0] * s, u[1] * s, u[2] * s]);
        } else if (P > m.pJoint) {
          const f = P / m.pJoint;
          if (this.rng.next() < (f - 1) * 0.55 + 0.12) {
            this.graph.each(i, (b, q) => {
              this.graph.break(b);
              if (this.structural[q]) this.pending.add(q);
            });
            this.graphDirty = true;
            this.pending.add(i);
            this.mark(i, 90);
          } else this.weaken(i, clamp((f - 0.6) * 0.5, 0.15, 0.9));
        } else if (P > m.pJoint * 0.3) this.weaken(i, (P / m.pJoint) * 0.28);
      }
      if (this.graphDirty) {
        this.graphDirty = false;
        this.detachFloating();
      }
      // Push everything that can move and lies inside the front.
      for (const b of B.all) {
        if (w.bodies.has(b)) continue;
        const T = b.rb.translation(),
          bd = Math.hypot(T.x - w.p[0], T.y - w.p[1], T.z - w.p[2]),
          reach = b.elems.length > 1 ? 3 : 0.6;
        if (bd - reach > Math.min(w.r, w.max)) continue;
        w.bodies.add(b);
        if (bd > w.max || (b.frozen && bd > 3.2 * w.w3)) continue;
        this.shove(w, b);
      }
      if (w.r > w.max && w.at >= w.hits.length) this.waves.splice(k, 1);
    }
  }
  /** Speed (m/s) an element would gain from the blast impulse. */
  private kick(w: Wave, d: number, i: number): number {
    const h = this.e.half,
      a = [h[i * 3]!, h[i * 3 + 1]!, h[i * 3 + 2]!].sort((x, y) => y - x),
      area = 4 * a[0]! * a[1]!,
      imp = (430 * w.w3 * w.conf) / (d / w.w3 + 0.18);
    return (2.4 * imp * area * 0.7) / this.bodies.mass[i]!;
  }
  private shove(w: Wave, b: Body): void {
    const B = this.bodies,
      e = this.e;
    let any = false;
    const kill: [number, number, Vec3][] = [];
    if (b.frozen && !B.thaw(b)) return;
    for (const i of b.elems) {
      const p = B.worldPos(i),
        dx = p[0] - w.p[0],
        dy = p[1] - w.p[1],
        dz = p[2] - w.p[2],
        l = Math.hypot(dx, dy, dz) + 0.05,
        h = e.half,
        own = Math.min(h[i * 3]!, h[i * 3 + 1]!, h[i * 3 + 2]!),
        d = Math.max(0.1, l - own),
        P = this.pressure(w, d, p[0], p[1], p[2], 0),
        m = MATERIALS[e.mat[i]!]!;
      if (P < 1.5) continue;
      any = true;
      const free = P / Math.max(1, overpressure(d / w.w3) * w.conf),
        s = Math.min(26, this.kick(w, d, i)) * Math.min(1, Math.sqrt(free)),
        u: Vec3 = [(dx / l) * s, (dy / l) * s + Math.min(3, s * 0.22), (dz / l) * s],
        j = B.mass[i]!;
      if (b.joint && P > 60) this.letGo(b);
      b.rb.applyImpulseAtPoint({ x: u[0] * j, y: u[1] * j, z: u[2] * j }, { x: p[0], y: p[1], z: p[2] }, true);
      const so = 255 * clamp(1.25 - l / (1.6 * w.w3), 0, 0.9);
      if (so > this.soot[i]!) {
        this.soot[i] = so;
        this.look.add(i);
      }
      if (e.flags[i]! & Flag.Explosive) {
        if (P > m.pBreak) this.onExplosive(i, 0.04 + l * 0.02);
      } else if (P > m.pBreak && m.fracture !== 'none' && e.shape[i] !== Shape.Frag && e.shape[i] !== Shape.Piece)
        kill.push([i, 1 + (P / m.pBreak) * 0.4, u]);
      else if (P > m.pJoint && b.elems.length > 1) {
        this.graph.each(i, (k) => {
          if (this.rng.next() < P / m.pJoint - 0.6) this.graph.break(k);
        });
        this.recheck.add(b);
      }
    }
    if (!any) return;
    // Remember the kick so it is not mistaken for an impact.
    const v = b.rb.linvel(),
      t = b.rb.angvel(),
      wm = Math.hypot(t.x, t.y, t.z);
    if (wm > 22) b.rb.setAngvel({ x: (t.x * 22) / wm, y: (t.y * 22) / wm, z: (t.z * 22) / wm }, true);
    const vm = Math.hypot(v.x, v.y, v.z),
      k = vm > 30 ? 30 / vm : 1;
    if (k < 1) b.rb.setLinvel({ x: v.x * k, y: v.y * k, z: v.z * k }, true);
    b.vx = v.x * k;
    b.vy = v.y * k;
    b.vz = v.z * k;
    b.shield = Math.max(b.shield, 0.05);
    for (const [i, f, u] of kill) this.shatter(i, w.p, f, [u[0] * 0.15, u[1] * 0.15, u[2] * 0.15]);
  }

  // ------------------------------------------------------------ frame

  step(dt: number, budget: number): void {
    this.now += dt;
    this.spawned = 0;
    this.advance(dt);
    for (const b of this.recheck) this.separate(b);
    this.recheck.clear();
    this.structureStep(budget);
  }

  /** Keep the number of bodies within budget: settle, then recycle. */
  tidy(dt: number, eye: Vec3): void {
    const B = this.bodies;
    let moving = 0;
    for (const b of B.all) {
      if (b.frozen) continue;
      const T = b.rb.translation();
      if (T.y < -14 || Math.abs(T.x) > 47 || Math.abs(T.z) > 47) {
        for (const i of [...b.elems]) this.remove(i);
        continue;
      }
      if (b.rb.isSleeping()) b.still += dt;
      else {
        b.still = 0;
        moving++;
      }
      if (b.kind === 'debris' && b.still > 2.5 && !b.joint) B.freeze(b);
    }
    const over = B.all.size - this.q.maxBodies;
    if (over > 0 || this.e.cap - this.e.n + this.free.length < 1500) {
      // Forget the smallest settled debris first, preferably far away or behind the player.
      const c: { b: Body; s: number }[] = [];
      for (const b of B.all)
        if (b.frozen && b.elems.length < 3) {
          const T = b.rb.translation();
          c.push({ b, s: b.mass * (1 + 40 / (4 + Math.hypot(T.x - eye[0], T.y - eye[1], T.z - eye[2]))) });
        }
      c.sort((x, y) => x.s - y.s);
      for (const { b } of c.slice(0, Math.min(40, Math.max(12, over)))) for (const i of [...b.elems]) this.remove(i);
    }
    void moving;
  }
  bodyAt(i: number): BodyKind | 'static' {
    return this.bodies.bodyOf[i]?.kind ?? 'static';
  }
}
