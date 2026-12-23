import { Flag, Pattern } from '../../shared/elements';
import { Mat } from '../../shared/materials';
import { Picture, Tone } from '../../shared/tones';
import type { Vec3 } from '../../shared/vec';
import { Drape } from '../types';
import type { Builder } from '../builder';
import * as F from './furniture';
import { COOL, door, FIX, Frame, HANG, light, ring, SOFT, spot, WARM, wall } from './kit';
import { CLEAR, ISLAND, POOL, ROOF, SLAB, SPA, Y45, Y46 } from './plan';
import { cove } from './shell';

const H = CLEAR,
  TOP = ROOF - SLAB,
  { PI } = Math;
const lit = { pattern: Pattern.Lit, tone: Tone.warm };

/** Two storeys of wall with the edge of the floor between them covered. */
function tall(b: Builder, s: Parameters<typeof wall>[1], upper: Partial<Parameters<typeof wall>[1]> = {}): void {
  wall(b, { ...s, y: Y45, h: H });
  wall(b, { ...s, open: [], ...upper, y: Y46, h: H });
}
export function walls45(b: Builder): void {
  const linen = { mat: Mat.Linen, w: 1.05, h: 1.6, strip: 0.01, tone: Tone.sand };
  // Living room | bedroom. Left of the direction faces the bedroom.
  tall(
    b,
    { a: [-9.75, 11.58], b: [-9.75, 0.75], y: Y45, h: H, open: [{ at: 9.05, w: 1, h: 2.4 }], left: linen },
    { open: [{ at: 9.9, w: 1.2, h: 2.4 }], left: undefined },
  );
  for (let i = 0; i < 8; i++)
    b.box([-9.7, Y46 - SLAB / 2, 2.25 + (i + 0.5) * 1.165], [0.05, SLAB / 2, 0.582], Mat.Gypsum);
  wall(b, { a: [-9.75, 0.75], b: [-9.75, -11.58], y: Y45, h: H, open: [{ at: 1.75, w: 1, h: 2.4 }] });
  wall(b, {
    a: [-9.86, -2.25],
    b: [-21.55, -2.25],
    y: Y45,
    h: H,
    open: [
      { at: 2.8, w: 1, h: 2.4 },
      { at: 8.4, w: 1, h: 2.4 },
    ],
    left: { ...linen, tone: Tone.cream },
  });
  wall(b, {
    a: [-15.25, -2.36],
    b: [-15.25, -11.58],
    y: Y45,
    h: H,
    open: [{ at: 7.4, w: 1, h: 2.4 }],
    left: { mat: Mat.Travertine, w: 1.2, h: 1.07 },
  });
  // Living room | pool hall.
  tall(b, { a: [9.75, 11.58], b: [9.75, 0.75], y: Y45, h: H, open: [{ at: 4.4, w: 3, h: 2.75 }] }, { open: [] });
  for (let i = 0; i < 8; i++)
    b.box([9.7, Y46 - SLAB / 2, 2.25 + (i + 0.5) * 1.165], [0.05, SLAB / 2, 0.582], Mat.Gypsum);
  wall(b, { a: [9.75, 0.75], b: [9.75, -11.58], y: Y45, h: H, open: [{ at: 8.6, w: 1.4, h: 2.5 }] });
  // Kitchen | bar.
  wall(b, { a: [2.76, -3.75], b: [9.65, -3.75], y: Y45, h: H, open: [{ at: 5.9, w: 1.1, h: 2.5 }] });
  // Core, clad towards the rooms.
  const c = new Frame(b, [0, Y45, 0.75], 0);
  for (let i = 0; i < 4; i++)
    for (const s of [1, 0]) {
      const h = H / 2;
      b.box([-2.0625 + i * 1.375, Y45 + h * (s + 0.5), -3.77], [0.686, h / 2 - 0.0005, 0.012], Mat.Walnut, {
        flags: Flag.Fixture | Flag.NoVoxel,
      });
    }
  moss(b, c);
  liftDoors(b, Y45);
  door(b, [-9.75, Y45, 3.03], [0, -1], 1, 2.4, 'bedroom', 1, Mat.Walnut);
  door(b, [-9.75, Y45, -0.5], [0, -1], 1, 2.4, 'suite', 1, Mat.Walnut);
  door(b, [-12.16, Y45, -2.25], [-1, 0], 1, 2.4, 'closet', -1, Mat.Walnut);
  door(b, [-17.76, Y45, -2.25], [-1, 0], 1, 2.4, 'bath', -1, Mat.Walnut);
}

export function liftDoors(b: Builder, y: number): void {
  // Lift doors in bronze with a stone frame.
  for (const z of [-3.0, 0.0]) {
    const k = z < -1 ? -2.86 : -0.14;
    const f = new Frame(b, [-2.75, y, k], -PI / 2);
    for (const s of [1, -1]) {
      f.box([s * 0.3, 1.2, -0.06], [0.598, 2.4, 0.04], Mat.Steel, { tone: Tone.bronze });
      f.box([s * 0.66, 1.25, 0.012], [0.12, 2.5, 0.04], Mat.Nero, { flags: HANG });
      f.box([s * 0.02, 1.2, -0.036], [0.01, 2.3, 0.01], Mat.Champagne, { flags: FIX });
    }
    f.box([0, 2.56, 0.012], [1.44, 0.12, 0.04], Mat.Nero, { flags: HANG });
    f.box([0, 2.56, 0.036], [0.22, 0.05, 0.008], Mat.Glow, { flags: FIX, ...lit });
    f.box([0.86, 1.15, 0.01], [0.07, 0.16, 0.012], Mat.Champagne, { flags: FIX });
    f.cyl([0.86, 1.15, 0.02], 0.016, 0.006, Mat.Glow, { flags: FIX, ...lit, quat: [Math.SQRT1_2, 0, 0, Math.SQRT1_2] });
  }
}

/** Living wall of moss and ferns on the lift shaft, with an oak frame and lamps above. */
function moss(b: Builder, f: Frame): void {
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 12; j++) {
      const x = -2.3 + i * 0.511,
        y = 0.3 + j * 0.535;
      f.gen('mosspad', [x, y, 0.09 + ((i + j) % 2) * 0.02], 0, {
        scale: 1.32,
        flags: Flag.Fixture,
        quat: [0, 0, Math.sin(((i * 5 + j * 3) % 4) * (PI / 4)), Math.cos(((i * 5 + j * 3) % 4) * (PI / 4))],
      });
    }
  for (const s of [1, -1]) f.box([s * 2.74, 3.3, 0.13], [0.035, 6.5, 0.3], Mat.Oakwood, { flags: HANG });
  for (let i = 0; i < 6; i++) spot(b, -2.2 + i * 0.88, TOP, 1.35);
}

