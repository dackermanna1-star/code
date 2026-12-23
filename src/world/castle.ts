import { elementCorners, Flag, Pattern, type ElementStore } from '../shared/elements';
import { Mat } from '../shared/materials';
import { axisAngle, qmul, yaw } from '../shared/vec';
import { Builder, type Cut, type Opening, type Round, type V2 } from './builder';
import * as F from './furniture';
import { terrainHeight } from './terrain';
import type { WorldDef } from './types';

const PI = Math.PI;
/** Room in the store for fragments created during play. */
export const ELEMENT_CAP = 32768;
const FLOOR = 0.45;

const CORNERS: { c: V2; roof: boolean }[] = [
  { c: [-26, -34], roof: true },
  { c: [26, -34], roof: true },
  { c: [-26, 24], roof: false },
  { c: [26, 24], roof: false },
];
const TOWER_R = 3.9,
  GATE_R = 3.0,
  WALK = 6.9;
const GATE: V2[] = [
  [-6.2, 24.3],
  [6.2, 24.3],
];
const DONJON: Round = { c: [-17.5, -18.5], r: 4 };

/** The whole castle, deterministic for a seed. */
/** Lift loose things out of the uneven soil, together with whatever is stacked on them. */
function seatOnGround(b: Builder): void {
  const e = b.e,
    c = new Float64Array(24),
    lifted: { x0: number; x1: number; z0: number; z1: number; top: number; up: number }[] = [];
  const boxes = b.groups
    .map((g) => {
      const o = { g, x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9, deep: 0 };
      for (let i = g.first; i < g.first + g.count; i++) {
        elementCorners(e, i, c);
        for (let k = 0; k < 24; k += 3) {
          const x = c[k]!,
            y = c[k + 1]!,
            z = c[k + 2]!;
          o.x0 = Math.min(o.x0, x);
          o.x1 = Math.max(o.x1, x);
          o.y0 = Math.min(o.y0, y);
          o.y1 = Math.max(o.y1, y);
          o.z0 = Math.min(o.z0, z);
          o.z1 = Math.max(o.z1, z);
          o.deep = Math.max(o.deep, terrainHeight(x, z) - y);
        }
      }
      return o;
    })
    .filter((o) => o.g.kind === 'prop' || o.g.kind === 'furniture')
    .sort((p, q) => p.y0 - q.y0);
  for (const o of boxes) {
    let up = o.deep > 0 && o.deep < 0.5 ? o.deep + 0.002 : 0;
    for (const l of lifted)
      if (Math.abs(l.top - o.y0) < 0.12 && l.x0 < o.x1 && l.x1 > o.x0 && l.z0 < o.z1 && l.z1 > o.z0)
        up = Math.max(up, l.up);
    if (!up) continue;
    for (let i = o.g.first; i < o.g.first + o.g.count; i++) e.pos[i * 3 + 1]! += up;
    lifted.push({ x0: o.x0, x1: o.x1, z0: o.z0, z1: o.z1, top: o.y1, up });
  }
}

/** Everything that touches the soil is held up by it. */
function anchorToGround(e: ElementStore): void {
  const c = new Float64Array(24);
  for (let i = 0; i < e.n; i++) {
    if (e.group[i] !== 0) continue;
    elementCorners(e, i, c);
    for (let k = 0; k < 8; k++)
      if (c[k * 3 + 1]! < terrainHeight(c[k * 3]!, c[k * 3 + 2]!) + 0.05) {
        e.flags[i]! |= Flag.Anchor;
        break;
      }
  }
}

export function buildCastle(seed = 1291): WorldDef {
  const b = new Builder(ELEMENT_CAP, seed);
  curtain(b);
  gatehouse(b);
  donjon(b);
  hall(b);
  wing(b);
  chapel(b);
  courtyard(b);
  seatOnGround(b);
  anchorToGround(b.e);
  return {
    store: b.e,
    groups: b.groups,
    lights: b.lights,
    cloths: b.cloths,
    windows: b.windows,
    rooms: b.rooms,
    doors: b.doors,
    holes: b.holes,
    spawn: { pos: [0.4, 0.95, 18.5], yaw: 0 },
  };
}

function curtain(b: Builder): void {
  const X = 26.15,
    Z0 = -34.15,
    Z1 = 24.15,
    y = -0.6,
    h = 7.5,
    t = 1.7;
  const wall = (a: V2, c: V2, A: Round, B: Round): void =>
    b.wall({
      a,
      b: c,
      y,
      h,
      t,
      course: 0.625,
      len: 1.45,
      leaves: 2,
      mat: Mat.Limestone,
      curveA: A,
      curveB: B,
      plain: false,
    });
  const T = (i: number): Round => ({ c: CORNERS[i]!.c, r: TOWER_R }),
    G = (i: number): Round => ({ c: GATE[i]!, r: GATE_R });
  wall([-X, Z0], [X, Z0], T(0), T(1));
  wall([X, Z0], [X, Z1], T(1), T(3));
  wall([-X, Z1], [-X, Z0], T(2), T(0));
  wall([-X, Z1], [GATE[0]![0], Z1], T(2), G(0));
  wall([GATE[1]![0], Z1], [X, Z1], G(1), T(3));
  // Parapets face outwards.
  const R = TOWER_R + 0.02,
    g = GATE[1]![0] + GATE_R;
  b.battlement([-26 + R, Z0], [26 - R, Z0], WALK, -1, t);
  b.battlement([X, -34 + R], [X, 24 - R], WALK, -1, t);
  b.battlement([-X, 24 - R], [-X, -34 + R], WALK, -1, t);
  b.battlement([-26 + R, Z1], [-g, Z1], WALK, 1, t);
  b.battlement([g, Z1], [26 - R, Z1], WALK, 1, t);

  CORNERS.forEach(({ c, roof }, i) => {
    const sx = Math.sign(c[0]),
      sz = c[1] < 0 ? -1 : 1,
      inner = Math.atan2(-sz, -sx),
      alongX = sx > 0 ? PI : 0,
      alongZ = sz > 0 ? -PI / 2 : PI / 2;
    const slit = (a: number, sy: number) => ({ a, y: sy, w: 0.26, h: 1.1 });
    b.ring({
      c,
      r: TOWER_R,
      t: 0.95,
      y,
      h: 11.5,
      course: 0.575,
      openings: [
        { a: inner, y: 0.575, w: 0.95, h: 2.05 },
        { a: alongX, y: 7.475, w: 0.9, h: 2.05 },
        { a: alongZ, y: 7.475, w: 0.9, h: 2.05 },
        slit(inner + PI, 8.6),
        slit(inner + PI * 0.72, 3),
        slit(inner - PI * 0.72, 3),
        slit(inner + PI * 0.75, 8.6),
        slit(inner - PI * 0.75, 8.6),
      ],
    });
    const r = TOWER_R - 0.95;
    b.discDeck(c, r, WALK);
    b.flags(c[0] - r + 0.75, c[0] + r - 0.75, c[1] - r + 0.75, c[1] + r - 0.75, 0.05, { size: 1.0 });
    b.room(`tower${i}`, [c[0] - r, 0, c[1] - r], [c[0] + r, 6.8, c[1] + r], 'tower');
    b.room(`tower${i}u`, [c[0] - r, 6.9, c[1] - r], [c[0] + r, 10.9, c[1] + r], 'tower');
    if (roof) {
      b.coneRoof(c, TOWER_R, 10.9, 6.6);
      F.crate(b, [c[0] + 1.2 * -sx, WALK, c[1] + 1.3 * sz], 0.4);
      b.prop('barrel', c[0] + 1.6 * sx, WALK, c[1] - 0.4 * sz, 1);
    } else {
      // Fighting deck with a cannon, reached by a steep stair.
      b.discDeck(c, r, 10.9, sz > 0 ? PI / 2 : -PI / 2, 1.2);
      b.ringBattlement(c, TOWER_R, 10.9);
      b.timberStairs([c[0] - 1.35, WALK, c[1] - 2.05 * sz], [1, 0], 14, 4 / 14, 0.19, 0.95);
      b.prop('cannon', c[0], 10.9, c[1] + 1.2, 0);
      F.shotTray(b, [c[0] + 1.5, 10.9, c[1] + 0.4]);
      b.prop('barrel', c[0] - 1.5, 10.9, c[1] + 0.2, 0);
      b.beam([c[0], 10.6, c[1] - 0.85 * sz], [c[0], 16.2, c[1] - 0.85 * sz], 0.13, 0.13, Mat.Oak, {
        shape: 'cyl',
        segs: 3,
      });
      b.cloth([c[0], 16.05, c[1] - 0.85 * sz], [0, 1], 2.3, 1.15, 5, 'flag');
      b.cloths[b.cloths.length - 1]!.elem = b.e.n - 1;
    }
    const q: V2 = [-sx, -sz];
    b.torch([c[0] + q[0] * 2.05, 2.2, c[1] + q[1] * -2.05], [q[0] * -0.707, q[1] * 0.707]);
    // Stores on the ground floor.
    for (let k = 0; k < 3; k++) b.prop('barrel', c[0] + sx * (0.3 + k * 0.82), 0.05, c[1] + sz * (2.35 - k * 0.7), k);
    F.crate(b, [c[0] - sx * 1.5, 0.05, c[1] + sz * 1.7], 0.3 + i);
    if (i !== 1) b.gen('sack', [c[0] + sx * 1.9, 0.41, c[1] - sz * 0.6], { rot: i, loose: true });
  });
}

