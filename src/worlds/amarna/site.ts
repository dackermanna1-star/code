/**
 * Ground plan, frames and terrain of the Amarna world. All numbers come from docs/research/amarna.md §2.
 *
 * Two rotated local frames hold every measurement, exactly as read from the published plans:
 *   Temple (U, V): origin = west face of the pylon on the axis, U east along the axis (bearing 103.4°), V south.
 *   Estate (a, b): origin = north-west corner of Thutmose's compound, a along the north wall (bearing 109°), b south.
 */
import type { Builder } from '../../kit/Builder.ts';
import { fbm2, noise2, smoothstep, lerp, clamp, inPoly, distToPolyline } from '../../kit/noise.ts';

export const G: [number, number] = [45, -35], TR = 13.4 * Math.PI / 180;
export const E0: [number, number] = [67, 45], ER = 19 * Math.PI / 180;
const ct = Math.cos(TR), st = Math.sin(TR), ce = Math.cos(ER), se = Math.sin(ER);
export const T = (u: number, v: number): [number, number] => [G[0] + u * ct - v * st, G[1] + u * st + v * ct];
export const E = (a: number, b: number): [number, number] => [E0[0] + a * ce - b * se, E0[1] + a * se + b * ce];
export const toT = (x: number, z: number): [number, number] => [(x - G[0]) * ct + (z - G[1]) * st, -(x - G[0]) * st + (z - G[1]) * ct];
export const toE = (x: number, z: number): [number, number] => [(x - E0[0]) * ce + (z - E0[1]) * se, -(x - E0[0]) * se + (z - E0[1]) * ce];
/** run fn in the temple / estate frame */
export const inT = (b: Builder, fn: () => void) => b.at({ x: G[0], z: G[1], ry: -TR }, fn);
export const inE = (b: Builder, fn: () => void) => b.at({ x: E0[0], z: E0[1], ry: -ER }, fn);
/** world direction (rotation.y for things that face local +z) from a yaw given in a frame */
export const ryT = (r: number) => r - TR, ryE = (r: number) => r - ER;

/* ------------------------------------------------------------------ the well of Thutmose's yard (estate frame) */
export const WELL = { a: 33.5, b: 31.9, r: 3.55, depth: 3.2, water: -8 };
/** centre line of the curved stair, top first */
export const WSTAIR: [number, number][] = [[27.35, 39.0], [28.35, 37.9], [29.05, 36.7], [29.5, 35.4], [29.6, 34.1], [29.45, 32.9], [29.55, 31.6], [30.2, 30.55]];
export const wellDist = (a: number, b: number) => Math.min(Math.hypot(a - WELL.a, b - WELL.b) - WELL.r, distToPolyline(a, b, WSTAIR)[0] - 0.68);

/* ------------------------------------------------------------------ terrain */
export const WATER_Y = -2.2;
/** position across the bank: U with the small irregularities of a silt shore */
export const bankU = (x: number, z: number) => { const [u, v] = toT(x, z); return u + noise2(v * 0.018, 3.1) * 2.6 + noise2(v * 0.09, 7.7) * 0.9; };
const mounds: [number, number, number, number][] = [ // x, z, height, radius: rubbish heaps beside walls and on open ground (attested everywhere in the city)
  [...T(-58, 20), 0.7, 7], [...T(-66, -22), 0.9, 9], [...T(-52, -44), 0.6, 6], [...E(-20, 12), 0.55, 3.4], [...E(-9, 33), 0.8, 4.5], [...T(74, 61), 0.45, 2.6], [...T(-20, 112), 0.7, 4], [...E(-15, 62), 0.6, 4], [...T(-40, 88), 0.5, 5], [...E(52, 40), 0.7, 4]] as any;
/** built ground is trodden level; open ground undulates */
const flat = (x: number, z: number) => { const [a, b] = toE(x, z), [u, v] = toT(x, z); const e = Math.max(-6 - a, a - 46, -4 - b, b - 62), t = Math.max(-4 - u, u - 192, Math.abs(v) - 54), g = Math.max(-56 - a, a + 24, -6 - b, b - 46); return smoothstep(0, 9, Math.max(0, Math.min(e, t, g))); };
export function height(x: number, z: number): number {
  const d = Math.hypot(x - 15, z - 15), u = bankU(x, z); let y = 0;
  const open = d < 700 ? flat(x, z) : 1;
  y += open * (fbm2(x * 0.035, z * 0.035, 3) * 0.26 + noise2(x * 0.011 + 5, z * 0.011) * 0.3) + noise2(x * 0.22, z * 0.22) * 0.02;
  for (const m of mounds) { const q = Math.hypot(x - m[0], z - m[1]) / m[3]; if (q < 1) y += m[2] * (1 - q * q) ** 2 * (0.85 + 0.15 * noise2(x * 0.9, z * 0.9)); }
  if (d > 220) y += smoothstep(220, 900, d) * (noise2(x * 0.0045, z * 0.0045) * 1.6 + fbm2(x * 0.016, z * 0.016, 3) * 0.7) + Math.max(0, d - 400) * 0.0042 * smoothstep(-0.2, 0.5, (x - 15) / d);
  // silt foreshore, river bed, far bank, flood plain, western desert edge
  if (u < -62) {
    const k = -u; let r = lerp(0, -0.28, smoothstep(62, 82, k)); r += (-2.35 + 0.28) * clamp((k - 84) / 21); r += -2.3 * smoothstep(105, 124, k) - 3.4 * smoothstep(124, 170, k);
    if (k > 600) r = lerp(r, -0.7 - 1.3 * smoothstep(790, 750, k), smoothstep(735, 785, k)) + smoothstep(3600, 4600, k) * (14 + 14 * fbm2(x * 0.0016, z * 0.0016, 4));
    y = r + y * (1 - smoothstep(66, 84, k)) + (k > 780 ? noise2(x * 0.02, z * 0.02) * 0.25 : 0) + (k > 84 && k < 110 ? noise2(x * 0.5, z * 0.5) * 0.05 : 0);
  }
  if (d < 140) {
    const [a, b] = toE(x, z); const h = Math.hypot(a - 7.5, b - 68.2); y -= 1.35 * smoothstep(5.8, 2.2, h); // old public well or pit, silted (unexcavated)
    const w = wellDist(a, b); if (w < 2) y = lerp(y, -9.2, smoothstep(1.9, 0.5, w)); // room for the built well; its rim slab covers the edge
    const pit = Math.hypot(a - 26, b - 44.3); y -= 1.05 * smoothstep(1.9, 0.9, pit);
  }
  return y;
}

