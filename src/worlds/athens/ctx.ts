/** Shared context: surfaces, colours, small building helpers and painted ornament for the Athens world. */
import * as THREE from 'three';
import type { Stage } from '../../core/Stage.ts';
import type { Builder, Proto } from '../../kit/Builder.ts';
import type { SurfaceDef } from '../../render/MaterialSet.ts';
import type { Evidence } from '../../data/types.ts';
import { rng } from '../../kit/noise.ts';
import { D, type Frame } from './site.ts';

/** Base colours (docs/research/athens.md §3). Painted colours are kept at about 70 % of fresh pigment strength. */
export const C = {
  blue: '#4f74a2', blueDark: '#37588c', red: '#94402f', redDark: '#7a3024', ochre: '#c29a4c', gold: '#c9a24a', green: '#4a7c6a', cream: '#efe7d6', hymettian: '#a7aeb2', eleusis: '#3b3d41',
  tile: '#b4653f', tileOld: '#a2603f', brownwash: '#4a372d', skin: '#a8714c', hair: '#5a2f1f',
  wool: '#d9cba9', brown: '#8b6b4a', dye: ['#9a4032', '#b98a3c', '#4f6f78', '#6d4a5e', '#7a6a44', '#dccfb0', '#a3603c'],
};
export const MATERIALS: Record<string, SurfaceDef> = {
  way: { tex: 'rammed_gravel', tint: '#c3b18f', recolor: true, tile: 3, macro: 0.5 }, square: { tex: 'square_gravel', tint: '#c6b38d', recolor: true, tile: 2.4, macro: 0.5 }, grass: { tex: 'steppe_grass', tint: '#b9a06a', recolor: true, tile: 2, macro: 0.6 }, karst: { tex: 'karst', tint: '#b3aa9a', recolor: true, tile: 3.4, macro: 0.5 },
  marble: { tex: 'plaster_fine', tint: '#e9e1d0', recolor: true, rough: 0.6, macro: 0.2, dirt: 0.25, normal: 0.5 }, marbleA: { tex: 'limestone_tile', tint: '#e5dcc8', recolor: true, tile: 2.0, rough: 0.66, macro: 0.2, dirt: 0.3, normal: 0.55 },
  poros: { tex: 'tuff', tint: '#d2c09a', recolor: true, tile: 1.7, macro: 0.3, dirt: 0.35, normal: 0.8 }, porosA: { tex: 'limestone_tile', tint: '#d3c199', recolor: true, tile: 1.9, macro: 0.35, dirt: 0.4, normal: 1 },
  stucco: { tex: 'plaster_fine', tint: '#e9dfc9', recolor: true, rough: 0.85, macro: 0.3, dirt: 0.5 }, lime: { tex: 'plaster_fine', tint: '#d9ccb0', recolor: true, tile: 2.3, macro: 0.65, dirt: 0.6, normal: 1.3 }, mud: { tex: 'mudbrick', tint: '#b08c62', recolor: true, macro: 0.5, dirt: 0.5 },
  rubble: { tex: 'stone_wall', tint: '#b3a78e', recolor: true, tile: 1.8, macro: 0.4, dirt: 0.4 }, clay: { tex: 'packed_earth', tint: '#b69a6b', recolor: true, tile: 2.6, macro: 0.5, normal: 0.7 }, paint: { tex: 'plaster_fine', tint: '#f2efe8', recolor: true, rough: 0.8, macro: 0.25, dirt: 0.2 },
  tile: { tex: 'plaster_fine', tint: '#a9684a', recolor: true, tile: 1.4, rough: 0.95, macro: 0.55, dirt: 0 }, wood: { tex: 'wood_old', tint: '#86684a', recolor: true, macro: 0.3, dirt: 0.15 }, pine: { tex: 'timber', tint: '#b98f5e', recolor: true, macro: 0.25, dirt: 0.1 },
  cloth: { tex: 'linen', tint: '#ece4d1', recolor: true, tile: 0.5, rough: 1, macro: 0.25, dirt: 0 }, leather: { tex: 'leather', tint: '#7d4a28', recolor: true, macro: 0.3 }, straw: { tex: 'straw', tint: '#b79a5f', recolor: true, tile: 0.4, macro: 0.3 }, bark: { tex: 'tuff', tint: '#a1957c', recolor: true, tile: 1.1, macro: 0.7, dirt: 0 },
  bronze: { tint: '#9a6a36', metal: 1, rough: 0.42, macro: 0.5 }, iron: { tint: '#55504a', metal: 0.7, rough: 0.6 }, pot: { tex: 'plaster_fine', tint: '#bd7448', recolor: true, tile: 0.9, rough: 0.8, macro: 0.3, dirt: 0.1 }, glaze: { tint: '#1b1613', rough: 0.24, macro: 0.1, dirt: 0 }, skinny: { tint: '#ffffff', rough: 0.7, macro: 0.2, dirt: 0 },
};

