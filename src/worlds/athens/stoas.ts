/** The colonnades: Royal Stoa, Stoa of Zeus Eleutherios, Stoa Poikile and South Stoa I. Local frames: width along x, front +z, y = 0 at the floor. */
import { roofPlane } from '../../kit/arch.ts';
import { lite } from './ctx.ts';
import { C, crepis, near, put, duo, type Ctx } from './ctx.ts';
import { antefixes, doricCol, entablature, gableRoof, ionicCol, pediment, timbers, top, type Order } from './order.ts';
import { SITE } from './site.ts';

type P2 = [number, number];
/** Gabled hall with a colonnade in antis on the front, the shape shared by the Royal Stoa and the Poikile. */
function hallRoof(cx: Ctx, w: number, d: number, o: Order, rise: number, tint: string, n: number) {
  const { b, orn } = cx; const y = top(o), W = w + 0.1, Dd = d + o.out * 2; { const go = () => gableRoof(b, W, Dd, { y: y + 0.05, rise, kind: 'corinthian', s: 'tile', deckS: 'wood', over: 0.04, overEnd: o.out + 0.02, across: 0.62, course: 0.7, seed: n }); d > 9 ? lite(b, go) : go(); }
  for (const k of [-1, 1]) b.at({ x: k * (w / 2 - 0.0), ry: k * Math.PI / 2 }, () => { pediment(cx, d, rise * (d / 2 + o.out) / (Dd / 2), o, y, { tymp: o.ent, tint: '#ffffff', sima: 'tile' }); });
  antefixes(b, w + o.out, d / 2 + o.out - 0.02, y + 0.06, 0.62, tint); for (const k of [-1, 1]) orn.strip(b, [-k * (w / 2 + o.out), y + 0.0, k * (d / 2 + o.out + 0.06)], [k * (w / 2 + o.out), y + 0.0, k * (d / 2 + o.out + 0.06)], [0, 0.09, 0], 'maeander');
}
const bench = (cx: Ctx, x: number, z: number, L: number, dep: number, h: number, ry: number, s: string) => cx.b.at({ x, z, ry }, () => cx.b.with({ s, bevel: 0.02 }, () => { const n = Math.max(1, Math.round(L / 1.6)); for (let i = 0; i < n; i++) cx.b.box(L / n - 0.004, h, dep, { x: (i + 0.5) * L / n - L / 2, rnd: true }); }));

