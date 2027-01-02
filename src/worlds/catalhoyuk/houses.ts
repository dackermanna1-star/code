/**
 * House shells and the roofscape: each excavated house keeps its own four walls on its excavated outline, with a clay roof,
 * hatch over the south-east corner and refuse packed into the gaps. Everything outside the excavated block is infill by rule.
 */
import * as THREE from 'three';
import type { Stage } from '../../core/Stage.ts';
import type { Builder, Proto } from '../../kit/Builder.ts';
import { noise2, rng, smoothstep, clamp } from '../../kit/noise.ts';
import { houses, openSpaces, type House } from './site.ts';
import { bbox, bump, centroid, edges, log, offset, rect, rolled, sd, sheet, type P2, type V3 } from './geom.ts';
import { weave } from './objects.ts';
import { ground, laneDist, mound, PLAIN } from './terrain.ts';

export const H: Record<string, House> = Object.fromEntries(houses.map(h => [h.id, h]));
/** wall thickness from the building reports */
export const WALL: Record<string, number> = { B1: 0.4, B77: 0.33, B52: 0.35, B49: 0.3, B59: 0.35, B59N: 0.35, B108: 0.32, B113: 0.32, B114: 0.3, SP88: 0.3, SP89: 0.3, B82: 0.3, B48: 0.3, B64: 0.45, B55: 0.5 };
/** direction in which each roof drains (a few per cent, no spouts) */
const FALL: Record<string, P2> = { B1: [-0.3, -1], B112: [0.2, 1], B128: [1, 0], B102: [1, -0.3], B3: [-1, 0], B114: [0, -1], SP88: [0, -1], SP89: [1, 0], B77: [0, -1], B108: [-1, 0], B113: [1, 0.2], WH: [-1, 0], B52: [-0.6, 1], B49: [1, 0.3], B82: [0, 1], B48: [1, 0], B64: [-1, 0.4], B55: [-1, 1], B59: [-1, 0], B59N: [-1, 0] };
export interface Hatch { c: P2; rot: number; w: number; d: number; poly: P2[]; open: boolean; smoke: number }
const SE: Record<string, number> = { B54: 4, B52: 4, B49: 4, B59N: 4 };
/** Opening over the south-east corner. u = along the south wall to the east, n = to the north. */
export function hatchOf(h: House, inner = offset(h.poly, -(WALL[h.id] ?? 0.35)), o: { w?: number; d?: number; du?: number; dn?: number; corner?: P2; rot?: number } = {}): Hatch {
  const i = SE[h.id] ?? 2, q = o.corner ?? inner[i], sw = inner[(i + 1) % inner.length], w = o.w ?? 1.25, d = o.d ?? 0.9; const a = o.rot !== undefined ? o.rot * Math.PI / 180 : Math.atan2(q[1] - sw[1], q[0] - sw[0]); const u: P2 = [Math.cos(a), Math.sin(a)], n: P2 = [Math.sin(a), -Math.cos(a)]; const du = (o.du ?? 0.12) + w / 2, dn = (o.dn ?? 0.1) + d / 2; const c: P2 = [q[0] - u[0] * du + n[0] * dn, q[1] - u[1] * du + n[1] * dn]; return { c, rot: a * 180 / Math.PI, w, d, poly: rect(c[0], c[1], w, d, a * 180 / Math.PI), open: true, smoke: 0 };
}
export const hatches: Record<string, Hatch> = {};
for (const h of houses) hatches[h.id] = hatchOf(h);
hatches.B52 = hatchOf(H.B52, undefined, { corner: [5.42, 23.86], rot: 6.3 }); hatches.B114.open = hatches.B48.open = hatches.B64.open = hatches.B128.open = false;
for (const [k, v] of Object.entries({ B1: 1, B112: 1, B3: 0.7, B77: 1, B113: 0.9, B52: 1, WH: 0.8, B82: 0.9, B59: 1, B67: 1, B45: 0.9, B102: 0.6 })) hatches[k].smoke = v;

const REPAIR = rect(11.35, 3.35, 1.05, 0.8, 6);
/** walking level of a roof */
export function roofLevel(h: House) { const f = FALL[h.id] ?? [0, 1], l = Math.hypot(...f), c = centroid(h.poly); return (x: number, z: number) => { const e = smoothstep(0.05, 0.9, -sd(x, z, h.poly)); return h.roofY - ((x - c[0]) * f[0] + (z - c[1]) * f[1]) / l * 0.018 * e + bump(x, z) * 0.045 * e + noise2(x * 4.1, z * 4.1) * 0.005; }; }
/** roof height at a place, for things standing on roofs */
export function roofAt(x: number, z: number) { for (const h of houses) if (sd(x, z, h.poly) < 0.1) return roofLevel(h)(x, z); return ground(x, z); }