/* ------------------------------------------------------------------ painted ornament: one texture, rows repeat along u */
const ROWS = 16;
export const ROW = { egg: 0, leaf: 1, maeander: 2, lotus: 3, bead: 4, braid: 5, anthemion: 6, tongue: 7, star: 8, band: 9, text1: 10, text2: 11, wave: 12, stripe: 13, rosette: 14, frame: 15 } as const;
export type Row = keyof typeof ROW;
function ornamentCanvas() {
  const W = 1024, Hh = 1024, h = Hh / ROWS; const cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const c = cv.getContext('2d'); const cream = '#e9dfca';
  const row = (r: Row, bg: string, n: number, f: (x: number, w: number, y: number, i: number) => void) => { const y = ROW[r] * h; c.save(); c.beginPath(); c.rect(0, y, W, h); c.clip(); c.fillStyle = bg; c.fillRect(0, y, W, h); for (let i = -1; i <= n; i++) f(i * W / n, W / n, y, i); c.restore(); };
  const el = (x: number, y: number, a: number, b: number, col: string, rot = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, rot, 0, 7); c.fill(); };
  const path = (col: string, pts: number[], close = true) => { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); if (close) { c.closePath(); c.fillStyle = col; c.fill(); } else { c.strokeStyle = col; c.stroke(); } };
  row('egg', C.red, 16, (x, w, y) => { el(x + w / 2, y + 20, w * 0.44, 40, C.ochre); el(x + w / 2, y + 18, w * 0.36, 37, cream); el(x + w / 2, y + 16, w * 0.2, 27, '#d8ccb2'); path(C.blueDark, [x - 4, y, x + 4, y, x + 1.5, y + 50, x, y + 62, x - 1.5, y + 50]); });
  row('leaf', cream, 24, (x, w, y, i) => { const col = i % 2 ? C.blue : C.red; path(col, [x + 3, y, x + w - 3, y, x + w - 3, y + 38, x + w / 2, y + 60, x + 3, y + 38]); path(cream, [x + w / 2 - 1.5, y, x + w / 2 + 1.5, y, x + w / 2 + 1.5, y + 40, x + w / 2 - 1.5, y + 40]); });
  row('maeander', cream, 12, (x, w, y) => { c.strokeStyle = C.red; c.lineWidth = 6.5; const u = w / 8, t = 12, b = 52, s = (b - t) / 3; c.beginPath(); c.moveTo(x, y + b); c.lineTo(x + u, y + b); c.lineTo(x + u, y + t); c.lineTo(x + 6 * u, y + t); c.lineTo(x + 6 * u, y + t + 2 * s); c.lineTo(x + 3.2 * u, y + t + 2 * s); c.lineTo(x + 3.2 * u, y + t + s * 1.1); c.moveTo(x + 7.4 * u, y + t); c.lineTo(x + 7.4 * u, y + b); c.lineTo(x + w, y + b); c.stroke(); c.fillStyle = C.blueDark; c.fillRect(x, y, w, 5); c.fillRect(x, y + 59, w, 5); });
  const palm = (x: number, y: number, s: number, col: string, n = 7) => { for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2.5; el(x + Math.sin(a) * s * 0.55, y - Math.cos(a) * s * 0.55, s * 0.085, s * 0.42, col, a); } el(x, y, s * 0.14, s * 0.1, C.red); };
  row('lotus', '#3a2a22', 14, (x, w, y, i) => { if (i % 2) palm(x + w / 2, y + 54, 48, '#d9b98a'); else { path('#d9b98a', [x + w / 2 - 4, y + 56, x + 12, y + 12, x + w / 2 - 8, y + 34, x + w / 2, y + 6, x + w / 2 + 8, y + 34, x + w - 12, y + 12, x + w / 2 + 4, y + 56]); } c.strokeStyle = '#d9b98a'; c.lineWidth = 3; c.beginPath(); c.arc(x, y + 50, w * 0.36, 0.3, 2.84); c.stroke(); });
  row('bead', cream, 20, (x, w, y) => { el(x + w * 0.35, y + 32, w * 0.27, 19, C.ochre); el(x + w * 0.72, y + 32, w * 0.05, 20, C.red); el(x + w * 0.87, y + 32, w * 0.05, 20, C.red); });
  row('braid', '#3a2a22', 16, (x, w, y) => { c.lineWidth = 9; for (const [q, col] of [[0, cream], [w / 2, C.red]] as const) { c.strokeStyle = col; c.beginPath(); for (let k = 0; k <= 16; k++) { const xx = x + q + k / 16 * w, yy = y + 32 + Math.sin(k / 16 * Math.PI * 2) * 17; k ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); } el(x + w * 0.25, y + 32, 5, 5, cream); el(x + w * 0.75, y + 32, 5, 5, cream); });
  row('anthemion', C.blue, 14, (x, w, y, i) => { if (i % 2) palm(x + w / 2, y + 54, 46, '#d9b866', 9); else { c.strokeStyle = '#e8d9ae'; c.lineWidth = 4; c.beginPath(); c.arc(x + w * 0.3, y + 36, 13, 0, 5); c.stroke(); c.beginPath(); c.arc(x + w * 0.7, y + 36, 13, -2, 3.1); c.stroke(); path('#e8d9ae', [x + w / 2 - 6, y + 52, x + w / 2, y + 12, x + w / 2 + 6, y + 52]); } c.strokeStyle = '#d9b866'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, y + 58); c.lineTo(x + w, y + 58); c.stroke(); });
  row('tongue', cream, 32, (x, w, y, i) => { el(x + w / 2, y + 22, w * 0.36, 36, i % 2 ? C.blue : C.red); });
  row('star', C.blueDark, 16, (x, w, y) => { c.strokeStyle = C.red; c.lineWidth = 5; c.strokeRect(x + 2, y + 2, w - 4, 60); c.strokeStyle = C.ochre; c.lineWidth = 2; c.strokeRect(x + 7, y + 7, w - 14, 50); const p: number[] = []; for (let k = 0; k < 16; k++) { const r = k % 2 ? 7 : 20, a = k / 16 * Math.PI * 2; p.push(x + w / 2 + Math.sin(a) * r, y + 32 - Math.cos(a) * r); } path('#dcb85c', p); });
  row('band', '#8c3b2e', 16, (x, w, y) => { path('#e2cf9f', [x + w / 2, y + 10, x + w - 8, y + 32, x + w / 2, y + 54, x + 8, y + 32]); path('#39566b', [x + w / 2, y + 22, x + w - 22, y + 32, x + w / 2, y + 42, x + 22, y + 32]); c.fillStyle = '#e2cf9f'; c.fillRect(x, y + 2, w, 3); c.fillRect(x, y + 59, w, 3); });
  const text = (r: Row, lines: string[]) => { const y = ROW[r] * h; c.fillStyle = '#ece6d6'; c.fillRect(0, y, W, h); c.fillStyle = '#3a3029'; c.font = '11px Arial, sans-serif'; (c as any).letterSpacing = '3px'; for (let col = 0; col < 4; col++) lines.forEach((l, i) => c.fillText(l, 12 + col * 256, y + 14 + i * 12.5)); };
  // whitened boards: formulae of decrees and levies in the old Attic alphabet used until 403 BCE
  text('text1', ['ΕΔΟΧΣΕΝ ΤΕΙ ΒΟΛΕΙ', 'ΚΑΙ ΤΟΙ ΔΕΜΟΙ ΑΙΑΝΤΙΣ', 'ΕΠΡΥΤΑΝΕΥΕ ΦΕΛΛΕΥΣ', 'ΕΓΡΑΜΜΑΤΕΥΕ']); text('text2', ['ΝΑΥΤΑΙ ΕΣ ΣΙΚΕΛΙΑΝ', 'ΑΝΤΙΟΧΙΔΟΣ', 'ΕΥΘΥΔΙΚΟΣ ΔΙΟΝ', 'ΛΥΣΙΑΣ ΦΙΛΟΝ']);
  row('wave', cream, 16, (x, w, y) => { c.fillStyle = C.blue; c.beginPath(); c.moveTo(x, y + 60); c.quadraticCurveTo(x + w * 0.1, y + 8, x + w * 0.62, y + 12); c.quadraticCurveTo(x + w * 0.9, y + 18, x + w * 0.74, y + 34); c.quadraticCurveTo(x + w * 0.5, y + 22, x + w * 0.5, y + 44); c.quadraticCurveTo(x + w * 0.7, y + 60, x + w, y + 60); c.fill(); });
  row('stripe', '#e3d8bd', 8, (x, w, y) => { c.fillStyle = C.red; c.fillRect(x, y + 10, w, 8); c.fillRect(x, y + 46, w, 8); c.fillStyle = C.blue; c.fillRect(x, y + 26, w, 12); });
  row('rosette', C.red, 16, (x, w, y) => { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; el(x + w / 2 + Math.cos(a) * 12, y + 32 + Math.sin(a) * 12, 8, 5, cream, a); } el(x + w / 2, y + 32, 5, 5, C.ochre); });
  row('frame', '#6e5238', 1, (x, w, y) => { c.fillStyle = '#86684a'; c.fillRect(x, y + 20, w, 24); });
  return cv;
}
export class Ornament {
  private P: number[] = []; private N: number[] = []; private U: number[] = []; private I: number[] = [];
  /** Ribbon of a repeating pattern from a to c (bottom edge, left to right seen from the front); `up` = vector to the top edge; pattern height is |up| and width follows. */
  strip(b: Builder, a: number[], c: number[], up: number[], r: Row, o: { aspect?: number; flip?: boolean; u?: number } = {}) {
    const A = b.world(a[0], a[1], a[2]), B = b.world(c[0], c[1], c[2]), T = b.world(a[0] + up[0], a[1] + up[1], a[2] + up[2]).sub(A); const L = A.distanceTo(B), h = T.length(); const n = B.clone().sub(A).cross(T).normalize(); const k = this.P.length / 3; const u = o.u ?? Math.max(0.0625, Math.round(L / h / 16 * (o.aspect ?? 1) * 8) / 8); const v0 = 1 - (ROW[r] + 0.97) / ROWS, v1 = 1 - (ROW[r] + 0.03) / ROWS; const e = n.clone().multiplyScalar(0.004);
    for (const [p, uu, vv] of [[A, 0, 0], [B, u, 0], [B.clone().add(T), u, 1], [A.clone().add(T), 0, 1]] as [THREE.Vector3, number, number][]) { this.P.push(p.x + e.x, p.y + e.y, p.z + e.z); this.N.push(n.x, n.y, n.z); this.U.push(uu, (o.flip ? 1 - vv : vv) * (v1 - v0) + v0); } this.I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  finish(s: Stage, ev: Evidence) { if (!this.I.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setIndex(this.I); const t = new THREE.CanvasTexture(ornamentCanvas()); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, side: THREE.DoubleSide }); m.userData.evidence = ev; const q = new THREE.Mesh(g, m); q.receiveShadow = true; q.matrixAutoUpdate = false; s.add(q, () => { g.dispose(); m.dispose(); t.dispose(); }); }
}

