/**
 * Joggins, c. 318 Ma: the lie of the land. Metres, x east, z south, y = 0 is the water level of channel, pools and bay.
 * Every landform follows docs/research/carboniferous.md §2; the ids in comments (L-…, T-…) are the ones used there.
 */
import { clamp, distToPolyline, fbm2, lerp, noise2, rng, smoothstep } from '../../kit/noise.ts';

export type P2 = [number, number];
const smax = (a: number, b: number, k: number) => { const h = clamp(0.5 + 0.5 * (a - b) / k); return b + (a - b) * h + k * h * (1 - h); };
const smin = (a: number, b: number, k: number) => -smax(-a, -b, k);

/** Catmull-Rom through the points, for rivers and paths without corners */
function curve(p: P2[], n: number, closed = false): P2[] {
  const out: P2[] = [], N = p.length, at = (i: number) => closed ? p[(i + N) % N] : p[clamp(i, 0, N - 1)];
  for (let i = 0; i < (closed ? N : N - 1); i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push([0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)) as P2); }
  out.push(closed ? out[0] : p[N - 1]); return out;
}
/** A function sampled once on a grid and read back bilinearly: keeps the height function cheap. */
class Grid {
  private d: Float32Array; private nx: number; private nz: number;
  constructor(private x0: number, private z0: number, x1: number, z1: number, private st: number, f: (x: number, z: number) => number) { this.nx = Math.round((x1 - x0) / st) + 1; this.nz = Math.round((z1 - z0) / st) + 1; this.d = new Float32Array(this.nx * this.nz); for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) this.d[j * this.nx + i] = f(x0 + i * st, z0 + j * st); }
  at(x: number, z: number) { const u = clamp((x - this.x0) / this.st, 0, this.nx - 1.001), v = clamp((z - this.z0) / this.st, 0, this.nz - 1.001); const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * this.nx + i, d = this.d; return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + this.nx] * (1 - a) + d[k + this.nx + 1] * a) * b; }
  splat(x: number, z: number, r: number, h: number) { const R = Math.ceil(r * 2 / this.st), ci = Math.round((x - this.x0) / this.st), cj = Math.round((z - this.z0) / this.st); for (let j = Math.max(0, cj - R); j <= Math.min(this.nz - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(this.nx - 1, ci + R); i++) { const dx = this.x0 + i * this.st - x, dz = this.z0 + j * this.st - z; this.d[j * this.nx + i] += h * Math.exp(-(dx * dx + dz * dz) / (r * r)); } }
}

/* ------------------------------------------------------------------ L-CH, the distributary channel, flowing north */
export const CHANNEL = curve([[-96, 360], [-62, 250], [-56, 170], [-34, 110], [-24, 70], [-19, 35], [-21, 0], [-25, -30], [-18, -60], [-6, -88], [4, -116], [10, -150]], 7);
const chan = new Grid(-170, -170, 120, 360, 2, (x, z) => { const [d, , ] = distToPolyline(x, z, CHANNEL); let b = 1e9, s = 1; for (let i = 0; i + 1 < CHANNEL.length; i++) { const [ax, az] = CHANNEL[i], [bx, bz] = CHANNEL[i + 1]; const mx = (ax + bx) / 2 - x, mz = (az + bz) / 2 - z, q = mx * mx + mz * mz; if (q < b) { b = q; s = (bx - ax) * (z - az) - (bz - az) * (x - ax) > 0 ? 1 : -1; } } return d * s; });
/** signed distance to the channel's centre line, east positive */
export const channelD = (x: number, z: number) => x < -169 ? -200 : x > 119 || z < -169 ? 200 : chan.at(x, Math.min(z, 359));