function gatehouse(b: Builder): void {
  const y = -0.6,
    z0 = 22.3,
    z1 = 27.3,
    xw = 2.6,
    t = 1.1,
    H = 12;
  GATE.forEach((c, i) => {
    const s = i ? 1 : -1,
      r = GATE_R - 0.9;
    b.ring({
      c,
      r: GATE_R,
      t: 0.9,
      y,
      h: H,
      course: 12 / 21,
      openings: [
        { a: -PI / 2, y: 0.572, w: 0.9, h: 2.05 },
        { a: s > 0 ? 0 : PI, y: 7.43, w: 0.9, h: 2.05 },
        { a: s > 0 ? PI : 0, y: 7.43, w: 0.9, h: 2.05 },
        { a: PI / 2, y: 3, w: 0.26, h: 1.1 },
        { a: PI / 2 - s * 0.8, y: 8.6, w: 0.26, h: 1.1 },
        { a: PI / 2 + s * 0.5, y: 4.6, w: 0.26, h: 1.1 },
      ],
    });
    b.discDeck(c, r, WALK);
    b.discDeck(c, r, H + y);
    b.flags(c[0] - 1.45, c[0] + 1.45, c[1] - 1.45, c[1] + 1.45, 0.05, { size: 0.95 });
    b.ringBattlement(c, GATE_R, H + y, {
      skip: (a) => Math.abs(Math.atan2(Math.sin(a - (s > 0 ? PI : 0)), Math.cos(a - (s > 0 ? PI : 0)))) < 0.42,
    });
    b.room(`gate${i}`, [c[0] - r, 0, c[1] - r], [c[0] + r, 11, c[1] + r], 'tower');
    b.beam([c[0], H + y - 0.3, c[1]], [c[0], H + y + 4.8, c[1]], 0.12, 0.12, Mat.Oak, { shape: 'cyl', segs: 3 });
    b.cloth([c[0], H + y + 4.65, c[1]], [0, 1], 2.1, 1.05, 5, 'flag');
    b.cloths[b.cloths.length - 1]!.elem = b.e.n - 1;
    // Guard rooms.
    b.prop('barrel', c[0] + s * 1.3, 0.05, c[1] + 0.9, i);
    b.prop('stool', c[0] - s * 0.5, 0.05, c[1] + 0.6, 1);
    F.crate(b, [c[0] - s * 0.9, 0.05, c[1] + 1.25], 0.2, 0.36);
    b.torch([c[0] + s * 2.03, 2.2, c[1]], [-s, 0]);
    b.cloth([c[0], 9.6, c[1] + GATE_R + 0.07], [0, 1], 1.35, 4.6, i, 'banner');
  });
  // Gate block between the towers.
  const arch: Opening = { u: 2.6, y: 0, w: 3.2, h: 2.9, kind: 'round' };
  const win = (u: number, w = 0.55): Opening => ({ u, y: 8.3, w, h: 1.2, kind: 'round' });
  const ends: [number, number] = [t / 2, -t / 2];
  b.wall({
    a: [-xw, z1 - 0.5],
    b: [xw, z1 - 0.5],
    y,
    h: H,
    t: 1,
    course: 0.6,
    openings: [{ ...arch, y: 0.6 }, win(1.3), win(2.6), win(3.9)],
    extA: ends,
    extB: ends,
    quoinA: true,
    quoinB: true,
  });
  b.wall({
    a: [-xw, z0 + 0.5],
    b: [xw, z0 + 0.5],
    y,
    h: H,
    t: 1,
    course: 0.6,
    openings: [{ ...arch, y: 0.6 }, win(1.6), win(3.6)],
    extA: ends,
    extB: ends,
    quoinA: true,
    quoinB: true,
  });
  for (const s of [1, -1])
    b.wall({
      a: [s * xw, z0 + 1],
      b: [s * xw, z1 - 1],
      y,
      h: H,
      t,
      course: 0.6,
      extA: [0, 1],
      extB: [0, 1],
      openings: [{ u: 1.5, y: 7.2, w: 0.95, h: 2, kind: 'rect' }],
    });
  b.vault(-xw + t / 2, xw - t / 2, z0 + 1, z1 - 1, 3.05, 0.4);
  const guard = [-xw + t / 2, xw - t / 2, z0 + 1, z1 - 1] as const;
  b.joists(...guard, WALK - 0.07, 'x', { gap: 1.0 });
  b.boards(...guard, WALK, 'z', { len: 1.6 });
  b.joists(...guard, H + y - 0.07, 'x', { gap: 1.0 });
  b.boards(...guard, H + y, 'z', { len: 1.6 });
  b.battlement([-xw - 0.55, z1 - 0.5], [xw + 0.55, z1 - 0.5], H + y, 1, 1);
  b.battlement([-xw - 0.55, z0 + 0.5], [xw + 0.55, z0 + 0.5], H + y, -1, 1);
  b.room('gateway', [-2.1, 0, z0], [2.1, 5.2, z1], 'passage');
  b.room('guardroom', [-2.1, WALK, z0 + 1], [2.1, 11, z1 - 1], 'chamber');
  // Raised portcullis behind the outer arch.
  const pz = z1 - 1.12;
  for (let i = 0; i < 9; i++)
    b.beam([-1.84 + i * 0.46, 3.0, pz], [-1.84 + i * 0.46, 6.55, pz], 0.09, 0.07, Mat.Oak, {
      segs: 2,
      flags: Flag.NoVoxel,
    });
  for (let i = 0; i < 5; i++)
    b.beam([-2.04, 3.5 + i * 0.7, pz - 0.075], [2.04, 3.5 + i * 0.7, pz - 0.075], 0.06, 0.1, Mat.Iron, {
      segs: 2,
      flags: Flag.NoVoxel,
    });
  // Great oak leaves, standing open against the passage walls.
  for (const s of [1, -1] as const)
    F.plankDoor(b, [s * 1.98, 0.06, z0 + 1.25], [0, 1], 1.95, 2.9, 'gate', s > 0 ? [-1.6, 0.05] : [-0.05, 1.6], [
      -s,
      0,
    ]);
  b.torch([-xw + t / 2 + 0.02, 2.5, 25.55], [1, 0]);
  b.torch([xw - t / 2 - 0.02, 2.5, 25.55], [-1, 0]);
  b.torch([-2.35, 2.7, z1 + 0.02], [0, 1]);
  b.torch([2.35, 2.7, z1 + 0.02], [0, 1]);
  b.cloth([0, 7.4, z1 + 0.09], [0, 1], 1.5, 2.6, 2, 'banner');
  F.table(b, [0, WALK, 24.7], 0, 1.5);
  b.prop('stool', 0.5, WALK, 23.8, 0);
  b.prop('stool', -0.5, WALK, 23.9, 1);
  F.candles(b, [0.2, WALK + 0.78, 24.7], 'candlestick');
  b.prop('gobletA', -0.3, WALK + 0.78, 24.6);
  b.prop('jug', -0.05, WALK + 0.78, 24.9);
  F.weaponRack(b, [0, WALK, z1 - 1.3], PI);
}

