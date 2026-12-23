import type { Rng } from '../shared/rng';

/** Offline sound building blocks. Everything works on mono Float32Arrays at a fixed rate. */
export const SR = 44100;
const TAU = Math.PI * 2;
export const secs = (s: number): number => Math.max(1, Math.round(s * SR));
export const buf = (s: number): Float32Array => new Float32Array(secs(s));
export const db = (x: number): number => 10 ** (x / 20);

/** State variable filter that stays stable while its cutoff moves. */
export class Svf {
  private a = 0;
  private b = 0;
  private g = 0;
  private k = 1;
  private c = 1;
  lp = 0;
  bp = 0;
  hp = 0;
  constructor(f = 1000, q = 0.707) {
    this.set(f, q);
  }
  set(f: number, q = 0.707): this {
    const g = (this.g = Math.tan((Math.PI * Math.min(Math.max(f, 5), SR * 0.46)) / SR));
    this.k = 1 / q;
    this.c = 1 / (1 + g * (g + this.k));
    return this;
  }
  run(x: number): number {
    const v1 = this.c * (this.a + this.g * (x - this.b)),
      v2 = this.b + this.g * v1;
    this.a = 2 * v1 - this.a;
    this.b = 2 * v2 - this.b;
    this.bp = v1;
    this.lp = v2;
    this.hp = x - this.k * v1 - v2;
    return v2;
  }
}

export type Shape = (t: number) => number;
export const decay =
  (tau: number, attack = 0.0008): Shape =>
  (t) =>
    (1 - Math.exp(-t / attack)) * Math.exp(-t / tau);
/** Rise and fall with a peak at `p` seconds. */
export const hump =
  (p: number, len: number, k = 1): Shape =>
  (t) =>
    t < p ? (t / p) ** k : Math.max(0, 1 - (t - p) / (len - p)) ** (k * 1.6);

/** Slow random curve around 0 with values mostly in -1..1. */
export function wander(r: Rng, rate: number): Shape {
  const n = 64,
    v = Float32Array.from({ length: n }, () => r.jitter(1));
  return (t) => {
    const x = t * rate,
      i = Math.floor(x),
      f = x - i,
      s = f * f * (3 - 2 * f);
    return v[i & (n - 1)]! * (1 - s) + v[(i + 1) & (n - 1)]! * s;
  };
}
/**
 * Add noise through a moving low-pass (`mode` lp), band-pass (bp) or high-pass (hp), from second `from` for `len` seconds.
 * Its loudness follows `amp` whatever the bandwidth: narrow bands are lifted.
 */
export function noise(
  out: Float32Array,
  r: Rng,
  amp: Shape,
  cut: Shape,
  mode: 'lp' | 'bp' | 'hp' = 'lp',
  q = 0.707,
  from = 0,
  len = 1e9,
): void {
  const f = new Svf(),
    o = secs(from),
    n = Math.min(out.length - o, Math.round(Math.min(len, 1e4) * SR));
  let a = 0,
    da = 0,
    g = 0;
  for (let i = 0; i < n; i++) {
    if ((i & 15) === 0) {
      const t = i / SR,
        c = cut(t);
      f.set(c, q);
      g =
        mode === 'hp'
          ? 0.6
          : Math.sqrt(1300 / Math.max(40, mode === 'bp' ? c / q / 1.4 : c)) * (mode === 'bp' ? 1 / q : 1);
      a = amp(t);
      da = (amp(t + 16 / SR) - a) / 16;
    }
    f.run(r.jitter(1));
    out[o + i]! += (mode === 'lp' ? f.lp : mode === 'bp' ? f.bp : f.hp) * a * g;
    a += da;
  }
}
/** Add a sine with moving frequency. Level and pitch are read every 8 samples. */
export function tone(out: Float32Array, amp: Shape, freq: Shape, from = 0, len = 1e9): void {
  const o = secs(from),
    n = Math.min(out.length - o, Math.round(Math.min(len, 1e4) * SR));
  let p = 0,
    a = 0,
    da = 0,
    w = 0;
  for (let i = 0; i < n; i++) {
    if ((i & 7) === 0) {
      const t = i / SR;
      w = (TAU * freq(t)) / SR;
      a = amp(t);
      da = (amp(t + 8 / SR) - a) / 8;
    }
    p += w;
    out[o + i]! += Math.sin(p) * a;
    a += da;
  }
}
/** Pressure pulse of a blast: sharp rise, linear fall, slight suction. */
export function shock(out: Float32Array, at: number, T: number, a: number): void {
  const o = Math.round(at * SR),
    n = Math.min(out.length - o, Math.round(T * SR * 5));
  for (let i = 0; i < n; i++) {
    const t = i / SR / T;
    out[o + i]! += a * Math.min(1, i / 3) * (1 - t) * Math.exp(-1.15 * t);
  }
}