/* ------------------------------------------------------------------ the visitor's loop */
export const LOOP: P2[] = [[0, 0], [-4, 16], [-3, 30], [3.5, 33.5], [12, 36], [20, 38.5], [30, 40], [44, 30], [54, 21.5], [62, 22], [70, 26], [77, 38], [80, 50], [86.5, 64], [85, 55], [74, 38], [66, 20], [62, 6], [56, -3], [48, -8], [39, -11.5], [30, -9.2], [26.5, -17], [28.5, -27], [33, -40], [42, -52], [47, -71], [34, -74.5], [20, -75], [8, -57], [-3, -44], [-9, -33], [-6, -18]];
export const PATH = curve(LOOP, 5, true);
const pathG = new Grid(-44, -100, 116, 92, 1, (x, z) => distToPolyline(x, z, PATH)[0]);
export const pathD = (x: number, z: number) => x < -43 || x > 115 || z < -99 || z > 91 ? 50 : pathG.at(x, z);

/* ------------------------------------------------------------------ L-SHORE */
const SHORE: P2[] = [[-4000, -1500], [-1200, -430], [-420, -190], [-160, -120], [-60, -98], [4, -92], [30, -80], [60, -84], [95, -78], [150, -92], [260, -140], [520, -260], [1500, -820], [4000, -2100]];
export function shoreZ(x: number) { let i = 0; while (i < SHORE.length - 2 && SHORE[i + 1][0] < x) i++; const [ax, az] = SHORE[i], [bx, bz] = SHORE[i + 1]; const t = clamp((x - ax) / (bx - ax)); const m0 = i ? (bz - SHORE[i - 1][1]) / (bx - SHORE[i - 1][0]) : (bz - az) / (bx - ax), m1 = i < SHORE.length - 2 ? (SHORE[i + 2][1] - az) / (SHORE[i + 2][0] - ax) : (bz - az) / (bx - ax); const h = bx - ax, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * az + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * bz + (t3 - t2) * h * m1; }

/* ------------------------------------------------------------------ named places */
export const SPLAY = { x: -8, z: 36, ax: 0.966, az: 0.259, len: 62 };
/** dead lycopsids standing in the splay, T-DEAD: x, z, radius at breast height, height above sand */
export const SNAGS: [number, number, number, number][] = [[4.5, 41, 0.22, 4.6], [8.5, 46.5, 0.17, 3.1], [12, 44, 0.3, 0.1], [9, 38.8, 0.25, 6.6], [15.2, 40.2, 0.2, 5.2], [17, 33.4, 0.24, 3.6], [19.5, 45.5, 0.27, 4.4], [14, 50, 0.19, 2.6], [22.5, 41.6, 0.16, 5.8], [25.5, 47.5, 0.23, 3.3], [25, 35, 0.21, 6.9], [20.5, 52, 0.25, 2.5]];
/** burnt snags T-B1…9 */
export const BURNT: [number, number, number, number][] = [[60, 31, 0.24, 6.2], [64.5, 33.5, 0.19, 3.4], [66.5, 20.5, 0.26, 8.8], [72.5, 31, 0.3, 2.2], [74, 23.5, 0.21, 5.4], [69, 35.5, 0.17, 1.5], [78, 29, 0.23, 7.1], [57.5, 26.5, 0.15, 1.9], [76, 17.5, 0.2, 4.1]];
export const DEN = { x: 56, z: 20 };
export const POOL = { x: 36, z: -34, rx: 7.2, rz: 4.7 };
export const WHOLE = { x: 93, z: 74, rx: 3.6, rz: 2.6, y: 1.3 };
export const LOG_A: P2 = [16, -8], LOG_B: P2 = [40, -15];
export const LEAN: [number, number, number, number][] = [[-8, -8, 15, 0.21], [-9, 6, 17.5, 0.24], [-7.2, 18, 13, 0.18]];
export const STIG = { x: 1.5, z: 28.2 };

