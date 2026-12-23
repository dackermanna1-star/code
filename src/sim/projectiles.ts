import { Flag } from '../shared/elements';
import { Mat } from '../shared/materials';
import type { Rng } from '../shared/rng';
import { HOLLOW, hollowRadius } from '../shared/hollow';
import { clamp, nearest, qconj, qmul, qnorm, qrotv, type Quat, type Vec3 } from '../shared/vec';
import { terrainHeight } from '../world/terrain';
import { GROUPS, RAPIER, type Bodies } from './bodies';
import type { Destruction } from './destruction';
import { Hollow } from './hollow';
import { PROJ, SHOTS, type Shot, type SimEvent } from './protocol';

/** Net explosive mass in kg of TNT. The castle is large, so charges are generous. */
export const CHARGE: Record<Shot, number> = { rocket: 6, shell: 3, frag: 2.2, sticky: 13, purple: 46 };
const G = 9.81;

interface Shell {
  id: number;
  kind: Shot;
  p: Vec3;
  v: Vec3;
  q: Quat;
  age: number;
  fuse: number;
  travelled: number;
  rb: RAPIER.RigidBody | null;
  col: RAPIER.Collider | null;
  /** Stuck to this element (and its body). */
  elem: number;
  local: Vec3;
  lq: Quat;
  normal: Vec3;
  mat: number;
  armed: boolean;
  dead: boolean;
  /** Radius of a Hollow Purple, and where the ground was last cut. */
  r: number;
  cut: Vec3;
}
interface Hit {
  p: Vec3;
  n: Vec3;
  elem: number;
  mat: number;
  t: number;
}

/** Quaternion turning -Z towards a direction. */
export function aim(d: Vec3): Quat {
  const l = Math.hypot(d[0], d[1], d[2]) || 1,
    x = d[0] / l,
    y = d[1] / l,
    z = d[2] / l;
  if (z > 0.99999) return [0, 1, 0, 0];
  return qnorm([y, -x, 0, 1 - z]);
}
/** Quaternion turning +Y towards a normal. */
function stand(n: Vec3): Quat {
  return n[1] < -0.9999 ? [1, 0, 0, 0] : qnorm([n[2], 0, -n[0], 1 + n[1]]);
}

/** Radius of a Hollow Purple as the picture needs it: negative while it falls into itself. */
const size = (s: Shell): number =>
  s.armed ? -s.r * (0.1 + 0.9 * clamp((s.fuse - s.age) / HOLLOW.implode, 0, 1) ** 1.6) : s.r;

export class Projectiles {
  list: Shell[] = [];
  events: SimEvent[] = [];
  private id = 0;
  private queue: { s: Shell; t: number }[] = [];
  private readonly hollow: Hollow;
  constructor(
    private readonly b: Bodies,
    private readonly d: Destruction,
    private readonly rng: Rng,
    private readonly ground: (x: number, z: number) => number,
    private readonly ignore: () => RAPIER.Collider | undefined,
  ) {
    this.hollow = new Hollow(b, d, rng);
  }

  fire(kind: Shot, pos: Vec3, vel: Vec3, fuse: number): void {
    const s: Shell = {
      id: ++this.id,
      kind,
      p: [...pos],
      v: [...vel],
      q: aim(vel),
      age: 0,
      fuse,
      travelled: 0,
      rb: null,
      col: null,
      elem: -1,
      local: [0, 0, 0],
      lq: [0, 0, 0, 1],
      normal: [0, 1, 0],
      mat: Mat.Earth,
      armed: false,
      dead: false,
      r: hollowRadius(0),
      cut: [...pos],
    };
    if (kind === 'frag') this.solidify(s, 0.4);
    this.list.push(s);
    if (this.list.length > 40) {
      const old = this.list.find((x) => x.kind === 'sticky');
      if (old) this.remove(old);
    }
  }
  /** Hand the projectile to the rigid-body solver. */
  private solidify(s: Shell, bounce: number): void {
    const w = this.b.world,
      d = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(s.p[0], s.p[1], s.p[2])
        .setLinvel(s.v[0], s.v[1], s.v[2])
        .setAngvel({ x: this.rng.jitter(9), y: this.rng.jitter(6), z: this.rng.jitter(9) })
        .setCcdEnabled(true)
        .setAngularDamping(1.6)
        .setLinearDamping(0.05);
    s.rb = w.createRigidBody(d);
    s.elem = -1;
    const c =
      s.kind === 'sticky' ? RAPIER.ColliderDesc.cylinder(0.03, 0.055) : RAPIER.ColliderDesc.capsule(0.014, 0.034);
    s.col = w.createCollider(
      c
        .setMass(s.kind === 'sticky' ? 1.1 : 0.4)
        .setRestitution(bounce)
        .setFriction(0.75)
        .setCollisionGroups(GROUPS.shot),
      s.rb,
    );
  }
  private liquefy(s: Shell): void {
    if (s.rb) this.b.world.removeRigidBody(s.rb);
    s.rb = null;
    s.col = null;
  }
  private remove(s: Shell): void {
    this.liquefy(s);
    s.dead = true;
  }

