import type { GiLamp } from '../gi/tracer';
import type { Gi } from '../render/gi';
import { SHADOW_LAYERS, type LightGrid, type PointLight } from '../render/lights';
import { clamp, damp, type Vec3 } from '../shared/vec';
import { FIRE, type StepMsg } from '../sim/protocol';
import type { LightDef } from '../world/types';
import type { SimClient } from './simclient';

const FIRE_SLOTS = 7,
  FIRE_ID = 1000;

export interface Lamp {
  def: LightDef;
  light: PointLight;
  id: number;
  lit: boolean;
  traced: Vec3;
  giAt: Vec3;
  seed: number;
  flicker: number;
  /** Where it was when the world was new. */
  home: Vec3;
}
interface FireLight {
  light: PointLight;
  layer: number;
  used: boolean;
  s: number;
  target: number;
  to: Vec3;
  traced: Vec3;
  giS: number;
  giAt: Vec3;
}
interface Flash {
  light: PointLight;
  t: number;
  life: number;
  peak: number;
  layer: number;
  /** Violet instead of fire. */
  /** Colour it fades to instead of that of fire. */
  tint?: Vec3 | null;
}
/** A light that someone moves by hand; it goes out when nobody asks for it any more. */
interface Glow {
  light: PointLight;
  layer: number;
  asked: boolean;
  tracing: boolean;
  at: Vec3;
}

/** Every light source in the castle: lamps, spreading fires and explosion flashes. */
export class Lamps {
  readonly lamps: Lamp[] = [];
  readonly fires: FireLight[] = [];
  private readonly flashes: Flash[] = [];
  private readonly freeLayers: number[] = [];
  private stale = new Map<number, { at: () => Vec3; r: number; since: number }>();
  private busy = 0;
  private time = 0;
  private giAt = 0;
  private readonly tell: { set: Map<number, GiLamp>; off: Set<number> } = { set: new Map(), off: new Set() };
  /** Strength of lamps at this time of day. */
  power = 1;
  reaction = 0;

  constructor(
    defs: readonly LightDef[],
    private readonly grid: LightGrid,
    private readonly gi: Gi,
    private readonly sim: SimClient,
    start: readonly GiLamp[],
  ) {
    defs.forEach((def, id) => {
      const s = start[id]!,
        light = grid.add({
          pos: [...s.pos],
          color: [...s.color],
          radius: s.radius,
          layer: -1,
          size:
            def.kind === 'hearth' || def.kind === 'brazier' || def.kind === 'gas'
              ? 0.28
              : def.kind === 'chandelier'
                ? 0.5
                : 0.09,
        });
      this.lamps.push({
        def,
        light,
        id,
        lit: true,
        traced: [...s.pos],
        giAt: [...s.pos],
        seed: (id * 7.31) % 19,
        flicker: 1,
        home: [...s.pos],
      });
    });
    for (let i = 0; i < FIRE_SLOTS; i++) {
      const layer = defs.length + i;
      this.fires.push({
        light: grid.add({ pos: [0, 0, 0], color: [1, 0.42, 0.13], radius: 12, layer: -1, power: 0, size: 0.4 }),
        layer,
        used: false,
        s: 0,
        target: 0,
        to: [0, 0, 0],
        traced: [1e9, 0, 0],
        giS: 0,
        giAt: [1e9, 0, 0],
      });
    }
    for (let i = defs.length + FIRE_SLOTS; i < SHADOW_LAYERS; i++) this.freeLayers.push(i);
    if (!this.freeLayers.length) throw new Error(`${defs.length} lamps need more than ${SHADOW_LAYERS} shadow layers`);
  }
  /** Trace the first shadow maps. */
  async warm(): Promise<void> {
    await Promise.all(
      this.lamps.map(
        (l) =>
          new Promise<void>((ok) =>
            this.gi.shadow(l.light.pos, l.light.radius, (d) => {
              this.grid.setShadow(l.id, d);
              l.light.layer = l.id;
              ok();
            }),
          ),
      ),
    );
  }
  /** New lamp strength for a time of day. Returns the lamps that still burn, for the light tracer. */
  retune(power: number): GiLamp[] {
    return this.lamps
      .filter((l) => l.lit)
      .map((l) => {
        l.light.color = l.def.color.map((c) => c * l.def.intensity * power) as Vec3;
        l.giAt = [...l.light.pos];
        return { id: l.id, pos: [...l.light.pos], color: [...l.light.color], radius: l.light.radius, size: 0.12 };
      });
  }
  /** Put out explosion flashes at once. */
  quiet(): void {
    for (const f of this.flashes) {
      this.grid.remove(f.light);
      if (f.layer >= 0) this.freeLayers.push(f.layer);
    }
    this.flashes.length = 0;
    for (const c of this.carried) c.power = 0;
    for (const [k, g] of this.glows) this.fade(k, g);
  }
  /** Relight everything for a rebuilt castle. */
  reset(start: readonly GiLamp[]): void {
    for (const l of this.lamps) {
      const s = start[l.id]!;
      l.lit = l.light.on = true;
      l.light.pos = [...s.pos];
      l.light.color = [...s.color];
      l.traced = [...s.pos];
      l.giAt = [...s.pos];
    }
    for (const f of this.fires) {
      f.used = false;
      f.s = f.target = f.giS = 0;
      f.light.power = 0;
      f.light.layer = -1;
    }
    this.quiet();
    this.stale.clear();
    this.tell.set.clear();
    this.tell.off.clear();
  }

