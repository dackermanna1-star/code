import * as THREE from 'three';
import type { Lamps } from '../game/lamps';
import type { Pipeline } from '../render/pipeline';
import type { Terrain } from '../render/terrain';
import { SQUEEZE } from '../render/glsl';
import { U, type UniformMap } from '../render/gfx';
import { HOLLOW } from '../shared/hollow';
import { clamp01, smoothstep, type Vec3 } from '../shared/vec';
import type { Air } from './air';
import type { Gravel } from './gravel';
import type { Haze } from './haze';
import { Orbs, Scars, Tone } from './orbs';
import type { Puffs } from './puffs';
import type { SmokeVolume } from './smoke';
import { Hue, Spark, type Sparks } from './sparks';

/** An orb between the hands, in world space. */
export interface HeldOrb {
  tone: number;
  p: Vec3;
  r: number;
  /** 0 = just lit, 1 = complete. */
  power: number;
}
/** A sphere in flight. `r` is negative while it falls into itself. */
export interface FreeOrb {
  id: number;
  p: Vec3;
  r: number;
  age: number;
}
export interface HollowKit {
  pipe: Pipeline;
  puffs: Puffs;
  sparks: Sparks;
  gravel: Gravel;
  haze: Haze;
  smoke: SmokeVolume;
  lamps: Lamps;
  air: Air;
  terrain: Terrain;
  /** How many of `count` particles to emit right now. */
  n: (count: number) => number;
}
interface Bolt {
  a: Vec3;
  b: Vec3;
  /** Sideways displacement per joint as a share of the length. */
  bend: Vec3[];
  t: number;
  life: number;
  width: number;
  color: Vec3;
  /** Sphere that both ends, or only the first one, travel with. */
  on: number;
  whole: boolean;
}
interface Nova {
  p: Vec3;
  t: number;
  /** Size relative to the usual blast. */
  s: number;
  far: boolean;
  seed: number;
  tone: number;
}

export const R = Math.random,
  near = (a: number, b: number): number => a + R() * (b - a),
  ball = (): Vec3 => {
    const z = 2 * R() - 1,
      a = R() * 6.2832,
      r = Math.sqrt(1 - z * z);
    return [Math.cos(a) * r, z, Math.sin(a) * r];
  },
  add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  len = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
/** Light each tone throws on its surroundings, and what its lightning looks like. */
export const LIGHT: readonly Vec3[] = [
    [0.12, 0.42, 1],
    [1, 0.13, 0.06],
    [0.36, 0.11, 1],
    [0.24, 0.62, 1],
    [1, 0.62, 0.2],
  ],
  BOLT: readonly Vec3[] = [
    [10, 34, 90],
    [90, 14, 8],
    [44, 12, 96],
    [22, 62, 96],
    [96, 58, 16],
  ],
  HUES = [Hue.Blue, Hue.Red, Hue.Violet, Hue.Cyan, Hue.Gold] as const,
  HELD = -1;

/** Everything that is seen of the Hollow Purple: orbs, lightning, light, bent space, dust and the final nova. */
export class HollowFx {
  readonly orbs: Orbs;
  readonly scars: Scars;
  private readonly bolts: Bolt[] = [];
  private readonly novas: Nova[] = [];
  private readonly flights = new Map<number, { from: Vec3; last: Vec3; dust: number; seed: number }>();
  private held: HeldOrb[] = [];
  private free: FreeOrb[] = [];
  private charge = 0;
  /** Whether the orbs in the hands are about to become one. */
  private binding = true;
  private dim = 0;
  private time = 0;
  private debt = 0;

  constructor(
    private readonly k: HollowKit,
    uniforms: UniformMap,
  ) {
    this.orbs = new Orbs(uniforms);
    this.scars = new Scars(
      uniforms,
      new THREE.Vector4(HOLLOW.v1, (HOLLOW.v1 - HOLLOW.v0) / 2.6, 2.6, HOLLOW.grow),
      new THREE.Vector2(HOLLOW.r0, HOLLOW.r1),
    );
    k.pipe.sparks.add(this.orbs.mesh);
    k.pipe.fx.add(this.scars.mesh);
  }

