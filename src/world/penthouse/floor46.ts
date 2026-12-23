import { Flag, Pattern } from '../../shared/elements';
import { Mat } from '../../shared/materials';
import { Picture, Tone } from '../../shared/tones';
import { axisAngle, type Vec3 } from '../../shared/vec';
import { Drape } from '../types';
import type { Builder } from '../builder';
import { liftDoors } from './floor45';
import * as F from './furniture';
import { COOL, door, FIX, Frame, HANG, light, SOFT, spot, WARM, wall } from './kit';
import { CLEAR, ROOF, SLAB, Y46 } from './plan';
import { cove, rail2 } from './shell';

const H = CLEAR,
  TOP = ROOF - SLAB,
  { PI } = Math,
  y = Y46;
const lit = { pattern: Pattern.Lit, tone: Tone.warm };

export function walls46(b: Builder): void {
  const oak = { mat: Mat.Oakwood, w: 0.7, h: 1.6, strip: 0.008 };
  // Hall | gym.
  wall(b, { a: [-9.75, 0.75], b: [-9.75, -11.58], y, h: H, open: [{ at: 3.85, w: 1, h: 2.4 }] });
  // Library | gym.
  wall(b, { a: [-9.86, -2.25], b: [-21.55, -2.25], y, h: H, right: oak });
  // Gallery | hall behind the stairs.
  wall(b, { a: [-9.64, -0.85], b: [-2.76, -0.85], y, h: H, open: [{ at: 5.35, w: 1.3, h: 2.3 }] });
  // Hall | cinema.
  wall(b, {
    a: [-9.64, -3.75],
    b: [-2.76, -3.75],
    y,
    h: H,
    open: [{ at: 5.2, w: 1, h: 2.4 }],
    left: { mat: Mat.Linen, w: 0.86, h: 1.6, tone: Tone.charcoal, strip: 0.008 },
  });
  // Cinema | games.
  wall(b, {
    a: [0, -3.76],
    b: [0, -11.58],
    y,
    h: H,
    open: [{ at: 6.4, w: 1.1, h: 2.4 }],
    right: { mat: Mat.Linen, w: 0.86, h: 1.6, tone: Tone.charcoal, strip: 0.008 },
  });
  // Lounge | games.
  wall(b, { a: [2.76, -3.75], b: [9.65, -3.75], y, h: H, open: [{ at: 3.5, w: 2.4, h: 2.6 }] });
  // Everything | pool balcony.
  wall(b, {
    a: [9.75, 0.75],
    b: [9.75, -11.58],
    y,
    h: H,
    open: [
      { at: 2.3, w: 1.4, h: 2.5 },
      { at: 8.4, w: 1.4, h: 2.5 },
    ],
  });
  liftDoors(b, y);
  door(b, [-9.75, y, -2.6], [0, -1], 1, 2.4, 'gym', 1, Mat.Walnut);
  door(b, [-3.94, y, -3.75], [-1, 0], 1, 2.4, 'cinema', -1, Mat.Walnut);
  // Balustrades towards the two high halls.
  rail2(b, [-9.62, 2.2], [-0.72, 2.2], y, 7);
  rail2(b, [2.8, 0.72], [9.62, 0.72], y, 5);
  rail2(b, [11.03, -11.5], [11.03, 11.5], y, 17);
}

export function gallery(b: Builder): void {
  const f = new Frame(b, [-6.2, y, -0.75], 0);
  // Art above and beside the flight to the roof.
  F.picture(f.sub([-2.0, 0, 0]), 1.75, 0.9, 1.2, Picture.pic3, Mat.Champagne, true);
  F.picture(f.sub([-0.6, 0, 0]), 2.2, 0.9, 1.2, Picture.pic4, Mat.Champagne);
  for (const x of [-8.6, -6.4, -4.2, -1.9]) spot(b, x, TOP, 1.5);
  light(b, spot(b, -5.3, TOP, 1.5), { power: 7, radius: 6.5, offset: [0, -0.4, 0] });
  // Three small sculptures on plinths along the balustrade.
  const g = new Frame(b, [0, y, 1.95], 0);
  (
    [
      [-8.9, 'pebbles', 0],
      [-5.2, 'waves', Tone.gold],
      [-1.5, 'knot', Tone.chrome],
    ] as const
  ).forEach(([x, id, tone]) => {
    g.box([x, 0.45, 0], [0.4, 0.9, 0.3], Mat.Calacatta, { flags: 0 });
    g.set(id, [x, 0.901, 0], 0.3, { tone, scale: 0.6 });
  });
  // Hall between the lifts, gym and cinema.
  const h = new Frame(b, [-6.2, y, -2.3], 0);
  b.box([-6.4, y + 0.006, -2.3], [1.9, 0.005, 0.85], Mat.Rug, { tone: Picture.pic6, flags: FIX });
  h.set('ottoman', [-0.3, 0, 0], 0.2);
  F.plant(h, 'monstera', [2.9, 0, -0.9], { pot: Tone.white, scale: 0.6, ps: 0.7 });
  F.plant(h, 'snakeplant', [-2.95, 0, 1.0], { pot: Tone.brass, ps: 0.8 });
  F.picture(new Frame(b, [-7.9, y, -3.63], 0), 1.65, 1.5, 1.0, Picture.pic5, Mat.Walnut, true);
  light(b, spot(b, -6.2, TOP, -2.4), { power: 6, radius: 5.5, offset: [0, -0.4, 0] });
}

