import type { Engine } from '../game/engine';
import type { SimListener } from '../game/simclient';
import { MATERIALS, type SoundClass } from '../shared/materials';
import { clamp, smoothstep, type Vec3 } from '../shared/vec';
import { PROJ, type Shot, type SimEvent, type StepMsg, SHOTS } from '../sim/protocol';
import { Loop, Mixer, type Path, type Play } from './mixer';
import { Acoustics, OPEN_AIR } from './rooms';
import type { BankOut } from './worker';

const SPEED = 340;
/** Level of handling sounds; everything not listed uses the default. */
const HANDLING: Record<string, number> = {
  cloth: 0.1,
  pouch: 0.13,
  swing: 0.16,
  'rpg.slide': 0.2,
  'rpg.fetch': 0.14,
  'rpg.raise': 0.16,
  'mgl.raise': 0.17,
  'frag.raise': 0.12,
  'sticky.raise': 0.13,
  'slow.in': 0.34,
  'slow.out': 0.26,
  'mgl.eject': 0.22,
  'frag.lever': 0.24,
  'purple.blue': 0.36,
  'purple.red': 0.4,
  'purple.rise': 0.5,
  'purple.fizzle': 0.3,
  'kame.lit': 0.5,
  'blue.lit': 0.36,
  'red.lit': 0.42,
  'gate.open': 0.55,
  'gate.close': 0.3,
};
/** Shots from the hand: level, room, tail (level, more in the open, pitch, rank), how much the ears flinch. */
interface Loud {
  gain: number;
  wet: number;
  tail: readonly [number, number, number, number];
  shy: number;
  rank: number;
}
const LOUD: Record<string, Loud> = {
  'rpg.fire': { gain: 1.15, wet: 0.7, tail: [0.1, 0.26, 1.15, 3], shy: 0.62, rank: 6 },
  'mgl.fire': { gain: 0.75, wet: 0.6, tail: [0.03, 0.1, 1.4, 2], shy: 0.35, rank: 6 },
  'purple.merge': { gain: 0.95, wet: 0.7, tail: [0, 0, 1, 0], shy: 0.5, rank: 9 },
  'purple.fire': { gain: 1.25, wet: 0.8, tail: [0.16, 0.34, 0.8, 4], shy: 0.85, rank: 9 },
  'kame.fire': { gain: 1.3, wet: 0.8, tail: [0.16, 0.34, 0.85, 4], shy: 0.85, rank: 9 },
  'blue.fire': { gain: 0.8, wet: 0.7, tail: [0.02, 0.06, 1, 2], shy: 0.35, rank: 8 },
  'red.fire': { gain: 1.1, wet: 0.8, tail: [0.08, 0.2, 1.2, 4], shy: 0.6, rank: 9 },
  'gate.sky': { gain: 0.9, wet: 0.8, tail: [0, 0, 1, 0], shy: 0.4, rank: 9 },
};
/** The same sound under another name. */
const ALIAS: Record<string, string> = {
  'purple.raise': 'cloth',
  'kame.raise': 'cloth',
  'limitless.raise': 'cloth',
  'gate.raise': 'cloth',
  'blue.lit': 'purple.blue',
  'red.lit': 'purple.red',
};
/** Birds and beasts by time of day: sound, variants, level, mean pause in seconds. */
const LIFE: Record<string, readonly (readonly [string, readonly number[] | null, number, number])[]> = {
  golden: [
    ['bird', [0, 4], 0.075, 7],
    ['bird', [1, 5], 0.05, 9],
    ['bird', [3, 7], 0.06, 16],
    ['caw', null, 0.07, 26],
  ],
  noon: [
    ['bird', [2, 6], 0.05, 9],
    ['bird', [1, 5], 0.05, 8],
    ['bird', [3, 7], 0.06, 14],
    ['caw', null, 0.06, 30],
  ],
  overcast: [
    ['caw', null, 0.085, 11],
    ['bird', [3, 7], 0.05, 20],
  ],
  dusk: [
    ['bird', [0, 4], 0.075, 9],
    ['caw', null, 0.05, 24],
    ['owl', null, 0.05, 34],
  ],
  night: [['owl', null, 0.075, 19]],
};
const CRICKETS: Record<string, number> = { night: 0.03, dusk: 0.016 };
/** The same high above Miami. */
const COAST: typeof LIFE = {
  golden: [
    ['gull', null, 0.075, 9],
    ['gull', null, 0.05, 17],
    ['horn', null, 0.11, 95],
  ],
  noon: [
    ['gull', null, 0.075, 8],
    ['gull', null, 0.05, 15],
    ['horn', null, 0.1, 120],
  ],
  overcast: [
    ['gull', null, 0.07, 12],
    ['horn', null, 0.11, 80],
  ],
  dusk: [
    ['gull', null, 0.05, 24],
    ['horn', null, 0.1, 110],
  ],
  night: [['horn', null, 0.09, 130]],
};
/** How busy the streets sound by time of day. */
const STREETS: Record<string, number> = { golden: 1, noon: 0.9, overcast: 0.9, dusk: 1.1, night: 0.8 };
interface Knock {
  at: Vec3;
  loud: number;
  name: string;
  rate: number;
  ref: number;
  rank: number;
}
interface Flight {
  loop: Loop;
  kind: number;
  /** It started to fall into itself. */
  folds: boolean;
  at: Vec3;
  time: number;
  seen: number;
}