const el = (x: number, z: number, c: { x: number; z: number; rx: number; rz: number }) => Math.hypot((x - c.x) / c.rx, (z - c.z) / c.rz);
/** Coordinates on the crevasse splay: along its axis from the breach, and across it. */
const splayC = (x: number, z: number): P2 => { const dx = x - SPLAY.x, dz = z - SPLAY.z; return [dx * SPLAY.ax + dz * SPLAY.az, -dx * SPLAY.az + dz * SPLAY.ax]; };
export function splayM(x: number, z: number) { const [a, c] = splayC(x, z); if (a < -6 || a > 72) return 0; const hw = 7 + 18 * smoothstep(2, 34, a) + 2.5 * fbm2(x * 0.11, z * 0.11, 3); return smoothstep(hw, hw - 5, Math.abs(c)) * smoothstep(66 + 5 * noise2(c * 0.2, 3), 54, a) * smoothstep(-3, 4, a); }
/** 1 on the well-drained red ground that rises to the south-east */
export function redM(x: number, z: number) { const zb = 47 + (x < 72 ? (72 - x) * 1.7 : (x - 72) * -0.06) + fbm2(x * 0.06, z * 0.06, 3) * 6; return smoothstep(-5, 5, z - zb); }
export const burntM = (x: number, z: number) => smoothstep(1.12, 0.78, Math.hypot((x - 66) / 17, (z - 26) / 14) + 0.16 * fbm2(x * 0.15, z * 0.15, 3));
/** wet peat forest east of the levee */
export function peatM(x: number, z: number) { return smoothstep(13, 22, x + 2 * noise2(z * 0.12, 1)) * smoothstep(26, 12, z + (x - 60) * 0.1) * smoothstep(8, 18, z - shoreZ(x)) * (1 - redM(x, z)); }
/** lower, deeper back swamp: closes the walkable ground to the east with black water */
export const backM = (x: number, z: number) => Math.max(smoothstep(84, 92, x + 3 * noise2(z * 0.09, 7)) * smoothstep(20, 8, z), smoothstep(100, 110, x) * smoothstep(46, 30, z)) * smoothstep(10, 26, z - shoreZ(x));

/* ------------------------------------------------------------------ tree stations (needed by the ground: roots lift the peat) */
export type Kind = 'lepido' | 'sigil' | 'para' | 'phloios';
export interface Tree { x: number; z: number; r: number; h: number; kind: Kind; age: 'sapling' | 'pole' | 'crown' | 'dead'; lean: number; dir: number; seed: number }
const clear = (x: number, z: number): boolean => pathD(x, z) < 0.95 || Math.abs(channelD(x, z)) < 12 || el(x, z, POOL) < 1.08 || distToPolyline(x, z, [LOG_A, LOG_B])[0] < 1.3 || Math.hypot(x - 41, z + 16) < 3.6 || Math.hypot(x - 5, z + 46) < 9;
function living(x: number, z: number) { const s = z - shoreZ(x); if (s < 20) return 0; const p = Math.max(peatM(x, z), smoothstep(6, 14, x) * smoothstep(-64, -50, z) * smoothstep(20, 4, z)); return p * (1 - splayM(x, z)) * (1 - burntM(x, z)) * (1 - redM(x, z)); }
export const TREES: Tree[] = (() => {
  const r = rng(318), out: Tree[] = []; const cell = 4, hash = new Map<string, Tree[]>(); const near = (x: number, z: number, d: number) => { const i = Math.floor(x / cell), j = Math.floor(z / cell); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const t of hash.get((i + a) + ',' + (j + b)) ?? []) if (Math.hypot(t.x - x, t.z - z) < d) return true; return false; };
  for (let n = 0; n < 9000 && out.length < 330; n++) {
    const x = 7 + r() * 86, z = -64 + r() * 84; const L = living(x, z); if (L < 0.3 || r() > L) continue; const pd = pathD(x, z); if (clear(x, z)) continue; const gap = pd < 4 ? 2.1 + r() * 1.2 : 3.1 + r() * 1.5; if (near(x, z, gap)) continue;
    const a = r(), k = r(); const age = a < 0.2 ? 'sapling' : a < 0.66 ? 'pole' : a < 0.87 ? 'crown' : 'dead'; const kind: Kind = k < 0.35 ? 'lepido' : k < 0.65 ? 'sigil' : k < 0.85 ? 'para' : 'phloios';
    const rad = age === 'sapling' ? 0.055 + r() * 0.06 : age === 'pole' ? 0.105 + r() * 0.085 : age === 'crown' ? 0.15 + r() * 0.1 : 0.11 + r() * 0.1; const h = age === 'sapling' ? 2 + r() * 4 : age === 'pole' ? 6.5 + r() * 9 : age === 'crown' ? 17 + r() * 8 : 1.6 + r() ** 1.6 * 9;
    const t: Tree = { x, z, r: rad, h, kind, age, lean: (r() ** 2) * (age === 'dead' ? 0.14 : 0.055), dir: r() * 6.283, seed: n }; out.push(t); const key = Math.floor(x / cell) + ',' + Math.floor(z / cell); hash.get(key)?.push(t) ?? hash.set(key, [t]);
  }
  return out;
})();
const rootG = new Grid(-2, -72, 96, 26, 0.5, () => 0); for (const t of TREES) rootG.splat(t.x, t.z, 0.55 + t.r * 2.2, 0.09 + t.r * 0.45);

