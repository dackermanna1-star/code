/**
 * Ground plan, levels and terrain of the Agora.
 *
 * Frame: metres, x = east, z = south, y = up; origin where the Panathenaic Way enters the north-west corner.
 * y = 0 is about 51.5 m above sea level. `yaw` is three.js rotation.y in degrees for a model whose front faces +z.
 * Positions follow Agora XIV pl. 5 (Travlos) and, for the north-west corner, Shear 1984 fig. 3; see docs/research/athens.md §2.
 */
import { clamp, distToPolyline, fbm2, inPoly, noise2, smoothstep } from '../../kit/noise.ts';
import type { TerrainDef } from '../../kit/Terrain.ts';

export const D = Math.PI / 180;
export interface Frame { x: number; z: number; yaw: number; w: number; d: number; y: number }
/** Building footprints. w = along the front, d = depth, y = floor level. */
export const SITE = {
  royal: { x: -26.7, z: -3, yaw: 68, w: 17.72, d: 7.57, y: 0.3 },
  zeus: { x: -39, z: 28, yaw: 78.6, w: 46.55, d: 18, y: 3.3 },
  poikile: { x: 24.7, z: -35.7, yaw: 15, w: 48.5, d: 11.5, y: 0.8 },
  twelve: { x: 12.2, z: 24, yaw: 105, w: 9.86, d: 9.05, y: 1.0 },
  eschara: { x: 8.6, z: 35, yaw: 105, w: 7, d: 6, y: 1.55 },
  enclosure: { x: -6, z: 10, yaw: 75, w: 2.75, d: 2.94, y: 0.35 },
  heph: { x: -108.8, z: 54.5, yaw: 79.4, w: 13.71, d: 31.78, y: 17 },
  oldB: { x: -49.5, z: 103.6, yaw: -10, w: 23.3, d: 23.8, y: 5 },
  newB: { x: -72.5, z: 103, yaw: -10, w: 17.5, d: 22.5, y: 6.4 },
  tholos: { x: -62.5, z: 135.7, yaw: 90, w: 18.34, d: 18.34, y: 5.3 },
  kitchen: { x: -57.5, z: 122.6, yaw: 168, w: 6, d: 4, y: 5.1 },
  simon: { x: -39.6, z: 154.05, yaw: 104, w: 10.5, d: 9.6, y: 6.0 },
  yard: { x: -50.4, z: 175.1, yaw: 55, w: 13, d: 9.5, y: 6.9 },
  eponymoi: { x: -32, z: 176, yaw: 90, w: 9.7, d: 2.35, y: 6.35 },
  peribolos: { x: -16.5, z: 204, yaw: 183.6, w: 31.3, d: 27, y: 7.9 },
  south: { x: 50, z: 219, yaw: 169.6, w: 80.5, d: 14.9, y: 13.2 },
} satisfies Record<string, Frame>;
export const world2 = (f: { x: number; z: number; yaw: number }, lx: number, lz: number): [number, number] => { const c = Math.cos(f.yaw * D), s = Math.sin(f.yaw * D); return [f.x + lx * c + lz * s, f.z - lx * s + lz * c]; };
export const local2 = (f: { x: number; z: number; yaw: number }, x: number, z: number): [number, number] => { const c = Math.cos(f.yaw * D), s = Math.sin(f.yaw * D); const dx = x - f.x, dz = z - f.z; return [dx * c - dz * s, dx * s + dz * c]; };
/** signed distance to a footprint (negative inside) */
export const rectD = (f: Frame, x: number, z: number, grow = 0) => { const [a, b] = local2(f, x, z); const qx = Math.abs(a) - f.w / 2 - grow, qz = Math.abs(b) - f.d / 2 - grow; return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0); };

