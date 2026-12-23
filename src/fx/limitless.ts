import type { Light } from '../shared/arts';
import { clamp01, smoothstep, type Vec3 } from '../shared/vec';
import { add, ball, len, LIGHT, near, R, sub, type HollowFx, type HollowKit } from './hollow';
import { Tone } from './orbs';
import { Hue, Spark } from './sparks';

interface Well {
  last: Vec3;
  seed: number;
  /** Time to the next ring that falls in. */
  ring: number;
  rings: { t: number }[];
}
interface Shell {
  p: Vec3;
  t: number;
  life: number;
  from: number;
  to: number;
  tone: number;
  power: number;
  seed: number;
}
const ARMS = 9,
  JOINTS = 11;

/** What is seen of Blue and Red once they have left the hands. */
export class LimitlessFx {
  private wells: Light[] = [];
  private reds: Light[] = [];
  private readonly state = new Map<number, Well>();
  private readonly shells: Shell[] = [];
  private time = 0;

  constructor(
    private readonly k: HollowKit,
    private readonly hollow: HollowFx,
  ) {}
  draw(wells: Light[], reds: Light[]): void {
    this.wells = wells;
    this.reds = reds;
  }

  update(dt: number): void {
    this.time += dt;
    for (const w of this.wells) this.pull(w, dt);
    for (const o of this.reds) this.bolt(o, dt);
    for (const id of this.state.keys())
      if (![...this.wells, ...this.reds].some((x) => x.id === id)) this.state.delete(id);
    const glare = this.hollow.glare;
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i]!;
      s.t += dt;
      const u = s.t / s.life;
      if (u >= 1) this.shells.splice(i, 1);
      else if (u > 0)
        this.hollow.orbs.add(
          s.p,
          s.from + (s.to - s.from) * (1 - (1 - u) ** 2.4),
          s.tone,
          s.power * (1 - u) ** 2 * glare,
          s.seed,
          true,
        );
    }
    this.wells = [];
    this.reds = [];
  }
  private known(o: Light): Well {
    let w = this.state.get(o.id);
    if (!w) this.state.set(o.id, (w = { last: [...o.p], seed: R() * 9, ring: 0, rings: [] }));
    return w;
  }

  // ------------------------------------------------------------------ Blue
  private pull(o: Light, dt: number): void {
    const { sparks, haze, lamps, puffs, gravel, terrain, air } = this.k,
      p = o.p,
      w = this.known(o),
      crush = o.r < 0 ? 1 - -o.r : 0,
      grow = smoothstep(0, 1.3, o.age),
      power = grow * (1 + 1.6 * crush),
      // The core sinks into itself while it crushes what it caught.
      r = (0.05 + 0.5 * grow) * (1 - 0.62 * crush),
      ball0 = 1 + Math.cbrt(Math.min(o.extra, 160)) * 0.38,
      size = ball0 * (1 - 0.55 * crush) * (0.4 + 0.6 * grow),
      glare = this.hollow.glare,
      drift = sub(p, w.last),
      a = o.age * 0.9,
      // The same leaning axis that the stones circle around.
      A: Vec3 = [Math.sin(a) * 0.45, 0.86, Math.cos(a * 1.3) * 0.45],
      al = len(A),
      N: Vec3 = [A[0] / al, A[1] / al, A[2] / al],
      X0: Vec3 = [N[1], -N[0], 0],
      xl = len(X0),
      X: Vec3 = [X0[0] / xl, X0[1] / xl, 0],
      Y: Vec3 = [N[1] * X[2] - N[2] * X[1], N[2] * X[0] - N[0] * X[2], N[0] * X[1] - N[1] * X[0]];
    this.hollow.orbs.add(p, r, Tone.Blue, (4.6 + 4 * crush) * glare, w.seed);
    sparks.once(Spark.Glow, ...p, r * near(4.4, 5), [0.35 * power * glare, 2.2 * power * glare, 8 * power * glare]);
    haze.lens(p, r * 5 + 3.4 * grow, r, 1.1 + 0.9 * power);
    haze.once(...p, size * 1.7, 0.7 * grow, w.seed);
    lamps.glow(
      `well${o.id}`,
      p,
      LIGHT[Tone.Blue]!,
      (130 + 380 * grow + 900 * crush) * near(0.85, 1.15),
      26,
      0.7,
      0.28,
      true,
    );
    // Arms of light wind into the core.
    for (let i = 0; i < ARMS; i++) {
      const tilt = (i % 3) * 0.5 - 0.5,
        phase = (i / ARMS) * 6.283 + w.seed,
        reach = size * (1.5 + 0.5 * Math.sin(i * 2.4 + this.time * 1.3));
      let last: Vec3 | null = null;
      for (let j = 0; j <= JOINTS; j++) {
        const u = j / JOINTS,
          s = r * 0.7 + (reach - r * 0.7) * u ** 1.35,
          turn = phase + this.time * 7.5 - 2.7 * Math.log(0.35 + u * 3),
          c = Math.cos(turn) * s,
          t = Math.sin(turn) * s,
          h = tilt * Math.sin(turn * 0.5 + i) * s * 0.7,
          q: Vec3 = [
            p[0] + X[0] * c + Y[0] * t + N[0] * h,
            p[1] + X[1] * c + Y[1] * t + N[1] * h,
            p[2] + X[2] * c + Y[2] * t + N[2] * h,
          ];
        if (last) {
          const k = (1 - u) ** 1.3 * grow * (0.5 + 0.5 * Math.sin(i * 1.7 + this.time * 5)) * (1 + crush);
          sparks.segment(q, last, 0.03 + 0.05 * (1 - u), [1.6 * k * glare, 9 * k * glare, 30 * k * glare]);
        }
        last = q;
      }
    }
    // Everything falls towards it: light, dust, and grit off the floor.
    for (let i = this.k.n(dt * (260 + 520 * power)); i > 0; i--) {
      const e = ball(),
        s = near(1.6, 7.5) * (0.4 + 0.6 * grow),
        v = near(6, 17) * (0.5 + 0.5 * power),
        T: Vec3 = [N[1] * e[2] - N[2] * e[1], N[2] * e[0] - N[0] * e[2], N[0] * e[1] - N[1] * e[0]];
      sparks.emit(
        Spark.Streak,
        ...add(p, e, s),
        -e[0] * v + T[0] * v * 0.45 + drift[0] / Math.max(dt, 1e-3),
        -e[1] * v + T[1] * v * 0.45 + drift[1] / Math.max(dt, 1e-3),
        -e[2] * v + T[2] * v * 0.45 + drift[2] / Math.max(dt, 1e-3),
        near(0.003, 0.01),
        (s - r) / v,
        near(0.3, 0.8),
        0,
        0,
        0,
        Hue.Blue,
      );
    }
    for (let i = this.k.n(dt * 24 * grow); i > 0; i--) {
      const e = ball(),
        s = near(3, 7),
        q = add(p, e, s),
        v = near(4, 8);
      q[1] = Math.max(q[1], terrain.height(q[0], q[2]) + 0.2);
      if (air.vox.solidAt(q[0], q[1], q[2])) continue;
      puffs.emit({
        book: 'dust',
        p: q,
        v: [-e[0] * v + N[2] * 2, -e[1] * v, -e[2] * v - N[0] * 2],
        size: near(0.8, 1.9),
        tint: [0.3, 0.3, 0.33],
        life: (s / v) * near(0.8, 1.1),
        alpha: near(0.14, 0.32),
        drag: 0.1,
        lift: 0,
        grow: -0.5,
        ease: 1,
        stretch: 0.09,
        fadeIn: 0.3,
        fadeOut: 0.35,
      });
    }
    if (R() < dt * 9 * grow) gravel.blow(p, 6.5, -5);
    // Rings of light sink into the core.
    w.ring -= dt;
    if (w.ring < 0) {
      w.ring = 0.5 - 0.34 * crush;
      w.rings.push({ t: 0 });
    }
    w.rings = w.rings.filter((x) => (x.t += dt * (1 + 2 * crush)) < 0.55);
    for (const x of w.rings) {
      const u = x.t / 0.55;
      this.hollow.orbs.add(
        p,
        r + size * 1.5 * (1 - u) ** 1.6,
        Tone.Blue,
        0.55 * u * grow * glare,
        w.seed + x.t * 0.2,
        true,
      );
    }
    if (R() < dt * (7 + 24 * crush)) this.hollow.arc(p, -2, 3 + size * 1.5, r, Tone.Blue, 0.75);
    if (R() < dt * 26) {
      const e = ball(),
        q = ball();
      this.hollow.strike(add(p, e, r), add(p, q, size * near(0.7, 1.3)), -2, false, Tone.Blue, 0.028, 0.12, 0.22);
    }
    w.last = [...p];
  }
  /** Blue lets go: everything it held is hurled away. */
  hurl(p: Vec3, kg: number): void {
    const { sparks, puffs, haze, lamps, gravel } = this.k,
      s = Math.cbrt(kg / 8);
    lamps.flash(p, 4 * s, LIGHT[Tone.Blue]!);
    sparks.emit(Spark.Glow, ...p, 0, 0, 0, 7 * s, 0.16, 0.5, 0, 0, 0, Hue.Blue);
    this.shells.push(
      { p: [...p], t: 0, life: 0.32, from: 0.4, to: 8 * s, tone: Tone.Blue, power: 2.4, seed: R() * 9 },
      { p: [...p], t: -0.07, life: 0.4, from: 0.4, to: 13 * s, tone: Tone.Blue, power: 0.8, seed: R() * 9 },
    );
    haze.burst(p, 5 * s, 2, 0.6);
    puffs.blow(p, 8 * s, 16 * s);
    gravel.blow(p, 9 * s, 10 * s);
    for (let i = this.k.n(220); i > 0; i--) {
      const d = ball(),
        v = near(5, 38) * s;
      sparks.emit(
        Spark.Streak,
        ...add(p, d, 0.4),
        d[0] * v,
        d[1] * v + 1,
        d[2] * v,
        near(0.005, 0.017),
        near(0.25, 1.1),
        near(0.5, 1),
        1.5,
        0.5,
        0.5,
        Hue.Blue,
      );
    }
    for (let i = this.k.n(20); i > 0; i--) {
      const d = ball(),
        v = near(5, 15) * s;
      puffs.emit({
        book: 'dust',
        p: add(p, d, 1),
        v: [d[0] * v, d[1] * v * 0.7, d[2] * v],
        size: near(1.4, 3) * s,
        tint: [0.35, 0.34, 0.34],
        life: near(1.2, 3),
        alpha: near(0.2, 0.45),
        drag: 3,
        lift: 0.05,
        grow: 1,
        ease: 0.62,
        stretch: 0.04,
        fadeIn: 0.06,
        fadeOut: 0.66,
      });
    }
  }

  // ------------------------------------------------------------------ Red
  /** The orb on its way: a spark of red that outruns its own light. */
  private bolt(o: Light, dt: number): void {
    const { sparks, haze, lamps } = this.k,
      w = this.known(o),
      p = o.p,
      way = sub(p, w.last),
      l = len(way),
      glare = this.hollow.glare,
      r = 0.05 + 0.13 * clamp01(o.age * 9);
    this.hollow.orbs.add(p, r, Tone.Red, 2.6 * glare, w.seed);
    haze.lens(p, 1.7, r, -1.4);
    sparks.once(Spark.Glow, ...p, 1.1 * near(0.9, 1.1), [9 * glare, 0.6 * glare, 0.35 * glare]);
    lamps.glow(`red${o.id}`, p, LIGHT[Tone.Red]!, 520 * near(0.85, 1.15), 22, 0.4, 0.25, true);
    if (l > 0.02) {
      const from = add(p, way, -Math.min(4, 4.5 / l));
      sparks.segment(from, p, 0.09, [34, 3.4, 1.6]);
      sparks.segment(add(p, way, -Math.min(1.6, 1.8 / l)), p, 0.15, [60, 7, 3.4]);
      for (let i = this.k.n(l * 12); i > 0; i--) {
        const e = ball(),
          v = near(0.6, 7);
        sparks.emit(
          Spark.Streak,
          ...add(p, way, -R()),
          e[0] * v,
          e[1] * v,
          e[2] * v,
          near(0.003, 0.01),
          near(0.15, 0.7),
          near(0.5, 1),
          2,
          0.2,
          0.5,
          Hue.Red,
        );
      }
    }
    if (R() < dt * 40) this.hollow.arc(p, -2, 3.5, r, Tone.Red, 0.6);
    w.last = [...p];
  }
  /** The push: a red front that runs ahead along `d` and takes everything with it. */
  repel(p: Vec3, d: Vec3): void {
    const { sparks, puffs, haze, gravel, smoke } = this.k;
    // The light stands clear of what was hit.
    this.hollow.nova(add(p, d, -1.1), 13, Tone.Red);
    sparks.emit(Spark.Glow, ...add(p, d, -1), 0, 0, 0, 7, 0.3, 0.7, 0, 0, 0, Hue.Red);
    for (let i = 0; i < 4; i++)
      this.shells.push({
        p: add(p, d, i * 1.5),
        t: -0.035 * i,
        life: 0.5 + 0.1 * i,
        from: 0.3,
        to: 4 + 2.6 * i,
        tone: Tone.Red,
        power: 3.4 - 0.6 * i,
        seed: R() * 9,
      });
    haze.burst(add(p, d, 1.5), 6.5, 2.6, 0.7);
    puffs.blow(p, 11, 26);
    gravel.blow(add(p, d, -1), 11, 15);
    for (let i = this.k.n(420); i > 0; i--) {
      const b = ball(),
        ahead = R() < 0.7,
        v = near(8, 62),
        k = ahead ? 0.55 : 1;
      sparks.emit(
        Spark.Streak,
        ...add(p, b, 0.3),
        (b[0] * k + (ahead ? d[0] : 0)) * v,
        (b[1] * k + (ahead ? d[1] : 0)) * v + 1,
        (b[2] * k + (ahead ? d[2] : 0)) * v,
        near(0.006, 0.021),
        near(0.25, 1.3),
        near(0.55, 1),
        near(0.8, 2),
        0.6,
        0.5,
        Hue.Red,
      );
    }
    for (let i = this.k.n(46); i > 0; i--) {
      const b = ball(),
        ahead = R() < 0.65,
        v = ahead ? near(12, 34) : near(6, 16),
        k = ahead ? 0.5 : 1;
      puffs.emit({
        book: 'dust',
        p: add(p, b, near(0.4, 1.4)),
        v: [
          (b[0] * k + (ahead ? d[0] : 0)) * v,
          (b[1] * k * 0.8 + (ahead ? d[1] : 0)) * v,
          (b[2] * k + (ahead ? d[2] : 0)) * v,
        ],
        size: near(1.6, 3.6),
        tint: [0.38, 0.33, 0.3],
        life: near(1.5, 4.2),
        alpha: near(0.3, 0.6),
        drag: 3,
        lift: 0.1,
        grow: 1,
        ease: 0.62,
        stretch: 0.05,
        delay: near(0, 0.04),
        fadeIn: 0.05,
        fadeOut: 0.66,
      });
    }
    smoke.add(p, 2, 0.05, 1, 0.2, 10);
    for (let i = 0; i < 14; i++) this.hollow.arc(p, -2, near(4, 10), 0.2, Tone.Red, 2);
  }
  clear(): void {
    this.state.clear();
    this.shells.length = 0;
    this.wells = [];
    this.reds = [];
  }
}
