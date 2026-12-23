import { lerp, clamp, type Vec3 } from '../shared/vec';
import { ground } from '../world/ground';
import type { Body } from './bodies';
import type { Destruction } from './destruction';

/** Bodies set in motion again per step when their support disappears. */
const WAKE = 45;

/**
 * Debris that has come to rest turns into static geometry, from the bottom of a heap
 * upwards, and starts moving again as soon as whatever carries it is gone.
 */
export class Rubble {
  /** Settled bodies that may have lost their support. */
  private readonly loose = new Set<Body>();

  constructor(private readonly d: Destruction) {}

  settle(b: Body): void {
    const { bodies, grid } = this.d;
    if (b.frozen || b.joint) return;
    bodies.freeze(b);
    if (b.frozen) for (const i of b.elems) grid.add(i);
  }
  /** Let settled rubble move again. Returns false when no more bodies can move. */
  wake(b: Body): boolean {
    if (!b.frozen) return true;
    const { bodies, grid } = this.d;
    if (!bodies.canThaw) return false;
    for (const i of b.elems) this.leave(i, true);
    for (const i of b.elems) grid.remove(i);
    this.loose.delete(b);
    return bodies.thaw(b);
  }
  /** Have a settled body check its footing during the next steps. */
  stir(b: Body): void {
    if (b.frozen) this.loose.add(b);
  }
  /** Element `i` gives up its place: everything settled that touches it, or lies on it, is stirred. */
  leave(i: number, onlyAbove: boolean): void {
    const { bodies, grid } = this.d,
      box = grid.box,
      own = bodies.bodyOf[i],
      middle = (box[i * 6 + 1]! + box[i * 6 + 4]!) / 2;
    grid.near(i, 0.06, (j) => {
      const b = bodies.bodyOf[j];
      if (b && b !== own && b.frozen && (!onlyAbove || box[j * 6 + 1]! > middle)) this.loose.add(b);
    });
  }
  /** The ground around a point changed. */
  dug(p: Vec3, r: number): void {
    this.d.grid.sphere(p[0], p[1], p[2], r, (i) => {
      const b = this.d.bodies.bodyOf[i];
      if (b?.frozen) this.loose.add(b);
    });
  }

  step(): void {
    if (!this.loose.size) return;
    let n = 0;
    for (const b of this.loose) {
      this.loose.delete(b);
      if (!this.d.bodies.all.has(b)) continue;
      if (!this.wake(b)) return;
      if (++n >= WAKE) return;
    }
  }

  /** Settle what is at rest and forget what nobody will miss. Called ten times a second. */
  tidy(dt: number, eye: Vec3): void {
    const { bodies: B, load } = this.d,
      busy = clamp(load.busy, 0, 1),
      rest = lerp(1.4, 0.3, busy),
      { abyss } = ground(),
      ready: { b: Body; y: number }[] = [];
    for (const b of B.all) {
      if (b.frozen) continue;
      const T = b.rb.translation();
      if (T.y < abyss || Math.abs(T.x) > 47 || Math.abs(T.z) > 47) {
        for (const i of [...b.elems]) this.d.remove(i);
        continue;
      }
      if (b.rb.isSleeping()) b.calm += dt;
      if (b.kind === 'debris' && !b.joint && b.calm > rest) ready.push({ b, y: T.y });
    }
    ready.sort((x, y) => x.y - y.y);
    for (const { b, y } of ready) if (this.supported(b, y)) this.settle(b);
    if (load.busy > 1.15) this.thin(eye);
    this.recycle(eye);
  }

  /** True when nothing that still moves lies below the body. */
  private supported(b: Body, y: number): boolean {
    const B = this.d.bodies;
    let ok = true;
    for (const i of b.elems) {
      const c = B.col[i];
      if (c)
        B.world.contactPairsWith(c, (o) => {
          if (!ok) return;
          const j = B.elemOf.get(o.handle),
            u = j === undefined ? null : B.bodyOf[j];
          if (u && u !== b && !u.frozen && u.rb.translation().y < y) ok = false;
        });
      if (!ok) return false;
    }
    return true;
  }

  /** Far too much is moving: small pieces in the distance become dust. */
  private thin(eye: Vec3): void {
    const B = this.d.bodies,
      c: { b: Body; s: number }[] = [];
    for (const b of B.active)
      if (b.kind === 'debris' && b.elems.length === 1 && b.mass < 30 && b.age > 0.5)
        c.push({ b, s: b.mass * this.nearness(b, eye) });
    c.sort((x, y) => x.s - y.s);
    for (const { b } of c.slice(0, 30)) this.d.crumble(b.elems[0]!);
  }
  /** Too many bodies in total: drop the smallest settled ones first, preferably far from the player. */
  private recycle(eye: Vec3): void {
    const { bodies: B, q } = this.d,
      over = B.all.size - q.maxBodies;
    if (over <= 0 && this.d.spare > 1500) return;
    const c: { b: Body; s: number }[] = [];
    for (const b of B.all) if (b.frozen && b.elems.length < 3) c.push({ b, s: b.mass * this.nearness(b, eye) });
    c.sort((x, y) => x.s - y.s);
    for (const { b } of c.slice(0, clamp(over, 12, 40))) for (const i of [...b.elems]) this.d.remove(i);
  }
  private nearness(b: Body, eye: Vec3): number {
    const T = b.rb.translation();
    return 1 + 40 / (4 + Math.hypot(T.x - eye[0], T.y - eye[1], T.z - eye[2]));
  }
}