/* ------------------------------------------------------------------ roads and channels */
/** Panathenaic Way, centre line: from the Dipylon road to the foot of the Acropolis. */
export const WAY = [[-58, -50], [-30, -30], [-14, -16], [0, 0], [23, 20], [60, 72], [118, 160], [171, 247]];
export const WEST_STREET = [[-10, -8], [-16, 8], [-20, 20], [-28, 84], [-37, 144]];
export const MARBLE_STREET = [[-36, 147], [-62, 165], [-98, 196], [-134, 227]];
export const EAST_FORK = [[-35, 147], [-34.2, 158], [-35.2, 170], [-39, 184], [-50, 198], [-83, 238]];
export const SOUTH_STREET = [[-52, 226], [-12, 222], [10, 222], [50, 232], [92, 241]];
export const PATH = [[-46, 88], [-62, 86], [-78, 84], [-84, 72], [-76, 60], [-86, 50], [-92, 52]];
export const NORTH_STREET = [[-4, -12], [-6, -30], [-9, -60]];
export const ERIDANOS = [[-40, -12], [-17, -13], [11, -19], [34, -14], [62, -5], [110, 6]];
export const DRAIN = [[-16, 20], [-25, 82], [-34, 144]];
export const DRAIN_OPEN: [number, number] = [-25.6, 86];
export const WATER_Y = -1.9, DRAIN_Y = 4.05;

/* ------------------------------------------------------------------ levels */
// Tie points: published levels are marked; the others are read from the modern surface less the excavated fill.
const TIE: [number, number, number][] = [
  [-120, -90, -2.5], [-60, -60, -1.2], [-20, -60, -0.8], [40, -70, -1.2], [100, -60, -0.8], [170, -60, 0.5],
  [-45, -18, -0.5], [-20, -20, -0.35], [-6, -28, -0.2], [10, -26, -0.1], [24, -27, -0.05], [50, -22, 0.1], [90, -15, 0.4], [150, 0, 1.8],
  [0, 0, 0], [-15, -4, -0.1] /* Royal Stoa, floor +0.3 */, [-18, 3, 0.1], [-12, 10, 0.4], [14, 8, 0.25], [-14, 20, 1.0], [12, 24, 0.93] /* Twelve Gods, sill 1.0 */, [23, 20, 0.75], [9, 35, 1.5],
  [-22, 28, 2.3], [-26, 20, 1.9], [-24, 42, 3.0], [-46, 52, 4.2], [-15, 44, 2.9], [45, 20, 1.0], [80, 24, 1.6], [110, 50, 3.2], [150, 60, 5.5],
  [20, 60, 2.8], [60, 72, 3.5], [40, 90, 4.0], [0, 90, 3.9], [-30, 75, 4.0], [-36, 104, 4.55], [-49, 118, 4.8], [-60, 84, 5.4], [-48, 136, 5.1], [-70, 122, 5.4], [-62, 150, 5.6],
  [-35, 146, 5.5], [-38, 153, 5.9], [-32, 176, 6.3], [-24, 130, 5.0], [10, 130, 5.4], [60, 130, 6.6], [95, 110, 6.6], [118, 160, 10], [150, 130, 12], [145, 195, 15], [171, 247, 19],
  [-42, 168, 6.5], [-54, 190, 7.6], [-80, 196, 8.6], [-83, 238, 11], [-75, 170, 8.0], [-100, 192, 10], [-134, 227, 12.5], [-100, 250, 13],
  [-16, 188, 6.9], [-16, 204, 7.7], [10, 190, 7.4], [-12, 222, 10.5], [40, 190, 8.6], [90, 200, 11.5], [50, 206, 9.6],
  [10, 226, 15], [50, 233, 17.2], [95, 243, 17.6], [0, 262, 20], [60, 265, 24], [130, 262, 22], [-60, 262, 16],
  [-170, 20, 2], [-175, 80, 4], [-170, 140, 6], [-165, 200, 10], [-90, -5, 1.5], [-60, 4, 1.4], [-130, 130, 8], [-110, 150, 9], [200, 60, 9], [210, 160, 20],
];
/** thin-plate spline through the tie points */
const spline = (() => {
  const n = TIE.length, N = n + 3, A: Float64Array[] = []; const U = (r2: number) => r2 < 1e-9 ? 0 : r2 * Math.log(r2);
  for (let i = 0; i < N; i++) A.push(new Float64Array(N + 1));
  const k = 1 / 100; const P = TIE.map(p => [p[0] * k, p[1] * k, p[2]]);
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] = U((P[i][0] - P[j][0]) ** 2 + (P[i][1] - P[j][1]) ** 2); A[i][i] += 0.0025; A[i][n] = A[n][i] = 1; A[i][n + 1] = A[n + 1][i] = P[i][0]; A[i][n + 2] = A[n + 2][i] = P[i][1]; A[i][N] = P[i][2]; }
  for (let c = 0; c < N; c++) { let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; const d = A[c][c]; for (let r = c + 1; r < N; r++) { const f = A[r][c] / d; if (f) for (let j = c; j <= N; j++) A[r][j] -= f * A[c][j]; } }
  const w = new Float64Array(N); for (let i = N - 1; i >= 0; i--) { let s = A[i][N]; for (let j = i + 1; j < N; j++) s -= A[i][j] * w[j]; w[i] = s / A[i][i]; }
  return (x: number, z: number) => { const X = x * k, Z = z * k; let s = w[n] + w[n + 1] * X + w[n + 2] * Z; for (let i = 0; i < n; i++) { const dx = X - P[i][0], dz = Z - P[i][1]; s += w[i] * U(dx * dx + dz * dz); } return s; };
})();
const polyD = (x: number, z: number, p: number[][]) => { let b = 1e9; for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length]; const ux = c[0] - a[0], uz = c[1] - a[1]; const t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz)); b = Math.min(b, Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t)); } return inPoly(x, z, p) ? -b : b; };
/** level top of the market hill (Kolonos Agoraios) */
const KOLONOS = [[-92, 36], [-90, 78], [-96, 92], [-118, 98], [-140, 84], [-142, 42], [-118, 30]];
const south = (x: number, z: number) => smoothstep(0, 26, x) * 1;
void south;