export function living(b: Builder): void {
  const y = Y45;
  // Chimney breast of black marble with a long gas fire and the television.
  {
    const f = new Frame(b, [-9.65, y, 7.4], PI / 2);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 6; j++) {
        const h = 6.68 / 6;
        if (j === 0 && (i === 1 || i === 2)) continue;
        f.box([(i - 1.5) * 1.1, (j + 0.5) * h, 0.2], [1.099, h - 0.001, 0.4], Mat.Nero, { flags: 0 });
      }
    f.box([0, 0.2, 0.2], [2.198, 0.4, 0.4], Mat.Nero);
    f.box([0, 0.72, 0.03], [2.198, 0.62, 0.04], Mat.Steel, { tone: Tone.black });
    f.box([0, 0.415, 0.2], [2.0, 0.026, 0.2], Mat.Steel, { tone: Tone.black });
    for (let i = 0; i < 4; i++) {
      const e = f.box([-0.75 + i * 0.5, 0.44, 0.2], [0.42, 0.02, 0.03], Mat.Glow, { ...lit, tone: Tone.candle });
      if (i === 1 || i === 2)
        b.lights.push({
          kind: 'gas',
          elem: e,
          offset: [0, 0.16, 0],
          color: [1, 0.5, 0.2],
          intensity: 5,
          radius: 6,
          flame: 0.2,
        });
    }
    for (let i = 0; i < 26; i++)
      f.cyl([-0.95 + i * 0.076, 0.436, 0.2 + ((i % 3) - 1) * 0.05], 0.02 + (i % 4) * 0.004, 0.024, Mat.Travertine);
    f.box([0, 1.115, 0.41], [2.22, 0.03, 0.02], Mat.Champagne, { flags: FIX });
    F.tv(new Frame(b, f.at(0, 0, 0.4), f.rot), 2.35, 2.5, 1.38, Picture.scr0);
    f.box([0, 0.1, 0.62], [4.4, 0.2, 0.42], Mat.Nero);
    f.set('vaseA', [-1.7, 0.2, 0.62]);
    F.glowOn(f, 'candle3', [1.55, 0.2, 0.6]);
    f.set('knot', [1.95, 0.2, 0.62], 0.5, { tone: Tone.gold, scale: 0.8 });
    f.set('soundbox', [-1.2, 0.2, 0.6], 0, { tone: Tone.charcoal });
  }
  // Conversation circle around the fire.
  const c = new Frame(b, [-4.9, y, 7.4], PI / 2);
  b.box([-5.0, y + 0.007, 7.4], [2.3, 0.006, 3.1], Mat.Rug, { tone: Picture.art3, flags: FIX, quat: [0, 0, 0, 1] });
  F.roundSofa(new Frame(b, [-4.6, y, 7.4], -PI / 2), 5, Tone.ivory, [
    Tone.blush,
    Tone.taupe,
    Tone.ivory,
    Tone.rose,
    Tone.taupe,
    Tone.sand,
  ]);
  F.drumTable(c.sub([0, 0, -0.35]), 0.62, 0.4, Mat.Calacatta, Mat.Champagne);
  F.drumTable(c.sub([0.85, 0, 0.1]), 0.36, 0.5, Mat.Nero, Mat.Champagne);
  const t = F.books(c, [0.15, 0.401, -0.55], 3, [Tone.terracotta, Tone.white, Tone.navy], 0.4);
  c.set('vaseB', [0.15, t, -0.55]);
  c.set('orchid', [-0.28, 0.401, -0.25], 1, { tone: Tone.white });
  c.set('shell', [0.1, 0.401, 0.02], 1);
  F.glowOn(c, 'candle3', [-0.1, 0.401, -0.72]);
  c.set('remote', [0.42, 0.401, -0.2], 0.6);
  c.set('tumbler', [0.8, 0.501, 0.16], 0, { tone: Tone.amber, scale: 1.05 });
  c.set('tumbler', [0.95, 0.501, 0.02], 0, { tone: Tone.clear });
  for (const s of [1, -1]) {
    const a = c.sub([s * 2.15, 0, -1.5], -s * 0.95);
    F.seat(a, 'armchair', [0, 0, 0], 0, s > 0 ? Tone.rust : Tone.teal, [0, 0.66, -0.05]);
  }
  c.set('pouf', [-0.75, 0, 0.75], 0, { tone: Tone.blush });
  c.set('pouf', [-1.05, 0, -0.75], 0, { tone: Tone.ivory, scale: 0.8 });
  c.set('sidetable', [-2.75, 0, 1.2]);
  F.lampOn(c, 'mushroom', [-2.75, 0.553, 1.2], Tone.white, { power: 3 });
  // Tube chandelier above the middle of the room.
  {
    const f = new Frame(b, [-2.6, y, 6.9], 0),
      e = F.tubes(f, TOP - Y45, 3.35, 1.5, 34);
    light(b, e, { power: 26, radius: 13, offset: [0, 0.4, 0], color: WARM });
  }
  // Grand piano near the southern glass.
  {
    const f = new Frame(b, [6.0, y, 8.1], -0.5);
    f.body('furniture', () => {
      f.set('pianobody', [0, 0.68, 0], 0);
      // Raised lid, hinged along the straight side.
      f.gen('pianolid', [-0.2, 1.42, -0.34], 0, { quat: rotZ(f.rot, 0.62) });
      f.rod([0.45, 0.99, -0.1], [0.28, 1.7, -0.12], 0.008, Mat.Champagne);
      f.set('pianokeys', [0, 0.7, 0.7]);
      f.box([0, 1.09, 0.42], [0.8, 0.22, 0.015], Mat.Lacquer, { tone: Tone.black, quat: [-0.15, 0, 0, 0.989] });
      for (const [x, z] of [
        [-0.6, 0.45],
        [0.6, 0.45],
        [-0.52, -0.72],
      ] as const) {
        f.cyl([x, 0.36, z], 0.045, 0.64, Mat.Lacquer, { tone: Tone.black });
        f.cyl([x, 0.02, z], 0.03, 0.04, Mat.Champagne);
      }
      f.box([0, 0.4, 0.3], [0.05, 0.56, 0.05], Mat.Lacquer, { tone: Tone.black });
      f.box([0, 0.1, 0.36], [0.24, 0.05, 0.18], Mat.Champagne);
    });
    f.set('xbench', [0, 0, 1.25], 0, { tone: Tone.charcoal, scale: 0.8 });
  }
  const w = new Frame(b, [8.35, y, 3.9], 0);
  F.arcLamp(w.sub([0.75, 0, -0.55], 3.0));
  w.set('lounger', [-1.0, 0, -0.5], -0.9);
  w.set('ottoman', [-1.85, 0, 0.55], -0.9);
  F.drumTable(w.sub([-0.1, 0, -0.95]), 0.27, 0.52, Mat.Onyx, Mat.Champagne);
  w.set('cup', [-0.12, 0.521, -0.95], 1);
  F.books(w, [0.02, 0.521, -1.05], 1, [Tone.mustard]);
  F.plant(new Frame(b, [8.7, y, 9.9], 0), 'kentia', [0, 0, 0], { pot: Tone.charcoal, scale: 1.25, ps: 1.1 });
  F.plant(new Frame(b, [-8.9, y, 10.3], 0), 'strelitzia', [0, 0, 0], { pot: Tone.white, scale: 1.2 });
  F.plant(new Frame(b, [3.1, y, 10.6], 0), 'olive', [0, 0, 0], { pot: Tone.white, scale: 1.05 });
  new Frame(b, [3.4, y, 3.9], 0).set('orbit', [0, 0, 0], 0.6, { tone: Tone.gold });
  // Tufted benches along the glass.
  for (const x of [-3.6, 2.0]) new Frame(b, [x, y, 10.75], PI).set('xbench', [0, 0, 0], 0, { tone: Tone.white });
  // Pictures on the wall to the pool hall and a sculpture shelf.
  F.picture(new Frame(b, [9.65, y, 9.9], -PI / 2), 2.0, 2.1, 1.5, Picture.art1, Mat.Champagne, true);
  F.picture(new Frame(b, [9.65, y, 3.6], -PI / 2), 4.95, 1.9, 2.4, Picture.art2, Mat.Walnut);
  for (const [x, z] of [
    [-7.4, 1.5],
    [-5.2, 1.5],
    [-3, 1.5],
    [-1.4, 1.5],
  ] as const)
    spot(b, x, Y46 - SLAB, z);
  light(b, spot(b, -4.2, Y46 - SLAB, 1.5), { power: 7, radius: 6, offset: [0, -0.35, 0] });
  for (const x of [-8, -4.4, 4.4, 8]) for (const z of [4, 9.6]) spot(b, x, TOP, z, 0.075);
  cove(b, [-9.6, 11.4], [9.6, 11.4], TOP);
  // Curtains gathered beside the glass.
  for (const s of [1, -1]) {
    b.cloth([s * 9.12, TOP - 0.02, 11.2], [0, -1], 1.1, 6.62, Drape.blue, 'curtain');
    b.cloth([s * 7.9, TOP - 0.02, 11.4], [0, -1], 1.35, 6.62, Drape.sheer, 'curtain');
  }
  for (const x of [-1.05, 1.05]) b.cloth([x, TOP - 0.02, 11.4], [0, -1], 1.2, 6.62, Drape.sheer, 'curtain');
}
const rotZ = (yawed: number, a: number): [number, number, number, number] => {
  const c = Math.cos(yawed / 2),
    s = Math.sin(yawed / 2),
    d = Math.cos(a / 2),
    e = Math.sin(a / 2);
  return [s * e, s * d, c * e, c * d];
};