export function library(b: Builder): void {
  // Two walls of books.
  const w = new Frame(b, [-16.0, y, -2.12], 0).sub([0, 0, 0.2]);
  const ys = F.shelves(w, 7.2, 2.9, 0.32, 7, 6, Mat.Walnut, { light: true });
  ys.forEach((yy, r) => {
    for (let c = 0; c < 6; c++) {
      const x = -3 + c * 1.2,
        k = r * 6 + c;
      if (k % 5 === 3) {
        w.set(
          F.pick(['vaseC', 'whale', 'vaseB', 'shell', 'photo', 'vaseD', 'duck', 'mantelclock'], k),
          [x - 0.25, yy, 0],
          k % 5 === 3 && k % 3 === 1 ? -PI / 2 : 0.2 * (k % 4),
          { scale: F.pick([1, 0.2, 1, 1, 1, 0.8, 1, 1], k) },
        );
        F.bookRow(w, [x + 0.25, yy, -0.02], 0.5, 0.29, k);
      } else {
        const n = 0.5 + ((k * 13) % 5) * 0.07;
        F.bookRow(w, [x - 0.57 + n / 2, yy, -0.02], n, 0.26 + ((k * 7) % 4) * 0.02, k);
        if (k % 4 === 0) w.set('camera', [x + 0.35, yy, 0], 0.4);
        else if (k % 4 === 1)
          w.box([x + 0.32, yy + 0.05, 0], [0.26, 0.1, 0.18], Mat.Paper, {
            tone: F.pick([Tone.navy, Tone.rust, Tone.sand], k),
            flags: Flag.NoVoxel,
          });
        else if (n < 0.7) F.bookRow(w, [x + 0.36, yy, -0.02], 0.36, 0.25, k + 2);
      }
    }
  });
  // Ladder on a brass rail.
  w.rod([-3.6, 2.42, 0.2], [3.6, 2.42, 0.2], 0.012, Mat.Champagne, { flags: HANG });
  w.body('furniture', () => {
    for (const s of [1, -1]) w.rod([1.4 + s * 0.2, 0.01, 0.75], [1.4 + s * 0.2, 2.5, 0.235], 0.018, Mat.Walnut);
    for (let i = 1; i < 8; i++)
      w.rod([1.215, i * 0.31, 0.751 - i * 0.0641], [1.585, i * 0.31, 0.751 - i * 0.0641], 0.012, Mat.Champagne);
  });
  // Desk in front of the sea, chair behind it.
  const d = new Frame(b, [-17.0, y, 5.4], 0.8);
  b.box([-16.9, y + 0.006, 5.2], [2.2, 0.005, 1.8], Mat.Rug, { tone: Picture.pic6, flags: FIX });
  F.slabTable(d, 2.3, 0.95, 0.75, Mat.Walnut, Mat.Steel);
  d.set('officechair', [0.05, 0, -0.85], 0.25, { tone: Tone.tan });
  d.set('monitor', [0.1, 0.751, 0.2], PI, { pattern: Pattern.Lamp });
  d.set('keyboard', [0.1, 0.751, -0.12], PI);
  d.set('mouse', [-0.2, 0.751, -0.12], PI + 0.1);
  d.set('laptop', [0.8, 0.751, -0.1], PI + 0.35);
  F.lampOn(d, 'tablelamp', [-0.9, 0.751, 0.2], Tone.emerald, { power: 3 });
  d.set('phone', [0.45, 0.751, -0.25], 0.3);
  d.set('mug', [-0.45, 0.751, 0.0], 1, { tone: Tone.navy });
  d.set('headphones', [-0.72, 0.751, -0.2], 0.6, { tone: Tone.black });
  F.books(d, [0.95, 0.752, 0.28], 3, [Tone.rust, Tone.white, Tone.teal], 0.2);
  d.set('photo', [-0.4, 0.751, 0.3], PI / 2 + 0.3);
  d.set('drone', [-0.05, 0.751, 0.36], 0.4, { scale: 0.6 });
  // Chess and reading corner.
  const c = new Frame(b, [-12.6, y, 7.6], 0.5);
  c.set('roundtable', [0, 0, 0]);
  c.set('chessboard', [0, 0.488, 0]);
  const back = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
  const sq = 0.0575;
  for (const [s, col] of [
    [1, 'white'],
    [-1, 'black'],
  ] as const)
    for (let i = 0; i < 8; i++) {
      c.set(`${back[i]}_${col}`, [(i - 3.5) * sq, 0.505, s * 3.5 * sq], s > 0 ? PI : 0);
      const moved = (s > 0 && i === 4) || (s < 0 && i === 3) ? 2 : 0;
      c.set(`pawn_${col}`, [(i - 3.5) * sq, 0.505, s * (2.5 - moved) * sq]);
    }
  for (const s of [1, -1]) {
    const a = c.sub([0, 0, s * 1.15], s > 0 ? PI : 0);
    F.seat(a, 'armchair', [0, 0, 0], 0, s > 0 ? Tone.olive : Tone.rust, [0, 0.66, -0.05]);
  }
  c.set('floorlamp', [1.2, 0, 0.9], 0, { pattern: Pattern.Lamp });
  light(b, b.e.n - 1, { power: 6, radius: 7, offset: [0, 0.62, 0] });
  // Music corner.
  const m = new Frame(b, [-9.87, y, 5.6], -PI / 2);
  m.set('sideboard', [0, 0, 0.32]);
  m.set('turntable', [-0.45, 0.683, 0.3], 0.02);
  for (let i = 0; i < 14; i++)
    m.bit(() => {
      m.box([0.35 + i * 0.012, 0.683 + 0.158, 0.28], [0.009, 0.314, 0.314], Mat.Paper, {
        tone: F.pick([Tone.red, Tone.white, Tone.black, Tone.teal, Tone.mustard, Tone.plum, Tone.sky], i * 3),
        flags: Flag.NoVoxel,
      });
    });
  for (const s of [1, -1]) m.set('speaker', [s * 1.6, 0, 0.3], 0);
  m.set('ukulele', [0.75, 0.683, 0.32], 0.1);
  F.picture(m, 1.85, 1.8, 1.0, Picture.pic1, Mat.Champagne, true);
  const t = new Frame(b, [-19.4, y, 6.5], -0.75);
  t.set('telescope', [0, 0, 0]);
  t.set('binoculars', [-15.0 + 14.4, 0.0, -1.2], 0.4);
  const s = new Frame(b, [-19.6, y, 1.0], PI / 2);
  F.sofa(s, 3, Tone.tan, [Tone.navy, Tone.cream, Tone.navy]);
  F.drumTable(s.sub([0, 0, 1.25]), 0.5, 0.36, Mat.Nero, Mat.Champagne);
  F.books(s, [0.1, 0.361, 1.3], 2, [Tone.sand, Tone.plum], 0.8);
  s.set('tumbler', [-0.22, 0.361, 1.15], 0, { tone: Tone.amber });
  F.plant(new Frame(b, [-11.0, y, 10.4], 0), 'kentia', [0, 0, 0], { pot: Tone.white, scale: 1.05 });
  F.plant(new Frame(b, [-20.6, y, -1.2], 0), 'olive', [0, 0, 0], { pot: Tone.charcoal, scale: 0.9 });
  for (const [x, z] of [
    [-12, 3.4],
    [-15.5, 1],
    [-18.5, 2.6],
    [-15.8, 8.6],
    [-12, 0.2],
  ] as const)
    spot(b, x, TOP, z);
  light(b, spot(b, -15.4, TOP, 4.4), { power: 9, radius: 8.5, offset: [0, -0.4, 0], color: SOFT });
  cove(b, [-9.95, 11.2], [-9.95, -2], TOP);
}

