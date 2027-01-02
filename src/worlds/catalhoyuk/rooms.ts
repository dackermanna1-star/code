/** Room shell kit: hand-plastered linings, niches, crawl-holes, ceilings of beams, poles and reeds, platforms, pillars and roof ladders. */
import * as THREE from 'three';
import type { Stage } from '../../core/Stage.ts';
import type { Opening } from '../../kit/Builder.ts';
import { clamp, noise2, smoothstep } from '../../kit/noise.ts';
import { centroid, edges, offset, sd, sheet, type P2, type V3 } from './geom.ts';
import { climb, hatches, type Hatch } from './houses.ts';
import type { House } from './site.ts';
import { smoke, stain } from './paintings.ts';

/** inner face of one wall; A→B runs clockwise, n points into the room, ry turns a panel to face the room */
export interface Face { A: P2; B: P2; u: P2; n: P2; L: number; ry: number }
export const faces = (p: P2[]): Face[] => edges(p).map(([A, B]) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), u: P2 = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], n: P2 = [-u[1], u[0]]; return { A, B, u, n, L, ry: Math.atan2(n[0], n[1]) }; });
/** distance along a face of the point nearest to p */
export const along = (f: Face, p: P2) => (p[0] - f.A[0]) * f.u[0] + (p[1] - f.A[1]) * f.u[1];
/** place on a face: d along, y absolute height, o out from the wall */
export const on = (f: Face, d: number, y: number, o = 0.018): V3 => [f.A[0] + f.u[0] * d + f.n[0] * o, y, f.A[1] + f.u[1] * d + f.n[1] * o];

