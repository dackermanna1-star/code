import { Flag, Shape } from '../shared/elements';
import { MATERIALS } from '../shared/materials';
import type { Rng } from '../shared/rng';
import { clamp, type Vec3 } from '../shared/vec';
import type { Body } from './bodies';
import type { Destruction } from './destruction';
import { Puff, type Shot } from './protocol';

const DT = 1 / 60,
  SOUND = 340,
  /** Milliseconds of breaking per step; what the front reached but time ran out for is done in the next. */
  SLICE = 7;

/** Free-air side-on overpressure in kPa at scaled distance Z (m/kg^1/3), Brode's fit. */
export function overpressure(Z: number): number {
  const z = Math.max(Z, 0.05),
    a = 0.975 / z + 1.455 / (z * z) + 5.85 / z ** 3 - 0.019;
  return 100 * (a < 10 ? Math.max(a, 0) : 6.7 / z ** 3 + 1);
}

interface Wave {
  p: Vec3;
  /** Cube root of the charge: the unit of distance in blast scaling. */
  w3: number;
  /** Direction of a shaped charge's jet. */
  dir: Vec3 | null;
  /** Gain from pressure that cannot escape. */
  conf: number;
  t: number;
  /** Radius of the front, now and at the end. */
  r: number;
  max: number;
  hits: { i: number; d: number }[];
  at: number;
  bodies: Set<Body>;
}

/** Explosions: a pressure front that travels at the speed of sound, breaking and throwing what it passes. */
export class Blasts {
  private readonly waves: Wave[] = [];

  constructor(
    private readonly d: Destruction,
    private readonly rng: Rng,
  ) {}

  /** Start an explosion. `dir` adds the jet of a shaped charge. */
  explode(p: Vec3, kg: number, dir: Vec3 | null, kind: Shot | 'keg', normal: Vec3, mat: number): void {
    const d = this.d,
      conf = this.confinement(p, normal),
      w3 = Math.cbrt(kg),
      max = Math.min(26, 12.5 * w3),
      ground = p[1] - d.ground(p[0], p[2]);
    const wave: Wave = { p, w3, dir, conf: 1 + 1.3 * conf, t: 0, r: 0, max, hits: [], at: 0, bodies: new Set() };
    d.grid.sphere(p[0], p[1], p[2], max, (i, r) => {
      if (d.structural[i] && (r < 4.2 * w3 || d.e.flags[i]! & Flag.Pane || MATERIALS[d.e.mat[i]!]!.pJoint < 200))
        wave.hits.push({ i, d: r });
    });
    wave.hits.sort((a, b) => a.d - b.d);
    this.waves.push(wave);
    d.events.push(
      { k: 'boom', pos: p, kg, kind, normal, mat, confined: conf, ground: ground < 1.2 },
      { k: 'scorch', pos: p, r: 1.25 * w3 + 0.4, amount: Math.min(1, 0.45 + kg * 0.06) },
    );
    if (ground < 0.9 && kg >= 1.5)
      d.events.push({
        k: 'crater',
        pos: [p[0], d.ground(p[0], p[2]), p[2]],
        r: 0.62 * w3,
        depth: 0.2 * w3 * (1 - ground / 0.9),
      });
    d.onBlast(p, kg, conf, kind);
    this.step(0);
  }

  /** Walls close by reflect and hold the pressure: 0 in the open, 1 in a small vault. */
  private confinement(p: Vec3, normal: Vec3): number {
    const N = 26,
      x = p[0] + normal[0] * 0.3,
      y = p[1] + normal[1] * 0.3,
      z = p[2] + normal[2] * 0.3;
    let hit = 0,
      near = 0;
    for (let k = 0; k < N; k++) {
      const dy = 1 - (2 * (k + 0.5)) / N,
        r = Math.sqrt(1 - dy * dy),
        a = k * 2.39996,
        t = this.d.vox.trace(x, y, z, r * Math.cos(a), dy, r * Math.sin(a), 9);
      if (t < 0) continue;
      hit++;
      near += 1 - t / 9;
    }
    return clamp((hit / N) * 0.6 + (near / N) * 0.7 - 0.35, 0, 1);
  }