/** Struck body: every mode is `[frequency, decay seconds, level]`. `hard` sets how long the contact lasts. */
export function strike(
  out: Float32Array,
  at: number,
  modes: readonly (readonly [number, number, number])[],
  a: number,
  hard = 1,
  r?: Rng,
): void {
  const o = Math.round(at * SR),
    contact = Math.max(2, Math.round((0.0011 / hard) * SR));
  for (const [f, d, g] of modes) {
    if (f > SR * 0.45) continue;
    const w = (TAU * f) / SR,
      R = Math.exp(-1 / (d * SR)),
      c = 2 * R * Math.cos(w),
      R2 = R * R,
      n = Math.min(out.length - o, Math.round(d * SR * 7));
    let y1 = 0,
      y2 = 0;
    const k = (a * g * Math.sin(w) * 2) / Math.sqrt(contact),
      j = r ? r.range(0.8, 1.2) : 1;
    for (let i = 0; i < n; i++) {
      const x = i < contact ? Math.sin((Math.PI * (i + 0.5)) / contact) * k * j : 0,
        y = x + c * y1 - R2 * y2;
      y2 = y1;
      y1 = y;
      out[o + i]! += y;
    }
  }
}
/** Random inharmonic mode set between two frequencies. */
export function modes(r: Rng, n: number, lo: number, hi: number, d: number, tilt = 0.7): [number, number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const u = (i + r.next()) / n,
      f = lo * (hi / lo) ** u;
    return [f, d * (lo / f) ** 0.45 * r.range(0.6, 1.4), (lo / f) ** tilt * r.range(0.4, 1)];
  });
}

/** Scatter small events: `rate(t)` per second, `hit(t, i)` draws one. */
export function scatter(r: Rng, len: number, rate: Shape, hit: (t: number, i: number) => void): void {
  let t = 0,
    i = 0;
  while (t < len) {
    const k = Math.max(0.5, rate(t));
    t += -Math.log(1 - r.next() * 0.9999) / k;
    if (t < len && rate(t) > 0.2) hit(t, i++);
  }
}

export function drive(out: Float32Array, k: number): Float32Array {
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i]! * k);
  return out;
}
export function filter(out: Float32Array, f: number, mode: 'lp' | 'hp', q = 0.707): Float32Array {
  const s = new Svf(f, q);
  for (let i = 0; i < out.length; i++) {
    s.run(out[i]!);
    out[i] = mode === 'lp' ? s.lp : s.hp;
  }
  return out;
}
/** Remove rumble below hearing, scale the peak, and fade the last part out. */
export function finish(out: Float32Array, peak = 0.9, fade = 0.03): Float32Array {
  filter(out, 18, 'hp');
  let m = 1e-9;
  for (const x of out) m = Math.max(m, Math.abs(x));
  const n = secs(fade),
    k = peak / m;
  for (let i = 0; i < out.length; i++) out[i]! *= k * Math.min(1, (out.length - i) / n);
  return out;
}
/** Turn a longer take into a seamless loop by folding its end over its start. */
export function loop(take: Float32Array, len: number, peak = 0.8): Float32Array {
  const n = secs(len),
    x = take.length - n,
    out = take.slice(0, n);
  for (let i = 0; i < x; i++) {
    const u = i / x,
      a = Math.sin((u * Math.PI) / 2),
      b = Math.cos((u * Math.PI) / 2);
    out[i] = take[i]! * a + take[n + i]! * b;
  }
  let m = 1e-9;
  for (const v of out) m = Math.max(m, Math.abs(v));
  for (let i = 0; i < n; i++) out[i]! *= peak / m;
  return out;
}
/** Halve the sample rate; for sounds without anything above 8 kHz. */
export function halve(x: Float32Array): Float32Array {
  const h = [0.5, 0.3155, 0, -0.0985, 0, 0.0486, 0, -0.0245, 0, 0.0113],
    n = x.length >> 1,
    out = new Float32Array(n),
    at = (i: number): number => x[Math.min(x.length - 1, Math.max(0, i))]!;
  for (let i = 0; i < n; i++) {
    let v = h[0]! * x[i * 2]!;
    for (let k = 1; k < h.length; k += 2) v += h[k]! * (at(i * 2 - k) + at(i * 2 + k));
    out[i] = v;
  }
  return out;
}
export function mix(out: Float32Array, src: Float32Array, at: number, g: number): void {
  const o = Math.round(at * SR),
    n = Math.min(src.length, out.length - o);
  for (let i = 0; i < n; i++) out[o + i]! += src[i]! * g;
}

/** Stereo impulse response: early echoes given as `[seconds, level]`, then a diffuse tail whose highs die sooner. */
export interface RoomSound {
  len: number;
  low: number;
  high: number;
  early: readonly (readonly [number, number])[];
  diffuse: number;
  bright: number;
  pre: number;
}
export function impulse(r: Rng, s: RoomSound): [Float32Array, Float32Array] {
  const one = (): Float32Array => {
    const out = buf(s.len),
      a = new Svf(500, 0.6),
      b = new Svf(2600, 0.6),
      o = secs(s.pre);
    for (let i = o; i < out.length; i++) {
      const t = (i - o) / SR,
        x = r.jitter(1);
      a.run(x);
      b.run(x);
      const build = 1 - Math.exp(-t / 0.012);
      out[i] =
        (a.lp * 1.7 * 10 ** ((-3 * t) / s.low) +
          (b.lp - a.lp) * 1.0 * 10 ** ((-3 * t) / ((s.low + s.high) / 2)) +
          b.hp * s.bright * 10 ** ((-3 * t) / s.high)) *
        build *
        s.diffuse;
    }
    for (const [t, g] of s.early) {
      const at = secs(t * r.range(0.94, 1.06)),
        w = secs(0.0035);
      for (let i = 0; i < w && at + i < out.length; i++) out[at + i]! += r.jitter(g) * Math.exp((-4 * i) / w);
    }
    return out;
  };
  const l = one(),
    q = one();
  let e = 0;
  for (let i = 0; i < l.length; i++) e += l[i]! ** 2 + q[i]! ** 2;
  const k = 1 / Math.sqrt(e / 2 + 1e-9);
  for (const c of [l, q]) for (let i = 0; i < c.length; i++) c[i]! *= k * Math.min(1, (c.length - i) / 2000);
  return [l, q];
}
