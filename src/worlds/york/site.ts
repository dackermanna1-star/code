/**
 * Site plan of Goodramgate, June 1396. Local frame: origin = arrival in Monkgate, x east, z south, metres.
 * Street lines come from the modern map (the medieval lines survive), building sizes from RCHME York II and V.
 * 59 m of street are cut out south of College Street; see docs/research/york.md §2.1.
 */
import { clamp, distToPolyline, fbm2, inPoly, smoothstep } from '../../kit/noise.ts';

export type P2 = [number, number];
export const RAD = Math.PI / 180;

/* ------------------------------------------------------------------ lines */
export const MONKGATE: P2[] = [[-32.6, 41.3], [-21.2, 23], [-14, 13.5], [-4, 3], [0, 0], [10.6, -8.7], [30.6, -24.3], [65.8, -46.5], [109, -80], [146, -112], [204, -164], [262, -214]];
export const GOOSE_LANE: P2[] = [[-4, 3], [-23, -12], [-65, -42], [-124, -98], [-198, -167]];
export const BARKERGATE: P2[] = [[-4, 3], [8, 12], [24, 27], [55, 57], [92, 92], [130, 124]];
export const GOODRAMGATE: P2[] = [[-32.6, 41.3], [-34.2, 49], [-35.8, 57.5], [-39.9, 64.7], [-46, 75.7], [-46.9, 79.6], [-51.5, 88.7], [-61.6, 100.9], [-72.6, 108.8], [-86.5, 117.2], [-98, 123.7], [-103.4, 127.2], [-104.8, 135.9], [-108.9, 159.8], [-111, 181.9], [-115.1, 199.9], [-126, 221], [-144.3, 245.4]];
export const ALDWARK: P2[] = [[-46.9, 79.6], [-41.7, 84], [-23, 100], [-10, 113], [17, 168]];
export const OGLEFORTH: P2[] = [[-46.9, 79.6], [-55, 76], [-72, 63], [-109, 33]];
export const COLLEGE_ST: P2[] = [[-103.9, 125.4], [-117.8, 119.4], [-127.5, 103.5], [-146, 93]];
export const BEDERN_LANE: P2[] = [[-81.2, 114], [-77.8, 119.7], [-75.6, 124.2], [-71.9, 133.1], [-64.5, 139.2], [-51.5, 146.5]];
export const BAKERS_LANE: P2[] = [[-108, 185], [-70, 185]];
/** Foss, upstream to the city's fish-pond marsh */
export const FOSS: P2[] = [[-120, -520], [20, -410], [120, -290], [204, -164], [236, -90], [228, 10], [196, 120], [170, 230], [150, 420]];
/** city wall, from the Bar to the north angle and to Layerthorpe */
export const WALL_NW: P2[] = [[-33, 34.5], [-35.6, 29.6], [-42.6, 22.6], [-59, 6.5], [-76.5, -10], [-93, -24], [-120, -50], [-139, -67], [-170.6, -95], [-190, -112], [-264, -170]];
export const WALL_SE: P2[] = [[-26.2, 38.3], [-18.9, 39.5], [-11.5, 44.6], [-7.3, 50.1], [5.4, 62.8], [19, 74.4], [51.6, 105.5], [85, 132], [130, 172]];
export const WALL_LINE: P2[] = [...[...WALL_NW].reverse(), ...WALL_SE];

/* ------------------------------------------------------------------ Monk Bar frame: +Z = outward (azimuth 32°), +X = north-west */
export const BAR = { x: -30.73, z: 38.22, ry: 148 * RAD };
const bs = Math.sin(BAR.ry), bc = Math.cos(BAR.ry);
export const toBar = (x: number, z: number): P2 => { const dx = x - BAR.x, dz = z - BAR.z; return [dx * bc - dz * bs, dx * bs + dz * bc]; };
export const fromBar = (X: number, Z: number): P2 => [BAR.x + X * bc + Z * bs, BAR.z - X * bs + Z * bc];

