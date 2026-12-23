import type { Rng } from '../shared/rng';
import { clamp, type Vec3 } from '../shared/vec';
import type { ClothDef } from '../world/types';
import type { Bodies } from './bodies';
import { GROUPS, RAPIER } from './bodies';
import type { Destruction } from './destruction';
import type { ClothLayout } from './protocol';

const HOLE = 1.001;

/** One hanging, flying or lying piece of fabric: Verlet nodes with distance constraints. */
class Cloth {
  readonly nx: number;
  readonly ny: number;
  readonly n: number;
  readonly p: Float32Array;
  readonly q: Float32Array;
  /** 0 intact .. 1 burnt; above HOLE the node is gone. */
  readonly burn: Float32Array;
  readonly pin: Uint8Array;
  readonly floor: Float32Array;
  readonly dx: number;
  readonly dy: number;
  awake = false;
  still = 0;
  fires = 0;
  holes = 0;
  held = true;
  dirty = true;
  readonly out: Vec3;
  readonly side: Vec3;
  readonly top: Vec3;
  constructor(
    readonly def: ClothDef,
    readonly outdoor: boolean,
  ) {
    const lying = def.kind === 'rug',
      s = def.kind === 'flag' ? 0.17 : lying ? 0.28 : 0.24;
    this.nx = Math.max(5, Math.min(18, Math.round(def.w / s) + 1));
    this.ny = Math.max(5, Math.min(44, Math.round(def.h / s) + 1));
    this.n = this.nx * this.ny;
    this.p = new Float32Array(this.n * 3);
    this.q = new Float32Array(this.n * 3);
    this.burn = new Float32Array(this.n);
    this.pin = new Uint8Array(this.n);
    this.floor = new Float32Array(this.n).fill(-50);
    this.dx = def.w / (this.nx - 1);
    this.dy = def.h / (this.ny - 1);
    this.out = [def.out[0], 0, def.out[1]];
    this.side = [-def.out[1], 0, def.out[0]];
    this.top = def.pos;
    for (let j = 0; j < this.ny; j++)
      for (let i = 0; i < this.nx; i++) {
        const k = (i + j * this.nx) * 3,
          u = def.kind === 'flag' ? i * this.dx : i * this.dx - def.w / 2,
          v = j * this.dy,
          wave =
            def.kind === 'curtain'
              ? Math.sin(i * 2.1 + def.pos[0] * 3) * 0.02
              : def.kind === 'banner' || def.kind === 'tapestry'
                ? Math.sin(i * 1.7 + def.pos[0]) * 0.012 * Math.min(1, j / 4)
                : 0;
        if (lying) {
          const c = v - def.h / 2;
          this.p[k] = def.pos[0] + this.side[0] * u - this.out[0] * c;
          this.p[k + 1] = def.pos[1];
          this.p[k + 2] = def.pos[2] + this.side[2] * u - this.out[2] * c;
          this.floor[k / 3] = def.pos[1] - 0.012;
        } else if (def.kind === 'awning') {
          this.p[k] = def.pos[0] + this.side[0] * u + this.out[0] * (v - def.h / 2);
          this.p[k + 1] =
            def.pos[1] -
            0.12 * Math.sin((Math.PI * i) / (this.nx - 1)) * Math.sin((Math.PI * j) / (this.ny - 1)) -
            v * 0.16;
          this.p[k + 2] = def.pos[2] + this.side[2] * u + this.out[2] * (v - def.h / 2);
        } else {
          this.p[k] = def.pos[0] + this.side[0] * u + this.out[0] * (0.03 + wave);
          this.p[k + 1] = def.pos[1] - v;
          this.p[k + 2] = def.pos[2] + this.side[2] * u + this.out[2] * (0.03 + wave);
        }
        const pin =
          def.kind === 'flag'
            ? i === 0
            : def.kind === 'awning'
              ? ((j === 0 || j === this.ny - 1) && i % 4 === 0) ||
                ((i === 0 || i === this.nx - 1) && (j === 0 || j === this.ny - 1))
              : lying
                ? false
                : j === 0;
        this.pin[i + j * this.nx] = pin ? 1 : 0;
      }
    this.q.set(this.p);
    this.awake = def.kind === 'flag';
  }
  centre(): Vec3 {
    const k = ((this.nx >> 1) + (this.ny >> 1) * this.nx) * 3;
    return [this.p[k]!, this.p[k + 1]!, this.p[k + 2]!];
  }
  wake(): void {
    this.awake = true;
    this.still = 0;
  }
}