/* ------------------------------------------------------------------ where the visitor can go */
export function inside(x: number, z: number) {
  const [u, v] = toT(x, z), [a, b] = toE(x, z);
  if (bankU(x, z) < -103.6) return u < -101 && u > -109 && v > 5.2 && v < 10.8; // landing stage
  if (v < -80 || v > 152) return false;
  if (u < 1.2) return true;
  if (Math.abs(v) < 52) return u < 72;                   // temple: first court and second gateway
  if (v < 0) return u < 46;                              // street north of the temple
  return u < 101 && !(a > 46.5 && b > 3);
}
export const nearPoly = (x: number, z: number, p: [number, number][]) => inPoly(x, z, p);

/* ------------------------------------------------------------------ paint */
export function paint(x: number, z: number, y: number, slope: number): [number, number, number, number] {
  const [u, v] = toT(x, z), [a, b] = toE(x, z), ub = bankU(x, z), d = Math.hypot(x - 15, z - 15); const n = fbm2(x * 0.06, z * 0.06, 3), n2 = noise2(x * 0.4, z * 0.4);
  const silt = smoothstep(-76 + n * 9, -86 + n * 6, ub) * (ub < -3500 ? 0 : 1);
  let walked = 0; // trodden ground: streets, courts, yards
  const inYard = a > -5 && a < 45 && b > -2 && b < 62, court = u > 0 && u < 74 && Math.abs(v) < 52; if (inYard) walked = 0.95; if (court) walked = 0.75 - 0.3 * smoothstep(20, 40, Math.abs(v));
  walked = Math.max(walked, 0.95 * smoothstep(11, 4, Math.abs(v - 62.5)) * (u > -18 && u < 130 ? 1 : 0), 0.6 * smoothstep(14, 5, Math.abs(u + 28 + n * 4)), 0.8 * smoothstep(6, 2, Math.abs(a + 13 + n * 2)) * (b > -6 && b < 70 ? 1 : 0), 0.7 * smoothstep(4.5, 1.5, Math.abs(v - 9 - n * 3)) * (u < 0 && u > -90 ? 1 : 0), 0.7 * smoothstep(5, 2, Math.abs(b - 62)) * (a > -40 && a < 48 ? 1 : 0));
  walked *= 1 - silt; const far = smoothstep(150, 420, d); const grav = (0.34 + n * 0.75 + n2 * 0.1) * (1 - walked * 0.85) + far * 0.5;
  return [Math.max(0, walked + n2 * 0.08) + 0.02, Math.max(0.03, (1 - walked) * (0.72 - n * 0.5) * (1 - far * 0.5)) * (1 - silt), Math.max(0, grav) * (1 - silt), silt * 1.6 + smoothstep(0.25, 0.5, slope) * 0.2];
}
export function tint(x: number, z: number, y: number): [number, number, number] {
  const ub = bankU(x, z), d = Math.hypot(x - 15, z - 15); let m = 1 + fbm2(x * 0.02 + 9, z * 0.02, 3) * 0.16; let r = m, g = m, b = m;
  if (ub < -84) { const wet = smoothstep(-90, -103, ub); const k = 1 - 0.5 * wet; r *= k; g *= k; b *= k * (1 + 0.06 * wet); const line = Math.max(0, Math.sin(ub * 2.1 + noise2(x * 0.05, z * 0.05) * 2)) * smoothstep(-86, -92, ub) * smoothstep(-102, -98, ub); r *= 1 - line * 0.1; g *= 1 - line * 0.1; b *= 1 - line * 0.1; }
  if (ub < -740 && ub > -3700) { const gr = smoothstep(-745, -775, ub) * (0.55 + 0.45 * smoothstep(-0.3, 0.35, fbm2(x * 0.006, z * 0.012, 3))); r *= 1 - 0.55 * gr; g *= 1 - 0.2 * gr; b *= 1 - 0.6 * gr; }
  if (d > 1500 && ub > -700) { const k = 1 + 0.06 * smoothstep(1500, 4000, d); r *= k; g *= k; b *= k; }
  return [r, g, b];
}