const kindOf = (s: Shot): number => SHOTS.indexOf(s),
  ROCKET = kindOf('rocket'),
  PURPLE = kindOf('purple'),
  BEAM = kindOf('beam'),
  BLUE = kindOf('blue'),
  RED = kindOf('red'),
  SWORD = kindOf('sword');
/** What an attack adds to its blast: sound, level, distance at full level for one kilogram. */
const BURST: Partial<Record<string, readonly [string, number, number]>> = {
  purple: ['purple.nova', 1.5, 15],
  beam: ['kame.nova', 1.5, 15],
  blue: ['blue.hurl', 1.3, 8],
  red: ['red.nova', 1.45, 14],
  sword: ['gate.burst', 0.8, 9],
};
/** What is heard of things in flight. */
const FLIGHT: Record<number, readonly [string, Play]> = {
  [ROCKET]: ['rocket.loop', { ref: 5, wet: 0.45, rank: 8 }],
  [PURPLE]: ['purple.loop', { ref: 11, wet: 0.6, rank: 9 }],
  [BEAM]: ['bore.loop', { ref: 12, wet: 0.7, rank: 9 }],
  [BLUE]: ['well.loop', { ref: 9, wet: 0.6, rank: 9 }],
  [RED]: ['red.loop', { ref: 7, wet: 0.6, rank: 9 }],
};

/** Turns what happens in the world into sound: blasts, falling stone, fire, wind, footsteps and handling. */
export class AudioWorld implements SimListener {
  volume = 1;
  muted = false;
  private e: Engine | null = null;
  private mix: Mixer | null = null;
  private worker: Worker | null = null;
  private readonly early: BankOut[] = [];
  private readonly rooms = new Acoustics();
  private readonly knocks: Knock[] = [];
  private readonly shells = new Map<number, Flight>();
  private readonly spare = new Map<number, Loop[]>();
  /** Blue, red, purple and the Kamehameha between the hands. */
  private orbs: Loop[] = [];
  /** The beam as it leaves the hands, and the open portals. */
  private stream!: Loop;
  private gates!: Loop;
  /** Blades that turn into light: the step they were last seen in. */
  private readonly fading = new Map<number, number>();
  private fires: Loop[] = [];
  private torches: Loop[] = [];
  private winds: Loop[] = [];
  private cricket!: Loop;
  /** Miami: breakers on the beach, the town, the waterfall of the hot tub and water running out of a broken pool. */
  private surf: Loop[] = [];
  private town!: Loop;
  private falls!: Loop;
  private leak!: Loop;
  private flow = 0;
  private readonly flowAt: Vec3 = [0, 0, 0];
  private slide!: Loop;
  private trickle!: Loop;
  private ringing!: Loop;
  private mood = 'golden';
  private shy = 0;
  private readonly calls: number[] = [];
  private dripAt = 2;
  private beat = 0;
  private load = 0;
  private readonly loadAt: Vec3 = [0, 0, 0];
  private stun = 0;
  private ring = 0;
  private quiet = 0;
  private pace = 1;
  private paused = false;
  private clock = 0;
  private pick = 0;
  private readonly last = new Map<string, number>();
  private down = false;

  constructor() {
    this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (m: MessageEvent<BankOut>) => {
      if (this.mix) this.take(m.data);
      else this.early.push(m.data);
    };
  }
  private take(m: BankOut): void {
    if (m.t === 'sound') this.mix!.add(m);
    else if (m.t === 'room') this.mix!.addRoom(m);
    else {
      this.worker?.terminate();
      this.worker = null;
    }
  }

