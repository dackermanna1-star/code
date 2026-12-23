import { clamp01, smoothstep } from '../shared/vec';

/** Outer faces of the curtain wall. */
export const COURT = { x: 27, z0: -35, z1: 25 } as const;

function lattice(x: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Smooth value noise in [0,1]. */
export function noise2(x: number, z: number): number {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = x - i,
    v = z - j,
    a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v);
  return (
    (lattice(i, j) * (1 - a) + lattice(i + 1, j) * a) * (1 - b) +
    (lattice(i, j + 1) * (1 - a) + lattice(i + 1, j + 1) * a) * b
  );
}
export const fbm2 = (x: number, z: number): number =>
  noise2(x, z) * 0.5 +
  noise2(x * 2.03 + 7, z * 2.03 - 3) * 0.27 +
  noise2(x * 4.1 - 11, z * 4.1 + 5) * 0.15 +
  noise2(x * 8.3 + 2, z * 8.3 + 19) * 0.08;

/** Signed distance-like measure to an axis-aligned rectangle (negative inside). */
const rect = (x: number, z: number, x0: number, x1: number, z0: number, z1: number): number =>
  Math.max(x0 - x, x - x1, z0 - z, z - z1);

/** 1 on the trodden path from the gate to the hall and round the courtyard. */
export function pathMask(x: number, z: number): number {
  const w = (fbm2(x * 0.45, z * 0.45) - 0.5) * 1.6;
  const main = z > -7.5 ? 1 - smoothstep(1.7, 3.1, Math.abs(x - Math.sin(z * 0.16) * 0.5) + w) : 0;
  const cross = 1 - smoothstep(1.1, 2.3, Math.abs(z - 4.2 - Math.sin(x * 0.2) * 0.8) + w + (Math.abs(x) > 21 ? 2 : 0));
  return Math.max(main, x > -23 && x < 21 ? cross * 0.85 : 0);
}

/** Ground height round the castle in metres. Pure function shared by physics, GI and rendering. */
export function castleGround(x: number, z: number): number {
  const out = rect(x, z, -COURT.x, COURT.x, COURT.z0, COURT.z1);
  const n = fbm2(x * 0.11 + 40, z * 0.11 + 17) - 0.5;
  // Level ground under the walls, slightly raised for the keep.
  const keep = Math.min(
    rect(x, z, -17.2, 16.3, -31.4, -18.8),
    rect(x, z, -7.4, 7.4, -31.4, -6.6),
    Math.hypot(x + 17.5, z + 18.5) - 4.3,
  );
  let h =
    0.2 * (1 - smoothstep(0, 1.8, keep)) +
    (out < -2 ? (fbm2(x * 0.5, z * 0.5) - 0.5) * 0.09 * smoothstep(0.4, 2, keep) : 0);
  if (out > 0) {
    const road = z > 20 ? 1 - smoothstep(2.4, 7, Math.abs(x)) : 0;
    const fall = smoothstep(0.5, 17, out) * 3.1 + clamp01((out - 17) / 60) * 5;
    h -= fall * (1 - road * 0.62);
    h += n * 2.6 * smoothstep(3, 22, out) * (1 - road * 0.8);
    // Distant hills close the horizon.
    const d = Math.hypot(x, z + 5);
    h +=
      smoothstep(95, 330, d) *
      (18 + 52 * fbm2(x * 0.0061 + 3, z * 0.0061 + 9)) *
      (0.35 + 0.65 * noise2(x * 0.0041 + 31, z * 0.0041));
  }
  return h;
}

/** Depth of a crater at normalised distance q = d / r from its centre; negative on the raised rim. */
export const craterProfile = (q: number, depth: number): number =>
  q < 1.9 ? depth * (q < 1 ? (1 - q * q) ** 1.4 : 0) - depth * 0.2 * Math.exp(-(((q - 1.12) / 0.26) ** 2)) : 0;
