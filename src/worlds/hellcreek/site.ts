/**
 * Hell Creek, the lie of the land. Pure functions only: river course, heights, ground cover weights, clearings.
 *
 * A meander bend with its point bar on the inside (south) and a cut bank outside (north); behind the bar a swale, an older
 * wooded scroll ridge, wet floor and an abandoned channel. East of the bar a levee, breached by a crevasse whose sand lies
 * in a fan over the forest floor. Landform types and materials follow Fastovsky 1987, Fowler 2020 and the Bruce Leaf section
 * (Wilson Deibel 2022); the plan itself is typical, not surveyed (see docs/research/hellcreek.md, section 2).
 */
import { clamp, distToPolyline, fbm2, inPoly, lerp, noise2, smoothstep } from '../../kit/noise.ts';

export type XZ = [number, number];
/** low-water river, still water in the old channel, drying puddle in the swale */
export const RIVER_Y = -3.2, OXBOW_Y = -1.8, PUDDLE_Y = -1.27;

/* -------------------------------------------------- river centreline and signed offset (+ = south / point-bar side) */
const CTRL: XZ[] = [[-2600, 760], [-1500, 540], [-700, 320], [-330, 170], [-190, 65], [-130, -35], [-62, -95], [30, -106], [115, -78], [210, -38], [380, 5], [700, 70], [1300, 210], [2400, 430], [3900, 700]];
const LINE: XZ[] = [];
for (let i = 0; i + 1 < CTRL.length; i++) { const [p0, p1, p2, p3] = [CTRL[Math.max(i - 1, 0)], CTRL[i], CTRL[i + 1], CTRL[Math.min(i + 2, CTRL.length - 1)]]; const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), n = Math.min(26, Math.max(6, Math.round(L / 6))); for (let k = 0; k < n; k++) { const t = k / n; const q = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); LINE.push([q(p0[0], p1[0], p2[0], p3[0]), q(p0[1], p1[1], p2[1], p3[1])]); } }
LINE.push(CTRL[CTRL.length - 1]);
function exactOffset(x: number, z: number) { let best = 1e18, s = 1; for (let i = 0; i + 1 < LINE.length; i++) { const a = LINE[i], b = LINE[i + 1]; const dx = b[0] - a[0], dz = b[1] - a[1]; const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); const ex = x - a[0] - dx * t, ez = z - a[1] - dz * t; const d = ex * ex + ez * ez; if (d < best) { best = d; s = dx * (z - a[1]) - dz * (x - a[0]) >= 0 ? 1 : -1; } } return Math.sqrt(best) * s; }
// the offset is smooth, so a 2.5 m grid with bilinear reads is exact enough and fifty times faster
const GN = 241, GS = 2.5, G0 = -300; const grid = new Float32Array(GN * GN); for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) grid[j * GN + i] = exactOffset(G0 + i * GS, G0 + j * GS);
/** signed distance from the channel centreline in metres */
export function offset(x: number, z: number) { const u = (x - G0) / GS, v = (z - G0) / GS; if (u < 0 || v < 0 || u >= GN - 1 || v >= GN - 1) return exactOffset(x, z); const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * GN + i; return (grid[k] * (1 - a) + grid[k + 1] * a) * (1 - b) + (grid[k + GN] * (1 - a) + grid[k + GN + 1] * a) * b; }

/* -------------------------------------------------- profiles across the valley floor */
type Prof = XZ[];
const BAR: Prof = [[0, -5.5], [14, -4.7], [22, -3.22], [28, -2.72], [34, -2.25], [42, -1.55], [50, -0.9], [56, -0.42], [61, -0.62], [69, -1.24], [76, -1.1], [84, -0.3], [92, 0.16], [104, 0.1], [120, -0.3], [136, -0.95], [150, -1.42], [175, -1.5], [260, -1.0], [600, -0.6]];
const LEVEE: Prof = [[0, -5.6], [14, -4.8], [22, -3.22], [29, -2.3], [38, -1.1], [46, 0.3], [53, 0.8], [61, 0.5], [74, 0.0], [95, -0.1], [120, -0.45], [140, -1.1], [156, -1.45], [180, -1.5], [260, -1.0], [600, -0.6]];
const BANK: Prof = [[0, -5.6], [16, -4.8], [24, -3.3], [29, -1.5], [35, 0.1], [46, 0.75], [62, 0.3], [95, -0.1], [150, -0.9], [260, -0.9], [600, -0.6]];
const CUT: Prof = [[0, -5.5], [20, -5.9], [31, -5.5], [36.4, -4.2], [38.2, -3.0], [39.6, -1.1], [41.2, 0.35], [43, 0.62], [50, 0.72], [64, 0.35], [95, -0.1], [150, -0.6], [600, -0.6]];
function prof(p: Prof, o: number) { let i = 0; while (i + 2 < p.length && o > p[i + 1][0]) i++; const a = p[i], b = p[i + 1]; const t = clamp((o - a[0]) / (b[0] - a[0])); const sl = (k: number) => { const q = p[Math.max(k - 1, 0)], r = p[Math.min(k + 1, p.length - 1)]; return (r[1] - q[1]) / (r[0] - q[0] || 1); }; const h = b[0] - a[0], t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * sl(i) + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * h * sl(i + 1); }

