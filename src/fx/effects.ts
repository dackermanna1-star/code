import type * as THREE from 'three';
import type { Lamps } from '../game/lamps';
import type { SimClient, SimListener } from '../game/simclient';
import type { Soot } from '../game/soot';
import type { Pipeline } from '../render/pipeline';
import type { Land } from '../render/land';
import { U } from '../render/gfx';
import { Mat, MATERIALS } from '../shared/materials';
import { qrotv, type Vec3 } from '../shared/vec';
import { FIRE, PROJ, PUFF, Puff, type SimEvent, type StepMsg } from '../sim/protocol';
import type { Air } from './air';
import { Bit, Gravel } from './gravel';
import { Haze } from './haze';
import { BLADE } from '../shared/arts';
import { Gates } from './gates';
import { HollowFx, type HollowKit } from './hollow';
import { KameFx } from './kame';
import { LimitlessFx } from './limitless';
import { Tone } from './orbs';
import { Puffs } from './puffs';
import { SmokeVolume } from './smoke';
import { Spark, Sparks } from './sparks';

export interface FxQuality {
  puffs: number;
  sparks: number;
  gravel: number;
  smoke: boolean;
  smokeIterations: number;
}

const R = Math.random,
  spread = (k: number): number => (R() - 0.5) * 2 * k,
  near = (a: number, b: number): number => a + R() * (b - a);
const ball = (): Vec3 => {
  const z = 2 * R() - 1,
    a = R() * 6.2832,
    r = Math.sqrt(1 - z * z);
  return [Math.cos(a) * r, z, Math.sin(a) * r];
};
/** Colour of the dust a material leaves behind, and of its fresh chips. */
const DUST: Vec3[] = MATERIALS.map((m) => {
  const g = (m.albedo[0] + m.albedo[1] + m.albedo[2]) / 3,
    k = m.sound === 'stone' ? 0.95 : 0.8;
  return m.albedo.map((c) => Math.min(0.7, (c * 0.55 + g * 0.2 + 0.11) * k)) as Vec3;
});
const CHIP: Vec3[] = MATERIALS.map(
  (m) => m.albedo.map((c) => Math.min(0.9, c * (m.sound === 'wood' ? 1.5 : 1.12))) as Vec3,
);
DUST[Mat.Earth] = [0.2, 0.15, 0.105];
CHIP[Mat.Earth] = [0.16, 0.115, 0.08];
const SPRAY: Vec3 = [0.72, 0.8, 0.83];
const SOOT: Vec3 = [0.075, 0.07, 0.066],
  SMOKE: Vec3 = [0.4, 0.39, 0.38],
  TRAIL: Vec3 = [0.23, 0.22, 0.21];

/** Turns what the simulation reports into fire, smoke, dust and light. */
export class Effects implements SimListener {
  readonly puffs: Puffs;
  readonly sparks: Sparks;
  readonly gravel: Gravel;
  readonly smoke: SmokeVolume;
  readonly haze: Haze;
  readonly hollow: HollowFx;
  readonly kame: KameFx;
  readonly limitless: LimitlessFx;
  readonly gates: Gates;
  /** Fraction of particles to emit; lowered by the governor when frames get long. */
  scale = 1;
  private fires: Float32Array | null = null;
  private readonly shocks: { p: Vec3; t: number; s: number }[] = [];
  private readonly trails = new Map<number, Vec3>();
  private time = 0;
  private smokeAt = 0;
  private emberDebt = 0;
  private readonly seen = new Set<number>();

  constructor(
    r: THREE.WebGLRenderer,
    private readonly pipe: Pipeline,
    books: THREE.Texture,
    private readonly air: Air,
    private readonly lamps: Lamps,
    private readonly soot: Soot,
    private readonly terrain: Land,
    private readonly sim: SimClient,
    private readonly q: FxQuality,
  ) {
    const u = pipe.shared;
    this.puffs = new Puffs(Math.min(4000, q.puffs * 2), u, books, air);
    this.sparks = new Sparks(q.sparks, u, air);
    this.gravel = new Gravel(q.gravel, u, air, (x, z) => terrain.height(x, z));
    this.haze = new Haze(u);
    this.smoke = new SmokeVolume(r, u, air);
    this.smoke.enabled = q.smoke;
    this.smoke.iterations = q.smokeIterations;
    pipe.fx.add(this.puffs.mesh);
    pipe.sparks.add(this.sparks.mesh);
    pipe.gExtra.add(this.gravel.mesh);
    pipe.distort.add(this.haze.mesh);
    const kit: HollowKit = {
      pipe,
      puffs: this.puffs,
      sparks: this.sparks,
      gravel: this.gravel,
      haze: this.haze,
      smoke: this.smoke,
      lamps,
      air,
      terrain,
      n: (count) => this.n(count),
    };
    this.hollow = new HollowFx(kit, u);
    this.kame = new KameFx(kit, this.hollow, u, (p, r, amount) => this.soot.add(p, r, amount, this.air.vox));
    this.limitless = new LimitlessFx(kit, this.hollow);
    this.gates = new Gates(kit, this.hollow, u);
  }
  /** Shift between a projectile's simulated and drawn position. */
  nudge: ((id: number) => Vec3 | null) | null = null;
  private n(count: number): number {
    const x = count * this.scale;
    return Math.floor(x) + (R() < x % 1 ? 1 : 0);
  }