export interface Crawl { a: P2; b: P2; ya: number; yb: number; w?: number; h?: number; label?: string }
export interface RoomDef { poly: P2[]; F: number; C: number; /** openings cut into a wall: edge index → list */ cut?: Record<number, { at: number; w: number; h: number; y: number; depth?: number; s?: string }[]>; crawls?: Crawl[]; tint?: string[]; floorTone?: (x: number, z: number) => number; floorTint?: string }
const T = 0.17;
/** Plastered walls, rounded foot and trodden floor of one room. */
export function room(s: Stage, d: RoomDef) {
  const b = s.b, out = offset(d.poly, T / 2), ins = faces(d.poly), outs = edges(out); const H = d.C - d.F + 0.12;
  outs.forEach(([p, q], i) => {
    const f = ins[i], sh = along(f, p), op: Opening[] = (d.cut?.[i] ?? []).map(c => ({ at: c.at - sh, w: c.w, h: c.h, sill: c.y - d.F + 0.08 }));
    for (const c of d.crawls ?? []) for (const e of [c.a, c.b]) { const t = along(f, e), dist = Math.abs((e[0] - f.A[0]) * f.n[0] + (e[1] - f.A[1]) * f.n[1]); if (dist < 0.12 && t > 0 && t < f.L && sd(e[0], e[1], d.poly) > -0.15) op.push({ at: t - sh, w: c.w ?? 0.72, h: c.h ?? 0.95, sill: Math.max(0.08, Math.max(c.ya, c.yb) - d.F + 0.08) }); }
    b.with({ s: 'lime', ev: 'A', tint: d.tint?.[i] ?? '#ffffff', wobble: 0.011, seg: 0.28, bevel: 0.025 }, () => { if (op.length) { b.wall(p, q, { h: H, t: T, y: d.F - 0.08, ext: T / 2 + 0.01, openings: op }); return; } const L = Math.hypot(q[0] - p[0], q[1] - p[1]); b.at({ x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, y: d.F - 0.08, ry: -Math.atan2(q[1] - p[1], q[0] - p[0]) }, () => b.box(L + T + 0.02, H, T, { skip: 'z- y- y+' })); });
    for (const c of d.cut?.[i] ?? []) { const dp = c.depth ?? 0.17, m: V3 = on(f, c.at, c.y, 0); b.at({ x: m[0], y: m[1], z: m[2], ry: f.ry }, () => b.with({ s: c.s ?? 'lime', ev: 'A', wobble: 0.006, seg: 0.14, bevel: 0.01, collide: false, tint: '#f2e9d8' }, () => { b.box(c.w + 0.06, c.h + 0.06, 0.03, { z: -dp, y: -0.03 }); for (const k of [-1, 1]) { b.box(0.03, c.h + 0.04, dp, { x: k * (c.w / 2 + 0.014), z: -dp / 2 - 0.02, y: -0.02 }); b.box(c.w + 0.04, 0.03, dp, { z: -dp / 2 - 0.02, y: k < 0 ? -0.03 : c.h }); } })); }
  });
  // the plaster of wall and floor is one skin: rounded junction
  b.with({ s: 'lime', ev: 'A', collide: false, lod: 'near', tint: '#e6dcc8', wobble: 0.01 }, () => ins.forEach(f => b.tube([on(f, 0, d.F + 0.005, 0.015), on(f, f.L / 2, d.F + 0.005, 0.015), on(f, f.L, d.F + 0.005, 0.015)], 0.055, 7, { caps: false })));
  const c = centroid(d.poly); b.with({ s: 'floor', ev: 'A', tint: d.floorTint ?? '#ffffff' }, () => sheet(b, offset(d.poly, 0.06), (x, z) => d.F + noise2(x * 1.4, z * 1.4) * 0.012 + noise2(x * 4, z * 4) * 0.004, { step: 0.34, tone: d.floorTone ?? ((x, z) => 1.06 - 0.3 * smoothstep(-0.4, 1.6, z - c[1]) + noise2(x * 1.9, z * 1.9) * 0.12) }));
  return ins;
}
/** Low opening between rooms: about half a metre wide and less than waist high, passed on hands and knees. */
export function crawl(s: Stage, c: Crawl) {
  const b = s.b, w = c.w ?? 0.72, h = c.h ?? 0.95, y = Math.max(c.ya, c.yb), dx = c.b[0] - c.a[0], dz = c.b[1] - c.a[1], L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz), mx = (c.a[0] + c.b[0]) / 2, mz = (c.a[1] + c.b[1]) / 2;
  b.at({ x: mx, y, z: mz, ry }, () => { b.with({ s: 'lime', ev: 'A', wobble: 0.01, seg: 0.16, bevel: 0.03, collide: false, tint: '#e4d9c4' }, () => { for (const k of [-1, 1]) b.box(0.1, h + 0.1, L + 0.02, { x: k * (w / 2 + 0.045), y: -0.05 }); b.box(w + 0.1, 0.1, L + 0.02, { y: h - 0.005 }); }); b.with({ s: 'floor', ev: 'A', wobble: 0.01, seg: 0.2, tint: '#cfc6b6' }, () => b.box(w + 0.04, 0.3, L + 0.04, { y: -0.3 })); b.blocker(w + 0.2, 1.2, Math.max(0.1, L - 0.1), { y: 0.75 }); });
  const ux = dx / L, uz = dz / L, low = y - 0.86; const A: V3 = [c.a[0] - ux * 0.55, c.ya, c.a[1] - uz * 0.55], Z: V3 = [c.b[0] + ux * 0.55, c.yb, c.b[1] + uz * 0.55]; const A1: V3 = [c.a[0] - ux * 0.22, low, c.a[1] - uz * 0.22], Z1: V3 = [c.b[0] + ux * 0.22, low, c.b[1] + uz * 0.22]; const v = (p: V3) => new THREE.Vector3(...p);
  for (const [p, path] of [[A, [A, A1, Z1, Z]], [Z, [Z, Z1, A1, A]]] as [V3, V3[]][]) s.interact.push({ id: 'crawl' + s.interact.length, pos: new THREE.Vector3(mx + (p[0] - mx) * 0.45, y + 0.55, mz + (p[2] - mz) * 0.45), r: 0.35, label: c.label ?? 'low opening', verb: 'Crawl through', kind: 'climb', reach: 1.5, act: () => { s.onTravel(path.map(v), 2.6, Math.atan2(-(path[3][0] - path[0][0]), -(path[3][2] - path[0][2]))); } });
}
/** Roof from below: main timbers on the pillars, cross poles, reeds; black with soot round the hatch. */
export function ceiling(s: Stage, poly: P2[], C: number, k: Hatch | null, o: { rot: number; mains: number[]; /** main timbers run E–W (default) or N–S */ ns?: boolean; r?: number; gap?: number }) {
  const b = s.b, c = centroid(poly), a = o.rot * Math.PI / 180 + (o.ns ? Math.PI / 2 : 0), cs = Math.cos(a), sn = Math.sin(a); const L = (p: P2): P2 => { const x = p[0] - c[0], z = p[1] - c[1]; return [x * cs + z * sn, -x * sn + z * cs]; }; const P = poly.map(L), K = k ? k.poly.map(L) : null; const hx = K ? [Math.min(...K.map(p => p[0])), Math.max(...K.map(p => p[0]))] : [9, 9], hz = K ? [Math.min(...K.map(p => p[1])), Math.max(...K.map(p => p[1]))] : [9, 9];
  const cut = (ax: 0 | 1, v: number): [number, number] => { let lo = 1e9, hi = -1e9; for (const [p, q] of edges(P)) { const d0 = p[ax] - v, d1 = q[ax] - v; if ((d0 < 0) !== (d1 < 0)) { const t = d0 / (d0 - d1), y = p[1 - ax] + (q[1 - ax] - p[1 - ax]) * t; lo = Math.min(lo, y); hi = Math.max(hi, y); } } return [lo, hi]; };
  const dark = (x: number, z: number) => k ? 0.55 + 0.5 * smoothstep(0.5, 2.6, Math.hypot(x - k.c[0], z - k.c[1])) : 1;
  b.with({ s: 'reed', ev: 'B', tint: '#8d7d68', wobble: 0 }, () => sheet(b, offset(poly, 0.1), (x, z) => C + noise2(x * 2, z * 2) * 0.015, { step: 0.45, down: true, collide: false, holes: k ? [k.poly] : [], tone: dark }));
  b.at({ x: c[0], y: C, z: c[1], ry: -a }, () => b.with({ collide: false, wobble: 0 }, () => {
    const x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0])); const st = o.gap ?? 0.3; let i = 0; for (let x = x0 + 0.14; x < x1 - 0.05; x += st * (0.85 + 0.3 * Math.abs(Math.sin(i * 2.3))), i++) { const [lo, hi] = cut(0, x); if (hi < lo) continue; const r = 0.036 + 0.014 * Math.abs(Math.sin(i * 1.7)); const seg = x > hx[0] - 0.06 && x < hx[1] + 0.06 ? [[lo - 0.1, hz[0]], [hz[1], hi + 0.1]] : [[lo - 0.1, hi + 0.1]]; for (const [p, q] of seg) if (q - p > 0.15) { const wx = c[0] + x * cs - ((p + q) / 2) * sn, wz = c[1] + x * sn + ((p + q) / 2) * cs; b.with({ s: dark(wx, wz) < 0.8 ? 'soot' : 'wood', ev: 'B', tint: dark(wx, wz) < 0.8 ? '#b0a090' : ['#8c7a68', '#7c6a58', '#9a8774'][i % 3] }, () => b.tube([[x + 0.01, -r * 0.8, p], [x - 0.012, -r * 0.8, (p + q) / 2], [x + 0.008, -r * 0.8, q]], [r, r * 1.05, r * 0.92], 6)); } }
    for (const z of o.mains) { const [lo, hi] = cut(1, z); if (hi < lo) continue; b.with({ s: 'wood', ev: 'B', tint: '#8b7862', bevel: 0.035, wobble: 0.012, seg: 0.4 }, () => b.beam([lo - 0.15, -0.2, z], [hi + 0.15, -0.2, z], 0.22, 0.24)); }
  }));
}
/** Raised plaster platform with rounded edges. Sizes along the house axes. */
export function platform(s: Stage, F: number, x: number, z: number, w: number, d: number, h: number, rot: number, o: { s?: string; tint?: string; curb?: string; ev?: 'A' | 'B' | 'C' } = {}) { const b = s.b; b.at({ x, y: F, z, ry: -rot * Math.PI / 180 }, () => b.with({ s: o.s ?? 'lime', tint: o.tint ?? '#f6efe0', ev: o.ev ?? 'A', wobble: 0.012, seg: 0.24, bevel: Math.min(0.06, h * 0.35), rough: -0.06 }, () => { b.box(w, h + 0.05, d, { y: -0.05 }); for (const c of (o.curb ?? '').split(' ')) { if (c === 'x+' || c === 'x-') b.box(0.1, 0.1, d - 0.02, { x: (c === 'x+' ? 1 : -1) * (w / 2 - 0.05), y: h - 0.02 }); if (c === 'z+' || c === 'z-') b.box(w - 0.02, 0.1, 0.1, { z: (c === 'z+' ? 1 : -1) * (d / 2 - 0.05), y: h - 0.02 }); } })); }
/** Timber post thickly coated in plaster, from the floor to the main timber. */
export function pillar(s: Stage, F: number, C: number, x: number, z: number, w: number, d: number, rot: number, o: { tint?: string; s?: string; bare?: boolean } = {}) { s.b.at({ x, y: F, z, ry: -rot * Math.PI / 180 }, () => s.b.with({ s: o.s ?? (o.bare ? 'wood' : 'lime'), tint: o.tint ?? '#ffffff', ev: 'A', wobble: 0.016, seg: 0.26, bevel: 0.045 }, () => s.b.box(w, C - F - 0.3, d))); }
/** The climbing timber of an open house, along the south wall, 75° steep, and the way to use it. */
export function roofLadder(s: Stage, h: House, o: { deg?: number; top?: number; side?: number; label?: string } = {}) {
  const k = hatches[h.id], a = k.rot * Math.PI / 180, u: P2 = [Math.cos(a), Math.sin(a)], n: P2 = [Math.sin(a), -Math.cos(a)], deg = o.deg ?? 75, D = h.roofY - h.floorY, run = D / Math.tan(deg * Math.PI / 180), t = o.top ?? 0.44, q = o.side ?? 0.22; const top: P2 = [k.c[0] + u[0] * t - n[0] * q, k.c[1] + u[1] * t - n[1] * q], foot: P2 = [top[0] - u[0] * run, top[1] - u[1] * run]; const b = s.b;
  b.with({ ev: 'A' }, () => climb(b, [foot[0], h.floorY + 0.08, foot[1]], u, h.roofY, deg, 0.75));
  const P = (p: P2, y: number, du: number, dn: number): V3 => [p[0] + u[0] * du + n[0] * dn, y, p[1] + u[1] * du + n[1] * dn]; s.ladder(P(foot, h.floorY, -0.2, 0.12), P(top, h.roofY - 0.12, -0.2, 0.08), P(k.c, h.roofY, -0.2, 1.25), o.label ?? 'roof ladder', P(foot, h.floorY, -0.35, 0.62));
  return { foot, top, u, n };
}
/** soot carried up the wall by smoke */
export const sootOn = (s: Stage, f: Face, d: number, y0: number, w: number, h: number, k = 0.75, seed = 1) => s.panel({ at: on(f, d, y0 + h / 2, 0.02), w, h, ry: f.ry, px: 70, paint: smoke(seed, k), key: 'soot' + seed + k, ev: 'B', rough: 0.95 });
export const ashOn = (s: Stage, x: number, y: number, z: number, w: number, d: number, seed: number, col: [number, number, number] = [150, 144, 136], k = 0.8, ev: 'A' | 'B' | 'C' = 'A') => s.panel({ at: [x, y, z], w, h: d, rx: -Math.PI / 2, ry: seed, px: 90, paint: stain(seed, col, k), key: 'st' + seed + col.join(), ev, rough: 1 });
void clamp;
