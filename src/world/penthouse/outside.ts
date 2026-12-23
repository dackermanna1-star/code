import { Flag, Pattern } from '../../shared/elements';
import { Mat } from '../../shared/materials';
import { Picture, Tone } from '../../shared/tones';
import { axisAngle, qmul } from '../../shared/vec';
import type { Builder } from '../builder';
import * as F from './furniture';
import { FIX, Frame, HANG, light, ring, SOFT, spot, WARM } from './kit';
import { CLEAR, ROOF, Y44, Y45, Y46 } from './plan';

const { PI } = Math;
const lit = { pattern: Pattern.Lit, tone: Tone.warm };

export function terraces(b: Builder): void {
  const y = Y45;
  // West: long table under the evening sun.
  const w = new Frame(b, [4.6, y, 13.55], 0);
  F.slabTable(w, 3.4, 1.05, 0.75, Mat.Teak, Mat.Teak);
  for (let i = 0; i < 4; i++)
    for (const s of [1, -1]) {
      const p = w.sub([-1.26 + i * 0.84, 0, s * 0.36], s > 0 ? 0 : PI);
      if (i !== 2 || s > 0) F.place(p, 0.751, false);
      p.set('gardenchair', [0, 0, 0.48], PI);
    }
  F.bunch(w, 'glassvase', 'bouquet', [0.05, 0.751, 0], 0.1, { tone: Tone.aqua, scale: 0.75, ftone: Tone.white });
  w.set('carafe', [-0.65, 0.751, 0.02], 0, { tone: Tone.aqua });
  w.set('icebucket', [0.9, 0.751, 0]);
  F.glowOn(w, 'lantern', [-1.35, 0.751, 0.0], 0, 0.3);
  // Curved sofas around a low table, west front near the living room.
  const s = new Frame(b, [-4.4, y, 13.5], PI);
  F.sofa(s.sub([0, 0, -0.75]), 4, Tone.ivory, [Tone.ocean, Tone.white, Tone.sand, Tone.ocean]);
  F.drumTable(s.sub([0, 0, 0.45]), 0.5, 0.34, Mat.Travertine, Mat.Teak);
  F.glowOn(s, 'lantern', [0.12, 0.341, 0.42], 0, 0.5);
  s.set('bowl2', [-0.2, 0.341, 0.5], 0, { tone: Tone.sand, scale: 0.7 });
  s.set('lime', [-0.2, 0.36, 0.5]);
  for (const t of [1, -1]) s.set('pouf', [t * 1.75, 0, 0.45], 0, { tone: Tone.sand });
  F.trough(new Frame(b, [-9.4, y, 14.5], 0), 2.4, ['tuft', 'tuft', 'tuft', 'tuft'], { tone: Tone.white });
  F.trough(new Frame(b, [0, y, 14.55], 0), 2.2, ['tuft', 'snakeplant', 'tuft'], { tone: Tone.white });
  F.trough(new Frame(b, [9.0, y, 14.5], 0), 2.4, ['tuft', 'tuft', 'tuft', 'tuft'], { tone: Tone.white });
  // North-west corner off the bedroom: two sun beds and a palm.
  const n = new Frame(b, [-20.6, y, 10.2], -PI / 4 - 0.1);
  F.sunbed(n.sub([-0.65, 0, 0.35]), Tone.white, Tone.ocean);
  F.sunbed(n.sub([0.75, 0, 0.35]), Tone.white);
  n.set('sidetable', [0.05, 0, -0.35]);
  n.set('tumbler', [0.05, 0.553, -0.35], 0, { tone: Tone.aqua });
  n.set('hat', [0.75, 0.395, 0.7], 0.4, { tone: Tone.sand });
  F.plant(new Frame(b, [-23.3, y, 5.6], 0), 'kentia', [0, 0, 0], { pot: Tone.white, scale: 1.1 });
  F.cafe(new Frame(b, [-23.4, y, 0.6], 0.4), 2);
  F.plant(new Frame(b, [-23.4, y, -4.5], 0), 'olive', [0, 0, 0], { pot: Tone.white, scale: 0.95 });
  // East: breakfast over the ocean.
  const e = new Frame(b, [-4.2, y, -13.4], PI);
  F.cafe(e, 4);
  e.set('jug', [0, 0.732, 0.05]);
  for (let i = 0; i < 3; i++) e.set('cup', [Math.sin(i * 2.1) * 0.22, 0.732, Math.cos(i * 2.1) * 0.22], i);
  e.set('croissant', [0.05, 0.732, -0.14], 1);
  const l = new Frame(b, [4.4, y, -13.3], PI);
  F.parasol(l.sub([0, 0, 0.12]), Tone.white);
  F.sunbed(l.sub([-0.95, 0, 0.1]), Tone.aqua);
  F.sunbed(l.sub([0.95, 0, 0.1]), Tone.aqua, Tone.white);
  F.plant(new Frame(b, [10.2, y, -14.0], 0), 'kentia', [0, 0, 0], { pot: Tone.white, scale: 1.15 });
  F.plant(new Frame(b, [-10.4, y, -14.0], 0), 'strelitzia', [0, 0, 0], { pot: Tone.white });
  // South, beyond the pool hall.
  const p = new Frame(b, [23.4, y, 0], -PI / 2);
  F.sunbed(p.sub([-1.4, 0, 0]), Tone.white, Tone.aqua);
  F.sunbed(p.sub([1.4, 0, 0]), Tone.white);
  p.set('gardentable', [0, 0, 0]);
  [Tone.aqua, Tone.blush].forEach((tone, i) =>
    p.set('surfboard', [4.3 + i * 0.75, -0.89, -0.2], 0, { tone, quat: qmul(p.q, axisAngle(1, 0, 0, -PI / 2)) }),
  );
  p.set('float', [3.0, 0, 0.2]);
  F.plant(new Frame(b, [21.2, y, 11.2], 0), 'kentia', [0, 0, 0], { pot: Tone.white, scale: 1.15 });
  F.plant(new Frame(b, [21.2, y, -11.2], 0), 'olive', [0, 0, 0], { pot: Tone.white });
  // Lamps under the terrace above.
  for (const [x, z] of [
    [-15, 13.2],
    [-12, -13.4],
    [-5, -13.4],
    [5, -13.4],
    [-23.3, -2],
    [-23.3, 3],
  ] as const)
    spot(b, x, Y46 - 0.3, z, 0.07);
  light(b, spot(b, -1, Y46 - 0.3, -13.4, 0.07), { power: 8, radius: 9, offset: [0, -0.4, 0] });
  light(b, spot(b, -20.8, Y46 - 0.3, 10, 0.07), { power: 8, radius: 9, offset: [0, -0.4, 0] });

  // Upper terraces: before the library and behind the cinema.
  const u = new Frame(b, [-20.4, Y46, 10.4], -PI / 4);
  F.cafe(u, 3);
  u.set('teapot', [0, 0.732, 0], 1);
  F.plant(new Frame(b, [-23.4, Y46, 3.8], 0), 'olive', [0, 0, 0], { pot: Tone.white, scale: 0.9 });
  F.plant(new Frame(b, [-13, Y46, 14.1], 0), 'strelitzia', [0, 0, 0], { pot: Tone.white });
  const c = new Frame(b, [-4.9, Y46, -13.4], PI);
  F.sofa(c.sub([0, 0, -0.55]), 3, Tone.sand, [Tone.teal, Tone.white, Tone.teal]);
  F.drumTable(c.sub([0, 0, 0.65]), 0.42, 0.36, Mat.Travertine, Mat.Teak);
  F.glowOn(c, 'lantern', [0, 0.361, 0.65]);
  F.trough(new Frame(b, [4.8, Y46, -14.4], 0), 3, ['tuft', 'snakeplant', 'tuft', 'snakeplant', 'tuft'], {
    tone: Tone.white,
  });
  const y2 = new Frame(b, [5.2, Y46, -12.9], PI);
  y2.set('mat2', [0.6, 0, 0], 0.2, { tone: Tone.plum });
  y2.set('telescope', [-1.4, 0, 0.1], 0.3);
}

