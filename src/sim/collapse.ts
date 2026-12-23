import { Flag } from '../shared/elements';
import { MATERIALS } from '../shared/materials';
import type { Rng } from '../shared/rng';
import { clamp, type Vec3 } from '../shared/vec';
import type { BondGraph } from './bonds';
import type { Destruction } from './destruction';
import { Puff } from './protocol';
import { StressSolver } from './stress';

/** Plan of the castle in cells of 1.5 m, used to pick the region a solve covers. */
const PLAN = 64,
  CELL = 1.5,
  /** Loads are re-solved this far around damage; damage further apart than `CLUSTER` is solved separately. */
  REACH = 7,
  CLUSTER = 5;
const plan = (x: number): number => (x + 48) / CELL;

/** What the standing castle can still carry: parts without support fall, overloaded joints fail. */
export class Collapse {
  readonly stress: StressSolver;
  private readonly graph: BondGraph;
  /** Elements around which the flow of forces changed, oldest first. */
  private readonly pending = new Set<number>();
  private inWork: number[] = [];
  private cut = false;
  private readonly anchors: number[];
  private readonly seen: Uint32Array;
  private readonly queue: Int32Array;
  private stamp = 0;
  private creakAt = 0;
  /** Milliseconds the last step spent. */
  took = 0;

  constructor(
    private readonly d: Destruction,
    private readonly ids: readonly number[],
    private readonly rng: Rng,
  ) {
    const e = d.e;
    this.graph = d.graph;
    this.stress = new StressSolver(e, d.graph);
    this.anchors = ids.filter((i) => e.flags[i]! & Flag.Anchor);
    this.seen = new Uint32Array(e.cap);
    this.queue = new Int32Array(e.cap);
  }
  /** Settle the castle under its own weight, or take over the baked result. */
  build(built: Float32Array | null): void {
    const { stress: S, ids } = this;
    for (const i of ids) S.mass[i] = this.d.bodies.mass[i]!;
    if (built && built.length === ids.length * 6)
      ids.forEach((i, k) => {
        for (let c = 0; c < 6; c++) S.u[i * 6 + c] = built[k * 6 + c]!;
      });
    else {
      S.begin(ids);
      while (!S.step(1000, 4000));
    }
    S.u0.set(S.u);
  }
  get solving(): number {
    return this.stress.active ? this.stress.nodes.length : 0;
  }

  /** The loads around an element changed. */
  touch(i: number): void {
    if (this.d.structural[i]) this.pending.add(i);
  }
  /** Element `i` left the castle. */
  leave(i: number): void {
    this.graph.each(i, (_, o) => this.touch(o));
    this.cut = true;
  }
  /** Break every joint of an element that stays in place. */
  unbond(i: number): void {
    this.graph.each(i, (k, o) => {
      this.graph.break(k);
      this.touch(o);
    });
    this.touch(i);
    this.cut = true;
  }
  /** Weaken the joints of an element; those that lose nearly all strength break. */
  weaken(i: number, amount: number): void {
    const g = this.graph;
    g.each(i, (k, o) => {
      g.dmg[k] = Math.min(1, g.dmg[k]! + amount * (0.6 + 0.8 * this.rng.next()));
      if (g.dmg[k]! <= 0.93) return;
      g.break(k);
      this.cut = true;
      this.touch(o);
    });
    this.touch(i);
  }