  /** Orbs in the hands this frame; `charge` 0..1 is how far the world is drawn in. */
  hold(orbs: HeldOrb[], charge: number, binding = true): void {
    this.held = orbs;
    this.binding = binding;
    this.charge = charge;
  }
  /** Spheres in flight this frame. */
  fly(list: FreeOrb[]): void {
    this.free = list;
  }
  /** The two orbs became one. */
  merge(p: Vec3): void {
    const { sparks } = this.k,
      q = this.near(p);
    sparks.emit(Spark.Glow, ...q, 0, 0, 0, 0.34, 0.12, 0.5, 0, 0, 0, Hue.Violet);
    sparks.emit(Spark.Glow, ...q, 0, 0, 0, 0.1, 0.07, 1, 0, 0, 0, Hue.Violet);
    for (let i = this.k.n(70); i > 0; i--) {
      const d = ball(),
        s = near(0.6, 5);
      sparks.emit(
        Spark.Streak,
        ...q,
        d[0] * s,
        d[1] * s,
        d[2] * s,
        near(0.0006, 0.0018),
        near(0.1, 0.5),
        near(0.5, 1),
        2.5,
        0.1,
        0,
        Hue.Violet,
      );
    }
    this.k.haze.burst(p, 1.6, 1.4, 0.35);
  }
  /** It left the hands. */
  release(p: Vec3, d: Vec3): void {
    const { sparks, puffs, terrain, gravel } = this.k;
    sparks.emit(Spark.Glow, ...p, 0, 0, 0, 0.8, 0.1, 0.3, 0, 0, 0, Hue.Violet);
    for (let i = this.k.n(120); i > 0; i--) {
      const b = ball(),
        s = near(3, 26);
      sparks.emit(
        Spark.Streak,
        ...add(p, d, 0.4),
        (d[0] * 1.1 + b[0]) * s,
        (d[1] * 1.1 + b[1]) * s,
        (d[2] * 1.1 + b[2]) * s,
        near(0.002, 0.006),
        near(0.15, 0.7),
        near(0.5, 1),
        1.6,
        0.3,
        0,
        Hue.Violet,
      );
    }
    // The push sweeps dust off the floor around the feet.
    const g = terrain.height(p[0], p[2]),
      floor = p[1] - g < 2.6 ? g : p[1] - 1.55;
    for (let i = this.k.n(26); i > 0; i--) {
      const a = R() * 6.283,
        s = near(4, 11),
        c = Math.cos(a),
        t = Math.sin(a);
      puffs.emit({
        book: 'dust',
        p: [p[0] + c * 0.8, floor + 0.15, p[2] + t * 0.8],
        v: [c * s + d[0] * 5, near(0, 0.7), t * s + d[2] * 5],
        size: near(0.8, 1.7),
        tint: [0.33, 0.29, 0.25],
        life: near(0.8, 2),
        alpha: near(0.16, 0.34),
        drag: 3.4,
        lift: 0.1,
        grow: 1.2,
        ease: 0.6,
        stretch: 0.04,
        fadeIn: 0.05,
        fadeOut: 0.7,
      });
    }
    gravel.blow([p[0], floor, p[2]], 5, 5);
  }