/** far country: everything outside the excavated square (modern relief, simplified) */
const hill = (x: number, z: number, cx: number, cz: number, rx: number, rz: number, h: number, rot = 0, p = 1.6) => { const c = Math.cos(rot * D), s = Math.sin(rot * D), dx = x - cx, dz = z - cz; const a = (dx * c + dz * s) / rx, b = (-dx * s + dz * c) / rz; return h * Math.exp(-Math.pow(a * a + b * b, p / 2)); };
export const ACRO = [[196, 486], [214, 462], [240, 452], [278, 430], [330, 417], [385, 418], [440, 430], [496, 450], [528, 488], [522, 524], [470, 556], [400, 566], [320, 558], [262, 540], [216, 518]];
export const AREO = [[-34, 402], [-10, 388], [30, 380], [75, 388], [112, 402], [128, 420], [110, 436], [60, 440], [10, 434], [-26, 420]];
function far(x: number, z: number) {
  let y = -6 + 9 * smoothstep(-400, 500, z) + fbm2(x * 0.004, z * 0.004, 4) * 7;
  const dA = polyD(x, z, ACRO), dR = polyD(x, z, AREO);
  y += 66 * Math.exp(-Math.pow(Math.max(0, dA) / 150, 1.15)) ; // slopes of the citadel, without the cliffs (they are a separate mesh)
  y += 36 * Math.exp(-Math.pow(Math.max(0, dR) / 105, 1.2)) + smoothstep(4, -5, dR + fbm2(x * 0.06, z * 0.06, 2) * 9) * (5 + fbm2(x * 0.05, z * 0.05, 3) * 4); // Areopagus with its crag
  y += hill(x, z, -355, 471, 190, 130, 48, 30); y += hill(x, z, -398, 311, 130, 110, 44); y += hill(x, z, -119, 973, 260, 230, 86, 20); // Pnyx, Hill of the Nymphs, Mouseion
  y += hill(x, z, 1785, -650, 330, 300, 190, 30, 1.25) + hill(x, z, 1500, -1000, 700, 360, 60, 30); // Lykabettos and its ridge
  y += 26 * smoothstep(600, 2600, Math.hypot(x, z)) + fbm2(x * 0.0011, z * 0.0011, 4) * 26 * smoothstep(500, 1800, Math.hypot(x, z));
  return y;
}
/** natural ground before any building */
function ground(x: number, z: number) {
  const rx = Math.max(-175 - x, x - 185, 0), rz = Math.max(-75 - z, z - 262, 0), out = Math.hypot(rx, rz); const k = smoothstep(95, 0, out); let y = k > 0 ? spline(clamp(x, -215, 225), clamp(z, -110, 290)) : 0; if (k < 1) y = y * k + far(x, z) * (1 - k);
  const dK = polyD(x, z, KOLONOS); if (dK < 60) { const east = smoothstep(-112, -84, x), w = 46 - 15 * east; const t = clamp(1 - dK / w); const s = t * t * (3 - 2 * t); const top = 15.9 + clamp(-dK, 0, 20) * 0.006 + fbm2(x * 0.05, z * 0.05, 3) * 0.25; const rough = fbm2(x * 0.11, z * 0.11, 3) * 1.5 * 4 * s * (1 - s); y = Math.max(y, y + (top - y) * s + rough * (1 - smoothstep(3, 1.2, distToPolyline(x, z, PATH)[0]))); }
  return y;
}
/* ------------------------------------------------------------------ earthworks */
const cut = (y: number, f: Frame, x: number, z: number, blend = 1.5, drop = 0.16, grow = 0) => { const d = rectD(f, x, z, grow); if (d > blend) return y; const t = f.y - drop; return y > t ? y - (y - t) * smoothstep(blend, 0, d) : y; };
const flat = (y: number, f: Frame, x: number, z: number, blend = 2.5, drop = 0.1, grow = 0) => { const d = rectD(f, x, z, grow); if (d > blend) return y; return y + (f.y - drop - y) * smoothstep(blend, 0, d); };
const S = SITE;
/** exact design surface; sampled once into a grid that both the visible mesh and the visitor's feet use */
function design(x: number, z: number) {
  let y = ground(x, z); if (x < -200 || x > 200 || z < -95 || z > 285) return y;
  // trodden ground is level across a road and slightly hollow
  const near = (p: number[][], r: number) => distToPolyline(x, z, p)[0] < r;
  y += fbm2(x * 0.09, z * 0.09, 2) * 0.05;
  // north side: the Poikile stands on a platform with its street in front
  y = cut(y, S.poikile, x, z, 2, 0.5); y = cut(y, S.royal, x, z, 1.6, 0.2, 0.3); y = flat(y, { ...S.royal, y: -0.02 }, x, z, 3, 0.05, 1.2);
  y = cut(y, { ...S.zeus, x: S.zeus.x - 0.5 }, x, z, 1.4, 0.35, 0.5); { const [fx, fz] = world2(S.zeus, 0, 6); y = cut(y, { x: fx, z: fz, yaw: S.zeus.yaw, w: 47, d: 15, y: S.zeus.y }, x, z, 7, 0.93); }
  y = flat(y, S.twelve, x, z, 3, 0.09, 1); y = flat(y, { ...S.eschara, y: 1.5 }, x, z, 2, 0.05, 0.3); y = flat(y, { ...S.enclosure, y: 0.3 }, x, z, 2.5, 0.05, 0.5);
  y = flat(y, { ...S.heph, y: 16.0 }, x, z, 6, 0.0, 2.5);
  y = flat(y, { ...S.oldB, y: 4.85 }, x, z, 3, 0.1, 0.8); y = flat(y, S.tholos, x, z, 4, 0.25, 0.8); y = flat(y, { ...S.kitchen }, x, z, 1.5, 0.12, 0.3);
  // terrace levelled for the New Bouleuterion: the quarry face stands on the west and north
  { const d = rectD(S.newB, x, z, 1); if (d < 2) { const [lx] = local2(S.newB, x, z); const t = S.newB.y + 0.35 * smoothstep(-2, -9, lx) * (0.5 + noise2(x * 0.5, z * 0.5)); y = y + (t - y) * smoothstep(1.3, 0, d); } }
  y = flat(y, { ...S.simon, y: 5.95 }, x, z, 1.6, 0.12, 0.1); y = flat(y, { ...S.yard }, x, z, 1.6, 0.06, 0.2); y = flat(y, { ...S.eponymoi }, x, z, 3, 0.05, 1.4);
  y = flat(y, { ...S.peribolos }, x, z, 1.2, 0.1, 0.2);
  // South Stoa: terrace 1.5–2 m above the square, lower floor at its back, the street behind nearly a storey higher
  { const [lx, lz] = local2(S.south, x, z); const ex = Math.max(Math.abs(lx) - 42, 0); if (ex < 4 && lz > -9.5 && lz < 16) { const e = smoothstep(3, 0, ex); const ter = 12.75 - 1.1 * smoothstep(8, 13.6, lz); if (lz <= 14.2) y = y + ((lz < 7.5 ? S.south.y - 0.18 : ter) - y) * e * smoothstep(-8.6, -7.7, lz); } }
  // rock-cut steps below the temple (the "seats")
  { const f = { x: -58, z: 66, yaw: 79, w: 36, d: 3.6, y: 0 }; const d = rectD(f, x, z, 0); if (d < 1.5) { const [, lz] = local2(f, x, z); const t = 4.95 + clamp(1.8 - lz, 0, 3.6) / 3.6 * 1.4 - 0.25; y = y + (t - y) * smoothstep(1.5, 0, d); } }
  // the Eridanos channel
  { const [d] = distToPolyline(x, z, ERIDANOS); if (d < 3.2) y = Math.min(y, y + (-2.35 - y) * smoothstep(2.0, 1.2, d)); }
  // open stretch of the great drain
  y = flat(y, { x: DRAIN_OPEN[0], z: DRAIN_OPEN[1], yaw: 0, w: 7, d: 7, y: DRAIN_Y }, x, z, 3, 0);
  { const dx = Math.abs(x - DRAIN_OPEN[0]), dz = Math.abs(z - DRAIN_OPEN[1]); if (dx < 1.9 && dz < 2.2) y = DRAIN_Y - 1.5; }
  void near; return y;
}
export const CX = -15, CZ = 90, R0 = 144, STEP = 1.2;
let grid: Float32Array; const GN = Math.round(2 * R0 / STEP) + 1, GX = CX - R0, GZ = CZ - R0;
/** height of the ground: bilinear inside the square (same lattice as the visible mesh), design surface outside */
export function H(x: number, z: number) {
  if (!grid) { grid = new Float32Array(GN * GN); for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) grid[j * GN + i] = design(GX + i * STEP, GZ + j * STEP); }
  const u = (x - GX) / STEP, v = (z - GZ) / STEP; if (u < 0 || v < 0 || u > GN - 1 || v > GN - 1) return design(x, z);
  const i = Math.min(GN - 2, Math.floor(u)), j = Math.min(GN - 2, Math.floor(v)), a = u - i, b = v - j, k = j * GN + i;
  // same diagonal as the terrain mesh
  const h00 = grid[k], h10 = grid[k + 1], h01 = grid[k + GN], h11 = grid[k + GN + 1]; return a + b < 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
}