  event(e: SimEvent): void {
    switch (e.k) {
      case 'boom':
        if (e.kind === 'purple') {
          this.hollow.nova(e.pos, e.kg);
          if (e.kg < 400) {
            this.shock(e.pos, 2.2);
            this.soot.add(e.pos, 4, 0.35, this.air.vox);
          }
        } else if (e.kind === 'beam') {
          this.hollow.nova(e.pos, e.kg, Tone.Cyan);
          if (e.kg < 400) {
            this.shock(e.pos, 0.7 * Math.cbrt(e.kg));
            this.soot.add(e.pos, 1.3 * Math.cbrt(e.kg), 0.5, this.air.vox);
          }
        } else if (e.kind === 'blue') {
          this.limitless.hurl(e.pos, e.kg);
          this.shock(e.pos, 1);
        } else if (e.kind === 'red') {
          this.limitless.repel(e.pos, e.normal);
          this.shock(e.pos, 2);
        } else this.explode(e.pos, e.kg, e.normal, e.mat, e.confined, e.ground);
        break;
      case 'scorch':
        this.soot.add(e.pos, e.r * 1.5, e.amount, this.air.vox);
        break;
      case 'crater':
        this.terrain.crater(e.pos[0], e.pos[2], e.r, e.depth);
        this.gravel.wake(e.pos, e.r * 1.6);
        break;
      case 'cut':
        this.terrain.cut(e.pos, e.to, e.r);
        this.gravel.wake(e.pos, e.r * 1.6);
        break;
      case 'bore':
        this.hollow.bore(e.pos, e.dir, e.r, e.count, DUST[e.mat] ?? DUST[0]!, e.hot ? Tone.Cyan : Tone.Purple);
        break;
      case 'strike':
        this.gates.strike(
          e.pos,
          e.dir,
          e.normal,
          DUST[e.mat] ?? DUST[0]!,
          MATERIALS[e.mat]?.sound === 'stone',
          e.blade >= BLADE.noble,
        );
        break;
      case 'collapse':
        this.collapse(e.pos, e.mass, e.count);
        break;
      case 'creak':
        for (let i = this.n(2 + e.load * 3); i > 0; i--) this.trickle(e.pos, e.wood ? Mat.Oak : Mat.Limestone);
        break;
      case 'hit':
        if (e.speed > 3 && (MATERIALS[e.a]?.sound === 'metal' || MATERIALS[e.b]?.sound === 'metal'))
          for (let i = this.n(Math.min(14, e.speed)); i > 0; i--) {
            const d = ball();
            this.sparks.emit(
              Spark.Streak,
              ...e.pos,
              d[0] * near(1, 4),
              Math.abs(d[1]) * near(1, 4),
              d[2] * near(1, 4),
              0.004,
              near(0.15, 0.45),
              0.55,
            );
          }
        break;
      case 'splash':
        this.splash(e.pos, e.power);
        break;
      case 'spill':
        this.pour(e.pos, e.flow);
        break;
      case 'reset':
        this.clear();
        break;
    }
  }

  /** Crown of drops and spray. */
  private splash(p: Vec3, power: number): void {
    const s = Math.sqrt(power);
    for (let i = this.n(5 + power * 5); i > 0; i--) {
      const a = near(0, 6.28),
        k = near(0.3, 1.1) * s;
      this.gravel.emit(
        Bit.Shard,
        p[0] + Math.cos(a) * 0.15 * s,
        p[1] + 0.03,
        p[2] + Math.sin(a) * 0.15 * s,
        Math.cos(a) * k,
        near(0.9, 2.3) * s,
        Math.sin(a) * k,
        near(0.006, 0.016) * (0.8 + s * 0.16),
        [0.5, 0.62, 0.66],
      );
    }
    if (power < 1.5) return;
    for (let i = this.n(3 + power * 0.7); i > 0; i--) {
      const d = ball();
      this.puffs.emit({
        book: 'dust',
        p: [p[0] + d[0] * 0.2 * s, p[1] + 0.1 * s, p[2] + d[2] * 0.2 * s],
        v: [d[0] * 0.7 * s, near(0.8, 2.2) * s, d[2] * 0.7 * s],
        size: near(0.35, 0.7) * s,
        tint: SPRAY,
        life: near(0.5, 1.1),
        alpha: 0.5,
        drag: 1.6,
        lift: -5,
        stretch: 0.1,
      });
    }
  }
  /** Water that runs out below a broken basin. */
  private pour(p: Vec3, flow: number): void {
    const s = Math.min(1.4, 0.35 + Math.sqrt(flow) * 0.5);
    for (let i = this.n(3); i > 0; i--) {
      const d = ball();
      this.puffs.emit({
        book: 'dust',
        p: [p[0] + d[0] * 0.35 * s, p[1] - 0.25, p[2] + d[2] * 0.35 * s],
        v: [d[0] * 0.35, -2.2 - R(), d[2] * 0.35],
        size: near(0.4, 0.75) * s,
        tint: SPRAY,
        life: near(0.5, 0.9),
        alpha: 0.6,
        drag: 0.25,
        lift: -7,
        stretch: 0.22,
      });
    }
    for (let i = this.n(5); i > 0; i--)
      this.gravel.emit(
        Bit.Shard,
        p[0] + near(-0.4, 0.4) * s,
        p[1] - 0.2,
        p[2] + near(-0.4, 0.4) * s,
        near(-0.5, 0.5),
        -1.5,
        near(-0.5, 0.5),
        near(0.008, 0.02),
        [0.5, 0.62, 0.66],
      );
  }