  /** Follow this engine from now on. */
  attach(e: Engine): void {
    this.e = e;
    this.mood = e.time.id;
    e.sim.listeners.push(this);
    this.reset();
    if (this.mix) this.mix.path = this.path;
  }
  /** Browsers allow sound only after a click: the graph is built on the first one. */
  resume(): void {
    if (!this.mix) {
      try {
        const light = this.e?.preset.id === 'performance',
          m = (this.mix = new Mixer(light ? 28 : 42, light ? 6 : 16));
        m.path = this.path;
        for (const x of this.early.splice(0)) this.take(x);
        this.wire(m);
      } catch (e) {
        console.warn('No sound:', e);
        return;
      }
    }
    void this.mix.c.resume().catch(() => {});
    this.duck(false);
  }
  private wire(m: Mixer): void {
    this.fires = [0, 1, 0].map((v) => new Loop(m, 'fire.loop', { variant: v, ref: 3.2, wet: 0.5, rank: 3 }));
    this.torches = [0, 1, 0].map((v) => new Loop(m, 'torch.loop', { variant: v, ref: 1.3, wet: 0.35, bus: 'air' }));
    this.winds = [0, 1].map(
      (v) => new Loop(m, 'wind.loop', { variant: v, ref: 30, wet: 0.05, bus: 'air', free: true }),
    );
    this.cricket = new Loop(m, 'crickets.loop', { ref: 30, wet: 0.1, bus: 'air', free: true });
    this.surf = [0, 1].map((v) => new Loop(m, 'surf.loop', { variant: v, ref: 40, wet: 0.04, bus: 'air', free: true }));
    this.town = new Loop(m, 'town.loop', { ref: 40, wet: 0.04, bus: 'air', free: true });
    this.falls = new Loop(m, 'falls.loop', { ref: 1.6, wet: 0.5, rank: 3 });
    this.leak = new Loop(m, 'falls.loop', { ref: 2.4, wet: 0.5, rank: 4 });
    this.slide = new Loop(m, 'slide.loop', { ref: 9, wet: 0.5, rank: 3 });
    this.trickle = new Loop(m, 'trickle.loop', { ref: 5, wet: 0.5, rank: 2 });
    this.orbs = ['blue.loop', 'red.loop', 'hold.loop', 'kame.loop'].map(
      (x) => new Loop(m, x, { bus: 'hand', wet: 0.3, rank: 8 }),
    );
    this.stream = new Loop(m, 'beam.loop', { bus: 'hand', wet: 0.5, rank: 9 });
    this.gates = new Loop(m, 'gate.loop', { bus: 'hand', wet: 0.6, rank: 8 });
    this.ringing = new Loop(m, 'ring.loop', { bus: 'ui', wet: 0, rank: 9 });
  }
  suspend(): void {
    void this.mix?.c.suspend().catch(() => {});
  }
  /** Quiet the world while the menu is open. */
  duck(on: boolean): void {
    this.paused = on;
    this.mix?.hush(on);
  }
  /** Something to hear while the volume slider moves. */
  preview(): void {
    const m = this.mix;
    if (!m) return;
    void m.c.resume().catch(() => {});
    m.hearing(0, this.muted ? 0 : this.volume);
    if (this.clock - (this.last.get('preview') ?? -9) < 0.12) return;
    this.last.set('preview', this.clock);
    m.play('stone.m', { gain: 0.5, bus: 'ui', wet: 0 });
  }
  reset(): void {
    this.mix?.silence();
    this.knocks.length = 0;
    this.shells.clear();
    this.fading.clear();
    this.load = this.stun = this.ring = this.quiet = this.shy = 0;
    this.calls.length = 0;
    this.down = false;
  }
  time(id: string): void {
    this.mood = id;
    this.calls.length = 0;
  }

  // ---------------------------------------------------------------- propagation
  /** Walls in the way swallow the highs; sound also bends over and around them. */
  private readonly path = (p: Vec3, o: Path): void => {
    const e = this.e,
      m = this.mix;
    if (!e || !m) return;
    const v = e.air.vox,
      a = m.ear;
    let t = v.thickness(a[0], a[1], a[2], p[0], p[1], p[2]);
    if (t < 0.55) return;
    // Detours over the wall and to both sides, each with the cost of its bend.
    const dx = p[0] - a[0],
      dz = p[2] - a[2],
      l = Math.hypot(dx, dz) || 1,
      mx = (a[0] + p[0]) / 2,
      my = (a[1] + p[1]) / 2,
      mz = (a[2] + p[2]) / 2,
      s = Math.min(5, 1.5 + l * 0.25);
    for (const [ox, oy, oz] of [
      [0, s + 1.5, 0],
      [(-dz / l) * s, 0.4, (dx / l) * s],
      [(dz / l) * s, 0.4, (-dx / l) * s],
    ] as const) {
      const x = mx + ox,
        y = my + oy,
        z = mz + oz,
        k = v.thickness(a[0], a[1], a[2], x, y, z) + v.thickness(x, y, z, p[0], p[1], p[2]);
      t = Math.min(t, k + 0.45);
    }
    o.gain = 10 ** (-(2.5 + 9 * Math.min(2.2, t)) / 20);
    o.cutoff = 240 + 5200 * Math.exp(-t * 1.9);
  };
  private far(p: Vec3): number {
    const a = this.mix!.ear;
    return Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
  }
  /** Play at a place; the sound takes its time to arrive. */
  private at(name: string, p: Vec3, gain: number, ref: number, o: Play = {}): void {
    this.mix!.play(name, {
      at: p,
      gain,
      ref,
      ...o,
      delay: (o.delay ?? 0) + this.far(p) / SPEED / Math.max(0.15, this.pace),
    });
  }
  /** At most one of these per `gap` seconds. */
  private once(key: string, gap: number): boolean {
    if (this.clock - (this.last.get(key) ?? -99) < gap) return false;
    this.last.set(key, this.clock);
    return true;
  }

