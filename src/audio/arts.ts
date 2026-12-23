import { Rng } from '../shared/rng';
import {
  filter,
  buf,
  drive,
  finish,
  hump,
  loop,
  modes,
  noise,
  scatter,
  shock,
  strike,
  tone,
  wander,
  type Shape,
} from './dsp';
import { flat, jitter, knock, metal, rubble, sweep, tear, WOOD_L, type Recipe } from './blocks';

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

// ------------------------------------------------------------------ Kamehameha
/** Notes that agree with each other: the light of a clear mind, not of an accident. */
const PURE = [1, 1.5, 2, 3, 4.01] as const;
/** The trembling voice of gathered strength. */
const flutter =
  (rate: number, depth: number): Shape =>
  (t) =>
    1 - depth + depth * Math.abs(Math.sin(Math.PI * rate * t));
/** Strength wakes up between the hands: one bright point and a long breath in. */
const kameLit: Recipe = (r) => {
  const o = buf(1.3),
    g = wander(r, 34),
    f = flutter(15, 0.45);
  noise(o, r, (t) => 1.2 * hump(0.62, 1.2, 1.5)(t) * (1 + 0.5 * g(t)), sweep(520, 3400, 0.5), 'bp', 1.2);
  choir(o, r, 146.8, PURE, (t) => 0.85 * hump(0.5, 1.3, 1.1)(t) * f(t), sweep(0.62, 1, 0.24));
  strike(o, 0.003, modes(r, 9, 1700, 8800, 0.3, 0.3), 0.5, 3, r);
  tone(o, (t) => 0.55 * hump(0.4, 1.2, 1.2)(t), sweep(38, 66, 0.3));
  return finish(drive(o, 1.2), 0.85, 0.3);
};
/** Held and growing; the game raises its pitch with the charge. */
const kameHum: Recipe = (r) => {
  const o = buf(3),
    g = wander(r, 19),
    f = flutter(16, 0.5);
  choir(o, r, 73.4, PURE, (t) => 0.62 * f(t), flat(1));
  choir(o, r, 587.3, [1, 1.5, 2.01], (t) => 0.24 * f(t + 0.02), flat(1));
  noise(
    o,
    r,
    (t) => 0.95 * (0.7 + 0.6 * g(t)) * f(t),
    (t) => 900 + 420 * g(t),
    'bp',
    1.1,
  );
  noise(o, r, (t) => 0.34 * (1 + 0.7 * g(t)), flat(5200), 'bp', 0.9);
  arcs(o, r, 0, 2.8, flat(9), flat(0.45));
  return loop(drive(o, 1.5), 2.5, 0.8);
};
/** The gates open: the air is pushed aside faster than it can move. */
const kameFire: Recipe = (r) => {
  const o = buf(3.2),
    g = wander(r, 36),
    f = flutter(23, 0.35);
  shock(o, 0.0008, 0.013, 3.4);
  shock(o, 0.034, 0.02, 1.9);
  tone(o, (t) => 1.5 * (1 - Math.exp(-t / 0.005)) * Math.exp(-t / 0.55), sweep(168, 30, 0.16));
  noise(o, r, (t) => 3 * Math.exp(-t / 0.08), sweep(9500, 500, 0.06));
  // The roar opens upwards instead of dying away: this is only the beginning.
  noise(
    o,
    r,
    (t) => 6.5 * (1 - Math.exp(-t / 0.06)) * Math.exp(-t / 0.85) * (1 + 0.6 * g(t)),
    (t) => 240 + 2300 * (1 - Math.exp(-t / 0.28)) * Math.exp(-t / 1.5),
    'bp',
    0.6,
  );
  choir(o, r, 146.8, PURE, (t) => 1.05 * (1 - Math.exp(-t / 0.03)) * Math.exp(-t / 0.8) * f(t), sweep(0.7, 1.5, 0.22));
  arcs(
    o,
    r,
    0.03,
    1.6,
    (t) => 60 * Math.exp(-t / 0.4) + 6,
    (t) => 0.8 * Math.exp(-t / 0.8),
  );
  return finish(drive(o, 1.4), 0.98, 0.9);
};
/** The stream while it leaves the hands: a waterfall of light. */
const kameFlow: Recipe = (r) => {
  const o = buf(3.6),
    g = wander(r, 44),
    h = wander(r, 9),
    f = flutter(27, 0.4);
  noise(
    o,
    r,
    (t) => 2.2 * (1 + 0.6 * g(t)),
    (t) => 230 + 80 * h(t),
    'bp',
    0.6,
  );
  noise(
    o,
    r,
    (t) => 1.25 * (1 + 0.5 * h(t)) * f(t),
    (t) => 1250 + 500 * h(t),
    'bp',
    0.8,
  );
  noise(o, r, (t) => 0.4 * (1 + 0.8 * g(t)), flat(6200), 'bp', 0.8);
  choir(
    o,
    r,
    55,
    [1, 1.01, 1.5, 2.02, 3.02],
    (t) => 0.8 * f(t),
    (t) => 1 + 0.012 * h(t),
  );
  choir(o, r, 440, [1, 1.5, 2.01], (t) => 0.3 * f(t), flat(1));
  arcs(o, r, 0, 3.4, flat(20), flat(0.7));
  return loop(drive(o, 1.9), 3.1, 0.88);
};
/** Where it bores: masonry bursting block after block. */
const kameBore: Recipe = (r) => {
  const o = buf(3.6),
    g = wander(r, 52),
    h = wander(r, 8);
  noise(o, r, (t) => 2 * (1 + 0.8 * g(t)), flat(130), 'lp', 0.9);
  noise(
    o,
    r,
    (t) => 1.5 * (1 + 0.8 * g(t)),
    (t) => 620 + 300 * h(t),
    'bp',
    0.7,
  );
  rubble(o, r, 3.4, flat(46), flat(1.5), 0.05, 0.6);
  scatter(r, 3.4, flat(5), (t) => {
    shock(o, t, r.range(0.003, 0.012), r.range(0.8, 2));
    noise(o, r, (u) => 1.1 * Math.exp(-u / 0.03), sweep(3000, 200, 0.03), 'lp', 0.7, t, 0.2);
  });
  return loop(drive(o, 1.4), 3.1, 0.9);
};
/** The dome at its end: a second sun, then a long silence that rings. */
const kameNova: Recipe = (r) => {
  const o = buf(5),
    g = wander(r, 9);
  shock(o, 0.001, 0.018, 3);
  shock(o, 0.07, 0.03, 1.8);
  tone(o, (t) => 1.6 * (1 - Math.exp(-t / 0.012)) * Math.exp(-t / 0.9), sweep(94, 22, 0.4));
  noise(
    o,
    r,
    (t) => 7 * (1 - Math.exp(-t / 0.08)) * Math.exp(-t / 0.9) * (1 + 0.6 * g(t)),
    (t) => 160 + 3600 * hump(0.32, 1.7, 1.2)(t),
    'bp',
    0.55,
  );
  choir(
    o,
    r,
    146.8,
    PURE,
    (t) => 1.05 * (1 - Math.exp(-t / 0.05)) * Math.exp(-t / 1.15),
    (t) => 0.5 + 1.1 * (1 - Math.exp(-t / 0.3)) - 0.3 * Math.min(1, t / 3),
  );
  strike(o, 0.02, modes(r, 16, 700, 9000, 0.9, 0.4), 0.55, 3, r);
  arcs(
    o,
    r,
    0.08,
    2.6,
    (t) => 50 * Math.exp(-t / 0.7) + 2,
    (t) => 0.7 * Math.exp(-t / 1.1),
  );
  return finish(drive(o, 1.35), 0.98, 1.4);
};