function donjon(b: Builder): void {
  const { c } = DONJON,
    y = -0.3,
    deg = PI / 180,
    r = 3.1;
  const slit = (a: number, sy: number) => ({ a: a * deg, y: sy, w: 0.32, h: 1.2 });
  const levels = [FLOOR, 4.2, 7.95, 11.7, 15.45];
  b.ring({
    c,
    r: 4,
    t: 0.9,
    y,
    h: 18,
    course: 0.5,
    len: 1.0,
    mat: Mat.Darkstone,
    openings: [
      { a: -45 * deg, y: 0.5, w: 0.9, h: 2.3 },
      { a: 45 * deg, y: 0.5, w: 1.0, h: 2.3 },
      { a: -45 * deg, y: 4.5, w: 0.9, h: 2.0 },
      { a: -45 * deg, y: 8.25, w: 0.9, h: 2.0 },
      slit(180, 5.4),
      slit(90, 6),
      slit(-170, 9.5),
      slit(20, 9),
      slit(100, 9),
      slit(180, 13.2),
      slit(60, 13),
      slit(-60, 13),
      slit(-120, 13),
      ...[0, 72, 144, 216, 288].map((a) => ({ a: (a + 10) * deg, y: 16, w: 0.62, h: 1.3 })),
    ],
  });
  // Cantilevered steps wind up the wall, half a turn per floor.
  for (let k = 0; k < 4; k++) b.spiral(c, 1.75, r + 0.06, levels[k]!, 15, 0.25, 30, (-60 - 180 * k) * deg, -1, true);
  for (let k = 1; k < 5; k++) b.discDeck(c, r, levels[k]!, (k & 1 ? 36 : -144) * deg, k === 4 ? 1.1 : 0.55);
  b.flags(c[0] - 2.35, c[0] + 2.35, c[1] - 2.35, c[1] + 2.35, FLOOR, { size: 1.15 });
  b.coneRoof(c, 4, 17.7, 7.2, 16);
  b.room('donjon', [c[0] - r, 0, c[1] - r], [c[0] + r, 17.7, c[1] + r], 'tower');
  for (const [a, h] of [
    [-90, 2.4],
    [170, 6.3],
    [90, 10.3],
    [-10, 13.9],
  ] as const) {
    const x = Math.cos(a * deg),
      z = Math.sin(a * deg);
    b.torch([c[0] + x * 3.04, h, c[1] + z * 3.04], [-x, -z]);
  }
  // Treasury at the top.
  const T = levels[4]!;
  b.prop('chest', c[0] - 1.7, T, c[1] - 1.2, 0.9);
  b.prop('chest', c[0] - 0.7, T, c[1] - 2.0, 0.3);
  b.prop('candelabra', c[0] - 0.4, T, c[1] + 0.2, 1);
  b.prop('ewer', c[0] - 1.9, T, c[1] + 0.2, 0);
  b.prop('gobletB', c[0] - 1.5, T, c[1] + 0.5, 0);
  b.prop('lion', c[0] - 1.2, T, c[1] - 0.3, 2);
  b.prop('chest', c[0] + 0.6, 11.7, c[1] + 1.0, 2.2);
  F.crate(b, [c[0] + 1.3, 11.7, c[1] + 1.5], 0.7, 0.36);
  b.prop('barrel', c[0] - 0.9, FLOOR, c[1] + 1.2, 0);
  b.prop('barrel', c[0] - 0.2, FLOOR, c[1] + 1.75, 0);
  b.box([-14.35, FLOOR - 0.125, -15.35], [0.6, 0.125, 0.5], Mat.Slab, { yaw: PI / 4, flags: Flag.Anchor });
  b.box([-13.9, 0.16, -14.9], [0.75, 0.1, 0.4], Mat.Slab, { yaw: PI / 4, flags: Flag.Anchor });
  F.plankDoor(
    b,
    [-15.0 - 0.42, FLOOR + 0.02, -15.75 + 0.42 - 0.3],
    [0.707, -0.707],
    1.08,
    2.2,
    'donjon',
    [-1.7, 0.02],
    [-0.707, -0.707],
  );
}