  /** Pressure in kPa at a point `d` away from the charge, after the walls in between took their share. */
  private pressure(w: Wave, d: number, x: number, y: number, z: number, own: number): number {
    let P = overpressure(Math.max(d, 0.12) / w.w3) * w.conf;
    const dx = x - w.p[0],
      dy = y - w.p[1],
      dz = z - w.p[2],
      l = Math.hypot(dx, dy, dz) + 1e-6;
    if (l > 0.9) {
      const t = Math.max(0, this.d.vox.thickness(w.p[0], w.p[1], w.p[2], x, y, z) - own - 0.3);
      P *= Math.exp(-1.7 * t);
    }
    if (w.dir && l < 3.4) {
      const c = (dx * w.dir[0] + dy * w.dir[1] + dz * w.dir[2]) / l;
      if (c > 0.86) P = Math.max(P, 9000 * ((c - 0.86) / 0.14) * (1 - l / 3.4) + P);
    }
    return P;
  }
  /** Speed (m/s) an element would gain from the blast impulse. */
  private kick(w: Wave, d: number, i: number): number {
    const h = this.d.e.half,
      a = h[i * 3]!,
      b = h[i * 3 + 1]!,
      c = h[i * 3 + 2]!,
      area = 4 * Math.max(a * b, b * c, a * c),
      imp = (430 * w.w3 * w.conf) / (d / w.w3 + 0.18);
    return (2.4 * imp * area * 0.7) / this.d.bodies.mass[i]!;
  }

  step(dt: number): void {
    if (!this.waves.length) return;
    const end = performance.now() + SLICE;
    for (const w of this.waves) {
      w.t += dt;
      w.r = SOUND * (w.t + DT * 0.5);
      for (; w.at < w.hits.length && w.hits[w.at]!.d <= w.r; w.at++) {
        if ((w.at & 7) === 7 && performance.now() > end) break;
        const { i, d } = w.hits[w.at]!;
        if (this.d.structural[i]) this.strike(w, i, d);
      }
    }
    this.d.detach();
    for (const w of this.waves) this.push(w);
    for (let k = this.waves.length - 1; k >= 0; k--) {
      const w = this.waves[k]!;
      if (w.r > w.max && w.at >= w.hits.length) this.waves.splice(k, 1);
    }
  }

  /** The front reaches a part of the standing castle. */
  private strike(w: Wave, i: number, d: number): void {
    const { e, rng } = { e: this.d.e, rng: this.rng },
      o = i * 3,
      x = e.pos[o]!,
      y = e.pos[o + 1]!,
      z = e.pos[o + 2]!,
      m = MATERIALS[e.mat[i]!]!,
      own = Math.min(1.2, (e.half[o]! + e.half[o + 1]! + e.half[o + 2]!) / 3),
      P = this.pressure(w, d, x, y, z, own) * (0.7 + 0.6 * rng.next()),
      l = Math.hypot(x - w.p[0], y - w.p[1], z - w.p[2]) + 0.1,
      u: Vec3 = [(x - w.p[0]) / l, (y - w.p[1]) / l, (z - w.p[2]) / l],
      along = (s: number): Vec3 => [u[0] * s, u[1] * s, u[2] * s];
    if (e.flags[i]! & Flag.Pane) {
      const s = Math.min(14, P / 6);
      if (P > m.pBreak) this.d.glass(i, [u[0] * s, u[1] * 3, u[2] * s]);
    } else if (e.flags[i]! & Flag.Explosive && P > m.pBreak) this.d.onExplosive(i, 0.03 + d * 0.02);
    else if (P > m.pCrush) {
      const s = Math.min(18, 3 + P / 1500);
      if (rng.chance(0.55 * this.d.load.detail())) this.d.shatter(i, w.p, 3, along(s));
      else {
        const v = e.boxVolume(i);
        this.d.puff(Puff.Crush, [x, y, z], Math.cbrt(v), along(s), e.mat[i]!, v, 3);
        this.d.remove(i);
      }
    } else if (P > m.pBreak) this.d.shatter(i, w.p, 1 + (P / m.pBreak) * 0.5, along(Math.min(16, this.kick(w, d, i))));
    else if (P > m.pJoint) {
      const f = P / m.pJoint;
      if (rng.next() < (f - 1) * 0.55 + 0.12) this.d.unbond(i);
      else this.d.weaken(i, clamp((f - 0.6) * 0.5, 0.15, 0.9));
    } else if (P > m.pJoint * 0.3) this.d.weaken(i, (P / m.pJoint) * 0.28);
  }