export class Cloths {
  readonly items: Cloth[];
  readonly flames: { p: Vec3; s: number }[] = [];
  private readonly byElem = new Map<number, Cloth>();
  time = 0;
  private tick = 0;
  enabled = true;
  constructor(
    defs: readonly ClothDef[],
    private readonly b: Bodies,
    private readonly d: Destruction,
    private readonly rng: Rng,
    private readonly ground: (x: number, z: number) => number,
  ) {
    this.items = defs.map(
      (c) =>
        new Cloth(
          c,
          c.kind === 'flag' || c.kind === 'awning' || (c.kind === 'banner' && Math.abs(c.pos[2] - 24.3) < 6),
        ),
    );
    for (const c of this.items)
      if (c.def.elem !== undefined) this.byElem.set(c.def.elem, c);
      else if (c.def.kind === 'flag' || c.def.kind === 'awning') {
        let best = -1,
          bd = 1.2;
        d.grid.sphere(...c.def.pos, 1.2, (i, r) => {
          if (r < bd) {
            bd = r;
            best = i;
          }
        });
        if (best >= 0) this.byElem.set(best, c);
      }
  }
  get layout(): ClothLayout {
    return this.items.map((c) => ({ nx: c.nx, ny: c.ny }));
  }

  /** Structural elements that left the castle: rods let go, rugs lose their floor. */
  lost(ids: readonly number[], at: readonly number[]): void {
    for (const i of ids) {
      const c = this.byElem.get(i);
      if (c && c.held) {
        c.held = false;
        c.pin.fill(0);
        c.wake();
      }
    }
    for (let k = 0; k < at.length; k += 4)
      for (const c of this.items) {
        const m = c.centre();
        if (
          Math.hypot(m[0] - at[k]!, m[1] - at[k + 1]!, m[2] - at[k + 2]!) <
          at[k + 3]! + Math.max(c.def.w, c.def.h) * 0.6 + 0.6
        )
          c.wake();
      }
  }
  blast(p: Vec3, kg: number): void {
    const w3 = Math.cbrt(kg);
    for (const c of this.items) {
      let hit = false;
      const lying = c.def.kind === 'rug';
      for (let i = 0; i < c.n; i++) {
        const k = i * 3,
          x = c.p[k]! - p[0],
          y = c.p[k + 1]! - p[1],
          z = c.p[k + 2]! - p[2],
          l = Math.hypot(x, y, z) + 0.2,
          Z = l / w3;
        if (Z > 7) continue;
        if (i % 7 === 0 && l > 2 && this.d.vox.thickness(p[0], p[1], p[2], c.p[k]!, c.p[k + 1]!, c.p[k + 2]!) > 1.2) {
          i += 6;
          continue;
        }
        const s = Math.min(13, 9 / Z) / 60;
        c.q[k]! -= (x / l) * s;
        c.q[k + 1]! -= (y / l) * s + (lying ? s * 0.5 : 0);
        c.q[k + 2]! -= (z / l) * s;
        hit = true;
        if (Z < 0.95) {
          if (this.rng.next() < 0.9) c.burn[i] = 2;
        } else if (Z < 1.9 && this.rng.next() < 0.3 * (2 - Z)) c.burn[i] = Math.max(c.burn[i]!, 0.06);
      }
      if (hit) c.wake();
    }
  }
  /** Something of radius `r` came the last `back` metres to `p` along `v`: fabric inside is gone, the rest is torn along. */
  pierce(p: Vec3, v: Vec3, r: number, back = 1): void {
    for (const c of this.items) {
      const m = c.centre(),
        size = Math.max(c.def.w, c.def.h),
        s = clamp((m[0] - p[0]) * v[0] + (m[1] - p[1]) * v[1] + (m[2] - p[2]) * v[2], -back, 0);
      if (Math.hypot(m[0] - p[0] - v[0] * s, m[1] - p[1] - v[1] * s, m[2] - p[2] - v[2] * s) > size + r * 3) continue;
      for (let i = 0; i < c.n; i++) {
        const k = i * 3,
          x = c.p[k]! - p[0],
          y = c.p[k + 1]! - p[1],
          z = c.p[k + 2]! - p[2],
          along = clamp(x * v[0] + y * v[1] + z * v[2], -back, 0),
          l = Math.hypot(x - v[0] * along, y - v[1] * along, z - v[2] * along);
        if (l < r) c.burn[i] = 2;
        else if (l < r * 3) {
          const s = (0.09 * (1 - l / (r * 3))) / (l + 0.2);
          c.q[k]! += x * s - v[0] * 0.03;
          c.q[k + 1]! += y * s - v[1] * 0.03;
          c.q[k + 2]! += z * s - v[2] * 0.03;
        }
      }
      c.wake();
    }
  }
  /** Blue at `p` with strength `k` 0..1: fabric streams towards it and tears where it comes too close. */
  draw(p: Vec3, k: number): void {
    for (const c of this.items) {
      const m = c.centre();
      if (Math.hypot(m[0] - p[0], m[1] - p[1], m[2] - p[2]) > 11) continue;
      for (let i = 0; i < c.n; i++) {
        const o = i * 3,
          x = p[0] - c.p[o]!,
          y = p[1] - c.p[o + 1]!,
          z = p[2] - c.p[o + 2]!,
          l = Math.hypot(x, y, z) + 0.2;
        if (l < 0.8) c.burn[i] = 2;
        const s = (Math.min(60, 150 / l) * k) / (3600 * l);
        c.q[o]! -= x * s;
        c.q[o + 1]! -= y * s;
        c.q[o + 2]! -= z * s;
      }
      c.wake();
    }
  }
  /** Burning things nearby set fabric alight. */
  scorch(points: Float32Array, stride: number): void {
    for (const c of this.items) {
      if (c.holes >= c.n) continue;
      const m = c.centre(),
        R = Math.max(c.def.w, c.def.h) * 0.75 + 1;
      for (let f = 0; f < points.length; f += stride) {
        if (points[f] === -1 || Math.hypot(points[f + 1]! - m[0], points[f + 2]! - m[1], points[f + 3]! - m[2]) > R)
          continue;
        const i = this.rng.int(c.n),
          k = i * 3;
        if (
          c.burn[i] === 0 &&
          Math.hypot(points[f + 1]! - c.p[k]!, points[f + 2]! + 0.4 - c.p[k + 1]!, points[f + 3]! - c.p[k + 2]!) < 0.95
        ) {
          c.burn[i] = 0.05;
          c.wake();
        }
      }
    }
  }