export function roofDeck(b: Builder): void {
  const y = ROOF;
  // Glass house over the stairs.
  {
    const x0 = -9.6,
      x1 = -2.9,
      z0 = -0.85,
      z1 = 1.9,
      h = 2.5;
    const side = (p: [number, number], q: [number, number], n: number, skip: number): void => {
      const f = new Frame(b, [(p[0] + q[0]) / 2, y, (p[1] + q[1]) / 2], Math.atan2(-(q[1] - p[1]), q[0] - p[0])),
        L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * L;
        if (i === skip) continue;
        f.box([x, h / 2, 0], [L / n - 0.05, h - 0.06, 0.012], Mat.Crystal, { flags: Flag.Fixture | Flag.Pane });
        f.box([x, 0.02, 0], [L / n, 0.04, 0.05], Mat.Champagne, { flags: HANG });
      }
      for (let i = 1; i < n; i++) f.box([(i / n - 0.5) * L, h / 2, 0], [0.05, h, 0.06], Mat.Champagne);
    };
    side([x0, z0], [x1, z0], 5, -1);
    side([x0, z1], [x1, z1], 5, 4);
    side([x0, z0], [x0, z1], 2, -1);
    side([x1, z0], [x1, z1], 2, -1);
    for (const x of [x0, x1]) for (const z of [z0, z1]) b.box([x, y + h / 2, z], [0.05, h / 2, 0.05], Mat.Champagne);
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 2; j++)
        b.box(
          [x0 - 0.15 + (i + 0.5) * 1.4, y + h + 0.06, z0 - 0.15 + (j + 0.5) * 1.525],
          [0.699, 0.06, 0.762],
          Mat.Gypsum,
        );
    light(b, spot(b, -6.2, y + h, 0.6), { power: 6, radius: 7, offset: [0, -0.4, 0] });
  }
  // Lift machinery house with fans, dish and mast.
  {
    for (let i = 0; i < 4; i++)
      for (let r = 0; r < 2; r++)
        for (const z of [-3.63, 0.63])
          b.box([-2.0625 + i * 1.375, y + 0.55 + r * 1.1, z], [0.687, 0.549, 0.12], Mat.Gypsum, { tone: Tone.white });
    for (let i = 0; i < 3; i++)
      for (let r = 0; r < 2; r++)
        for (const x of [-2.63, 2.63])
          b.box([x, y + 0.55 + r * 1.1, -2.84 + i * 1.34], [0.12, 0.549, 0.669], Mat.Gypsum, { tone: Tone.white });
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++)
        b.box([-2.0625 + i * 1.375, y + 2.27, -2.625 + j * 2.25], [0.687, 0.07, 1.124], Mat.Concrete);
    const f = new Frame(b, [0, y + 2.34, -1.5], 0);
    f.set('dish', [-1.6, 0, 0.5], 2.4);
    f.set('dish', [-0.4, 0, 1.2], 2.7, { scale: 0.7 });
    for (let i = 0; i < 5; i++) f.cyl([1.8, 0.7 + i * 1.4, 1.2], 0.05 - i * 0.008, 1.399, Mat.Steel);
    f.set('pool8', [1.8, 7.0, 1.2], 0, { tone: Tone.red });
    F.tv(new Frame(b, [2.75, y, -1.5], PI / 2), 1.2, 2.6, 1.46, Picture.scr2);
  }
  for (const [x, z] of [
    [-1.6, -6.2],
    [0.6, -6.2],
    [2.8, -6.2],
  ] as const)
    new Frame(b, [x, y, z], 0).set('hvac', [0, 0, 0], PI);
  for (let i = 0; i < 6; i++) b.box([-3.2 + i * 1.4, y + 0.9, -5.15], [0.69, 0.9, 0.03], Mat.Teak);
  // Pergola with lounge and fire.
  {
    const f = new Frame(b, [6.6, y, 6.6], 0),
      W = 5.6,
      D = 4.2,
      h = 2.5;
    for (const s of [1, -1])
      for (const t of [1, -1]) f.box([(s * W) / 2, h / 2, (t * D) / 2], [0.16, h, 0.16], Mat.Teak);
    for (const t of [1, -1]) f.box([0, h + 0.1, (t * D) / 2], [W + 0.5, 0.2, 0.12], Mat.Teak);
    for (let i = 0; i < 12; i++) f.box([(i - 5.5) * 0.48, h + 0.26, 0], [0.06, 0.12, D + 0.5], Mat.Teak);
    // Strings of lamps.
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 8; i++)
        f.cyl([(i - 3.5) * 0.48 * 1, h + 0.115, (r - 1) * 1.5], 0.028, 0.13, Mat.Glow, { flags: HANG, ...lit });
    light(b, b.e.n - 12, { power: 9, radius: 9, offset: [0, -0.3, 0], color: WARM });
    F.sofa(f.sub([0, 0, 1.45], PI), 4, Tone.ivory, [Tone.terracotta, Tone.sand, Tone.terracotta, Tone.white]);
    F.sofa(f.sub([-1.95, 0, -0.75], PI / 2), 2, Tone.ivory, [Tone.sand, Tone.terracotta]);
    F.sofa(f.sub([1.95, 0, -0.75], -PI / 2), 2, Tone.ivory, [Tone.terracotta, Tone.sand]);
    f.body('furniture', () => {
      f.box([0, 0.17, -0.45], [1.3, 0.34, 0.7], Mat.Travertine);
      f.box([0, 0.35, -0.45], [1.0, 0.02, 0.3], Mat.Soil);
    });
    b.lights.push({
      kind: 'gas',
      elem: b.e.n - 1,
      offset: [0, 0.16, 0],
      color: [1, 0.5, 0.2],
      intensity: 9,
      radius: 9,
      flame: 0.32,
    });
    f.set('tumbler', [0.56, 0.341, -0.2], 0, { tone: Tone.amber });
    f.set('spirit', [-0.56, 0.341, -0.22], 0, { tone: Tone.amber });
    b.box([6.6, y + 0.006, 6.2], [2.5, 0.005, 1.7], Mat.Rug, { tone: Picture.pic6, flags: FIX });
  }
  // Outdoor kitchen.
  {
    const f = new Frame(b, [-1.6, y, 9.6], PI);
    F.counter(f, 3.4, 0.7, 0.94, Mat.Travertine, Mat.Nero);
    f.set('grill', [2.6, 0, 0], 0, { scale: 0.95 });
    f.fix('faucet', [-1.0, 0.94, -0.2], 0);
    f.set('fruit', [0.3, 0.97, 0]);
    f.set('bowl2', [0.3, 0.941, 0], 0, { tone: Tone.white, scale: 1.05 });
    f.set('board', [-0.3, 0.941, 0.05], 0.1);
    for (let i = 0; i < 5; i++)
      f.set(i % 2 ? 'bottle' : 'spirit', [0.75 + i * 0.13, 0.941, -0.1], i, {
        tone: F.pick([Tone.bottle, Tone.amber, Tone.aquaGlass], i),
      });
    for (let i = 0; i < 4; i++) f.set('stool', [-1.2 + i * 0.75, 0, 0.75], PI, { tone: Tone.sand });
  }
  // Sun deck towards the north, dinner towards the east.
  const n = new Frame(b, [-15.6, y, 4.6], -PI / 2);
  for (let i = 0; i < 4; i++)
    F.sunbed(n.sub([-2.7 + i * 1.8, 0, 0.6]), i % 2 ? Tone.white : Tone.sand, i === 1 ? Tone.ocean : undefined);
  F.parasol(n.sub([-1.8, 0, -0.2]), Tone.ivory);
  F.parasol(n.sub([1.8, 0, -0.2]), Tone.ivory);
  n.set('beachball', [0.6, 0, 2.2]);
  n.set('flamingo', [3.9, 0, 1.4], 0.4);
  const d = new Frame(b, [10.6, y, -5.6], 0.0);
  F.slabTable(d, 3.4, 1.05, 0.75, Mat.Teak, Mat.Teak);
  for (let i = 0; i < 4; i++)
    for (const s of [1, -1])
      d.sub([-1.26 + i * 0.84, 0, s * 0.36], s > 0 ? 0 : PI).set('gardenchair', [0, 0, 0.48], PI);
  for (const x of [-0.9, 0.9]) F.glowOn(d, 'lantern', [x, 0.751, 0], 0, x);
  d.set('glassvase', [0, 0.751, 0], 0, { tone: Tone.aquaGlass, scale: 0.7 });
  d.set('heater', [2.5, 0, 0.6], 0, { pattern: Pattern.Lamp });
  light(b, b.e.n - 1, { power: 5, radius: 6, offset: [0, 0.9, 0], color: [1, 0.45, 0.18] });
  // A small round pavilion floor with a sculpture and planting on the edges.
  const c = new Frame(b, [15.2, y, 2.6], 0);
  ring(12, (a) => c.sub([0, 0, 0], a).box([0, 0.012, 1.9], [0.98, 0.02, 0.05], Mat.Glow, { flags: FIX, ...lit }));
  c.set('orbit', [0, 0, 0], 0.4, { tone: Tone.gold, scale: 1.7 });
  for (const [x, z, id, s] of [
    [-19.5, 9.2, 'kentia', 1.2],
    [-19.5, -9.2, 'olive', 1.05],
    [19.5, 9.2, 'kentia', 1.2],
    [19.5, -9.2, 'strelitzia', 1.1],
    [13.8, 11.6, 'olive', 1],
    [-10.6, 12.2, 'kentia', 1.1],
  ] as const)
    F.plant(new Frame(b, [x, y, z], 0), id, [0, 0, 0], { pot: Tone.white, scale: s, ps: 1.1 });
  for (const [x, z, r] of [
    [-6, 13.9, 0],
    [2, 13.9, 0],
    [10, 13.9, 0],
    [-8, -13.9, 0],
    [8, -13.9, 0],
    [-23.9, 0, PI / 2],
    [23.9, 0, PI / 2],
  ] as const)
    F.trough(new Frame(b, [x, y, z], r), 2.8, ['tuft', 'tuft', 'snakeplant', 'tuft', 'tuft'], { tone: Tone.white });
  // Jacks of the evening: floor lamps along the way.
  for (const [x, z] of [
    [-12, -6],
    [-16, -4],
    [0, 5],
    [16, -3],
  ] as const)
    F.glowOn(new Frame(b, [x, y, z], 0), 'lantern', [0, 0, 0], 0, x);
}