/* ------------------------------------------------------------------ context */
export interface Ctx { s: Stage; b: Builder; orn: Ornament; r: () => number; /** run in a building frame, origin at floor level */ in: (f: Frame, fn: () => void) => void }
export const makeCtx = (s: Stage): Ctx => ({ s, b: s.b, orn: new Ornament(), r: rng(415), in: (f, fn) => { s.b.at({ x: f.x, y: f.y, z: f.z, ry: f.yaw * D }, fn); } });

/** Mouldings with mitred corners: sweeps profile points (outward offset, y) along a ground path. Outside is +z for a path running towards +x. */
export function sweep(b: Builder, path: [number, number][], prof: [number, number][], closed = false) {
  const n = path.length, P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = []; const dir = (i: number) => { const a = path[(i + n) % n], c = path[(i + 1) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]); return [(c[0] - a[0]) / l, (c[1] - a[1]) / l, l]; };
  const mit = (i: number): [number, number] => { const a = closed || i > 0 ? dir(i - 1) : dir(i), c = closed || i < n - 1 ? dir(i) : dir(i - 1); const nx = -(a[1] + c[1]), nz = a[0] + c[0]; const k = 2 / (nx * nx + nz * nz); return [nx * k, nz * k]; };
  let run = 0; for (let e = 0; e < (closed ? n : n - 1); e++) { const A = path[e], B = path[(e + 1) % n], m0 = mit(e), m1 = mit((e + 1) % n), d = dir(e); let v = 0; for (let j = 0; j + 1 < prof.length; j++) { const [o0, y0] = prof[j], [o1, y1] = prof[j + 1]; const l = Math.hypot(o1 - o0, y1 - y0); if (l < 1e-6) continue; const no = (y1 - y0) / l, ny = -(o1 - o0) / l; const nn = [-d[1] * no, ny, d[0] * no]; const k = P.length / 3; for (const [q, m, o, y, uu, vv] of [[A, m0, o0, y0, 0, 0], [B, m1, o0, y0, d[2], 0], [B, m1, o1, y1, d[2], l], [A, m0, o1, y1, 0, l]] as [number[], number[], number, number, number, number][]) { P.push(q[0] + m[0] * o, y, q[1] + m[1] * o); N.push(...nn); U.push(run + uu, v + vv); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); v += l; } run += d[2]; }
  b.raw(P, N, U, I, { collide: false });
}
/** Stepped platform: top at y, `n` steps of `rise` × `tread`; sides chosen by letters f b l r; goes down to `deep` below the lowest step. */
export function crepis(b: Builder, w: number, d: number, n: number, rise: number, tread: number, sides = 'fblr', o: { y?: number; deep?: number; s?: string[]; tint?: string[] } = {}) {
  const has = (c: string) => sides.includes(c) ? 1 : 0; for (let i = 0; i < n; i++) { const t = i * tread; const x0 = -w / 2 - t * has('l'), x1 = w / 2 + t * has('r'), z0 = -d / 2 - t * has('b'), z1 = d / 2 + t * has('f'); const h = rise + (i === n - 1 ? o.deep ?? 0.4 : 0); b.with({ s: o.s?.[i] ?? o.s?.at(-1) ?? b.st.s, tint: o.tint?.[i] ?? b.st.tint, bevel: 0.015 }, () => b.box(x1 - x0, h, z1 - z0, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: (o.y ?? 0) - (i + 1) * rise - (i === n - 1 ? o.deep ?? 0.4 : 0) })); }
}
/** Straight run of columns etc.: near = full detail within the detail distance, far = plain stand-in. */
export interface Duo { near: Proto; far: Proto; w: number; h: number }
export const duo = (b: Builder, near: () => void, far: () => void, w: number, h: number): Duo => ({ near: b.proto(near), far: b.proto(far), w, h });
export function put(b: Builder, p: Duo, at: { x: number; y?: number; z: number; ry?: number; tint?: string; s?: number }, solid = true) { b.with({ lod: 'near' }, () => b.stamp(p.near, at)); b.with({ lod: 'far' }, () => b.stamp(p.far, at)); if (solid) b.blocker(p.w, p.h, p.w, { x: at.x, y: at.y, z: at.z, ry: (at.ry ?? 0) + Math.PI / 4 }); if (solid) b.blocker(p.w, p.h, p.w, { x: at.x, y: at.y, z: at.z, ry: at.ry ?? 0 }); }
export const near = (b: Builder, fn: () => void) => b.with({ lod: 'near', collide: false }, fn);

/** Roofs that nobody sees from close by: keep only the light tile relief, at every distance. */
export function lite(b: Builder, fn: () => void) { const w = b.with; b.with = function (o, f) { return o.lod === 'near' ? b : w.call(b, o.lod === 'far' ? { ...o, lod: 'all' } : o, f) as Builder; }; try { fn(); } finally { b.with = w; } }