/* ------------------------------------------------------------------ surfaces */
const ROADS: [number[][], number][] = [[WAY, 7], [WEST_STREET, 4], [MARBLE_STREET, 2.4], [EAST_FORK, 3], [SOUTH_STREET, 2.8], [NORTH_STREET, 2.6]];
export const roadness = (x: number, z: number) => { let r = 0; for (const [p, w] of ROADS) { const W = p === WAY ? 6.5 + 3 * smoothstep(30, -10, z) : w; const [d] = distToPolyline(x, z, p); if (d < W + 2) r = Math.max(r, smoothstep(W + 1.4, W - 1.2, d + noise2(x * 0.22, z * 0.22) * 1.4)); } return r; };
const inSquare = (x: number, z: number) => smoothstep(-58, -46, x) * smoothstep(150, 120, x) * smoothstep(-46, -36, z) * smoothstep(212, 200, z);
export const terrain: TerrainDef = {
  height: H, center: [CX, CZ], rings: [[R0, STEP], [432, 6], [1500, 30], [5400, 180]], layers: ['way', 'square', 'grass', 'karst'], evidence: 'B',
  paint: (x, z, y, sl) => {
    const far2 = Math.hypot(x, z - 90); const rock = smoothstep(0.1, 0.3, sl) * 2.2 + (far2 > 200 ? 0.35 * smoothstep(0.02, 0.2, sl) : 0); if (far2 > 330) { const dR = polyD(x, z, AREO); return [0.1, 0.25, 0.8 + 0.3 * noise2(x * 0.01, z * 0.01), rock + smoothstep(12, -4, dR) * 3]; }
    const road = roadness(x, z), sq = inSquare(x, z), path = smoothstep(2.1, 0.7, distToPolyline(x, z, PATH)[0]); const n = noise2(x * 0.13, z * 0.13) * 0.5 + noise2(x * 0.045, z * 0.045);
    const kol = smoothstep(7, 9, y) * smoothstep(-58, -66, x) * smoothstep(120, 104, z); // dry grass and bare marl on the hill, trodden round the temple
    const temple = smoothstep(9, 2, rectD(SITE.heph, x, z)); const g = Math.max(kol * (0.75 + n * 0.5), (1 - sq) * (1 - road) * (0.55 + n * 0.6)) * (1 - path) * (1 - temple * 0.85);
    return [road * 1.1, Math.max(0.12, 1 - g - road) + path, g, rock * (1 - path) * (1 - road)];
  },
  tint: (x, z, y, sl) => {
    const far2 = Math.hypot(x, z - 90); let r = 1, g = 1, b = 1; const m = (k: number, c: [number, number, number]) => { r *= 1 + (c[0] - 1) * k; g *= 1 + (c[1] - 1) * k; b *= 1 + (c[2] - 1) * k; };
    if (far2 > 300) { const veg = smoothstep(-0.1, 0.5, fbm2(x * 0.009, z * 0.009, 3)) * smoothstep(0.5, 0.1, sl); m(veg * 0.8, [0.46, 0.58, 0.34]); if (far2 > 600) { m(0.55 * smoothstep(600, 1300, far2) * (x < -200 ? 1.3 : 0.75) * (0.75 + 0.5 * noise2(x * 0.006, z * 0.006)), [0.46, 0.58, 0.38]); const ly = Math.hypot(x - 1785, z + 650); m(0.7 * smoothstep(900, 300, ly) * (0.7 + 0.5 * noise2(x * 0.011, z * 0.011)), [0.34, 0.46, 0.27]); const field = noise2(Math.floor(x / 140) * 7.3, Math.floor(z / 170) * 5.1); m(0.3 * smoothstep(0, 0.5, field), [1.16, 1.08, 0.86]); } return [r, g, b]; }
    const way = distToPolyline(x, z, WAY)[0]; if (way < 9) { const rut = Math.max(smoothstep(0.5, 0.1, Math.abs(way - 0.8)), smoothstep(0.5, 0.1, Math.abs(way - 2.6))); m(rut * 0.22 * (0.6 + noise2(x * 0.1, z * 0.1)), [0.6, 0.55, 0.5]); m(0.16 * smoothstep(7, 2, way), [1.18, 1.16, 1.12]); }
    const e = distToPolyline(x, z, ERIDANOS)[0]; if (e < 3) m(smoothstep(2.4, 1.2, e), [0.42, 0.42, 0.34]);
    const soil = smoothstep(-60, -74, x) * smoothstep(6.5, 9, y); m(soil * 0.3, [0.92, 0.82, 0.68]); m(0.5 * smoothstep(0.1, 0.5, noise2(x * 0.03 + 9, z * 0.03)), [0.9, 0.87, 0.82]);
    if (rectD(SITE.yard, x, z) < 0.5) m(0.9, [1.25, 1.27, 1.3]); if (rectD(SITE.newB, x, z, 1) < 1) m(0.8, [1.12, 1.12, 1.1]);
    const old = rectD(SITE.oldB, x, z); if (old > 0 && old < 2.5) m(0.25 * smoothstep(2.5, 0, old), [0.7, 0.66, 0.6]); return [r, g, b];
  },
};