  /** Throw everything loose that the front has reached. */
  private push(w: Wave): void {
    const reached = Math.min(w.r, w.max);
    for (const b of this.d.bodies.all) {
      if (w.bodies.has(b)) continue;
      const T = b.rb.translation(),
        l = Math.hypot(T.x - w.p[0], T.y - w.p[1], T.z - w.p[2]);
      if (l - (b.elems.length > 1 ? 3 : 0.6) > reached) continue;
      w.bodies.add(b);
      if (l > w.max || (b.frozen && !this.stirs(w, b, l, T))) continue;
      this.shove(w, b);
    }
  }
  /** Whether settled rubble would really move. */
  private stirs(w: Wave, b: Body, l: number, T: { x: number; y: number; z: number }): boolean {
    if (l > 3.2 * w.w3) return false;
    const P = this.pressure(w, Math.max(0.1, l - 0.3), T.x, T.y, T.z, 0.3),
      free = P / Math.max(1, overpressure(l / w.w3) * w.conf);
    return this.kick(w, Math.max(0.1, l), b.elems[0]!) * Math.min(1, Math.sqrt(free)) > 0.9;
  }

  private shove(w: Wave, b: Body): void {
    const d = this.d,
      B = d.bodies,
      e = d.e,
      kill: [number, number, Vec3][] = [];
    let any = false;
    if (!d.rubble.wake(b)) return;
    for (const i of b.elems) {
      const p = B.worldPos(i),
        dx = p[0] - w.p[0],
        dy = p[1] - w.p[1],
        dz = p[2] - w.p[2],
        l = Math.hypot(dx, dy, dz) + 0.05,
        own = Math.min(e.half[i * 3]!, e.half[i * 3 + 1]!, e.half[i * 3 + 2]!),
        r = Math.max(0.1, l - own),
        P = this.pressure(w, r, p[0], p[1], p[2], 0),
        m = MATERIALS[e.mat[i]!]!;
      if (P < 1.5) continue;
      any = true;
      const free = P / Math.max(1, overpressure(r / w.w3) * w.conf),
        s = Math.min(26, this.kick(w, r, i)) * Math.min(1, Math.sqrt(free)),
        u: Vec3 = [(dx / l) * s, (dy / l) * s + Math.min(3, s * 0.22), (dz / l) * s],
        j = B.mass[i]!;
      if (b.joint && P > 60) d.letGo(b);
      b.rb.applyImpulseAtPoint({ x: u[0] * j, y: u[1] * j, z: u[2] * j }, { x: p[0], y: p[1], z: p[2] }, true);
      d.blacken(i, 255 * clamp(1.25 - l / (1.6 * w.w3), 0, 0.9));
      if (e.flags[i]! & Flag.Explosive) {
        if (P > m.pBreak) d.onExplosive(i, 0.04 + l * 0.02);
      } else if (P > m.pBreak && m.fracture !== 'none' && e.shape[i] !== Shape.Frag && e.shape[i] !== Shape.Piece)
        kill.push([i, 1 + (P / m.pBreak) * 0.4, u]);
      else if (P > m.pJoint && b.elems.length > 1) d.shake(b, i, P / m.pJoint - 0.6);
    }
    if (!any) return;
    this.limit(b);
    for (const [i, f, u] of kill) d.shatter(i, w.p, f, [u[0] * 0.15, u[1] * 0.15, u[2] * 0.15]);
  }
  /** Keep thrown bodies at speeds the solver can handle, and remember the kick so it is not taken for an impact. */
  private limit(b: Body): void {
    const v = b.rb.linvel(),
      t = b.rb.angvel(),
      spin = Math.hypot(t.x, t.y, t.z),
      speed = Math.hypot(v.x, v.y, v.z),
      k = speed > 30 ? 30 / speed : 1;
    if (spin > 22) b.rb.setAngvel({ x: (t.x * 22) / spin, y: (t.y * 22) / spin, z: (t.z * 22) / spin }, true);
    if (k < 1) b.rb.setLinvel({ x: v.x * k, y: v.y * k, z: v.z * k }, true);
    b.vx = v.x * k;
    b.vy = v.y * k;
    b.vz = v.z * k;
    b.shield = Math.max(b.shield, 0.05);
  }
}