/* -------------------------------------------------- set pieces */
export const OXBOW: XZ[] = [[-92, 62], [-70, 70], [-42, 78], [-10, 83], [22, 84], [55, 82], [88, 90], [122, 108]];
export const CREVASSE: XZ[] = [[90, -54], [94, -44], [97, -35], [101, -24], [104, -13], [106, -4]];
/** the last flood's sand fan, apex at the breach */
export const SPLAY = { x: 106, z: -6 };
export const splay = (x: number, z: number) => { const dx = x - SPLAY.x, dz = z - SPLAY.z; const d = Math.hypot(dx, dz), a = Math.atan2(dx, dz); const lobe = 46 + 9 * Math.cos(a * 3 + 0.6) + 7 * noise2(a * 2.3 + 4, 1.7); const ang = smoothstep(1.75, 1.1, Math.abs(a + 0.1)); return ang * smoothstep(lobe, lobe * 0.25, d); };
export const oxDist = (x: number, z: number) => distToPolyline(x, z, OXBOW)[0] + noise2(x * 0.11, z * 0.11) * 2.2;
/** clearings: [x, z, rx, rz] */
export const GLADES: [number, number, number, number][] = [[0, -4, 9, 9], [-50, 15, 13, 10], [100, 14, 21, 18], [-2, 52, 6, 7], [66, -2, 6, 6]];
export const inGlade = (x: number, z: number, grow = 0) => GLADES.some(g => ((x - g[0]) / (g[2] + grow)) ** 2 + ((z - g[1]) / (g[3] + grow)) ** 2 < 1);
/** worn by large animals: the easy way through, and the visitor's main route */
export const TRAILS: XZ[][] = [
  [[0, 2], [1, -14], [-1, -28], [-6, -44], [-8, -57]],
  [[62, -42], [70, -28], [67, -8], [74, 6], [96, 14]],
  [[96, 14], [74, 24], [48, 26], [26, 30], [8, 42], [-2, 54], [-5, 63]],
  [[-5, 62], [-16, 50], [-29, 38], [-34, 23], [-30, 8], [-12, 1], [0, 0]],
  [[-58, 12], [-72, 2], [-78, -16], [-74, -36]],
];
export const trail = (x: number, z: number) => { let d = 1e9; for (const t of TRAILS) d = Math.min(d, distToPolyline(x, z, t)[0]); return d; };
/** the line of sight from the arrival glade to the river is kept open */
export const viewGap = (x: number, z: number) => z < -6 && z > -58 && Math.abs(x + 1 - (z + 6) * 0.06) < 4.5 + (-z - 6) * 0.2;