  /** Pressure front that bends the light it passes. */
  shock(p: Vec3, s: number): void {
    this.shocks.push({ p, t: 0, s });
    if (this.shocks.length > 4) this.shocks.shift();
  }
  private explode(at: Vec3, kg: number, nrm: Vec3, mat: number, confined: number, ground: boolean): void {
    const s = Math.cbrt(kg / 6),
      { puffs, sparks, smoke } = this,
      n = nrm,
      p: Vec3 = [at[0] + n[0] * 0.45 * s, at[1] + n[1] * 0.45 * s, at[2] + n[2] * 0.45 * s],
      earth = mat === Mat.Earth,
      dust = DUST[mat] ?? DUST[0]!,
      stone = MATERIALS[mat]?.sound === 'stone' || earth;
    this.lamps.flash(p, kg);
    puffs.blow(p, 7 * s, 16 * s);
    this.shock(p, s);
    sparks.emit(Spark.Glow, ...p, 0, 0, 0, 2.6 * s, 0.09, 1.7, 0, 0);
    sparks.emit(Spark.Glow, ...p, 0, 0, 0, 6 * s, 0.05, 0.4, 0, 0);
    // Fireball lobes, biased away from the surface that was hit.
    for (let i = 7 + Math.round(3 * confined); i > 0; i--) {
      const d = ball(),
        v: Vec3 = [d[0] + n[0] * 0.8, d[1] * 0.8 + n[1] * 0.8 + 0.15, d[2] + n[2] * 0.8],
        k = near(5, 11) * s;
      puffs.emit({
        book: 'blast',
        p: [p[0] + v[0] * 0.3 * s, p[1] + v[1] * 0.3 * s, p[2] + v[2] * 0.3 * s],
        v: [v[0] * k, v[1] * k, v[2] * k],
        size: near(3.3, 5.4) * s,
        tint: SOOT,
        life: near(2.3, 3.8) * Math.sqrt(s),
        heat: near(1.05, 1.5),
        alpha: 0.95,
        drag: 4.6,
        lift: near(1.4, 2.8),
        ease: 0.86,
        grow: 0.35,
        fadeOut: 0.55,
      });
    }
    // Pulverised material shot out of the impact.
    const jets = this.n(earth ? 16 : stone ? 13 : 7);
    for (let i = 0; i < jets; i++) {
      const d = ball(),
        k = near(6, 24) * s,
        up = earth ? 1.5 : 0,
        v: Vec3 = [
          (d[0] * 0.75 + n[0] * 1.2) * k,
          (d[1] * 0.75 + n[1] * 1.2 + up * R()) * k,
          (d[2] * 0.75 + n[2] * 1.2) * k,
        ];
      const far = (near(0.6, 1.3) * s) / Math.hypot(...v);
      puffs.emit({
        book: 'dust',
        p: [p[0] + v[0] * far, p[1] + v[1] * far, p[2] + v[2] * far],
        v,
        size: near(1.5, 3.4) * s,
        tint: dust,
        life: near(1.6, 3.8),
        alpha: near(0.45, 0.8),
        drag: near(3, 4.6),
        lift: -0.35,
        stretch: 0.05,
        grow: 0.8,
        ease: 0.62,
        delay: near(0.02, 0.14),
        fadeIn: 0.09,
        fadeOut: 0.65,
      });
    }
    // Shock sweeping dust off the floor.
    if (ground || p[1] - this.terrain.height(p[0], p[2]) < 2.2)
      for (let i = this.n(16); i > 0; i--) {
        const a = R() * 6.283,
          k = near(9, 19) * s,
          c = Math.cos(a),
          t = Math.sin(a);
        puffs.emit({
          book: 'dust',
          p: [p[0] + c * 0.9 * s, p[1] - 0.35 * s, p[2] + t * 0.9 * s],
          v: [c * k, near(0, 0.9), t * k],
          size: near(1.3, 2.5) * s,
          tint: earth ? dust : [0.34, 0.3, 0.25],
          life: near(1.2, 2.8),
          alpha: near(0.22, 0.45),
          delay: near(0.02, 0.06),
          fadeIn: 0.06,
          drag: 3.4,
          lift: 0.12,
          grow: 1,
          ease: 0.6,
          stretch: 0.03,
          fadeOut: 0.7,
        });
      }
    for (let i = this.n(150 * s); i > 0; i--) {
      const d = ball(),
        k = near(6, 46) * Math.sqrt(s) * (0.4 + 0.6 * R());
      sparks.emit(
        Spark.Streak,
        ...p,
        (d[0] + n[0] * 0.7) * k,
        (d[1] + n[1] * 0.7 + 0.12) * k,
        (d[2] + n[2] * 0.7) * k,
        near(0.004, 0.012),
        near(0.25, 1.5),
        near(0.55, 1),
        near(0.8, 2.6),
        1,
      );
    }
    for (let i = this.n(46 * s); i > 0; i--) {
      const d = ball(),
        k = near(1, 7);
      sparks.emit(
        Spark.Ember,
        p[0] + d[0] * s,
        p[1] + d[1] * s,
        p[2] + d[2] * s,
        d[0] * k,
        Math.abs(d[1]) * k + 1,
        d[2] * k,
        near(0.006, 0.016),
        near(1.2, 4.5),
        near(0.3, 0.6),
        1.4,
        -0.05,
        1,
      );
    }
    const chip = CHIP[mat] ?? CHIP[0]!;
    this.gravel.blow(at, 7 * s, 9 * s);
    for (let i = this.n(earth ? 90 : 60); i > 0; i--) {
      const d = ball(),
        k = near(3, 21) * Math.sqrt(s);
      this.gravel.emit(
        MATERIALS[mat]?.sound === 'wood' ? Bit.Splinter : Bit.Stone,
        ...p,
        (d[0] + n[0]) * k,
        (d[1] + n[1] + 0.35) * k,
        (d[2] + n[2]) * k,
        near(0.012, 0.05) * (R() < 0.1 ? 2 : 1),
        chip,
      );
    }
    smoke.add(p, 1.5 * s, 1.5 * (1 + confined), stone ? 1.5 : 0.4, 2.1, 11 * s);
    for (let i = 0; i < 4; i++) {
      const d = ball();
      smoke.add(
        [p[0] + (d[0] + n[0]) * 1.4 * s, p[1] + (d[1] + n[1]) * 1.2 * s + 0.4, p[2] + (d[2] + n[2]) * 1.4 * s],
        1.3 * s,
        0.55,
        stone ? 0.8 : 0.2,
        0.7,
        2.5,
      );
    }
    this.haze.burst(p, 3.6 * s, 1.5, 1.5);
    this.soot.add(p, 2.7 * s, 0.75, this.air.vox);
  }

