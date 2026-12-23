import type { Vec3 } from '../../shared/vec';
import type { V2 } from '../builder';

/**
 * Measures of the tower. +z is west: Biscayne Bay, the city and the evening sun.
 * -z is east: the beach and the Atlantic. All heights are tops of floors.
 */
export const Y44 = 1,
  Y45 = 4.5,
  Y46 = 8,
  ROOF = 11.5,
  SLAB = 0.3,
  /** Clear height of a storey. */
  CLEAR = 3.2;
/** Half extents of the glass line, radius of its corners, and depth of the terraces. */
export const GLASS: V2 = [21.75, 11.75],
  CORNER = 8,
  TERRACE = 3.4;
const CX = GLASS[0] - CORNER,
  CZ = GLASS[1] - CORNER;

/** Lines between floor tiles in the straight middle of the plan; walls stand on some of them. */
export const XS = [
  -13.75, -12.4167, -11.0833, -9.75, -8.35, -6.95, -5.55, -4.15, -2.75, -1.375, 0, 1.375, 2.75, 4.15, 5.55, 6.95, 8.35,
  9.75, 11.0833, 12.4167, 13.75,
];
export const ZS = [-3.75, -2.25, -0.75, 0.75, 2.25, 3.75];
export const RINGS = 6,
  FAN = 10;

/** One straight piece of the façade line: end points and outward directions there. */
export interface Seg {
  k: number;
  a: V2;
  b: V2;
  na: V2;
  nb: V2;
  /** Middle, outward normal and length. */
  c: V2;
  n: V2;
  len: number;
  side: 'west' | 'east' | 'north' | 'south' | 'corner';
}
function outline(): Seg[] {
  const p: { at: V2; n: V2; side: Seg['side'] }[] = [];
  const line = (pts: V2[], n: V2, side: Seg['side']): void => {
    for (const at of pts) p.push({ at, n, side });
  };
  const arc = (cx: number, cz: number, a0: number): void => {
    for (let i = 1; i < FAN; i++) {
      const a = a0 - (i / FAN) * (Math.PI / 2),
        n: V2 = [Math.cos(a), Math.sin(a)];
      p.push({ at: [cx + n[0] * CORNER, cz + n[1] * CORNER], n, side: 'corner' });
    }
  };
  const x = XS,
    z = ZS;
  line(
    x.map((v) => [v, GLASS[1]]),
    [0, 1],
    'west',
  );
  arc(CX, CZ, Math.PI / 2);
  line(
    [...z].reverse().map((v) => [GLASS[0], v]),
    [1, 0],
    'south',
  );
  arc(CX, -CZ, 0);
  line(
    [...x].reverse().map((v) => [v, -GLASS[1]]),
    [0, -1],
    'east',
  );
  arc(-CX, -CZ, -Math.PI / 2);
  line(
    z.map((v) => [-GLASS[0], v]),
    [-1, 0],
    'north',
  );
  arc(-CX, CZ, -Math.PI);
  return p.map((q, k) => {
    const r = p[(k + 1) % p.length]!,
      d: V2 = [r.at[0] - q.at[0], r.at[1] - q.at[1]],
      len = Math.hypot(...d);
    return {
      k,
      a: q.at,
      b: r.at,
      na: q.n,
      nb: r.n,
      c: [(q.at[0] + r.at[0]) / 2, (q.at[1] + r.at[1]) / 2],
      n: [-d[1] / len, d[0] / len],
      len,
      side: q.side === r.side ? q.side : 'corner',
    };
  });
}
/** The façade, clockwise seen from above, starting at the north-west end of the west front. */
export const FACADE: readonly Seg[] = outline();

/** Point `d` metres outside the glass line at an end of a piece. */
export const off = (p: V2, n: V2, d: number): V2 => [p[0] + n[0] * d, p[1] + n[1] * d];

/** Distance from the glass line, negative inside. */
export function outside(x: number, z: number): number {
  const dx = Math.abs(x) - CX,
    dz = Math.abs(z) - CZ;
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) - CORNER : Math.max(dx, dz) - CORNER;
}
/** Outer edge of the terraces, for the ground and the storeys below. */
export const EDGE: V2[] = FACADE.map((s) => off(s.a, s.na, TERRACE));
export const CORNERS: readonly V2[] = [
  [CX, CZ],
  [CX, -CZ],
  [-CX, -CZ],
  [-CX, CZ],
];

/** Swimming pool in the southern hall: edges, floor and water level. */
export const POOL = { x0: 11.0833, x1: 20.4167, z0: -3.75, z1: 0.75, floor: 3.1, level: 4.36, wall: 0.16 };
/** Raised hot tub that spills into it. */
export const SPA = { x0: 11.0833, x1: 13.75, z0: 0.75, z1: 3.75, top: 5.15 };
/** Planted island in the water. */
export const ISLAND = { x0: 17.75, x1: 19.0833, z0: -2.25, z1: -0.75, top: 4.62 };

/** Flights of stairs: foot, direction of climb along x, and what they rise through. */
export const STAIRS = {
  living: { x: 5.2, z: 1.45, dir: -1, y: Y45, width: 1.1 },
  roof: { x: -9.1, z: -0.1, dir: 1, y: Y46, width: 1.1 },
  steps: 20,
  run: 0.28,
};

/** Rooms that reach through both storeys. */
export const hollow = (x: number, z: number): boolean =>
  (x > 11.0833 && x < 22) || (Math.abs(x) < 9.75 && z > 2.25) || (x > -0.7 && x < 9.75 && z > 0.75);

export const SPAWN: Vec3 = [-0.6, Y45, 9.6];