/* -------------------------------------------------- footprints: real dents in the ground */
export interface Print { x: number; z: number; a: number; kind: 'rex' | 'hoof' | 'trike'; s: number }
/** Four prints heading east along the bar, 2 m apart, stride about 4 m, foot about .9 m (Falkingham et al. 2026). */
export const TRACK: Print[] = [0, 1, 2, 3].map(i => ({ x: -27.6 + i * 2.02, z: -72.3 - i * 0.62 + (i % 2 ? 0.34 : -0.34), a: 1.28 + (i % 2 ? -0.07 : 0.06), kind: 'rex' as const, s: 1 }));
export const PRINTS: Print[] = [...TRACK];
{ // trampled ground where the hadrosaurs come to drink, and in the Triceratops glade
  let q = 5; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 74; i++) PRINTS.push({ x: 41 + (r() - 0.5) * 24, z: -74 + (r() - 0.5) * 9, a: 2.6 + r() * 1.2 + (r() < 0.3 ? 3.1 : 0), kind: 'hoof', s: 0.8 + r() * 0.35 });
  for (let i = 0; i < 26; i++) PRINTS.push({ x: -50 + (r() - 0.5) * 19, z: 15 + (r() - 0.5) * 11, a: r() * 6.3, kind: 'trike', s: 0.85 + r() * 0.3 });
}
const PG = new Map<number, Print[]>(); const pk = (i: number, j: number) => (i + 500) * 1000 + j + 500; for (const p of PRINTS) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = pk(Math.floor(p.x / 1.5) + i, Math.floor(p.z / 1.5) + j); (PG.get(k) ?? PG.set(k, []).get(k)).push(p); }
const pad = (u: number, v: number, cx: number, cy: number, ang: number, rl: number, rw: number) => { const c = Math.cos(ang), s = Math.sin(ang), a = (u - cx) * c + (v - cy) * s, b = -(u - cx) * s + (v - cy) * c; return Math.hypot(a / rw, b / rl); };
function dent(x: number, z: number) {
  const l = PG.get(pk(Math.floor(x / 1.5), Math.floor(z / 1.5))); if (!l) return 0; let y = 0;
  for (const p of l) {
    const dx = (x - p.x) / p.s, dz = (z - p.z) / p.s; if (dx * dx + dz * dz > 1.2) continue; const c = Math.cos(p.a), s = Math.sin(p.a); const v = dx * s + dz * c, u = dx * c - dz * s; // v forward, u sideways
    let d: number; if (p.kind === 'rex') d = Math.min(pad(u, v, 0, 0.16, 0, 0.42, 0.11), pad(u, v, -0.19, 0.06, 0.48, 0.34, 0.1), pad(u, v, 0.19, 0.06, -0.48, 0.34, 0.1), pad(u, v, 0, -0.2, 0, 0.24, 0.17));
    else if (p.kind === 'hoof') d = Math.min(pad(u, v, 0, 0.1, 0, 0.2, 0.1), pad(u, v, -0.15, 0.06, 0.3, 0.17, 0.09), pad(u, v, 0.15, 0.06, -0.3, 0.17, 0.09), pad(u, v, 0, -0.1, 0, 0.17, 0.17));
    else d = pad(u, v, 0, 0, 0, 0.27, 0.25);
    const depth = p.kind === 'rex' ? 0.13 : p.kind === 'hoof' ? 0.075 : 0.09; y += -depth * smoothstep(1.12, 0.62, d) + depth * 0.34 * smoothstep(0.95, 1.16, d) * smoothstep(1.62, 1.2, d);
  } return y;
}

/* -------------------------------------------------- small relief round the set pieces */
/** log jam: centre and the unit vector of the flood flow */
export const JAM = { x: -62, z: -56, u: [0.86, -0.51] as XZ };
/** scour on the upstream side of the drift pile, a tongue of sand in its lee */
const jam = (x: number, z: number) => { const dx = x - JAM.x, dz = z - JAM.z; if (dx * dx + dz * dz > 500) return 0; const u = dx * JAM.u[0] + dz * JAM.u[1], v = -dx * JAM.u[1] + dz * JAM.u[0]; return 0.5 * smoothstep(1, 0, Math.hypot((u - 6) / (u > 6 ? 12 : 9), v / 4.6)) - 0.34 * smoothstep(1, 0.1, Math.hypot((u + 8.4) / 2.6, v / 5)); };
export const MUMMY = { x: -84, z: -22, ry: 0.35 };
const carcassDrift = (x: number, z: number) => { const c = Math.cos(MUMMY.ry), s = Math.sin(MUMMY.ry), dx = x - MUMMY.x, dz = z - MUMMY.z; if (dx * dx + dz * dz > 64) return 0; const a = dx * c - dz * s, b = dx * s + dz * c; return 0.3 * smoothstep(1, 0.1, Math.hypot((a + 3.1) / 2.2, (b + 0.55) / 1.1)) + 0.42 * smoothstep(1, 0.1, Math.hypot((a - 0.9) / 2.4, (b + 0.95) / 0.85)) - 0.12 * smoothstep(1, 0.2, Math.hypot((a - 0.2) / 3.4, (b - 2.2) / 1.1)); };
export const EGGS: XZ = [20, -54], MAT: XZ = [14, -60];
const scrape = (x: number, z: number) => { const d = Math.hypot((x - EGGS[0]) / 1.1, z - EGGS[1]); return d > 1.2 ? 0 : -0.15 * smoothstep(0.42, 0.1, d) + 0.055 * smoothstep(0.3, 0.52, d) * smoothstep(1.1, 0.6, d); };
/** the leaf mat lies on a mud drape that ends in a small step towards the river */
const matRise = (x: number, z: number) => { const a = (x - MAT[0]) / 2.7, b = (z - MAT[1]) / 1.75; const d = Math.hypot(a, b) + noise2(x * 1.7, z * 1.7) * 0.1; return d > 1.3 ? 0 : 0.13 * smoothstep(1.08, b < 0 ? 0.98 : 0.6, d); };

