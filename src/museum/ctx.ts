/** Everything the museum parts share while the building is assembled: signs, glass, lights, objects on show. */
import * as THREE from 'three';
import type { Stage } from '../core/Stage.ts';
import type { Builder } from '../kit/Builder.ts';
import type { Artifact } from '../data/types.ts';
import { ROOMS, HALL, type Room } from './plan.ts';

export type V3 = [number, number, number];
/** Lights exist only for the offline bake (scripts/bake-museum.py); `e` is irradiance at the target. */
export type Light = { kind: 'spot'; p: V3; t: V3; deg: number; blend: number; e: number; c: string; r: number } | { kind: 'area'; p: V3; d: V3; w: number; h: number; /** radiant exitance */ e: number; c: string };
export interface Sign { at: V3; ry: number; rx?: number; w: number; h: number; px: number; paint: (c: CanvasRenderingContext2D, W: number, H: number) => void; glow?: boolean; /** part of a larger floor or wall image that is loaded from a file */ }
export interface Placed { a: Artifact; at: V3; ry: number; room: string; /** wall picture: centre height, otherwise base */ wall?: boolean }
export interface DoorDef { axis: 'x' | 'z'; c0: number; c1: number; at: number; w: number; h: number; y: number; frame?: string; glazed?: boolean; locked?: boolean; sill?: number; arch?: boolean }

const W = HALL.aisle, R = ROOMS;
export const DOORWAYS: DoorDef[] = [
  { axis: 'x', c0: R.deep.x1, c1: -W, at: 1, w: 3.6, h: 3.7, y: 0 }, { axis: 'x', c0: R.sky.x1, c1: -W, at: -14, w: 3, h: 3.5, y: 0 }, { axis: 'z', c0: R.sky.z1, c1: R.deep.z0, at: -22.5, w: 2.8, h: 3.3, y: 0 }, { axis: 'x', c0: R.cinema.x1, c1: R.sky.x0, at: -8, w: 2, h: 2.7, y: 0 },
  { axis: 'x', c0: W, c1: R.first.x0, at: 12, w: 3.4, h: 3.7, y: 0 }, { axis: 'x', c0: W, c1: R.ancient.x0, at: -10, w: 4.4, h: 4.6, y: 0 }, { axis: 'z', c0: R.ancient.z1, c1: R.first.z0, at: 23, w: 3, h: 3.6, y: 0 },
  { axis: 'x', c0: R.first.x1, c1: R.studio.x0, at: 10.4, w: 9.6, h: 3, y: 0, glazed: true, frame: 'blackm' }, { axis: 'x', c0: R.first.x1, c1: R.studio.x0, at: 17.6, w: 1.2, h: 2.3, y: 0, locked: true, frame: 'blackm' },
  { axis: 'x', c0: R.medieval.x1, c1: -W, at: 8, w: 3.4, h: 3.5, y: 6.5 }, { axis: 'x', c0: W, c1: R.reading.x0, at: 12, w: 2.6, h: 3, y: 6.5 },
  ...[-2.5, -9, -15.5].map((at): DoorDef => ({ axis: 'x', c0: W, c1: R.ancient.x0, at, w: 4.8, h: 3, y: 6.5, sill: 0.25, glazed: true })),
  { axis: 'z', c0: R.under.z1, c1: 6.1, at: -13.7, w: 3, h: 3.4, y: -5.5, frame: 'concS' },
];