function hall(b: Builder): void {
  const y = -0.3,
    h = 9.5,
    t = 1,
    pitch = (47 * PI) / 180,
    ext: [number, number] = [0.5, -0.5];
  const lancet = (u: number, sill = 2.8, spring = 5.8, w = 1.3, glass = 1): Opening => ({
    u,
    y: sill,
    w,
    h: spring - sill,
    kind: 'pointed',
    glass,
    mullion: w > 1.1,
  });
  // u runs from the start point: south facade west -> east, sides north -> south.
  b.wall({
    a: [-6.5, -7.5],
    b: [6.5, -7.5],
    y,
    h,
    t,
    gable: { pitch, inset: -0.44 },
    extA: ext,
    extB: ext,
    quoinA: true,
    quoinB: true,
    openings: [
      { u: 6.5, y: 0.5, w: 1.76, h: 2.0, kind: 'round' },
      { u: 6.5, y: 8.0, w: 3.2, kind: 'circle', glass: 0 },
      lancet(2.1, 3.3, 5.6, 0.9, 2),
      lancet(10.9, 3.3, 5.6, 0.9, 3),
    ],
  });
  b.wall({
    a: [-6.5, -30.5],
    b: [6.5, -30.5],
    y,
    h,
    t,
    gable: { pitch, inset: -0.44 },
    extA: ext,
    extB: ext,
    quoinA: true,
    quoinB: true,
    openings: [lancet(4.7, 4.3, 7.3, 1.0, 2), lancet(6.5, 4.3, 7.8, 1.1, 4), lancet(8.3, 4.3, 7.3, 1.0, 3)],
  });
  const side = (z: number): number => z + 30;
  const EXT: [number, number] = [0, 1];
  b.wall({
    a: [-6.5, -30],
    b: [-6.5, -8],
    y,
    h,
    t,
    extA: EXT,
    extB: EXT,
    openings: [
      { u: side(-25), y: 0.5, w: 1.1, h: 2.0, kind: 'round' },
      lancet(side(-9.9)),
      lancet(side(-13.2)),
      lancet(side(-16.5)),
    ],
  });
  b.wall({
    a: [6.5, -30],
    b: [6.5, -8],
    y,
    h,
    t,
    extA: EXT,
    extB: EXT,
    openings: [{ u: side(-25), y: 0.5, w: 1.1, h: 2.0, kind: 'round' }, lancet(side(-9.9)), lancet(side(-13.2))],
  });
  b.gableRoof(0, -31.3, -6.7, 7, 9.2, pitch, { gableT: 1.3, brace: 2.6, trussEvery: 2 });
  b.flags(-6, 6, -30, -8, FLOOR, { size: 1.15 });
  // Door thresholds and steps.
  b.box([0, FLOOR - 0.125, -7.5], [0.875, 0.125, 0.49], Mat.Slab, { flags: Flag.Anchor });
  b.box([0, 0.22, -6.55], [1.9, 0.09, 0.42], Mat.Slab, { flags: Flag.Anchor });
  b.box([0, 0.08, -6.0], [2.4, 0.09, 0.5], Mat.Slab, { flags: Flag.Anchor });
  for (const s of [1, -1]) b.box([s * 6.5, FLOOR - 0.125, -25], [0.49, 0.125, 0.545], Mat.Slab, { flags: Flag.Anchor });
  const leaf = (id: string, s: 1 | -1): void => {
    let g = b.body('door', () => {
      b.prop(id, s * 0.485, FLOOR + 0.01, -8.1, 0);
    });
    b.doors.push({
      group: g.id,
      hinge: [s * 0.965, FLOOR, -8.1],
      min: s > 0 ? -1.9 : 0,
      max: s > 0 ? 0 : 1.9,
      centre: [s * 0.4, 1.5, -8.1],
      name: 'hall',
    });
  };
  leaf('doorL', -1);
  leaf('doorR', 1);
  b.room('hall', [-6, FLOOR, -30], [6, 15, -8], 'hall');

  // Dais with the high table and throne.
  b.flags(-6, 6, -30, -26, FLOOR + 0.3, { size: 1.3, t: 0.3, mat: Mat.Marble });
  b.flags(-6, 6, -26, -25.6, FLOOR + 0.15, { size: 1.5, t: 0.15, mat: Mat.Marble });
  F.chair(b, [0, 0.75, -29.2], 0, true);
  F.chair(b, [-1.35, 0.75, -29.1], 0.1);
  F.chair(b, [1.35, 0.75, -29.1], -0.1);
  F.table(b, [0, 0.75, -27.6], 0, 3.6, 1.0);
  const top = 0.75 + 0.78;
  F.candles(b, [-1.2, top, -27.6], 'candelabra', 0.3);
  F.candles(b, [1.2, top, -27.6], 'candelabra', 1.2);
  for (let i = 0; i < 5; i++) {
    b.prop(i & 1 ? 'gobletA' : 'gobletB', -0.7 + i * 0.36, top, -27.8 + b.rng.jitter(0.08), i);
  }
  b.prop('ewer', 0.35, top, -27.35, 2);
  b.prop('jug', -0.5, top, -27.3, 1);
  for (const s of [1, -1]) {
    F.brazier(b, s * 3.6, 0.75, -27);
    b.prop('statue', s * 4.7, 0.75, -29, -s * 0.4);
  }

  // Long tables down the hall.
  for (const s of [1, -1])
    for (let i = 0; i < 3; i++) {
      const x = s * 2.6,
        z = -22.9 + i * 3.25;
      if (s > 0 && i === 2) continue;
      F.table(b, [x, FLOOR, z], PI / 2, 3.0);
      for (const g of [1, -1])
        F.bench(b, [x + g * 0.82, FLOOR, z + b.rng.jitter(0.06)], PI / 2 + b.rng.jitter(0.03), 2.7);
      const T = FLOOR + 0.78;
      F.candles(b, [x, T, z + b.rng.jitter(0.4)], i & 1 ? 'candleholder' : 'candelabra', 1.2);
      for (let k = 0; k < 5; k++)
        b.prop(
          b.rng.pick(['gobletA', 'gobletB', 'jug', 'vaseB', 'pot', 'gobletA']),
          x + (k & 1 ? 0.33 : -0.33) + b.rng.jitter(0.03),
          T,
          z - 1.2 + k * 0.58,
          b.rng.range(0, 6),
        );
      b.prop('basket', x + 0.16, T, z + 1.27, 0.1);
    }
  F.chandelier(b, [0, 9.2, -24.75], 3.6);
  F.chandelier(b, [0, 9.2, -18.2], 3.6);
  F.chandelier(b, [0, 9.2, -11.6], 2.6);
  F.fireplace(b, [5.98, FLOOR, -19.6], -PI / 2, 2.7, 7.2, 34);
  for (const z of [-12, -18.6, -23, -27.6]) b.torch([-5.98, 3.0, z], [1, 0]);
  for (const z of [-15.6, -22.4, -27.6]) b.torch([5.98, 3.0, z], [-1, 0]);
  // Hangings, arms and pictures.
  b.cloth([-5.93, 7.2, -21.3], [1, 0], 3.2, 3.9, 6, 'tapestry');
  b.cloth([5.93, 7.4, -23.9], [-1, 0], 1.5, 3.4, 1, 'banner');
  b.cloth([-3.9, 7.8, -29.93], [0, 1], 1.7, 5.4, 0, 'banner');
  b.cloth([3.9, 7.8, -29.93], [0, 1], 1.7, 5.4, 1, 'banner');
  for (const [x, z, o, id] of [
    [-5.93, -28.6, 1, 'shield'],
    [5.93, -28.6, -1, 'shield'],
    [5.93, -16.6, -1, 'shield'],
    [-5.95, -14.8, 1, 'shield'],
  ] as const)
    b.prop(id, x, 4.0, z, (o * PI) / 2, { centre: true, loose: false, flags: Flag.Fixture | Flag.Ghost });
  b.cloth([0, FLOOR + 0.03, -17], [0, 1], 2.0, 14, 7, 'rug');
  // Facade banners and torches outside.
  for (const s of [1, -1]) {
    b.cloth([s * 2.65, 6.6, -6.93], [0, 1], 1.1, 4.0, s > 0 ? 1 : 0, 'banner');
    b.torch([s * 1.6, 2.5, -6.98], [0, 1]);
  }

  // Minstrels' gallery over the entrance, on posts and beams.
  const gy = 4.4,
    gz = -11.3;
  for (const x of [-5.75, -2.4, 2.4, 5.75]) {
    b.beam([x, FLOOR, gz], [x, gy - 0.41, gz], 0.24, 0.24, Mat.Oak, { segs: 2 });
    if (Math.abs(x) < 3)
      for (const s of [1, -1]) b.beam([x + s * 0.12, gy - 1.25, gz], [x + s * 0.8, gy - 0.46, gz], 0.14, 0.14, Mat.Oak);
  }
  for (const [p, q] of [
    [-6, -2.4],
    [-2.4, 2.4],
    [2.4, 6],
  ] as const)
    b.beam([p, gy - 0.24, gz], [q, gy - 0.24, gz], 0.24, 0.32, Mat.Oak, { segs: q - p > 4 ? 2 : 1 });
  for (let i = 0; i < 10; i++) {
    const x = -5.7 + i * 1.267;
    b.beam([x, gy - 0.16, gz - 0.12], [x, gy - 0.16, -8], 0.13, 0.18, Mat.Oak);
  }
  const stair: Cut = [4.85, 6, -11.6, -11.0];
  b.boards(-6, 6, gz - 0.14, -8, gy, 'x', { cuts: [stair] });
  b.timberStairs([5.42, FLOOR, -11.45 - 15 * 0.27], [0, 1], 15, (gy - FLOOR) / 15, 0.27, 0.98);
  b.beam([-6, gy + 0.98, gz], [4.8, gy + 0.98, gz], 0.1, 0.08, Mat.Oak, { segs: 4, flags: Flag.NoVoxel });
  b.beam([-6, gy + 0.12, gz], [4.8, gy + 0.12, gz], 0.08, 0.06, Mat.Oak, { segs: 4, flags: Flag.NoVoxel });
  for (let i = 0; i <= 26; i++) {
    const x = -5.95 + i * 0.411,
      post = i % 13 === 0;
    b.beam([x, gy + (post ? 0 : 0.15), gz], [x, gy + 0.94, gz], post ? 0.12 : 0.05, post ? 0.12 : 0.05, Mat.Oak, {
      flags: Flag.NoVoxel,
    });
  }
  F.chair(b, [-2.6, gy, -9.6], PI);
  F.chair(b, [-1.6, gy, -9.5], PI + 0.2);
  F.bench(b, [2.2, gy, -9.5], 0, 2.2);
  b.prop('chest', -4.9, gy, -8.5, 0);
}