/* ------------------------------------------------------------------ Royal Stoa */
// Plan, the 8 columns at 1.92 m, 4 inner supports at 3.20 m, benches 0.79 m deep and the oath stone: Shear 1971, 1975. Height is an estimate.
export const ROYAL: Order = { h: 3.05, d: 0.6, fl: 16, A: 0.5, F: 0.52, G: 0.24, t: 0.5, tw: 0.38, out: 0.34, col: 'stucco', ent: 'stucco', met: 'stucco', ev: 'C', taper: 0.76 };
export function royal(cx: Ctx) {
  const { b } = cx, f = SITE.royal, o = ROYAL, w = f.w - 0.1, d = f.d - 0.1;
  cx.in(f, () => {
    b.with({ ev: 'A', s: 'poros' }, () => { crepis(b, f.w, f.d, 1, 0.34, 0.34, 'fr', { y: -0.02, deep: 1.2 }); b.with({ s: 'clay', bevel: 0 }, () => b.box(f.w - 1, 0.05, f.d - 0.9, { y: -0.045, z: -0.1 })); });
    const Hw = top(o) - o.G, x0 = f.w / 2 - 0.3, zb = -f.d / 2 + 0.3, za = f.d / 2 - 0.32;
    b.with({ ev: 'B', s: 'porosA', bevel: 0.006 }, () => { b.wall([-x0, zb], [x0, zb], { h: Hw, t: 0.5, ext: 0.25 }); for (const k of [-1, 1]) b.wall([k * x0, zb], [k * x0, za - 0.2], { h: Hw, t: 0.5 }); });
    b.with({ s: 'stucco', ev: 'B', bevel: 0.01 }, () => { for (const k of [-1, 1]) { b.box(0.6, o.h - 0.2, 0.62, { x: k * (x0), z: za }); b.box(0.7, 0.2, 0.72, { x: k * x0, y: o.h - 0.2, z: za }); } });
    const col = doricCol(b, o); b.with({ ev: 'B' }, () => { for (let i = 0; i < 8; i++) put(b, col, { x: (i - 3.5) * 1.92, z: za }); });
    const inner = doricCol(b, { ...o, h: 4.35, d: 0.42, fl: 16, taper: 0.82 }); b.with({ ev: 'A' }, () => { for (let i = 0; i < 4; i++) put(b, inner, { x: (i - 1.5) * 3.2, z: 0 }); });
    entablature(cx, [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]], true, [18, 8, 0, 8], o, o.h);
    const rise = 1.16; hallRoof(cx, w, d, o, rise, '#b98a5c', 3); timbers(b, w - 0.9, d + 0.3, top(o) - 0.06, rise * 0.93, { rafters: 9, purlins: 3, size: 0.13 });
    b.with({ ev: 'A' }, () => { bench(cx, 0, zb + 0.25 + 0.4, f.w - 1.1, 0.79, 0.42, 0, 'poros'); for (const k of [-1, 1]) bench(cx, k * (x0 - 0.25 - 0.4), -0.1, f.d - 3.1, 0.79, 0.42, Math.PI / 2, 'poros'); });
    // the lithos: one slab of hard limestone, 2.95 × 0.95 m, rough quarried edges, its top worn smooth (found in place, Shear 1971)
    b.with({ ev: 'A', s: 'poros', tint: '#f3ecdf', wobble: 0.035, seg: 0.14, bevel: 0.05, rough: -0.12 }, () => b.box(2.95, 0.4, 0.95, { x: 4.4, y: -0.42, z: f.d / 2 + 0.5 }));
    // stone thrones for the officials stood in front; two or three are attested by their bedding
    b.with({ ev: 'B', s: 'marble', tint: '#ddd3bf' }, () => { for (const x of [-4.6, -2.8]) b.at({ x, y: -0.32, z: f.d / 2 + 0.72 }, () => { b.box(0.72, 0.44, 0.6); b.box(0.72, 0.5, 0.13, { y: 0.44, z: -0.235 }); for (const k of [-1, 1]) b.box(0.1, 0.22, 0.47, { x: k * 0.31, y: 0.44, z: 0.065 }); }); });
  });
}