export function foyer(b: Builder): void {
  const y = Y45,
    f = new Frame(b, [-9.65, y, -2.35], PI / 2);
  // Console with mirror and keys.
  F.slabTable(f.sub([-0.3, 0, 0.24]), 1.7, 0.42, 0.86, Mat.Nero, Mat.Champagne);
  F.mirror(f.sub([-0.3, 0, 0]), 1.75, 1.3, 1.3);
  f.set('bowl2', [-0.75, 0.861, 0.24], 0, { tone: Tone.brass, scale: 0.7 });
  f.set('keyscard', [-0.75, 0.876, 0.24]);
  F.lampOn(f, 'tablelamp', [0.25, 0.861, 0.2], Tone.white, { power: 4 });
  f.set('vasering', [-0.3, 0.861, 0.2], 0.3);
  f.set('sunglasses', [-0.05, 0.861, 0.34], 0.7);
  f.set('photo', [0.02, 0.861, 0.18], -PI / 2);
  b.box([-6, y + 0.006, -1.5], [1.7, 0.005, 1.05], Mat.Rug, { tone: Picture.pic6, flags: FIX });
  // Round table with flowers in the middle.
  const t = new Frame(b, [-6, y, -1.5], 0);
  t.set('roundtable', [0, 0, 0], 0);
  F.bunch(t, 'vaseround', 'bouquet', [0, 0.49, 0], 0.11, { tone: Tone.white });
  F.books(t, [0.38, 0.49, 0.1], 2, [Tone.black, Tone.sand], 0.7);
  t.set('whale', [-0.36, 0.49, 0.16], 0.6, { scale: 0.22 });
  t.set('suitcase', [2.3, 0, 1.3], 0.4, { tone: Tone.champagne });
  t.set('suitcase', [2.75, 0, 1.15], 0.1, { tone: Tone.navy, scale: 0.8 });
  for (const [x, z] of [
    [-8, -2.6],
    [-4, -2.6],
    [-8, -0.2],
    [-4, -0.2],
  ] as const)
    spot(b, x, Y46 - SLAB, z);
  light(b, spot(b, -6, Y46 - SLAB, -1.5), { power: 9, radius: 7, offset: [0, -0.4, 0] });
}

export function bar(b: Builder): void {
  const y = Y45;
  // Glass wall towards the stairs with a gap to walk through.
  for (const [x0, x1] of [
    [2.77, 7.2],
    [8.6, 9.64],
  ] as const) {
    const n = Math.max(1, Math.round((x1 - x0) / 1.1)),
      w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.5) * w;
      b.box([x, y + 1.6, 0.66], [w / 2 - 0.022, 1.56, 0.008], Mat.Crystal, { flags: Flag.Fixture | Flag.Pane, sub: 5 });
      for (const yy of [0.02, 3.18])
        b.box([x, y + yy, 0.66], [w / 2, 0.02, 0.03], Mat.Steel, { tone: Tone.black, flags: HANG });
    }
    for (let i = 0; i <= n; i++)
      b.box([x0 + i * w, y + 1.6, 0.66], [0.02, 1.56, 0.03], Mat.Steel, { tone: Tone.black, flags: HANG });
  }
  // Wine wall on the shaft: brass pegs, bottles, light behind.
  {
    const f = new Frame(b, [2.76, y, -1.6], PI / 2);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++)
        f.box([(i - 1.5) * 0.92, 0.55 + j * 1.05, 0.02], [0.918, 1.048, 0.03], Mat.Onyx, {
          flags: HANG,
          ...(j === 1 ? lit : lit),
        });
    for (let r = 0; r < 11; r++) {
      const yy = 0.35 + r * 0.25;
      for (const z of [0.09, 0.27])
        f.rod([-1.8, yy - 0.045, z], [1.8, yy - 0.045, z], 0.006, Mat.Champagne, { flags: HANG });
      for (let c = 0; c < 9; c++) {
        if ((r * 5 + c * 3) % 11 === 0) continue;
        f.gen('bottle', [-1.6 + c * 0.4, yy, 0.17], 0, {
          flags: Flag.Fixture,
          tone: F.pick([Tone.bottle, Tone.bottle, Tone.amber, Tone.bottle, Tone.wine, Tone.smoke], r + c * 2),
          quat: lying(f.rot, c % 2 ? 1 : -1),
        });
      }
    }
    for (const s of [-1.84, 0, 1.84])
      f.box([s, 1.6, 0.17], [0.03, 3.18, 0.3], Mat.Steel, { tone: Tone.black, flags: HANG });
  }
  // Counter with stools and the shelf for spirits.
  const f = new Frame(b, [6.2, y, -1.6], 0);
  F.counter(f, 3.2, 0.62, 1.08, Mat.Walnut, Mat.Nero);
  f.box([0, 0.1, 0.32], [3.1, 0.012, 0.012], Mat.Glow, { flags: FIX, ...lit });
  f.rod([-1.55, 0.22, 0.46], [1.55, 0.22, 0.46], 0.018, Mat.Champagne);
  for (const x of [-1.55, 1.55]) f.rod([x, 0.22, 0.3], [x, 0.22, 0.46], 0.014, Mat.Champagne);
  for (let i = 0; i < 4; i++)
    f.set('stool', [-1.2 + i * 0.8, 0, 0.92], PI + (i - 1.5) * 0.12, { tone: Tone.terracotta });
  f.set('icebucket', [-1.2, 1.081, 0]);
  for (let i = 0; i < 6; i++) f.set(i < 3 ? 'flute' : 'wineglass', [-0.85 + i * 0.12, 1.081, 0.05 + (i % 2) * 0.09]);
  f.set('carafe', [0.25, 1.081, 0.0], 0, { tone: Tone.amber });
  f.set('tumbler', [0.45, 1.081, 0.12], 0, { tone: Tone.amber });
  f.set('tumbler', [0.57, 1.081, 0.0]);
  f.set('board', [0.95, 1.081, 0], 0.2);
  f.set('lime', [0.9, 1.12, 0.02]);
  f.set('lime', [1.02, 1.12, -0.03]);
  F.glowOn(f, 'candle3', [1.35, 1.081, 0.05]);
  const s = new Frame(b, [5.0, y, -3.64], 0),
    ys = F.shelves(s.sub([0, 0, 0.18]), 3.6, 2.3, 0.3, 4, 3, Mat.Walnut, { back: Mat.Nero, y0: 0.9, light: true });
  F.cupboards(s.sub([0, 0, 0.25]), 4, 0.9, 0.02, 0.88, 0.46, Mat.Walnut);
  ys.forEach((yy, r) => {
    for (let i = 0; i < 12; i++) {
      const x = -1.62 + i * 0.295 + (((r * 3 + i) % 3) - 1) * 0.02;
      if (r === 0 && i > 7) s.set('wineglass', [x, yy, 0.2]);
      else
        s.set((r + i) % 3 ? 'spirit' : 'bottle', [x, yy, 0.16 + (i % 2) * 0.06], i, {
          tone: F.pick(
            [Tone.clear, Tone.amber, Tone.aquaGlass, Tone.amber, Tone.bottle, Tone.sky, Tone.rose],
            r * 5 + i,
          ),
        });
    }
  });
  const p = F.pendants(new Frame(b, [6.2, y, -1.5], 0), H, 1.95, [-1.1, 0, 1.1]);
  light(b, p[1]!, { power: 9, radius: 7.5, color: WARM });
  light(b, F.tv(new Frame(b, [9.65, y, -1.6], -PI / 2), 1.7, 1.3, 0.74, Picture.scr2), {
    power: 1.6,
    radius: 4.5,
    color: COOL,
    offset: [-0.3, 0, 0],
  });
}
/** Bottle lying on its side, neck to the front. */
const lying = (rot: number, s: number): [number, number, number, number] => {
  const c = Math.cos(rot / 2),
    n = Math.sin(rot / 2),
    a = Math.SQRT1_2 * s,
    d = Math.SQRT1_2;
  // yaw * roll about the depth axis
  return [n * a, n * d, c * a, c * d];
};