  /** Launch blast: gas and flash at the muzzle, and the jet behind a recoilless launcher. */
  launch(kind: 'rocket' | 'shell', front: Vec3, back: Vec3, d: Vec3): void {
    const { puffs, sparks, smoke } = this,
      rocket = kind === 'rocket',
      cone = (
        p: Vec3,
        s: 1 | -1,
        count: number,
        lo: number,
        hi: number,
        size: number,
        alpha: number,
        wide: number,
        life: number,
      ): void => {
        for (let i = this.n(count); i > 0; i--) {
          const b = ball(),
            k = near(lo, hi) * s;
          puffs.emit({
            book: 'smoke',
            p: [p[0] + d[0] * s * 0.12, p[1] + d[1] * s * 0.12, p[2] + d[2] * s * 0.12],
            v: [(d[0] + b[0] * wide) * k, (d[1] + b[1] * wide) * k, (d[2] + b[2] * wide) * k],
            size: size * near(0.7, 1.35),
            tint: SMOKE,
            life: life * near(0.7, 1.4),
            alpha: alpha * near(0.6, 1),
            drag: 5,
            lift: 0.18,
            wind: 0.5,
            grow: 2.2,
            ease: 0.6,
            fadeIn: 0.03,
            fadeOut: 0.8,
          });
        }
      };
    if (!rocket) {
      sparks.emit(Spark.Glow, ...front, 0, 0, 0, 0.17, 0.04, 0.5, 0, 0);
      cone(front, 1, 6, 3, 11, 0.3, 0.36, 0.26, 1.2);
      this.lamps.muzzle(front, 14, 0.08);
      smoke.add([front[0] + d[0], front[1] + d[1], front[2] + d[2]], 0.7, 0.04, 0.05, 0.05, 1);
      return;
    }
    this.lamps.muzzle(back, 170, 0.2);
    this.lamps.muzzle(front, 46, 0.1);
    sparks.emit(Spark.Glow, ...front, 0, 0, 0, 0.55, 0.05, 0.8, 0, 0);
    sparks.emit(Spark.Glow, ...back, 0, 0, 0, 1.5, 0.08, 1.2, 0, 0);
    puffs.emit({
      book: 'blast',
      p: back,
      v: [-d[0] * 9, -d[1] * 9, -d[2] * 9],
      size: 1.5,
      tint: SOOT,
      life: 0.7,
      heat: 0.9,
      alpha: 0.8,
      drag: 5,
      lift: 0.6,
      ease: 0.8,
      grow: 0.8,
      fadeOut: 0.6,
    });
    cone(front, 1, 6, 2, 9, 0.55, 0.36, 0.3, 1.6);
    cone(back, -1, 18, 5, 24, 1.05, 0.62, 0.36, 2.6);
    for (let i = this.n(46); i > 0; i--) {
      const b = ball(),
        k = near(8, 34);
      sparks.emit(
        Spark.Streak,
        ...back,
        (-d[0] + b[0] * 0.34) * k,
        (-d[1] + b[1] * 0.34) * k,
        (-d[2] + b[2] * 0.34) * k,
        0.005,
        near(0.08, 0.5),
        near(0.5, 0.95),
        1.4,
        1,
      );
    }
    // The jet lifts dust off the ground behind the shooter.
    const g = this.terrain.height(back[0], back[2]);
    if (back[1] - g < 2.6)
      for (let i = this.n(9); i > 0; i--) {
        const b = ball(),
          k = near(4, 12);
        puffs.emit({
          book: 'dust',
          p: [back[0] - d[0] * near(0.5, 2.5) + b[0] * 0.5, g + 0.25, back[2] - d[2] * near(0.5, 2.5) + b[2] * 0.5],
          v: [(-d[0] + b[0] * 0.8) * k, near(0.3, 1.6), (-d[2] + b[2] * 0.8) * k],
          size: near(0.9, 1.9),
          tint: DUST[Mat.Earth]!,
          life: near(1.2, 2.8),
          alpha: near(0.25, 0.5),
          drag: 3,
          lift: 0.05,
          grow: 1.1,
          ease: 0.6,
          fadeIn: 0.05,
          fadeOut: 0.7,
        });
      }
    smoke.add([back[0] - d[0] * 1.2, back[1] - d[1] * 1.2, back[2] - d[2] * 1.2], 1.1, 0.18, 0.3, 0.4, 5);
    this.haze.burst(back, 1.6, 0.7, 0.9);
    this.haze.burst(front, 0.7, 0.4, 0.5);
    this.gravel.blow(back, 3.5, 4);
  }