/* ------------------------------------------------------------------ Stoa of Zeus Eleutherios */
// 46.55 × 18 m over all; 25 outer Doric columns (6 on each wing, wider bays with three metopes in the centre), 9 inner Ionic; lower diameters 0.786 and 0.686 m; frieze 0.612 m high (Agora XIV pp. 97–99).
export const ZEUS: Order = { h: 4.7, d: 0.786, fl: 20, A: 0.66, F: 0.612, G: 0.3, t: 0.79, tw: 0.4, out: 0.46, col: 'marble', ent: 'marble', met: 'marble', ev: 'C', taper: 0.762 };
export const ZP = { X: 22.85, Ww: 10.98, zf: 8.0, zc: 1.93, zb: -8.95 };
export function zeus(cx: Ctx) {
  const { b, orn } = cx, f = SITE.zeus, o = ZEUS, { X, Ww, zf, zc, zb } = ZP; const e = 0.42, xi = X - Ww;
  cx.in(f, () => {
    // steps: three of marble and poros, the lowest of dark Hymettian marble; a high podium at the north end where the ground drops
    const st = (x0: number, x1: number, z0: number, z1: number, i: number, deep = 0) => b.box(x1 - x0, 0.31 + deep, z1 - z0, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: -0.31 * (i + 1) - deep }); const tr = 0.34;
    for (let i = 0; i < 4; i++) b.with({ ev: i < 3 ? 'B' : 'B', s: i === 2 ? 'marble' : 'marble', tint: i >= 2 ? '#b7bdbf' : '#ffffff', bevel: 0.015 }, () => { const t = i * tr, dp = i === 3 ? 0.5 : 0; for (const k of [-1, 1]) { const a = k * (X + 0.08 + t), c = k * (xi - 0.08 - t); st(Math.min(a, c), Math.max(a, c), zb - 0.05, zf + 0.08 + t, i, dp); } st(-xi, xi, zb - 0.05, zc + 0.08 + t, i, dp); });
    b.with({ s: 'porosA', ev: 'A', bevel: 0.01 }, () => { const t = 3 * tr + 0.06, fb = (x0: number, x1: number, z0: number, z1: number) => b.box(x1 - x0, 3.4, z1 - z0, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: -4.64 }); for (const k of [-1, 1]) { const a = k * (X + 0.08 + t), c = k * (xi - 0.08 - t); fb(Math.min(a, c), Math.max(a, c), zb - 0.05, zf + 0.08 + t); } fb(-xi, xi, zb - 0.05, zc + 0.08 + t); });
    b.with({ s: 'porosA', ev: 'A', bevel: 0.01 }, () => b.box(0.5, 4.2, zf - zb + 1, { x: X + 1.0, y: -4.6, z: (zf + zb) / 2 })); b.with({ s: 'porosA', ev: 'B' }, () => b.box(2 * X + 1.6, 4, 0.5, { y: -4.6, z: zf - 0.1 - 17.2 }));
    b.with({ s: 'clay', ev: 'A', bevel: 0 }, () => { b.box(2 * X - 1.4, 0.05, zc - zb - 1.5, { y: -0.03, z: (zc + zb) / 2 - 0.1 }); for (const k of [-1, 1]) b.box(Ww - 1.7, 0.05, zf - zc + 0.4, { x: k * (X - Ww / 2), y: -0.031, z: (zc + zf) / 2 - 0.95 }); });
    const Hw = top(o) - o.G; b.with({ s: 'porosA', ev: 'B', bevel: 0.006 }, () => { b.wall([-X + 0.4, zb + 0.35], [X - 0.4, zb + 0.35], { h: Hw, t: 0.6, ext: 0.3 }); for (const k of [-1, 1]) { b.wall([k * (X - 0.4), zb + 0.35], [k * (X - 0.4), zf - 2.9], { h: Hw, t: 0.6 }); b.with({ s: 'marble' }, () => { b.box(0.82, o.h - 0.3, 0.8, { x: k * (X - 0.4), z: zf - 2.5 }); b.box(0.94, 0.3, 0.92, { x: k * (X - 0.4), y: o.h - 0.3, z: zf - 2.5 }); }); } });
    b.with({ s: 'marble', ev: 'C', bevel: 0.01 }, () => { b.box(2 * X - 1.5, 0.95, 0.06, { z: zb + 0.66 }); for (const k of [-1, 1]) b.box(0.06, 0.95, zf - zb - 3.6, { x: k * (X - 0.73), z: (zf + zb) / 2 - 1.35 }); });
    const col = doricCol(b, o); const at = (x: number, z: number) => put(b, col, { x, z }); b.with({ ev: 'B' }, () => {
      for (const k of [-1, 1]) { for (let i = 0; i < 6; i++) at(k * (X - e - i * (Ww - 2 * e) / 5), zf - e); for (let i = 1; i < 3; i++) at(k * (xi + e), zf - e - i * (zf - zc) / 3); at(k * (xi + e), zc - e); } for (let i = 1; i < 8; i++) at(-xi - e + i * 2 * (xi + e) / 8, zc - e); });
    const ion = ionicCol(b, 6.05, 0.686, 'marble'); b.with({ ev: 'B' }, () => { for (let i = 0; i < 7; i++) put(b, ion, { x: (i - 3) * 5.95, z: -3.45 }); for (const k of [-1, 1]) put(b, ion, { x: k * 17.85, z: 2.75 }); });
    const path: P2[] = [[-X, zf], [-xi, zf], [-xi, zc], [xi, zc], [xi, zf], [X, zf], [X, zb], [-X, zb]]; entablature(cx, path, true, [10, 6, 24, 6, 10, 16, 0, 16], o, o.h);
    // roof: two gabled wings returning into a long gable with the same slope
    const y = top(o) + 0.05, ov = o.out + 0.04, Xe = X + ov, Zf = zf + ov, Zb = zb - ov, Zc = zc + ov, R = (Zc - Zb) / 2, zm = (Zc + Zb) / 2, R2 = (Ww + 2 * ov) / 2, rise = 1.52, yr = y + rise; const base = { kind: 'corinthian' as const, s: 'tile', deckS: 'wood', across: 0.62, course: 0.7 };
    const q = (e0: P2, e1: P2, r1: P2, r0: P2, seed: number) => lite(b, () => roofPlane(b, { ...base, seed, e0: [e0[0], y, e0[1]], e1: [e1[0], y, e1[1]], r1: [r1[0], yr, r1[1]], r0: [r0[0], yr, r0[1]] })); b.with({ ev: 'B' }, () => {
      q([Xe, Zb], [-Xe, Zb], [-Xe + R2, zm], [Xe - R2, zm], 1); q([-Xe + 2 * R2, Zc], [Xe - 2 * R2, Zc], [Xe - R2, zm], [-Xe + R2, zm], 2); q([-Xe, Zb], [-Xe, Zf], [-Xe + R2, Zf], [-Xe + R2, zm], 3); q([-Xe + 2 * R2, Zf], [-Xe + 2 * R2, Zc], [-Xe + R2, zm], [-Xe + R2, Zf], 4); q([Xe, Zf], [Xe, Zb], [Xe - R2, zm], [Xe - R2, Zf], 5); q([Xe - 2 * R2, Zc], [Xe - 2 * R2, Zf], [Xe - R2, Zf], [Xe - R2, zm], 6);
      b.with({ s: 'tile', collide: false, bevel: 0 }, () => { b.tube([[-Xe + R2, yr + 0.02, zm], [Xe - R2, yr + 0.02, zm]], 0.11, 7); for (const k of [-1, 1]) { b.tube([[k * (Xe - R2), yr + 0.02, zm], [k * (Xe - R2), yr + 0.02, Zf]], 0.11, 7); b.tube([[k * (Xe - R2), yr + 0.02, zm], [k * Xe, y + 0.04, Zb]], 0.1, 6); } }); });
    for (const k of [-1, 1]) b.at({ x: k * (X - Ww / 2), z: zf }, () => pediment(cx, Ww, rise, o, y - 0.05, { tymp: 'marble', tint: '#ffffff', sima: 'marble' })); void orn;
    // sloping rafters were visible from below (Doric outside, Ionic inside)
    b.at({ z: zm }, () => timbers(b, 2 * X - 1.2, 2 * R - 0.9, y - 0.12, rise * 0.95, { rafters: 15, purlins: 3, size: 0.17 })); for (const k of [-1, 1]) b.at({ x: k * (X - Ww / 2), z: (zf + zc) / 2 - 0.95, ry: Math.PI / 2 }, () => timbers(b, zf - zc + 0.1, 2 * R2 - 0.9, y - 0.12, rise * 0.95, { rafters: 3, purlins: 3, size: 0.17 }));
    b.with({ ev: 'B' }, () => { bench(cx, 0, zb + 0.95, 2 * X - 2, 0.48, 0.44, 0, 'marble'); for (const k of [-1, 1]) bench(cx, k * (X - 1.0), (zb + zf) / 2 - 1.2, zf - zb - 4.6, 0.48, 0.44, Math.PI / 2, 'marble'); });
  });
}