export function kitchen(b: Builder): void {
  const y = Y45;
  // Island with waterfall ends, sink and hob.
  const f = new Frame(b, [4.6, y, -7.5], 0);
  F.counter(f, 3.8, 1.15, 0.92, Mat.Walnut, Mat.Calacatta, { waterfall: true });
  f.set('basin', [-0.9, 0.885, 0.05], 0, { tone: Tone.charcoal, scale: 0.9 });
  f.fix('faucet', [-0.9, 0.92, 0.36], PI, { scale: 1.15 });
  f.box([0.75, 0.926, 0], [0.86, 0.012, 0.52], Mat.Steel, { tone: Tone.black });
  for (const [x, z] of [
    [0.52, 0.12],
    [0.52, -0.12],
    [0.98, 0.0],
  ] as const)
    f.cyl([x, 0.9335, z], 0.085, 0.002, Mat.Steel, { tone: Tone.charcoal, flags: FIX });
  f.set('pot', [0.52, 0.935, -0.1], 0.4, { scale: 0.85 });
  f.set('pan', [0.98, 0.935, 0.0], -0.7);
  f.set('fruit', [-0.15, 0.95, -0.12]);
  f.set('bowl2', [-0.15, 0.921, -0.12], 0, { tone: Tone.white, scale: 1.05 });
  f.set('board', [-1.5, 0.921, 0.1], 0.3);
  f.set('croissant', [-1.55, 0.966, 0.12], 0.4);
  f.set('croissant', [-1.4, 0.966, 0.05], 1.4);
  f.set('cake', [1.55, 0.935, 0.2]);
  f.set('plate', [1.55, 0.921, 0.2], 0, { tone: Tone.white });
  f.set('carafe', [1.3, 0.921, -0.3]);
  for (let i = 0; i < 4; i++) f.set('barchair', [-1.35 + i * 0.9, 0, -0.95], (i - 1.5) * 0.12);
  for (let i = 0; i < 3; i++) f.set('apple', [-0.3 + i * 0.14, 0.925, 0.28], i * 2);
  const p = F.pendants(f, H, 1.75, [-1.2, 0, 1.2]);
  light(b, p[1]!, { power: 11, radius: 8 });
  // Tall units along the wall behind, with ovens, fridge and an open niche.
  const w = new Frame(b, [5.0, y, -3.86], PI),
    d = 0.6;
  const row = w.sub([0, 0, d / 2]);
  F.cupboards(row.sub([1.55, 0, 0]), 2, 0.62, 0.08, 2.42, d, Mat.Oakwood, { split: 2 });
  F.cupboards(row.sub([-3.0, 0, 0]), 2, 0.62, 0.08, 2.42, d, Mat.Oakwood, { split: 2 });
  row.box([-0.75, 0.04, 0], [5.8, 0.08, 0.5], Mat.Steel, { tone: Tone.black });
  // Ovens and coffee machine in the wall.
  {
    const o = row.sub([-2.05, 0, 0]);
    o.box([0, 0.5, 0], [0.62, 0.84, d], Mat.Oakwood);
    for (const [yy, pic] of [
      [1.22, 1],
      [1.86, 1],
    ] as const) {
      o.box([0, yy, 0], [0.618, 0.6, d - 0.02], Mat.Steel, { tone: Tone.gunmetal });
      o.box([0, yy - 0.05, d / 2 + 0.004], [0.56, 0.44, 0.02], Mat.Crystal, { tone: Tone.smoke, flags: 0 });
      o.box([0, yy + 0.24, d / 2 + 0.004], [0.56, 0.09, 0.016], Mat.Screen, {
        tone: Picture.scr0 + pic,
        pattern: Pattern.Lit,
        flags: HANG,
      });
      o.box([0, yy + 0.17, d / 2 + 0.03], [0.5, 0.014, 0.016], Mat.Champagne, { flags: HANG });
    }
    o.box([0, 2.3, 0], [0.62, 0.26, d], Mat.Oakwood);
  }
  // Fridge.
  {
    const o = row.sub([2.65, 0, 0]);
    for (const s of [1, -1]) {
      o.box([s * 0.24, 1.25, -0.03], [0.478, 2.34, d - 0.06], Mat.Steel);
      o.box([s * 0.24, 1.25, d / 2 + 0.002], [0.474, 2.3, 0.03], Mat.Steel);
      o.box([s * 0.05, 1.25, d / 2 + 0.035], [0.016, 1.1, 0.02], Mat.Champagne, { flags: HANG });
    }
  }
  {
    const o = row.sub([-0.45, 0, 0]);
    F.cupboards(o, 3, 0.86, 0.08, 0.88, d, Mat.Oakwood, { split: 3 });
    for (let i = 0; i < 3; i++) o.box([(i - 1) * 0.86, 0.9, 0.01], [0.859, 0.04, d + 0.04], Mat.Calacatta);
    for (let i = 0; i < 3; i++)
      o.box([(i - 1) * 0.86, 1.19, -d / 2 + 0.012], [0.858, 0.54, 0.02], Mat.Calacatta, { flags: HANG });
    F.cupboards(o.sub([0, 0, -0.12]), 3, 0.86, 1.46, 2.42, 0.36, Mat.Lacquer, { tone: Tone.ivory, glass: false });
    o.box([0, 1.452, 0.02], [2.5, 0.01, 0.03], Mat.Glow, { flags: FIX, ...lit });
    o.set('espresso', [-0.85, 0.921, -0.02], 0);
    o.set('mixer', [0.95, 0.921, -0.03], -0.4, { tone: Tone.rose });
    o.set('toaster', [0.45, 0.921, -0.05], 0.1);
    o.set('kettle', [0.05, 0.921, -0.04], 0.6);
    o.set('knives', [-0.35, 0.921, -0.08], 0.2);
    for (let i = 0; i < 4; i++)
      o.set('mug', [-0.52 + i * 0.1, 0.921, 0.14 + (i % 2) * 0.05], i, {
        tone: F.pick([Tone.white, Tone.sage, Tone.blush, Tone.sky], i),
      });
  }
  for (const x of [1.2, 3.2, 5.2, 7.2, 9]) for (const z of [-5.4, -9.6]) spot(b, x, Y46 - SLAB, z);
  light(b, spot(b, 4.8, Y46 - SLAB, -5.4), { power: 7, radius: 6, offset: [0, -0.4, 0], color: SOFT });
  F.plant(new Frame(b, [8.9, y, -10.3], 0), 'monstera', [0, 0, 0], { pot: Tone.sage });
  // Shelf on the wall to the pool hall.
  const s = new Frame(b, [9.65, y, -5.4], -PI / 2);
  for (const yy of [1.35, 1.75]) {
    s.box([0, yy, 0.13], [1.8, 0.035, 0.24], Mat.Walnut, { flags: HANG });
    for (let i = 0; i < 8; i++)
      s.set(i % 3 === 2 ? 'jug' : i % 2 ? 'mug' : 'bowl2', [-0.75 + i * 0.21, yy + 0.018, 0.13], i, {
        tone: F.pick([Tone.white, Tone.sand, Tone.sage, Tone.terracotta], i),
        scale: i % 3 === 2 ? 1 : i % 2 ? 1 : 0.55,
      });
  }
}