/* ---------------------------------------------------------------- pieces */
export function notched(b: Builder, L: number): Proto { return b.proto(() => b.with({ s: 'wood', bevel: 0.01, wobble: 0 }, () => log(b, L))); }
/** Place a climbing timber: foot → leaning direction (dx,dz), reaching `top`; returns the point where it passes the top level. */
export function climb(b: Builder, foot: V3, dir: P2, top: number, deg = 75, over = 0.7): V3 { const a = deg * Math.PI / 180, l = Math.hypot(...dir), H0 = top - foot[1]; const L = (H0 + over) / Math.sin(a), run = H0 / Math.tan(a); b.stamp(notched(b, L), { x: foot[0], y: foot[1], z: foot[2], ry: Math.atan2(-dir[1], dir[0]), rz: -(Math.PI / 2 - a) }); return [foot[0] + dir[0] / l * run, top, foot[2] + dir[1] / l * run]; }

/** wall ring in plan: one wall per polygon edge, corners closed. Faces turned to the inside of the masonry are never seen and left out. */
export function ring(b: Builder, poly: P2[], y0: number, y1: number, t: number, o: { skip?: number[]; stretch?: number; /** edge → hole at a point of the plan */ holes?: Record<number, { p: P2; w: number; y: number; h: number }> } = {}) {
  edges(poly).forEach(([p, q], i) => {
    if (o.skip?.includes(i)) return; const k = o.stretch ?? 1, L = Math.hypot(q[0] - p[0], q[1] - p[1]), e = t / 2 + 0.02, H = o.holes?.[i]; const a = -Math.atan2(q[1] - p[1], q[0] - p[0]);
    b.at({ x: p[0], z: p[1], y: y0, ry: a, sx: k }, () => { if (H) b.wall([0, 0], [L / k, 0], { h: y1 - y0, t, ext: e / k, openings: [{ at: ((H.p[0] - p[0]) * (q[0] - p[0]) + (H.p[1] - p[1]) * (q[1] - p[1])) / L / k, w: H.w / k, h: H.h, sill: H.y - y0 }] }); else b.box((L + e * 2) / k, y1 - y0, t, { x: L / k / 2, skip: 'z+ y+ y-' }); });
  });
}

/** kerb, timber frame and (for houses not open to visitors) the dark shaft with its ladder */
function hatch(s: Stage, h: House, k: Hatch, used: boolean) {
  const b = s.b, Y = roofLevel(h)(...k.c), t = h.use === 'enter' ? 0.5 : 0.35; b.at({ x: k.c[0], y: Y, z: k.c[1], ry: -k.rot * Math.PI / 180 }, () => {
    const w = k.w, d = k.d; b.with({ s: 'roof', wobble: 0.022, seg: 0.22, bevel: 0.05, ev: 'C', collide: false, tint: '#e9dcc4' }, () => { b.box(w + 0.44, 0.19, 0.21, { z: -d / 2 - 0.1, y: -0.04 }); b.box(w + 0.44, 0.17, 0.21, { z: d / 2 + 0.1, y: -0.04 }); b.box(0.21, 0.18, d + 0.02, { x: -w / 2 - 0.1, y: -0.04 }); b.box(0.21, 0.18, d + 0.02, { x: w / 2 + 0.1, y: -0.04 }); });
    b.with({ s: 'soot', bevel: 0.012, wobble: 0, collide: false, ev: 'C' }, () => { const y = -t - 0.03, H1 = t + 0.13; for (const z of [-1, 1]) b.box(w + 0.06, H1, 0.07, { z: z * (d / 2 - 0.03), y, rnd: true }); for (const x of [-1, 1]) b.box(0.07, H1 - 0.01, d, { x: x * (w / 2 - 0.03), y, rnd: true }); });
    if (h.use === 'roof' && k.open) { const D = h.roofY - h.floorY; b.with({ s: 'soot', bevel: 0, wobble: 0, collide: false, tint: '#8a8078' }, () => { for (const z of [-1, 1]) b.box(w + 0.1, D - t, 0.08, { z: z * (d / 2 + 0.02), y: -D }); for (const x of [-1, 1]) b.box(0.08, D - t, d, { x: x * (w / 2 + 0.02), y: -D }); b.box(w, 0.1, d, { y: -D }); }); b.with({ collide: false }, () => climb(b, [w / 2 - 0.2 - D / Math.tan(1.31), -D, 0.18], [1, 0], 0)); }
    if (k.open) b.blocker(w + 0.25, 0.9, d + 0.25, { y: 0 });
    if (!k.open) { b.with({ s: 'mat', tint: '#e2d2a8', wobble: 0.03, seg: 0.25, bevel: 0.03, ev: 'D', collide: true }, () => b.at({ y: 0.13, rz: 0.02 }, () => { b.box(w + 0.36, 0.05, d + 0.3); b.with({ s: 'reed', tint: '#ffffff' }, () => weave(b, w + 0.34, d + 0.28, 0.054)); })); b.with({ s: 'wood', lod: 'near', collide: false }, () => { b.tube([[-w / 2 - 0.2, 0.22, -0.2], [w / 2 + 0.25, 0.21, -0.14]], 0.035, 6); b.tube([[-w / 2 - 0.16, 0.22, 0.24], [w / 2 + 0.2, 0.21, 0.2]], 0.03, 6); }); }
    else if (used) b.with({ s: 'mat', tint: '#e2d2a8', wobble: 0.03, seg: 0.3, bevel: 0.02, ev: 'D', collide: false, lod: 'near' }, () => b.at({ x: -w - 0.75, z: -0.05, y: 0.02, rz: 0.03, ry: 0.12 }, () => { b.box(w + 0.1, 0.04, d + 0.1); b.with({ s: 'reed', tint: '#ffffff' }, () => weave(b, w + 0.08, d + 0.08, 0.044)); }));
  });
  if (k.smoke) s.smoke([k.c[0], Y + 0.1, k.c[1]], 0.75 * k.smoke + 0.3, 3.5 + 2.5 * k.smoke, '#c4beb4');
}
/** collision for the rolled roof edge */
function rim(b: Builder, poly: P2[], top: (x: number, z: number) => number) { const A = offset(poly, 0.08), B = offset(poly, -0.37); edges(A).forEach(([p, q], i) => { const u = B[i], v = B[(i + 1) % B.length]; const P = [p, q, v, u].flatMap(c => [c[0], top(c[0], c[1]), c[1]]); b.collider(P, [0, 2, 1, 0, 3, 2]); }); }
const neighbour = (x: number, z: number, self: string, r: number) => houses.find(o => o.id !== self && sd(x, z, o.poly) < r);