/* -------------------------------------------------- height */
const core = (x: number, z: number) => smoothstep(300, 190, Math.hypot(x - 10, z + 10));
export function height(x: number, z: number): number {
  const o0 = offset(x, z); const c = core(x, z); let y: number;
  if (o0 < 0) { // outer bank, undercut and ragged
    const o = -o0 + (noise2(x * 0.11, z * 0.11) * 1.5 + noise2(x * 0.31 + 7, z * 0.31) * 0.7) * smoothstep(20, 34, -o0); y = prof(CUT, o);
    y += smoothstep(44, 60, o) * (fbm2(x * 0.05, z * 0.05, 3) * 0.7); const sl = smoothstep(0.42, 0.7, noise2(x * 0.035 + 3.1, 9.7)); y -= sl * 1.5 * smoothstep(50, 43, o) * smoothstep(38, 42, o); // slumps
  } else {
    const o = o0 + noise2(x * 0.045, z * 0.045) * 2.4 * smoothstep(18, 40, o0); const wL = smoothstep(34, 60, x), wW = smoothstep(-96, -140, x), wE = smoothstep(165, 215, x);
    y = wL < 1 ? prof(BAR, o) : 0; if (wL > 0) y = lerp(y, prof(LEVEE, o), wL); const wB = Math.max(wW, wE); if (wB > 0) y = lerp(y, prof(BANK, o), wB);
    if (wL < 1 && o > 55 && o < 88) y += (1 - wL) * smoothstep(-74, -50, x) * 0 + smoothstep(-50, -84, x) * (1 - wL) * 0.75 * smoothstep(56, 66, o) * smoothstep(88, 78, o); // the swale shallows out westwards
    // low dunes and scour on the bar, mounds and hollows on the forest floor
    const bar = smoothstep(24, 32, o) * smoothstep(64, 54, o); y += bar * (noise2(x * 0.16 + z * 0.05, z * 0.34) * 0.11 + noise2(x * 0.045, z * 0.09 + 5) * 0.16);
    { const q = Math.hypot((x + 6) / 4.2, (z + 36.5) / 2.3) + noise2(x * 0.5, z * 0.5) * 0.16; y = lerp(Math.min(y, -1.43 + 0.1 * q), y, smoothstep(0.7, 1.5, q)); } // last puddle
    const fl = smoothstep(80, 96, o); y += fl * (fbm2(x * 0.075 + 3, z * 0.075, 3) * 0.34 + noise2(x * 0.31, z * 0.31) * 0.075);
    // arrival: a slightly higher hump of the old bar, and a low place in the bar crest, so that the river shows through the gap
    y += 0.72 * smoothstep(27, 7, Math.hypot(x, (z - 4) * 1.1)) - 0.3 * smoothstep(48, 53, o) * smoothstep(66, 60, o) * smoothstep(17, 5, Math.abs(x + 7));
    y += jam(x, z) + carcassDrift(x, z) + scrape(x, z) + matRise(x, z);
    if (c > 0) {
      const sp = splay(x, z); if (sp > 0) y = lerp(y, Math.max(y, -0.22 + 0.3 * sp) + 0.16 * sp, smoothstep(0, 0.35, sp)) + sp * noise2(x * 0.2, z * 0.2) * 0.05;
      const cd = distToPolyline(x, z, CREVASSE)[0] + noise2(x * 0.3, z * 0.3) * 0.5; if (cd < 9) { const bed = -0.62 - smoothstep(-18, -46, z) * 1.5; y = Math.min(y, lerp(bed + noise2(x * 0.4, z * 0.4) * 0.06, y, smoothstep(4.3, x > 101.5 && z > -32 && z < -14 ? 5.1 : 7.2, cd))); }
      const ox = oxDist(x, z); if (ox < 24) y = Math.min(lerp(-3.0, y, smoothstep(4, 17, ox)), lerp(y, y - 0.28, smoothstep(24, 15, ox)));
    }
  }
  return y + dent(x, z);
}
/** height plus the closed canopy that stands in for the forest beyond the individually placed trees */
export function farHeight(x: number, z: number) { const y = height(x, z), d = Math.max(Math.abs(x - 26) - 124, Math.abs(z + 4) - 80) + noise2(x * 0.03, z * 0.03) * 8; if (d < 52) return y; const o = Math.abs(offset(x, z)); const k = smoothstep(55, 80, d) * smoothstep(74, 92, o + noise2(x * 0.05 + 7, z * 0.05) * 5); return y + k * (15 + 3 * noise2(x * 0.031, z * 0.031) + 2.5 * noise2(x * 0.11, z * 0.11) + 1.5 * fbm2(x * 0.005, z * 0.005, 2)); }