  /** First thing on the segment p..p+d. Glass gives way and does not stop projectiles. */
  private sweep(p: Vec3, d: Vec3, glass: boolean): Hit | null {
    const l = Math.hypot(d[0], d[1], d[2]);
    if (l < 1e-6) return null;
    const ray = new RAPIER.Ray({ x: p[0], y: p[1], z: p[2] }, { x: d[0] / l, y: d[1] / l, z: d[2] / l }),
      panes: number[] = [];
    const h = this.b.world.castRayAndGetNormal(
      ray,
      l,
      true,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
      GROUPS.rayAll,
      this.ignore(),
      undefined,
      glass
        ? (c) => {
            const i = this.b.elemOf.get(c.handle);
            if (i === undefined || !(this.d.e.flags[i]! & Flag.Pane)) return true;
            panes.push(i);
            return false;
          }
        : undefined,
    );
    const stop = h ? h.timeOfImpact : l;
    for (const i of panes) {
      const q = this.b.worldPos(i),
        r = Math.max(this.d.e.half[i * 3]!, this.d.e.half[i * 3 + 1]!),
        t = ((q[0] - p[0]) * d[0] + (q[1] - p[1]) * d[1] + (q[2] - p[2]) * d[2]) / l;
      if (
        t < stop + 0.05 &&
        Math.hypot(p[0] + (d[0] / l) * t - q[0], p[1] + (d[1] / l) * t - q[1], p[2] + (d[2] / l) * t - q[2]) < r * 1.5
      )
        this.d.glass(i, [(d[0] / l) * 5, (d[1] / l) * 5, (d[2] / l) * 5]);
    }
    let best: Hit | null = null;
    if (h) {
      const i = this.b.elemOf.get(h.collider.handle);
      best = {
        p: [p[0] + (d[0] / l) * h.timeOfImpact, p[1] + (d[1] / l) * h.timeOfImpact, p[2] + (d[2] / l) * h.timeOfImpact],
        n: [h.normal.x, h.normal.y, h.normal.z],
        elem: i ?? -1,
        mat: i === undefined ? Mat.Earth : this.d.e.mat[i]!,
        t: h.timeOfImpact,
      };
    }
    return best;
  }

  private burst(s: Shell, p: Vec3, n: Vec3, mat: number, jet: Vec3 | null): void {
    this.remove(s);
    this.d.blasts.explode(
      [p[0] + n[0] * 0.07, p[1] + n[1] * 0.07, p[2] + n[2] * 0.07],
      CHARGE[s.kind],
      jet,
      s.kind,
      n,
      mat,
    );
  }

  detonate(): void {
    let t = 0;
    for (const s of this.list)
      if (s.kind === 'sticky' && s.armed && !this.queue.some((q) => q.s === s)) {
        this.queue.push({ s, t });
        t += 0.07 + this.rng.next() * 0.05;
      }
  }
  get charges(): number {
    let n = 0;
    for (const s of this.list) if (s.kind === 'sticky') n++;
    return n;
  }