/** the one opening between two houses' outer walls: Building 59 and its back store */
const PASS: Record<string, Record<number, { p: P2; w: number; y: number; h: number }>> = { B59: { 0: { p: [-10.64, 24.95], w: 0.8, y: -1.41, h: 1.0 } }, B59N: { 4: { p: [-10.64, 24.95], w: 0.8, y: -1.41, h: 1.0 } } };
/* ---------------------------------------------------------------- excavated block */
export function buildBlock(s: Stage) {
  const b = s.b;
  for (const h of houses) {
    const enter0 = h.use === 'enter', t = enter0 ? 0.17 : WALL[h.id] ?? 0.35, k = hatches[h.id], top = roofLevel(h), enter = h.use === 'enter'; const c = centroid(h.poly); const seed = (h.poly[0][0] * 7.3 + h.poly[0][1] * 3.1) % 1; const warm = ['#ffffff', '#f4ead8', '#efe6da', '#fff6e6'][Math.abs(Math.floor(seed * 4)) % 4];
    // outer walls: bare mudbrick, one brick thick, stretched so that bricks are about .6 m long
    b.with({ s: 'brick', ev: h.grade, wobble: 0.035, seg: 0.55, bevel: 0.03, tint: warm }, () => ring(b, offset(h.poly, -(t - 0.05) / 2), h.floorY - 0.35, h.roofY - 0.33, t - 0.05, { stretch: 1.5, holes: PASS[h.id] }));
    // roof edge: packed clay over reeds, standing slightly proud
    b.with({ s: 'roof', ev: 'C', wobble: 0.03, seg: 0.5, bevel: 0.04, collide: !enter }, () => ring(b, offset(h.poly, -0.13), h.roofY - 0.36, h.roofY - 0.05, 0.34)); b.with({ s: 'reed', ev: 'B', wobble: 0.02, seg: 0.5, bevel: 0.01, collide: false, lod: 'near' }, () => ring(b, offset(h.poly, -0.02), h.roofY - 0.41, h.roofY - 0.35, 0.14));
    // roof surface: patched, trodden paler around the hatch, sooty at its rim
    const holes = k.open ? [k.poly] : []; if (h.id === 'B3') holes.push(REPAIR);
    const un = h.id === 'B102' || h.id === 'B64'; b.with({ s: 'roof', ev: h.id === 'B3' ? 'A' : 'B', tint: un ? '#dcd6ca' : warm }, () => { const tone = (x: number, z: number) => { const d = Math.hypot(x - k.c[0], z - k.c[1]); const e = -sd(x, z, h.poly); return 0.96 + noise2(x * 0.7 + seed * 9, z * 0.7) * 0.13 + (noise2(x * 0.33 + 4, z * 0.33) > 0.42 ? 0.1 : 0) + 0.1 * smoothstep(2.6, 1, d) - 0.36 * smoothstep(1.05, 0.65, d) * (k.smoke ? 1 : 0.4) - 0.1 * smoothstep(0.5, 0.15, e); }; sheet(b, offset(h.poly, -0.36), top, { step: 0.45, holes, uv: [seed * 5, seed * 3], tone }); rim(b, h.poly, top); if (enter) b.with({ s: 'soot', wobble: 0 }, () => sheet(b, offset(h.poly, -0.06), (x, z) => top(x, z) - 0.1, { step: 1.2, holes: k.open ? [k.poly] : [], down: true, collide: false })); /* underside that stops the sun */ rolled(b, h.poly, [[-0.44, -0.02], [-0.35, 0.006], [-0.25, 0.02], [-0.16, 0.075], [-0.07, 0.09], [0.01, 0.045], [0.05, -0.04], [0.04, -0.13]], top, (x, z) => neighbour(x, z, h.id, 0.6) ? 0.3 : 1, { tone, uv: [seed * 3, seed] }); });
    // rolled clay lip on free edges; invisible rail there so that nobody walks off a 3 m drop
    edges(h.poly).forEach(([p, q]) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, n = Math.max(1, Math.round(L / 0.5)); const run: { f: number; free: boolean; pts: V3[] }[] = []; for (let i = 0; i <= n; i++) { const d = Math.min(L - 0.05, Math.max(0.05, i / n * L)), x = p[0] + ux * d, z = p[1] + uz * d; const nb = neighbour(x + uz * 0.55, z - ux * 0.55, h.id, 0.05), free = !nb; const X = x - uz * 0.07, Z = z + ux * 0.07; const last = run.at(-1); const P: V3 = [X, top(X, Z) + (free ? 0.03 : 0), Z]; if (last && last.free === free) last.pts.push(P); else { if (last) last.pts.push(P); run.push({ f: d, free, pts: [P] }); } }
      for (const r of run) { if (r.pts.length < 2) continue; if (r.free) { const a = r.pts[0], e = r.pts.at(-1); b.at({ x: (a[0] + e[0]) / 2, y: h.roofY - 0.2, z: (a[2] + e[2]) / 2, ry: -Math.atan2(uz, ux) }, () => b.blocker(Math.hypot(e[0] - a[0], e[2] - a[2]) + 0.1, 1.3, 0.08)); } } });
    hatch(s, h, k, true); void c;
  }
  // refuse and mud packed into the gaps between houses
  const gap = (y: number, p: P2[], h = 1.4) => b.with({ s: 'midden', ev: 'B', tint: '#d8cdbd' }, () => { b.slab(p, h, { y: y - h }); sheet(b, p, (x, z) => y + 0.03 + bump(x * 2, z * 2) * 0.03, { step: 0.4 }); });
  gap(-0.66, [[2.45, -3.35], [3.05, -4.0], [2.95, 0.5], [2.15, 0.75]]); gap(0.24, [[-4.6, 7.85], [-4.0, 7.85], [-3.95, 16.75], [-4.6, 16.35]]); gap(0.36, [[3.15, 10.15], [3.5, 10.15], [3.9, 18.15], [3.3, 17.15], [3.25, 12.6]]); gap(-0.56, [[3.35, 9.85], [8.2, 10.35], [10.45, 10.75], [13.3, 11.05], [13.2, 11.4], [10.0, 11.2], [3.35, 10.3]]); gap(0.42, [[3.35, 17.35], [3.8, 18.0], [7.95, 18.7], [6.7, 19.05], [3.35, 18.8]]); gap(0.22, [[7.9, 18.7], [8.55, 18.65], [8.3, 19.8], [6.7, 19.6], [6.6, 18.9]]); gap(0.5, [[-4.05, 16.65], [3.45, 17.05], [3.45, 17.5], [0.05, 17.2], [-0.05, 17.3], [-4.1, 16.85]]); gap(0.1, [[9.6, 26.3], [10.35, 23.9], [10.6, 24.0], [9.9, 26.4]]); gap(-0.4, [[8.5, 1.5], [9.0, 1.3], [9.0, 1.75], [8.55, 1.9]]); gap(-0.5, [[9.6, -3.9], [10.0, -3.8], [9.75, -2.1], [9.5, -1.5], [8.75, 1.6], [8.5, 1.5]]); gap(0.6, [[3.15, 12.45], [3.3, 12.75], [-4.05, 12.75], [-4.05, 12.45]]);
  buildSteps(s); buildYards(s); buildRepair(b);
}
/** mud step blocks where neighbouring roofs differ by more than a stride */
export const STEPS: { at: P2; yaw: number; from: string; n: number; rise: number; w: number }[] = [
  { at: [3.22, -1.3], yaw: 90, from: 'B112', n: 1, rise: 0.3, w: 1.2 }, { at: [12.0, 1.38], yaw: 0, from: 'B128', n: 1, rise: 0.27, w: 1.3 }, { at: [12.9, -2.55], yaw: 0, from: 'B102', n: 1, rise: 0.3, w: 1.2 }, { at: [9.75, 8.38], yaw: 180, from: 'SP88', n: 2, rise: 0.27, w: 0.85 },
  { at: [8.95, 10.25], yaw: 0, from: 'SP88', n: 3, rise: 0.26, w: 0.8 }, { at: [3.95, 8.8], yaw: 90, from: 'B114', n: 3, rise: 0.29, w: 1.0 }, { at: [7.0, 20.85], yaw: 90, from: 'B49', n: 1, rise: 0.27, w: 1.2 }, { at: [9.75, 25.0], yaw: -75, from: 'B82', n: 1, rise: 0.25, w: 1.1 }, { at: [-10.3, 24.62], yaw: 0, from: 'B59N', n: 3, rise: 0.28, w: 1.0 },
];
function buildSteps(s: Stage) { const b = s.b; b.with({ s: 'render', ev: 'C', wobble: 0.025, seg: 0.25, bevel: 0.05 }, () => { for (const q of STEPS) { const a = q.yaw * Math.PI / 180; for (let i = 0; i < q.n; i++) { const k = q.n - i, d = i * 0.33; const x = q.at[0] - dirX(q.yaw) * d, z = q.at[1] - dirZ(q.yaw) * d; b.box(q.w * (1 - i * 0.04), k * q.rise + 0.12, 0.4, { x, z, y: H[q.from].roofY - 0.1, ry: -a }); } } }); }
/** unit vector of the walking direction up the steps; yaw 0 = south (+z), 90 = west, 180 = north, −75 = east */
const dirX = (yaw: number) => -Math.sin(yaw * Math.PI / 180), dirZ = (yaw: number) => Math.cos(yaw * Math.PI / 180);