function wing(b: Builder): void {
  const y = -0.3,
    h = 8.25,
    t = 1,
    X0 = -16.5,
    Z0 = -30.5,
    Z1 = -19.5,
    ext: [number, number] = [0.5, -0.5];
  const lib = 4.2,
    deck = 7.95,
    bx = -11.6;
  const window = (u: number, sill: number, glass = 1): Opening => ({
    u,
    y: sill,
    w: 0.95,
    h: 1.35,
    kind: 'round',
    glass,
  });
  b.wall({
    a: [X0, Z0],
    b: [-7, Z0],
    y,
    h,
    t,
    extA: ext,
    quoinA: true,
    openings: [window(2, 2, 1), window(7.8, 2, 1), window(1.9, 5.5), window(6.6, 5.5)],
  });
  b.wall({
    a: [X0, Z0 + 0.5],
    b: [X0, Z1],
    y,
    h,
    t,
    extA: [0, 1],
    curveB: DONJON,
    openings: [window(2.4, 2), window(5.6, 2), window(2.4, 5.5), window(5.8, 5.5)],
  });
  b.wall({
    a: [DONJON.c[0], Z1],
    b: [-7, Z1],
    y,
    h,
    t,
    curveA: DONJON,
    openings: [{ u: 8, y: 0.5, w: 1.0, h: 2.0, kind: 'round' }, window(5.4, 1.9), window(5.4, 5.5), window(8.4, 5.5)],
  });
  b.battlement([X0 - 0.5, Z0], [-7.6, Z0], deck, -1, t);
  b.battlement([X0, -23.6], [X0, Z0 + 0.5], deck, -1, t);
  b.battlement([-13.2, Z1], [-7.6, Z1], deck, 1, t);
  const cut: Cut[] = [{ c: DONJON.c, r: 4.0 }];
  b.flags(-16, -7, -30, -20, FLOOR, {
    size: 1.15,
    skip: (x, z) => Math.hypot(x - DONJON.c[0], z - DONJON.c[1]) < 4.45,
  });
  b.box([-9.5, FLOOR - 0.125, Z1], [0.495, 0.125, 0.49], Mat.Slab, { flags: Flag.Anchor });
  b.box([-9.5, 0.2, Z1 + 0.85], [0.8, 0.1, 0.34], Mat.Slab, { flags: Flag.Anchor });
  // Central beam on posts, floors above.
  const floor = (top: number, base: number): void => {
    for (const z of [-27.4, -22.6]) {
      b.beam([bx, base, z], [bx, top - 0.77, z], 0.34, 0.34, Mat.Oak, { segs: 2 });
      for (const s of [1, -1])
        b.beam([bx, top - 1.55, z + s * 0.17], [bx, top - 0.8, z + s * 0.85], 0.18, 0.16, Mat.Oak);
    }
    b.beam([bx, top - 0.56, -30], [bx, top - 0.56, -20], 0.36, 0.42, Mat.Oak, { segs: 4 });
    b.joists(-16, bx, -30, -20, top - 0.07, 'x', { gap: 1.1, cuts: cut });
    b.joists(bx, -7, -30, -20, top - 0.07, 'x', { gap: 1.1 });
    b.boards(-16, -7, -30, -20, top, 'z', { cuts: cut });
  };
  floor(lib, FLOOR);
  floor(deck, lib);
  b.room('kitchen', [-16, FLOOR, -30], [-7, 4.1, -20], 'chamber');
  b.room('chamber', [-16, lib, -30], [-7, 7.8, -25], 'chamber');
  b.room('library', [-16, lib, -25], [-7, 7.8, -20], 'chamber');

  // Timber-framed partition between library and bedchamber.
  const pz = -25,
    pt = deck - 0.77;
  for (const x of [-15.92, -13.8, -9.75, -8.55, -7.09])
    b.beam([x, lib, pz], [x, pt + (Math.abs(x - bx) < 1 ? 0 : 0.42), pz], 0.18, 0.18, Mat.Oak);
  b.beam([bx, lib, pz], [bx, pt, pz], 0.22, 0.22, Mat.Oak);
  b.beam([-9.66, lib + 2.15, pz], [-8.64, lib + 2.15, pz], 0.16, 0.14, Mat.Oak);
  for (const [p, q] of [
    [-15.83, -13.89],
    [-13.71, -11.71],
    [-11.49, -9.84],
    [-8.46, -7.18],
  ] as const)
    for (let i = 0; i < 2; i++) {
      const y0 = lib + 0.01 + i * 1.62,
        y1 = y0 + 1.5;
      b.box([(p + q) / 2, (y0 + y1) / 2, pz], [(q - p) / 2, 0.75, 0.07], Mat.Plaster);
      if (i === 0) b.beam([p, y1 + 0.06, pz], [q, y1 + 0.06, pz], 0.16, 0.12, Mat.Oak);
    }
  F.plankDoor(b, [-9.64, lib + 0.01, -25.0], [1, 0], 0.98, 2.05, 'bedchamber', [-0.02, 1.75], [0, -1]);

  // Kitchen.
  F.fireplace(b, [-9.4, FLOOR, -29.98], 0, 2.5, 3.6, 26);
  b.body('hanging', () => b.gen('cauldron', [-9.4, FLOOR + 0.8, -29.45])).hang = {
    anchor: [-9.4, FLOOR + 1.12, -29.45],
    length: 0.32,
  };
  b.beam([-10.3, FLOOR + 1.12, -29.45], [-8.5, FLOOR + 1.12, -29.45], 0.04, 0.04, Mat.Iron, { flags: Flag.NoVoxel });
  F.table(b, [-9.3, FLOOR, -25.4], 0, 2.6, 1.05);
  F.table(b, [-14.1, FLOOR, -26.2], PI / 2, 2.4, 0.95);
  const kt = FLOOR + 0.78;
  for (const [id, x, z] of [
    ['pot', -10, -25.5],
    ['pan', -9.5, -25.2],
    ['jug', -8.9, -25.6],
    ['vaseB', -8.5, -25.3],
    ['pot', -14.1, -27],
    ['basket', -14, -26.3],
    ['jug', -14.3, -25.6],
    ['gobletB', -8.7, -25.1],
  ] as const)
    b.prop(id, x, kt, z, x * 3);
  F.candles(b, [-9.2, kt, -25.4], 'candleholder', 0.6);
  F.pantry(b, [-15.78, FLOOR, -28.6], PI / 2, 1.9, 2.1);
  F.pantry(b, [-7.23, FLOOR, -22.2], -PI / 2, 1.8, 2.1);
  for (const [x, z, k] of [
    [-13.2, -20.6, 0],
    [-12.4, -20.7, 1],
    [-12.8, -21.45, 2],
    [-7.6, -28.3, 0],
  ] as const)
    b.prop('barrel', x, FLOOR, z, k);
  b.prop('tub', -12.2, FLOOR, -29.3, 0);
  b.prop('bucket', -13, FLOOR, -29.2, 1);
  b.gen('sack', [-15.2, FLOOR + 0.36, -24.3], { rot: 1, loose: true });
  b.gen('sack', [-15.3, FLOOR + 0.36, -23.6], { rot: 1.6, loose: true });
  b.prop('stool', -10.2, FLOOR, -24.3, 0);
  b.prop('stool', -8.6, FLOOR, -24.4, 0.6);
  b.prop('stool', -13.2, FLOOR, -26.6, 1);
  for (let i = 0; i < 4; i++)
    b.prop('pan', -11.46, 2.95, -26.4 + i * 0.42, PI / 2, {
      centre: true,
      loose: false,
      flags: Flag.Fixture | Flag.Ghost,
      quat: qmul(yaw(PI / 2), axisAngle(1, 0, 0, PI / 2)),
    });
  b.torch([-7.02, 2.5, -27.2], [-1, 0]);
  b.torch([-15.98, 2.5, -25.6], [1, 0]);

  // Library.
  for (const [x, z, r, w] of [
    [-14.9, -24.72, 0, 1.55],
    [-12.9, -24.72, 0, 1.7],
    [-7.19, -23.6, -PI / 2, 1.8],
    [-7.19, -21.4, -PI / 2, 1.8],
    [-12.4, -20.18, PI, 1.5],
  ] as const)
    F.bookshelf(b, [x, lib, z], r, w, 2.45);
  F.table(b, [-10.2, lib, -22.3], 0.12, 2.0, 1.0);
  F.chair(b, [-10.4, lib, -21.5], PI + 0.2);
  F.chair(b, [-9.9, lib, -23.2], 0.3);
  const lt = lib + 0.78;
  F.candles(b, [-10.7, lt, -22.3], 'candelabra', 0.4);
  b.prop('bust', -9.5, lt, -22.5, 0.4);
  b.prop('gobletA', -10.2, lt, -22.1, 0);
  for (let i = 0; i < 4; i++)
    b.body('prop', () =>
      b.box([-10.1 + i * 0.04, lt + 0.031 + i * 0.0615, -22.5], [0.16, 0.03, 0.12], Mat.Books, {
        yaw: i * 0.3,
        flags: Flag.NoVoxel,
      }),
    );
  b.cloth([-10.6, lib + 0.03, -22.4], [0, 1], 3.4, 2.4, 8, 'rug');
  b.torch([-15.98, 6.4, -23.3], [1, 0]);
  b.torch([-7.02, 6.5, -22.5], [-1, 0]);

  // Bedchamber.
  b.prop('bed', -14.4, lib, -28.6, 0);
  b.prop('cabinet', -9.4, lib, -29.4, 0);
  b.prop('commode', -15.6, lib, -26.4, PI / 2);
  b.prop('spinningwheel', -12.2, lib, -29.2, 0.5);
  b.prop('chest', -14.4, lib, -27.1, 0);
  b.prop('tub', -12.6, lib, -26.2, 0);
  F.candles(b, [-15.6, lib + 1.222, -26.4], 'candelabra', 1.57);
  F.chair(b, [-11, lib, -28.4], 0.7);
  F.fireplace(b, [-7.02, lib, -27.4], -PI / 2, 1.8, deck - 0.4, 18);
  b.cloth([-12.5, lib + 0.03, -27.6], [0, 1], 2.4, 3.2, 9, 'rug');
  b.prop('portrait', -13, 6.0, -25.13, PI, { centre: true, loose: false, flags: Flag.Fixture | Flag.Ghost });
  b.prop('painting', -14.9, 6.0, -25.11, PI, { centre: true, loose: false, flags: Flag.Fixture | Flag.Ghost });
  b.cloth([-12.1, 7.3, -29.93], [0, 1], 1.7, 1.9, 6, 'tapestry');
  b.torch([-15.98, 6.4, -25.75], [1, 0]);

  // Kitchen chimney on the roof terrace.
  for (let k = 0; k < 6; k++)
    for (const s of [1, -1]) {
      b.box(
        [-9.4 + s * 0.5, deck + 0.25 + k * 0.5, -30.25 + (k & 1 ? 0.12 : -0.12)],
        [0.16, 0.25, 0.36],
        Mat.Limestone,
      );
      b.box(
        [-9.4 + (k & 1 ? 0.0 : 0), deck + 0.25 + k * 0.5, -30.25 + s * 0.42 * (k & 1 ? -1 : 1) * 1],
        [0.335, 0.25, 0.12],
        Mat.Limestone,
      );
    }
  b.box([-9.4, deck + 3.06, -30.25], [0.78, 0.06, 0.66], Mat.Sandstone);
  F.brazier(b, -9.2, deck, -22);
  b.prop('barrel', -8.2, deck, -28.4, 0);
  F.crate(b, [-14.8, deck, -28.8], 0.3);
  F.table(b, [-11.8, deck, -26], 0.3, 1.8);
  b.prop('jug', -11.6, deck + 0.78, -26, 0);
  b.prop('stool', -11.4, deck, -25.1, 0);
}