/** Storey 44: nobody has moved in yet. */
export function site(b: Builder): void {
  const y = Y44,
    f = new Frame(b, [-5, y, 7], 0);
  // Boards, cement, pipes.
  f.body('prop', () => {
    for (let i = 0; i < 6; i++) f.box([0, 0.125 + i * 0.026, 0], [2.4, 0.025, 1.2], Mat.Gypsum);
    for (const s of [-0.8, 0.8]) f.box([s, 0.056, 0], [0.12, 0.11, 1.2], Mat.Teak);
  });
  for (let l = 0; l < 4; l++)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++)
        f.set('cushion', [4 + i * 0.52, l * 0.172 - 0.165, 0.3 + j * 0.52], 0, {
          quat: [Math.SQRT1_2, 0, 0, Math.SQRT1_2],
          tone: Tone.sand,
        });
  f.body('prop', () => {
    for (let i = 0; i < 10; i++) {
      const y0 = 0.056 + (i > 5 ? 0.095 : 0),
        z = -2 + (i > 5 ? i - 5.5 : i) * 0.112;
      f.rod([-5, y0, z], [-2, y0, z], 0.054, Mat.Plastic, { tone: Tone.grey });
    }
  });
  f.set('ladder', [1.8, 0, -1.5], 0.4);
  for (let i = 0; i < 5; i++)
    f.set('bucket', [2.4 + (i % 3) * 0.36, 0, -2.4 - Math.floor(i / 3) * 0.4], i, {
      tone: F.pick([Tone.white, Tone.black, Tone.orange], i),
    });
  for (const [x, z] of [
    [-12, 6],
    [-7.6, -8],
    [6, -7],
    [13, 5],
    [16, -6],
  ] as const) {
    const g = new Frame(b, [x, y, z], x);
    g.set('conetraffic', [0, 0, 0]);
    g.set('conetraffic', [0.8, 0, 0.3], 1);
    g.set('bucket', [-0.7, 0, 0.5], 0, { tone: Tone.white });
  }
  // Rows of metal studs for walls to come.
  for (const [x, z, r, n] of [
    [-9.75, -8, PI / 2, 9],
    [9.75, -8, PI / 2, 9],
    [-14, 3.2, 0, 11],
  ] as const) {
    const g = new Frame(b, [x, y, z], r);
    for (const yy of [0.02, CLEAR - 0.02]) g.box([0, yy, 0], [n * 0.6, 0.04, 0.08], Mat.Steel);
    for (let i = 0; i < n; i++)
      g.box([(i - (n - 1) / 2) * 0.6, CLEAR / 2, 0], [0.04, CLEAR - 0.08, 0.075], Mat.Steel, { flags: Flag.NoVoxel });
  }
  // Air ducts below the ceiling.
  for (let i = 0; i < 10; i++)
    b.box([-13.2 + i * 1.5, Y45 - 0.3 - 0.42, -6.8], [0.749, 0.2, 0.28], Mat.Steel, { flags: Flag.Fixture });
  for (let i = 0; i < 5; i++)
    for (const s of [1, -1])
      b.box([-12.5 + i * 3, Y45 - 0.3 - 0.11, -6.8 + s * 0.26], [0.012, 0.11, 0.012], Mat.Steel, { flags: HANG });
  // Two work lamps.
  for (const [x, z] of [
    [-6, 3],
    [8, -5],
  ] as const) {
    const g = new Frame(b, [x, y, z], x);
    g.body('prop', () => {
      ring(3, (a) =>
        g.rod([0, 0.7, 0], [Math.sin(a) * 0.4, 0.01, Math.cos(a) * 0.4], 0.014, Mat.Steel, { tone: Tone.yellow }),
      );
      g.cyl([0, 1.05, 0], 0.016, 0.7, Mat.Steel, { tone: Tone.yellow });
      g.box([0, 1.48, 0], [0.34, 0.24, 0.1], Mat.Plastic, { tone: Tone.yellow });
      g.box([0, 1.48, 0.055], [0.3, 0.2, 0.012], Mat.Glow, { pattern: Pattern.Lamp, tone: Tone.daylight });
    });
    light(b, b.e.n - 1, { power: 9, radius: 10, offset: [0, 0, 0.3], color: SOFT });
  }
}