export function gym(b: Builder): void {
  // Rubber floor over the oak and a wall of mirrors.
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 4; j++)
      b.box([-18.4 + i * 1.5, y + 0.009, -8.8 + j * 1.5], [0.748, 0.008, 0.748], Mat.Foam, {
        tone: (i + j) % 7 ? Tone.charcoal : Tone.gunmetal,
        flags: FIX,
      });
  const m = new Frame(b, [-15.4, y, -2.36], PI);
  for (let i = 0; i < 6; i++)
    m.box([(i - 2.5) * 1.25, 1.35, 0.012], [1.246, 2.3, 0.012], Mat.Steel, {
      tone: Tone.chrome,
      flags: HANG,
      pattern: Pattern.Mirror,
    });
  // Dumbbell rack.
  const r = m.sub([-1.4, 0, 0.55]);
  r.body('furniture', () => {
    for (const s of [1, -1]) {
      r.box([s * 1.1, 0.4, 0], [0.06, 0.8, 0.06], Mat.Steel, { tone: Tone.black });
      r.box([s * 1.1, 0.03, 0], [0.06, 0.06, 0.6], Mat.Steel, { tone: Tone.black });
    }
    for (const [yy, z] of [
      [0.36, 0.08],
      [0.78, -0.02],
    ] as const)
      r.box([0, yy, z], [2.14, 0.03, 0.26], Mat.Steel, { tone: Tone.black });
  });
  for (let i = 0; i < 7; i++)
    for (const [yy, z] of [
      [0.376, 0.08],
      [0.796, -0.02],
    ] as const)
      b.gen('dumbbell', r.at(-0.9 + i * 0.3, yy + 0.048 * (0.85 + i * 0.05), z), {
        rot: r.rot + PI / 2,
        loose: true,
        scale: 0.85 + i * 0.05,
      });
  for (let i = 0; i < 5; i++)
    m.set('kettlebell', [0.35 + i * 0.32, 0.018, 0.5], i, {
      tone: F.pick([Tone.black, Tone.red, Tone.ocean, Tone.mustard, Tone.emerald], i),
      scale: 0.75 + i * 0.09,
    });
  // Bench with a loaded bar.
  const p = new Frame(b, [-14.8, y, -7.0], 0.2);
  p.body('furniture', () => {
    p.box([0, 0.45, 0.35], [0.3, 0.09, 1.25], Mat.Hide, { tone: Tone.black });
    p.box([0, 0.2, 0.75], [0.08, 0.41, 0.08], Mat.Steel, { tone: Tone.gunmetal });
    p.box([0, 0.03, 0.75], [0.5, 0.06, 0.08], Mat.Steel, { tone: Tone.gunmetal });
    p.box([0, 0.36, 0.0], [0.08, 0.08, 1.3], Mat.Steel, { tone: Tone.gunmetal });
    for (const s of [1, -1]) {
      p.box([s * 0.55, 0.52, -0.55], [0.07, 1.04, 0.07], Mat.Steel, { tone: Tone.gunmetal });
      p.box([s * 0.55, 0.03, -0.4], [0.07, 0.06, 0.62], Mat.Steel, { tone: Tone.gunmetal });
      p.box([s * 0.55, 1.05, -0.47], [0.07, 0.02, 0.2], Mat.Steel, { tone: Tone.gunmetal });
      p.box([s * 0.55, 1.08, -0.38], [0.07, 0.08, 0.02], Mat.Steel, { tone: Tone.gunmetal });
    }
    p.box([0, 0.3, -0.55], [1.03, 0.07, 0.07], Mat.Steel, { tone: Tone.gunmetal });
  });
  p.body('prop', () => {
    p.rod([-1.05, 1.076, -0.47], [1.05, 1.076, -0.47], 0.014, Mat.Steel);
    for (const s of [1, -1])
      for (const [x, sc] of [
        [0.78, 1],
        [0.83, 1],
        [0.878, 0.7],
      ] as const)
        p.gen('plate20', [s * x, 1.076, -0.47], 0, { tone: sc < 1 ? Tone.red : Tone.black, scale: sc });
  });
  for (let i = 0; i < 3; i++)
    b.gen('plate20', p.at(1.5, 0.018 + 0.025 + i * 0.05, 0.6), {
      quat: [0, 0, Math.SQRT1_2, Math.SQRT1_2],
      tone: Tone.black,
      loose: true,
    });
  // Treadmill and bikes looking at the ocean.
  const t = new Frame(b, [-12.4, y, -9.4], PI);
  t.body('furniture', () => {
    t.box([0, 0.12, 0], [0.78, 0.14, 1.75], Mat.Plastic, { tone: Tone.black });
    t.box([0, 0.195, -0.05], [0.52, 0.012, 1.55], Mat.Foam, { tone: Tone.charcoal });
    for (const s of [1, -1]) {
      t.box([s * 0.36, 0.72, 0.72], [0.05, 1.06, 0.1], Mat.Steel, { tone: Tone.gunmetal });
      t.box([s * 0.36, 1.0, 0.46], [0.045, 0.045, 0.45], Mat.Plastic, { tone: Tone.black });
    }
    t.box([0, 1.27, 0.72], [0.78, 0.08, 0.12], Mat.Plastic, { tone: Tone.black });
    t.box([0, 1.46, 0.75], [0.66, 0.36, 0.04], Mat.Plastic, { tone: Tone.black });
    t.box([0, 1.46, 0.727], [0.6, 0.3, 0.006], Mat.Screen, { tone: Picture.scr2, pattern: Pattern.Lamp });
  });
  for (const x of [-15.0, -16.2])
    new Frame(b, [x, y, -9.9], PI).set('bike', [0, 0, 0], 0.1, { tone: Tone.black, pattern: Pattern.Lamp });
  // Boxing bag, mats, balls, towels.
  const g = new Frame(b, [-19.2, y, -5.2], 0);
  g.gen('bag', [0, 1.55, 0], 0, { flags: Flag.Fixture, tone: Tone.wine });
  g.rod([0, 2.22, 0], [0, 3.2, 0], 0.012, Mat.Steel, { flags: HANG });
  for (let i = 0; i < 4; i++)
    g.set('mat2', [-0.9 + (i % 2) * 0.02, i * 0.118 * (i < 3 ? 1 : 1), 2.3], PI / 2, {
      tone: F.pick([Tone.teal, Tone.plum, Tone.sage, Tone.blush], i),
    });
  g.set('ball', [0.6, 0, 2.1]);
  g.set('ball', [1.15, 0, 1.6]);
  const s = new Frame(b, [-9.87, y, -7.4], -PI / 2);
  F.shelves(s.sub([0, 0, 0.2]), 1.6, 1.5, 0.36, 3, 2, Mat.Oakwood, { light: true }).forEach((yy, i) => {
    for (const x of [-0.6, -0.2, 0.25, 0.62])
      s.set('towels', [x, yy, 0.2], 0, { tone: i === 1 ? Tone.sage : Tone.white, scale: 0.85 });
  });
  s.set('soundbox', [0.4, 1.501, 0.2], 0, { tone: Tone.black });
  F.plant(s, 'snakeplant', [1.4, 0, 0.35], { pot: Tone.white, ps: 0.8 });
  F.tv(s.sub([-2.9, 0, 0]), 1.75, 1.5, 0.84, Picture.scr2);
  for (const x of [-12.5, -18]) for (const z of [-4.4, -9.4]) spot(b, x, TOP, z);
  light(b, spot(b, -15.2, TOP, -6.8), { power: 11, radius: 8.5, offset: [0, -0.4, 0], color: COOL });
}