/* ------------------------------------------------------------------ Stoa Poikile */
// West end, depth, column spacing (1.998 m) and the unfluted inner Ionic columns are excavated (Shear 1984, Camp 2007); the length and the east end are restored.
export const POIK: Order = { h: 4.1, d: 0.72, fl: 20, A: 0.62, F: 0.6, G: 0.28, t: 0.66, tw: 0.4, out: 0.42, col: 'poros', ent: 'poros', met: 'marble', ev: 'C', taper: 0.77 };
export function poikile(cx: Ctx) {
  const { b } = cx, f = SITE.poikile, o = POIK, w = f.w - 0.12, d = f.d - 0.12;
  cx.in(f, () => {
    b.with({ ev: 'A', s: 'poros', tint: '#f4ead6' }, () => crepis(b, f.w, f.d, 3, 0.29, 0.33, 'fl', { y: 0, deep: 0.8 })); b.with({ s: 'clay', ev: 'A', bevel: 0 }, () => b.box(f.w - 1.2, 0.05, f.d - 1.4, { y: -0.032, z: 0 }));
    const x0 = f.w / 2 - 0.4, zb = -f.d / 2 + 0.4, za = f.d / 2 - 0.42, Hw = top(o) - o.G; b.with({ ev: 'B', s: 'porosA', bevel: 0.006 }, () => { b.wall([-x0, zb], [x0, zb], { h: Hw, t: 0.66, ext: 0.33 }); for (const k of [-1, 1]) b.wall([k * x0, zb], [k * x0, za - 0.3], { h: Hw, t: 0.66 }); });
    b.with({ ev: 'A', s: 'poros', bevel: 0.01 }, () => { b.box(f.w - 1.46, 0.94, 0.05, { z: zb + 0.35 }); for (const k of [-1, 1]) { b.box(0.05, 0.94, f.d - 1.8, { x: k * (x0 - 0.35), z: 0 }); b.with({ ev: 'B' }, () => { b.box(0.74, o.h - 0.28, 0.76, { x: k * x0, z: za }); b.box(0.86, 0.28, 0.88, { x: k * x0, y: o.h - 0.28, z: za }); }); } });
    const col = doricCol(b, o, '#fff6e6'); b.with({ ev: 'B' }, () => { for (let i = 0; i < 23; i++) put(b, col, { x: (i - 11) * 1.998, z: za }); });
    const ion = ionicCol(b, 5.35, 0.6, 'poros', '#fff6e6'); b.with({ ev: 'A' }, () => { for (let i = 0; i < 11; i++) put(b, ion, { x: -f.w / 2 + 4.25 + i * 4.0, z: -0.1 }); });
    entablature(cx, [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]], true, [48, 11, 0, 11], o, o.h);
    const rise = 1.5; hallRoof(cx, w, d, o, rise, '#b98a5c', 9); timbers(b, w - 1.3, d - 0.2, top(o) - 0.02, rise * 0.93, { rafters: 23, purlins: 3, size: 0.15 });
    b.with({ ev: 'B' }, () => { bench(cx, 0, zb + 0.6, f.w - 1.6, 0.45, 0.45, 0, 'poros'); for (const k of [-1, 1]) bench(cx, k * (x0 - 0.6), -0.2, f.d - 3.4, 0.45, 0.45, Math.PI / 2, 'poros'); });
  });
}

