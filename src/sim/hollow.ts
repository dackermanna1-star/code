import { Flag } from '../shared/elements';
import { hollowRadius, hollowSpeed } from '../shared/hollow';
import type { Rng } from '../shared/rng';
import { clamp, nearest, type Vec3 } from '../shared/vec';
import { terrainHeight } from '../world/terrain';
import type { Bodies, Body } from './bodies';
import type { Destruction } from './destruction';
import { Puff } from './protocol';

/** Where the sphere is on its way. */
export interface Orb {
  p: Vec3;
  /** Direction, not speed. */
  v: Vec3;
  age: number;
  travelled: number;
  /** Radius of what it erases right now. */
  r: number;
}
/** Outside of this box nothing is simulated. */
const EDGE = 47,
  ROOF = 32;

/**
 * The Hollow Purple: a sphere that leaves nothing where it has been. It does not break
 * masonry, it takes it away; what it only touches cracks, and whatever is loose nearby is
 * dragged along. The building then falls or stands by its own load paths.
 */
export class Hollow {
  constructor(
    private readonly b: Bodies,
    private readonly d: Destruction,
    private readonly rng: Rng,
  ) {}

  /** Move one step on. Returns false once it is too deep in the ground to go any further. */
  advance(o: Orb, dt: number): boolean {
    const from: Vec3 = [...o.p],
      l = Math.hypot(...o.v) || 1,
      s = hollowSpeed(o.age) * dt;
    for (let i = 0; i < 3; i++) {
      o.v[i]! /= l;
      o.p[i]! += o.v[i]! * s;
    }
    o.travelled += s;
    o.r = hollowRadius(o.travelled);
    if (!this.inside(o.p) && !this.inside(from)) return true;
    this.erase(from, o.p, o.r, o.v);
    this.drag(from, o.p, o.r, o.v, 1);
    return o.p[1] > terrainHeight(o.p[0], o.p[2]) - 2.1;
  }
  inside(p: Vec3): boolean {
    return Math.abs(p[0]) < EDGE && Math.abs(p[2]) < EDGE && p[1] < ROOF;
  }

  /** Falling into itself: everything loose rushes to the centre. */
  implode(o: Orb): void {
    this.erase(o.p, o.p, o.r, [0, 0, 0]);
    this.drag(o.p, o.p, o.r * 2.2, [0, 0, 0], 3.2);
  }

  /** Remove everything within `r` of the line from a to b. With `sear` the rim of the hole is left glowing. */
  erase(a: Vec3, b: Vec3, r: number, dir: Vec3, sear?: (i: number, f: number) => void): void {
    const { d, rng } = this,
      { e, load } = d,
      mid: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      half = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2,
      rim = 0.35 + r * 0.55,
      found: { i: number; near: number }[] = [];
    d.grid.sphere(mid[0], mid[1], mid[2], r + half + rim, (i, near) => found.push({ i, near }));
    let count = 0,
      mass = 0,
      mat = 0,
      breaks = Math.round(sear ? 1 + 2.5 * load.detail() : 3 + 11 * load.detail());
    const box = d.grid.box;
    for (const { i } of found) {
      if (e.body[i] === -1) continue;
      const k = i * 6,
        c: Vec3 = [(box[k]! + box[k + 3]!) / 2, (box[k + 1]! + box[k + 4]!) / 2, (box[k + 2]! + box[k + 5]!) / 2],
        q = nearest(a, b, c),
        // Distance from the path, so that a stone goes when the front touches it and not half a step later.
        ahead = Math.max(0, (c[0] - q[0]) * dir[0] + (c[1] - q[1]) * dir[1] + (c[2] - q[2]) * dir[2]),
        centre = Math.sqrt(Math.max(0, (c[0] - q[0]) ** 2 + (c[1] - q[1]) ** 2 + (c[2] - q[2]) ** 2 - ahead * ahead)),
        long = Math.max(box[k + 3]! - box[k]!, box[k + 4]! - box[k + 1]!, box[k + 5]! - box[k + 2]!) / 2 > r * 0.75,
        touch: Vec3 = [
          clamp(q[0], box[k]!, box[k + 3]!),
          clamp(q[1], box[k + 1]!, box[k + 4]!),
          clamp(q[2], box[k + 2]!, box[k + 5]!),
        ],
        near = Math.hypot(touch[0] - q[0], touch[1] - q[1], touch[2] - q[2]),
        frozen = this.b.bodyOf[i]?.frozen ?? false,
        out: Vec3 = [(c[0] - q[0]) / (centre + 0.1), (c[1] - q[1]) / (centre + 0.1), (c[2] - q[2]) / (centre + 0.1)];
      if (e.flags[i]! & Flag.Pane) {
        if (near < r + rim) d.glass(i, [out[0] * 5 + dir[0] * 4, out[1] * 5, out[2] * 5 + dir[2] * 4]);
        continue;
      }
      if (centre < r + 0.12 && near < r && (!long || frozen || breaks <= 0)) {
        count++;
        mass += this.b.mass[i]!;
        mat = e.mat[i]!;
        if (rng.chance(0.5)) d.puff(Puff.Crush, c, 0.4, [out[0] * 3, out[1] * 3, out[2] * 3], mat, 0.02, 2);
        d.remove(i);
      } else if (near < r) {
        // Cut through: what reaches out of the sphere splinters, the rest goes with the next step.
        if (e.flags[i]! & Flag.Explosive) d.onExplosive(i, 0.1 + rng.next() * 0.2);
        else if (frozen) d.remove(i);
        else if (breaks > 0) {
          breaks--;
          const s = 3 + rng.next() * 5;
          d.shatter(i, touch, 1.3, [out[0] * s + dir[0] * 4, out[1] * s + dir[1] * 4, out[2] * s + dir[2] * 4]);
        } else if (centre < r + 0.45) d.remove(i);
        else d.unbond(i);
      } else if (d.structural[i]) {
        const f = 1 - (near - r) / rim;
        if (f <= 0) continue;
        if (sear) {
          // A beam passes the same stone for many steps.
          sear(i, f);
          if (rng.chance(f * 0.05)) d.unbond(i);
          else if (rng.chance(0.25)) d.weaken(i, 0.05 + 0.2 * f);
        } else if (rng.chance(f * 0.3)) d.unbond(i);
        else d.weaken(i, 0.12 + 0.5 * f);
      } else if (frozen && near < r + 0.3) d.rubble.stir(this.b.bodyOf[i]!);
    }
    if (!sear) d.detach();
    if (count) d.events.push({ k: 'bore', pos: [...b], dir: [...dir], r, count, mass, mat, hot: !!sear });
  }