export function cinema(b: Builder): void {
  // Screen on the north wall, seats in two rows; the second stands higher.
  const f = new Frame(b, [-9.65, y, -7.7], PI / 2);
  const e = F.tv(f, 1.6, 4.6, 1.95, Picture.scr0);
  light(b, e, { power: 5, radius: 8, color: COOL, offset: [0.6, 0, 0] });
  for (const s of [1, -1]) f.set('speaker', [s * 2.75, 0, 0.35], 0);
  f.box([0, 0.2, 0.3], [2.6, 0.4, 0.42], Mat.Walnut);
  f.set('soundbox', [0, 0.401, 0.3], 0, { tone: Tone.black, scale: 1.2 });
  f.set('gamepad', [-0.7, 0.401, 0.35], 0.3);
  f.set('vr', [0.75, 0.401, 0.32], 0.2, { tone: Tone.white });
  b.box([-5.3, y + 0.006, -7.7], [3.6, 0.005, 3.0], Mat.Rug, { tone: Picture.art3, flags: FIX });
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 2; j++) f.box([(i - 1.5) * 1.5, 0.12, 7.55 + j * 1.0], [1.498, 0.24, 0.998], Mat.Oakwood);
  const rows: [number, number, number][] = [
    [4.6, 0, Tone.plum],
    [7.6, 0.24, Tone.plum],
  ];
  for (const [z, yy, tone] of rows) {
    const s = f.sub([0, yy, z], PI);
    F.sofa(s, 5, tone, [Tone.blush, Tone.charcoal, Tone.blush, Tone.charcoal]);
    for (const x of [-0.92, 0.92]) s.set('tumbler', [x * 2.63, 0.526, 0.1], 0, { scale: 0.9, tone: Tone.wine });
  }
  F.drumTable(f.sub([0, 0, 3.2]), 0.42, 0.36, Mat.Nero, Mat.Champagne);
  f.body('prop', () => {
    f.set('bowl2', [0, 0.361, 3.2], 0, { tone: Tone.red, scale: 0.8 });
    for (let i = 0; i < 22; i++) {
      const r = 0.1 * Math.sqrt(i / 22);
      f.box(
        [Math.cos(i * 2.4) * r, 0.436 - r * 0.2 + (i % 3) * 0.008, 3.2 + Math.sin(i * 2.4) * r],
        [0.022, 0.02, 0.022],
        Mat.Food,
        { tone: Tone.cream, quat: axisAngle(0.5, 0.7, 0.5, i * 1.3), flags: Flag.NoVoxel },
      );
    }
  });
  f.set('remote', [0.25, 0.361, 3.3], 0.8);
  // Projector and a sky of tiny lamps.
  f.box([0, 3.0, 6.2], [0.42, 0.16, 0.36], Mat.Plastic, { tone: Tone.white, flags: HANG });
  f.cyl([0, 3.14, 6.2], 0.02, 0.12, Mat.Steel, { flags: HANG });
  let h = 9;
  for (let i = 0; i < 70; i++) {
    h = (h * 16807) % 2147483647;
    const x = -9.2 + (h % 8800) / 1000;
    h = (h * 16807) % 2147483647;
    const z = -11.2 + (h % 7000) / 1000,
      r = i % 9 ? 0.012 : 0.022;
    b.cyl([x, TOP - 0.004, z], r, 0.004, Mat.Glow, {
      flags: FIX,
      pattern: Pattern.Lit,
      tone: i % 4 ? Tone.daylight : Tone.neonBlue,
    });
  }
  for (const z of [-4.6, -10.8]) light(b, spot(b, -1.2, TOP, z), { power: 3, radius: 5, offset: [0, -0.4, 0] });
  for (const x of [-8.8, -6.0, -3.2, -0.7]) b.cloth([x, TOP - 0.03, -11.25], [0, 1], 1.5, 3.12, Drape.wine, 'curtain');
}