function chapel(b: Builder): void {
  const y = -0.3,
    h = 8,
    t = 1,
    pitch = (50 * PI) / 180,
    cx = 11.5,
    ext: [number, number] = [0.5, -0.5];
  const lancet = (u: number, glass: number, sill = 2.2, spring = 4.9, w = 1.0): Opening => ({
    u,
    y: sill,
    w,
    h: spring - sill,
    kind: 'pointed',
    glass,
  });
  for (const [z, south] of [
    [-19.5, true],
    [-30.5, false],
  ] as const)
    b.wall({
      a: [7, z],
      b: [15.5, z],
      y,
      h,
      t,
      extB: ext,
      quoinB: true,
      gable: { pitch, inset: 0.06 },
      openings: south
        ? [
            { u: 4.5, y: 0.5, w: 1.2, h: 2.0, kind: 'round' },
            lancet(1.75, 2),
            lancet(7.0, 3),
            { u: 4.5, y: 6.5, w: 2.0, kind: 'circle', glass: 0 },
          ]
        : [lancet(3.1, 3, 3.2, 5.4, 0.9), lancet(4.5, 4, 3.2, 6.2, 1.1), lancet(5.9, 2, 3.2, 5.4, 0.9)],
    });
  b.wall({
    a: [15.5, -30],
    b: [15.5, -20],
    y,
    h,
    t,
    extA: [0, 1],
    extB: [0, 1],
    openings: [lancet(2, 2), lancet(5, 4), lancet(8, 3)],
  });
  // The gables stand on 9 m of wall although the west end is shared with the hall.
  b.gableRoof(cx, -31.25, -18.75, 4.5, 7.7, pitch, {
    gableT: 1.25,
    overW: -0.02,
    trussEvery: 2,
    bay: 1.55,
    brace: 1.5,
  });
  b.flags(7, 15, -30, -20, FLOOR, { size: 1.1, mat: Mat.Marble });
  b.box([11.5, FLOOR - 0.125, -19.5], [0.59, 0.125, 0.49], Mat.Slab, { flags: Flag.Anchor });
  b.box([11.5, 0.2, -18.65], [1.0, 0.1, 0.34], Mat.Slab, { flags: Flag.Anchor });
  b.room('chapel', [7, FLOOR, -30], [15, 12.5, -20], 'chapel');
  // Altar on two steps.
  b.flags(8.6, 14.4, -30, -27.9, FLOOR + 0.2, { size: 1.05, t: 0.2, mat: Mat.Marble });
  for (const s of [1, -1]) b.box([cx + s * 0.72, FLOOR + 0.2 + 0.42, -29], [0.16, 0.42, 0.34], Mat.Marble);
  b.box([cx, FLOOR + 0.2 + 0.42, -29.1], [0.56, 0.42, 0.12], Mat.Marble);
  b.box([cx, FLOOR + 1.12, -29], [1.08, 0.08, 0.46], Mat.Marble);
  const at = FLOOR + 1.2;
  b.gen('cross', [cx, at + 0.5, -29.15], { loose: true });
  F.candles(b, [cx - 0.75, at, -29], 'candelabra');
  F.candles(b, [cx + 0.75, at, -29], 'candelabra');
  b.prop('gobletA', cx + 0.3, at, -28.85);
  b.prop('ewer', cx - 0.32, at, -28.9);
  for (let i = 0; i < 4; i++) for (const s of [1, -1]) F.pew(b, [cx + s * 1.95, FLOOR, -26 + i * 1.35], PI, 2.3);
  b.prop('bust', 8.4, FLOOR + 0.9, -29.4, 0.4);
  b.box([8.4, FLOOR + 0.45, -29.4], [0.22, 0.45, 0.22], Mat.Marble);
  b.prop('statue', 14, FLOOR + 0.2, -29.0, -0.6);
  for (const z of [-22.9, -27.6]) b.torch([7.02, 2.7, z], [1, 0]);
  b.torch([14.98, 2.7, -23.5], [-1, 0]);
  b.cloth([7.07, 6.4, -28.9], [1, 0], 1.1, 3.0, 3, 'banner');
  b.cloth([cx, FLOOR + 0.03, -23.9], [0, 1], 1.3, 7.6, 7, 'rug');
  F.chandelier(b, [cx, 7.7, -24.95], 3.0);
  // Bell cote on the south gable.
  F.plankDoor(b, [cx - 0.72, FLOOR + 0.02, -20.07], [1, 0], 1.44, 2.65, 'chapel', [-0.02, 1.8], [0, -1]);
  F.plankDoor(b, [7.08, FLOOR + 0.02, -25.66], [0, 1], 1.32, 2.62, 'chapel passage', [0, 1.7], [1, 0]);
  F.plankDoor(b, [-7.08, FLOOR + 0.02, -25.66], [0, 1], 1.32, 2.62, 'kitchen passage', [-1.7, 0], [-1, 0]);
  F.plankDoor(b, [-10.12, FLOOR + 0.02, -20.07], [1, 0], 1.24, 2.6, 'kitchen', [-0.02, 1.8], [0, -1]);
}