  private collapse(p: Vec3, mass: number, count: number): void {
    const s = Math.min(3, Math.cbrt(mass / 4000));
    if (s < 0.5) return;
    for (let i = this.n(Math.min(12, 3 + count * 0.12)); i > 0; i--) {
      const d = ball();
      this.puffs.emit({
        book: 'dust',
        p: [p[0] + d[0] * s, p[1] + d[1] * s, p[2] + d[2] * s],
        v: [d[0] * 1.4, -1 + d[1], d[2] * 1.4],
        size: near(1.8, 3) * Math.sqrt(s),
        tint: DUST[Mat.Limestone]!,
        life: near(2, 4),
        alpha: near(0.3, 0.6),
        drag: 1.2,
        lift: -0.8,
        grow: 0.8,
        ease: 0.6,
        fadeIn: 0.05,
        fadeOut: 0.6,
      });
    }
    this.smoke.add(p, 1.6 * s, 0, 0.9, 0, 0.8);
  }
  /** Mortar dust running out of a joint under load. */
  private trickle(p: Vec3, mat: number): void {
    this.puffs.emit({
      book: 'smoke',
      p: [p[0] + spread(0.4), p[1] - 0.2, p[2] + spread(0.4)],
      v: [spread(0.1), -1.2, spread(0.1)],
      size: near(0.5, 1),
      tint: DUST[mat]!,
      life: near(1.2, 2.4),
      alpha: 0.28,
      drag: 1,
      lift: -1.4,
      stretch: 0.5,
      grow: 0.8,
      fadeIn: 0.15,
      fadeOut: 0.7,
    });
    const c = CHIP[mat]!;
    for (let i = this.n(3); i > 0; i--)
      this.gravel.emit(
        Bit.Stone,
        p[0] + spread(0.3),
        p[1] - 0.1,
        p[2] + spread(0.3),
        spread(0.3),
        0,
        spread(0.3),
        near(0.008, 0.02),
        c,
      );
  }