  step(dt: number): void {
    this.time += dt;
    this.tick++;
    this.flames.length = 0;
    if (!this.enabled) return;
    for (const c of this.items) if (c.awake) this.advance(c, dt);
  }
  private advance(c: Cloth, dt: number): void {
    const { p, q, nx, ny, n, pin, burn, floor } = c,
      t = this.time,
      g = 9.81 * dt * dt,
      damp = 0.988,
      gust = c.outdoor ? 0.62 + 0.38 * Math.sin(t * 0.53) * Math.sin(t * 0.21 + 1.3) : 0,
      wx = 4.6 * gust,
      wz = 1.7 * gust,
      free = !c.held || c.def.kind === 'rug';
    let move = 0,
      fires = 0,
      holes = 0;
    // Wind and drag act along the fabric's normal.
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const m = i + j * nx,
          k = m * 3;
        if (burn[m]! > HOLE) {
          holes++;
          continue;
        }
        if (pin[m]) {
          q[k] = p[k]!;
          q[k + 1] = p[k + 1]!;
          q[k + 2] = p[k + 2]!;
          continue;
        }
        const l = (i > 0 ? m - 1 : m) * 3,
          r = (i < nx - 1 ? m + 1 : m) * 3,
          u = (j > 0 ? m - nx : m) * 3,
          d = (j < ny - 1 ? m + nx : m) * 3,
          ax = p[r]! - p[l]!,
          ay = p[r + 1]! - p[l + 1]!,
          az = p[r + 2]! - p[l + 2]!,
          bx = p[d]! - p[u]!,
          by = p[d + 1]! - p[u + 1]!,
          bz = p[d + 2]! - p[u + 2]!;
        let vx = (p[k]! - q[k]!) * damp,
          vy = (p[k + 1]! - q[k + 1]!) * damp,
          vz = (p[k + 2]! - q[k + 2]!) * damp,
          cx = ay * bz - az * by,
          cy = az * bx - ax * bz,
          cz = ax * by - ay * bx;
        const cl = Math.hypot(cx, cy, cz) + 1e-9;
        cx /= cl;
        cy /= cl;
        cz /= cl;
        const turb = c.outdoor ? 1 + 0.75 * Math.sin(t * 5.1 + p[k]! * 2.3 + p[k + 1]! * 1.7) : 0,
          rel = (wx * turb + 0.4 * Math.sin(t * 3 + j) * gust) * dt - vx,
          relz = (wz * turb + 1.5 * gust * Math.sin(t * 4.3 + p[k]! * 1.9 + j * 0.7)) * dt - vz,
          f = (rel * cx - vy * cy + relz * cz) * 0.13;
        vx += f * cx;
        vy += f * cy - g;
        vz += f * cz;
        const vl = Math.hypot(vx, vy, vz),
          lim = 0.5;
        if (vl > lim) {
          vx *= lim / vl;
          vy *= lim / vl;
          vz *= lim / vl;
        }
        q[k] = p[k]!;
        q[k + 1] = p[k + 1]!;
        q[k + 2] = p[k + 2]!;
        p[k]! += vx;
        p[k + 1]! += vy;
        p[k + 2]! += vz;
        if (burn[m]! > 0) {
          burn[m]! += dt * (0.22 + 0.12 * Math.sin(m));
          fires++;
          if (burn[m]! > 1) burn[m] = 2;
          else if (this.rng.next() < dt * 5) {
            const nb = [m - nx, m - nx, m - 1, m + 1, m + nx][this.rng.int(5)]!;
            if (nb >= 0 && nb < n && burn[nb] === 0 && burn[m]! > 0.12) burn[nb] = 0.02;
          }
          if (burn[m]! < 0.9 && (m * 7 + this.tick) % 11 === 0 && this.flames.length < 60)
            this.flames.push({ p: [p[k]!, p[k + 1]!, p[k + 2]!], s: 0.5 + 0.5 * Math.sin(burn[m]! * 3.14) });
        }
      }
    const pull = (a: number, b: number, rest: number, k: number): void => {
      if (burn[a]! > HOLE || burn[b]! > HOLE) return;
      const A = a * 3,
        B = b * 3,
        x = p[B]! - p[A]!,
        y = p[B + 1]! - p[A + 1]!,
        z = p[B + 2]! - p[A + 2]!,
        l = Math.sqrt(x * x + y * y + z * z) + 1e-9;
      if (l < rest && k < 1) return;
      const wa = pin[a] ? 0 : 1,
        wb = pin[b] ? 0 : 1,
        w = wa + wb;
      if (!w) return;
      const s = (k * (l - rest)) / l / w;
      p[A]! += x * s * wa;
      p[A + 1]! += y * s * wa;
      p[A + 2]! += z * s * wa;
      p[B]! -= x * s * wb;
      p[B + 1]! -= y * s * wb;
      p[B + 2]! -= z * s * wb;
    };
    const { dx, dy } = c,
      dd = Math.hypot(dx, dy);
    for (let it = 0; it < 5; it++)
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const m = i + j * nx;
          if (i + 1 < nx) pull(m, m + 1, dx, 1);
          if (j + 1 < ny) {
            pull(m, m + nx, dy, 1);
            if (i + 1 < nx) {
              pull(m, m + nx + 1, dd, 0.5);
              pull(m + 1, m + nx, dd, 0.5);
            }
          }
        }
    // Wall behind, floor below.
    const wall = c.held && (c.def.kind === 'banner' || c.def.kind === 'tapestry' || c.def.kind === 'curtain'),
      ox = c.out[0],
      oz = c.out[2],
      base = c.top[0] * ox + c.top[2] * oz + 0.02,
      down = free || c.holes > 0;
    for (let m = 0; m < n; m++) {
      const k = m * 3;
      if (burn[m]! > HOLE || pin[m]) continue;
      if (wall) {
        const s = p[k]! * ox + p[k + 2]! * oz - base;
        if (s < 0) {
          p[k]! -= s * ox;
          p[k + 2]! -= s * oz;
        }
      }
      if (down) {
        if ((m + this.tick) % 12 === 0) {
          const h = this.b.world.castRay(
            new RAPIER.Ray({ x: p[k]!, y: p[k + 1]! + 0.35, z: p[k + 2]! }, { x: 0, y: -1, z: 0 }),
            3,
            true,
            undefined,
            GROUPS.rayAll,
          );
          floor[m] = h ? p[k + 1]! + 0.35 - h.timeOfImpact : this.ground(p[k]!, p[k + 2]!);
        }
        const f = floor[m]! + 0.014;
        if (p[k + 1]! < f) {
          p[k + 1] = f;
          p[k]! += (q[k]! - p[k]!) * 0.55;
          p[k + 2]! += (q[k + 2]! - p[k + 2]!) * 0.55;
          q[k + 1] = Math.min(q[k + 1]!, f);
        }
      }
      const v = Math.abs(p[k]! - q[k]!) + Math.abs(p[k + 1]! - q[k + 1]!) + Math.abs(p[k + 2]! - q[k + 2]!);
      if (v > move) move = v;
    }
    c.fires = fires;
    c.holes = holes;
    c.dirty = true;
    if (move < 0.0011 && !fires && !c.outdoor) {
      c.still += dt;
      if (c.still > 1.2) c.awake = false;
    } else c.still = 0;
    if (holes >= n) c.awake = false;
  }

  /** Positions of everything that moved: index, then x y z burn per node. */
  write(all = false): Float32Array | null {
    let n = 0;
    for (const c of this.items) if (c.dirty || all) n += 1 + c.n * 4;
    if (!n) return null;
    const f = new Float32Array(n);
    let o = 0;
    this.items.forEach((c, i) => {
      if (!c.dirty && !all) return;
      c.dirty = false;
      f[o++] = i;
      for (let m = 0; m < c.n; m++) {
        f[o++] = c.p[m * 3]!;
        f[o++] = c.p[m * 3 + 1]!;
        f[o++] = c.p[m * 3 + 2]!;
        f[o++] = clamp(c.burn[m]!, 0, 2);
      }
    });
    return f;
  }
}