/** Section cut for a repair on the roof of Building 3: clay coats about a centimetre thick, some scorched (AR 1998). */
function buildRepair(b: Builder) {
  const Y = roofLevel(H.B3)(11.35, 3.35) + 0.01, tn = ['#f6ead0', '#d8b58c', '#efe4cb', '#b87858', '#f2e7cf', '#77685c', '#e9dabb', '#d9a67e', '#f0e6d2', '#8b7464']; b.at({ x: 11.35, y: Y, z: 3.35, ry: -6 * Math.PI / 180 }, () => b.with({ s: 'roof', ev: 'A', bevel: 0.004, wobble: 0, collide: false }, () => { for (let i = 0; i < 10; i++) { const w = 1.05 - i * 0.05, d = 0.8 - i * 0.05, y = -0.011 * (i + 1) - 0.004, t = 0.03; b.with({ tint: tn[i] }, () => { b.box(w, 0.011, t, { z: -d / 2 + t / 2, y }); b.box(w, 0.011, t, { z: d / 2 - t / 2, y }); b.box(t, 0.011, d - t * 2, { x: -w / 2 + t / 2, y }); b.box(t, 0.011, d - t * 2, { x: w / 2 - t / 2, y }); }); } b.with({ tint: '#a08a6a', collide: true }, () => b.box(0.62, 0.05, 0.38, { y: -0.17 })); b.with({ s: 'reed', lod: 'near' }, () => b.box(0.3, 0.012, 0.2, { y: -0.122, x: -0.1 })); }));
  // fresh clay and straw ready beside the cut
  b.at({ x: 12.35, y: roofAt(12.35, 3.5), z: 3.5 }, () => { b.with({ s: 'render', wobble: 0.05, seg: 0.14, bevel: 0.05, ev: 'C', collide: false, tint: '#b9a488', rough: -0.12 }, () => b.sphere(0.3, { sy: 0.5, seg: 8 })); });
}
function buildYards(s: Stage) {
  const b = s.b; const wall = (p: P2, q: P2, h: number, t: number, sk = 'brick') => { const y = Math.min(ground(...p), ground(...q)) - 0.25; b.with({ s: sk, wobble: 0.06, seg: 0.3, bevel: 0.08 }, () => b.wall(p, q, { h: h + 0.25, h2: h * (0.75 + 0.2 * Math.abs(Math.sin(p[0] * 9))) + 0.25, t, y, ext: t / 2 })); };
  // Space 90: walled open yard, walls 1.2–1.6 m above ground (AR 2006, 2008)
  b.set({ ev: 'B' }); wall([-4.35, 16.95], [-4.9, 19.6], 1.6, 0.34); wall([-4.9, 19.6], [-5.35, 22.05], 1.45, 0.34); wall([-5.3, 22.15], [-3.3, 22.85], 1.35, 0.34); wall([-3.3, 22.85], [-1.55, 23.45], 1.25, 0.34);
  // plot of Building 131: burnt stub walls standing 0.2–0.5 m out of the packed rubble (AR 2015, 2016)
  b.with({ tint: '#f0c8ac' }, () => { wall([-6.0, 3.3], [-3.4, 3.1], 0.42, 0.36); wall([-1.4, 3.0], [1.5, 3.25], 0.3, 0.36); wall([1.6, 3.3], [1.85, 5.2], 0.36, 0.34); wall([-6.1, 3.4], [-6.4, 6.3], 0.46, 0.36); wall([-3.0, 3.3], [-3.05, 5.0], 0.22, 0.3); });
  const r = rng(131); b.with({ s: 'rubble', ev: 'B', lod: 'near', collide: false }, () => { for (let i = 0; i < 170; i++) { const x = -6.9 + r() * 10, z = 2.9 + r() * 4.3; if (sd(x, z, openSpaces[1].poly) > -0.2) continue; const q = 0.05 + r() * r() * 0.17; b.with({ tint: ['#ffffff', '#d8b09a', '#9a8f88', '#6a625c'][Math.floor(r() * 4)], wobble: q * 0.2, seg: q * 0.5, bevel: q * 0.2 }, () => b.box(q * 1.5, q * 0.6, q, { x, z, y: ground(x, z) - q * 0.15, ry: r() * 6, rz: (r() - 0.5) * 0.5, rnd: true })); } });
  b.at({ x: -0.7, y: ground(-0.7, 7), z: 7.05 }, () => b.with({ s: 'rubble', wobble: 0.04, seg: 0.15, bevel: 0.04, ev: 'A', tint: '#e8c0a0' }, () => { b.lathe([[0.46, -0.1], [0.5, 0.12], [0.44, 0.26], [0.33, 0.24], [0.34, 0], [0, 0.02]], 14, { a0: 0.3, a1: 5.2 }); }));
  // Space 291: strip of brick and mud added to hold the eroding foot of B.52's south wall (AR 2008)
  b.with({ s: 'render', wobble: 0.06, seg: 0.3, bevel: 0.1, ev: 'A' }, () => { b.box(3.3, 1.1, 0.5, { x: 1.95, z: 26.02, y: ground(2, 26.4) - 0.3, ry: -0.11, taperZ: 0.6, taper: 0.97 }); });
  // buttress against B.55
  b.with({ s: 'render', wobble: 0.06, seg: 0.3, bevel: 0.1, ev: 'A' }, () => b.box(1.3, 2.1, 0.5, { x: 3.15, z: 28.7, y: -2, ry: -0.36, taperZ: 0.55 }));
}