  private retrace(layer: number, at: () => Vec3, r: number): void {
    const s = this.stale.get(layer);
    if (s) {
      s.at = at;
      s.r = r;
    } else this.stale.set(layer, { at, r, since: this.time });
  }

  /** Walls near these points changed: shadow maps that see them are out of date. */
  damaged(at: ArrayLike<number>): void {
    for (let k = 0; k < at.length; k += 4) {
      const hit = (p: Vec3, r: number): boolean =>
        Math.hypot(p[0] - at[k]!, p[1] - at[k + 1]!, p[2] - at[k + 2]!) < r + at[k + 3]!;
      for (const l of this.lamps)
        if (l.lit && hit(l.light.pos, l.light.radius)) this.retrace(l.id, () => l.light.pos, l.light.radius);
      for (const f of this.fires)
        if (f.used && hit(f.light.pos, f.light.radius)) this.retrace(f.layer, () => f.light.pos, f.light.radius);
    }
  }
  event(): void {}
  step(m: StepMsg): void {
    if (m.gone) {
      const gone = new Set(m.gone);
      for (const l of this.lamps) if (l.lit && gone.has(l.def.elem)) this.douse(l);
    }
    if (m.lostAt) this.damaged(m.lostAt);
    if (m.fires) this.cluster(m.fires);
  }
  /** An electric lamp has lost its power or broken. */
  onOut: (d: LightDef) => void = () => undefined;
  douse(l: Lamp): void {
    if (!l.lit) return;
    if (l.def.kind === 'electric') this.onOut(l.def);
    l.lit = false;
    l.light.on = false;
    this.tell.off.add(l.id);
    this.tell.set.delete(l.id);
  }