  /** Find everything that lost its connection to the ground and let it fall in chunks. */
  detach(): void {
    if (!this.cut) return;
    this.cut = false;
    this.restart();
    const { d, graph, seen, queue } = this,
      structural = d.structural,
      s = ++this.stamp;
    let n = 0;
    for (const i of this.anchors)
      if (structural[i]) {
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
    const pos = d.e.pos,
      mid: Vec3 = [0, 0, 0];
    let total = 0,
      count = 0;
    for (const i of this.ids) {
      if (!structural[i] || seen[i] === s) continue;
      if (!d.canSpawn(330)) {
        this.cut = true;
        break;
      }
      const piece = [i];
      seen[i] = s;
      for (let h = 0; h < piece.length; h++)
        graph.each(piece[h]!, (_, o) => {
          if (seen[o] === s || !structural[o]) return;
          seen[o] = s;
          piece.push(o);
        });
      for (const j of piece) {
        const m = d.bodies.mass[j]!;
        total += m;
        for (let c = 0; c < 3; c++) mid[c]! += pos[j * 3 + c]! * m;
      }
      for (const c of this.chunk(piece)) {
        d.release(c);
        count++;
      }
    }
    if (total > 60)
      d.events.push({ k: 'collapse', pos: [mid[0] / total, mid[1] / total, mid[2] / total], mass: total, count });
  }

  /** Cut a falling piece of the castle into lumps; big collapses keep big lumps that break on landing. */
  private chunk(piece: number[]): number[][] {
    const n = piece.length,
      rng = this.rng;
    if (n < 3) return n === 2 && rng.chance(0.5) ? [[piece[0]!], [piece[1]!]] : [piece];
    const typical = Math.max(1, n ** 0.62 * (0.5 + 1.6 * Math.min(1.5, this.d.load.busy))),
      left = new Set(piece),
      out: number[][] = [];
    for (const start of [...piece].sort(() => rng.next() - 0.5)) {
      if (!left.has(start)) continue;
      const want = Math.max(1, Math.round(typical * rng.range(0.12, 2.1))),
        part = [start];
      left.delete(start);
      for (let h = 0; h < part.length && part.length < want; h++)
        this.graph.each(part[h]!, (_, o) => {
          if (part.length >= want || !left.has(o)) return;
          left.delete(o);
          part.push(o);
        });
      out.push(part);
    }
    return out;
  }

  /** The graph changed under a running solve: begin again from the displacements found so far. */
  private restart(): void {
    if (!this.stress.active) return;
    this.stress.active = false;
    for (const i of this.inWork) this.pending.add(i);
  }

  /** Run the load solver for a few milliseconds and break what is overloaded. */
  step(budget: number): void {
    const start = performance.now();
    this.solve(budget);
    this.took = performance.now() - start;
  }
  private solve(budget: number): void {
    this.detach();
    const S = this.stress;
    if (!S.active) {
      const nodes = this.region();
      if (!nodes.length) return;
      S.begin(nodes);
    }
    if (S.step(budget, 420)) this.fail();
  }

  /** Standing elements around the oldest damage that has not been looked at yet. */
  private region(): number[] {
    const { pending, d } = this,
      pos = d.e.pos,
      nodes: number[] = [];
    let first = -1;
    for (const i of pending) {
      if (d.structural[i]) {
        first = i;
        break;
      }
      pending.delete(i);
    }
    if (first < 0) return nodes;
    const X = pos[first * 3]!,
      Z = pos[first * 3 + 2]!,
      mask = new Uint8Array(PLAN * PLAN),
      r = REACH / CELL;
    this.inWork = [];
    for (const i of pending) {
      const x = pos[i * 3]!,
        z = pos[i * 3 + 2]!;
      if (d.structural[i] && (x - X) ** 2 + (z - Z) ** 2 > CLUSTER * CLUSTER) continue;
      pending.delete(i);
      if (!d.structural[i]) continue;
      this.inWork.push(i);
      const cx = plan(x),
        cz = plan(z);
      for (let b = Math.max(0, Math.floor(cz - r)); b <= Math.min(PLAN - 1, cz + r); b++)
        for (let a = Math.max(0, Math.floor(cx - r)); a <= Math.min(PLAN - 1, cx + r); a++)
          if ((a + 0.5 - cx) ** 2 + (b + 0.5 - cz) ** 2 < r * r) mask[b * PLAN + a] = 1;
    }
    const cell = (v: number): number => clamp(Math.floor(plan(v)), 0, PLAN - 1);
    for (const i of this.ids)
      if (d.structural[i] && mask[cell(pos[i * 3 + 2]!) * PLAN + cell(pos[i * 3]!)]) nodes.push(i);
    return nodes;
  }

  /** The forces are known: let overloaded joints fail, worst first, and look at their surroundings again. */
  private fail(): void {
    const { d, graph: g } = this,
      bad: { k: number; r: number; axial: number; tension: boolean }[] = [];
    let worst = 0,
      creak = -1,
      load = 0;
    this.stress.evaluate((k, r, axial, tension) => {
      if (r > worst) worst = r;
      if (r > 1) bad.push({ k, r, axial, tension });
      else if (r > 0.72 && r > load) {
        load = r;
        creak = k;
      }
    });
    const limit = Math.max(1, worst * 0.45);
    for (const b of bad) {
      if (b.r < limit) continue;
      const i = g.a[b.k]!,
        j = g.b[b.k]!;
      let mark = 26;
      // A bed joint that opens on one side still carries the weight above it.
      if (b.tension && !g.crack[b.k] && b.axial < 0 && b.r < 3) g.crack[b.k] = 1;
      else {
        g.break(b.k);
        this.cut = true;
        mark = 40;
      }
      d.mark(i, mark);
      d.mark(j, mark);
      this.touch(i);
      this.touch(j);
      if (b.r > load) {
        load = b.r;
        creak = b.k;
      }
    }
    if (creak >= 0 && d.now > this.creakAt) this.groan(g.a[creak]!, load);
  }
  /** Stone and timber complain before they give way. */
  private groan(i: number, load: number): void {
    const { d } = this,
      e = d.e,
      pos: Vec3 = [e.pos[i * 3]!, e.pos[i * 3 + 1]!, e.pos[i * 3 + 2]!];
    this.creakAt = d.now + 0.25 + this.rng.next() * 0.9;
    d.events.push({ k: 'creak', pos, load: Math.min(2, load), wood: MATERIALS[e.mat[i]!]!.sound === 'wood' });
    if (load > 1) d.puff(Puff.Slide, pos, 0.4, [0, -0.6, 0], e.mat[i]!, 0.02);
  }
}