  step(dt: number): void {
    for (const q of this.queue) q.t -= dt;
    for (const q of this.queue.filter((x) => x.t <= 0)) {
      if (!q.s.dead) {
        const n = q.s.elem >= 0 || q.s.armed ? q.s.normal : ([0, 1, 0] as Vec3);
        this.burst(q.s, q.s.p, n, q.s.mat, null);
      }
    }
    this.queue = this.queue.filter((x) => x.t > 0 && !x.s.dead);
    for (const s of [...this.list]) {
      if (s.dead) continue;
      s.age += dt;
      if (s.kind === 'purple') {
        this.erase(s, dt);
        continue;
      }
      const v = s.v,
        p = s.p;
      if (s.rb) {
        // Tumbling body: watch for bounces and the fuse.
        const t = s.rb.translation(),
          r = s.rb.rotation(),
          nv = s.rb.linvel(),
          dv = Math.hypot(nv.x - v[0], nv.y - v[1] + G * dt, nv.z - v[2]);
        if (dv > 0.9 && s.age > 0.05)
          this.events.push({ k: 'bounce', pos: [t.x, t.y, t.z], speed: dv, mat: this.contactMat(s), shot: s.kind });
        s.p = [t.x, t.y, t.z];
        s.v = [nv.x, nv.y, nv.z];
        s.q = [r.x, r.y, r.z, r.w];
        if (dv < 0.5) this.sweep(s.p, [nv.x * dt * 2, nv.y * dt * 2, nv.z * dt * 2], true);
        const g = this.ground(t.x, t.z);
        if (t.y < g - 0.4) {
          s.rb.setTranslation({ x: t.x, y: g + 0.1, z: t.z }, true);
          s.rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        }
        if (s.age > s.fuse) {
          this.burst(s, s.p, [0, 1, 0], this.contactMat(s), null);
          continue;
        }
        if (s.kind === 'sticky') {
          s.armed = true;
          s.normal = qrotv(s.q, [0, 1, 0]);
          if (dv > 0.4 && s.age > 0.08) this.restick(s);
        }
        continue;
      }
      if (s.elem >= 0) {
        this.follow(s);
        continue;
      }
      if (s.armed && s.kind === 'sticky') continue; // on bare ground
      // Free flight.
      const sp = Math.hypot(v[0], v[1], v[2]);
      let ax = 0,
        ay = -G,
        az = 0;
      if (s.kind === 'rocket') {
        const on = s.age > 0.06 && sp < 185 ? 210 : 0;
        ax += (v[0] / sp) * on;
        ay = -G * 0.55 + (v[1] / sp) * on;
        az += (v[2] / sp) * on;
      } else {
        const k = s.kind === 'shell' ? 0.0016 : 0.004;
        ax -= v[0] * sp * k;
        ay -= v[1] * sp * k;
        az -= v[2] * sp * k;
      }
      const d: Vec3 = [v[0] * dt + ax * dt * dt * 0.5, v[1] * dt + ay * dt * dt * 0.5, v[2] * dt + az * dt * dt * 0.5],
        len = Math.hypot(...d),
        h = this.sweep(p, d, true);
      s.travelled += h ? h.t : len;
      v[0] += ax * dt;
      v[1] += ay * dt;
      v[2] += az * dt;
      if (h) {
        this.strike(s, h, sp);
        continue;
      }
      p[0] += d[0];
      p[1] += d[1];
      p[2] += d[2];
      if (s.kind === 'sticky') {
        const w = s.age * 9;
        s.q = qmul(aim(v), qmul([Math.sin(w / 2), 0, 0, Math.cos(w / 2)], [0, 0, 0, 1]));
      } else {
        const w = s.age * (s.kind === 'rocket' ? 14 : 60);
        s.q = qmul(aim(v), [0, 0, Math.sin(w / 2), Math.cos(w / 2)]);
      }
      if (s.age > 6 || Math.abs(p[0]) > 190 || Math.abs(p[2]) > 190 || p[1] > 160) {
        this.remove(s);
        continue;
      }
      const g = this.ground(p[0], p[2]);
      if (p[1] < g) this.strike(s, { p: [p[0], g, p[2]], n: [0, 1, 0], elem: -1, mat: Mat.Earth, t: 0 }, sp);
    }
    this.list = this.list.filter((s) => !s.dead);
  }