  /** Loose things vanish inside and are pulled along outside. */
  private drag(a: Vec3, b: Vec3, r: number, dir: Vec3, force: number): void {
    const reach = 3 + r * 3.2,
      B = this.b;
    for (const x of B.all) {
      if (x.frozen) continue;
      const T = x.rb.translation(),
        c: Vec3 = [T.x, T.y, T.z],
        q = nearest(a, b, c),
        l = Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]);
      if (l > reach + (x.elems.length > 1 ? 2 : 0)) continue;
      if (this.swallow(x, a, b, r) || x.held) continue;
      if (x.joint) {
        if (l < r + 1.2) this.d.letGo(x);
        continue;
      }
      if (l > reach) continue;
      // Towards the path, forward with it, and around it.
      const f = (1 - l / reach) ** 1.5 * force * (1 / (1 + x.mass / 900)),
        n: Vec3 = [(q[0] - c[0]) / (l + 0.2), (q[1] - c[1]) / (l + 0.2), (q[2] - c[2]) / (l + 0.2)],
        w: Vec3 = [dir[1] * n[2] - dir[2] * n[1], dir[2] * n[0] - dir[0] * n[2], dir[0] * n[1] - dir[1] * n[0]],
        v = x.rb.linvel(),
        u: Vec3 = [0, 0, 0];
      for (let i = 0; i < 3; i++) u[i] = (n[i]! * 2.6 + dir[i]! * 2.4 + w[i]! * 1.9) * f;
      u[1] += 0.9 * f;
      const s = Math.hypot(v.x + u[0], v.y + u[1], v.z + u[2]),
        k = s > 26 ? 26 / s : 1;
      x.vx = (v.x + u[0]) * k;
      x.vy = (v.y + u[1]) * k;
      x.vz = (v.z + u[2]) * k;
      x.rb.setLinvel({ x: x.vx, y: x.vy, z: x.vz }, true);
      x.shield = Math.max(x.shield, 0.05);
    }
  }
  /** Erase the parts of a body that lie inside. Returns true when nothing is left of it. */
  private swallow(x: Body, a: Vec3, b: Vec3, r: number): boolean {
    for (const i of [...x.elems]) {
      const c = this.b.worldPos(i),
        q = nearest(a, b, c);
      if (Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]) < r + 0.1) this.d.remove(i);
    }
    return !this.b.all.has(x);
  }
}