  step(m: StepMsg): void {
    if (m.fires) this.fires = m.fires;
    if (m.puffs) this.debris(m.puffs);
    if (m.lostAt)
      for (let k = 0; k < m.lostAt.length; k += 4)
        this.gravel.wake([m.lostAt[k]!, m.lostAt[k + 1]!, m.lostAt[k + 2]!], m.lostAt[k + 3]! + 1);
    this.projectiles(m.proj);
  }

  /** Chips and dust from breaking and colliding parts. */
  private debris(q: Float32Array): void {
    const total = q.length / PUFF,
      keep = Math.min(1, 34 / total),
      bits = Math.min(1, 80 / total);
    let dustSum = 0;
    const c: Vec3 = [0, 0, 0];
    for (let o = 0; o < q.length; o += PUFF) {
      const kind = q[o]!,
        p: Vec3 = [q[o + 1]!, q[o + 2]!, q[o + 3]!],
        size = q[o + 4]!,
        vx = q[o + 5]!,
        vy = q[o + 6]!,
        vz = q[o + 7]!,
        mat = q[o + 8]!,
        amount = q[o + 9]!,
        tint = DUST[mat] ?? DUST[0]!,
        chip = CHIP[mat] ?? CHIP[0]!,
        sound = MATERIALS[mat]?.sound ?? 'stone',
        dusty = sound === 'stone' || sound === 'earth' ? 1 : sound === 'wood' ? 0.45 : sound === 'metal' ? 0 : 0.35;
      if (kind === Puff.Glass) {
        for (let i = this.n(Math.min(30, 6 + amount * 40) * bits); i > 0; i--)
          this.gravel.emit(
            Bit.Shard,
            p[0] + spread(size * 0.4),
            p[1] + spread(size * 0.4),
            p[2] + spread(size * 0.4),
            vx * near(0.2, 1) + spread(1.4),
            vy * near(0.2, 1) + spread(1.2),
            vz * near(0.2, 1) + spread(1.4),
            near(0.012, 0.045),
            [0.32, 0.42, 0.44],
          );
        continue;
      }
      if (kind === Puff.Impact || kind === Puff.Slide) {
        if (dusty > 0 && R() < keep * 0.9 && amount > 0.004) {
          const a = R() * 6.283,
            k = near(0.4, 2.2);
          this.puffs.emit({
            book: 'dust',
            p,
            v: [vx + Math.cos(a) * k, vy * 0.5 + near(0, 0.5), vz + Math.sin(a) * k],
            size: 0.5 + size * 1.7,
            tint,
            life: near(0.9, 2.4),
            alpha: Math.min(0.65, 0.16 + amount * 2.2) * dusty,
            drag: 2.4,
            lift: 0.02,
            grow: 1.1,
            ease: 0.62,
            fadeOut: 0.7,
          });
        }
        for (let i = this.n(Math.min(5, amount * 26) * bits); i > 0; i--)
          this.gravel.emit(
            sound === 'wood' ? Bit.Splinter : Bit.Stone,
            ...p,
            vx + spread(1.6),
            near(0.4, 2.2),
            vz + spread(1.6),
            near(0.008, 0.026),
            chip,
          );
        dustSum += amount * dusty * 0.6;
        c[0] += p[0];
        c[1] += p[1];
        c[2] += p[2];
        continue;
      }
      if (sound === 'metal') {
        for (let i = this.n(5 * bits); i > 0; i--)
          this.sparks.emit(
            Spark.Streak,
            ...p,
            vx * 0.5 + spread(4),
            vy * 0.5 + near(0, 4),
            vz * 0.5 + spread(4),
            0.004,
            near(0.15, 0.5),
            0.6,
          );
        continue;
      }
      const burst = kind === Puff.Crush ? 1.5 : 1;
      if (R() < keep * burst)
        this.puffs.emit({
          book: 'dust',
          p,
          v: [vx * 0.45 + spread(1), vy * 0.45 + near(0, 0.8), vz * 0.45 + spread(1)],
          size: 0.7 + size * 2.3,
          tint,
          life: near(1.3, 3.2),
          alpha: Math.min(0.85, 0.3 + amount * 1.4) * dusty,
          drag: 2.2,
          lift: -0.25,
          grow: 0.9,
          ease: 0.6,
          stretch: 0.03,
          fadeOut: 0.65,
        });
      const wood = kind === Puff.Splinter || sound === 'wood',
        count = this.n(Math.min(wood ? 14 : 11, 3 + amount * 55) * bits * burst);
      for (let i = 0; i < count; i++)
        this.gravel.emit(
          wood ? Bit.Splinter : Bit.Stone,
          p[0] + spread(size * 0.4),
          p[1] + spread(size * 0.4),
          p[2] + spread(size * 0.4),
          vx * near(0.3, 1.1) + spread(2.4),
          vy * near(0.3, 1.1) + near(-0.6, 2.6),
          vz * near(0.3, 1.1) + spread(2.4),
          near(0.01, wood ? 0.04 : 0.045) * (R() < 0.12 ? 1.8 : 1),
          chip,
        );
      dustSum += amount * dusty;
      c[0] += p[0];
      c[1] += p[1];
      c[2] += p[2];
    }
    if (dustSum > 0.02)
      this.smoke.add(
        [c[0] / total, c[1] / total, c[2] / total],
        1 + Math.min(1.6, Math.cbrt(dustSum)),
        0,
        Math.min(1.4, dustSum * 0.9),
        0,
        0.4,
      );
  }