// ------------------------------------------------------------------ Blue and Red
/** The point leaves the hand and the air goes after it. */
const blueFire: Recipe = (r) => {
  const o = buf(1.5),
    g = wander(r, 30);
  shock(o, 0.001, 0.006, 1.8);
  tone(o, (t) => 1.05 * (1 - Math.exp(-t / 0.006)) * Math.exp(-t / 0.3), sweep(140, 34, 0.1));
  noise(o, r, (t) => 4.5 * hump(0.26, 1.35, 1.3)(t) * (1 + 0.5 * g(t)), sweep(5600, 380, 0.24), 'bp', 0.9);
  choir(o, r, 310, [1, 1.51, 2.27], (t) => 0.75 * Math.exp(-t / 0.42), sweep(2.2, 0.55, 0.22));
  arcs(o, r, 0.02, 0.8, flat(22), (t) => 0.7 * Math.exp(-t / 0.4));
  return finish(drive(o, 1.3), 0.92, 0.35);
};
/** Everything falls towards it: wind that goes round and never arrives. */
const blueWell: Recipe = (r) => {
  const o = buf(3.7),
    g = wander(r, 21),
    turn = (t: number): number => 0.55 + 0.45 * Math.sin((2 * Math.PI * 9 * t) / 3.2);
  choir(o, r, 38, [1, 1.026, 1.5, 2.03, 3.01], (t) => 0.8 * (0.6 + 0.4 * turn(t)), flat(1));
  noise(
    o,
    r,
    (t) => 1.9 * turn(t) * (1 + 0.4 * g(t)),
    (t) => 330 + 420 * turn(t) + 90 * g(t),
    'bp',
    1.5,
  );
  noise(
    o,
    r,
    (t) => 0.7 * turn(t + 0.12) * (1 + 0.5 * g(t)),
    (t) => 1500 + 1500 * turn(t + 0.1),
    'bp',
    1.8,
  );
  choir(o, r, 465, [1, 1.34, 1.79], (t) => 0.22 * turn(t + 0.06), flat(1));
  arcs(o, r, 0, 3.5, flat(13), flat(0.8));
  return loop(drive(o, 1.7), 3.2, 0.86);
};
/** All it holds is pressed into one ball. Lasts exactly as long as the crush. */
const blueCrush: Recipe = (r) => {
  const T = 0.42,
    o = buf(T + 0.05),
    u = (t: number): number => Math.min(1, t / T),
    cut = (t: number): number => (t < T - 0.02 ? 1 : Math.exp(-(t - T + 0.02) / 0.005));
  noise(
    o,
    r,
    (t) => 1.9 * u(t) ** 1.8 * cut(t),
    (t) => 240 * 20 ** u(t),
    'bp',
    1.1,
  );
  choir(
    o,
    r,
    88,
    [1, 1.47, 2.1, 3.3],
    (t) => 0.9 * u(t) ** 1.4 * cut(t),
    (t) => 4.5 ** u(t),
  );
  rubble(
    o,
    r,
    T - 0.04,
    (t) => 30 + 140 * u(t) ** 2,
    (t) => 0.7 + u(t),
    0.05,
    0.4,
  );
  return finish(drive(o, 1.5), 0.94, 0.006);
};
/** And lets go. */
const blueHurl: Recipe = (r) => {
  const o = buf(2.2),
    g = wander(r, 24);
  shock(o, 0.001, 0.012, 2.6);
  tone(o, (t) => 1.4 * (1 - Math.exp(-t / 0.005)) * Math.exp(-t / 0.42), sweep(120, 28, 0.14));
  noise(o, r, (t) => 5 * Math.exp(-t / 0.42) * (1 + 0.6 * g(t)), sweep(4200, 160, 0.26), 'bp', 0.7);
  rubble(
    o,
    r,
    0.7,
    (t) => 60 * Math.exp(-t / 0.25) + 5,
    (t) => 1.2 * Math.exp(-t / 0.4),
    0.05,
    0.45,
  );
  choir(o, r, 233, [1, 1.51, 2.27], (t) => 0.6 * Math.exp(-t / 0.4), sweep(1.8, 0.6, 0.25));
  return finish(drive(o, 1.4), 0.96, 0.5);
};
/** Flicked from the finger: a whip with thunder behind it. */
const redFire: Recipe = (r) => {
  const o = buf(1.7),
    g = wander(r, 48);
  shock(o, 0.0006, 0.0035, 3.4);
  shock(o, 0.011, 0.012, 1.8);
  noise(o, r, (t) => 2.4 * Math.exp(-t / 0.028), sweep(11000, 700, 0.03));
  tone(o, (t) => 1.3 * (1 - Math.exp(-t / 0.003)) * Math.exp(-t / 0.24), sweep(310, 42, 0.05));
  noise(o, r, (t) => 4.2 * Math.exp(-t / 0.34) * (1 + 0.7 * g(t)), sweep(3800, 420, 0.3), 'bp', 0.9);
  choir(o, r, 207, [1, 1.06, 1.94, 2.7, 4.1], (t) => 0.8 * Math.exp(-t / 0.3), sweep(2.4, 0.8, 0.14));
  arcs(o, r, 0.01, 0.9, flat(38), (t) => 1.1 * Math.exp(-t / 0.35));
  return finish(drive(o, 1.6), 0.97, 0.4);
};
/** One enormous push. The wall of air passes, and drags its own echo after it. */
const redNova: Recipe = (r) => {
  const o = buf(4.4),
    g = wander(r, 14);
  shock(o, 0.0008, 0.02, 3.6);
  shock(o, 0.1, 0.04, 2.2);
  tone(o, (t) => 1.7 * (1 - Math.exp(-t / 0.006)) * Math.exp(-t / 0.75), sweep(136, 24, 0.22));
  tone(o, (t) => 0.8 * Math.exp(-t / 0.5) * (0.6 + 0.4 * g(t)), sweep(230, 55, 0.3));
  noise(o, r, (t) => 2.8 * Math.exp(-t / 0.16), sweep(8000, 260, 0.14));
  noise(
    o,
    r,
    (t) => 7 * hump(0.16, 3.6, 1.1)(t) * Math.exp(-t / 1.1) * (1 + 0.6 * g(t)),
    sweep(2600, 150, 0.7),
    'bp',
    0.55,
  );
  choir(o, r, 116.5, [1, 1.06, 1.94, 2.7, 4.6], (t) => 0.9 * Math.exp(-t / 0.7), sweep(2.6, 0.5, 0.35));
  arcs(
    o,
    r,
    0.03,
    2.4,
    (t) => 90 * Math.exp(-t / 0.5) + 3,
    (t) => 1 * Math.exp(-t / 0.9),
  );
  return finish(drive(o, 1.6), 0.98, 1.2);
};