/* ------------------------------------------------------------------ churchyard of Holy Trinity */
export const CHURCHYARD: P2[] = [[-121.3, 160.5], [-123.2, 200], [-130, 208], [-151, 204], [-158, 176], [-155, 152], [-138, 146.5], [-118, 150.5], [-118, 158]];
export const CHURCH = { x: -138.8, z: 164.1, /** long axis points to azimuth 32° (liturgical east) */ az: 32 * RAD };

/* ------------------------------------------------------------------ terrain */
/** distance fields are sampled once on a 2 m grid: the terrain asks for them several hundred thousand times */
function gridded(f: (x: number, z: number) => number, x0: number, z0: number, x1: number, z1: number, step = 2) { const nx = Math.ceil((x1 - x0) / step) + 1, nz = Math.ceil((z1 - z0) / step) + 1; let g: Float32Array = null; return (x: number, z: number) => { const u = (x - x0) / step, v = (z - z0) / step; const i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= nx - 1 || j >= nz - 1) return f(x, z); if (!g) { g = new Float32Array(nx * nz); for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) g[b * nx + a] = f(x0 + a * step, z0 + b * step); } const a = u - i, b = v - j, k = j * nx + i; return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + nx] * (1 - a) + g[k + nx + 1] * a) * b; }; }
const G = (pl: P2[]) => gridded((x, z) => distToPolyline(x, z, pl)[0], -250, -120, 90, 240);
export const dGood = G(GOODRAMGATE), dMonk = G(MONKGATE), dGoose = G(GOOSE_LANE), dBark = G(BARKERGATE), dAld = G(ALDWARK), dOgle = G(OGLEFORTH), dColl = G(COLLEGE_ST), dBed = G(BEDERN_LANE), dFoss = gridded((x, z) => distToPolyline(x, z, FOSS)[0], -360, -560, 290, 440, 5);
/** signed distance to the wall line: + outside the city */
export const wallDist = gridded(wallDistExact, -334, -234, 180, 264);
function wallDistExact(x: number, z: number): number {
  const [d] = distToPolyline(x, z, WALL_LINE); let side = 1; let best = 1e9;
  for (let i = 0; i + 1 < WALL_LINE.length; i++) { const [ax, az] = WALL_LINE[i], [bx, bz] = WALL_LINE[i + 1]; const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz; const t = clamp(((x - ax) * dx + (z - az) * dz) / L); const q = Math.hypot(x - ax - dx * t, z - az - dz * t); if (q < best - 1e-6) { best = q; side = (dx * (z - az) - dz * (x - ax)) < 0 ? 1 : -1; } }
  return d * side;
}
const hillWin = (a: number, lo: number, hi: number) => smoothstep(lo - 8, lo + 4, a) * smoothstep(hi + 8, hi - 4, a);
export function streetDist(x: number, z: number) { return Math.min(dGood(x, z), dMonk(x, z)); }
/** earth bank of the rampart. `patch` = the full bank up to the masonry, used for the grass mesh that closes the cut against the Bar */
export function bankAt(x: number, z: number, d: number, patch = false): number {
  const [X, Z] = toBar(x, z); const u = Math.abs(X), top = X > 0 ? 3.9 : 4.7;
  // flat crest 3 m wide, steeper outside
  let bank = d >= 0 ? top * smoothstep(12.5, 1.1, d) : top * smoothstep(-10.2, -1.2, d); if (bank > 0.3) bank += fbm2(x * 0.11, z * 0.11, 3) * 0.28 * Math.min(1, bank);
  if (patch) return bank * (Z > -4.6 ? 1 : smoothstep(3.6, 5.6 + (-4.6 - Z) * 0.9, u));
  const cut = Z > 4.9 ? smoothstep(3.4, 5.2, u) : Z > -4.6 ? smoothstep(4.9, 6.8, u) : smoothstep(4.4, 6.8 + (-4.6 - Z) * 0.9, u);
  const st = Z < -5 ? smoothstep(4.3, 7.2, dGood(x, z)) : 1;
  return bank * Math.min(cut, st);
}
/** ground without streets' fine relief */
export function H(x: number, z: number): number {
  const r = Math.hypot(x + 60, z - 80);
  let y = r < 700 ? fbm2(x * 0.02, z * 0.02, 3) * 0.16 : 0;
  const near = x > -330 && x < 175 && z > -230 && z < 230;
  if (near) {
    const d = wallDist(x, z);
    if (Math.abs(d) < 30) {
      const [X, Z] = toBar(x, z), u = Math.abs(X);
      // town ditch with a causeway for the road
      const dd = Math.abs(d - 21) / 6.2; const ditch = dd < 1 ? -2.5 * (1 - dd * dd) ** 1.3 * smoothstep(5.6, 9.5, Math.min(u + (Z > 26 ? 2 : 0), dMonk(x, z) + 1.2)) : 0;
      // King's Ditch, the open sewer at the inner foot of the bank
      const kd = (d + 11.1) / 0.95; const king = Math.abs(kd) < 3 ? -0.85 * Math.exp(-kd * kd) * smoothstep(4.6, 6, dGood(x, z)) : 0;
      y += bankAt(x, z, d) + ditch + king;
    }
  }
  // churchyard: 40 cm of burials
  if (x < -112 && x > -165 && z > 140 && z < 215) y += 0.42 * (inPoly(x, z, CHURCHYARD) ? smoothstep(0, 1.6, distToPolyline(x, z, [...CHURCHYARD, CHURCHYARD[0]])[0]) : 0);
  // inside the church the floor lies a little lower than the yard
  if (x < -125 && x > -152 && z > 150 && z < 178) { const dx = x - CHURCH.x, dz = z - CHURCH.z, X = Math.abs(dx * 0.53 - dz * 0.848), Z = Math.abs(dx * 0.848 + dz * 0.53); y -= 0.3 * smoothstep(-0.1, 1.1, Math.min(7.9 - X, 4.8 - Z)); }
  // River Foss and its marsh
  if (x > -250 && (x > 90 || z < -150)) { const f = dFoss(x, z); y -= 2.1 * smoothstep(13, 6, f) + 0.5 * smoothstep(60, 14, f); }
  // horizon: Howardian Hills (bearing 005–030) and the Wolds scarp (070–100), lowered to keep their true angle
  if (r > 1500) { const az = Math.atan2(x, -z) / RAD; const k = smoothstep(2300, 3700, r); y += k * (34 * hillWin(az, 2, 34) * (0.75 + 0.35 * fbm2(az * 0.3, 2, 3)) + 50 * hillWin(az, 66, 108) * (0.8 + 0.25 * fbm2(az * 0.22, 7, 3)) + 7 * (fbm2(x * 0.002, z * 0.002, 3) + 0.3)); }
  return y;
}

/* ------------------------------------------------------------------ helpers */
/** point, unit direction and arc length at station s along a polyline */
export function along(pl: P2[], s: number): { p: P2; d: P2 } { for (let i = 0; i + 1 < pl.length; i++) { const dx = pl[i + 1][0] - pl[i][0], dz = pl[i + 1][1] - pl[i][1], L = Math.hypot(dx, dz); if (s <= L || i + 2 === pl.length) return { p: [pl[i][0] + dx * s / L, pl[i][1] + dz * s / L], d: [dx / L, dz / L] }; s -= L; } return { p: pl[0], d: [1, 0] }; }
export const plen = (pl: P2[]) => { let L = 0; for (let i = 0; i + 1 < pl.length; i++) L += Math.hypot(pl[i + 1][0] - pl[i][0], pl[i + 1][1] - pl[i][1]); return L; };
/** place a local point (X right of the front, Z towards the street) of a building frame in the world */
export const local = (o: { x: number; z: number; ry: number }, X: number, Z: number): P2 => [o.x + X * Math.cos(o.ry) + Z * Math.sin(o.ry), o.z - X * Math.sin(o.ry) + Z * Math.cos(o.ry)];