  /** Let every Hollow Purple in flight fall into itself. */
  implode(): void {
    for (const s of this.list) if (s.kind === 'purple' && !s.armed && s.age > 0.15) this.fold(s);
  }
  private fold(s: Shell): void {
    s.armed = true;
    s.fuse = s.age + HOLLOW.implode;
  }
  /** One step of a Hollow Purple: straight on through everything, or inwards once it was told to end. */
  private erase(s: Shell, dt: number): void {
    const p = s.p;
    if (s.armed) {
      this.hollow.implode(s);
      if (s.age < s.fuse) return;
      const g = terrainHeight(p[0], p[2]);
      this.burst(s, [p[0], Math.max(p[1], g + 0.2), p[2]], [0, 0, 0], p[1] < g + 1.5 ? Mat.Earth : Mat.Limestone, null);
      return;
    }
    const on = this.hollow.advance(s, dt),
      far = !this.hollow.inside(p);
    if (!far) this.carve(s, 1.6);
    if (!on && !far) {
      this.carve(s, 0);
      this.fold(s);
    } else if (far && (s.travelled > HOLLOW.range || p[1] < terrainHeight(p[0], p[2]))) {
      // Beyond the castle there is only the flash to see and the thunder to hear.
      this.remove(s);
      this.events.push({
        k: 'boom',
        pos: [...p],
        kg: 900,
        kind: 'purple',
        normal: [0, 1, 0],
        mat: Mat.Earth,
        confined: 0,
        ground: p[1] < terrainHeight(p[0], p[2]) + 4,
      });
    }
  }
  /** Take the ground away that the sphere went through, every `gap` metres. */
  private carve(s: Shell, gap: number): void {
    const { p, cut, r } = s;
    if (Math.hypot(p[0] - cut[0], p[1] - cut[1], p[2] - cut[2]) < gap) return;
    if (p[1] - r < this.ground(p[0], p[2]) || cut[1] - r < this.ground(cut[0], cut[2]))
      this.events.push({ k: 'cut', pos: cut, to: [...p], r });
    s.cut = [...p];
  }
  /** Whether a Hollow Purple went through a point during this step. */
  swallowed(q: Vec3, dt: number): Vec3 | null {
    for (const s of this.list) {
      if (s.kind !== 'purple' || s.travelled < 5) continue;
      const k = 60 * dt,
        from: Vec3 = [s.p[0] - s.v[0] * k, s.p[1] - s.v[1] * k, s.p[2] - s.v[2] * k],
        n = nearest(from, s.p, q);
      if (Math.hypot(q[0] - n[0], q[1] - n[1], q[2] - n[2]) < s.r + 0.3) return n;
    }
    return null;
  }
  /** Path of every Hollow Purple during the last step, for cloth. */
  *paths(): Generator<{ p: Vec3; v: Vec3; r: number }> {
    for (const s of this.list) if (s.kind === 'purple' && this.hollow.inside(s.p)) yield s;
  }