export function dining(b: Builder): void {
  const y = Y45,
    f = new Frame(b, [-4.7, y, -7.9], 0);
  b.box([-4.7, y + 0.007, -7.9], [2.9, 0.006, 1.7], Mat.Rug, { tone: Picture.art3, flags: FIX });
  F.slabTable(f, 3.9, 1.15, 0.76, Mat.Calacatta, Mat.Champagne);
  for (let i = 0; i < 4; i++)
    for (const s of [1, -1]) {
      const p = f.sub([-1.44 + i * 0.96, 0, s * 0.4], s > 0 ? 0 : PI);
      F.place(p, 0.761);
      p.set('diningchair', [0, 0, 0.42], PI);
    }
  for (const s of [1, -1]) f.set('diningchair', [s * 2.35, 0, 0], s > 0 ? -PI / 2 : PI / 2);
  f.set('vasetall', [0, 0.761, 0], 0, { tone: Tone.white, scale: 0.5 });
  F.bunch(f, 'glassvase', 'bouquet', [0.38, 0.761, 0.02], 0.11, { tone: Tone.aqua, scale: 0.8, ftone: Tone.blush });
  for (const x of [-0.75, -0.3, 0.8, 1.2]) F.glowOn(f, 'candle3', [x, 0.761, 0.02], 0, x);
  f.set('icebucket', [1.6, 0.761, 0.0], 1, { scale: 0.85 });
  // A long line of glass globes above the table.
  const p = F.pendants(f, H, 1.55, [-1.65, -1.1, -0.55, 0, 0.55, 1.1, 1.65]);
  light(b, p[2]!, { power: 7, radius: 7 });
  light(b, p[5]!, { power: 7, radius: 7 });
  // Sideboard with a big picture.
  const s = new Frame(b, [-9.65, y, -7.9], PI / 2);
  s.set('sideboard', [0, 0, 0.3]);
  F.picture(s, 1.85, 2.2, 1.45, Picture.art3, Mat.Champagne, true);
  F.lampOn(s, 'tablelamp', [-0.95, 0.683, 0.28], Tone.teal, { power: 3 });
  s.set('teapot', [0.1, 0.683, 0.28], 0.4);
  for (let i = 0; i < 3; i++) {
    s.set('saucer', [0.42 + i * 0.2, 0.683, 0.3]);
    s.set('cup', [0.42 + i * 0.2, 0.703, 0.3], i);
  }
  s.set('mantelclock', [-0.4, 0.683, 0.25]);
  s.set('vaseC', [-0.12, 0.683, 0.2]);
  F.plant(new Frame(b, [-8.9, y, -10.3], 0), 'pachira', [0, 0, 0], { pot: Tone.white });
  for (const x of [-7.6, -4.7, -1.8]) for (const z of [-5.2, -10.4]) spot(b, x, Y46 - SLAB, z);
}