/** Strokes of glowing tube. */
function neon(f: Frame, lines: [number, number, number, number][], s: number, tone: number, r = 0.012): number {
  let e = 0;
  for (const [x0, y0, x1, y1] of lines)
    e = f.rod([x0 * s, y0 * s, 0.05], [x1 * s, y1 * s, 0.05], r, Mat.Glow, { flags: HANG, pattern: Pattern.Lit, tone });
  return e;
}
const LETTERS: Record<string, [number, number, number, number][]> = {
  M: [
    [0, 0, 0, 1],
    [0, 1, 0.35, 0.4],
    [0.35, 0.4, 0.7, 1],
    [0.7, 1, 0.7, 0],
  ],
  I: [[0, 0, 0, 1]],
  A: [
    [0, 0, 0.35, 1],
    [0.35, 1, 0.7, 0],
    [0.12, 0.35, 0.58, 0.35],
  ],
};
function arcade(f: Frame, tone: number, pic: number): void {
  f.body('furniture', () => {
    for (const s of [1, -1]) {
      f.box([s * 0.335, 0.5, 0], [0.03, 1.0, 0.8], Mat.Lacquer, { tone });
      f.box([s * 0.335, 1.42, -0.12], [0.03, 0.84, 0.56], Mat.Lacquer, { tone });
    }
    f.box([0, 0.45, 0.02], [0.638, 0.9, 0.7], Mat.Lacquer, { tone: Tone.black });
    f.box([0, 0.96, 0.18], [0.638, 0.05, 0.42], Mat.Plastic, { tone: Tone.charcoal });
    f.box([0, 1.35, -0.26], [0.638, 0.7, 0.26], Mat.Lacquer, { tone: Tone.black });
    f.box([0, 1.3, -0.105], [0.56, 0.5, 0.02], Mat.Screen, { tone: pic, pattern: Pattern.Lamp, quat: undefined });
    f.box([0, 1.77, -0.12], [0.638, 0.14, 0.5], Mat.Glow, { tone, pattern: Pattern.Lamp });
    for (const s of [-0.16, 0.12]) {
      f.cyl([s, 1.02, 0.2], 0.007, 0.07, Mat.Steel);
      f.cyl([s, 1.065, 0.2], 0.018, 0.028, Mat.Plastic, { tone: Tone.red });
      for (let i = 0; i < 3; i++)
        f.cyl([s + 0.07 + i * 0.04, 0.991, 0.18 + (i % 2) * 0.03], 0.014, 0.012, Mat.Plastic, {
          tone: F.pick([Tone.yellow, Tone.neonBlue, Tone.neonGreen], i),
        });
    }
    f.box([0, 0.55, 0.373], [0.2, 0.26, 0.012], Mat.Steel, { tone: Tone.chrome });
  });
}