/* ---------------------------------------------------------------- infill */
export interface Infill { poly: P2[]; c: P2; rot: number; w: number; d: number; y: number; base: number; kind: 'used' | 'unused' | 'shell'; near: number; h: Hatch }
function touches(a: P2[], q: P2[], m: number) { const A = bbox(a), B = bbox(q); if (A[0] - m > B[2] || B[0] - m > A[2] || A[1] - m > B[3] || B[1] - m > A[3]) return false; const test = (p: P2[], o: P2[]) => { for (const [u, v] of edges(p)) { const n = Math.ceil(Math.hypot(v[0] - u[0], v[1] - u[1]) / 0.9); for (let i = 0; i < n; i++) if (sd(u[0] + (v[0] - u[0]) * i / n, u[1] + (v[1] - u[1]) * i / n, o) < m) return true; } return false; }; return test(a, q) || test(q, a); }
/**
 * Houses beyond the excavation grow outward from the excavated block, wall against wall with a hand's breadth between them, leaving yards and
 * middens where a noise mask says so: 4–9 × 4–7 m, turned like their neighbours, about two fifths of the ground roofed, a third out of use.
 */
export function planInfill(): Infill[] {
  const r = rng(6500), out: Infill[] = []; const fixed: P2[][] = [...houses.map(h => h.poly), ...openSpaces.slice(0, 5).map(o => o.poly)]; const queue: P2[][] = houses.map(h => h.poly).sort((p, q) => Math.hypot(...centroid(p)) - Math.hypot(...centroid(q)));
  queue.push(rect(-40, 150, 6, 5, 12), rect(-10, 172, 6, 5, 8));
  const grid = new Map<string, P2[][]>(), cellOf = (x: number, z: number) => Math.floor(x / 12) + ',' + Math.floor(z / 12); const near = (x: number, z: number) => { const a: P2[][] = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const g = grid.get((Math.floor(x / 12) + i) + ',' + (Math.floor(z / 12) + j)); if (g) a.push(...g); } return a; };
  const put = (cx: number, cz: number, w: number, d: number, rot: number) => {
    const t = rect(cx, cz, w, d, rot); if (laneDist(cx, cz) < 2.6 || t.some(c => laneDist(...c) < 1.9) || edges(t).some(([m, n2]) => laneDist((m[0] + n2[0]) / 2, (m[1] + n2[1]) / 2) < 1.9)) return null; if (fixed.some(f => touches(t, f, 0.1)) || near(cx, cz).some(f => touches(t, f, 0.07))) return null;
    const g = t.map(c => ground(...c)), lo = Math.min(...g), hi = Math.max(...g), k0 = r(); const kind = k0 < 0.07 ? 'shell' : k0 < 0.34 ? 'unused' : 'used'; const y = (lo + hi) / 2 + 2.2 + r() * 0.9 + noise2(cx * 0.1, cz * 0.1) * 0.35; const ar = rot * Math.PI / 180, du = w / 2 - 1.1, dv = d / 2 - 0.9; const hc: P2 = [cx + Math.cos(ar) * du - Math.sin(ar) * dv, cz + Math.sin(ar) * du + Math.cos(ar) * dv];
    const q: Infill = { poly: t, c: [cx, cz], rot, w, d, y, base: lo - 0.9, kind, near: Math.hypot(cx / 0.9, cz - 24), h: { c: hc, rot, w: 1.2, d: 0.9, poly: rect(hc[0], hc[1], 1.2, 0.9, rot), open: kind === 'used' && r() < 0.8, smoke: 0 } }; out.push(q); queue.push(t); const k = cellOf(cx, cz); let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(t); return q;
  };
  // west of the lane and south of Building 59 nothing was excavated at this level: start clusters there too
  for (const q of [[-19.2, 4.5, 7.2, 5.6, 6], [-18.6, 11.4, 6.4, 5.8, 3], [-20.5, -9, 6.8, 5.2, 11], [-19.2, -24, 6, 5.4, 9], [-14.6, 36.4, 7.4, 5.8, 2], [-25.5, 22, 6.2, 5.4, 4], [-7.6, 41.5, 6.4, 5.8, 12], [-26, 33, 6.6, 6, 5]] as [number, number, number, number, number][]) put(...q);
  for (let qi = 0; qi < queue.length && out.length < 340; qi++) {
    const P = queue[qi]; const seed = qi < houses.length + 2; for (const [p, q] of edges(P)) {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L; if (L < 2.4) continue;
      for (let n = 0; n < (L > 6 ? 2 : 1) + 1; n++) {
        let along = 4.4 + r() * 4, deep = 4.2 + r() * 2.6; const gap = 0.1 + r() * r() * 0.9, t0 = (r() * 0.9 + 0.05) * L, tw = (r() - 0.5) * 0.11; const a = Math.atan2(uz, ux) + tw; const rotRaw = a * 180 / Math.PI; let rot = ((rotRaw % 90) + 90) % 90; if (rot > 45) rot -= 90; const swap = Math.abs(Math.cos(a)) < 0.7; if (rot < -7 || rot > 24) rot = 6 + (r() - 0.5) * 8;
        for (let q2 = 0; q2 < 3; q2++) { const cx = p[0] + ux * t0 + uz * (deep / 2 + gap), cz = p[1] + uz * t0 - ux * (deep / 2 + gap); const w = swap ? deep : along, d = swap ? along : deep; along *= 0.87; deep *= 0.9; if (w < 3.6 || d < 3.2) break; if (mound(cx, cz) < PLAIN + 6 + noise2(cx * 0.05, cz * 0.05) * 1.8) break; if (noise2(cx * 0.075 + 2, cz * 0.075 + 5) > 0.24 && !(seed && r() < 0.3)) break; if (put(cx, cz, w, d, rot)) break; }
      }
    }
  }
  return out;
}
export function buildInfill(s: Stage, list: Infill[]) {
  const b = s.b, r = rng(77); const tints = ['#ffffff', '#f3e8d6', '#e9e2d6', '#fff2de', '#ddd6ca']; let smokes = 0;
  for (const q of list) {
    const tn = tints[Math.floor(r() * tints.length)], n1 = q.near < 52, H0 = q.y - q.base; const C = { x: q.c[0], z: q.c[1], ry: -q.rot * Math.PI / 180 };
    if (q.kind === 'shell') { b.with({ s: 'brick', ev: 'D', tint: tn, wobble: n1 ? 0.07 : 0, seg: 0.6, bevel: 0.08 }, () => edges(offset(q.poly, -0.18)).forEach(([p, e], i) => { const g = Math.min(ground(...p), ground(...e)) - 0.6; b.wall(p, e, { h: 1.1 + r() * 1.2, h2: 0.9 + r() * 1.1, t: 0.36, y: g, ext: 0.18 }); void i; })); continue; }
    if (!n1) { b.with({ s: 'render', ev: 'D', tint: tn, bevel: 0, wobble: 0, shadow: q.near < 120, collide: false }, () => b.box(q.w, H0, q.d, { ...C, y: q.base, skip: 'y- y+' })); b.with({ s: 'roof', ev: 'D', tint: q.kind === 'unused' ? '#d6cfc2' : tn, bevel: 0, wobble: 0, shadow: q.near < 120, collide: false }, () => b.box(q.w + 0.1, 0.35, q.d + 0.1, { ...C, y: q.y - 0.3, skip: 'y-' })); b.with({ s: 'soot', ev: 'D', bevel: 0, shadow: false, collide: false }, () => b.box(1.3, 0.14, 1, { x: q.h.c[0], z: q.h.c[1], y: q.y, ry: C.ry, skip: 'y-' })); continue; }
    const top = (x: number, z: number) => q.y + bump(x, z) * 0.05 + (q.kind === 'unused' ? -0.22 * smoothstep(2.4, 0.4, Math.hypot(x - q.h.c[0], z - q.h.c[1])) : 0) - ((x - q.c[0]) * Math.cos(q.near * 5) + (z - q.c[1]) * Math.sin(q.near * 5)) * 0.02;
    b.with({ s: r() < 0.55 ? 'brick' : 'render', ev: 'D', tint: tn, wobble: 0.05, seg: 0.85, bevel: 0.05 }, () => b.at({ ...C, y: q.base, sx: 1 }, () => b.box(q.w, H0 - 0.04, q.d, { skip: 'y+ y-' })));
    b.with({ s: 'roof', ev: 'D', tint: q.kind === 'unused' ? '#d2cabc' : tn, wobble: 0 }, () => sheet(b, offset(q.poly, -0.3), top, { step: 0.9, holes: q.h.open ? [q.h.poly] : [], uv: [q.near, q.c[0]], tone: (x, z) => 0.96 + noise2(x * 0.6, z * 0.6) * 0.15 - 0.3 * smoothstep(1.5, 0.6, Math.hypot(x - q.h.c[0], z - q.h.c[1])) }));
    b.with({ s: 'roof', ev: 'D', tint: q.kind === 'unused' ? '#d2cabc' : tn }, () => rolled(b, q.poly, q.near < 30 ? [[-0.38, -0.02], [-0.28, 0.008], [-0.17, 0.07], [-0.05, 0.085], [0.05, -0.02], [0.05, -0.3]] : [[-0.38, -0.03], [-0.1, 0.09], [0.05, -0.02], [0.05, -0.3]], top, () => 1, { step: 0.9 }));
    const Y = top(...q.h.c); b.at({ x: q.h.c[0], y: Y, z: q.h.c[1], ry: C.ry }, () => { if (q.kind === 'used') { b.with({ s: 'roof', ev: 'D', wobble: 0.03, seg: 0.4, bevel: 0.05, collide: false }, () => { for (const z of [-1, 1]) b.box(1.6, 0.17, 0.2, { z: z * 0.55, y: -0.03 }); for (const x of [-1, 1]) b.box(0.2, 0.16, 1, { x: x * 0.7, y: -0.03 }); }); if (q.h.open) { b.with({ s: 'soot', ev: 'D', bevel: 0, collide: false, tint: '#7a7068' }, () => { for (const z of [-1, 1]) b.box(1.24, 2.2, 0.06, { z: z * 0.46, y: -2.2 }); for (const x of [-1, 1]) b.box(0.06, 2.2, 0.9, { x: x * 0.62, y: -2.2 }); b.box(1.2, 0.05, 0.9, { y: -2.2 }); }); b.with({ collide: false, ev: 'D' }, () => climb(b, [-0.15, -2.15, 0.15], [1, 0], 0, 75, 0.5)); } else b.with({ s: 'mat', tint: '#dccba0', ev: 'D', wobble: 0.04, seg: 0.35, bevel: 0.02, collide: false }, () => b.box(1.5, 0.06, 1.15, { y: 0.12, rz: 0.03 })); } });
    if (q.kind === 'used' && q.h.open && r() < 0.72 && smokes < 26) { smokes++; s.smoke([q.h.c[0], Y + 0.1, q.h.c[1]], 0.6 + r() * 0.6, 3.5 + r() * 3.5, '#c4beb4'); }
  }
}
void clamp; void THREE;