  /** What it was made of comes apart at last. */
  nova(p: Vec3, kg: number, tone: number = Tone.Purple): void {
    const { sparks, puffs, lamps, haze, smoke, gravel, terrain } = this.k,
      cam = U.uCam.value,
      hue = HUES[tone]!,
      far = kg > 400,
      s = far ? 3.4 : Math.cbrt(kg / 46);
    this.novas.push({ p: [...p], t: 0, s, far, seed: R() * 9, tone });
    if (this.novas.length > 4) this.novas.shift();
    // The light stands clear of the hole it may have made.
    lamps.flash([p[0], p[1] + 1.4 * s, p[2]], far ? 60 : 9 * s, LIGHT[tone]!);
    sparks.emit(Spark.Glow, ...p, 0, 0, 0, 22 * s, 0.16, 0.42, 0, 0, 0, hue);
    sparks.emit(Spark.Glow, ...p, 0, 0, 0, 9 * s, 0.4, 0.6, 0, 0, 0, hue);
    for (let i = this.k.n(420); i > 0; i--) {
      const d = ball(),
        v = near(8, 62) * s * (0.35 + 0.65 * R());
      sparks.emit(
        Spark.Streak,
        ...add(p, d, 0.6 * s),
        d[0] * v,
        d[1] * v + 2,
        d[2] * v,
        near(0.008, 0.024) * s,
        near(0.4, 2.1),
        near(0.55, 1),
        near(0.6, 1.8),
        0.5,
        1,
        hue,
      );
    }
    for (let i = this.k.n(150); i > 0; i--) {
      const d = ball(),
        v = near(1, 9) * s;
      sparks.emit(
        Spark.Ember,
        ...add(p, d, near(0.5, 4) * s),
        d[0] * v,
        Math.abs(d[1]) * v,
        d[2] * v,
        near(0.01, 0.026) * s,
        near(1.5, 5),
        near(0.35, 0.8),
        1.1,
        -0.03,
        1,
        hue,
      );
    }
    if (far) {
      // Seen from the castle: a dome of dust lifts off the land.
      const g = p[1] - Math.max(p[1] - 30, terrain.height(p[0], p[2]));
      if (g < 25)
        for (let i = 0; i < 26; i++) {
          const a = R() * 6.283,
            v = near(8, 34);
          puffs.emit({
            book: 'dust',
            p: [p[0] + Math.cos(a) * 6, p[1] - g + 2, p[2] + Math.sin(a) * 6],
            v: [Math.cos(a) * v, near(4, 26), Math.sin(a) * v],
            size: near(9, 20),
            tint: [0.3, 0.25, 0.22],
            life: near(5, 9),
            alpha: near(0.4, 0.7),
            drag: 1.1,
            lift: 0.4,
            grow: 1.2,
            ease: 0.7,
            fadeIn: 0.04,
            fadeOut: 0.6,
          });
        }
      return;
    }
    // Dust is swept out in a ring, and what hangs in the air is pushed away.
    puffs.blow(p, 13 * s, 26 * s);
    gravel.blow(p, 12 * s, 14 * s);
    haze.burst(p, 7 * s, 2.2, 1.1);
    const low = p[1] - terrain.height(p[0], p[2]) < 4;
    for (let i = this.k.n(44); i > 0; i--) {
      const a = R() * 6.283,
        up = low ? near(0, 0.5) : near(-0.8, 0.8),
        v = near(9, 30) * s,
        c = Math.cos(a),
        t = Math.sin(a);
      puffs.emit({
        book: 'dust',
        p: [p[0] + c * 1.6, p[1] - (low ? 0.6 : 0), p[2] + t * 1.6],
        v: [c * v, up * v * 0.7, t * v],
        size: near(1.8, 4) * s,
        tint: [0.36, 0.33, 0.31],
        life: near(1.8, 4.6),
        alpha: near(0.3, 0.62),
        drag: 3,
        lift: 0.15,
        grow: 1,
        ease: 0.62,
        stretch: 0.04,
        delay: near(0, 0.05),
        fadeIn: 0.06,
        fadeOut: 0.66,
      });
    }
    smoke.add(p, 2.4 * s, 0.1, 1.4, 0.3, 13 * s);
    for (let i = 0; i < 16; i++) this.arc(p, HELD - 1, near(4, 11) * s, 0.2, tone, 2.4);
    void cam;
  }

  /** Position as drawn for things held in front of the eye. */
  near(p: Vec3): Vec3 {
    const c = U.uCam.value;
    return [c.x + (p[0] - c.x) * SQUEEZE, c.y + (p[1] - c.y) * SQUEEZE, c.z + (p[2] - c.z) * SQUEEZE];
  }