/* ------------------------------------------------------------------ height */
export function H(x: number, z: number): number {
  const cd = channelD(x, z), d = Math.abs(cd), east = cd > 0, sh = z - shoreZ(x);
  // forest floor: hummocks and hollows, about a third of it below the water table
  let y = 0.05 + 0.27 * fbm2(x * 0.2, z * 0.2, 3) + 0.05 * noise2(x * 0.8, z * 0.8);
  if (x > -2 && x < 96 && z > -72 && z < 26) y += rootG.at(x, z);
  if (!east || x > 110) y += 0.12 + 0.25 * noise2(x * 0.03, z * 0.03);
  const back = backM(x, z); y -= back * 0.72;
  const bu = burntM(x, z); if (bu > 0) y = lerp(y, 0.44 + 0.12 * fbm2(x * 0.3, z * 0.3, 3), bu);
  const red = redM(x, z); if (red > 0) { const q = Math.hypot((x - 84) / 27, (z - 66) / 20); let yr = 1.28 + 0.35 * fbm2(x * 0.02, z * 0.02, 3) + 1.05 * smoothstep(1.1, 0.25, q) + 0.06 * fbm2(x * 0.4, z * 0.4, 3); const w = el(x, z, WHOLE); yr = lerp(WHOLE.y - 0.45 * smoothstep(1, 0.35, w), yr, smoothstep(0.96, 1.75, w)); y = lerp(y, yr, red); }
  // levee: front slope to the water, 6 m crest, long back slope
  if (d < 46) {
    const top = (east ? 1.52 : 1.3) * smoothstep(-92, -58, z) * (1 + 0.05 * noise2(x * 0.2, z * 0.2)); const cut = east ? smoothstep(9, 17, z) * smoothstep(64, 54, z) : 0;
    const front = lerp(smoothstep(8.4, 19, d), 0.82 * smoothstep(9.1 + 0.5 * noise2(z * 0.5, 4), 10.3 + 0.6 * noise2(z * 0.6, 8), d) + 0.18 * smoothstep(10, 17, d), cut); let lv = d < 20 ? front * top : top * clamp(1 - (d - 23.5) / 18.5); lv = Math.max(lv, 0);
    const bar = Math.exp(-(((x + 12.6) / 5.2) ** 4)) * smoothstep(-41, -35, z) * smoothstep(-19, -25, z); if (bar > 0 && east) lv = lerp(lv, 0.04 + 0.46 * smoothstep(-17, -8.6, x) + 0.9 * smoothstep(-9.5, -4.5, x), bar);
    y = smax(y, lv, 0.16);
  }
  // crevasse splay and the scoured throat that feeds it
  const [sa, sc] = splayC(x, z); if (sa > -16 && sa < 74) {
    const m = splayM(x, z); if (m > 0) { const ys = lerp(1.32, 0.36, clamp(sa / 60)) + 0.06 * fbm2(x * 0.25, z * 0.25, 3); y = lerp(y, Math.max(y * 0.25 + ys * 0.75, ys), m); }
    const wob = sc + 2.2 * Math.sin(sa * 0.11) * smoothstep(8, 20, sa); const wd = lerp(4.3, 2.2, smoothstep(6, 30, sa)); const th = smoothstep(wd, wd * 0.42, Math.abs(wob)) * smoothstep(52, 26, sa) * smoothstep(-16, -10, sa); if (th > 0) y = lerp(y, Math.min(y, lerp(-0.42, 0.42, smoothstep(3, 24, sa))), th);
    for (const [tx, tz, tr] of SNAGS) { const dx = x - tx, dz = z - tz, q = dx * dx + dz * dz; if (q < 16) { const R = 0.75 + tr * 2.2; y -= (0.24 + tr * 0.9) * Math.exp(-q / (R * R * 0.45)); const l = dx - 1.5; if (l > -1) y += 0.13 * Math.exp(-(dz * dz) / 0.25) * smoothstep(-1, 0.3, l) * smoothstep(2.6, 0.2, l); } }
  }
  // shore: a tidal flat falling 1 in 40, then the bay
  if (sh < 24) { const f = sh > -8 ? sh / 40 + 0.012 * noise2(x * 0.3, z * 0.9) : -0.2 - (-sh - 8) * 0.045; y = lerp(Math.max(f, -3.4), y, smoothstep(9, 21, sh + 2 * noise2(x * 0.1, 5))); }
  // peat pool
  const pl = el(x, z, POOL) + 0.1 * noise2(x * 0.45, z * 0.45); if (pl < 1.3) y = lerp(-0.62, Math.max(y, 0.1), smoothstep(0.62, 1.16, pl));
  // path: a dry line over root hummocks, never a made way
  const pd = pathD(x, z); if (pd < 2.4 && sh > 12 && red < 0.5) { const lo = 0.13 + 0.05 * noise2(x * 0.5, z * 0.5); if (y < lo) y = lerp(y, lo, smoothstep(1.9, 0.8, pd)); }
  // channel bed
  if (d < 12 && z < 360) { const mouth = lerp(3, 1.3, smoothstep(-80, -118, z)); const bed = -mouth * Math.pow(Math.max(0, 1 - (d / 9.2) ** 2), 0.75) + (d > 9.2 ? (d - 9.2) * 0.6 : 0); y = smin(y, bed, 0.06); }
  return y;
}
/** The ground exactly as it is drawn: H sampled on the 75 cm terrain grid, with the same triangles. Everything is placed and walked on this. */
export const GRID = { cx: 38, cz: -4, R: 96, st: 0.75 };
const GN = Math.round(GRID.R * 2 / GRID.st) + 1; let GH: Float32Array = null;
export function G(x: number, z: number): number {
  const u = (x - GRID.cx + GRID.R) / GRID.st, v = (z - GRID.cz + GRID.R) / GRID.st; if (u < 0 || v < 0 || u >= GN - 1 || v >= GN - 1) return H(x, z);
  if (!GH) { GH = new Float32Array(GN * GN); for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) GH[j * GN + i] = H(GRID.cx - GRID.R + i * GRID.st, GRID.cz - GRID.R + j * GRID.st); }
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * GN + i; const h10 = GH[k + 1], h01 = GH[k + GN]; if (a + b < 1) return GH[k] + (h10 - GH[k]) * a + (h01 - GH[k]) * b; const h = GH[k + GN + 1]; return h + (h01 - h) * (1 - a) + (h10 - h) * (1 - b);
}
/** standing water deeper than this stops the visitor */
export const walkable = (x: number, z: number) => G(x, z) > -0.42 && !(WHOLE.y - G(x, z) > 0.3 && el(x, z, WHOLE) < 1);

