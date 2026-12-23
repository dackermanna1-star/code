import { Rng } from '../shared/rng';
import { hump, modes, noise, scatter, strike, wander, type Shape } from './dsp';

/** How every sound of the game is made. No recordings: each entry is a small physical or spectral model. */
export type Recipe = (r: Rng, variant: number) => Float32Array;
export type M = readonly (readonly [number, number, number])[];
export const flat =
    (v: number): Shape =>
    () =>
      v,
  sweep =
    (a: number, b: number, tau: number): Shape =>
    (t) =>
      b + (a - b) * Math.exp(-t / tau);

// ------------------------------------------------------------------ building blocks
/** Handling noise: a tick with a few bright, short modes. */
export function tick(o: Float32Array, r: Rng, at: number, a: number, lo: number, hi: number, d: number, n = 5): void {
  strike(o, at, modes(r, n, lo, hi, d, 0.35), a, 2.2, r);
  noise(o, r, (t) => 0.22 * a * Math.exp(-t / 0.0016), flat(hi), 'lp', 0.7, at, 0.012);
}
/** Something sliding on something else. */
export function scrape(
  o: Float32Array,
  r: Rng,
  at: number,
  len: number,
  a: number,
  f0: number,
  f1: number,
  q = 1.6,
): void {
  const g = wander(r, 70),
    e = hump(len * 0.45, len, 0.8);
  noise(
    o,
    r,
    (t) => (t < len ? a * e(t) * (0.65 + 0.35 * g(t)) : 0),
    (t) => f0 + (f1 - f0) * Math.min(1, t / len),
    'bp',
    q,
    at,
    len,
  );
}
export function rustle(o: Float32Array, r: Rng, at: number, len: number, a: number): void {
  const g = wander(r, 38),
    h = wander(r, 9),
    e = hump(len * 0.35, len, 0.7);
  noise(
    o,
    r,
    (t) => (t < len ? a * e(t) * Math.max(0, 0.45 + 0.55 * g(t)) ** 2 : 0),
    (t) => 2300 + 1100 * h(t),
    'bp',
    0.8,
    at,
    len,
  );
}
/** One stone knocking on another. `size` in metres. */
export function knock(o: Float32Array, r: Rng, at: number, a: number, size: number): void {
  const f = 520 / size ** 0.82,
    d = 0.01 * size ** 0.45 + 0.004;
  strike(o, at, modes(r, 6, f * r.range(0.85, 1.15), f * 5.5, d, 0.55), a, Math.min(2.4, 0.5 / size ** 0.5), r);
  noise(
    o,
    r,
    (t) => a * 0.42 * Math.exp(-t / (0.005 + size * 0.026)),
    sweep(Math.min(9000, 2600 / size ** 0.5), 260 / size ** 0.4, 0.01 + size * 0.02),
    'lp',
    0.7,
    at,
    (0.006 + size * 0.022) * 7,
  );
}
/** Grit and small stones coming down for a while. */
export function rubble(
  o: Float32Array,
  r: Rng,
  len: number,
  rate: Shape,
  amp: Shape,
  small: number,
  large: number,
): void {
  scatter(r, len, rate, (t) => {
    const s = small * (large / small) ** (r.next() ** 2.6);
    knock(o, r, t, amp(t) * r.range(0.25, 1) * (s / large) ** 0.35, s);
  });
}
/** Fibres tearing: dense little snaps that thin out. */
export function tear(
  o: Float32Array,
  r: Rng,
  at: number,
  len: number,
  a: number,
  rate: number,
  lo: number,
  hi: number,
): void {
  scatter(
    r,
    len,
    (t) => rate * Math.exp((-t / len) * 3.2) + 6,
    (t) => {
      const f = lo * (hi / lo) ** r.next(),
        k = a * r.next() ** 2 * Math.exp((-t / len) * 1.6);
      strike(
        o,
        at + t,
        [
          [f, r.range(0.004, 0.016), 1],
          [f * 1.63, 0.005, 0.6],
          [f * 2.71, 0.003, 0.4],
        ],
        k,
        1.6,
        r,
      );
    },
  );
}

export const WOOD_L: M = [
  [96, 0.11, 1],
  [171, 0.09, 0.8],
  [262, 0.07, 0.62],
  [402, 0.05, 0.5],
  [655, 0.036, 0.35],
  [990, 0.022, 0.22],
];
export const WOOD_S: M = [
  [412, 0.05, 1],
  [748, 0.038, 0.75],
  [1260, 0.028, 0.55],
  [1985, 0.018, 0.4],
  [3120, 0.01, 0.28],
];
export const jitter = (r: Rng, m: M, k = 0.12): [number, number, number][] => {
  const all = r.range(1 - k, 1 + k);
  return m.map(([f, d, g]) => [f * all * r.range(0.97, 1.03), d * r.range(0.8, 1.25), g * r.range(0.6, 1.2)]);
};
export const metal = (r: Rng, f: number, n: number, d: number): [number, number, number][] =>
  Array.from({ length: n }, (_, i) => [
    f * (1 + i * 0.86 + i * i * 0.17) * r.range(0.95, 1.06),
    (d * r.range(0.5, 1.3)) / (1 + i * 0.3),
    r.range(0.55, 1) / (1 + i * 0.16),
  ]);