  /** Group fire points into a few moving lights. */
  private cluster(f: Float32Array): void {
    const c: { p: Vec3; s: number }[] = [];
    for (let k = 0; k < f.length; k += FIRE) {
      const p: Vec3 = [f[k + 1]!, f[k + 2]!, f[k + 3]!],
        s = f[k + 5]! * (0.6 + f[k + 4]!);
      let best = -1,
        bd = 3.2;
      c.forEach((x, i) => {
        const d = Math.hypot(x.p[0] - p[0], x.p[1] - p[1], x.p[2] - p[2]);
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      if (best < 0) {
        c.push({ p, s });
        continue;
      }
      const x = c[best]!,
        w = x.s + s + 1e-6;
      for (let a = 0; a < 3; a++) x.p[a] = (x.p[a]! * x.s + p[a]! * s) / w;
      x.s += s;
    }
    c.sort((a, b) => b.s - a.s);
    c.length = Math.min(c.length, FIRE_SLOTS);
    for (const x of this.fires) x.target = 0;
    for (const x of c) {
      let best: FireLight | null = null,
        bd = 1e9;
      for (const y of this.fires) {
        if (y.target > 0) continue;
        const d = y.used ? Math.hypot(y.to[0] - x.p[0], y.to[1] - x.p[1], y.to[2] - x.p[2]) : 50;
        if (d < bd) {
          bd = d;
          best = y;
        }
      }
      if (!best) continue;
      if (!best.used || bd > 6) {
        best.light.pos = [x.p[0], x.p[1] + 0.35, x.p[2]];
        best.s = 0;
        best.light.layer = -1;
      }
      best.used = true;
      best.target = Math.min(2.6, x.s);
      best.to = [x.p[0], x.p[1] + 0.35, x.p[2]];
    }
  }

  /** Light of an explosion: a hot flash that decays into orange. */
  /** Strength of short flashes: pale rooms and wide open eyes need less. */
  dazzle = 1;
  flash(p: Vec3, kg: number, tint: Vec3 | null = null): void {
    const w3 = Math.cbrt(kg),
      layer = this.freeLayers.pop() ?? -1,
      light = this.grid.add({
        pos: [...p],
        color: [1, 0.72, 0.42],
        radius: Math.min(46, 17 * w3),
        size: 0.5 * w3,
        power: 0,
        fill: 0.3,
      }),
      f: Flash = { light, t: 0, life: (tint ? 0.6 : 0.34) + 0.14 * w3, peak: 900 * w3 * w3 * this.dazzle, layer, tint };
    this.flashes.push(f);
    if (layer >= 0)
      this.gi.shadow(light.pos, light.radius, (d) => {
        if (!this.flashes.includes(f)) return;
        this.grid.setShadow(layer, d);
        light.layer = layer;
      });
  }
  /** Brief light at the muzzle. */
  muzzle(p: Vec3, power: number, life: number): void {
    const light = this.grid.add({ pos: [...p], color: [1, 0.66, 0.34], radius: 14, size: 0.2, power: 0, fill: 0.12 });
    this.flashes.push({ light, t: 0, life, peak: power * this.dazzle, layer: -1 });
  }

  private readonly glows = new Map<string, Glow>();
  /** Keep a light burning for this frame. With `shadow` it is traced again wherever it goes. */
  glow(
    key: string,
    p: Vec3,
    color: Vec3,
    power: number,
    radius: number,
    size: number,
    fill: number,
    shadow = false,
  ): void {
    power *= Math.sqrt(this.dazzle);
    let g = this.glows.get(key);
    if (!g) {
      g = {
        light: this.grid.add({ pos: [...p], color, radius, size, power, fill }),
        layer: shadow ? (this.freeLayers.pop() ?? -1) : -1,
        asked: true,
        tracing: false,
        at: [1e9, 0, 0],
      };
      this.glows.set(key, g);
    }
    const l = g.light;
    l.pos = [...p];
    Object.assign(l, { color, power, radius, size, fill });
    g.asked = true;
    if (g.layer < 0 || g.tracing || Math.hypot(p[0] - g.at[0], p[1] - g.at[1], p[2] - g.at[2]) < 0.3) return;
    g.tracing = true;
    g.at = [...p];
    const mine = g;
    this.gi.shadow(g.at, radius, (d) => {
      mine.tracing = false;
      if (this.glows.get(key) !== mine) return;
      this.grid.setShadow(mine.layer, d);
      mine.light.layer = mine.layer;
    });
  }
  private fade(key: string, g: Glow): void {
    this.glows.delete(key);
    this.grid.remove(g.light);
    if (g.layer >= 0) this.freeLayers.push(g.layer);
  }

  /** Lights carried by rockets in flight. */
  private readonly carried: PointLight[] = [];
  follow(p: readonly Vec3[]): void {
    for (let i = 0; i < 2; i++) {
      let l = this.carried[i];
      const at = p[i];
      if (!at) {
        if (l) l.power = 0;
        continue;
      }
      if (!l)
        l = this.carried[i] = this.grid.add({
          pos: [...at],
          color: [1, 0.6, 0.3],
          radius: 11,
          size: 0.15,
          power: 0,
          fill: 0.1,
        });
      l.pos = [...at];
      l.power = 34 * (0.8 + 0.4 * Math.random());
    }
  }

  update(dt: number, real: number): void {
    this.time += real;
    const t = this.time;
    this.reaction = 0;
    for (const l of this.lamps) {
      if (!l.lit) continue;
      const e = this.sim.elemPose(l.def.elem);
      if (!e) {
        this.douse(l);
        continue;
      }
      const o = l.def.offset,
        [qx, qy, qz, qw] = e.q,
        tx = 2 * (qy * o[2] - qz * o[1]),
        ty = 2 * (qz * o[0] - qx * o[2]),
        tz = 2 * (qx * o[1] - qy * o[0]),
        p = l.light.pos;
      p[0] = e.p[0] + o[0] + qw * tx + qy * tz - qz * ty;
      p[1] = e.p[1] + o[1] + qw * ty + qz * tx - qx * tz;
      p[2] = e.p[2] + o[2] + qw * tz + qx * ty - qy * tx;
      const steady = l.def.kind === 'electric';
      // Cables reach a little further than a knock.
      if (steady && Math.hypot(p[0] - l.home[0], p[1] - l.home[1], p[2] - l.home[2]) > 1.3) {
        this.douse(l);
        continue;
      }
      const s = l.seed,
        big = steady ? 0 : l.def.kind === 'candle' || l.def.kind === 'chandelier' ? 0.05 : 0.14;
      l.flicker =
        1 + big * (Math.sin(t * 9.1 + s * 3) * 0.5 + Math.sin(t * 23.7 + s * 7) * 0.3 + Math.sin(t * 5.3 + s) * 0.55);
      l.light.power = l.flicker;
      if (Math.hypot(p[0] - l.traced[0], p[1] - l.traced[1], p[2] - l.traced[2]) > 0.22) {
        l.traced = [...p];
        this.retrace(l.id, () => l.light.pos, l.light.radius);
      }
      if (Math.hypot(p[0] - l.giAt[0], p[1] - l.giAt[1], p[2] - l.giAt[2]) > 0.9) {
        l.giAt = [...p];
        this.tell.set.set(l.id, {
          id: l.id,
          pos: [...p],
          color: [...l.light.color],
          radius: l.light.radius,
          size: l.light.size,
        });
      }
    }
    this.fires.forEach((f, i) => {
      if (!f.used) return;
      const k = damp(3, dt);
      f.s += (f.target - f.s) * k;
      for (let c = 0; c < 3; c++) f.light.pos[c]! += (f.to[c]! - f.light.pos[c]!) * k;
      const fl = 1 + 0.16 * Math.sin(t * 11 + i * 4) + 0.1 * Math.sin(t * 27 + i) + 0.12 * Math.sin(t * 6.1 + i * 9);
      f.light.power = f.s * 30 * fl;
      f.light.radius = 7 + 3.6 * f.s;
      if (Math.hypot(f.light.pos[0] - f.traced[0], f.light.pos[1] - f.traced[1], f.light.pos[2] - f.traced[2]) > 0.5) {
        f.traced = [...f.light.pos];
        this.retrace(f.layer, () => f.light.pos, 18);
      }
      if (f.target === 0 && f.s < 0.02) {
        f.used = false;
        f.light.power = 0;
        f.light.layer = -1;
        if (f.giS > 0) {
          f.giS = 0;
          this.tell.off.add(FIRE_ID + i);
          this.tell.set.delete(FIRE_ID + i);
        }
        return;
      }
      if (
        Math.abs(f.s - f.giS) > 0.22 * (0.4 + f.giS) ||
        Math.hypot(f.light.pos[0] - f.giAt[0], f.light.pos[1] - f.giAt[1], f.light.pos[2] - f.giAt[2]) > 1
      ) {
        f.giS = f.s;
        f.giAt = [...f.light.pos];
        this.tell.off.delete(FIRE_ID + i);
        this.tell.set.set(FIRE_ID + i, {
          id: FIRE_ID + i,
          pos: [...f.light.pos],
          color: f.light.color.map((c) => c * f.s * 30) as Vec3,
          radius: f.light.radius,
          size: f.light.size,
        });
      }
    });
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i]!;
      f.t += dt;
      const x = f.t / f.life;
      if (x >= 1) {
        this.grid.remove(f.light);
        if (f.layer >= 0) this.freeLayers.push(f.layer);
        this.flashes.splice(i, 1);
        continue;
      }
      const e = clamp(f.t / 0.012, 0, 1) * (0.86 * Math.exp(-x * 9) + 0.14 * (1 - x) ** 2);
      f.light.power = f.peak * e;
      const h = Math.exp(-x * 5);
      const c = f.tint;
      f.light.color = c
        ? [c[0] + (1 - c[0]) * 0.35 * h, c[1] + (1 - c[1]) * 0.35 * h, c[2] + (1 - c[2]) * 0.35 * h]
        : [1, 0.46 + 0.3 * h, 0.16 + 0.34 * h];
      f.light.fill = 0.34 * Math.exp(-x * 3);
      this.reaction = Math.max(this.reaction, e);
    }
    for (const [k, g] of this.glows) {
      if (!g.asked) this.fade(k, g);
      g.asked = false;
    }
    // At most two shadow traces in flight, oldest request first.
    if (this.busy < 2 && this.stale.size) {
      let layer = -1,
        since = 1e9;
      for (const [k, s] of this.stale)
        if (s.since < since) {
          since = s.since;
          layer = k;
        }
      if (t - since > 0.06) {
        const s = this.stale.get(layer)!;
        this.stale.delete(layer);
        this.busy++;
        this.gi.shadow([...s.at()], s.r, (d) => {
          this.busy--;
          this.grid.setShadow(layer, d);
          for (const f of this.fires) if (f.layer === layer && f.used) f.light.layer = layer;
        });
      }
    }
    if (t - this.giAt > 0.4 && (this.tell.set.size || this.tell.off.size)) {
      this.giAt = t;
      this.gi.lamps([...this.tell.set.values()], [...this.tell.off]);
      this.tell.set.clear();
      this.tell.off.clear();
    }
  }
}