export function bedroom(b: Builder): void {
  const y = Y45,
    f = new Frame(b, [-11.15, y, 7.4], -PI / 2);
  b.box([-13.4, y + 0.007, 7.4], [2.1, 0.006, 2.6], Mat.Rug, { tone: Picture.art2, flags: FIX });
  F.bed(f, Tone.ivory, Tone.taupe, [Tone.mocha, Tone.cream, Tone.taupe, Tone.cream]);
  for (const s of [1, -1]) F.nightstand(f.sub([s * 1.75, 0, -0.95]), s > 0 ? 3.4 : 3.4);
  F.books(f, [1.9, 0.467, -0.92], 2, [Tone.navy, Tone.white]);
  f.set('alarmclock', [-1.6, 0.467, -0.84], 0.2);
  f.set('tumbler', [-1.96, 0.467, -0.8]);
  F.picture(new Frame(b, [-9.86, y, 7.4], -PI / 2), 2.25, 2.4, 1.3, Picture.art0, Mat.Champagne);
  f.set('xbench', [0, 0, 1.62], 0, { tone: Tone.taupe });
  // Seating in the curve of the glass.
  const c = new Frame(b, [-17.9, y, 7.6], 0);
  F.roundSofa(new Frame(b, [-17.2, y, 7.0], -2.36 + PI), 4, Tone.white, [Tone.ocean, Tone.sand, Tone.ocean]);
  c.set('lowtable', [1.1, 0, -1.1], 0.6);
  c.set('vaseB', [0.95, 0.392, -1.15]);
  c.set('vaseD', [1.2, 0.392, -0.9], 0);
  F.books(c, [1.25, 0.392, -1.35], 2, [Tone.sand, Tone.charcoal], 0.5);
  c.set('pouf', [2.1, 0, -0.1], 0, { tone: Tone.sand });
  c.set('floorlamp', [-1.9, 0, -1.9], 0, { pattern: Pattern.Lamp });
  light(b, b.e.n - 1, { power: 6, radius: 7, offset: [0, 0.62, 0] });
  F.plant(new Frame(b, [-20.3, y, 0.6], 0), 'strelitzia', [0, 0, 0], { pot: Tone.white });
  F.plant(new Frame(b, [-10.7, y, 10.6], 0), 'snakeplant', [0, 0, 0], { pot: Tone.brass, ps: 0.75 });
  // A place to read with the bay in view.
  b.box([-16.8, y + 0.007, 1.5], [1.9, 0.006, 1.45], Mat.Rug, { tone: Picture.pic6, flags: FIX });
  const n = new Frame(b, [-16.8, y, 1.5], 0);
  for (const q of [1, -1])
    F.seat(
      n.sub([q * 1.15, 0, 0.1], (-q * PI) / 2 + q * 0.35),
      'armchair',
      [0, 0, 0],
      0,
      q > 0 ? Tone.ocean : Tone.rust,
      [0, 0.66, -0.05],
    );
  F.drumTable(n.sub([0, 0, -0.1]), 0.34, 0.46, Mat.Nero);
  const top = F.books(n, [-0.1, 0.462, -0.15], 3, [Tone.rust, Tone.white, Tone.navy], 0.4);
  n.set('sunglasses', [-0.1, top, -0.15], 0.6);
  n.set('mug', [0.17, 0.462, 0.02], 1, { tone: Tone.sand });
  F.arcLamp(n.sub([-1.2, 0, -0.95], 0.5));
  // Chest of drawers under the picture.
  const h = new Frame(b, [-19.9, y, -2.13], 0);
  F.cupboards(h.sub([0, 0, 0.235]), 2, 0.7, 0, 0.7, 0.44, Mat.Walnut, { split: 3 });
  h.box([0, 0.7155, 0.245], [1.44, 0.03, 0.47], Mat.Nero);
  h.set('vaseC', [-0.42, 0.732, 0.24], 0);
  h.set('pebbles', [0.1, 0.732, 0.26], 0.4, { tone: Tone.white });
  // Dressing table on the wall to the bath.
  const d = new Frame(b, [-15.3, y, -2.13], 0);
  F.slabTable(d.sub([0, 0, 0.26]), 1.5, 0.44, 0.76, Mat.Calacatta, Mat.Champagne);
  F.mirror(d, 1.45, 0.9, 1.0);
  d.set('pouf', [0, 0, 0.85], 0, { tone: Tone.blush, scale: 0.85 });
  for (let i = 0; i < 6; i++)
    d.set('perfume', [-0.55 + i * 0.09, 0.761, 0.18 + (i % 2) * 0.09], i, {
      tone: F.pick([Tone.rose, Tone.amber, Tone.aquaGlass, Tone.plum, Tone.clear, Tone.gold], i),
      scale: 1 + (i % 3) * 0.18,
    });
  d.set('shell', [0.35, 0.761, 0.25], 1);
  d.set('orchid', [0.55, 0.761, 0.2], 0, { scale: 0.8 });
  const s = new Frame(b, [-20.1, y, -2.13], 0);
  F.picture(s, 1.6, 0.9, 1.2, Picture.pic2, Mat.Champagne);
  // Ceiling: downlights and a cove around the room.
  for (const [x, z] of [
    [-11.6, 3.9],
    [-14.2, 3.9],
    [-17, 3.5],
    [-19.6, 2],
    [-12.5, 10],
    [-15.3, 9.8],
    [-18.6, 7.4],
    [-12.4, -0.6],
    [-16, -0.6],
  ] as const)
    spot(b, x, Y46 - SLAB, z);
  light(b, spot(b, -15, Y46 - SLAB, 1.8), { power: 7, radius: 7.5, offset: [0, -0.4, 0], color: SOFT });
  cove(b, [-9.95, 11.2], [-9.95, 3.2], Y46 - SLAB);
  for (const [x, z, ox, oz] of [
    [-13.5, 11.15, 0, -1],
    [-17.3, 10.35, 0.5, -0.86],
    [-20.4, 7.2, 0.93, -0.36],
    [-21.1, 3.75, 1, 0],
    [-21.1, -1.6, 1, 0],
  ] as const) {
    b.cloth([x, Y46 - SLAB - 0.03, z], [ox, oz], 1.05, 3.12, Drape.blue, 'curtain');
    b.cloth(
      [x + oz * 1.1 - ox * 0.14, Y46 - SLAB - 0.03, z - ox * 1.1 - oz * 0.14],
      [ox, oz],
      1.1,
      3.12,
      Drape.sheer,
      'curtain',
    );
  }
}

export function bath(b: Builder): void {
  const y = Y45;
  const t = new Frame(b, [-19.0, y, -6.5], 0.9);
  t.set('tub', [0, 0, 0], 0, { tone: Tone.white });
  t.fix('faucet', [0.0, 0.0, -0.73], 0, { scale: 2.6 });
  t.set('towels', [1.35, 0.45, -0.3], 0.2, { tone: Tone.white, scale: 0.85 });
  t.set('pouf', [1.35, 0, -0.3], 0, { tone: Tone.sand, scale: 1.18 });
  t.set('duck', [-0.3, 0.585, 0.0], 0.5);
  F.glowOn(t, 'candle3', [-1.05, 0, 0.45]);
  F.glowOn(t, 'candle3', [-1.2, 0, -0.1], 0, 2);
  // Double vanity.
  const v = new Frame(b, [-15.38, y, -5.2], -PI / 2);
  F.cupboards(v.sub([0, 0, 0.27]), 3, 0.8, 0.34, 0.82, 0.5, Mat.Walnut, { split: 2 });
  for (let i = 0; i < 3; i++) v.box([(i - 1) * 0.8, 0.845, 0.28], [0.799, 0.05, 0.54], Mat.Calacatta);
  for (const s of [1, -1]) {
    v.set('basin', [s * 0.62, 0.871, 0.36], 0, { tone: Tone.white });
    v.fix('faucet', [s * 0.62, 0.87, 0.085], 0, { scale: 0.6 });
    F.mirror(v.sub([s * 0.62, 0, 0.02]), 1.62, 0.86, 1.1);
    v.box([s * 0.62, 2.24, 0.05], [0.7, 0.024, 0.03], Mat.Glow, { flags: FIX, ...lit });
    v.set('soap', [s * 0.62 - 0.32, 0.871, 0.2], 0, { tone: s > 0 ? Tone.sage : Tone.amber });
    v.set('towels', [s * 1.02, 0.871, 0.3], 0, { tone: Tone.white, scale: 0.5 });
  }
  light(b, b.e.n - 4, { power: 6, radius: 6, offset: [-0.35, 0, 0], color: SOFT });
  v.set('orchid', [0, 0.871, 0.25], 0);
  v.set('perfume', [0.12, 0.871, 0.38], 0, { tone: Tone.plum });
  // Shower behind glass.
  const s = new Frame(b, [-16.3, y, -10.4], 0);
  for (const [x, z, w, r] of [
    [0, 1.0, 1.7, 0],
    [-0.87, 0.15, 1.7, PI / 2],
  ] as const) {
    s.sub([x, 0, z], r).box([0, 1.15, 0], [w, 2.28, 0.012], Mat.Crystal, { flags: Flag.Fixture | Flag.Pane, tone: 0 });
    s.sub([x, 0, z], r).box([0, 2.3, 0], [w, 0.03, 0.03], Mat.Champagne, { flags: HANG });
  }
  s.box([0, 0.012, 0.1], [1.66, 0.024, 1.7], Mat.Mosaic);
  s.fix('showerhead', [0.1, 2.35, 0.1], 0, { scale: 1.2 });
  s.rod([0.1, 2.7, 0.1], [0.1, 3.2, 0.1], 0.014, Mat.Champagne, { flags: HANG });
  s.set('soap', [0.6, 0.025, -0.5], 0, { tone: Tone.sky, scale: 1.2 });
  s.set('soap', [0.7, 0.025, -0.4], 0, { tone: Tone.blush, scale: 1.2 });
  const w = new Frame(b, [-20.7, y, -3.1], PI / 2 + 0.2);
  w.set('toilet', [0.1, 0, 0.15], 0);
  w.set('snakeplant', [0.95, 0.35, 0.1], 0);
  F.plant(new Frame(b, [-17.2, y, -3.1], 0), 'monstera', [0, 0, 0], { pot: Tone.white, scale: 0.75, ps: 0.7 });
  b.box([-17.4, y + 0.008, -5.9], [0.75, 0.007, 0.5], Mat.Terry, { tone: Tone.white, flags: FIX });
  for (const [x, z] of [
    [-16.6, -4],
    [-19.4, -4.6],
    [-16.3, -10.2],
  ] as const)
    spot(b, x, Y46 - SLAB, z);
  light(b, spot(b, -18.6, Y46 - SLAB, -7.4), { power: 7, radius: 6.5, offset: [0, -0.4, 0], color: SOFT });
}

