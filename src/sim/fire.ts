import { Flag, Shape } from '../shared/elements';
import { MATERIALS } from '../shared/materials';
import type { Rng } from '../shared/rng';
import { clamp, type Vec3 } from '../shared/vec';
import type { Bodies } from './bodies';
import type { Destruction } from './destruction';
import { FIRE, Puff, type SimEvent } from './protocol';

const AMBIENT = 18,
  TICK = 0.1,
  CELL = 1.1;

/**
 * Fire spreads by heating: every burning part warms its neighbours, more so above it, and
 * whatever passes its ignition temperature joins in. Burning eats fuel, chars the surface
 * and weakens joints until floors and roofs give way.
 */
export class Fire {
  private readonly temp: Float32Array;
  private readonly fuel: Float32Array;
  readonly burning = new Map<number, number>();
  private timer = 0;
  private readonly hot = new Set<number>();
  events: SimEvent[] = [];
  private readonly loose = new Map<number, number[]>();
  max = 300;
  /** Flames that existed before any damage: torches, braziers, hearths. */
  sources: { elem: number; power: number; home: Vec3; moved: number }[] = [];
  /** Flames on cloth, supplied by the cloth simulation. */
  extra: { p: Vec3; s: number }[] = [];

  constructor(
    private readonly b: Bodies,
    private readonly d: Destruction,
    private readonly rng: Rng,
  ) {
    const n = d.e.cap;
    this.temp = new Float32Array(n).fill(AMBIENT);
    this.fuel = new Float32Array(n).fill(1);
  }
  reset(i: number): void {
    this.burning.delete(i);
    this.hot.delete(i);
    this.temp[i] = AMBIENT;
    this.fuel[i] = 1;
  }
  private burnable(i: number): boolean {
    return MATERIALS[this.d.e.mat[i]!]!.burn > 0 && this.fuel[i]! > 0;
  }
  private inherit(i: number): void {
    this.fuel[i] = 1 - this.d.burn[i]! / 255;
  }

  heat(i: number, dT: number): void {
    if (!this.burnable(i)) return;
    const t = (this.temp[i] = Math.min(900, this.temp[i]! + dT));
    this.hot.add(i);
    if (t > MATERIALS[this.d.e.mat[i]!]!.ignite && !this.burning.has(i) && this.burning.size < this.max) this.ignite(i);
  }
  /** Stone and metal take on a glow that fades over the next seconds; what burns is set alight. */
  sear(i: number, f: number): void {
    this.heat(i, 90 * f * this.rng.next());
    // One pass is enough to make it glow; staying makes it white.
    const g = Math.min(255, Math.max(this.d.heat[i]! + 70 * f, 235 * Math.sqrt(f)));
    if (g < this.d.heat[i]! + 1) return;
    this.d.heat[i] = Math.max(this.d.heat[i]!, g);
    this.d.look.add(i);
    this.hot.add(i);
  }
  ignite(i: number): void {
    if (!this.burnable(i) || this.burning.has(i)) return;
    if (this.d.burn[i]!) this.inherit(i);
    if (this.d.e.flags[i]! & Flag.Explosive) {
      this.d.onExplosive(i, 2.2 + this.rng.next() * 2.5);
    }
    this.burning.set(i, 0.05);
    this.temp[i] = Math.max(this.temp[i]!, MATERIALS[this.d.e.mat[i]!]!.ignite + 40);
    this.events.push({ k: 'ignite', pos: this.b.worldPos(i) });
  }