  private projectiles(q: Float32Array): void {
    this.seen.clear();
    for (let o = 0; o < q.length; o += PROJ) {
      const id = q[o]!,
        kind = q[o + 1]!,
        j = this.nudge?.(id),
        p: Vec3 = [q[o + 2]! + (j?.[0] ?? 0), q[o + 3]! + (j?.[1] ?? 0), q[o + 4]! + (j?.[2] ?? 0)],
        old = this.trails.get(id);
      this.seen.add(id);
      this.trails.set(id, p);
      if (!old || kind > 1) continue;
      const dx = p[0] - old[0],
        dy = p[1] - old[1],
        dz = p[2] - old[2],
        l = Math.hypot(dx, dy, dz);
      if (l < 0.05) continue;
      const gap = kind === 0 ? 0.3 : 1.6,
        n = Math.min(12, Math.floor(l / gap) + (R() < (l / gap) % 1 ? 1 : 0));
      for (let i = 0; i < n; i++) {
        const t = (i + R()) / n,
          x: Vec3 = [old[0] + dx * t, old[1] + dy * t, old[2] + dz * t];
        this.puffs.emit({
          book: 'smoke',
          p: x,
          v: [spread(0.4) - (dx / l) * 1.5, spread(0.3), spread(0.4) - (dz / l) * 1.5],
          size: kind === 0 ? near(0.32, 0.6) : 0.22,
          tint: TRAIL,
          life: kind === 0 ? near(0.7, 1.9) : 0.7,
          alpha: kind === 0 ? near(0.14, 0.3) : 0.16,
          drag: 1.6,
          lift: 0.12,
          wind: 0.6,
          grow: 2.4,
          ease: 0.7,
          fadeOut: 0.8,
        });
        if (kind === 0)
          for (let k = this.n(2); k > 0; k--)
            this.sparks.emit(
              Spark.Streak,
              ...x,
              spread(2) - (dx / l) * 14,
              spread(2) - (dy / l) * 14,
              spread(2) - (dz / l) * 14,
              0.006,
              near(0.06, 0.3),
              0.9,
            );
      }
    }
    for (const id of this.trails.keys()) if (!this.seen.has(id)) this.trails.delete(id);
  }

  update(dt: number, real: number): void {
    this.time += dt;
    const t = this.time,
      cam = U.uCam.value,
      { puffs, sparks, haze } = this,
      now = performance.now();
    this.air.update(now);
    this.soot.flush(now);
    this.flames(dt, t);
    this.candles(t);
    for (let i = 0; i < 4; i++) {
      const h = this.shocks[i];
      if (!h) {
        this.pipe.shockK[i] = 0;
        continue;
      }
      h.t += dt;
      const r = 340 * h.t + 2.4 * h.s * (1 - Math.exp(-h.t * 260));
      this.pipe.shock[i]!.set(h.p[0], h.p[1], h.p[2], r);
      this.pipe.shockK[i] = h.t > 0.6 ? 0 : 0.055 * h.s * Math.exp(-r / (17 * h.s));
    }
    while (this.shocks[0] && this.shocks[0].t > 0.6) this.shocks.shift();
    this.kame.update(dt);
    this.limitless.update(dt);
    this.hollow.update(dt);
    puffs.update(dt, t, this.q.puffs);
    sparks.update(dt, t);
    this.gravel.update(dt);
    haze.update(dt);
    this.smoke.update(dt);
    void real;
    void cam;
  }

