import { BLUE, RED } from '../shared/arts';
import { Flag } from '../shared/elements';
import type { Rng } from '../shared/rng';
import { clamp, damp, smoothstep, type Vec3 } from '../shared/vec';
import type { View } from './beam';
import { GROUPS, type Bodies, type Body } from './bodies';
import type { Destruction } from './destruction';

export interface Well {
  p: Vec3;
  v: Vec3;
  age: number;
  /** Length of the leash. */
  travelled: number;
  fuse: number;
  armed: boolean;
  r: number;
}
/** Bodies one well holds at full detail. */
const HOLDS = 130;

/**
 * Blue and Red. Blue is a point everything falls towards: loose things circle it, masonry near it
 * comes apart stone by stone and joins them, and in the end the whole ball is hurled away. Red is
 * the opposite: one push in one direction that takes a piece of the castle with it.
 */
export class Limitless {
  /** Elements and bodies around the well in this step. */
  private readonly near: { i: number; d: number }[] = [];
  held = 0;
  /** What circles the core does not collide with its like: the ball stays loose, and cheap. Seconds left. */
  private readonly captive = new Map<Body, number>();
  constructor(
    private readonly b: Bodies,
    private readonly d: Destruction,
    private readonly rng: Rng,
    private readonly ground: (x: number, z: number) => number,
  ) {}

  /** Set the leash to what the player aims at. */
  begin(s: Well, view: View): void {
    const { eye: e, dir: d } = view,
      h = this.d.vox.trace(e[0], e[1], e[2], d[0], d[1], d[2], BLUE.far);
    s.travelled = clamp(h < 0 ? BLUE.far * 0.55 : Math.min(h - 0.5, h * 0.86), BLUE.near, BLUE.far);
    s.r = BLUE.r;
    s.v = [d[0] * 20, d[1] * 20, d[2] * 20];
  }

  // ------------------------------------------------------------------ Blue
  pull(s: Well, view: View, dt: number): void {
    const { eye: e, dir: d } = view,
      goal: Vec3 = [e[0] + d[0] * s.travelled, e[1] + d[1] * s.travelled, e[2] + d[2] * s.travelled],
      crush = s.armed ? clamp(1 - (s.fuse - s.age) / BLUE.crush, 0, 1) : 0,
      power = smoothstep(0, BLUE.rise, s.age) * (1 + 1.5 * crush);
    goal[1] = Math.max(goal[1], this.ground(goal[0], goal[2]) + 1.7);
    // It swings on its leash: heavy, but it gets there.
    const k = damp(s.age < 0.6 ? 9 : 5, dt);
    for (let i = 0; i < 3; i++) {
      const to = clamp((goal[i]! - s.p[i]!) * 4.2, -24, 24);
      s.v[i]! += (to - s.v[i]!) * k;
      s.p[i]! += s.v[i]! * dt * (1 - crush);
    }
    s.p[1] = Math.max(s.p[1], this.ground(s.p[0], s.p[2]) + 1.1);
    if (!s.armed) this.rip(s, power);
    this.orbit(s, power, crush, dt);
  }