/* ------------------------------------------------------------------ paint: [peat, sand, clay, mud] and moisture tint */
export function paint(x: number, z: number, y: number, slope: number): [number, number, number, number] {
  const cd = channelD(x, z), d = Math.abs(cd), sh = z - shoreZ(x); const red = redM(x, z), sp = splayM(x, z), pe = Math.max(peatM(x, z), burntM(x, z)); const n = fbm2(x * 0.17, z * 0.17, 3);
  const lev = smoothstep(40, 22, d) * smoothstep(-96, -70, z); const shore = smoothstep(22, 12, sh);
  let peat = 0.9 * (1 - lev * 0.75) + 0.3 * n, sand = 0.15 * lev + 0.15, clay = 0, mud = 0.25 + 0.7 * lev + smoothstep(0.08, -0.05, y) * 0.5;
  if (pe > 0.5) { peat += 0.5; sand = 0; }
  sand += sp * 3.4 * (1 - smoothstep(0.3, 0.75, n + 0.5) * 0.25); peat *= 1 - sp; mud *= 1 - sp * 0.7;
  const bar = Math.exp(-(((x + 13) / 4.5) ** 2)) * smoothstep(-42, -36, z) * smoothstep(-18, -24, z); sand += bar * 3; mud *= 1 - bar * 0.55;
  sand = lerp(sand, 0.75 + n * 0.5, shore); mud = lerp(mud, 0.8 - n * 0.5, shore); peat *= 1 - shore; clay = red * 2.6; peat *= 1 - red; mud *= 1 - red * 0.92; sand *= 1 - red * 0.85;
  if (d < 11) { mud += 2; peat *= 0.2; } mud += smoothstep(0.1, 0.24, slope) * 2.5 * (1 - red);
  return [Math.max(0, peat), Math.max(0, sand), Math.max(0, clay), Math.max(0, mud)];
}
export function tint(x: number, z: number, y: number): [number, number, number] {
  const sh = z - shoreZ(x), red = redM(x, z), bu = burntM(x, z), sp = splayM(x, z); const wy = red > 0.5 && el(x, z, WHOLE) < 2 ? y - WHOLE.y : y; const wet = smoothstep(0.34, 0.0, wy) * (1 - 0.5 * sp); let k = 1.02 - 0.42 * wet; let r = k, g = k * 1.0, b = k * 1.02;
  const film = smoothstep(0.05, 0.4, fbm2(x * 0.24 + 11, z * 0.24, 3)) * (1 - sp) * (1 - red) * smoothstep(8, 20, sh); r *= 1 - 0.3 * film; g *= 1 + 0.02 * film; b *= 1 - 0.38 * film; // algae and liverworts on damp ground
  if (sp > 0) { const q = sp * (1 - wet * 0.6); r *= 1 + 0.72 * q; g *= 1 + 0.7 * q; b *= 1 + 0.66 * q; }
  if (bu > 0) { const ash = smoothstep(0.12, 0.42, fbm2(x * 0.33 + 7, z * 0.33, 3)); const a = lerp(0.42, 1.05, ash); r = lerp(r, a * 1.02, bu * 0.9); g = lerp(g, a * 1.06, bu * 0.9); b = lerp(b, a * 1.12, bu * 0.9); }
  const s = smoothstep(20, 8, sh); if (s > 0) { r = lerp(r, 0.98, s); g = lerp(g, 1.06, s); b = lerp(b, 1.34, s); const w = lerp(1.25, 0.72, smoothstep(0.3, 0.02, y)); r *= lerp(1, w, s); g *= lerp(1, w, s); b *= lerp(1, w, s); }
  if (red > 0) { r = lerp(r, 1.3 * k, red); g = lerp(g, 1.42 * k, red); b = lerp(b, 1.55 * k, red); }
  return [r, g, b];
}