  // ------------------------------------------------------------------ lightning
  strike(
    a: Vec3,
    b: Vec3,
    on: number,
    whole: boolean,
    tone: number,
    width: number,
    life: number,
    jag: number,
    forks = 1,
  ): void {
    if (this.bolts.length > 90) return;
    // Halve again and again, pushing every new joint aside by less: large bends with fine teeth.
    const n = whole ? 8 : 16,
      bend = Array.from({ length: n + 1 }, (): Vec3 => [0, 0, 0]);
    for (let step = n, k = jag; step > 1; step /= 2, k *= 0.56)
      for (let i = step / 2; i < n; i += step) {
        const d = ball(),
          u = bend[i - step / 2]!,
          v = bend[i + step / 2]!;
        bend[i] = [(u[0] + v[0]) / 2 + d[0] * k, (u[1] + v[1]) / 2 + d[1] * k, (u[2] + v[2]) / 2 + d[2] * k];
      }
    const c = BOLT[tone]!,
      k = near(0.5, 1.2);
    this.bolts.push({
      a,
      b,
      bend: bend.slice(1, n),
      t: 0,
      life,
      width,
      color: [c[0] * k, c[1] * k, c[2] * k],
      on,
      whole,
    });
    // Side branches that end in the air.
    const base = whole ? null : (this.free.find((o) => o.id === on)?.p ?? null);
    if (whole || forks <= 0) return;
    const start = base ? add(base, a) : a,
      d = sub(b, start),
      l = len(d);
    for (let i = 0; i < 2; i++) {
      const at = 3 + Math.floor(R() * 9),
        x = bend[at]!,
        u = at / n,
        q: Vec3 = [start[0] + d[0] * u + x[0] * l, start[1] + d[1] * u + x[1] * l, start[2] + d[2] * u + x[2] * l],
        e = ball(),
        r = near(0.15, 0.4) * l;
      this.strike(
        q,
        [q[0] + d[0] * 0.25 + e[0] * r, q[1] + d[1] * 0.25 + e[1] * r, q[2] + d[2] * 0.25 + e[2] * r],
        HELD - 1,
        false,
        tone,
        width * 0.5,
        life * 0.8,
        jag,
        0,
      );
    }
  }
  /** Lightning from the skin of a sphere to the nearest thing in a random direction. */
  arc(p: Vec3, on: number, reach: number, r: number, tone: number, scale = 1): boolean {
    const d = ball();
    d[1] -= 0.25;
    const l = len(d),
      n: Vec3 = [d[0] / l, d[1] / l, d[2] / l],
      hit = this.k.air.vox.trace(p[0], p[1], p[2], n[0], n[1], n[2], reach);
    if (hit < r * 1.05) return false;
    const end = add(p, n, hit + 0.15);
    this.strike([n[0] * r, n[1] * r, n[2] * r], end, on, false, tone, 0.06 * scale, near(0.07, 0.17), 0.17);
    // Where it strikes, sparks jump off.
    for (let i = this.k.n(5); i > 0; i--) {
      const q = ball();
      this.k.sparks.emit(
        Spark.Streak,
        ...add(end, n, -0.2),
        (q[0] - n[0]) * near(1, 5),
        (q[1] - n[1]) * near(1, 5) + 1,
        (q[2] - n[2]) * near(1, 5),
        0.004,
        near(0.12, 0.5),
        near(0.6, 1),
        1.2,
        1,
        0,
        HUES[tone]!,
      );
    }
    return true;
  }
  private lightning(dt: number, at: (id: number) => Vec3 | null): void {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i]!,
        o = b.on <= HELD - 1 ? null : at(b.on);
      b.t += dt;
      if (b.t > b.life || (b.on > HELD - 1 && !o)) {
        this.bolts.splice(i, 1);
        continue;
      }
      const from = o ? add(o, b.a) : b.a,
        to = o && b.whole ? add(o, b.b) : b.b,
        d = sub(to, from),
        l = len(d),
        // A stroke flares, fades, and flares again.
        f = (1 - b.t / b.life) * (0.45 + 0.9 * Math.abs(Math.sin(b.t * 95 + b.life * 700))),
        c: Vec3 = [b.color[0] * f, b.color[1] * f, b.color[2] * f],
        n = b.bend.length + 1;
      let last = from;
      for (let j = 1; j <= n; j++) {
        const u = j / n,
          s = b.bend[j - 1] ?? ZERO,
          q: Vec3 = [from[0] + d[0] * u + s[0] * l, from[1] + d[1] * u + s[1] * l, from[2] + d[2] * u + s[2] * l];
        this.k.sparks.segment(last, q, b.width * (1 - 0.5 * u), c);
        last = q;
      }
    }
  }

  /** Light sources do not go dark with the world around them. */
  get glare(): number {
    return 1 / (1 - 0.72 * this.dim);
  }

  // ------------------------------------------------------------------ per frame
  update(dt: number): void {
    this.time += dt;
    const { sparks, haze, lamps, pipe } = this.k,
      want = this.charge;
    this.dim += (want - this.dim) * (1 - Math.exp(-dt * (want > this.dim ? 5 : 9)));
    const dusk = 1 - 0.72 * this.dim;
    pipe.dusk.set(dusk * (1 - 0.12 * this.dim), dusk * (1 - 0.18 * this.dim), dusk);
    // The orbs themselves do not go dark.
    const glare = 1 / dusk;

    const seat: Vec3[] = [];
    for (const o of this.held) {
      const q = this.near(o.p),
        r = o.r * SQUEEZE,
        k = o.power * (0.9 + 0.2 * R()),
        col = LIGHT[o.tone]!;
      seat.push(q);
      this.orbs.add(
        q,
        r,
        o.tone,
        (o.tone === Tone.Purple ? 1.05 : o.tone === Tone.Cyan ? 1.15 : 1.4) * o.power * glare,
        o.tone * 3.1,
      );
      haze.lens(o.p, o.r * 4.5, o.r, (o.tone === Tone.Red ? -0.7 : 1.2) * o.power);
      lamps.glow(
        `held${o.tone}`,
        o.p,
        col,
        (o.tone === Tone.Purple ? 85 : o.tone === Tone.Cyan ? 60 : 26) * k * glare,
        o.tone >= Tone.Purple ? 20 : 11,
        0.12,
        0.12,
      );
      // Blue draws everything in, red pushes it away, purple does both.
      this.debt += dt * 130 * o.power;
      while (this.debt > 1) {
        this.debt--;
        const d = ball(),
          s = near(1.6, 5) * r,
          v = near(0.35, 1.1),
          pull = o.tone === Tone.Blue || o.tone === Tone.Cyan || (o.tone === Tone.Purple && R() < 0.6),
          x = add(q, d, pull ? s + r : r);
        sparks.emit(
          Spark.Streak,
          ...x,
          d[0] * (pull ? -v : v),
          d[1] * (pull ? -v : v),
          d[2] * (pull ? -v : v),
          near(0.0003, 0.0007),
          s / v,
          near(0.45, 0.9),
          0,
          0,
          0,
          HUES[o.tone]!,
        );
      }
      if (R() < dt * (o.tone === Tone.Purple ? 34 : o.tone === Tone.Cyan ? 5 : 9) * o.power) {
        const a = ball(),
          b = ball(),
          e: Vec3 = [a[0] * 0.5 + b[0], a[1] * 0.5 + b[1], a[2] * 0.5 + b[2]],
          m = (r * near(1.1, 2.3)) / len(e);
        this.strike(
          [a[0] * r, a[1] * r, a[2] * r],
          [e[0] * m, e[1] * m, e[2] * m],
          HELD,
          true,
          o.tone,
          0.0035,
          0.1,
          0.2,
        );
        this.bolts.at(-1)!.b = [e[0] * m, e[1] * m, e[2] * m];
      }
    }
    const core = seat[seat.length - 1] ?? null;
    if (
      seat.length > 1 &&
      this.held[0]!.tone === Tone.Blue &&
      this.held[1]!.tone === Tone.Red &&
      this.binding &&
      this.charge > 0.25 &&
      R() < dt * 60 * this.charge
    ) {
      // Lightning between the two while they close in.
      const a = seat[0]!,
        b = seat[1]!;
      this.strike(
        [0, 0, 0],
        sub(a, b),
        HELD,
        true,
        R() < 0.5 ? Tone.Purple : R() < 0.5 ? Tone.Blue : Tone.Red,
        0.004,
        0.08,
        0.16,
      );
    }

    for (const o of this.free) this.travel(o, dt, glare);
    for (const id of this.flights.keys()) if (!this.free.some((o) => o.id === id)) this.flights.delete(id);
    this.lightning(dt, (id) => (id === HELD ? core : (this.free.find((o) => o.id === id)?.p ?? null)));
    this.burst(dt, glare);
    this.scars.update(dt);
    this.orbs.flush();
    this.held = [];
    this.free = [];
    this.charge = 0;
  }

  private travel(o: FreeOrb, dt: number, glare: number): void {
    const { sparks, haze, lamps, puffs, terrain, smoke, gravel } = this.k,
      p = o.p,
      folding = o.r < 0,
      full = Math.abs(o.r),
      // It swells out of the size it had in the hands.
      r = Math.min(full, 0.075 + o.age * 1.7);
    let f = this.flights.get(o.id);
    if (!f) this.flights.set(o.id, (f = { from: [...p], last: [...p], dust: 0, seed: R() * 9 }));
    const step = sub(p, f.last),
      moved = len(step),
      way = sub(p, f.from),
      total = len(way),
      d: Vec3 = total > 0.05 ? [way[0] / total, way[1] / total, way[2] / total] : [0, 0, -1];
    this.orbs.add(p, r, Tone.Purple, (folding ? 3 : 1.9) * glare, f.seed);
    haze.lens(p, r * 4.2 + 0.4, r, folding ? 2.6 : 1.5);
    lamps.glow(
      `fly${o.id}`,
      p,
      LIGHT[Tone.Purple]!,
      (folding ? 1500 : 110 + 300 * r) * near(0.85, 1.15),
      15 + 9 * r,
      0.6 * r + 0.1,
      0.24,
      true,
    );
    if (total > 0.3) this.scars.follow(o.id, f.from, d, total, Math.max(r, HOLLOW.r0));

    // Lightning over its skin and into whatever it passes.
    if (R() < dt * 55) {
      const a = ball(),
        b = ball(),
        e: Vec3 = [a[0] * 0.8 + b[0] * 0.8, a[1] * 0.8 + b[1] * 0.8, a[2] * 0.8 + b[2] * 0.8],
        m = (r * near(1.05, 1.6)) / (len(e) + 0.01);
      this.strike(
        [a[0] * r, a[1] * r, a[2] * r],
        [e[0] * m, e[1] * m, e[2] * m],
        o.id,
        true,
        Tone.Purple,
        0.022 + r * 0.012,
        0.11,
        0.17,
      );
    }
    for (let i = 0; i < 3; i++) if (R() < dt * 34) this.arc(p, o.id, 2.5 + r * 4, r, Tone.Purple, 0.6 + 0.3 * r);

    // Matter from all around races into it, and embers are left behind.
    for (let i = this.k.n(dt * (folding ? 1500 : 420)); i > 0; i--) {
      const b = ball(),
        s = r * near(1.3, 3.4) + 0.4,
        v = near(9, 22) * (folding ? 1.6 : 1),
        ahead = folding ? 0 : s / v,
        q = add(add(p, b, s + r), d, folding ? 0 : near(0, 3));
      sparks.emit(
        Spark.Streak,
        ...q,
        -b[0] * v + (step[0] / dt) * 0.9,
        -b[1] * v + (step[1] / dt) * 0.9,
        -b[2] * v + (step[2] / dt) * 0.9,
        near(0.004, 0.011),
        Math.max(0.05, folding ? s / v : ahead),
        near(0.35, 0.85),
        0,
        0,
        0,
        Hue.Violet,
      );
    }
    for (let i = this.k.n(moved * 9); i > 0; i--) {
      const b = ball(),
        q = add(add(p, step, -R()), b, r * near(0.7, 1.05)),
        v = near(0.3, 3);
      sparks.emit(
        Spark.Ember,
        ...q,
        b[0] * v + d[0] * 2,
        b[1] * v + 0.5,
        b[2] * v + d[2] * 2,
        near(0.006, 0.017),
        near(0.9, 3.6),
        near(0.3, 0.75),
        1.1,
        -0.04,
        1,
        Hue.Violet,
      );
    }
    // Ground and floors under it: dust and grit are torn up on both sides.
    f.dust += moved;
    if (f.dust > 0.7) {
      const g = terrain.height(p[0], p[2]),
        down = this.k.air.vox.trace(p[0], p[1], p[2], 0, -1, 0, r + 2.4),
        floor = down > 0 ? p[1] - down : g,
        close = clamp01(1 - (p[1] - r - floor) / 2);
      if (close > 0 && Math.abs(p[0]) < 90 && Math.abs(p[2]) < 90)
        for (let i = this.k.n(3.4 * close + 1); i > 0; i--) {
          const side = R() < 0.5 ? 1 : -1,
            v = near(3, 10) * (0.5 + close),
            sx = -d[2] * side,
            sz = d[0] * side;
          puffs.emit({
            book: 'dust',
            p: [p[0] + sx * r * 0.7 - step[0] * R(), floor + 0.25, p[2] + sz * r * 0.7 - step[2] * R()],
            v: [sx * v + d[0] * 5, near(0.6, 3.4) * close, sz * v + d[2] * 5],
            size: near(1.1, 2.6) * (0.5 + 0.25 * r),
            tint: down > 0 && floor > g + 0.4 ? [0.38, 0.35, 0.31] : [0.24, 0.19, 0.14],
            life: near(1.2, 3.2),
            alpha: near(0.24, 0.5) * close,
            drag: 2.6,
            lift: 0.05,
            grow: 1.1,
            ease: 0.62,
            stretch: 0.05,
            fadeIn: 0.05,
            fadeOut: 0.66,
          });
        }
      if (close > 0.4) gravel.blow([p[0], floor, p[2]], r * 1.6, 4);
      smoke.add([p[0], floor + 0.5, p[2]], 0.8 + 0.3 * r, 0, 0.18 * close, 0, 2.5);
      f.dust = 0;
    }
    f.last = [...p];
  }

  /** Dust and light where masonry was erased. */
  bore(p: Vec3, dir: Vec3, r: number, count: number, tint: Vec3, tone: number = Tone.Purple): void {
    const { puffs, sparks } = this.k;
    for (let i = this.k.n(Math.min(9, 2 + count * 0.6)); i > 0; i--) {
      const b = ball(),
        v = near(3, 12);
      puffs.emit({
        book: 'dust',
        p: add(p, b, r * near(0.8, 1.2)),
        v: [b[0] * v + dir[0] * near(2, 12), b[1] * v * 0.7, b[2] * v + dir[2] * near(2, 12)],
        size: near(1.2, 2.8),
        tint,
        life: near(1.4, 3.6),
        alpha: near(0.25, 0.5),
        drag: 2.6,
        lift: -0.1,
        grow: 1,
        ease: 0.6,
        stretch: 0.04,
        fadeIn: 0.06,
        fadeOut: 0.66,
      });
    }
    for (let i = this.k.n(Math.min(60, 14 + count * 4)); i > 0; i--) {
      const b = ball(),
        v = near(2, 16);
      sparks.emit(
        Spark.Streak,
        ...add(p, b, r),
        b[0] * v + dir[0] * near(0, 20),
        b[1] * v + dir[1] * near(0, 20) + 1,
        b[2] * v + dir[2] * near(0, 20),
        near(0.004, 0.012),
        near(0.2, 1),
        near(0.5, 1),
        1,
        1,
        0,
        tone === Tone.Cyan && R() < 0.6 ? Hue.Fire : HUES[tone]!,
      );
    }
  }

  private burst(dt: number, glare: number): void {
    const { lamps } = this.k;
    for (let i = this.novas.length - 1; i >= 0; i--) {
      const v = this.novas[i]!,
        // The Kamehameha ends in a dome of light that stands for a moment before it goes out.
        dome = v.tone === Tone.Cyan;
      v.t += dt;
      const life = v.far ? 2.6 : dome ? 2.1 : 1.5,
        u = v.t / life;
      if (u >= 1) {
        this.novas.splice(i, 1);
        continue;
      }
      const s = v.s,
        ease = 1 - Math.exp(-v.t * (v.far ? 2.6 : 5.5)),
        fade = (1 - u) ** 2;
      // A white core, the plasma around it that thins out, and a front racing ahead.
      if (dome) {
        const grow = 1 - Math.exp(-v.t * 5.2),
          k = 1 - smoothstep(0.42, 1, u);
        this.orbs.add(v.p, (0.5 + 5.4 * grow) * s, v.tone, (1.3 * k + 2.6 * Math.exp(-v.t * 9)) * glare, v.seed);
        this.orbs.add(v.p, (0.7 + 6.4 * grow) * s, v.tone, 2.2 * k * glare, v.seed + 1, true);
      } else
        this.orbs.add(
          v.p,
          (0.6 + 3.8 * (1 - Math.exp(-v.t * 13))) * s * (1 - 0.5 * smoothstep(0.35, 1, u)),
          v.tone,
          (5 * Math.exp(-v.t * 8) + 2 * fade ** 3) * glare,
          v.seed,
        );
      this.orbs.add(v.p, (1.5 + 14 * ease) * s, v.tone, 2.6 * fade * fade * (1 - u) * glare, v.seed + 2, true);
      if (!v.far) {
        lamps.glow(
          `nova${v.seed}`,
          [v.p[0], v.p[1] + (dome ? 3.4 : 0.9) * s, v.p[2]],
          LIGHT[v.tone]!,
          2600 * s * s * (dome ? 1 - smoothstep(0.35, 1, u) : Math.exp(-v.t * 3.4)),
          44,
          1.6,
          0.4,
          true,
        );
        if (v.t < 0.7)
          for (let j = 0; j < 3; j++) if (R() < dt * 40) this.arc(v.p, HELD - 1, near(5, 13) * s, 0.6, v.tone, 1.9);
      }
    }
  }
  clear(): void {
    this.bolts.length = 0;
    this.novas.length = 0;
    this.flights.clear();
    this.scars.clear();
    this.held = [];
    this.free = [];
    this.charge = this.dim = 0;
  }
}
const ZERO: Vec3 = [0, 0, 0];