function courtyard(b: Builder): void {
  // Cantilevered stone stair up the west curtain to the wall walk.
  const n = 25;
  b.wallStairs([-25.3, 0, 11], [0, -1], [1, 0], n, WALK / n, 0.33, 1.35);
  // Lean-to stable and smithy against the east wall.
  const x0 = 20.2,
    x1 = 25.3,
    z0 = -8,
    z1 = 8;
  for (let i = 0; i <= 5; i++) {
    const z = z0 + 0.2 + (i * (z1 - z0 - 0.4)) / 5;
    b.box([x0, 0.12, z], [0.24, 0.2, 0.24], Mat.Sandstone, { flags: Flag.Anchor });
    b.beam([x0, 0.32, z], [x0, 2.72, z], 0.22, 0.22, Mat.Oak, { segs: 2 });
    for (const s of [1, -1])
      if ((i > 0 || s > 0) && (i < 5 || s < 0))
        b.beam([x0, 2.0, z + s * 0.11], [x0, 2.7, z + s * 0.75], 0.13, 0.13, Mat.Oak);
    b.beam([x0, 2.85, z], [x1, 2.85, z], 0.16, 0.18, Mat.Oak, { segs: 2 });
  }
  b.beam([x0, 2.85, z0], [x0, 2.85, z1], 0.2, 0.24, Mat.Oak, { segs: 5 });
  b.beam([x1 - 0.1, 4.55, z0], [x1 - 0.1, 4.55, z1], 0.18, 0.2, Mat.Oak, { segs: 5 });
  b.leanTo(x1 - 0.02, 4.86, x0 - 0.55, 2.86, z0 - 0.3, z1 + 0.3);
  for (const z of [-2.2, 2.6])
    for (let i = 0; i < 4; i++) b.box([23.2, 0.2 + i * 0.42, z], [1.9, 0.19, 0.035], Mat.Plank);
  for (const z of [-2.2, 2.6]) for (const x of [21.35, 25.1]) b.beam([x, 0, z], [x, 1.75, z], 0.13, 0.13, Mat.Oak);
  b.room('stable', [x0, 0, z0], [x1, 4.5, z1], 'chamber');
  // Smithy.
  for (const [x, y, z, hx, hy, hz] of [
    [24.4, 0.4, 6.4, 0.75, 0.4, 0.9],
    [24.4, 0.93, 7.05, 0.75, 0.13, 0.22],
    [24.4, 0.93, 5.75, 0.75, 0.13, 0.22],
    [25.05, 0.93, 6.4, 0.12, 0.13, 0.42],
  ] as const)
    b.box([x, y, z], [hx, hy, hz], Mat.Sandstone);
  const coal = b.box([24.3, 0.86, 6.4], [0.6, 0.06, 0.42], Mat.Log, { flags: Flag.NoVoxel });
  b.lights.push({
    kind: 'forge',
    elem: coal,
    offset: [0, 0.25, 0],
    color: [1, 0.46, 0.17],
    intensity: 16,
    radius: 9,
    flame: 0.36,
  });
  b.cyl([22.4, 0.3, 5.6], 0.27, 0.3, Mat.Log);
  b.gen('anvil', [22.4, 0.77, 5.6], { rot: 0.5, loose: true });
  b.prop('bucket', 23.2, 0, 7.3, 0);
  b.prop('warhammer', 22.4, 0.97, 5.6, 0.4, { centre: true, quat: qmul(yaw(0.7), axisAngle(1, 0, 0, PI / 2)) });
  F.weaponRack(b, [21.6, 0, 7.6], PI);
  b.prop('barrel', 21.2, 0, 3.4, 0);
  b.prop('tub', 23.0, 0, 4.2, 0);
  // Stable: straw, feed and tack.
  for (const [x, y, z, r] of [
    [24.4, 0, -6.8, 0],
    [24.4, 0, -6.2, 0.1],
    [24.3, 0.51, -6.5, 0.05],
    [23.2, 0, -7, 1.4],
    [24.6, 0, -3.1, 0.3],
    [24.5, 0, 0.8, 1.5],
  ] as const)
    F.hayBale(b, [x, y, z], r);
  b.prop('bucket', 22.4, 0, -0.6, 1);
  b.prop('barrel', 21.4, 0, -7.2, 0);
  b.torch([x0 - 0.13, 2.2, 5.0], [-1, 0]);
  b.torch([x0 - 0.13, 2.2, -4.6], [-1, 0]);

  // Well.
  const wc: V2 = [10, 6];
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 9; i++) {
      const a = ((i + (k & 1) / 2) / 9) * 2 * PI;
      b.wedge(
        { c: wc, r: 1.1, t: 0.32, y: -0.05 },
        a,
        a + (2 * PI) / 9,
        k * 0.32,
        (k + 1) * 0.32,
        k === 2 ? Mat.Sandstone : Mat.Darkstone,
      );
    }
  for (const s of [1, -1])
    b.beam([wc[0] + s * 0.95, 0.91, wc[1]], [wc[0] + s * 0.95, 2.55, wc[1]], 0.15, 0.15, Mat.Oak);
  b.beam([wc[0] - 1.05, 1.95, wc[1]], [wc[0] + 1.05, 1.95, wc[1]], 0.12, 0.12, Mat.Oak);
  b.beam([wc[0] - 1.3, 2.62, wc[1]], [wc[0] + 1.3, 2.62, wc[1]], 0.14, 0.14, Mat.Oak);
  for (const s of [1, -1])
    for (let i = 0; i < 3; i++)
      b.box([wc[0] + (i - 1) * 0.86, 2.42, wc[1] + s * 0.47], [0.43, 0.03, 0.62], Mat.Slate, {
        quat: axisAngle(1, 0, 0, s * 0.6),
      });
  b.prop('bucket', wc[0] + 0.1, 0.91, wc[1] + 0.98, 0);
  b.prop('bucket', wc[0] - 1.5, 0, wc[1] + 0.4, 0);

  // Statues on plinths beside the path.
  for (const s of [1, -1]) {
    b.box([s * 4.5, 0.2, -2.6], [0.95, 0.25, 0.95], Mat.Sandstone, { flags: Flag.Anchor });
    b.box([s * 4.5, 0.95, -2.6], [0.78, 0.5, 0.78], Mat.Limestone, { pattern: Pattern.Pair });
    b.box([s * 4.5, 1.53, -2.6], [0.9, 0.08, 0.9], Mat.Sandstone);
    b.prop('statue', s * 4.5, 1.61, -2.6, -s * 0.5);
    F.brazier(b, s * 3.4, 0, 3.4);
  }

  // Market stall.
  const sx = -14,
    sz = 12.5;
  for (const x of [-1.5, 1.5])
    for (const z of [-0.95, 0.95])
      b.beam([sx + x, 0, sz + z], [sx + x, z > 0 ? 2.25 : 2.75, sz + z], 0.1, 0.1, Mat.Oak);
  for (const z of [-0.95, 0.95])
    b.beam([sx - 1.7, z > 0 ? 2.3 : 2.8, sz + z], [sx + 1.7, z > 0 ? 2.3 : 2.8, sz + z], 0.09, 0.1, Mat.Oak);
  b.cloth([sx, 2.9, sz], [0, 1], 3.5, 2.5, 4, 'awning');
  F.table(b, [sx, 0, sz + 0.5], 0, 2.7, 0.9);
  F.crate(b, [sx - 0.8, 0, sz - 0.6], 0.2);
  F.crate(b, [sx + 0.9, 0, sz - 0.5], 0.1, 0.36);
  for (let i = 0; i < 7; i++)
    b.prop(
      b.rng.pick(['jug', 'vaseA', 'vaseB', 'urn', 'basket', 'pot']),
      sx - 1.15 + i * 0.38,
      0.78,
      sz + 0.5 + b.rng.jitter(0.2),
      i,
    );

  // Carts, stores, powder.
  F.cart(b, [12.5, 0, 15], 0.5);
  F.cart(b, [-9.5, 0, 17.2], -1.9, false);
  for (const [x, z, k] of [
    [14.6, 18.4, 0],
    [15.4, 18.9, 1],
    [15.1, 17.9, 2],
    [-19.2, 15.8, 0],
    [-18.4, 16.2, 1],
    [-5.2, -5.6, 1],
    [5.4, -5.7, 0],
    [6.2, -5.9, 2],
  ] as const)
    b.prop('barrel', x, 0, z, k);
  b.prop('barrel', 15.0, 0.885, 18.4, 1);
  for (const [x, y, z, r] of [
    [17, 0, 18.6, 0.2],
    [17.05, 0.797, 18.6, 0.5],
    [18, 0, 18.9, 0.1],
    [-20.4, 0, 14.6, 0.4],
    [-8.2, 0, -5.4, 0.1],
    [9.2, 0, -9.5, 0.3],
    [9.22, 0.797, -9.5, 0.2],
    [10.2, 0, -9.7, 0],
  ] as const)
    F.crate(b, [x, y, z], r);
  for (const [x, z] of [
    [-10.6, -5.9],
    [-10.1, -6.7],
    [9.0, -10.7],
    [16.6, 8.8],
    [16.0, 9.4],
  ] as const)
    powder(b, x, 0, z);
  for (const [x, z, r] of [
    [-18.8, 14.7, 0],
    [18.2, 17.4, 1],
    [-9.0, -6.6, 2],
  ] as const)
    b.gen('sack', [x, 0.36, z], { rot: r, loose: true });
  // Woodpile by the kitchen door.
  const ly =
    0.135 + Math.max(...[-12.9, -12, -11.3].flatMap((x) => [-17.9, -17.4, -16.85].map((z) => terrainHeight(x, z))));
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 7 - r; i++)
      b.body('furniture', () => {
        b.beam(
          [-12.9 + (i + r / 2) * 0.27, ly + r * 0.234, -17.9],
          [-12.9 + (i + r / 2) * 0.27, ly + r * 0.234, -16.85],
          0.265,
          0.265,
          Mat.Log,
          { shape: 'cyl', flags: Flag.NoVoxel },
        );
      });
  for (const x of [-13.09, -11.09])
    for (const z of [-17.65, -17.1]) b.beam([x, 0, z], [x, 1.15, z], 0.09, 0.09, Mat.Oak);
  F.ladder(b, [24.02, 0, -10.6], -PI / 2, 4.2, 0.28);
  F.bench(b, [-3.2, 0.02, -6.4], 0, 1.6);
  b.room('court', [-26, -1, -34], [26, 30, 24], 'court');
}

function powder(b: Builder, x: number, y: number, z: number): void {
  b.prop('barrel', x, y, z, x, { flags: Flag.Explosive });
}
