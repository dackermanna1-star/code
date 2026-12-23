import { Rng } from '../../shared/rng';
import type { V2 } from '../builder';

/**
 * Plan of the town below the tower: Miami Beach on its barrier island, the bay with its garden
 * islands and causeways, and the towers of the mainland. +x is south, +z is west; metres.
 */
export const BEACH = 150,
  DRY = 96,
  WALK = 84,
  AVE_A = 59,
  AVE_B = 169,
  AVE_C = 270,
  SEAWALL = 356,
  STREET = 118,
  SOUTH = 1260,
  NORTH = -6200,
  MAIN = 3300;

export type Style = 'glass' | 'condo' | 'deco' | 'office' | 'villa' | 'ship';
export const STYLES: Style[] = ['glass', 'condo', 'deco', 'office', 'villa', 'ship'];
export interface Block {
  x: number;
  z: number;
  y: number;
  w: number;
  h: number;
  d: number;
  rot: number;
  style: Style;
  tone: [number, number, number];
  seed: number;
}
export interface Isle {
  x: number;
  z: number;
  /** Half length and half width, and direction of the long side from +x. */
  l: number;
  w: number;
  rot: number;
}
export interface Road {
  a: V2;
  b: V2;
  w: number;
  /** Runs over water on piers. */
  bridge?: boolean;
  /** Cars per 100 m. */
  busy: number;
}
export interface Town {
  blocks: Block[];
  isles: Isle[];
  roads: Road[];
  palms: [x: number, z: number, size: number][];
  trees: [x: number, z: number, size: number][];
  shades: [x: number, z: number, hue: number][];
  pools: { x: number; z: number; w: number; d: number; round: boolean }[];
  /** x, z, heading, length, speed */
  boats: [number, number, number, number, number][];
  people: V2[];
}

const WHITE: Block['tone'] = [0.86, 0.85, 0.82];
const PASTEL: Block['tone'][] = [
  [0.87, 0.84, 0.78],
  [0.88, 0.72, 0.63],
  [0.92, 0.83, 0.6],
  [0.63, 0.8, 0.77],
  [0.88, 0.68, 0.68],
  [0.7, 0.79, 0.86],
  [0.9, 0.89, 0.85],
  [0.86, 0.78, 0.7],
];
const GLASS: Block['tone'][] = [
  [0.2, 0.33, 0.4],
  [0.24, 0.36, 0.4],
  [0.16, 0.26, 0.36],
  [0.32, 0.42, 0.46],
  [0.28, 0.3, 0.32],
];

/** Line of the surf, and of the wall towards the bay. */
export const shore = (x: number): number => -BEACH + 7 * Math.sin(x / 310 + 1) + 3 * Math.sin(x / 97);
export const quay = (x: number): number =>
  SEAWALL + 16 * Math.sin(x / 430 + 2) + 9 * Math.sin(x / 171) + (x < -1500 ? (-1500 - x) * 0.09 : 0);