/* ------------------------------------------------------------------ South Stoa I */
// 80.5 × 14.9 m, 45 columns at 1.745 m, 22 inner supports at 3.49 m, 15 rooms with off-centre doors; mudbrick walls on a stone socle (Agora XIV pp. 74–78; Thompson 1968).
export const SOUTH: Order = { h: 3.55, d: 0.56, fl: 16, A: 0.48, F: 0.5, G: 0.24, t: 0.5, tw: 0.35, out: 0.34, col: 'stucco', ent: 'stucco', met: 'stucco', ev: 'C', taper: 0.78 };
export const SOUTH_ROOM = { w: 5.31, open: 4 };
export function southStoa(cx: Ctx) {
  const { b, s } = cx, f = SITE.south, o = SOUTH; const zf = f.d / 2, zw = zf - 9.3, zb = -f.d / 2 + 0.25, xe = f.w / 2 - 0.3; void s;
  cx.in(f, () => {
    b.with({ ev: 'A', s: 'poros' }, () => b.box(f.w, 0.6, 1.0, { y: -0.6, z: zf - 0.45 })); b.with({ ev: 'A', s: 'clay', bevel: 0 }, () => b.box(f.w - 0.8, 0.3, f.d - 1.0, { y: -0.32, z: -0.3 }));
    const col = doricCol(b, o), inner = duo(b, () => b.with({ s: 'stucco' }, () => { b.cyl(0.21, 0.18, 3.75, 14); b.box(0.5, 0.16, 0.5, { y: 3.75 }); }), () => b.with({ s: 'stucco', bevel: 0 }, () => { b.cyl(0.21, 0.18, 3.75, 7); b.box(0.5, 0.16, 0.5, { y: 3.75 }); }), 0.34, 3.9);
    b.with({ ev: 'B' }, () => { for (let i = 0; i < 45; i++) put(b, col, { x: (i - 22) * 1.745, z: zf - 0.35 }); for (let i = 0; i < 22; i++) put(b, inner, { x: (i - 10.5) * 3.49, z: zf - 4.65 }); });
    const W = f.w - 0.1; entablature(cx, [[W / 2, -f.d / 2 + 0.05], [-W / 2, -f.d / 2 + 0.05], [-W / 2, zf - 0.05], [W / 2, zf - 0.05], [W / 2, -f.d / 2 + 0.051]], false, [0, 0, 90, 0], o, o.h, { orn: false });
    const ops = Array.from({ length: 15 }, (_, i) => ({ at: 0.35 + SOUTH_ROOM.w * i + SOUTH_ROOM.w * 0.62, w: 1.2, h: 2.15, lintel: { s: 'wood', h: 0.16, over: 0.2 } }));
    b.with({ ev: 'B', s: 'lime', wobble: 0.018, seg: 0.9 }, () => { b.wall([-xe, zw], [xe, zw], { h: 4.6, t: 0.46, openings: ops }); b.wall([-xe, zb], [xe, zb], { h: 7.2, t: 0.5 }); for (const k of [-1, 1]) b.wall([k * xe, zb], [k * xe, zf - 0.7], { h: 4.55, t: 0.5 }); });
    b.with({ ev: 'A', s: 'rubble', wobble: 0.015, bevel: 0.02 }, () => { let x = -xe; for (const p of [...ops, { at: 2 * xe + 0.6, w: 1.2 }]) { const x1 = -xe + p.at - p.w / 2 - 0.02; if (x1 - x > 0.1) b.box(x1 - x, 0.5, 0.52, { x: (x + x1) / 2, z: zw }); x = x1 + p.w + 0.04; } });
    b.with({ ev: 'C' }, () => lite(b, () => gableRoof(b, f.w - 0.2, f.d + o.out * 2, { y: top(o) + 0.04, rise: 2.7, kind: 'lakonian', s: 'tile', deckS: 'wood', over: 0.05, overEnd: 0.2, across: 0.5, course: 0.95, seed: 5 }))); b.with({ s: 'lime', ev: 'C', collide: false }, () => { for (const k of [-1, 1]) b.prism([[-f.d / 2, top(o) - 0.1], [f.d / 2, top(o) - 0.1], [0, top(o) + 2.6]], 0.3, { ry: k * Math.PI / 2, x: k * (f.w / 2 - 0.35) }); });
    b.with({ s: 'wood', ev: 'C', collide: false }, () => { b.beam([-xe, 3.98, zf - 4.65], [xe, 3.98, zf - 4.65], 0.22, 0.24); for (let i = 0; i < 46; i++) { const x = (i - 22.5) * 1.745; b.beam([x, 4.2, zf - 0.6], [x, 4.2, zw], 0.13, 0.17); } }); b.with({ s: 'pine', ev: 'C', collide: false, bevel: 0 }, () => b.box(f.w - 0.9, 0.04, 9, { y: 4.3, z: zf - 4.8 }));
    for (let i = 0; i < 15; i++) { const x = -xe + ops[i].at; for (const k of [-1, 1]) b.at({ x: x + k * 0.3, z: zw - 0.05 }, () => b.with({ s: 'wood', ev: 'C' }, () => { b.box(0.59, 2.13, 0.06); near(b, () => { for (const y of [0.3, 1.0, 1.75]) b.box(0.55, 0.1, 0.03, { y, z: 0.045 }); }); })); }
    void C;
  });
}