  // ---------------------------------------------------------------- events
  cue(name: string, at?: Vec3): void {
    const m = this.mix;
    if (!m) return;
    const vary = 0.96 + Math.random() * 0.08,
      loud = LOUD[name];
    if (loud) {
      const [low, open, rate, rank] = loud.tail;
      m.play(name, { gain: loud.gain, wet: loud.wet, bus: 'hand', rate: vary, rank: loud.rank });
      if (low > 0)
        m.play('blast.tail', {
          gain: low + open * this.rooms.weights[OPEN_AIR]!,
          wet: 0.22,
          delay: 0.05,
          rate,
          rank,
        });
      this.startle(loud.shy);
      return;
    }
    if (name === 'gate.ripple') {
      if (at && this.once(name, 0.045)) this.at(name, at, 0.2, 4, { rate: vary, rank: 4, wet: 0.7 });
      return;
    }
    if (name === 'gate.launch') {
      if (at) this.at(name, at, 0.5, 4.5, { rate: 0.86 + Math.random() * 0.3, rank: 5, wet: 0.6 });
      this.quiet = Math.max(this.quiet, 0.3);
      return;
    }
    // The crush is heard where it happens.
    if (name === 'blue.crush') return;
    const gain = HANDLING[name] ?? 0.24,
      sound = ALIAS[name] ?? name;
    if (at) this.at(sound, at, 0.4, 3);
    else
      m.play(sound, {
        gain,
        wet: 0.16,
        bus: name.startsWith('slow') ? 'ui' : 'hand',
        rate: vary,
        rank: 4,
      });
  }
  /** Loud noise: ears adapt and the birds fall silent. */
  private startle(k: number): void {
    this.quiet = Math.max(this.quiet, k);
    this.shy = Math.max(this.shy, 14 + 22 * k);
  }

  step(m: StepMsg): void {
    const x = this.mix;
    if (!x) return;
    const p = m.proj,
      n = m.step;
    for (let k = 0; k < p.length; k += PROJ) {
      const kind = p[k + 1]!,
        size = p[k + 10]!;
      if (kind === SWORD && size > 2) this.fade(p[k]!, [p[k + 2]!, p[k + 3]!, p[k + 4]!], n);
      const what = FLIGHT[kind];
      if (!what || (kind === ROCKET && size !== 0)) continue;
      const id = p[k]!,
        at: Vec3 = [p[k + 2]!, p[k + 3]!, p[k + 4]!];
      let f = this.shells.get(id);
      if (!f) {
        f = {
          loop: this.spare.get(kind)?.pop() ?? new Loop(x, ...what),
          kind,
          folds: false,
          at,
          time: m.time - 1 / 60,
          seen: n,
        };
        this.shells.set(id, f);
      }
      // Doppler: pitch follows the speed towards the listener.
      const v = [at[0] - f.at[0], at[1] - f.at[1], at[2] - f.at[2]],
        d = this.far(at) || 1,
        a = x.ear,
        closing =
          -(v[0]! * (at[0] - a[0]) + v[1]! * (at[1] - a[1]) + v[2]! * (at[2] - a[2])) /
          (d * Math.max(1e-3, m.time - f.time));
      f.at = at;
      f.time = m.time;
      f.seen = n;
      const shift = clamp(SPEED / (SPEED - clamp(closing, -900, 170)), 0.45, 1.7);
      this.fly(f, size, p[k + 11]!, shift);
    }
    for (const [id, f] of this.shells)
      if (f.seen !== n) {
        f.loop.stop();
        const s = this.spare.get(f.kind);
        if (s) s.push(f.loop);
        else this.spare.set(f.kind, [f.loop]);
        this.shells.delete(id);
      }
    for (const [id, seen] of this.fading) if (seen !== n) this.fading.delete(id);
  }
  /** Something in flight goes on: `size` is negative while it ends, `extra` depends on what it is. */
  private fly(f: Flight, size: number, extra: number, shift: number): void {
    const at = f.at,
      first = size < 0 && !f.folds,
      zap = (chance: number, gain: number): void => {
        if (Math.random() < chance && this.once('zap', 0.08))
          this.at('purple.zap', at, gain * (0.55 + 0.45 * Math.random()), 7, {
            rate: 0.75 + Math.random() * 0.6,
            rank: 2,
          });
      };
    f.folds ||= first;
    switch (f.kind) {
      case ROCKET:
        f.loop.set(1.1, at, shift);
        break;
      case PURPLE:
        if (first) this.at('purple.fold', at, 1.3, 14, { rank: 9 });
        f.loop.set(size < 0 ? 0.5 : 0.7 + 0.35 * size, at, shift * (1.25 - 0.12 * Math.min(2.4, Math.abs(size))));
        zap(0.3, 0.9);
        break;
      case BEAM:
        // Its front jumps from wall to wall while it sweeps, so there is no pitch to follow.
        f.loop.set(size > 0 && extra >= 0 ? 1.15 : 0.12, at, 1.12 - 0.16 * Math.abs(size));
        break;
      case BLUE:
        if (first) this.at('blue.crush', at, 1.35, 13, { rank: 9 });
        f.loop.set(size < 0 ? 0.55 : 0.25 + 1.3 * size + 0.02 * Math.min(12, extra), at, 0.7 + 0.55 * Math.abs(size));
        zap(0.12, 0.7);
        break;
      case RED:
        f.loop.set(1, at, 1.5 * shift);
        zap(0.4, 0.8);
        break;
    }
  }
  private fade(id: number, p: Vec3, step: number): void {
    if (!this.fading.has(id) && this.once('fade', 0.09))
      this.at('blade.fade', p, 0.16, 3.5, { rate: 0.9 + Math.random() * 0.25, wet: 0.6 });
    this.fading.set(id, step);
  }