// ------------------------------------------------------------------ Gate of Babylon
/** Partials of a great bell, with a third that makes it solemn. */
const BELL = [0.5, 1, 1.2, 1.5, 2, 2.52, 3.01, 4.17, 5.43] as const;
function bell(o: Float32Array, r: Rng, at: number, f: number, d: number, a: number): void {
  strike(
    o,
    at,
    BELL.map((x, i) => [f * x * r.range(0.998, 1.002), d / (1 + 0.42 * i), 0.2 / (1 + 0.3 * i)] as const),
    a,
    1.8,
    r,
  );
}
const SCALE = [1, 1.125, 1.25, 1.5, 1.6875, 2] as const;
/** Gold dust: tiny bells, each a note of the same scale. */
function chimes(o: Float32Array, r: Rng, from: number, len: number, rate: Shape, a: Shape, f = 2349): void {
  scatter(r, len, rate, (t) => {
    const x = f * SCALE[Math.floor(r.next() * SCALE.length)]! * (r.chance(0.35) ? 2 : 1);
    strike(
      o,
      from + t,
      [
        [x, r.range(0.12, 0.34), 1],
        [x * 2.76, 0.07, 0.4],
        [x * 5.4, 0.03, 0.2],
      ],
      a(t) * r.range(0.25, 1),
      3.2,
      r,
    );
  });
}
/** A steel edge drawn past the ear. */
function edge(o: Float32Array, r: Rng, at: number, f: number, d: number, a: number): void {
  strike(o, at, metal(r, f, 9, d), a, 2.6, r);
  // The blade shivers: two modes a few hertz apart.
  for (const k of [1, 1.013])
    tone(o, (t) => 0.16 * a * (1 - Math.exp(-t / 0.004)) * Math.exp(-t / (d * 1.5)), flat(f * 2.31 * k), at, d * 8);
}
/** The treasury answers: a bell from very far below, and light running along its rim. */
const gateOpen: Recipe = (r) => {
  const o = buf(3.4);
  bell(o, r, 0.002, 146.8, 1.5, 1);
  bell(o, r, 0.09, 220.2, 1.1, 0.5);
  tone(o, (t) => 0.5 * hump(0.3, 1.9, 1.2)(t), sweep(44, 73.4, 0.3));
  choir(o, r, 293.7, [1, 1.5, 2, 2.52, 3], (t) => 0.3 * hump(0.5, 2.8, 1)(t), sweep(0.94, 1, 0.2));
  noise(o, r, (t) => 1.3 * hump(0.4, 1.8, 1.4)(t), sweep(700, 6800, 0.5), 'bp', 1.2);
  chimes(
    o,
    r,
    0.12,
    2.1,
    (t) => 26 * hump(0.5, 2.1, 1)(t) + 3,
    (t) => 0.34 * Math.exp(-t / 1.6),
  );
  return finish(drive(o, 1), 0.9, 0.9);
};
/** Dozens of open doors: a chord that shimmers like heat over gold. */
const gateHum: Recipe = (r) => {
  const o = buf(4.5),
    g = wander(r, 6);
  choir(o, r, 73.4, [1, 2, 3, 4.01], (t) => 0.5 * (1 + 0.2 * g(t)), flat(1));
  choir(o, r, 293.7, [1, 1.26, 1.5, 2, 3], (t) => 0.3 * (1 + 0.3 * g(t + 0.4)), flat(1));
  noise(
    o,
    r,
    (t) => 0.3 * (1 + 0.6 * g(t)),
    (t) => 3600 + 1500 * g(t),
    'bp',
    1.4,
  );
  chimes(o, r, 0, 4, flat(7), flat(0.11));
  return loop(o, 3.9, 0.7);
};
/** One door: a drop falling into liquid gold. */
const gateRipple: Recipe = (r, v) => {
  const o = buf(1.1),
    f = 587.3 * SCALE[(v * 5 + 1) % SCALE.length]!;
  tone(
    o,
    (t) => 0.8 * (1 - Math.exp(-t / 0.004)) * Math.exp(-t / 0.085),
    (t) => f * (0.45 + 0.65 * Math.min(1, t / 0.07)),
  );
  bell(o, r, 0.055, f, 0.42, 1.7);
  noise(o, r, (t) => 0.5 * hump(0.07, 0.6, 1.4)(t), sweep(900, 5200, 0.09), 'bp', 1.6);
  chimes(o, r, 0.08, 0.5, flat(12), (t) => 0.14 * Math.exp(-t / 0.3));
  return finish(o, 0.8, 0.3);
};
/** A weapon leaves: steel, wind and the kick of the portal. */
const gateLaunch: Recipe = (r) => {
  const o = buf(1.15),
    g = wander(r, 40);
  shock(o, 0.001, 0.0045, 1.7);
  tone(o, (t) => 1.1 * Math.exp(-t / 0.11), sweep(190, 48, 0.04));
  noise(o, r, (t) => 3 * (1 - Math.exp(-t / 0.006)) * Math.exp(-t / 0.05), sweep(1900, 8600, 0.03), 'bp', 1.1);
  noise(o, r, (t) => 3.6 * hump(0.05, 0.75, 1.2)(t) * (1 + 0.4 * g(t)), sweep(5200, 420, 0.16), 'bp', 0.9);
  edge(o, r, 0.004, r.range(1250, 2300), 0.16, 0.75);
  return finish(drive(o, 1.2), 0.9, 0.3);
};
/** The whole sky opens. */
const gateSky: Recipe = (r) => {
  const o = buf(4.6);
  bell(o, r, 0.004, 73.4, 2.2, 1.3);
  bell(o, r, 0.16, 110.1, 1.8, 0.9);
  bell(o, r, 0.34, 146.8, 1.6, 0.8);
  shock(o, 0.002, 0.014, 1.5);
  tone(o, (t) => 0.8 * hump(0.5, 3, 1.1)(t), sweep(29, 55, 0.5));
  choir(o, r, 146.8, [1, 1.26, 1.5, 2, 3, 4], (t) => 0.42 * hump(0.9, 4.2, 1.1)(t), sweep(0.9, 1, 0.3));
  noise(o, r, (t) => 1.6 * hump(0.8, 3, 1.5)(t), sweep(400, 7200, 0.9), 'bp', 1);
  chimes(
    o,
    r,
    0.2,
    3.2,
    (t) => 44 * hump(0.9, 3.2, 1)(t) + 3,
    (t) => 0.42 * Math.exp(-t / 2.6),
  );
  return finish(drive(o, 1.15), 0.95, 1.2);
};
/** Doors fall shut one after the other, downwards. */
const gateClose: Recipe = (r) => {
  const o = buf(1.9);
  for (let i = 0; i < 6; i++) bell(o, r, 0.01 + i * 0.085, 880 / SCALE[i % SCALE.length]!, 0.34, 2 * (1 - i * 0.09));
  noise(o, r, (t) => 0.8 * Math.exp(-t / 0.35), sweep(5200, 500, 0.3), 'bp', 1.2);
  tone(o, (t) => 0.55 * hump(0.45, 1.5, 1.1)(t), sweep(110, 49, 0.35));
  return finish(o, 0.8, 0.5);
};
/** Point first into masonry: a crack, a clang, and the blade trembling where it stands. */
const bladeStone: Recipe = (r) => {
  const o = buf(1.7),
    q = r.range(23, 34),
    f = r.range(700, 1150);
  shock(o, 0.0005, 0.0024, 2.4);
  knock(o, r, 0.001, 1.5, 0.3);
  noise(o, r, (t) => 3 * Math.exp(-t / 0.024), sweep(8800, 900, 0.02));
  edge(o, r, 0.001, f, 0.3, 0.8);
  for (const k of [1, 2.76])
    tone(
      o,
      (t) => (0.34 / k) * Math.exp(-t / 0.36) * (0.5 + 0.5 * Math.sin(2 * Math.PI * q * t)),
      (t) => f * 0.52 * k * (1 + 0.012 * Math.sin(2 * Math.PI * q * t)),
    );
  rubble(
    o,
    r,
    0.7,
    (t) => 34 * Math.exp(-t / 0.18) + 2,
    (t) => 0.55 * Math.exp(-t / 0.3),
    0.02,
    0.12,
  );
  return finish(drive(o, 1.2), 0.93, 0.5);
};
const bladeWood: Recipe = (r) => {
  const o = buf(1.1),
    q = r.range(20, 29);
  shock(o, 0.0006, 0.004, 1.8);
  strike(o, 0.001, jitter(r, WOOD_L), 1.7, 1, r);
  tear(o, r, 0.004, 0.16, 0.8, 190, 700, 4200);
  edge(o, r, 0.002, r.range(620, 900), 0.12, 0.42);
  tone(
    o,
    (t) => 0.5 * Math.exp(-t / 0.2) * (0.5 + 0.5 * Math.sin(2 * Math.PI * q * t)),
    (t) => 148 * (1 + 0.02 * Math.sin(2 * Math.PI * q * t)),
  );
  return finish(drive(o, 1.2), 0.9, 0.3);
};
const bladeEarth: Recipe = (r) => {
  const o = buf(0.8);
  shock(o, 0.0008, 0.006, 1.5);
  noise(o, r, (t) => 1.7 * Math.exp(-t / 0.045), sweep(1500, 160, 0.03), 'lp', 0.8);
  edge(o, r, 0.002, r.range(560, 800), 0.09, 0.3);
  rubble(
    o,
    r,
    0.4,
    (t) => 60 * Math.exp(-t / 0.12),
    (t) => 0.35 * Math.exp(-t / 0.2),
    0.01,
    0.05,
  );
  return finish(drive(o, 1.1), 0.88, 0.2);
};
/** It was only ever light. */
const bladeFade: Recipe = (r) => {
  const o = buf(1.3);
  noise(o, r, (t) => 0.5 * hump(0.4, 1.1, 1.2)(t), sweep(1800, 7600, 0.4), 'bp', 1.8);
  chimes(o, r, 0, 0.9, flat(24), (t) => 0.3 * hump(0.4, 1, 1)(t), 2637);
  return finish(filter(o, 900, 'hp'), 0.6, 0.4);
};
/** What a treasure adds to its own blast. */
const gateBurst: Recipe = (r) => {
  const o = buf(2.8);
  bell(o, r, 0.002, r.range(180, 230), 0.9, 1.7);
  shock(o, 0.001, 0.01, 1.8);
  noise(o, r, (t) => 3.4 * Math.exp(-t / 0.3), sweep(7000, 500, 0.2), 'bp', 0.8);
  choir(o, r, 146.8, [1, 1.5, 2, 3], (t) => 0.4 * Math.exp(-t / 0.6), sweep(1.7, 0.9, 0.2));
  chimes(
    o,
    r,
    0.05,
    1.5,
    (t) => 50 * Math.exp(-t / 0.5) + 3,
    (t) => 0.24 * Math.exp(-t / 0.9),
  );
  return finish(drive(o, 1.2), 0.93, 0.8);
};

/** Every sound of the anime attacks with its number of variants. */
export const ARTS: Record<string, [number, Recipe]> = {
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
  'kame.lit': [1, kameLit],
  'kame.loop': [1, kameHum],
  'kame.fire': [2, kameFire],
  'beam.loop': [1, kameFlow],
  'bore.loop': [1, kameBore],
  'kame.nova': [2, kameNova],
  'blue.fire': [1, blueFire],
  'well.loop': [1, blueWell],
  'blue.crush': [2, blueCrush],
  'blue.hurl': [2, blueHurl],
  'red.fire': [2, redFire],
  'red.nova': [2, redNova],
  'gate.open': [1, gateOpen],
  'gate.loop': [1, gateHum],
  'gate.ripple': [6, gateRipple],
  'gate.launch': [6, gateLaunch],
  'gate.sky': [1, gateSky],
  'gate.close': [1, gateClose],
  'gate.burst': [2, gateBurst],
  'blade.stone': [5, bladeStone],
  'blade.wood': [3, bladeWood],
  'blade.earth': [2, bladeEarth],
  'blade.fade': [3, bladeFade],
};