  private rehash(): void {
    this.loose.clear();
    for (const b of this.b.all)
      for (const i of b.elems) {
        if (!this.burnable(i)) continue;
        const p = this.b.worldPos(i),
          k = this.key(p[0], p[1], p[2]),
          c = this.loose.get(k);
        if (c) c.push(i);
        else this.loose.set(k, [i]);
      }
  }
  private key(x: number, y: number, z: number): number {
    return (Math.floor(x / CELL) + 512) * 1048576 + (Math.floor(y / CELL) + 512) * 1024 + (Math.floor(z / CELL) + 512);
  }
  /** Visit burnable parts near a point with the distance to them. */
  private near(p: Vec3, r: number, f: (i: number, d: number, dy: number) => void): void {
    const e = this.d.e,
      x = p[0],
      y = p[1],
      z = p[2];
    this.d.grid.sphere(x, y, z, r, (i, d) => {
      if (this.d.structural[i] && this.burnable(i)) f(i, d, e.pos[i * 3 + 1]! - y);
    });
    for (let k = Math.floor((z - r) / CELL); k <= Math.floor((z + r) / CELL); k++)
      for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j++)
        for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) {
          const c = this.loose.get((i + 512) * 1048576 + (j + 512) * 1024 + (k + 512));
          if (!c) continue;
          for (const m of c) {
            if (e.body[m] === -1) continue;
            const q = this.b.worldPos(m),
              h = e.half,
              own = Math.min(h[m * 3]!, h[m * 3 + 1]!, h[m * 3 + 2]!) + 0.1,
              d = Math.max(0, Math.hypot(q[0] - x, q[1] - y, q[2] - z) - own);
            if (d < r) f(m, d, q[1] - y);
          }
        }
  }

  /** Flash of an explosion: thin and dry things catch fire. */
  blast(p: Vec3, kg: number): void {
    const r = 2.5 * Math.cbrt(kg);
    this.rehash();
    this.near(p, r, (i, d) => {
      const q = this.b.worldPos(i);
      if (d > 0.9 && this.d.vox.thickness(p[0], p[1], p[2], q[0], q[1], q[2]) > 0.7) return;
      const h = this.d.e.half,
        thin = clamp(0.09 / Math.min(h[i * 3]!, h[i * 3 + 1]!, h[i * 3 + 2]!), 0.35, 1.6);
      this.heat(i, 620 * (1 - d / r) ** 1.4 * thin * (0.35 + this.rng.next()));
    });
  }

  step(dt: number): void {
    this.timer += dt;
    if (this.timer < TICK) return;
    const t = this.timer;
    this.timer = 0;
    for (const s of this.sources) {
      if (this.d.e.body[s.elem] === -1) continue;
      // A lamp that fell over keeps burning for a while and lights what it touches.
      const p = this.b.worldPos(s.elem);
      if (s.moved < 0 && Math.hypot(p[0] - s.home[0], p[1] - s.home[1], p[2] - s.home[2]) > 0.45) s.moved = 0;
      if (s.moved >= 0 && s.moved < 30) {
        if (s.moved === 0 && !this.burning.size) this.rehash();
        s.moved += t;
        this.near([p[0], p[1] + 0.1, p[2]], 0.55, (i, d) => this.heat(i, s.power * t * (1 - d / 0.6)));
      }
    }
    for (const x of this.extra) this.near(x.p, 0.7, (i, d) => this.heat(i, 130 * x.s * t * (1 - d / 0.75)));
    if (!this.burning.size && !this.hot.size) return;
    if (this.burning.size) this.rehash();
    const e = this.d.e;
    for (const [i, s0] of [...this.burning]) {
      if (e.body[i] === -1) {
        this.reset(i);
        continue;
      }
      const m = MATERIALS[e.mat[i]!]!,
        h = e.half,
        thin = Math.min(h[i * 3]!, h[i * 3 + 1]!, h[i * 3 + 2]!),
        life = m.burn * clamp(thin / 0.05, 0.45, 2.2),
        before = this.fuel[i]!,
        left = (this.fuel[i] = before - (t / life) * (0.6 + 0.4 * s0));
      const grow = clamp(s0 + t * 0.28, 0, 1),
        s = Math.min(grow, clamp(left * 6, 0, 1));
      this.burning.set(i, s);
      this.d.burn[i] = clamp(255 * (1 - left), this.d.burn[i]!, 255);
      this.d.heat[i] = 90 + 130 * s;
      this.d.look.add(i);
      const p = this.b.worldPos(i),
        size = Math.min(1, Math.cbrt(e.boxVolume(i)) * 2.2),
        R = 0.75 + 0.5 * size;
      if (this.rng.next() < 0.75)
        this.near(p, R, (j, d, dy) => {
          if (j !== i)
            this.heat(
              j,
              (dy > 0.1 ? 150 : dy > -0.25 ? 62 : 20) * s * size * t * (1 - d / (R + 0.15)) * (0.5 + this.rng.next()),
            );
        });
      // Charring takes strength out of the joints in steps, so the solver is not run all the time.
      if (this.d.structural[i] && Math.floor(before * 7) !== Math.floor(left * 7) && left < 0.75)
        this.d.weaken(i, 0.24, false);
      if (left <= 0) this.burnOut(i, p);
    }
    for (const i of this.hot) {
      if (this.burning.has(i)) continue;
      this.temp[i] = AMBIENT + (this.temp[i]! - AMBIENT) * Math.exp(-0.16 * t);
      const g = this.d.heat[i]!;
      if (g > 0) {
        this.d.heat[i] = Math.max(0, g - (this.burnable(i) ? 26 : 9 + 0.07 * g) * t);
        this.d.look.add(i);
      }
      if (this.temp[i]! < AMBIENT + 4 && this.d.heat[i] === 0) this.hot.delete(i);
    }
  }
  private burnOut(i: number, p: Vec3): void {
    this.burning.delete(i);
    this.fuel[i] = 0;
    this.d.burn[i] = 255;
    this.d.look.add(i);
    const e = this.d.e,
      v = e.boxVolume(i);
    if (this.d.structural[i]) {
      this.d.weaken(i, 0.9, false);
      if (v < 0.05) {
        this.d.puff(Puff.Crush, p, Math.cbrt(v), [0, 0.4, 0], e.mat[i]!, 0.02, 1);
        this.d.remove(i);
      }
    } else if (v < 0.03 || e.shape[i] === Shape.Piece) {
      this.d.puff(Puff.Crush, p, Math.cbrt(v), [0, 0.4, 0], e.mat[i]!, 0.02, 1);
      this.d.remove(i);
    } else if (e.shape[i] !== Shape.Prop) this.d.shatter(i, null, 1.2, [0, 0, 0]);
    else this.d.shatter(i, null, 1, [0, 0, 0]);
  }

  /** Strongest fires first, thinned out so the renderer gets an even spread. */
  write(limit: number): Float32Array {
    const a: { i: number; p: Vec3; size: number; s: number }[] = [],
      used = new Map<number, number>();
    for (const [i, s] of this.burning) {
      const p = this.b.worldPos(i);
      a.push({ i, p, size: Math.cbrt(this.d.e.boxVolume(i)), s: s * (0.4 + Math.min(1, this.d.e.boxVolume(i) * 9)) });
    }
    a.sort((x, y) => y.s - x.s);
    const out: number[] = [];
    for (const f of a) {
      if (out.length >= limit * FIRE) break;
      const k =
          (Math.floor(f.p[0] / 0.55) * 73856093) ^
          (Math.floor(f.p[1] / 0.55) * 19349663) ^
          (Math.floor(f.p[2] / 0.55) * 83492791),
        n = used.get(k) ?? 0;
      if (n >= 1) continue;
      used.set(k, n + 1);
      out.push(f.i, f.p[0], f.p[1], f.p[2], f.size, f.s);
    }
    for (const x of this.extra) {
      if (out.length >= limit * FIRE) break;
      out.push(-1, x.p[0], x.p[1], x.p[2], 0.3, x.s * 0.6);
    }
    return Float32Array.from(out);
  }
}