export class Ctx {
  readonly b: Builder; signs: Sign[] = []; lights: Light[] = []; placed: Placed[] = []; private glassP: number[] = []; private glassI: number[] = []; plans: { id: string; at: V3; ry: number; w: number }[] = [];
  constructor(readonly s: Stage, readonly items: Map<string, Artifact>) { this.b = s.b; }
  sign(s: Sign) { const m = this.b.matrix; if (m.determinant() && !isIdentity(m)) { const e = new THREE.Euler().setFromRotationMatrix(m, 'YXZ'); const p = new THREE.Vector3(...s.at).applyMatrix4(m); s = { ...s, at: p.toArray(), ry: s.ry + e.y }; } this.signs.push(s); }
  /** clear pane, corners in the current frame */
  pane(a: V3, b: V3, c: V3, d: V3) { const k = this.glassP.length / 3; for (const q of [a, b, c, d]) this.glassP.push(...this.b.world(...q).toArray()); this.glassI.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  spot(p: V3, t: V3, e = 1, o: { deg?: number; blend?: number; c?: string; r?: number } = {}) { this.lights.push({ kind: 'spot', p: this.b.world(...p).toArray(), t: this.b.world(...t).toArray(), deg: o.deg ?? 30, blend: o.blend ?? 0.7, e, c: o.c ?? '#ffe3c0', r: o.r ?? 0.03 }); }
  area(p: V3, d: V3, w: number, h: number, e: number, c = '#fff1dc') { const q = this.b.world(...p), r = this.b.world(p[0] + d[0], p[1] + d[1], p[2] + d[2]).sub(q); this.lights.push({ kind: 'area', p: q.toArray(), d: r.toArray(), w, h, e, c }); }
  /** balustrade: glass between a bronze rail and a floor channel; also keeps visitors from falling */
  rail(a: V3, b: V3, h = 1.06, glass = true) {
    const B = this.b, L = Math.hypot(b[0] - a[0], b[2] - a[2]), up = (v: V3, y: number): V3 => [v[0], v[1] + y, v[2]]; B.with({ s: 'bronze', collide: false, shadow: false, bevel: 0.006 }, () => { B.beam(up(a, h), up(b, h), 0.06, 0.05, { rnd: false }); B.beam(up(a, 0.03), up(b, 0.03), 0.07, 0.06, { rnd: false }); const n = Math.max(1, Math.round(L / 1.5)); for (let i = 0; i <= n; i++) { const t = i / n, p: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; B.box(0.035, h - 0.02, 0.035, { x: p[0], y: p[1], z: p[2] }); } });
    if (glass) this.pane(up(a, 0.06), up(b, 0.06), up(b, h - 0.03), up(a, h - 0.03)); const k = Math.max(1, Math.ceil(Math.abs(b[1] - a[1]) / 0.5)); for (let i = 0; i < k; i++) { const t = (i + 0.5) / k; B.blocker(L / k + 0.05, h + 0.25, 0.1, { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t - 0.2, z: a[2] + (b[2] - a[2]) * t, ry: -Math.atan2(b[2] - a[2], b[0] - a[0]) }); }
  }
  /** moulding along a path whose room side is on the right-hand normal (walk the walls north-west → south-west → south-east → north-east) */
  mould(path: [number, number][], y: number, prof: [number, number][], closed = false) {
    const n = path.length, seg = closed ? n : n - 1; const dir = (i: number) => { const p = path[i % n], q = path[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l, l]; }; const off = (i: number): [number, number] => { const A = closed || i > 0 ? dir((i - 1 + n) % n) : null, B = closed || i < n - 1 ? dir(i % n) : null; const a = A ?? B, b = B ?? A; const n1 = [a[1], -a[0]], n2 = [b[1], -b[0]], k = 1 + n1[0] * n2[0] + n1[1] * n2[1]; return [(n1[0] + n2[0]) / k, (n1[1] + n2[1]) / k]; };
    const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = []; for (let i = 0; i < seg; i++) { const d = dir(i), o0 = off(i), o1 = off((i + 1) % (closed ? n : n + 1)), p = path[i], q = path[(i + 1) % n], nx = d[1], nz = -d[0]; let v = 0; for (let j = 0; j + 1 < prof.length; j++) { const [u0, h0] = prof[j], [u1, h1] = prof[j + 1], l = Math.hypot(u1 - u0, h1 - h0); if (l < 1e-5) continue; const a = (h1 - h0) / l, b = -(u1 - u0) / l; const k = P.length / 3; P.push(p[0] + o0[0] * u0, y + h0, p[1] + o0[1] * u0, p[0] + o0[0] * u1, y + h1, p[1] + o0[1] * u1, q[0] + o1[0] * u1, y + h1, q[1] + o1[1] * u1, q[0] + o1[0] * u0, y + h0, q[1] + o1[1] * u0); for (let t = 0; t < 4; t++) N.push(nx * a, b, nz * a); U.push(0, v, 0, v + l, d[2], v + l, d[2], v); v += l; I.push(k, k + 1, k + 2, k, k + 2, k + 3); } } this.b.raw(P, N, U, I, { collide: false });
  }
  glassMesh() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.glassP, 3)); g.setIndex(this.glassI); g.computeVertexNormals(); return g; }

  /** inner skin of a room: walls with openings where doorways meet them, floor, ceiling, skirting, cornice */
  shell(r: Room, o: { wall?: string; floor?: boolean; ceiling?: boolean; extra?: { side: 'n' | 's' | 'e' | 'w'; at: number; w: number; h: number; sill?: number }[]; cornice?: string } = {}) {
    const B = this.b, t = 0.08; const H = r.h; const line: Record<string, [number, number, number, number, number]> = { w: [r.x0 - t / 2, r.z0, r.x0 - t / 2, r.z1, r.x0], e: [r.x1 + t / 2, r.z0, r.x1 + t / 2, r.z1, r.x1], n: [r.x0, r.z0 - t / 2, r.x1, r.z0 - t / 2, r.z0], s: [r.x0, r.z1 + t / 2, r.x1, r.z1 + t / 2, r.z1] };
    for (const sd of ['w', 'e', 'n', 's'] as const) { const [ax, az, bx, bz, c] = line[sd], ns = sd === 'n' || sd === 's', lo = ns ? r.x0 : r.z0, hi = ns ? r.x1 : r.z1; const ops = DOORWAYS.filter(d => (d.axis === 'z') === ns && (Math.abs(d.c0 - c) < 0.02 || Math.abs(d.c1 - c) < 0.02) && d.at > lo && d.at < hi && d.y >= r.y - 0.1 && d.y < r.y + H).map(d => ({ at: d.at - lo, w: d.w + 0.2, h: d.h + 0.1 + (d.sill ? 0.1 : 0), sill: d.y - r.y + (d.sill ?? 0) - (d.sill ? 0.1 : 0) })).concat((o.extra ?? []).filter(e => e.side === sd).map(e => ({ at: e.at - lo, w: e.w, h: e.h, sill: e.sill ?? 0 })));
      B.with({ s: o.wall ?? 'paint', tint: r.paint, bevel: 0 }, () => B.wall([ax, az], [bx, bz], { h: H, t, y: r.y, openings: ops, cap: false, ext: t }));
      const cuts = ops.filter(p => p.sill < 0.15).sort((p, q) => p.at - q.at); let from = lo; const run = (a: number, b: number) => { if (b - a < 0.05) return; const P: [number, number][] = sd === 'w' ? [[c, a], [c, b]] : sd === 's' ? [[a, c], [b, c]] : sd === 'e' ? [[c, b], [c, a]] : [[b, c], [a, c]]; B.with({ s: 'paintS', tint: r.paint, shadow: false }, () => this.mould(P, r.y, [[0.022, 0], [0.022, 0.15], [0.012, 0.165], [0, 0.165]])); }; for (const q of cuts) { run(from, lo + q.at - q.w / 2 - 0.1); from = lo + q.at + q.w / 2 + 0.1; } run(from, hi); }
    if (o.floor !== false) B.with({ s: r.floor, tint: r.floorTint }, () => B.quad([r.x0, r.y, r.z1], [r.x1, r.y, r.z1], [r.x1, r.y, r.z0], [r.x0, r.y, r.z0]));
    if (o.ceiling !== false) B.with({ s: 'paint', tint: r.ceil }, () => B.quad([r.x0, r.y + H, r.z0], [r.x1, r.y + H, r.z0], [r.x1, r.y + H, r.z1], [r.x0, r.y + H, r.z1]));
    if (o.cornice) B.with({ s: 'paint', tint: o.cornice }, () => this.mould([[r.x0, r.z0], [r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0]], r.y + H, [[0, -0.3], [0.03, -0.3], [0.03, -0.24], [0.1, -0.16], [0.16, -0.08], [0.2, -0.08], [0.2, 0]], true));
  }
  /** lining of an opening through a wall: sill, jambs, head and flat architraves */
  casing(d: DoorDef) {
    const B = this.b, f = d.frame ?? 'bronzeD', k = d.c1 - d.c0 + 0.1, mid = (d.c0 + d.c1) / 2, y = d.y + (d.sill ?? 0), h = d.h; const fr = () => { B.with({ s: f, bevel: 0.01, shadow: false }, () => { for (const q of [-1, 1]) B.box(0.1, h + 0.1, k, { x: q * (d.w / 2 + 0.05), y }); B.box(d.w + 0.2, 0.1, k, { y: y + h }); if (d.sill) B.box(d.w + 0.2, 0.1, k, { y: y - 0.1 }); for (const z of [-k / 2, k / 2]) { for (const q of [-1, 1]) B.box(0.1, h + (d.sill ? 0.3 : 0.2), 0.03, { x: q * (d.w / 2 + 0.14), y: y - (d.sill ? 0.1 : 0), z }); B.box(d.w + 0.38, 0.1, 0.03, { y: y + h + 0.1, z }); } }); if (!d.sill) { B.with({ s: 'flagD', bevel: 0 }, () => B.quad([-d.w / 2, d.y, k / 2], [d.w / 2, d.y, k / 2], [d.w / 2, d.y, -k / 2], [-d.w / 2, d.y, -k / 2])); }
      if (d.glazed) { const n = Math.round(d.w / 1.6); B.with({ s: f, shadow: false, bevel: 0.004 }, () => { for (let i = 1; i < n; i++) B.box(0.04, h, 0.06, { x: -d.w / 2 + d.w * i / n, y }); }); this.pane([-d.w / 2, y, 0], [d.w / 2, y, 0], [d.w / 2, y + h, 0], [-d.w / 2, y + h, 0]); B.blocker(d.w, h, 0.1, { y }); }
      if (d.locked) { B.with({ s: 'paintS', tint: '#6f7674' }, () => B.box(d.w, h, 0.05, { y })); B.with({ s: 'steel', shadow: false }, () => { B.box(0.16, 0.02, 0.05, { x: -d.w / 2 + 0.14, y: y + 1.02, z: -0.06 }); B.box(d.w - 0.1, 0.2, 0.004, { y: y + 0.05, z: -0.028 }); }); } };
    d.axis === 'x' ? B.at({ x: mid, z: d.at, ry: Math.PI / 2 }, fr) : B.at({ x: d.at, z: mid }, fr);
  }
}
const isIdentity = (m: THREE.Matrix4) => m.elements.every((v, i) => Math.abs(v - (i % 5 ? 0 : 1)) < 1e-9);