  event(e: SimEvent): void {
    const m = this.mix;
    if (!m || m.c.state !== 'running') return;
    switch (e.k) {
      case 'boom': {
        const extra = BURST[e.kind];
        // Blue lets go without a blast.
        if (e.kind !== 'blue') this.boom(e.pos, e.kg, e.confined, e.ground);
        else this.startle(0.5);
        if (extra)
          this.at(extra[0], e.pos, extra[1], extra[2] * Math.cbrt(e.kg), {
            rate: 0.96 + Math.random() * 0.08,
            rank: 10,
            wet: 0.8,
          });
        break;
      }
      case 'strike': {
        const c = this.classOf(e.mat),
          name = c === 'wood' ? 'blade.wood' : c === 'earth' || c === 'soft' ? 'blade.earth' : 'blade.stone';
        if (this.once(name, 0.03))
          this.at(name, e.pos, e.through ? 0.5 : 0.72, 5, { rate: 0.86 + Math.random() * 0.3, rank: 5, wet: 0.7 });
        break;
      }
      case 'hit': {
        const s = this.classOf(e.a),
          o = this.classOf(e.b),
          k = clamp(e.speed / 9, 0.05, 1.5);
        this.knock(s, o, e.pos, e.mass, k);
        break;
      }
      case 'break': {
        const c = this.classOf(e.mat),
          s = Math.min(1, Math.cbrt(e.volume) / 0.7),
          g = 0.22 + 0.6 * s,
          name =
            c === 'stone'
              ? 'stone.crack'
              : c === 'wood'
                ? s > 0.3
                  ? 'wood.crack'
                  : 'wood.split'
                : c === 'ceramic'
                  ? 'pot'
                  : c === 'glass'
                    ? 'glass'
                    : null;
        if (!name) break;
        this.queue(name, e.pos, g, 1.25 - 0.4 * s + Math.random() * 0.16, 2.6 + 4 * s, 3);
        if (c === 'stone' && s > 0.35 && this.once('crumble', 0.16))
          this.at('crumble', e.pos, 0.3 * s, 4, { rate: 0.9 + Math.random() * 0.25, delay: 0.05 });
        break;
      }
      case 'glass':
        this.queue('glass', e.pos, 0.34 + 0.3 * Math.min(1, e.area), 0.9 + Math.random() * 0.25, 4, 3);
        break;
      case 'creak':
        this.at(e.wood ? 'creak.wood' : 'creak.stone', e.pos, 0.12 + 0.24 * Math.min(1.6, e.load), 5, {
          rate: 0.82 + Math.random() * 0.3,
          rank: 3,
        });
        break;
      case 'collapse': {
        const k = Math.cbrt(e.mass / 22000),
          g = clamp(0.25 + 0.95 * k, 0.25, 1.5);
        if (e.mass > 2600 && this.once('collapse', 0.45))
          this.at('collapse', e.pos, g, 9 + 7 * Math.min(1.5, k), {
            rate: 1.12 - 0.2 * Math.min(1, k) + Math.random() * 0.06,
            rank: 5,
            delay: 0.12,
          });
        else if (this.once('crumble', 0.14))
          this.at('crumble', e.pos, g * 0.8, 5, { rate: 0.9 + Math.random() * 0.2, rank: 2, delay: 0.1 });
        if (e.mass > 8000) this.startle(Math.min(0.7, 0.2 + 0.3 * k));
        break;
      }
      case 'splash': {
        if (!this.once('splash', 0.05)) break;
        const w = clamp(e.power / 60, 0.02, 1);
        this.at('splash', e.pos, 0.25 + 0.95 * Math.sqrt(w), 2 + 6 * w, {
          rate: (1.35 - 0.6 * Math.sqrt(w)) * (0.94 + Math.random() * 0.12),
          rank: 4,
          wet: 0.6,
        });
        break;
      }
      case 'spill':
        this.flow = Math.max(this.flow, Math.min(1, Math.sqrt(e.flow)));
        for (let i = 0; i < 3; i++) this.flowAt[i]! += (e.pos[i]! - this.flowAt[i]!) * 0.5;
        break;
      case 'door':
        this.at(e.shut ? 'door.shut' : 'door.open', e.pos, 0.34, 3.5, { rate: 0.94 + Math.random() * 0.1 });
        break;
      case 'stick':
        this.at('stick', e.pos, 0.4, 3, { rank: 3 });
        this.at('beep', e.pos, 0.12, 2.4, { delay: 0.22, wet: 0.2 });
        break;
      case 'bounce':
        if (e.speed > 1)
          this.at(
            this.classOf(e.mat) === 'earth' ? 'earth' : e.shot === 'sticky' ? 'stick' : 'frag.bounce',
            e.pos,
            clamp(e.speed / 14, 0.06, 0.5),
            2.6,
            { rate: 0.92 + Math.random() * 0.16, rank: 3 },
          );
        break;
      case 'ignite':
        if (this.once('ignite', 0.5)) this.at('ignite', e.pos, 0.2, 3, { rate: 0.8 + Math.random() * 0.4 });
        break;
      case 'snap':
        this.at('snap', e.pos, 0.6, 4, { rank: 3 });
        break;
      case 'hurt':
        if (e.amount > 1 && this.once('hurt', 0.12))
          m.play('hurt', { gain: clamp(e.amount / 45, 0.15, 0.9), wet: 0.1, bus: 'hand', rank: 6 });
        if (e.blast > 0) this.stun = Math.max(this.stun, clamp(e.blast / 60, 0.1, 1));
        break;
      case 'step': {
        const c = this.classOf(e.mat),
          k =
            c === 'wood'
              ? 'step.wood'
              : c === 'stone' || c === 'ceramic' || c === 'metal'
                ? e.loose || this.load > 0.6
                  ? 'step.rubble'
                  : 'step.stone'
                : 'step.earth';
        m.play(k, { gain: 0.05 + 0.09 * e.loud, wet: 0.5, bus: 'hand', rate: 0.92 + Math.random() * 0.16, rank: 2 });
        break;
      }
      case 'land':
        m.play('land', {
          gain: clamp(e.speed / 26, 0.08, 0.5),
          wet: 0.5,
          bus: 'hand',
          rate: 0.94 + Math.random() * 0.1,
          rank: 3,
        });
        break;
      default:
        break;
    }
  }
  private classOf(mat: number): SoundClass {
    return MATERIALS[mat]?.sound ?? 'stone';
  }