export function town(seed = 305): Town {
  const r = new Rng(seed),
    t: Town = { blocks: [], isles: [], roads: [], palms: [], trees: [], shades: [], pools: [], boats: [], people: [] };
  const put = (o: Partial<Block> & Pick<Block, 'x' | 'z' | 'w' | 'h' | 'd' | 'style'>): void => {
    t.blocks.push({ y: 0, rot: 0, tone: WHITE, seed: r.next(), ...o });
  };
  /** Tower with a podium, a crown and now and then a set-back shaft. */
  const tower = (x: number, z: number, w: number, d: number, h: number, style: Style, rot = 0): void => {
    const tone =
      style === 'glass'
        ? r.pick(GLASS)
        : style === 'condo'
          ? r.pick([WHITE, WHITE, PASTEL[0]!, PASTEL[6]!])
          : r.pick(PASTEL);
    const s = { style, tone, rot, seed: r.next() },
      kind = r.next();
    if (kind < 0.35) {
      put({ x, z, w, d, h: h * 0.72, ...s });
      put({ x, z, y: h * 0.72, w: w * 0.78, d: d * 0.78, h: h * 0.28, ...s });
    } else if (kind < 0.55) {
      const c = Math.cos(rot),
        k = Math.sin(rot),
        o = w * 0.27;
      put({ x: x - c * o, z: z + k * o, w: w * 0.5, d, h, ...s });
      put({ x: x + c * o, z: z - k * o, w: w * 0.5, d: d * 0.86, h: h * 0.86, ...s });
    } else put({ x, z, w, d, h, ...s });
    put({ x, z, y: h, w: w * 0.4, d: d * 0.42, h: 4 + r.next() * 5, style: 'office', tone: [0.7, 0.7, 0.68], rot });
  };

  // ---------------------------------------------------------------- beach front
  for (let k = -50; k <= 10; k++) {
    const x = k * STREET;
    if (x < NORTH || x > SOUTH - 60) continue;
    const near = Math.abs(k);
    if (k === 0) {
      // Garden of our own tower.
      t.pools.push(
        { x: -34, z: -52, w: 22, d: 9, round: true },
        { x: 30, z: -50, w: 30, d: 8, round: false },
        { x: 42, z: 8, w: 9, d: 24, round: false },
      );
      put({ x: 0, z: 0, w: 58, d: 38, h: 5.5, style: 'office', tone: WHITE });
      put({ x: -42, z: 30, w: 20, d: 12, h: 4, style: 'villa', tone: WHITE });
      for (let i = 0; i < 46; i++) {
        const px = r.range(-56, 56),
          pz = r.range(-76, 44);
        if (Math.abs(px) < 33 && Math.abs(pz) < 23) continue;
        t.palms.push([px, pz, r.range(0.8, 1.25)]);
      }
      continue;
    }
    // Neighbours stay low so the sea is seen from every side.
    const h =
      near === 1 ? r.range(18, 34) : near === 2 ? r.range(36, 64) : r.range(45, 150) * (r.next() < 0.3 ? 0.4 : 1);
    if (h < 40) {
      put({ x: x - 12, z: -6, w: 44, d: 22, h, style: 'deco', tone: r.pick(PASTEL) });
      put({ x: x + 22, z: 6, w: 20, d: 60, h: h * 0.7, style: 'deco', tone: r.pick(PASTEL) });
    } else
      tower(
        x + r.range(-14, 14),
        r.range(-22, 14),
        r.range(26, 62),
        r.range(18, 26),
        h,
        r.next() < 0.72 ? 'condo' : 'glass',
      );
    t.pools.push({ x: x + r.range(-20, 20), z: -58, w: r.range(16, 32), d: r.range(7, 12), round: r.next() < 0.5 });
    if (near < 14)
      for (let i = 0; i < 26; i++)
        t.palms.push([x + r.range(-56, 56), r.next() < 0.6 ? r.range(-78, -40) : r.range(26, 46), r.range(0.7, 1.2)]);
  }
  // ---------------------------------------------------------------- blocks behind
  for (let k = -52; k <= 10; k++) {
    const x = (k + 0.5) * STREET;
    if (x < NORTH || x > SOUTH - 90) continue;
    const near = Math.abs(x) < 1500;
    for (const [z0, z1] of [
      [72, 156],
      [182, 258],
    ] as const) {
      const zc = (z0 + z1) / 2,
        d = z1 - z0,
        kind = r.next();
      if (kind < 0.06) {
        // Park
        for (let i = 0; i < 34; i++)
          t.trees.push([x + r.range(-50, 50), zc + r.range(-d / 2, d / 2), r.range(0.8, 1.5)]);
        continue;
      }
      if (kind < 0.2)
        tower(
          x + r.range(-18, 18),
          zc,
          r.range(30, 60),
          r.range(20, 30),
          r.range(28, 74),
          r.pick(['office', 'condo', 'glass'] as const),
        );
      if (!near) {
        for (let i = 0; i < 3; i++)
          put({
            x: x - 34 + i * 34,
            z: zc + r.range(-6, 6),
            w: 26,
            d: d * r.range(0.6, 0.85),
            h: r.range(7, 18),
            style: 'deco',
            tone: r.pick(PASTEL),
          });
        continue;
      }
      if (kind < 0.2) continue;
      for (let i = 0; i < 4; i++)
        for (const s of [-1, 1]) {
          if (r.next() < 0.08) continue;
          const w = r.range(17, 23),
            e = r.range(26, 36),
            px = x - 39 + i * 26,
            pz = zc + s * (d / 4 + 1),
            h = r.pick([7, 7, 10.4, 10.4, 13.7, 17]),
            tone = r.pick(PASTEL);
          if (r.next() < 0.3) {
            // Two wings around a court.
            put({ x: px - w * 0.34, z: pz, w: w * 0.3, d: e, h, style: 'deco', tone });
            put({ x: px + w * 0.34, z: pz, w: w * 0.3, d: e, h, style: 'deco', tone });
            put({ x: px, z: pz + s * e * 0.36, w: w * 0.38, d: e * 0.26, h: h * 0.9, style: 'deco', tone });
            if (r.next() < 0.7) t.pools.push({ x: px, z: pz - s * e * 0.12, w: 4, d: 9, round: false });
          } else {
            put({ x: px, z: pz, w, d: e, h, style: 'deco', tone });
            if (r.next() < 0.35)
              put({ x: px + r.range(-3, 3), z: pz + r.range(-6, 6), y: h, w: 6, d: 7, h: 2.8, style: 'deco', tone });
          }
          if (r.next() < 0.8) t.trees.push([px + r.range(-12, 12), zc + r.range(-4, 4), r.range(0.6, 1.1)]);
        }
    }
    // Bay front: slim towers over gardens and docks.
    const q = quay(x);
    if (r.next() < 0.6)
      tower(
        x + r.range(-12, 12),
        q - 42,
        r.range(24, 48),
        r.range(18, 24),
        r.range(38, 132),
        r.next() < 0.6 ? 'condo' : 'glass',
      );
    else
      for (let i = 0; i < 3; i++)
        put({ x: x - 34 + i * 34, z: q - 34, w: 20, d: 26, h: r.range(7, 14), style: 'villa', tone: r.pick(PASTEL) });
    if (near) {
      t.pools.push({ x: x + r.range(-20, 20), z: q - 14, w: 16, d: 6, round: r.next() < 0.5 });
      for (let i = 0; i < 9; i++) t.palms.push([x + r.range(-56, 56), q - r.range(4, 20), r.range(0.7, 1.1)]);
      for (let i = 0; i < 4; i++)
        t.boats.push([x - 44 + i * 28 + r.range(-3, 3), q + 13, Math.PI / 2, r.range(9, 24), 0]);
    }
  }
  // Point park at the southern end.
  for (let i = 0; i < 90; i++) t.palms.push([r.range(SOUTH - 60, SOUTH + 60), r.range(-60, 300), r.range(0.8, 1.2)]);

  // ---------------------------------------------------------------- streets
  for (const [z, w, busy] of [
    [AVE_A, 17, 2.4],
    [AVE_B, 17, 2],
    [AVE_C, 11, 1],
  ] as const)
    t.roads.push({ a: [NORTH, z], b: [SOUTH, z], w, busy: busy * 0.6 });
  for (let k = -52; k <= 10; k++) {
    const x = (k + 1) * STREET - STREET * 0.0;
    if (x < NORTH || x > SOUTH - 20) continue;
    t.roads.push({ a: [x, AVE_A], b: [x, quay(x) - 6], w: 10, busy: Math.abs(x) < 900 ? 1 : 0.2 });
  }
  for (let x = -1500; x < SOUTH; x += 11.5) {
    if (r.next() < 0.75) t.palms.push([x, AVE_A, r.range(0.8, 1.1)]);
    for (const z of [AVE_A - 11, AVE_A + 11, AVE_B - 11, AVE_B + 11])
      if (r.next() < 0.42) (r.next() < 0.6 ? t.palms : t.trees).push([x + r.range(-3, 3), z, r.range(0.6, 0.95)]);
  }

  // ---------------------------------------------------------------- bay
  const causeways = [430, -1130, -3900];
  causeways.forEach((x, i) =>
    t.roads.push({
      a: [x, quay(x) - 80],
      b: [x + (i === 0 ? 180 : 0), MAIN + 40],
      w: i === 0 ? 30 : 16,
      bridge: true,
      busy: i === 0 ? 5 : 2,
    }),
  );
  t.isles.push(
    { x: 90, z: 1010, l: 330, w: 88, rot: 1.45 },
    { x: 60, z: 1790, l: 420, w: 74, rot: 1.6 },
    { x: -190, z: 1770, l: 400, w: 70, rot: 1.55 },
    { x: 1080, z: 2150, l: 1000, w: 190, rot: 1.6 },
    { x: 1980, z: 260, l: 460, w: 260, rot: 0.3 },
    { x: 2050, z: 1500, l: 620, w: 200, rot: 1.2 },
  );
  for (let i = 0; i < 5; i++) t.isles.push({ x: -1130, z: 790 + i * 500, l: 330, w: 130, rot: 0.05 * (i - 2) });
  for (let i = 0; i < 7; i++)
    t.isles.push({
      x: -2300 - r.next() * 1800,
      z: 1100 + r.next() * 1700,
      l: r.range(60, 160),
      w: r.range(30, 70),
      rot: r.range(0, 3),
    });
  t.isles.forEach((o, n) => {
    const c = Math.cos(o.rot),
      s = Math.sin(o.rot);
    const at = (u: number, v: number): V2 => [o.x + c * u - s * v, o.z + s * u + c * v];
    if (n === 3) {
      // Harbour: sheds, cranes and three cruise liners.
      for (let i = 0; i < 9; i++) {
        const [x, z] = at(-820 + i * 200, 40);
        put({ x, z, w: 150, d: 60, h: 13, style: 'office', tone: [0.8, 0.8, 0.78], rot: -o.rot });
      }
      for (let i = 0; i < 6; i++) {
        const [x, z] = at(-500 + i * 190, 170);
        put({ x, z, w: 9, d: 32, h: 44, style: 'office', tone: [0.75, 0.3, 0.2], rot: -o.rot });
      }
      for (const u of [-690, -300, 120]) {
        const [x, z] = at(u, -222);
        put({ x, z, w: 290, d: 34, h: 17, style: 'ship', tone: WHITE, rot: -o.rot });
        put({ x, z, y: 17, w: 240, d: 30, h: 24, style: 'ship', tone: WHITE, rot: -o.rot });
        put({
          x: x - c * 80,
          z: z - s * 80,
          y: 41,
          w: 22,
          d: 12,
          h: 12,
          style: 'office',
          tone: [0.75, 0.16, 0.13],
          rot: -o.rot,
        });
      }
      return;
    }
    if (n > 10) {
      for (let i = 0; i < o.l * 0.35; i++) {
        const a = r.range(0, Math.PI * 2),
          k = Math.sqrt(r.next()) * 0.85;
        t.trees.push([...at(Math.cos(a) * k * o.l, Math.sin(a) * k * o.w), r.range(1, 1.9)] as [
          number,
          number,
          number,
        ]);
      }
      return;
    }
    // Villas on the water, gardens between them.
    const N = Math.floor(o.l / 17);
    for (let i = 0; i < N; i++)
      for (const side of [-1, 1]) {
        const u = ((i + 0.5) / N - 0.5) * 2 * o.l * 0.9,
          v = side * o.w * 0.62 * Math.sqrt(Math.max(0.1, 1 - (u / o.l) ** 2)),
          [x, z] = at(u, v);
        put({
          x,
          z,
          w: r.range(14, 24),
          d: r.range(11, 18),
          h: r.range(6, 10),
          style: 'villa',
          tone: r.pick(PASTEL),
          rot: -o.rot + r.range(-0.1, 0.1),
        });
        if (r.next() < 0.6) {
          const p = at(u + 4, side * o.w * 0.84 * Math.sqrt(Math.max(0.1, 1 - (u / o.l) ** 2)));
          t.pools.push({ x: p[0], z: p[1], w: 11, d: 6, round: false });
        }
        if (n < 3)
          for (let j = 0; j < 5; j++) {
            const g = at(u + r.range(-16, 16), side * o.w * r.range(0.1, 0.9));
            (r.next() < 0.45 ? t.palms : t.trees).push([g[0], g[1], r.range(0.8, 1.5)]);
          }
      }
  });

  // ---------------------------------------------------------------- mainland
  const hill = (x: number, z: number): number =>
    240 * Math.exp(-(((x - 250) / 520) ** 2) - ((z - 3720) / 430) ** 2) +
    225 * Math.exp(-(((x - 1650) / 480) ** 2) - ((z - 3760) / 420) ** 2) +
    120 * Math.exp(-(((x + 1100) / 900) ** 2) - ((z - 3480) / 190) ** 2);
  for (let x = -4300; x < 3500; x += 92)
    for (let z = MAIN + 60; z < 4700; z += 96) {
      const h = hill(x, z);
      if (h < 12) {
        if (r.next() < 0.32)
          put({
            x: x + r.range(-20, 20),
            z: z + r.range(-20, 20),
            w: r.range(24, 60),
            d: r.range(24, 60),
            h: r.range(7, 24),
            style: r.pick(['deco', 'office'] as const),
            tone: r.pick(PASTEL),
          });
        continue;
      }
      if (r.next() < 0.24) continue;
      const e = Math.max(22, h * r.range(0.35, 1.2));
      tower(
        x + r.range(-12, 12),
        z + r.range(-12, 12),
        r.range(28, 50),
        r.range(26, 42),
        e,
        r.next() < 0.42 ? 'glass' : r.next() < 0.6 ? 'condo' : 'office',
      );
    }

  // ---------------------------------------------------------------- beach life
  for (let x = -620; x < 700; x += 5.2)
    for (let i = 0; i < 4; i++) {
      const club = Math.floor((x + 5000) / 74);
      if ((club * 7) % 5 === 0 || r.next() < 0.16) continue;
      t.shades.push([x + r.range(-0.4, 0.4), shore(x) + 14 + i * 5.6 + r.range(-0.3, 0.3), ((club * 13) % 7) / 7]);
    }
  for (let i = 0; i < 520; i++) {
    const x = r.range(-700, 760);
    t.people.push([x, shore(x) + r.range(-7, 42)]);
  }
  for (const b of [
    [-260, -390, 0.12, 14, 9],
    [340, -610, 3.2, 34, 6],
    [-900, -820, 0.2, 48, 4],
    [120, -260, 3.0, 8, 12],
    [700, -1900, 0.1, 74, 3],
    [-1500, -3100, 3, 120, 4],
    [220, 560, 1.4, 12, 9],
    [-420, 690, 4.4, 22, 5],
    [-640, 1300, 0.6, 10, 10],
    [560, 760, 1.6, 30, 4],
    [-1700, 900, 0.2, 14, 9],
    [310, 1400, 4.5, 18, 6],
    [-60, 470, 0.05, 9, 11],
  ] as const)
    t.boats.push([...b] as [number, number, number, number, number]);
  for (let i = 0; i < 40; i++)
    t.boats.push([r.range(-1500, 900), r.range(420, 1700), r.range(0, 6.28), r.range(8, 16), 0]);
  return t;
}