/* -------------------------------------------------- ground cover */
export const LAYERS = ['litter', 'humus', 'needles', 'mud', 'cracked', 'sand', 'ripple', 'bank'] as const;
/** weights for LAYERS, rgb tint, wetness 0–1 */
export function paint(x: number, z: number, y: number, slope: number): { w: number[]; t: [number, number, number]; wet: number } {
  const o = offset(x, z); const n1 = noise2(x * 0.13, z * 0.13), n2 = noise2(x * 0.41 + 9, z * 0.41), n3 = fbm2(x * 0.035 + 20, z * 0.035, 3); let [litter, humus, needles, mud, cracked, sand, ripple, bank] = [0, 0, 0, 0, 0, 0, 0, 0]; let wet = 0; const t: [number, number, number] = [1, 1, 1];
  const up = y - RIVER_Y;
  const forest = o > 0 ? smoothstep(78, 90, o + n1 * 4 + n2 * 2) : smoothstep(42.5, 46, -o + n2); const lev = o > 0 ? smoothstep(40, 62, x) * smoothstep(40, 50, o + n1 * 3) : 0; const f = Math.max(forest, lev);
  const tr = smoothstep(7.5, 3, Math.hypot((x + 24.5) / 1.6, z + 73)), hp = smoothstep(1, 0.6, Math.hypot((x - 41) / 15, (z + 73) / 8));
  if (o > 0) {
    const open = 1 - f; const lo = smoothstep(1.35, 0.5, up + n1 * 0.25); const sw = smoothstep(58, 64, o + n1 * 2) * smoothstep(84, 75, o + n1 * 3) * smoothstep(-82, -60, x) * smoothstep(44, 30, x);
    const rp = smoothstep(-0.12, 0.3, noise2(x * 0.06 - 4, z * 0.11) + n2 * 0.2); sand += open * (1 - lo) * (1 - sw) * (1 - rp * 0.55); ripple += open * (lo * 1.1 + (1 - lo) * (1 - sw) * rp); const drape = smoothstep(0.1, 0.5, noise2(x * 0.07 + 2.2, z * 0.17) + n2 * 0.25) * open; mud += drape * (0.9 * lo + 0.35) * (1 - sw); // mud left by falling water
    cracked += open * sw * 1.5 + drape * (1 - lo) * 0.5;
    // wrack lines: bits of leaf and bark left at each pause of the falling river
    for (const [lv, k] of [[0.42, 0.6], [0.86, 0.8], [1.34, 1]] as const) { const e = Math.abs(up - lv - n1 * 0.13 - n2 * 0.05); const q = smoothstep(0.075, 0.015, e) * smoothstep(-0.25, 0.25, noise2(x * 0.19 + lv * 7, z * 0.19)) * open * (1 - sw) * k; litter += q * 0.75; for (let i = 0; i < 3; i++) t[i] *= 1 - q * 0.22; }
    const damp = smoothstep(0.95, 0.15, up) * open; for (let i = 0; i < 3; i++) t[i] *= 1 - damp * [0.12, 0.14, 0.18][i]; mud += open * sw * smoothstep(-1.12, -1.3, y) * 2.2; wet = Math.max(smoothstep(0.55, 0.02, up), sw * smoothstep(-1.13, -1.27, y), drape * lo * 0.45);
    mud += tr * open * 2.5; wet = Math.max(wet, tr * 0.35); mud += hp * open * 2; wet = Math.max(wet, hp * 0.5);
  } else { ripple += 1 - f; }
  // forest floor: leaves over dark mud, needles under the swamp conifers, bare wet mud by still water
  const ox = o > 60 ? oxDist(x, z) : 99; const con = o > 0 ? smoothstep(34, 16, ox + n1 * 5) : 0; const td = o > 0 && o < 200 && Math.abs(x) < 170 ? trail(x, z) : 99; const worn = smoothstep(2.0, 0.5, td + n2 * 0.8);
  litter += f * (1 - con) * (0.75 + 0.5 * n3 + 0.4 * n1); humus += f * (0.42 - 0.5 * n3 - 0.3 * n2 + worn * 0.5) * (1 - con * 0.4); needles += f * con * (0.9 + 0.4 * n1); const shore = smoothstep(-1.45, -1.78, y + n2 * 0.06) * f; mud += shore * 2.4 + f * worn * 0.25; wet = Math.max(wet, shore, f * smoothstep(-0.9, -1.5, y) * 0.5);
  const sp = splay(x, z); if (o > 0 && sp > 0.02) { const k = smoothstep(0.05, 0.4, sp + n1 * 0.12 + n2 * 0.06); litter *= 1 - k * 0.94; humus *= 1 - k; needles *= 1 - k; sand += k * 1.2; }
  if (o > 0 && x > 80) { const cd = distToPolyline(x, z, CREVASSE)[0]; if (cd < 8) { const k = smoothstep(7, 4.4, cd + n2 * 0.5); litter *= 1 - k; humus *= 1 - k; sand += k; } }
  const gl = o > 0 ? smoothstep(1.1, 0.5, Math.hypot((x + 50) / 13, (z - 15) / 10) + n1 * 0.2) : 0; humus += gl * 1.3; mud += gl * 0.5; litter *= 1 - gl * 0.6;
  // steep earth: brown topsoil, grey and grey-green mudstone, tan channel sand at the foot
  const st = smoothstep(0.1, 0.3, slope) * (o > 0 && x < 80 ? 1 - Math.max(tr, hp) : 1); if (st > 0) { const k = 1 - st; litter *= k; humus *= k; needles *= k; sand *= k; ripple *= k; mud *= k; cracked *= k; bank += st * 1.3; const b = (y + n2 * 0.18 + n1 * 0.15); const col: [number, number, number] = b > 0.1 ? [0.62, 0.5, 0.38] : b > -0.95 ? [0.98, 0.95, 0.88] : b > -1.7 ? [0.82, 0.9, 0.78] : b > -2.1 ? [0.5, 0.42, 0.37] : [1.45, 1.26, 0.95]; const mixK = st * (o < 0 || x > 80 ? 1 : 0.3); for (let i = 0; i < 3; i++) t[i] = lerp(1, col[i], mixK); wet = Math.max(wet, st * smoothstep(0.7, 0, up)); }
  const dry = 1 + n3 * 0.22 + n1 * 0.06; for (let i = 0; i < 3; i++) t[i] *= dry; return { w: [litter, humus, needles, mud, cracked, sand, ripple, bank].map(v => Math.max(0, v)), t, wet: clamp(wet) };
}

/* -------------------------------------------------- where the visitor may go */
const EDGE: XZ[] = [[-96, -30], [-88, -52], [-60, -76], [-20, -86], [40, -88], [84, -74], [120, -58], [146, -46], [150, -14], [146, 30], [128, 52], [96, 66], [60, 69], [20, 72], [-20, 71], [-50, 64], [-76, 50], [-92, 30], [-98, 4]];
/** solid ground or water shallower than about half a metre, inside the explored area */
export const walkable = (x: number, z: number) => { if (!inPoly(x, z, EDGE)) return false; const y = height(x, z); return y > (offset(x, z) < 60 ? RIVER_Y : OXBOW_Y) - 0.42; };