export function games(b: Builder): void {
  // Billiard table with a rack of balls and a long lamp.
  const f = new Frame(b, [4.9, y, -7.5], 0);
  f.body('furniture', () => {
    f.box([0, 0.77, 0], [2.36, 0.05, 1.2], Mat.Linen, { tone: Tone.emerald });
    f.box([0, 0.68, 0], [2.3, 0.128, 1.14], Mat.Walnut);
    for (const s of [1, -1]) {
      for (const t of [1, -1]) f.box([t * 0.62, 0.79, s * 0.66], [1.12, 0.1, 0.12], Mat.Walnut);
      f.box([s * 1.24, 0.79, 0], [0.12, 0.1, 1.1], Mat.Walnut);
      for (const t of [1, -1]) {
        f.box([s * 1.0, 0.31, t * 0.44], [0.14, 0.61, 0.14], Mat.Walnut);
        f.box([s * 1.24, 0.79, t * 0.65], [0.12, 0.09, 0.14], Mat.Champagne);
      }
      f.box([0, 0.79, s * 0.66], [0.11, 0.09, 0.12], Mat.Champagne);
    }
  });
  const R = 0.0289,
    cols = [Tone.mustard, Tone.ocean, Tone.red, Tone.plum, Tone.orange, Tone.emerald, Tone.wine, Tone.black];
  let k = 0;
  for (let r = 0; r < 5; r++)
    for (let i = 0; i <= r; i++)
      (f.set('pool8', [0.5 + r * R * 1.74, 0.7955, (i - r / 2) * R * 2.01], k, {
        tone: r === 2 && i === 1 ? Tone.black : cols[k % 7]!,
      }),
        k++);
  f.set('pool8', [-0.6, 0.7955, 0.05], 0, { tone: Tone.white });
  b.gen('cue', f.at(-1.0, 0.86, 0.2), { quat: [0, 0, 0.7, 0.714], loose: true });
  f.box([0, 1.95, 0], [1.9, 0.06, 0.34], Mat.Steel, { tone: Tone.black, flags: HANG });
  for (const s of [-0.7, 0.7]) f.rod([s, 1.98, 0], [s, 3.2, 0], 0.006, Mat.Steel, { flags: HANG, tone: Tone.brass });
  const e = f.box([0, 1.912, 0], [1.8, 0.014, 0.26], Mat.Glow, { flags: HANG, ...lit });
  light(b, e, { power: 11, radius: 7.5, offset: [0, -0.16, 0], color: WARM });
  // Cue rack.
  const r = new Frame(b, [9.65, y, -9.9], -PI / 2);
  for (const yy of [0.35, 1.45]) r.box([0, yy, 0.06], [0.9, 0.05, 0.11], Mat.Walnut, { flags: HANG });
  for (let i = 0; i < 5; i++) b.gen('cue', r.at(-0.34 + i * 0.17, 1.1, 0.085), { rot: 0, flags: Flag.Fixture });
  for (let i = 0; i < 6; i++) r.set('pool8', [-0.35 + i * 0.13, 1.475, 0.07], i, { tone: cols[(i * 3) % 8] });
  // Arcade machines and neon on the wall to the cinema.
  const a = new Frame(b, [0.1, y, -6.4], PI / 2);
  [Tone.neonPink, Tone.neonBlue, Tone.mustard].forEach((t, i) =>
    arcade(a.sub([-1.4 + i * 0.95, 0, 0.55], (i - 1) * -0.05), t, [Picture.scr1, Picture.scr2, Picture.scr0][i]!),
  );
  for (let i = 0; i < 2; i++) a.set('stool', [-1.35 + i * 1.0, 0, 1.45], PI, { tone: Tone.black, scale: 0.8 });
  const n = new Frame(b, [0.1, y, -5.0], PI / 2).sub([-0.5, 2.3, 0.0]);
  let x = 0,
    last = 0;
  [...'MIAMI'].forEach((ch, i) => {
    last = neon(n.sub([x - 1.25, 0, 0]), LETTERS[ch]!, 0.55, i % 2 ? Tone.neonBlue : Tone.neonPink);
    x += ch === 'I' ? 0.22 : 0.62;
  });
  light(b, last, { power: 4, radius: 6, color: [1, 0.3, 0.6], offset: [0.3, 0, 0] });
  // Darts beside the way to the lounge.
  const d = new Frame(b, [3.35, y, -3.87], PI);
  d.gen('dartboard', [0, 1.73, 0.022], 0, { flags: HANG });
  for (const [px, py] of [
    [0.04, 1.8],
    [-0.09, 1.68],
    [0.01, 1.735],
  ] as const) {
    d.rod([px, py, 0.045], [px + 0.01, py + 0.02, 0.16], 0.003, Mat.Steel, { flags: FIX });
    d.rod([px + 0.01, py + 0.02, 0.15], [px + 0.013, py + 0.025, 0.19], 0.012, Mat.Plastic, {
      flags: FIX,
      tone: Tone.red,
    });
  }
  // Sitting and drinks at the glass.
  const s = new Frame(b, [4.9, y, -10.6], 0);
  F.slabTable(s, 2.4, 0.42, 1.04, Mat.Walnut, Mat.Steel);
  for (const px of [-0.8, 0, 0.8]) s.set('stool', [px, 0, 0.55], PI, { tone: Tone.cherry });
  for (let i = 0; i < 5; i++)
    s.set(i % 2 ? 'tumbler' : 'bottle', [-0.9 + i * 0.42, 1.041, 0.02], i, {
      tone: F.pick([Tone.bottle, Tone.amber, Tone.amber], i),
    });
  s.set('bowl2', [0.62, 1.041, 0], 0, { tone: Tone.teal, scale: 0.6 });
  s.set('gamepad', [-0.45, 1.041, 0.1], 0.4);
  F.plant(new Frame(b, [8.9, y, -4.7], 0), 'snakeplant', [0, 0, 0], { pot: Tone.black });
  for (const [px, pz] of [
    [1.6, -4.7],
    [8, -5.2],
    [1.6, -10.2],
    [8.2, -10.4],
  ] as const)
    spot(b, px, TOP, pz);
}