  private strike(s: Shell, h: Hit, speed: number): void {
    const dir: Vec3 = [s.v[0] / speed, s.v[1] / speed, s.v[2] / speed];
    if (s.kind === 'rocket') {
      s.v = [dir[0], dir[1], dir[2]];
      this.burst(s, h.p, h.n, h.mat, dir);
      return;
    }
    if (s.kind === 'shell') {
      if (s.travelled > 3.2) {
        this.burst(s, h.p, h.n, h.mat, null);
        return;
      }
      // Not armed yet: bounces off, goes up on the self-destruct.
      const k = s.v[0] * h.n[0] + s.v[1] * h.n[1] + s.v[2] * h.n[2];
      s.p = [h.p[0] + h.n[0] * 0.06, h.p[1] + h.n[1] * 0.06, h.p[2] + h.n[2] * 0.06];
      s.v = [
        (s.v[0] - 1.4 * k * h.n[0]) * 0.12,
        (s.v[1] - 1.4 * k * h.n[1]) * 0.12 + 1,
        (s.v[2] - 1.4 * k * h.n[2]) * 0.12,
      ];
      s.age = 0;
      s.fuse = 1.3;
      this.solidify(s, 0.35);
      this.events.push({ k: 'bounce', pos: h.p, speed: 9, mat: h.mat, shot: s.kind });
      return;
    }
    this.attach(s, h);
  }
  private attach(s: Shell, h: Hit): void {
    this.liquefy(s);
    s.normal = h.n;
    s.mat = h.mat;
    s.p = [h.p[0] + h.n[0] * 0.028, h.p[1] + h.n[1] * 0.028, h.p[2] + h.n[2] * 0.028];
    const a = this.rng.next() * 6.28;
    s.q = qmul(stand(h.n), [0, Math.sin(a / 2), 0, Math.cos(a / 2)]);
    s.v = [0, 0, 0];
    s.elem = h.elem;
    if (h.elem >= 0) {
      const { p, q } = this.b.worldPose(h.elem),
        inv = qconj(q);
      s.local = qrotv(inv, [s.p[0] - p[0], s.p[1] - p[1], s.p[2] - p[2]]);
      s.lq = qmul(inv, s.q);
    }
    if (!s.armed) this.events.push({ k: 'stick', id: s.id, pos: s.p, mat: h.mat });
    s.armed = true;
  }
  private follow(s: Shell): void {
    if (this.d.e.body[s.elem] === -1) {
      this.solidify(s, 0.1);
      s.age = 0;
      s.fuse = 1e9;
      return;
    }
    const { p, q } = this.b.worldPose(s.elem),
      r = qrotv(q, s.local);
    s.p = [p[0] + r[0], p[1] + r[1], p[2] + r[2]];
    s.q = qmul(q, s.lq);
    s.normal = qrotv(s.q, [0, 1, 0]);
  }
  /** A charge that was knocked loose sticks to the next thing it touches. */
  private restick(s: Shell): void {
    for (const d of [
      [0, -0.14, 0],
      [0.14, 0, 0],
      [-0.14, 0, 0],
      [0, 0, 0.14],
      [0, 0, -0.14],
      [0, 0.14, 0],
    ] as Vec3[]) {
      const h = this.sweep(s.p, d, false);
      if (h) {
        this.attach(s, h);
        return;
      }
    }
  }
  private contactMat(s: Shell): number {
    let m: number = Mat.Earth;
    if (s.col)
      this.b.world.contactPairsWith(s.col, (c) => {
        const i = this.b.elemOf.get(c.handle);
        if (i !== undefined) m = this.d.e.mat[i]!;
      });
    return m;
  }
  /** Loose grenades get thrown about by other explosions. */
  blast(p: Vec3, kg: number): void {
    for (const s of this.list) {
      const d: Vec3 = [s.p[0] - p[0], s.p[1] - p[1], s.p[2] - p[2]],
        l = Math.hypot(...d) + 0.1,
        z = l / Math.cbrt(kg);
      if (z > 5) continue;
      if (s.kind === 'sticky' && z < 0.75 && !this.queue.some((q) => q.s === s)) {
        this.queue.push({ s, t: 0.03 + l * 0.01 });
        continue;
      }
      if (s.rb) {
        const k = clamp(9 / z, 0, 16);
        s.rb.setLinvel(
          { x: s.v[0] + (d[0] / l) * k, y: s.v[1] + (d[1] / l) * k + 2, z: s.v[2] + (d[2] / l) * k },
          true,
        );
      }
    }
  }
  clear(): void {
    for (const s of this.list) this.remove(s);
    this.list = [];
    this.queue = [];
  }
  write(): Float32Array {
    const f = new Float32Array(this.list.length * PROJ);
    this.list.forEach((s, i) => {
      f.set(
        [
          s.id,
          SHOTS.indexOf(s.kind),
          s.p[0],
          s.p[1],
          s.p[2],
          s.q[0],
          s.q[1],
          s.q[2],
          s.q[3],
          s.age,
          s.kind === 'purple' ? size(s) : s.armed ? 2 : s.rb ? 1 : 0,
        ],
        i * PROJ,
      );
    });
    return f;
  }
}