/* ------------------------------------------------------------------ lettering */
export const INK = '#26221d', PAPER = '#efe9dc';
export function write(c: CanvasRenderingContext2D, t: string, x: number, y: number, w: number, size: number, o: { font?: string; weight?: number | string; color?: string; lh?: number; align?: CanvasTextAlign; italic?: boolean; max?: number } = {}) {
  c.font = `${o.italic ? 'italic ' : ''}${o.weight ?? 400} ${size}px ${o.font ?? '"Alegreya Sans"'}, sans-serif`; c.fillStyle = o.color ?? INK; c.textAlign = o.align ?? 'left'; c.textBaseline = 'alphabetic'; const X = o.align === 'center' ? x + w / 2 : o.align === 'right' ? x + w : x; let line = '', n = 0; const lh = size * (o.lh ?? 1.28); y += size * 0.8; for (const word of t.split(' ')) { const q = line ? line + ' ' + word : word; if (c.measureText(q).width > w && line) { c.fillText(line, X, y); y += lh; line = word; if (o.max && ++n >= o.max) return y; } else line = q; } if (line) { c.fillText(line, X, y); y += lh; } return y - size * 0.8;
}
export const title = (c: CanvasRenderingContext2D, t: string, x: number, y: number, w: number, size: number, color = INK, align: CanvasTextAlign = 'left') => write(c, t, x, y, w, size, { font: 'Marcellus', color, lh: 1.14, align });