  private boom(p: Vec3, kg: number, confined: number, ground: boolean): void {
    const d = this.far(p),
      w = Math.cbrt(kg),
      o: Path = { gain: 1, cutoff: 20000 };
    this.path(p, o);
    const z = d / w,
      clear = o.gain,
      r = (): number => 0.94 + Math.random() * 0.12;
    this.at('blast.near', p, 2.1 * smoothstep(38, 5, z), 7 * w, { rate: r() * (1.12 - 0.09 * w), rank: 10, wet: 0.7 });
    this.at('blast.body', p, 1.9, 14 * w, { rate: r() * (1.18 - 0.1 * w), rank: 10, wet: 0.8 });
    this.at('blast.tail', p, 0.32 + 0.3 * this.rooms.weights[OPEN_AIR]!, 22 * w, {
      rate: r(),
      rank: 5,
      wet: 0.25,
      delay: 0.08,
    });
    if (confined > 0.25) this.at('blast.slap', p, 0.9 * Math.min(1, confined), 7 * w, { rate: r(), rank: 6, wet: 0.9 });
    this.at('blast.rain', p, ground || confined < 0.6 ? 0.42 : 0.24, 8 * w, { rate: r(), rank: 3, delay: 0.32 });
    this.startle(clamp(1.5 / (1 + z * 0.09), 0.25, 1));
    // A close blast deafens for a while.
    const k = clamp((6.2 - z) / 5, 0, 1) * (0.25 + 0.75 * clear);
    if (k > 0) {
      this.stun = Math.max(this.stun, k);
      this.ring = Math.max(this.ring, k);
    }
  }

  /** Two things meet. The mass decides how deep it sounds, the softer one how bright. */
  private knock(a: SoundClass, b: SoundClass, p: Vec3, mass: number, k: number): void {
    const g = clamp(0.055 * mass ** 0.36 * k, 0.01, 1.2),
      soften = b === 'soft' || b === 'earth' ? 0.7 : 1,
      big = clamp(Math.log10(mass + 1) / 3.2, 0, 1),
      rate = (x: number): number => (1.32 - x * 0.5) * (0.93 + Math.random() * 0.14),
      ref = 2 + 6 * big;
    if (a === 'stone')
      this.queue(
        mass < 9 ? 'stone.s' : mass < 150 ? 'stone.m' : 'stone.l',
        p,
        g * soften,
        rate(mass < 9 ? mass / 9 : mass < 150 ? mass / 150 : Math.min(1, mass / 1400)),
        ref,
        1,
      );
    else if (a === 'wood') this.queue(mass < 14 ? 'wood.s' : 'wood.l', p, g, rate(big), ref, 1);
    else if (a === 'metal') this.queue(mass < 25 ? 'metal.s' : 'metal.l', p, g * 0.9, rate(big), ref, 1.4);
    else if (a === 'ceramic' || a === 'glass') this.queue('stone.s', p, g * 0.6, 1.5, ref, 1);
    else this.queue('soft', p, g * 0.7, rate(big), ref, 0.8);
    if (b === 'earth' && mass > 20) this.queue('earth', p, g * 0.9, rate(big), ref, 1);
    this.load = Math.min(3, this.load + g * 0.16);
    for (let i = 0; i < 3; i++) this.loadAt[i]! += (p[i]! - this.loadAt[i]!) * Math.min(1, g * 0.5);
  }
  private queue(name: string, at: Vec3, gain: number, rate: number, ref: number, rank: number): void {
    const loud = (gain * ref) / Math.max(ref, this.far(at));
    if (loud > 0.004) this.knocks.push({ at, loud: loud * rank, name, rate, ref, rank });
    else this.load = Math.min(3, this.load + gain * 0.05);
  }