export function closet(b: Builder): void {
  const y = Y45;
  // Wardrobes along both walls.
  for (const s of [1, -1]) {
    const f = new Frame(b, [s > 0 ? -9.86 : -15.14, y, -8.4], (-s * PI) / 2).sub([s * 0.55, 0, 0.24]);
    const cols = 5,
      w = 5.0,
      cw = w / cols;
    if (s < 0) {
      // Shoes and bags on lit boards.
      const g = f.sub([1.2, 0, -0.02]),
        ys = F.shelves(g, 3.0, 2.5, 0.4, 6, 3, Mat.Oakwood, { light: true });
      ys.forEach((yy, r) => {
        for (let i = 0; i < 9; i++) {
          const x = -1.33 + i * 0.333;
          if (r > 3 && i % 3 === 1)
            g.set('handbag', [x, yy, 0], 0.1 * i, {
              tone: F.pick([Tone.black, Tone.tan, Tone.red, Tone.blush, Tone.emerald], r * 2 + i),
              scale: 0.85,
            });
          else if (r === 5) {
            if (i % 3 === 0)
              g.set('hat', [x + 0.1, yy, 0], i, {
                tone: F.pick([Tone.sand, Tone.white, Tone.black], i / 3),
                scale: 0.9,
              });
          } else if (r < 4)
            for (const k of [-0.062, 0.062])
              g.set(r < 2 ? 'sneaker' : 'heel', [x + k, yy, 0.02], 0, {
                tone: F.pick(
                  [Tone.white, Tone.red, Tone.navy, Tone.black, Tone.sage, Tone.gold, Tone.blush],
                  r * 3 + i,
                ),
              });
        }
      });
      continue;
    }
    for (let i = 0; i <= cols; i++) f.box([(i - cols / 2) * cw, 1.25, 0], [0.03, 2.5, 0.5], Mat.Walnut);
    for (let i = 0; i < cols; i++) {
      const x = (i + 0.5 - cols / 2) * cw;
      for (const yy of [0.05, 2.05, 2.485]) f.box([x, yy, 0], [cw - 0.031, 0.03, 0.5], Mat.Walnut);
      f.box([x, 1.25, -0.244], [cw - 0.031, 2.4, 0.012], Mat.Walnut);
      f.box([x, 2.03, 0.2], [cw - 0.1, 0.006, 0.014], Mat.Glow, { flags: FIX, ...lit });
      f.rod([x - cw / 2 + 0.014, 1.92, 0], [x + cw / 2 - 0.014, 1.92, 0], 0.012, Mat.Champagne, { flags: HANG });
      for (let k = 0; k < 7; k++)
        b.gen('hanger', f.at(x - 0.36 + k * 0.12, 1.46, 0), {
          rot: f.rot + PI / 2 + ((k * 3) % 5) * 0.03,
          flags: Flag.Fixture,
          tone: F.pick(
            [Tone.white, Tone.navy, Tone.charcoal, Tone.sand, Tone.sky, Tone.wine, Tone.black, Tone.blush, Tone.olive],
            i * 7 + k,
          ),
          scale: 0.92,
        });
      f.set('towels', [x - 0.2, 2.065, 0], 0, {
        tone: F.pick([Tone.white, Tone.sage, Tone.blush, Tone.sky, Tone.sand], i),
        scale: 0.8,
      });
      if (i % 2) f.set('suitcase', [x + 0.2, 0.066, 0.0], PI / 2, { tone: Tone.black, scale: 0.5 });
      else
        for (const e of [-0.1, 0.05, 0.25])
          f.set('sneaker', [x + e, 0.066, 0.05], 0, { tone: F.pick([Tone.white, Tone.orange, Tone.black], i) });
    }
  }
  // Island for watches and jewellery under glass.
  const c = new Frame(b, [-12.5, y, -8.6], 0);
  F.cupboards(c, 2, 0.62, 0.06, 0.82, 1.7, Mat.Walnut, { split: 4 });
  c.box([0, 0.84, 0], [1.26, 0.04, 1.74], Mat.Linen, { tone: Tone.sand });
  for (const s of [1, -1]) {
    c.box([s * 0.62, 0.92, 0], [0.012, 0.12, 1.74], Mat.Crystal);
    c.box([0, 0.92, s * 0.864], [1.226, 0.12, 0.012], Mat.Crystal);
  }
  c.box([0, 0.988, 0], [1.26, 0.014, 1.75], Mat.Crystal);
  for (let i = 0; i < 9; i++)
    c.set(i % 3 ? 'keyscard' : 'sunglasses', [-0.4 + (i % 3) * 0.4, 0.861, -0.6 + ((i / 3) | 0) * 0.55], i, {
      scale: 1.15,
    });
  c.set('orchid', [0.2, 0.996, -0.5]);
  c.set('camera', [-0.3, 0.996, 0.3], 0.5);
  c.set('handbag', [0.25, 0.996, 0.4], 2.6, { tone: Tone.cherry });
  const m = new Frame(b, [-14.6, y, -2.6], 2.8);
  m.body('furniture', () => {
    m.box([0, 1.0, 0], [0.7, 1.96, 0.03], Mat.Walnut);
    m.box([0, 1.0, 0.02], [0.64, 1.9, 0.008], Mat.Steel, { tone: Tone.chrome, pattern: Pattern.Mirror });
    m.box([0, 0.02, 0], [0.7, 0.04, 0.5], Mat.Walnut);
  });
  new Frame(b, [-11, y, -4.2], 0).set('ottoman', [0, 0, 0], 0.3);
  for (const x of [-11.6, -13.6]) for (const z of [-4.4, -10.4]) spot(b, x, Y46 - SLAB, z);
  light(b, spot(b, -12.5, Y46 - SLAB, -7), { power: 9, radius: 7, offset: [0, -0.4, 0], color: SOFT });
}