export function lounge(b: Builder): void {
  // Looks down into the living hall over the stairs.
  const f = new Frame(b, [6.3, y, -1.7], 0);
  b.box([6.3, y + 0.006, -1.5], [2.0, 0.005, 1.3], Mat.Rug, { tone: Picture.art2, flags: FIX });
  F.sofa(f.sub([-0.3, 0, -0.95]), 3, Tone.teal, [Tone.mustard, Tone.ivory, Tone.mustard]);
  F.glassTable(f.sub([-0.3, 0, 0.55]), 1.2, 0.6, 0.38);
  F.books(f, [-0.55, 0.381, 0.6], 2, [Tone.black, Tone.mustard], 0.3);
  f.set('vaseC', [0.0, 0.381, 0.5]);
  f.set('gamepad', [-0.1, 0.381, 0.72], 0.5);
  f.set('mug', [-0.7, 0.381, 0.42], 0, { tone: Tone.sage });
  f.set('pouf', [1.75, 0, 0.5], 0, { tone: Tone.mustard });
  f.set('floorlamp', [1.9, 0, -1.3], 0, { pattern: Pattern.Lamp });
  light(b, b.e.n - 1, { power: 6, radius: 7, offset: [0, 0.62, 0] });
  F.plant(f, 'pachira', [-2.95, 0, -1.4], { pot: Tone.white });
  const w = new Frame(b, [2.76, y, -1.0], PI / 2);
  F.picture(w, 1.7, 1.4, 1.75, Picture.art2, Mat.Champagne, true);
  for (const x of [4, 8.6]) spot(b, x, TOP, -2);
}