  // ---------------------------------------------------------------- once per frame
  /** `pace`: speed of the world, 0 while paused. */
  update(dt: number, pace: number): void {
    const m = this.mix,
      e = this.e;
    this.clock += dt;
    if (!m || !e) return;
    const vol = this.muted ? 0 : this.volume;
    if (this.paused) {
      m.hearing(0, vol);
      return;
    }
    const c = e.rig.cam,
      q = c.matrixWorld.elements,
      p: Vec3 = [c.position.x, c.position.y, c.position.z],
      t = dt * pace;
    m.listen(p, [-q[8]!, -q[9]!, -q[10]!], [q[4]!, q[5]!, q[6]!]);
    this.pace = pace;
    const a = this.rooms;
    a.update(e.air.vox, p, dt);
    m.room(a.weights, clamp(a.level * 0.62, 0.03, 0.7));
    m.update(pace > 0.98 ? 1 : Math.max(0.3, pace ** 0.55));
    // The loudest knocks of this frame become voices, the rest feeds the rumble.
    const ks = this.knocks;
    if (ks.length) {
      ks.sort((x, y) => y.loud - x.loud);
      let n = 0;
      for (const k of ks) {
        if (n < 7 && this.once(k.name, 0.022)) {
          n++;
          this.at(k.name, k.at, (k.loud / k.rank) * Math.max(1, this.far(k.at) / k.ref), k.ref, {
            rate: k.rate,
            rank: k.rank,
          });
        } else this.load = Math.min(3, this.load + k.loud * 0.12);
      }
      ks.length = 0;
    }
    this.load *= Math.exp(-t * 1.5);
    this.slide.set(Math.min(0.6, this.load * 0.24), this.loadAt);
    this.trickle.set(Math.min(0.2, Math.sqrt(this.load) * 0.13), this.loadAt);
    this.burn(e);
    this.nature(e, p, t);
    this.body(m, e, dt, vol);
  }
  private burn(e: Engine): void {
    const f = e.lamps.fires
      .filter((x) => x.used)
      .sort((x, y) => y.s / (1 + this.far(y.light.pos)) - x.s / (1 + this.far(x.light.pos)));
    this.fires.forEach((l, i) => {
      const x = f[i];
      if (x) l.set(Math.min(0.85, 0.3 * x.s ** 0.7), x.light.pos, 1.06 - 0.1 * Math.min(1, x.s));
      else l.set(0);
    });
    // Which torches are nearest is looked up a few times per second.
    if (this.pick++ % 12) return;
    const near = e.lamps.lamps
      .filter((l) => l.lit && l.def.kind !== 'candle' && l.def.kind !== 'chandelier')
      .map((l) => ({ l, d: this.far(l.light.pos) }))
      .filter((x) => x.d < 15)
      .sort((x, y) => x.d - y.d);
    this.torches.forEach((s, i) => {
      const x = near[i];
      if (x) s.set(x.l.def.kind === 'hearth' || x.l.def.kind === 'forge' ? 0.32 : 0.17, x.l.light.pos);
      else s.set(0);
    });
  }
  private nature(e: Engine, p: Vec3, t: number): void {
    const open = this.rooms.open,
      out = smoothstep(0.02, 0.42, open),
      coast = e.map.id === 'penthouse',
      high = coast ? 0.85 : smoothstep(3, 14, p[1]),
      wind = (0.025 + 0.12 * out) * (0.75 + 0.7 * high) * (this.mood === 'overcast' ? 1.5 : 1);
    this.winds.forEach((w, i) => w.set(wind, [p[0] + (i ? 9 : -9), p[1] + 3, p[2] + 2], i ? 1 : 0.93));
    // The beach lies to the east, the streets to the west and all around.
    const sea = coast ? 0.035 + 0.17 * out : 0;
    this.surf.forEach((s, i) => s.set(sea, [p[0] + (i ? 16 : -16), p[1] - 8, p[2] - 26], i ? 1 : 0.94));
    this.town.set(coast ? (0.03 + 0.13 * out) * (STREETS[this.mood] ?? 1) : 0, [p[0] - 5, p[1] - 14, p[2] + 24]);
    this.flow *= Math.exp(-t * 1.6);
    this.leak.set(this.flow > 0.01 ? 0.5 * this.flow : 0, this.flowAt, 0.85);
    const f = coast ? e.water.sheet() : null;
    this.falls.set(f ? 0.26 * f.flow : 0, f?.at);
    this.cricket.set((coast ? 0 : (CRICKETS[this.mood] ?? 0)) * (0.15 + 0.85 * out) * (this.shy > 0 ? 0 : 1), [
      p[0] - 6,
      p[1],
      p[2] + 12,
    ]);
    this.shy = Math.max(0, this.shy - t);
    if (this.shy <= 0)
      ((coast ? COAST : LIFE)[this.mood] ?? []).forEach(([name, vs, g, pause], i) => {
        const at = (this.calls[i] ??= pause * Math.random() * 0.8 + 1);
        if ((this.calls[i] = at - t) > 0) return;
        this.calls[i] = pause * (0.4 + 1.2 * Math.random());
        const a = Math.random() * 6.283,
          d = 24 + 34 * Math.random();
        this.mix!.play(name, {
          at: [
            p[0] + Math.cos(a) * d,
            coast ? p[1] + 10 * Math.random() - 6 : 7 + 9 * Math.random(),
            p[2] + Math.sin(a) * d,
          ],
          gain: g * 1.6,
          ref: 16,
          wet: 0.55,
          bus: 'air',
          rate: 0.94 + Math.random() * 0.12,
          ...(vs ? { variant: vs[Math.floor(Math.random() * vs.length)]! } : {}),
        });
      });
    if (open < 0.08 && (this.dripAt -= t) < 0) {
      this.dripAt = 1.6 + 5 * Math.random();
      const cellar = e.world.rooms.some(
        (r) => (r.kind === 'cellar' || r.kind === 'tower') && p.every((x, i) => x > r.lo[i]! && x < r.hi[i]!),
      );
      if (cellar)
        this.mix!.play('drip', {
          at: [p[0] + Math.random() * 6 - 3, p[1] - 1, p[2] + Math.random() * 6 - 3],
          gain: 0.12,
          ref: 2,
          wet: 1,
          bus: 'air',
          rate: 0.85 + Math.random() * 0.4,
        });
    }
  }
  /** Ears, heart and the balance between loud and quiet. */
  private body(m: Mixer, e: Engine, dt: number, vol: number): void {
    this.stun *= Math.exp(-dt / 1.5);
    this.ring *= Math.exp(-dt / 2.6);
    this.quiet *= Math.exp(-dt / 0.85);
    const hp = e.sim.player[8]!,
      dead = e.sim.player[10]! > 0;
    if (dead && !this.down) m.play('hurt', { gain: 0.9, wet: 0.2, bus: 'hand', rate: 0.75, rank: 9 });
    this.down = dead;
    m.hearing(Math.max(smoothstep(0, 0.75, this.stun), dead ? 0.85 : 0), vol);
    // While an attack gathers, the world falls silent around it.
    const a = e.arms.arsenal,
      hold = 1 - 0.7 * a.charge;
    const flow = a.flow > 0;
    for (let i = 0; i < this.orbs.length; i++) {
      const o = i === 3 && flow ? undefined : a.orbs.find((x) => x.tone === i);
      this.orbs[i]!.set(
        o ? Math.min(0.5, 0.3 * o.power) * (i === 3 ? 0.35 + 1.1 * a.charge : 1) : 0,
        undefined,
        i === 3 ? 0.78 + 0.72 * a.charge : 0.92 + 0.3 * a.charge * (i < 2 ? 1 : 0),
      );
    }
    // The stream grows thin towards its end.
    this.stream.set(flow ? 0.55 + 0.3 * Math.min(1, a.flow / 0.4) : 0, undefined, 1.06 - 0.16 * a.power);
    this.gates.set(0.42 * Math.sqrt(clamp(e.fx.gates.presence - 0.02, 0, 1)));
    m.duck('world', hold * (1 - 0.55 * smoothstep(0.1, 1, this.stun)));
    m.duck('air', hold * (1 - 0.9 * smoothstep(0.05, 0.6, this.quiet)), 0.08);
    m.duck('hand', 1 - 0.5 * this.stun);
    this.ringing.set(dead ? 0 : 0.035 * this.ring ** 1.5);
    this.beat -= dt;
    if (!dead && hp < 38 && this.beat <= 0) {
      this.beat = 0.62 + 0.4 * (hp / 38);
      m.play('heart', { gain: 0.35 * (1 - hp / 48), wet: 0, bus: 'ui', rank: 5 });
    }
  }
  /** Numbers for the statistics overlay and tests. */
  get info(): { voices: number; t60: number; open: number; state: string } {
    return {
      voices: this.mix?.voices ?? 0,
      t60: this.rooms.t60,
      open: this.rooms.open,
      state: this.mix?.c.state ?? 'none',
    };
  }
}