  /** Masonry around the well comes apart, nearest stones first. */
  private rip(s: Well, power: number): void {
    const { d, near } = this,
      p = s.p,
      room = this.held < HOLDS * d.load.detail(),
      r = 0.9 + (BLUE.rip - 0.9) * power;
    near.length = 0;
    d.grid.sphere(p[0], p[1], p[2], r, (i, l) => {
      if (d.structural[i]) near.push({ i, d: l });
    });
    if (!near.length) return;
    near.sort((x, y) => x.d - y.d);
    let n = Math.round(1 + 7 * power * d.load.detail()),
      soft = 5;
    for (const { i, d: l } of near) {
      if (n <= 0) break;
      const f = 1 - l / r;
      if (!this.rng.chance(0.12 + 0.8 * f * f)) continue;
      if (d.e.flags[i]! & Flag.Pane) {
        d.glass(i, this.towards(p, d.bodies.worldPos(i), 5));
        n--;
        continue;
      }
      if (d.e.flags[i]! & Flag.Explosive) {
        d.unbond(i);
        n--;
        continue;
      }
      if (l < 0.35 && !room) {
        d.crumble(i);
        n--;
      } else if (room && d.canSpawn(60) && f > 0.18) {
        d.release([i], this.towards(p, d.bodies.worldPos(i), 3 + 5 * f));
        n--;
      } else if (soft-- > 0) d.weaken(i, 0.1 + 0.2 * f);
    }
    d.detach();
  }
  private towards(p: Vec3, c: Vec3, s: number): Vec3 {
    const l = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) + 0.1;
    return [((p[0] - c[0]) / l) * s, ((p[1] - c[1]) / l) * s, ((p[2] - c[2]) / l) * s];
  }

  private capture(x: Body, dt: number): void {
    if (!this.captive.has(x)) for (const i of x.elems) this.b.col[i]?.setCollisionGroups(GROUPS.captive);
    this.captive.set(x, dt * 6);
  }
  /** Things that left the ball are solid again. */
  free(dt: number): void {
    for (const [x, t] of this.captive) {
      if (t > dt) {
        this.captive.set(x, t - dt);
        continue;
      }
      this.captive.delete(x);
      if (this.b.all.has(x)) this.b.regroup(x);
    }
  }
  clear(): void {
    this.held = 0;
    this.captive.clear();
  }

  /** Loose things fall in and circle the core in a ball that grows with what it holds. */
  private orbit(s: Well, power: number, crush: number, dt: number): void {
    const { d, b: B } = this,
      p = s.p,
      reach = BLUE.reach * Math.min(1, 0.35 + 0.65 * power),
      // The axis leans and turns, so the swirl never looks like a carousel.
      a = s.age * 0.9,
      A: Vec3 = [Math.sin(a) * 0.45, 0.86, Math.cos(a * 1.3) * 0.45],
      ball = 0.95 + Math.cbrt(Math.min(this.held, 160)) * 0.36;
    let wake = 9,
      eat = 1 + Math.round(clamp((this.held - HOLDS * d.load.detail()) / 14, 0, 12)),
      held = 0;
    for (const x of B.all) {
      const T = x.rb.translation(),
        c: Vec3 = [T.x - p[0], T.y - p[1], T.z - p[2]],
        l = Math.hypot(...c) + 1e-3;
      if (l > reach || x.held) continue;
      if (x.frozen && (l > reach * 0.72 || wake-- <= 0 || !d.rubble.wake(x))) continue;
      if (x.joint) {
        if (l < 5.5 * power) d.letGo(x);
        continue;
      }
      const f = (1 - l / reach) ** 0.8 * power;
      if (l < ball + 1.6) held++;
      if (l < ball + 0.9) this.capture(x, dt);
      if (l < 0.8 && eat > 0 && x.elems.length === 1 && x.mass < 420) {
        eat--;
        d.crumble(x.elems[0]!);
        continue;
      }
      // Compounds do not survive long in there.
      if (x.elems.length > 1 && l < ball + 2.2 && this.rng.chance(0.2))
        d.shake(x, x.elems[Math.floor(this.rng.next() * x.elems.length)]!, 0.5);
      const n: Vec3 = [c[0] / l, c[1] / l, c[2] / l],
        w: Vec3 = [A[1] * n[2] - A[2] * n[1], A[2] * n[0] - A[0] * n[2], A[0] * n[1] - A[1] * n[0]],
        // Every body has its own distance from the core.
        own = (((x.slot * 0.618) % 1) * 0.75 + 0.25) ** 0.5 * ball * (1 - 0.62 * crush),
        fall = clamp((own - l) * 3.6, -19, 7),
        spin = (l < ball + 1 ? 6.4 : 3.6) * (1 - 0.5 * crush),
        heavy = 1 / (1 + x.mass / 3800),
        k = damp((1.2 + 15 * f) * heavy, dt),
        v = x.rb.linvel();
      x.vx = v.x + (s.v[0] * (1 - crush) + n[0] * fall + w[0] * spin - v.x) * k;
      x.vy = v.y + (s.v[1] * (1 - crush) + n[1] * fall + w[1] * spin - v.y) * k + 9.81 * dt * Math.min(1, f * 1.6);
      x.vz = v.z + (s.v[2] * (1 - crush) + n[2] * fall + w[2] * spin - v.z) * k;
      x.rb.setLinvel({ x: x.vx, y: x.vy, z: x.vz }, true);
      x.calm = 0;
      if (l < ball + 1.2) x.shield = Math.max(x.shield, 0.04);
    }
    this.held = held;
  }

  /** Let go: the ball flies on along `dir` in one piece, more or less. */
  hurl(s: Well, dir: Vec3): number {
    let mass = 0;
    const ball = 1.6 + Math.cbrt(Math.min(this.held, 160)) * 0.36;
    this.held = 0;
    for (const x of this.b.all) {
      if (x.frozen || x.joint || x.held) continue;
      const T = x.rb.translation(),
        c: Vec3 = [T.x - s.p[0], T.y - s.p[1], T.z - s.p[2]],
        l = Math.hypot(...c) + 0.1;
      if (l > ball + 1) continue;
      mass += x.mass;
      const v = BLUE.hurl * (0.85 + 0.3 * this.rng.next()) * (l > ball ? 0.5 : 1);
      this.set(x, [dir[0] * v + (c[0] / l) * 1.6, dir[1] * v + (c[1] / l) * 1.6 + 1.5, dir[2] * v + (c[2] / l) * 1.6]);
      // Within the ball the stones still touch each other: what counts is what they hit.
      x.shield = 0.12;
      if (this.captive.has(x)) this.captive.set(x, 0.1 + 0.25 * this.rng.next());
    }
    return mass;
  }
  private set(x: Body, v: Vec3): void {
    x.vx = v[0];
    x.vy = v[1];
    x.vz = v[2];
    x.rb.setLinvel({ x: v[0], y: v[1], z: v[2] }, true);
  }

  // ------------------------------------------------------------------ Red
  /** One push from `p` along `dir`: a cone of masonry is knocked out and everything loose flies. */
  push(p: Vec3, dir: Vec3): void {
    const { d, rng, b: B } = this,
      hit: { i: number; d: number; f: number }[] = [],
      box = d.grid.box;
    d.grid.sphere(p[0] + dir[0] * 3.6, p[1] + dir[1] * 3.6, p[2] + dir[2] * 3.6, RED.cone * 0.72, (i) => {
      if (!d.structural[i]) return;
      const k = i * 6,
        c: Vec3 = [
          (box[k]! + box[k + 3]!) / 2 - p[0] + dir[0] * 1.6,
          (box[k + 1]! + box[k + 4]!) / 2 - p[1] + dir[1] * 1.6,
          (box[k + 2]! + box[k + 5]!) / 2 - p[2] + dir[2] * 1.6,
        ],
        l = Math.hypot(...c) + 0.01,
        cos = (c[0] * dir[0] + c[1] * dir[1] + c[2] * dir[2]) / l,
        f = smoothstep(0.7, 0.93, cos) * (1 - l / (RED.cone + 1.6));
      if (f > 0.03) hit.push({ i, d: l, f });
    });
    hit.sort((x, y) => x.d - y.d);
    let whole = Math.round(20 + 90 * d.load.detail()),
      split = Math.round(8 * d.load.detail());
    for (const { i, f } of hit) {
      if (d.e.body[i] === -1 || !d.structural[i]) continue;
      const c = d.bodies.worldPos(i),
        o: Vec3 = [c[0] - p[0], c[1] - p[1], c[2] - p[2]],
        l = Math.hypot(...o) + 0.2,
        s = (9 + 17 * f) * rng.range(0.75, 1.15),
        v: Vec3 = [
          (dir[0] * 0.86 + (o[0] / l) * 0.4) * s,
          (dir[1] * 0.86 + (o[1] / l) * 0.4 + 0.1) * s,
          (dir[2] * 0.86 + (o[2] / l) * 0.4) * s,
        ];
      if (d.e.flags[i]! & Flag.Pane) d.glass(i, v);
      else if (d.e.flags[i]! & Flag.Explosive) d.onExplosive(i, 0.1 + rng.next() * 0.2);
      else if (split > 0 && f > 0.45 && rng.chance(0.3)) {
        split--;
        d.shatter(i, p, 1.4, v);
      } else if (whole > 0 && f > 0.13 && d.canSpawn(230)) {
        whole--;
        d.release([i], v);
      } else if (f > 0.1) d.unbond(i);
      else d.weaken(i, 0.25 + 2 * f);
    }
    d.detach();
    let wake = 40;
    for (const x of [...B.all]) {
      const T = x.rb.translation(),
        o: Vec3 = [T.x - p[0], T.y - p[1], T.z - p[2]],
        l = Math.hypot(...o) + 0.2;
      if (l > RED.reach || x.held) continue;
      const cos = (o[0] * dir[0] + o[1] * dir[1] + o[2] * dir[2]) / l,
        f = (1 - l / RED.reach) * (0.35 + 0.65 * smoothstep(-0.2, 0.7, cos));
      if (x.frozen && (f < 0.2 || wake-- <= 0 || !d.rubble.wake(x))) continue;
      if (x.joint) {
        if (f > 0.25) d.letGo(x);
        continue;
      }
      const s = (30 * f) / (1 + x.mass / 6000),
        v = x.rb.linvel();
      this.set(x, [
        v.x + ((o[0] / l) * 0.7 + dir[0] * 0.6) * s,
        v.y + ((o[1] / l) * 0.7 + dir[1] * 0.6 + 0.16) * s,
        v.z + ((o[2] / l) * 0.7 + dir[2] * 0.6) * s,
      ]);
      x.rb.setAngvel({ x: rng.jitter(7 * f), y: rng.jitter(7 * f), z: rng.jitter(7 * f) }, true);
      x.shield = Math.max(x.shield, 0.06);
    }
  }
}