  /** Burning elements: flames, smoke, embers, soot in the air. */
  private flames(dt: number, t: number): void {
    const q = this.fires;
    if (!q || !q.length) return;
    const cam = U.uCam.value,
      n = q.length / FIRE;
    let sum = 0;
    for (let o = 5; o < q.length; o += FIRE) sum += q[o]!;
    for (let o = 0; o < q.length; o += FIRE) {
      const x = q[o + 1]!,
        y = q[o + 2]!,
        z = q[o + 3]!,
        size = q[o + 4]!,
        s = q[o + 5]!,
        id = (Math.abs(q[o]!) * 7 + o) | 0,
        h = (0.35 + size * 0.9) * (0.45 + 0.75 * s);
      if (s < 0.03) continue;
      this.puffs.flame(
        id,
        x,
        y - h * 0.06,
        z,
        h,
        Math.min(1, s * 2) * 0.85,
        0.35 + 0.5 * s,
        this.air.outdoors(x, y + 1, z) * 0.12,
      );
      if ((x - cam.x) ** 2 + (z - cam.z) ** 2 < 500 && o / FIRE < 24)
        this.haze.once(x, y + h * 1.6, z, h * 0.9, 0.42 * s, id % 10, 1.6);
    }
    const pick = (): number => Math.floor(R() * n) * FIRE;
    this.emberDebt += dt * Math.min(60, 5 + sum * 5) * this.scale;
    while (this.emberDebt > 1) {
      this.emberDebt--;
      const o = pick();
      this.sparks.emit(
        Spark.Ember,
        q[o + 1]! + spread(0.3),
        q[o + 2]! + 0.3,
        q[o + 3]! + spread(0.3),
        spread(0.5),
        near(0.8, 2.6),
        spread(0.5),
        near(0.004, 0.01),
        near(1.2, 4),
        near(0.35, 0.65),
        0.8,
        -0.09,
        1,
      );
    }
    if (t - this.smokeAt > 0.11) {
      this.smokeAt = t;
      for (let i = this.n(Math.min(3, 0.35 + sum * 0.12)); i > 0; i--) {
        const o = pick(),
          s = q[o + 5]!;
        this.puffs.emit({
          book: 'smoke',
          p: [q[o + 1]!, q[o + 2]! + 0.5 + q[o + 4]!, q[o + 3]!],
          v: [spread(0.3), near(1, 2), spread(0.3)],
          size: near(0.7, 1.4) * (0.6 + q[o + 4]!),
          tint: [0.09, 0.085, 0.08],
          life: near(2.4, 4.6),
          alpha: 0.42 * s,
          drag: 0.7,
          lift: 0.75,
          grow: 1.7,
          ease: 0.8,
          fadeIn: 0.12,
          fadeOut: 0.75,
        });
      }
      for (let i = 0; i < Math.min(3, Math.ceil(n / 12)); i++) {
        const o = pick(),
          s = q[o + 5]!;
        this.smoke.add([q[o + 1]!, q[o + 2]! + 0.7, q[o + 3]!], 0.9 + q[o + 4]! * 0.4, 0.1 * s, 0, 0.13 * s, 0);
      }
    }
  }

  /** Flames of torches, hearths and candles. */
  private candles(t: number): void {
    const cam = U.uCam.value,
      wind = U.uWind.value;
    for (const l of this.lamps.lamps) {
      if (!l.lit || l.def.flame <= 0) continue;
      const p = l.light.pos,
        d2 = (p[0] - cam.x) ** 2 + (p[1] - cam.y) ** 2 + (p[2] - cam.z) ** 2;
      if (d2 > 3600) continue;
      const size = l.def.flame,
        small = l.def.kind === 'candle' || l.def.kind === 'chandelier',
        lean = this.air.outdoors(p[0], p[1] + 1, p[2]) * 0.1;
      if (!small) {
        this.puffs.flame(l.id * 13, p[0], p[1] - size * 0.32, p[2], size, 0.55, 0.62, lean);
        if (d2 < 200) this.haze.once(p[0], p[1] + size * 1.5, p[2], size * 0.8, 0.3, l.id % 10, 1.5);
        if (R() < 0.02 * this.scale && d2 < 400)
          this.sparks.emit(
            Spark.Ember,
            p[0] + spread(size * 0.3),
            p[1] + size * 0.3,
            p[2] + spread(size * 0.3),
            spread(0.2),
            near(0.5, 1.4),
            spread(0.2),
            0.004,
            near(0.8, 2),
            0.5,
            0.8,
            -0.06,
            1,
          );
        continue;
      }
      const f = l.def.flames,
        pose = f ? this.sim.elemPose(l.def.elem) : null;
      if (f && !pose) continue;
      for (let i = 0; i < (f ? f.length : 1); i++) {
        let x = p[0],
          y = p[1],
          z = p[2];
        if (f && pose) {
          const r = qrotv(pose.q, f[i]!);
          x = pose.p[0] + r[0];
          y = pose.p[1] + r[1];
          z = pose.p[2] + r[2];
        }
        const s = t * 6 + l.id * 3.1 + i * 1.9,
          k = 0.85 + 0.12 * Math.sin(s * 1.7) + 0.08 * Math.sin(s * 3.9);
        this.sparks.once(
          Spark.Candle,
          x,
          y,
          z,
          size * (0.9 + 0.2 * k),
          [15 * k, 7.6 * k, 2.1 * k],
          0.06 * Math.sin(s) + wind.x * lean,
          0.06 * Math.cos(s * 0.8) + wind.z * lean,
        );
      }
    }
  }
  clear(): void {
    this.puffs.clear();
    this.sparks.clear();
    this.gravel.clear();
    this.smoke.clear();
    this.haze.clear();
    this.soot.clear();
    this.fires = null;
    this.shocks.length = 0;
    this.trails.clear();
    this.hollow.clear();
    this.kame.clear();
    this.limitless.clear();
    this.gates.clear();
  }
}