export function balcony(b: Builder): void {
  for (const z of [5.4, 8.4]) {
    const f = new Frame(b, [10.35, y, z], PI / 2);
    f.set('gardenchair', [-0.5, 0, 0], 0.1);
    f.set('gardenchair', [0.75, 0, 0], -0.1);
    f.set('sidetable', [0.1, 0, 0.05]);
    f.set('flute', [0.05, 0.553, 0.05]);
    f.set('flute', [0.17, 0.553, -0.03]);
  }
  for (const z of [10.6, 3.2, -6.6, -10.7])
    F.plant(new Frame(b, [10.4, y, z], 0), z > 0 ? 'strelitzia' : 'monstera', [0, 0, 0], {
      pot: Tone.white,
      scale: 0.8,
      ps: 0.85,
    });
  for (const z of [-9, -4, 1, 6, 10]) spot(b, 10.4, TOP, z);
  F.picture(new Frame(b, [9.85, y, 7.0], PI / 2), 1.8, 1.6, 1.2, Picture.pic0, Mat.Champagne, true);
}

export function rooms46(b: Builder): void {
  const lo = (x: number, z: number): Vec3 => [x, y, z];
  b.room('library', lo(-21.7, -2.2), [-9.8, TOP, 11.7], 'chamber');
  b.room('gym', lo(-21.7, -11.7), [-9.8, TOP, -2.3], 'passage');
  b.room('cinema', lo(-9.7, -11.7), [-0.1, TOP, -3.8], 'chamber');
  b.room('games', lo(0.1, -11.7), [9.7, TOP, -3.8], 'chamber');
  b.room('hall', lo(-9.7, -3.7), [-2.8, TOP, -0.9], 'passage');
}
