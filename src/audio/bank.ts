import { Rng } from '../shared/rng';
import {
  buf,
  decay,
  drive,
  filter,
  finish,
  halve,
  hump,
  loop,
  mix,
  modes,
  noise,
  scatter,
  shock,
  SR,
  strike,
  Svf,
  tone,
  wander,
  type Shape,
} from './dsp';

/** How every sound of the game is made. No recordings: each entry is a small physical or spectral model. */
export type Recipe = (r: Rng, variant: number) => Float32Array;
type M = readonly (readonly [number, number, number])[];
const flat =
    (v: number): Shape =>
    () =>
      v,
  sweep =
    (a: number, b: number, tau: number): Shape =>
    (t) =>
      b + (a - b) * Math.exp(-t / tau);

// ------------------------------------------------------------------ building blocks
/** Handling noise: a tick with a few bright, short modes. */
function tick(o: Float32Array, r: Rng, at: number, a: number, lo: number, hi: number, d: number, n = 5): void {
  strike(o, at, modes(r, n, lo, hi, d, 0.35), a, 2.2, r);
  noise(o, r, (t) => 0.22 * a * Math.exp(-t / 0.0016), flat(hi), 'lp', 0.7, at, 0.012);
}
/** Something sliding on something else. */
function scrape(o: Float32Array, r: Rng, at: number, len: number, a: number, f0: number, f1: number, q = 1.6): void {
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
function rustle(o: Float32Array, r: Rng, at: number, len: number, a: number): void {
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
function knock(o: Float32Array, r: Rng, at: number, a: number, size: number): void {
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
function rubble(o: Float32Array, r: Rng, len: number, rate: Shape, amp: Shape, small: number, large: number): void {
  scatter(r, len, rate, (t) => {
    const s = small * (large / small) ** (r.next() ** 2.6);
    knock(o, r, t, amp(t) * r.range(0.25, 1) * (s / large) ** 0.35, s);
  });
}
/** Fibres tearing: dense little snaps that thin out. */
function tear(o: Float32Array, r: Rng, at: number, len: number, a: number, rate: number, lo: number, hi: number): void {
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

const WOOD_L: M = [
  [96, 0.11, 1],
  [171, 0.09, 0.8],
  [262, 0.07, 0.62],
  [402, 0.05, 0.5],
  [655, 0.036, 0.35],
  [990, 0.022, 0.22],
];
const WOOD_S: M = [
  [412, 0.05, 1],
  [748, 0.038, 0.75],
  [1260, 0.028, 0.55],
  [1985, 0.018, 0.4],
  [3120, 0.01, 0.28],
];
const jitter = (r: Rng, m: M, k = 0.12): [number, number, number][] => {
  const all = r.range(1 - k, 1 + k);
  return m.map(([f, d, g]) => [f * all * r.range(0.97, 1.03), d * r.range(0.8, 1.25), g * r.range(0.6, 1.2)]);
};
const metal = (r: Rng, f: number, n: number, d: number): [number, number, number][] =>
  Array.from({ length: n }, (_, i) => [
    f * (1 + i * 0.86 + i * i * 0.17) * r.range(0.95, 1.06),
    (d * r.range(0.5, 1.3)) / (1 + i * 0.3),
    r.range(0.55, 1) / (1 + i * 0.16),
  ]);

// ------------------------------------------------------------------ explosions
/** What a blast sounds like up close: the shock itself, its reflections, and a chest punch. */
const near: Recipe = (r) => {
  const o = buf(1.6),
    g = wander(r, 60),
    h = wander(r, 21);
  shock(o, 0.0005, 0.0042, 3.4);
  shock(o, r.range(0.004, 0.008), 0.005, 2.2);
  for (let i = 0; i < 7; i++) shock(o, r.range(0.018, 0.14), r.range(0.004, 0.01), r.range(0.4, 1.1));
  noise(o, r, decay(0.018, 0.0002), flat(1700), 'hp', 0.7);
  noise(o, r, (t) => 2.2 * Math.exp(-t / 0.1) * (1 + 0.45 * g(t)), sweep(6500, 420, 0.07));
  noise(o, r, (t) => 1.7 * (1 - Math.exp(-t / 0.006)) * Math.exp(-t / 0.27) * (1 + 0.4 * h(t)), sweep(620, 85, 0.13));
  tone(o, (t) => 0.7 * (1 - Math.exp(-t / 0.004)) * Math.exp(-t / 0.13), sweep(98, 36, 0.1));
  return finish(drive(o, 0.9), 0.98, 0.3);
};
/** The boom that carries across the courtyard. */
const body: Recipe = (r) => {
  const o = buf(2.8),
    g = wander(r, 26),
    h = wander(r, 9),
    e = (t: number): number => (1 - Math.exp(-t / 0.005)) * (0.75 * Math.exp(-t / 0.26) + 0.25 * Math.exp(-t / 0.75));
  noise(o, r, (t) => 2 * e(t) * (1 + 0.45 * g(t) + 0.25 * h(t)), sweep(980, 82, 0.16));
  noise(o, r, (t) => 0.32 * Math.exp(-t / 0.2) * (1 + 0.7 * g(t)), sweep(3400, 420, 0.22), 'bp', 0.7);
  tone(
    o,
    (t) => 0.55 * (1 - Math.exp(-t / 0.008)) * Math.exp(-t / 0.28),
    (t) => 30 + 40 * Math.exp(-t / 0.15) + 3 * h(t),
  );
  return finish(drive(o, 0.9), 0.95, 0.6);
};
/** Rolling echo from walls and hills. */
const tail: Recipe = (r) => {
  const o = buf(6.4),
    g = wander(r, 8.5),
    h = wander(r, 2.7),
    e = (t: number): number => (1 - Math.exp(-t / 0.12)) * (0.6 * Math.exp(-t / 0.8) + 0.4 * Math.exp(-t / 1.9));
  noise(
    o,
    r,
    (t) => 1.1 * e(t) * Math.max(0.15, 0.75 + 0.55 * g(t) + 0.4 * h(t)),
    (t) => 95 + 520 * Math.exp(-t / 0.9) + 40 * h(t),
  );
  for (let i = 0; i < 8; i++) {
    const at = 0.14 + i * r.range(0.13, 0.28),
      a = 0.75 * Math.exp(-at / 0.9);
    noise(
      o,
      r,
      (t) => a * (1 - Math.exp(-t / 0.02)) * Math.exp(-t / 0.13),
      sweep(1100 * Math.exp(-at * 0.8), 140, 0.12),
      'lp',
      0.7,
      at,
      1,
    );
  }
  return finish(o, 0.9, 1.4);
};
/** Stones and dirt raining down after a blast. */
const rain: Recipe = (r) => {
  const o = buf(4.2),
    g = wander(r, 11),
    e = hump(0.75, 4.1, 1);
  noise(
    o,
    r,
    (t) => 0.045 * e(t) * Math.max(0.2, 0.7 + 0.6 * g(t)),
    (t) => 3900 - 500 * t,
    'bp',
    0.6,
  );
  rubble(
    o,
    r,
    3.9,
    (t) => 120 * e(t) ** 1.4,
    (t) => 0.5 + 0.4 * e(t),
    0.014,
    0.13,
  );
  return finish(o, 0.85, 0.5);
};
/** Shock wave in a stone room: many hard reflections on top of each other. */
const slap: Recipe = (r) => {
  const o = buf(1.3);
  let t = 0.004;
  while (t < 0.75) {
    shock(o, t, r.range(0.002, 0.007), 1.3 * Math.exp(-t / 0.16) * r.range(0.4, 1));
    t += r.range(0.004, 0.02) * (1 + t * 3);
  }
  noise(o, r, (x) => 0.7 * decay(0.2, 0.004)(x), sweep(3800, 420, 0.2));
  return finish(drive(o, 1.4), 0.9, 0.3);
};

// ------------------------------------------------------------------ launchers
const rpgFire: Recipe = (r) => {
  const o = buf(1.8),
    g = wander(r, 90),
    h = wander(r, 17);
  shock(o, 0.0005, 0.0026, 3);
  shock(o, 0.0062, 0.0036, 1.8);
  noise(o, r, (t) => 2.6 * Math.exp(-t / 0.045), sweep(8200, 620, 0.05));
  strike(
    o,
    0,
    [
      [178, 0.04, 1],
      [361, 0.034, 0.8],
      [545, 0.028, 0.7],
      [1130, 0.018, 0.5],
    ],
    1,
    0.5,
    r,
  );
  tone(o, (t) => 0.8 * decay(0.075, 0.002)(t), sweep(120, 48, 0.06));
  noise(
    o,
    r,
    (t) => 1.25 * hump(0.12, 1.65, 1.15)(t) * (1 + 0.45 * g(t) + 0.2 * h(t)),
    (t) => 620 + 2700 * Math.exp(-(((t - 0.12) / 0.32) ** 2)),
    'bp',
    0.6,
  );
  noise(o, r, (t) => 0.7 * hump(0.14, 1.4, 1.5)(t), sweep(900, 200, 0.4));
  return finish(drive(o, 0.8), 0.96, 0.4);
};
/** Rocket motor heard from outside. Loops. */
const rocket: Recipe = (r) => {
  const o = buf(2.5),
    g = wander(r, 85),
    h = wander(r, 23);
  noise(o, r, (t) => 0.8 + 0.4 * g(t) + 0.25 * h(t), flat(520), 'bp', 0.6);
  noise(o, r, (t) => 0.5 + 0.35 * g(t), flat(2600), 'bp', 0.7);
  noise(o, r, flat(0.45), flat(150));
  scatter(r, 2.5, flat(420), (t) => shock(o, t, 0.0007, r.range(0.1, 0.9) ** 3 * 1.6));
  return loop(drive(o, 0.9), 2.1, 0.8);
};
const mglFire: Recipe = (r) => {
  const o = buf(0.8);
  shock(o, 0.0004, 0.0032, 2.6);
  noise(o, r, (t) => 1.9 * Math.exp(-t / 0.03), sweep(4600, 360, 0.028));
  strike(
    o,
    0.0005,
    jitter(
      r,
      [
        [134, 0.034, 1.2],
        [262, 0.03, 1],
        [430, 0.024, 0.7],
        [860, 0.014, 0.5],
      ],
      0.04,
    ),
    1.25,
    0.45,
    r,
  );
  tone(o, (t) => 0.9 * decay(0.05, 0.002)(t), sweep(150, 62, 0.04));
  noise(o, r, (t) => 0.34 * hump(0.03, 0.42, 1)(t), sweep(1900, 460, 0.12), 'bp', 0.8);
  tick(o, r, r.range(0.018, 0.026), 0.3, 1700, 6400, 0.012, 6);
  tick(o, r, 0.047, 0.2, 2600, 7800, 0.01);
  return finish(drive(o, 0.9), 0.95, 0.2);
};

// ------------------------------------------------------------------ handling
const foley =
  (len: number, f: (o: Float32Array, r: Rng, v: number) => void, peak = 0.8): Recipe =>
  (r, v) => {
    const o = buf(len);
    f(o, r, v);
    return finish(o, peak, Math.min(0.05, len * 0.2));
  };
// ------------------------------------------------------------------ Hollow Purple
/** Electric arcs: tiny shocks in dense bunches. */
function arcs(o: Float32Array, r: Rng, from: number, len: number, rate: Shape, a: Shape): void {
  scatter(r, len, rate, (t) => {
    const n = 2 + Math.floor(r.next() * 9),
      k = a(t) * r.range(0.2, 1) ** 2;
    let x = from + t;
    for (let i = 0; i < n; i++) {
      shock(o, x, r.range(0.0003, 0.0016), k * r.range(0.4, 1) * (1 - i / n));
      x += r.range(0.001, 0.009);
    }
    noise(o, r, (u) => 0.5 * k * Math.exp(-u / 0.012), flat(r.range(2600, 7800)), 'bp', 1.4, from + t, 0.07);
  });
}
/** A cluster of tones that do not fit together, each trembling at its own speed. */
function choir(o: Float32Array, r: Rng, base: number, ratios: readonly number[], amp: Shape, bend: Shape): void {
  for (const x of ratios) {
    const w = r.range(2.2, 7.5),
      p = r.range(0, 6),
      g = 1 / (1 + 0.55 * x);
    tone(
      o,
      (t) => g * amp(t) * (0.6 + 0.4 * Math.sin(t * w + p)),
      (t) => base * x * bend(t) * (1 + 0.006 * Math.sin(t * w * 0.7 + p)),
    );
  }
}
/** Air falling into a point. */
const blueLit: Recipe = (r) => {
  const o = buf(0.95),
    g = wander(r, 40);
  noise(o, r, (t) => 1.5 * hump(0.34, 0.8, 1.6)(t) * (1 + 0.4 * g(t)), sweep(5200, 700, 0.22), 'bp', 1.1);
  choir(o, r, 620, [1, 1.51, 2.27, 3.02], (t) => 0.66 * hump(0.3, 0.95, 1.2)(t), sweep(1.5, 1, 0.16));
  tone(o, (t) => 0.4 * hump(0.33, 0.9, 1.4)(t), sweep(150, 58, 0.14));
  arcs(o, r, 0.2, 0.5, flat(16), flat(0.6));
  return finish(drive(o, 1.1), 0.85, 0.2);
};
/** Something that wants out: a flare with a growl under it. */
const redLit: Recipe = (r) => {
  const o = buf(0.95),
    g = wander(r, 55);
  shock(o, 0.004, 0.005, 1.2);
  noise(
    o,
    r,
    (t) => 1.3 * (1 - Math.exp(-t / 0.02)) * Math.exp(-t / 0.2) * (1 + 0.5 * g(t)),
    sweep(420, 1900, 0.2),
    'bp',
    0.8,
  );
  tone(
    o,
    (t) => 0.55 * (1 - Math.exp(-t / 0.02)) * Math.exp(-t / 0.36),
    (t) => 46 + 22 * (1 - Math.exp(-t / 0.2)) + 3 * g(t),
  );
  choir(o, r, 233, [1, 1.06, 1.94, 2.7], (t) => 0.62 * Math.exp(-t / 0.35), sweep(0.8, 1, 0.1));
  arcs(o, r, 0.02, 0.6, flat(26), (t) => 0.9 * Math.exp(-t / 0.3));
  return finish(drive(o, 1.5), 0.85, 0.2);
};
const blueHum: Recipe = (r) => {
  const o = buf(2.9),
    g = wander(r, 13);
  choir(o, r, 58, [1, 1.013, 2.01], () => 0.32, flat(1));
  choir(o, r, 465, [1, 1.34, 1.79, 2.7], () => 0.2, flat(1));
  noise(
    o,
    r,
    (t) => 0.6 * (1 + 0.6 * g(t)),
    (t) => 1300 + 500 * g(t),
    'bp',
    2.2,
  );
  arcs(o, r, 0, 2.7, flat(7), flat(0.4));
  return loop(drive(o, 1), 2.4, 0.7);
};
const redHum: Recipe = (r) => {
  const o = buf(2.9),
    g = wander(r, 31);
  choir(o, r, 41, [1, 1.02, 2.03, 3.01, 4.6, 6.1], () => 0.45, flat(1));
  noise(
    o,
    r,
    (t) => 0.95 * (1 + 0.7 * g(t)),
    (t) => 420 + 160 * g(t),
    'bp',
    1.2,
  );
  arcs(o, r, 0, 2.7, flat(15), flat(0.6));
  return loop(drive(o, 1.9), 2.4, 0.7);
};
/** The two circle each other faster and faster, then nothing. Lasts exactly until they meet. */
const RISE = 0.58,
  rise: Recipe = (r) => {
    const o = buf(RISE + 0.05),
      u = (t: number): number => Math.min(1, t / RISE),
      cut = (t: number): number => (t < RISE - 0.03 ? 1 : Math.exp(-(t - RISE + 0.03) / 0.006)),
      whirl = (t: number): number => 0.55 + 0.45 * Math.sin(2 * Math.PI * (4 * t + 34 * t * t));
    noise(
      o,
      r,
      (t) => 2.1 * u(t) ** 2 * whirl(t) * cut(t),
      (t) => 260 * 22 ** u(t),
      'bp',
      1.5,
    );
    choir(
      o,
      r,
      96,
      [1, 1.5, 2.02, 3.05],
      (t) => 0.95 * u(t) ** 1.3 * whirl(t) * cut(t),
      (t) => 5.2 ** u(t),
    );
    tone(
      o,
      (t) => 0.45 * u(t) * cut(t),
      (t) => 38 + 60 * u(t) ** 2,
    );
    arcs(
      o,
      r,
      0.08,
      RISE - 0.14,
      (t) => 12 + 90 * u(t) ** 2,
      (t) => 0.4 + 0.8 * u(t),
    );
    return finish(drive(o, 1.4), 0.9, 0.008);
  };
/** They are one: a blow to the chest with glass ringing far above it. */
const merge: Recipe = (r) => {
  const o = buf(2.4),
    g = wander(r, 18);
  shock(o, 0.001, 0.009, 2.6);
  tone(o, (t) => 1.7 * (1 - Math.exp(-t / 0.004)) * Math.exp(-t / 0.42), sweep(96, 31, 0.09));
  noise(o, r, (t) => 1.1 * Math.exp(-t / 0.05), sweep(7000, 300, 0.05));
  strike(o, 0.002, modes(r, 16, 1100, 9800, 0.42, 0.35), 0.75, 3, r);
  choir(o, r, 311, [1, 1.498, 2.24, 3.36], (t) => 0.6 * (1 - Math.exp(-t / 0.05)) * Math.exp(-t / 0.7), flat(1));
  noise(
    o,
    r,
    (t) => 0.6 * (1 - Math.exp(-t / 0.1)) * Math.exp(-t / 0.6) * (1 + 0.6 * g(t)),
    sweep(2600, 500, 0.5),
    'bp',
    1,
  );
  arcs(
    o,
    r,
    0.05,
    1.2,
    (t) => 40 * Math.exp(-t / 0.4) + 4,
    (t) => 0.7 * Math.exp(-t / 0.6),
  );
  return finish(drive(o, 1.2), 0.95, 0.5);
};
const purpleHum: Recipe = (r) => {
  const o = buf(3.6),
    g = wander(r, 17);
  choir(o, r, 36, [1, 1.035, 2.02, 2.98], () => 0.5, flat(1));
  choir(o, r, 156, [1, 1.414, 2.13, 3.2], () => 0.42, flat(1));
  noise(
    o,
    r,
    (t) => 0.75 * (1 + 0.7 * g(t)),
    (t) => 760 + 420 * g(t),
    'bp',
    1.6,
  );
  arcs(o, r, 0, 3.4, flat(22), flat(0.7));
  return loop(drive(o, 1.7), 3.1, 0.78);
};
/** The sphere in flight: space groans, stone vanishes. */
const purpleFlight: Recipe = (r) => {
  const o = buf(3.6),
    g = wander(r, 26),
    h = wander(r, 7);
  choir(
    o,
    r,
    33,
    [1, 1.05, 1.52, 2.04, 3.1, 4.7, 6.2],
    () => 0.75,
    (t) => 1 + 0.03 * h(t),
  );
  noise(
    o,
    r,
    (t) => 1.4 * (1 + 0.5 * g(t)),
    (t) => 290 + 110 * g(t),
    'bp',
    0.8,
  );
  noise(
    o,
    r,
    (t) => 0.65 * (1 + 0.8 * g(t)),
    (t) => 1900 + 900 * h(t),
    'bp',
    1.1,
  );
  arcs(o, r, 0, 3.4, flat(38), flat(1.1));
  return loop(drive(o, 2.2), 3.1, 0.85);
};
const purpleFire: Recipe = (r) => {
  const o = buf(3),
    g = wander(r, 30);
  shock(o, 0.0008, 0.011, 3.2);
  shock(o, 0.02, 0.02, 1.6);
  tone(o, (t) => 2.1 * (1 - Math.exp(-t / 0.004)) * Math.exp(-t / 0.55), sweep(150, 27, 0.13));
  noise(o, r, (t) => 2 * Math.exp(-t / 0.09) * (1 + 0.4 * g(t)), sweep(8200, 240, 0.09));
  noise(
    o,
    r,
    (t) => 2 * (1 - Math.exp(-t / 0.03)) * Math.exp(-t / 0.5) * (1 + 0.6 * g(t)),
    sweep(2400, 170, 0.35),
    'bp',
    0.9,
  );
  choir(o, r, 185, [1, 1.414, 2.2, 3.17], (t) => 0.85 * Math.exp(-t / 0.5), sweep(1.7, 0.55, 0.4));
  arcs(
    o,
    r,
    0.02,
    1.5,
    (t) => 90 * Math.exp(-t / 0.35) + 5,
    (t) => 1.1 * Math.exp(-t / 0.7),
  );
  return finish(drive(o, 1.3), 0.98, 0.6);
};
/** Falling into itself: everything played backwards into silence. */
const fold: Recipe = (r) => {
  const o = buf(0.32),
    u = (t: number): number => Math.min(1, t / 0.3),
    cut = (t: number): number => (t < 0.285 ? 1 : Math.exp(-(t - 0.285) / 0.004));
  noise(
    o,
    r,
    (t) => 1.6 * u(t) ** 2.4 * cut(t),
    (t) => 300 * 24 ** u(t),
    'bp',
    0.9,
  );
  choir(
    o,
    r,
    120,
    [1, 1.47, 2.1],
    (t) => 0.7 * u(t) ** 1.6 * cut(t),
    (t) => 6 ** u(t),
  );
  return finish(drive(o, 1.4), 0.92, 0.006);
};
/** What the final burst adds to a blast: the ground dropping away and a sky full of static. */
const nova: Recipe = (r) => {
  const o = buf(4.6),
    g = wander(r, 11);
  shock(o, 0.001, 0.016, 2.8);
  tone(o, (t) => 2.4 * (1 - Math.exp(-t / 0.01)) * Math.exp(-t / 0.95), sweep(82, 23, 0.32));
  choir(
    o,
    r,
    147,
    [1, 1.414, 2.09, 2.97, 4.2],
    (t) => 0.95 * (1 - Math.exp(-t / 0.02)) * Math.exp(-t / 0.9),
    sweep(2.2, 0.5, 0.5),
  );
  noise(
    o,
    r,
    (t) => 2.3 * (1 - Math.exp(-t / 0.02)) * Math.exp(-t / 0.8) * (1 + 0.6 * g(t)),
    sweep(3800, 130, 0.5),
    'bp',
    0.7,
  );
  strike(o, 0.01, modes(r, 14, 900, 7600, 0.6, 0.4), 0.6, 3, r);
  arcs(
    o,
    r,
    0.05,
    3.2,
    (t) => 80 * Math.exp(-t / 0.8) + 3,
    (t) => 0.9 * Math.exp(-t / 1.2),
  );
  return finish(drive(o, 1.3), 0.98, 1);
};
const zap: Recipe = (r) => {
  const o = buf(0.42);
  arcs(o, r, 0, 0.16, flat(60), (t) => 1.6 * Math.exp(-t / 0.08));
  shock(o, 0.001, 0.0011, 1.6);
  tone(
    o,
    (t) => 0.3 * Math.exp(-t / 0.05),
    (t) => 120 + 30 * Math.sin(t * 700),
  );
  return finish(drive(o, 1.4), 0.85, 0.1);
};
const fizzle: Recipe = (r) => {
  const o = buf(0.7);
  noise(o, r, (t) => 0.8 * Math.exp(-t / 0.16), sweep(3600, 300, 0.12), 'bp', 1);
  choir(o, r, 420, [1, 1.5, 2.2], (t) => 0.5 * Math.exp(-t / 0.14), sweep(1, 0.3, 0.2));
  arcs(o, r, 0, 0.4, flat(28), (t) => 0.6 * Math.exp(-t / 0.2));
  return finish(o, 0.7, 0.2);
};
const PURPLE: Record<string, [number, Recipe]> = {
  'purple.blue': [1, blueLit],
  'purple.red': [1, redLit],
  'blue.loop': [1, blueHum],
  'red.loop': [1, redHum],
  'purple.rise': [1, rise],
  'purple.merge': [1, merge],
  'hold.loop': [1, purpleHum],
  'purple.fire': [2, purpleFire],
  'purple.loop': [1, purpleFlight],
  'purple.fold': [1, fold],
  'purple.nova': [2, nova],
  'purple.zap': [5, zap],
  'purple.fizzle': [1, fizzle],
};

const FOLEY: Record<string, [number, Recipe]> = {
  'mgl.turn': [
    2,
    foley(0.24, (o, r) => {
      for (let i = 0; i < 4; i++) tick(o, r, 0.006 + i * 0.021, 0.3, 2100, 6400, 0.008);
      tick(o, r, 0.105, 1, 620, 4200, 0.022, 7);
    }),
  ],
  'mgl.latch': [
    1,
    foley(0.26, (o, r) => {
      tick(o, r, 0.002, 0.8, 1500, 6800, 0.012);
      scrape(o, r, 0.02, 0.05, 0.2, 2200, 3400);
      tick(o, r, 0.082, 1, 900, 5200, 0.024, 7);
    }),
  ],
  'mgl.open': [
    1,
    foley(0.4, (o, r) => {
      scrape(o, r, 0, 0.17, 0.5, 900, 1700);
      tick(o, r, 0.17, 1, 380, 3100, 0.045, 8);
      tick(o, r, 0.21, 0.35, 1200, 5000, 0.02);
    }),
  ],
  'mgl.eject': [
    2,
    foley(1.05, (o, r) => {
      scrape(o, r, 0, 0.16, 0.35, 1500, 3000);
      for (let i = 0; i < 6; i++) {
        const at = 0.12 + i * 0.03 + r.next() * 0.05;
        strike(o, at, metal(r, r.range(1450, 2100), 6, 0.07), r.range(0.3, 0.7), 1.8, r);
      }
      for (let i = 0; i < 9; i++)
        strike(o, r.range(0.42, 0.86), metal(r, r.range(1300, 2300), 6, 0.06), r.range(0.15, 0.6), 1.8, r);
    }),
  ],
  'mgl.insert': [
    3,
    foley(0.3, (o, r) => {
      scrape(o, r, 0, 0.1, 0.5, 1300, 2500);
      strike(
        o,
        0.098,
        [
          [310, 0.03, 1],
          [720, 0.026, 0.7],
          [1340, 0.018, 0.6],
          [2600, 0.012, 0.5],
          [4100, 0.008, 0.3],
        ],
        1.1,
        1.2,
        r,
      );
    }),
  ],
  'mgl.click': [
    2,
    foley(0.12, (o, r) => {
      tick(o, r, 0.002, 0.7, 1700, 6000, 0.009);
      tick(o, r, 0.034, 1, 1100, 5200, 0.014);
    }),
  ],
  'mgl.close': [
    1,
    foley(0.42, (o, r) => {
      scrape(o, r, 0, 0.07, 0.3, 1200, 800);
      strike(
        o,
        0.066,
        [
          [210, 0.05, 1],
          [480, 0.045, 0.9],
          [905, 0.034, 0.7],
          [1720, 0.022, 0.6],
          [3300, 0.014, 0.4],
        ],
        1.6,
        1,
        r,
      );
      tick(o, r, 0.072, 0.7, 1500, 6200, 0.018, 7);
      tick(o, r, 0.12, 0.25, 1900, 6000, 0.014);
    }),
  ],
  'rpg.fetch': [
    1,
    foley(0.6, (o, r) => {
      rustle(o, r, 0, 0.5, 0.9);
      scrape(o, r, 0.14, 0.32, 0.5, 500, 1100, 1);
      strike(o, 0.4, jitter(r, WOOD_S), 0.25, 0.8, r);
    }),
  ],
  'rpg.slide': [
    1,
    foley(0.56, (o, r) => {
      scrape(o, r, 0, 0.44, 0.8, 700, 1900, 1.1);
      scrape(o, r, 0.06, 0.4, 0.5, 280, 420, 5);
      tick(o, r, 0.03, 0.35, 900, 4200, 0.015);
    }),
  ],
  'rpg.seat': [
    1,
    foley(0.45, (o, r) => {
      strike(
        o,
        0.003,
        [
          [165, 0.07, 1.2],
          [330, 0.055, 1],
          [560, 0.04, 0.7],
          [1240, 0.02, 0.5],
          [2700, 0.01, 0.35],
        ],
        1.7,
        0.8,
        r,
      );
      tick(o, r, 0.012, 0.5, 1300, 5200, 0.016);
    }),
  ],
  'rpg.lock': [
    1,
    foley(0.3, (o, r) => {
      scrape(o, r, 0, 0.07, 0.3, 1500, 2300);
      tick(o, r, 0.07, 1, 800, 4800, 0.02, 7);
      tick(o, r, 0.1, 0.4, 1900, 6400, 0.01);
    }),
  ],
  'rpg.cock': [
    1,
    foley(0.32, (o, r) => {
      tick(o, r, 0.002, 0.7, 1300, 5600, 0.014);
      scrape(o, r, 0.01, 0.07, 0.25, 2600, 3900, 3);
      tick(o, r, 0.088, 1, 780, 5200, 0.024, 8);
    }),
  ],
  'frag.pin': [
    2,
    foley(0.42, (o, r) => {
      scrape(o, r, 0, 0.05, 0.4, 3000, 4600);
      strike(o, 0.045, metal(r, 3150, 6, 0.055), 0.9, 2.4, r);
      strike(o, r.range(0.09, 0.13), metal(r, 3900, 5, 0.04), 0.35, 2.4, r);
    }),
  ],
  'frag.lever': [
    2,
    foley(0.7, (o, r) => {
      shock(o, 0.001, 0.0007, 0.5);
      strike(o, 0.002, metal(r, 1850, 7, 0.11), 1, 2, r);
      noise(o, r, (t) => 0.16 * hump(0.02, 0.5, 1)(t), flat(5200), 'bp', 0.8, 0.008);
      strike(o, 0.35, metal(r, 2100, 6, 0.06), 0.22, 2, r);
    }),
  ],
  'sticky.clack': [
    2,
    foley(0.3, (o, r) => {
      tick(o, r, 0.002, 1, 700, 3600, 0.016, 7);
      tick(o, r, 0.012, 0.5, 1700, 5400, 0.01);
      tick(o, r, 0.15, 0.5, 900, 3900, 0.013);
    }),
  ],
  cloth: [
    3,
    foley(
      0.4,
      (o, r) => {
        rustle(o, r, 0, 0.36, 1);
        rustle(o, r, 0.05, 0.2, 0.5);
      },
      0.7,
    ),
  ],
  pouch: [
    2,
    foley(
      0.42,
      (o, r) => {
        rustle(o, r, 0, 0.3, 0.8);
        noise(o, r, (t) => 0.7 * Math.exp(-t / 0.03), flat(320), 'lp', 0.7, 0.05);
        tick(o, r, 0.09, 0.4, 1500, 5200, 0.008);
      },
      0.75,
    ),
  ],
  swing: [
    2,
    foley(
      0.42,
      (o, r) => {
        const e = hump(0.15, 0.4, 1.4);
        noise(
          o,
          r,
          (t) => e(t),
          (t) => 300 + 1300 * e(t),
          'bp',
          1.3,
        );
        rustle(o, r, 0.02, 0.2, 0.25);
      },
      0.7,
    ),
  ],
  'rpg.raise': [
    1,
    foley(0.6, (o, r) => {
      rustle(o, r, 0, 0.5, 0.7);
      tick(o, r, 0.21, 0.5, 700, 3600, 0.022);
      strike(o, 0.3, jitter(r, WOOD_S), 0.3, 0.8, r);
    }),
  ],
  'mgl.raise': [
    1,
    foley(0.6, (o, r) => {
      rustle(o, r, 0, 0.45, 0.6);
      tick(o, r, 0.18, 0.6, 900, 4200, 0.02);
      tick(o, r, 0.27, 0.8, 600, 3400, 0.026, 7);
    }),
  ],
  'frag.raise': [
    1,
    foley(0.45, (o, r) => {
      rustle(o, r, 0, 0.32, 0.8);
      strike(o, 0.17, metal(r, 2600, 6, 0.03), 0.4, 2, r);
    }),
  ],
  'sticky.raise': [
    1,
    foley(0.5, (o, r) => {
      rustle(o, r, 0, 0.36, 0.8);
      tick(o, r, 0.2, 0.7, 700, 2900, 0.012);
      tick(o, r, 0.29, 0.4, 1300, 4300, 0.009);
    }),
  ],
  'slow.in': [
    1,
    foley(1.1, (o, r) => {
      noise(o, r, (t) => 0.9 * hump(0.09, 1.05, 0.9)(t), sweep(3400, 110, 0.2), 'bp', 1.1);
      tone(o, (t) => 0.8 * hump(0.14, 1.05, 1.1)(t), sweep(150, 38, 0.22));
    }),
  ],
  'slow.out': [
    1,
    foley(0.8, (o, r) => {
      noise(
        o,
        r,
        (t) => 0.8 * hump(0.55, 0.78, 1.5)(t),
        (t) => 140 * 24 ** Math.min(1, t / 0.6),
        'bp',
        1.2,
      );
      tone(
        o,
        (t) => 0.6 * hump(0.5, 0.78, 1.6)(t),
        (t) => 40 + 130 * (t / 0.7) ** 2,
      );
    }),
  ],
};

// ------------------------------------------------------------------ collisions and fracture
const stoneHit =
  (size: number, len: number): Recipe =>
  (r) => {
    const o = buf(len),
      s = size * r.range(0.8, 1.25);
    knock(o, r, 0.001, 1, s);
    const n = 2 + r.int(4);
    for (let i = 0; i < n; i++)
      knock(o, r, r.range(0.006, 0.05 + size * 0.22), r.range(0.08, 0.4), s * r.range(0.25, 0.7));
    if (size > 0.2)
      tone(
        o,
        (t) => 0.55 * size * (1 - Math.exp(-t / 0.002)) * Math.exp(-t / (0.028 + size * 0.05)),
        sweep(112 - 60 * size, 56 - 14 * size, 0.03),
      );
    if (size > 0.15)
      rubble(
        o,
        r,
        len * 0.75,
        (t) => 60 * Math.exp(-t / (len * 0.28)),
        (t) => 0.3 * Math.exp(-t / (len * 0.4)),
        0.012,
        0.06,
      );
    return finish(o, 0.9, len * 0.3);
  };
const woodHit =
  (m: M, len: number, thump: number): Recipe =>
  (r) => {
    const o = buf(len);
    strike(o, 0.001, jitter(r, m, 0.2), 1, 0.8, r);
    strike(o, r.range(0.02, 0.06), jitter(r, m, 0.25), r.range(0.15, 0.4), 0.9, r);
    noise(o, r, (t) => 0.3 * Math.exp(-t / 0.014), sweep(2600, 400, 0.01));
    if (thump) tone(o, (t) => 0.6 * decay(0.05, 0.002)(t), sweep(110, 60, 0.02));
    return finish(o, 0.9, len * 0.3);
  };
const metalHit =
  (f: number, d: number, len: number): Recipe =>
  (r) => {
    const o = buf(len);
    strike(o, 0.001, metal(r, f * r.range(0.8, 1.3), 9, d), 1, 1.8, r);
    strike(o, r.range(0.03, 0.12), metal(r, f * r.range(0.9, 1.5), 7, d * 0.6), r.range(0.15, 0.45), 1.8, r);
    noise(o, r, (t) => 0.12 * Math.exp(-t / 0.004), flat(6000));
    return finish(o, 0.8, len * 0.4);
  };
const chain: Recipe = (r) => {
  const o = buf(1.3);
  scatter(
    r,
    1.0,
    (t) => 46 * Math.exp(-t / 0.35),
    (t) => strike(o, t, metal(r, r.range(1500, 3800), 6, 0.05), r.range(0.1, 0.8) * Math.exp(-t / 0.6), 2.2, r),
  );
  return finish(o, 0.8, 0.3);
};
const pot: Recipe = (r) => {
  const o = buf(0.8);
  strike(
    o,
    0.001,
    jitter(
      r,
      [
        [470, 0.03, 1],
        [910, 0.024, 0.8],
        [1720, 0.016, 0.6],
      ],
      0.2,
    ),
    1,
    1,
    r,
  );
  noise(o, r, (t) => 0.5 * Math.exp(-t / 0.01), flat(3800));
  scatter(
    r,
    0.6,
    (t) => 95 * Math.exp(-t / 0.13),
    (t) =>
      strike(
        o,
        t + 0.004,
        modes(r, 4, r.range(1500, 3400), 9000, 0.018, 0.3),
        r.range(0.08, 0.6) * Math.exp(-t / 0.3),
        2.2,
        r,
      ),
  );
  return finish(o, 0.85, 0.2);
};
const glass: Recipe = (r) => {
  const o = buf(1.5);
  shock(o, 0.001, 0.0008, 0.6);
  noise(o, r, (t) => 0.7 * Math.exp(-t / 0.035), flat(3800), 'hp');
  scatter(
    r,
    1.2,
    (t) => 210 * Math.exp(-t / 0.16) + 22 * Math.exp(-t / 0.6),
    (t) => {
      const f = r.range(2600, 9800);
      strike(
        o,
        t,
        [
          [f, r.range(0.015, 0.09), 1],
          [f * 1.41, 0.03, 0.6],
          [f * 1.97, 0.02, 0.35],
        ],
        r.next() ** 2 * 0.7 * Math.exp(-t / 0.55),
        2.5,
        r,
      );
    },
  );
  return finish(o, 0.85, 0.4);
};
const soft: Recipe = (r) => {
  const o = buf(0.45);
  noise(o, r, (t) => 1.1 * Math.exp(-t / 0.045), sweep(520, 130, 0.03));
  rustle(o, r, 0.01, 0.28, 0.28);
  return finish(o, 0.85, 0.1);
};
const earth: Recipe = (r) => {
  const o = buf(0.55);
  noise(o, r, (t) => 1.2 * Math.exp(-t / 0.05), sweep(900, 120, 0.03));
  tone(o, (t) => 0.55 * decay(0.06, 0.003)(t), sweep(92, 48, 0.03));
  scatter(
    r,
    0.4,
    (t) => 160 * Math.exp(-t / 0.1),
    (t) => knock(o, r, t, r.range(0.05, 0.25), r.range(0.008, 0.02)),
  );
  return finish(o, 0.85, 0.12);
};

const stoneCrack: Recipe = (r) => {
  const o = buf(0.7);
  shock(o, 0.001, 0.0006, 1.6);
  noise(o, r, (t) => 1.3 * Math.exp(-t / 0.006), flat(900), 'hp');
  strike(o, 0.001, modes(r, 8, 330, 5200, 0.02, 0.4), 1.2, 2, r);
  const n = 2 + r.int(4);
  for (let i = 0; i < n; i++) {
    const at = r.range(0.008, 0.15);
    shock(o, at, 0.0005, r.range(0.2, 0.8));
    strike(o, at, modes(r, 5, 700, 5600, 0.012, 0.4), r.range(0.2, 0.7), 2.2, r);
  }
  noise(o, r, (t) => 0.75 * Math.exp(-t / 0.055), sweep(1500, 190, 0.04));
  rubble(
    o,
    r,
    0.6,
    (t) => 170 * Math.exp(-t / 0.18),
    (t) => 0.5 * Math.exp(-t / 0.3),
    0.012,
    0.08,
  );
  return finish(o, 0.92, 0.2);
};
const woodCrack: Recipe = (r) => {
  const o = buf(0.85);
  shock(o, 0.001, 0.0008, 1.1);
  strike(o, 0.001, jitter(r, WOOD_L, 0.3), 0.8, 1.2, r);
  tear(o, r, 0.002, r.range(0.28, 0.6), 2.3, 760, 620, 5600);
  if (r.chance(0.6)) {
    const at = r.range(0.08, 0.3);
    shock(o, at, 0.0007, 0.7);
    tear(o, r, at, 0.22, 1, 460, 600, 4600);
  }
  noise(o, r, (t) => 0.4 * Math.exp(-t / 0.05), sweep(1900, 300, 0.05));
  return finish(o, 0.9, 0.25);
};
const woodSplit: Recipe = (r) => {
  const o = buf(0.4);
  tear(o, r, 0.001, r.range(0.12, 0.26), 1.2, 520, 900, 5600);
  strike(o, 0.001, jitter(r, WOOD_S, 0.3), 0.6, 1.4, r);
  return finish(o, 0.85, 0.12);
};
const crumble: Recipe = (r) => {
  const o = buf(2.6),
    e = hump(0.35, 2.5, 1),
    g = wander(r, 14);
  noise(o, r, (t) => 0.08 * e(t) * Math.max(0.1, 0.7 + 0.5 * g(t)), flat(1900), 'bp', 0.5);
  noise(o, r, (t) => 0.13 * e(t) * Math.max(0.1, 0.6 + 0.5 * g(t)), flat(190));
  rubble(
    o,
    r,
    2.3,
    (t) => 95 * e(t) ** 1.2,
    (t) => 0.35 + 0.6 * e(t),
    0.018,
    0.26,
  );
  return finish(o, 0.88, 0.5);
};
const collapse: Recipe = (r) => {
  const o = buf(6.2),
    e = (t: number): number => (1 - Math.exp(-t / 0.18)) * Math.exp(-t / 1.7),
    g = wander(r, 7),
    h = wander(r, 19);
  noise(
    o,
    r,
    (t) => 1.25 * e(t) * Math.max(0.15, 0.7 + 0.55 * g(t) + 0.25 * h(t)),
    (t) => 95 + 230 * Math.exp(-t / 1.1),
  );
  noise(
    o,
    r,
    (t) => 0.3 * e(t) * Math.max(0.1, 0.7 + 0.5 * h(t)),
    (t) => 700 + 700 * Math.exp(-t),
    'bp',
    0.5,
  );
  scatter(
    r,
    3.4,
    (t) => 7 * Math.exp(-t / 1.4),
    (t) => {
      const a = r.range(0.4, 1) * Math.exp(-t / 2.4);
      tone(o, (x) => 0.7 * a * (1 - Math.exp(-x / 0.004)) * Math.exp(-x / 0.1), sweep(88, 38, 0.05), t, 0.7);
      knock(o, r, t, a * 1.5, r.range(0.35, 0.8));
    },
  );
  rubble(
    o,
    r,
    5.6,
    (t) => 90 * Math.exp(-t / 1.9) + 7,
    (t) => 0.4 + 0.7 * Math.exp(-t / 1.6),
    0.025,
    0.45,
  );
  return finish(drive(o, 0.8), 0.94, 1.2);
};
/** Steady bed of moving masonry. Loops. */
const slide: Recipe = (r) => {
  const o = buf(6.6),
    g = wander(r, 6),
    h = wander(r, 17);
  noise(o, r, (t) => 0.5 * Math.max(0.2, 0.75 + 0.4 * g(t) + 0.2 * h(t)), flat(170));
  noise(o, r, (t) => 0.16 * Math.max(0.2, 0.75 + 0.5 * h(t)), flat(850), 'bp', 0.5);
  rubble(o, r, 6.4, flat(44), flat(0.8), 0.04, 0.42);
  return loop(o, 5.4, 0.85);
};
const trickle: Recipe = (r) => {
  const o = buf(5.6),
    g = wander(r, 5);
  noise(o, r, (t) => 0.02 * Math.max(0, 0.7 + 0.6 * g(t)), flat(3400), 'bp', 0.7);
  scatter(
    r,
    5.5,
    (t) => Math.max(1, 26 + 22 * g(t)),
    (t) => knock(o, r, t, r.next() ** 2 * 0.9 + 0.05, 0.012 * 9 ** r.next()),
  );
  return loop(o, 4.6, 0.8);
};

/** Stick and slip: a train of small slips that excites the body of the thing. */
function groan(o: Float32Array, r: Rng, len: number, f: Shape, amp: Shape, body: M, rough: number): void {
  let t = 0;
  while (t < len) {
    const k = amp(t);
    if (k > 0.02) strike(o, t, body, k * r.range(0.6, 1), 0.9, r);
    t += (1 / Math.max(4, f(t))) * (1 + r.jitter(rough));
  }
}
const creakWood: Recipe = (r) => {
  const len = r.range(0.7, 1.5),
    o = buf(len + 0.25),
    a = r.range(16, 34),
    b = r.range(38, 92),
    up = r.chance(0.5),
    h = wander(r, 6),
    e = hump(len * r.range(0.3, 0.7), len, 0.8);
  groan(
    o,
    r,
    len,
    (t) => (up ? a + (b - a) * (t / len) : b + (a - b) * (t / len)) * (1 + 0.25 * h(t)),
    (t) => e(t),
    [
      [238 * r.range(0.8, 1.2), 0.02, 1],
      [421, 0.018, 0.9],
      [806, 0.012, 0.7],
      [1330, 0.009, 0.55],
      [2210, 0.006, 0.4],
    ],
    0.16,
  );
  return finish(o, 0.85, 0.15);
};
const creakStone: Recipe = (r) => {
  const len = r.range(1.2, 2),
    o = buf(len + 0.3),
    h = wander(r, 13),
    e = hump(len * 0.4, len, 0.9);
  noise(o, r, (t) => 0.5 * e(t) * Math.max(0, 0.45 + 0.7 * h(t)), flat(190), 'bp', 0.9);
  groan(
    o,
    r,
    len,
    (t) => 46 + 16 * h(t),
    (t) => 0.5 * e(t),
    [
      [82, 0.03, 1],
      [133, 0.025, 0.7],
      [310, 0.012, 0.4],
      [720, 0.006, 0.25],
    ],
    0.3,
  );
  const n = 1 + r.int(4);
  for (let i = 0; i < n; i++) {
    const at = r.range(0.1, len * 0.9);
    shock(o, at, 0.0005, 0.5 * r.next());
    knock(o, r, at, r.range(0.1, 0.4), 0.06);
  }
  rubble(o, r, len, flat(16), (t) => 0.14 * e(t), 0.01, 0.03);
  return finish(o, 0.88, 0.25);
};
const snap: Recipe = (r) => {
  const o = buf(1.4);
  shock(o, 0.001, 0.0005, 1.3);
  noise(o, r, (t) => 0.8 * Math.exp(-t / 0.012), sweep(6000, 1200, 0.02));
  mix(o, chain(r, 0), 0.01, 0.7);
  return finish(o, 0.85, 0.3);
};
const HINGE: M = [
  [620, 0.012, 1],
  [1080, 0.01, 0.8],
  [1710, 0.008, 0.6],
  [2660, 0.005, 0.4],
];
const doorOpen: Recipe = (r) => {
  const o = buf(1.5);
  tick(o, r, 0.002, 0.8, 500, 3600, 0.022, 7);
  strike(o, 0.012, jitter(r, WOOD_L), 0.5, 0.7, r);
  const h = wander(r, 5),
    e = hump(0.4, 1.25, 0.8);
  groan(
    o,
    r,
    1.25,
    (t) => 34 + 30 * (t / 1.2) + 10 * h(t),
    (t) => 0.42 * e(Math.max(0, t - 0.05)),
    HINGE,
    0.12,
  );
  return finish(o, 0.8, 0.2);
};
const doorShut: Recipe = (r) => {
  const o = buf(1.1);
  groan(
    o,
    r,
    0.26,
    (t) => 70 - 60 * t,
    (t) => 0.2 * (1 - t / 0.26),
    HINGE,
    0.1,
  );
  strike(o, 0.27, jitter(r, WOOD_L), 1.5, 0.6, r);
  tone(o, decay(0.09, 0.003), sweep(96, 58, 0.03), 0.27);
  tick(o, r, 0.285, 0.6, 700, 4300, 0.03, 7);
  tick(o, r, 0.34, 0.3, 1100, 4800, 0.02);
  return finish(o, 0.88, 0.2);
};

// ------------------------------------------------------------------ fire
/** `pops` per second and depth of the flutter tell a torch from a burning roof. */
const flames =
  (len: number, pops: number, roar: number, flutter: number): Recipe =>
  (r) => {
    const o = buf(len + 1),
      g = wander(r, flutter),
      h = wander(r, 1.7);
    noise(
      o,
      r,
      (t) => roar * Math.max(0.15, 0.7 + 0.5 * g(t) + 0.25 * h(t)),
      (t) => 330 + 130 * h(t),
    );
    noise(o, r, (t) => roar * 0.35 * Math.max(0.1, 0.7 + 0.4 * g(t)), flat(4300), 'bp', 0.6);
    const burst = wander(r, 2.2);
    scatter(
      r,
      len + 0.9,
      (t) => pops * Math.max(0.15, 0.8 + 1.1 * burst(t)),
      (t) => {
        const a = r.next() ** 3 * 0.95 + 0.04;
        shock(o, t, r.range(0.00025, 0.0011), a);
        noise(o, r, (x) => 0.45 * a * Math.exp(-x / 0.0028), flat(r.range(1800, 6500)), 'bp', 1.4, t, 0.018);
        if (a > 0.72) strike(o, t, jitter(r, WOOD_S, 0.3), 0.09, 1, r);
      },
    );
    return loop(o, len, 0.8);
  };
const ignite: Recipe = (r) => {
  const o = buf(1.1),
    e = hump(0.12, 1, 1.3);
  noise(
    o,
    r,
    (t) => e(t),
    (t) => 180 + 900 * e(t),
  );
  noise(o, r, (t) => 0.2 * e(t), flat(3000), 'bp', 0.7);
  return finish(o, 0.85, 0.3);
};

// ------------------------------------------------------------------ nature
const wind: Recipe = (r) => {
  const o = buf(13),
    g = wander(r, 0.55),
    h = wander(r, 1.3);
  noise(
    o,
    r,
    (t) => 1.1 * Math.max(0.2, 0.62 + 0.42 * g(t) + 0.12 * h(t)),
    (t) => 330 + 170 * g(t),
    'bp',
    0.55,
  );
  noise(
    o,
    r,
    (t) => 0.07 * Math.max(0, 0.35 + 0.6 * g(t)),
    (t) => 860 + 260 * g(t) + 90 * h(t),
    'bp',
    9,
  );
  noise(o, r, (t) => 0.16 * Math.max(0, 0.4 + 0.6 * h(t)), flat(3300), 'bp', 0.6);
  return loop(o, 11, 0.75);
};
/** One note of a whistle: start and end pitch, with a bend, tremble and a soft edge. */
function whistle(
  o: Float32Array,
  at: number,
  len: number,
  a: number,
  f0: number,
  f1: number,
  bend = 0,
  trill = 0,
  depth = 0,
): void {
  tone(
    o,
    (t) => (t < len ? a * Math.sin((Math.PI * t) / len) ** 0.6 : 0),
    (t) => {
      const u = Math.min(1, t / len);
      return f0 + (f1 - f0) * u + bend * Math.sin(Math.PI * u) + depth * Math.sin(2 * Math.PI * trill * t);
    },
    at,
    len,
  );
}
const BIRDS: Recipe[] = [
  (r) => {
    const o = buf(2.1);
    let t = 0.01;
    for (let i = 0, n = 4 + r.int(3); i < n; i++) {
      const f = r.range(1750, 2900),
        l = r.range(0.11, 0.3);
      whistle(o, t, l, 0.8, f, f * r.range(0.82, 1.2), r.jitter(260), r.chance(0.3) ? 26 : 0, 110);
      t += l + r.range(0.02, 0.08);
    }
    for (let i = 0; i < 6; i++) whistle(o, t + i * 0.045, 0.035, 0.25, r.range(4200, 6200), r.range(3800, 6600));
    return finish(o, 0.7, 0.05);
  },
  (r) => {
    const o = buf(1.9);
    let t = 0.01;
    while (t < 1.65) {
      const f = r.range(3300, 6300),
        l = r.range(0.03, 0.11);
      whistle(o, t, l, r.range(0.3, 0.9), f, f * r.range(0.75, 1.25), r.jitter(500), r.range(30, 60), r.range(0, 300));
      t += l + r.range(0.008, 0.045);
    }
    return finish(o, 0.6, 0.05);
  },
  (r) => {
    const o = buf(2.6),
      a = r.range(3700, 4100);
    for (let i = 0; i < 10; i++)
      whistle(
        o,
        i * 0.23 + r.range(0, 0.02),
        0.085,
        r.range(0.6, 0.9),
        (i + r.int(2)) % 2 ? a * 1.32 : a * 1.12,
        i % 2 ? a : a * 0.86,
      );
    return finish(o, 0.55, 0.05);
  },
  (r) => {
    const o = buf(2.3),
      f = r.range(430, 490);
    for (const [t, l, k] of [
      [0.02, 0.22, 1],
      [0.3, 0.52, 1.13],
      [0.92, 0.3, 1.02],
      [1.34, 0.24, 1],
      [1.66, 0.2, 0.96],
    ] as const) {
      whistle(o, t, l, 0.9, f * k, f * k * 0.96, 20, 24, 5);
      whistle(o, t, l, 0.12, f * k * 2, f * k * 1.92, 40);
    }
    return finish(filter(o, 1300, 'lp'), 0.6, 0.05);
  },
];
/** Crow: a harsh voice, many harmonics with a noisy pitch. */
const caw: Recipe = (r) => {
  const n = 1 + r.int(3),
    o = buf(0.42 * n + 0.15);
  for (let c = 0; c < n; c++) {
    const f0 = r.range(470, 560),
      len = r.range(0.2, 0.31),
      j = wander(r, 130),
      k = r.range(0.7, 1),
      at = c * 0.42;
    let p = 0;
    const s = new Svf(1500, 1.1),
      n0 = Math.round(at * SR);
    for (let i = 0; i < len * SR; i++) {
      const t = i / SR,
        u = t / len;
      p += (f0 * (1 + 0.16 * Math.sin(Math.PI * u) - 0.2 * u) * (1 + 0.07 * j(t))) / SR;
      const w = 2 * (p % 1) - 1;
      s.run(w * 0.8 + r.jitter(0.5));
      o[n0 + i]! += (s.bp * 1.4 + s.lp * 0.2) * k * Math.sin(Math.PI * u) ** 0.5;
    }
  }
  return finish(filter(o, 520, 'hp'), 0.7, 0.05);
};
const owl: Recipe = (r) => {
  const o = buf(2.9),
    f = r.range(355, 400);
  whistle(o, 0.02, 0.36, 0.8, f, f * 0.98, 12);
  whistle(o, 1.05, 0.14, 0.45, f * 0.97, f * 0.97);
  whistle(o, 1.36, 1.1, 0.95, f, f * 0.94, 14, 9, 7);
  noise(o, r, (t) => 0.012 * Math.exp(-(((t - 1.8) / 0.6) ** 2)), flat(700));
  return finish(o, 0.6, 0.1);
};
const crickets: Recipe = (r) => {
  const o = buf(4.8);
  for (const [f, period, a, off] of [
    [4480, 0.43, 0.8, 0],
    [4760, 0.51, 0.45, 0.2],
    [4300, 0.61, 0.3, 0.37],
  ] as const)
    for (let t = off; t < 4.7; t += period * r.range(0.97, 1.03))
      for (let k = 0; k < 3; k++) whistle(o, t + k * 0.034, 0.024, a, f, f * 0.995);
  return loop(o, 4.08, 0.5);
};
const drip: Recipe = (r) => {
  const o = buf(0.3),
    f = r.range(720, 1250);
  tone(o, decay(0.022, 0.0006), (t) => f * (1 + 14 * t), 0.004);
  noise(o, r, (t) => 0.15 * Math.exp(-t / 0.002), flat(4000));
  if (r.chance(0.5)) tone(o, decay(0.014, 0.0006), (t) => f * 1.7 * (1 + 10 * t), 0.04);
  return finish(o, 0.7, 0.05);
};

// ------------------------------------------------------------------ the player
const stepStone: Recipe = (r) => {
  const o = buf(0.32);
  strike(o, 0.001, modes(r, 5, 620, 3600, 0.006, 0.45), 0.7, 0.9, r);
  noise(o, r, (t) => 1.1 * Math.exp(-t / 0.012), sweep(2300, 320, 0.012));
  tone(o, decay(0.022, 0.001), sweep(118, 68, 0.012));
  const at = r.range(0.06, 0.1);
  noise(o, r, (t) => 0.22 * hump(0.03, 0.12, 1)(t), flat(r.range(2300, 3800)), 'bp', 0.7, at);
  knock(o, r, at + 0.01, 0.09, 0.02);
  return finish(o, 0.8, 0.08);
};
const stepWood: Recipe = (r) => {
  const o = buf(0.42);
  strike(
    o,
    0.001,
    jitter(
      r,
      [
        [118, 0.055, 1.2],
        [205, 0.05, 1],
        [336, 0.036, 0.8],
        [610, 0.02, 0.5],
        [1210, 0.009, 0.3],
      ],
      0.15,
    ),
    1,
    0.6,
    r,
  );
  noise(o, r, (t) => 0.4 * Math.exp(-t / 0.01), sweep(1700, 300, 0.01));
  noise(o, r, (t) => 0.1 * hump(0.03, 0.12, 1)(t), flat(2600), 'bp', 0.7, 0.07);
  if (r.chance(0.25))
    groan(
      o,
      r,
      0.16,
      flat(48),
      flat(0.07),
      [
        [420, 0.01, 1],
        [990, 0.006, 0.6],
      ],
      0.2,
    );
  return finish(o, 0.8, 0.12);
};
const stepEarth: Recipe = (r) => {
  const o = buf(0.36);
  noise(o, r, (t) => 1.3 * hump(0.008, 0.11, 1)(t), sweep(820, 200, 0.03));
  noise(
    o,
    r,
    (t) => 0.3 * hump(0.03, 0.22, 1)(t) * (0.6 + 0.4 * Math.sin(t * 700)),
    flat(r.range(2200, 3400)),
    'bp',
    0.6,
    0.015,
  );
  scatter(r, 0.15, flat(70), (t) => knock(o, r, t, r.range(0.01, 0.06), 0.01));
  return finish(o, 0.75, 0.1);
};
const stepRubble: Recipe = (r) => {
  const o = buf(0.42),
    e = hump(0.03, 0.26, 1);
  scatter(
    r,
    0.28,
    (t) => 130 * e(t),
    (t) => knock(o, r, t, r.range(0.05, 0.6) * (0.3 + e(t)), 0.012 * 5 ** r.next()),
  );
  noise(o, r, (t) => 0.6 * Math.exp(-t / 0.016), sweep(1500, 260, 0.015));
  return finish(o, 0.8, 0.1);
};
const land: Recipe = (r) => {
  const o = buf(0.6);
  mix(o, stepStone(r, 0), 0, 1);
  mix(o, stepStone(r, 0), 0.028, 0.8);
  noise(o, r, (t) => 1.6 * Math.exp(-t / 0.04), sweep(500, 120, 0.03));
  tone(o, (t) => 1.1 * decay(0.05, 0.002)(t), sweep(92, 46, 0.03));
  rustle(o, r, 0.02, 0.4, 0.5);
  tick(o, r, 0.05, 0.16, 1500, 5000, 0.015);
  return finish(o, 0.9, 0.2);
};
const hurt: Recipe = (r) => {
  const o = buf(0.7);
  noise(o, r, (t) => 2 * Math.exp(-t / 0.05), sweep(620, 90, 0.04));
  tone(o, (t) => 1.3 * decay(0.09, 0.002)(t), sweep(88, 38, 0.05));
  rustle(o, r, 0.03, 0.4, 0.4);
  return finish(drive(o, 1.4), 0.95, 0.2);
};
const heart: Recipe = (r) => {
  const o = buf(0.7);
  for (const [at, a, f] of [
    [0.004, 1, 62],
    [0.23, 0.72, 74],
  ] as const) {
    tone(o, (t) => a * decay(0.05, 0.008)(t), sweep(f, f * 0.62, 0.05), at);
    noise(o, r, (t) => a * 0.6 * (1 - Math.exp(-t / 0.006)) * Math.exp(-t / 0.035), flat(110), 'lp', 0.7, at, 0.3);
  }
  return finish(o, 0.9, 0.2);
};
/** Ringing after a close blast. Loops. */
const ring: Recipe = () => {
  const o = buf(2),
    n = o.length;
  for (const [f, a, b] of [
    [5210, 0.6, 0.5],
    [5236, 0.35, 1],
    [6480, 0.22, 1.5],
    [3970, 0.12, 0.5],
  ] as const)
    for (let i = 0; i < n; i++)
      o[i]! +=
        a *
        Math.sin((2 * Math.PI * Math.round(f * 2) * i) / n) *
        (0.8 + 0.2 * Math.sin((2 * Math.PI * Math.round(b * 2) * i) / n));
  let m = 0;
  for (const x of o) m = Math.max(m, Math.abs(x));
  for (let i = 0; i < n; i++) o[i]! *= 0.6 / m;
  return o;
};

const fragBounce: Recipe = (r) => {
  const o = buf(0.5);
  strike(o, 0.001, metal(r, r.range(820, 1120), 8, 0.035), 1, 1.4, r);
  knock(o, r, 0.001, 0.5, 0.05);
  if (r.chance(0.6)) strike(o, r.range(0.05, 0.11), metal(r, 1150, 6, 0.03), 0.3, 1.6, r);
  return finish(o, 0.85, 0.12);
};
const stick: Recipe = (r) => {
  const o = buf(0.4);
  noise(o, r, (t) => 1.3 * Math.exp(-t / 0.012), sweep(2600, 300, 0.012));
  strike(
    o,
    0.001,
    [
      [240, 0.025, 1],
      [610, 0.018, 0.7],
      [1450, 0.01, 0.5],
    ],
    1.1,
    0.8,
    r,
  );
  tick(o, r, 0.02, 0.3, 1200, 4200, 0.01);
  return finish(o, 0.85, 0.1);
};
const beep: Recipe = () => {
  const o = buf(0.24);
  for (const at of [0.002, 0.1])
    for (const [f, a] of [
      [2350, 1],
      [4700, 0.25],
      [7050, 0.1],
    ] as const)
      tone(o, (t) => (t < 0.052 ? a * Math.min(1, t / 0.002, (0.052 - t) / 0.004) : 0), flat(f), at, 0.06);
  return finish(o, 0.5, 0.02);
};

/** Every sound with its number of variants. */
export const BANK: Record<string, [number, Recipe]> = {
  'blast.near': [3, near],
  'blast.body': [3, body],
  'blast.tail': [2, tail],
  'blast.rain': [3, rain],
  'blast.slap': [2, slap],
  'rpg.fire': [2, rpgFire],
  'rocket.loop': [1, rocket],
  'mgl.fire': [3, mglFire],
  ...FOLEY,
  ...PURPLE,
  'stone.s': [5, stoneHit(0.05, 0.22)],
  'stone.m': [6, stoneHit(0.22, 0.5)],
  'stone.l': [5, stoneHit(0.62, 1.1)],
  'wood.s': [4, woodHit(WOOD_S, 0.35, 0)],
  'wood.l': [4, woodHit(WOOD_L, 0.7, 1)],
  'metal.s': [4, metalHit(1500, 0.12, 0.9)],
  'metal.l': [3, metalHit(420, 0.4, 2)],
  chain: [2, chain],
  pot: [4, pot],
  glass: [4, glass],
  soft: [3, soft],
  earth: [4, earth],
  'stone.crack': [5, stoneCrack],
  'wood.crack': [6, woodCrack],
  'wood.split': [4, woodSplit],
  crumble: [3, crumble],
  collapse: [2, collapse],
  'slide.loop': [1, slide],
  'trickle.loop': [1, trickle],
  'creak.wood': [5, creakWood],
  'creak.stone': [4, creakStone],
  snap: [2, snap],
  'door.open': [2, doorOpen],
  'door.shut': [2, doorShut],
  'fire.loop': [2, flames(6.5, 26, 0.34, 7)],
  'torch.loop': [2, flames(5, 5, 0.32, 10)],
  ignite: [2, ignite],
  'wind.loop': [2, wind],
  bird: [8, (r, v) => BIRDS[v % 4]!(r, v)],
  caw: [3, caw],
  owl: [2, owl],
  'crickets.loop': [1, crickets],
  drip: [4, drip],
  'step.stone': [6, stepStone],
  'step.wood': [5, stepWood],
  'step.earth': [5, stepEarth],
  'step.rubble': [5, stepRubble],
  land: [2, land],
  hurt: [2, hurt],
  heart: [1, heart],
  'ring.loop': [1, ring],
  'frag.bounce': [4, fragBounce],
  stick: [2, stick],
  beep: [1, beep],
};

/** Dull sounds that are stored at half the sample rate. */
export const HALF: ReadonlySet<string> = new Set([
  'blast.body',
  'blast.tail',
  'collapse',
  'slide.loop',
  'wind.loop',
  'creak.stone',
  'owl',
  'heart',
  'hurt',
  'slow.in',
  'ignite',
  'stone.l',
]);
/** Make variant `v` of a sound; always the same result. */
export function synth(name: string, v: number): Float32Array {
  let h = 2166136261;
  for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const x = BANK[name]![1](new Rng((h ^ Math.imul(v + 1, 0x9e3779b1)) >>> 0), v);
  return HALF.has(name) ? halve(x) : x;
}