export function poolHall(b: Builder): void {
  const y = Y45;
  // Luminous ceiling: opal panels in a dark frame above the water.
  for (let i = 0; i < 6; i++)
    for (let k = 0; k < 4; k++) {
      const x = 12.0 + i * 1.5,
        z = -4.7 + k * 1.5,
        e = b.box([x, TOP - 0.05, z], [0.7, 0.03, 0.7], Mat.Glow, {
          flags: HANG,
          pattern: Pattern.Lit,
          tone: Tone.daylight,
        });
      if ((i === 1 || i === 4) && (k === 1 || k === 3))
        light(b, e, { power: 32, radius: 13, offset: [0, -0.7, 0], color: SOFT });
    }
  for (let i = 0; i <= 6; i++)
    b.box([11.25 + i * 1.5, TOP - 0.05, -2.45], [0.03, 0.05, 3.03], Mat.Steel, { flags: HANG, tone: Tone.black });
  for (let k = 0; k <= 4; k++)
    b.box([15.75, TOP - 0.05, -5.45 + k * 1.5], [4.5, 0.045, 0.028], Mat.Steel, { flags: HANG, tone: Tone.black });
  // Trees on the island.
  const s = new Frame(b, [(ISLAND.x0 + ISLAND.x1) / 2, ISLAND.top - 0.06, (ISLAND.z0 + ISLAND.z1) / 2], 0);
  s.body('prop', () => {
    s.set('kentia', [0, 0, 0], 0, { scale: 1.7 });
  });
  for (const [x, z] of [
    [-0.36, 0.4],
    [0.36, -0.42],
    [0.36, 0.42],
    [-0.36, -0.42],
  ] as const)
    s.set('tuft', [x, 0, z], x, { scale: 0.75 });
  // Lounge with a fire bowl under glass and two egg chairs.
  const f = new Frame(b, [16.6, y, 6.9], 0);
  for (let i = 0; i < 4; i++)
    for (let k = 0; k < 3; k++) f.box([(i - 1.5) * 1.3, 0.075, (k - 1) * 1.3], [1.299, 0.15, 1.299], Mat.Calacatta);
  for (const q of [1, -1]) f.box([0, 0.02, q * 1.96], [5.1, 0.02, 0.012], Mat.Glow, { flags: FIX, ...lit });
  f.body('furniture', () => {
    f.cyl([0, 0.31, 0], 0.48, 0.32, Mat.Nero);
    f.cyl([0, 0.485, 0], 0.42, 0.03, Mat.Soil);
  });
  const fire = b.e.n - 1;
  b.lights.push({
    kind: 'gas',
    elem: fire,
    offset: [0, 0.2, 0],
    color: [1, 0.5, 0.2],
    intensity: 9,
    radius: 8,
    flame: 0.34,
  });
  ring(
    4,
    (a) => {
      const g = f.sub([Math.sin(a) * 0.56, 0, Math.cos(a) * 0.56], a);
      g.box([0, 0.42, 0], [1.08, 0.52, 0.012], Mat.Crystal, { flags: Flag.Fixture | Flag.Pane });
    },
    PI / 4,
  );
  for (const q of [1, -1])
    F.seat(f, 'eggchair', [q * -1.7, 0.15, -0.5], q * 1.15, q > 0 ? Tone.ocean : Tone.sand, [0, 0.95, -0.02], {
      tone: Tone.ivory,
      scale: 1.08,
    });
  f.set('sidetable', [0.95, 0.15, 1.3], 0.4);
  f.set('teapot', [0.95, 0.703, 1.3], 0.4);
  f.set('cup', [1.1, 0.703, 1.2]);
  F.glowOn(f, 'lantern', [-2.3, 0.15, 1.6]);
  F.glowOn(f, 'lantern', [-1.95, 0.15, 1.75], 0, 0.4);
  F.glowOn(f, 'lantern', [2.3, 0.15, 1.6]);
  // Loungers on the side of the sea.
  const e = new Frame(b, [15.4, y, -6.7], PI);
  [-2.6, -1.4, 1.2, 2.4].forEach((x, i) =>
    F.sunbed(e.sub([x, 0, i % 2 ? 0.05 : 0], 0), Tone.white, i % 2 ? Tone.aqua : Tone.white),
  );
  e.set('gardentable', [-0.1, 0, -0.3], 0);
  e.set('carafe', [-0.1, 0.732, -0.3], 0, { tone: Tone.aqua });
  e.set('tumbler', [0.08, 0.732, -0.2]);
  e.set('sunglasses', [-0.25, 0.732, -0.15], 1);
  F.glowOn(e, 'lantern', [-3.4, 0, -0.6]);
  F.glowOn(e, 'lantern', [3.3, 0, -0.6]);
  F.plant(new Frame(b, [19.4, y, -7.6], 0), 'kentia', [0, 0, 0], { pot: Tone.white, scale: 1.3, ps: 1.15 });
  F.plant(new Frame(b, [10.75, y, -10.3], 0), 'strelitzia', [0, 0, 0], { pot: Tone.charcoal, scale: 1.25 });
  F.plant(new Frame(b, [10.9, y, 10.4], 0), 'kentia', [0, 0, 0], { pot: Tone.white, scale: 1.1 });
  F.plant(new Frame(b, [20.6, y, 5.6], 0), 'olive', [0, 0, 0], { pot: Tone.charcoal, scale: 1.1 });
  // Towels on a bench, floats and a ball.
  const w = new Frame(b, [9.86, y, -1.7], PI / 2);
  F.slabTable(w.sub([0, 0, 0.3]), 1.8, 0.4, 0.46, Mat.Teak, Mat.Teak);
  for (const x of [-0.6, -0.1, 0.4]) w.set('towels', [x, 0.461, 0.3], 0.05, { tone: x < 0 ? Tone.white : Tone.aqua });
  w.set('beachball', [1.2, 0, 0.5]);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      w.box([(i - 1) * 0.72, 1.75 + (j - 1) * 0.72, 0.012], [0.7, 0.7, 0.02], Mat.Onyx, { flags: HANG, ...lit });
  light(b, b.e.n - 5, { power: 4, radius: 5, offset: [0.4, 0, 0], color: WARM });
  const p = new Frame(b, [0, POOL.level, 0], 0);
  p.set('flamingo', [13.9, -0.08, -2.3], 0.8);
  p.set('float', [16.4, -0.05, -0.3], 0.3, { scale: 0.9 });
  p.set('duck', [12.4, -0.03, -0.6], 2);
  // Lamps below the surface.
  for (const x of [13.2, 18.4]) {
    const k = b.box([x, POOL.floor + 0.012, -1.5], [0.12, 0.012, 0.12], Mat.Glow, {
      flags: FIX,
      pattern: Pattern.Lit,
      tone: Tone.daylight,
    });
    light(b, k, { power: 9, radius: 7, offset: [0, 0.5, 0], color: [0.55, 0.92, 1] });
  }
  const t = b.box([(SPA.x0 + SPA.x1) / 2, Y45 + 0.012, SPA.z0 + 0.7], [0.1, 0.012, 0.1], Mat.Glow, {
    flags: FIX,
    pattern: Pattern.Lit,
    tone: Tone.daylight,
  });
  light(b, t, { power: 5, radius: 4.5, offset: [0, 0.3, 0], color: [0.6, 0.94, 1] });
}
export function rooms45(b: Builder): void {
  const lo = (x: number, z: number): Vec3 => [x, Y45, z];
  b.room('living', lo(-9.7, 0.75), [9.7, TOP, 11.7], 'hall');
  b.room('pool', lo(9.8, -11.7), [21.7, TOP, 11.7], 'chapel');
  b.room('bedroom', lo(-21.7, -2.2), [-9.8, Y46 - SLAB, 11.7], 'chamber');
  b.room('bath', lo(-21.7, -11.7), [-15.3, Y46 - SLAB, -2.3], 'passage');
  b.room('closet', lo(-15.2, -11.7), [-9.8, Y46 - SLAB, -2.3], 'chamber');
  b.room('kitchen', lo(-9.7, -11.7), [9.7, Y46 - SLAB, -3.8], 'chamber');
  b.room('bar', lo(2.8, -3.7), [9.7, Y46 - SLAB, 0.7], 'chamber');
  b.room('foyer', lo(-9.7, -3.8), [-2.8, Y46 - SLAB, 0.75], 'chamber');
}
