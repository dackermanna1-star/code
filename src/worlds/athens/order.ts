/** The Doric and Ionic orders of the late 5th century, with their painted parts. Proportions are set per building. */
import { column, gableRoof } from '../../kit/arch.ts';
import type { Builder } from '../../kit/Builder.ts';
import { C, duo, sweep, type Ctx, type Duo } from './ctx.ts';

export interface Order { /** column height, lower diameter, flutes (0 = plain) */ h: number; d: number; fl: number; /** heights of architrave, frieze, cornice */ A: number; F: number; G: number; /** architrave thickness */ t: number; /** triglyph width */ tw: number; /** cornice projection */ out: number; /** surfaces: columns, entablature, metopes */ col: string; ent: string; met: string; /** strength of the painted scheme is attested (B) or transferred (C) */ ev: 'B' | 'C'; taper?: number }
export const top = (o: Order) => o.h + o.A + o.F + o.G;
/** fluted shaft with swelling, annulets, echinus and abacus */
function doricNear(b: Builder, q: { h: number; d: number; taper: number; capH: number; abacus: number }, fl: number) { const R = q.d / 2, r1 = R * q.taper, ch = q.capH, t1 = q.h - ch, ab = q.abacus / 2; b.lathe([0, 0.3, 0.65, 1].map(t => [(R + (r1 - R) * t) * (1 + 0.018 * Math.sin(Math.PI * t)), t1 * t] as [number, number]), 20, { flutes: fl, fluteDepth: 0.075 }); b.lathe([[r1, t1], [r1 * 1.05, t1 + ch * 0.08], [r1 * 1.02, t1 + ch * 0.12], [r1 * 1.1, t1 + ch * 0.16], [ab * 0.93, t1 + ch * 0.46], [ab * 0.96, t1 + ch * 0.55]], 22, { collide: false }); b.box(ab * 2, ch * 0.45, ab * 2, { y: t1 + ch * 0.55 }); }
export function doricCol(b: Builder, o: Order, tint = '#ffffff'): Duo { const q = { h: o.h, d: o.d, taper: o.taper ?? 0.77, capH: o.d * 0.48, abacus: o.d * 1.12 }; return duo(b, () => b.with({ s: o.col, bevel: 0.01, tint }, () => { doricNear(b, q, o.fl); b.with({ tint: C.red, s: 'paint' }, () => { const r = o.d / 2 * q.taper; b.lathe([[r * 1.06, o.h - q.capH * 0.95], [r * 1.075, o.h - q.capH * 0.9]], 20, { collide: false }); }); }), () => b.with({ s: o.col, bevel: 0, tint }, () => column(b, { ...q, order: 'plain', flutes: 0 })), o.d * 0.82, o.h); }
export function ionicCol(b: Builder, h: number, d: number, s: string, tint = '#ffffff'): Duo { return duo(b, () => b.with({ s, tint, bevel: 0.008 }, () => { column(b, { h, d, order: 'ionic', flutes: 0, taper: 0.83 }); b.with({ s: 'paint', tint: C.ochre, collide: false }, () => { const r = d / 2 * 0.83; for (const x of [-1, 1]) for (const z of [-1, 1]) b.sphere(d * 0.06, { x: x * r * 1.12, y: h - d * 0.4 * 0.64, z: z * r * 1.06, seg: 5 }); }); }), () => b.with({ s, tint, bevel: 0 }, () => { b.cyl(d * 0.64, d * 0.6, d * 0.28, 12); b.cyl(d / 2, d * 0.415, h - d * 0.28, 10, { y: d * 0.28 }); b.box(d * 1.5, d * 0.4, d * 0.95, { y: h - d * 0.4 }); }), d * 0.85, h); }

const trig = (b: Builder, o: Order) => { const w = o.tw / 2, g = o.tw / 6, d = Math.min(0.045, o.tw * 0.085), cap = o.F * 0.13; return b.proto(() => b.with({ s: 'paint', tint: C.blue, bevel: 0 }, () => { const p: [number, number][] = [[-w, -0.1], [w, -0.1], [w, 0.045 - d], [w - g * 0.5, 0.045]]; for (const q of [w - 2 * g, w - 4 * g]) p.push([q + g * 0.55, 0.045], [q, 0.045 - d], [q - g * 0.55, 0.045]); p.push([-w + g * 0.5, 0.045], [-w, 0.045 - d]); b.slab(p, o.F - cap); b.box(o.tw, cap, 0.16, { y: o.F - cap, z: -0.03 }); })); };
const gutta = (b: Builder, r: number, h: number) => b.proto(() => b.with({ s: 'paint', bevel: 0, tint: '#e9dfca' }, () => b.box(r * 1.7, h, r * 1.7, { skip: 'y+', taper: 1.15 })));

/**
 * Entablature along a path (outer face of the architrave, outside towards +z for a path running +x).
 * `tri[i]` = number of intervals between triglyph axes on edge i (0 = plain wall crown).
 */
export function entablature(cx: Ctx, path: [number, number][], closed: boolean, tri: number[], o: Order, y0: number, q: { inner?: boolean; reliefs?: (edge: number, k: number, x: number, z: number, ry: number, w: number, h: number, y: number) => void; orn?: boolean } = {}) {
  const { b, orn } = cx; const A = o.A, F = o.F, G = o.G, t = o.t, yF = y0 + A, yG = yF + F, yT = yG + G; const te = A * 0.11;
  b.with({ collide: false, bevel: 0 }, () => {
    b.with({ s: o.ent }, () => { sweep(b, path, [[-t, yT], [-t, y0], [0, y0], [0, y0 + A - te]], closed); sweep(b, path, [[0, yF], [-0.03, yF + 0.001], [-0.03, yG]], closed); });
    b.with({ s: 'paint', tint: C.red, ev: o.ev }, () => sweep(b, path, [[0, y0 + A - te], [0.05, y0 + A - te], [0.05, yF], [0, yF]], closed));
    // cornice: soffit slopes down and outwards, red between the blue mutules
    const sl = o.out * 0.16; b.with({ s: 'paint', tint: C.red, ev: o.ev }, () => sweep(b, path, [[0.0, yG], [0.05, yG + G * 0.02], [0.05, yG + G * 0.12], [o.out, yG + G * 0.12 - sl]], closed)); b.with({ s: o.ent }, () => sweep(b, path, [[o.out, yG + G * 0.12 - sl], [o.out, yT - G * 0.2], [o.out + 0.05, yT - G * 0.12], [o.out + 0.05, yT], [-t, yT]], closed));
  });
  const T = trig(b, o), gu = gutta(b, o.tw * 0.055, 0.035), mu = b.proto(() => b.with({ s: 'paint', tint: C.blue, bevel: 0 }, () => b.box(o.tw, 0.045, o.out * 0.78))); const n = path.length;
  for (let e = 0; e < (closed ? n : n - 1); e++) {
    const a = path[e], c = path[(e + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]), ry = -Math.atan2(c[1] - a[1], c[0] - a[0]);
    b.at({ x: a[0], z: a[1], ry }, () => {
      if (q.orn !== false) { orn.strip(b, [-o.out * 0.9 * (closed ? 1 : 0), yT - G * 0.56, o.out], [L + o.out * 0.9 * (closed ? 1 : 0), yT - G * 0.56, o.out], [0, G * 0.36, 0], 'leaf'); orn.strip(b, [0, yG - F * 0.12, -0.03], [L, yG - F * 0.12, -0.03], [0, F * 0.1, 0], 'tongue'); }
      const N = tri[e] ?? 0; if (!N) return; const st = (L - o.tw) / N; const sl = Math.atan(0.16);
      b.with({ ev: o.ev, collide: false }, () => { for (let k = 0; k <= N; k++) { const x = o.tw / 2 + k * st; b.stamp(T, { x, y: yF, z: 0 }); b.with({ s: 'paint', tint: C.blue, bevel: 0 }, () => b.box(o.tw, te * 0.55, 0.04, { x, y: y0 + A - te * 1.5, z: 0.02 })); b.with({ lod: 'near', shadow: false }, () => { for (let g = 0; g < 6; g++) b.stamp(gu, { x: x + (g - 2.5) * o.tw / 6, y: y0 + A - te * 1.5 - 0.035, z: 0.022 }); }); for (const xx of k < N ? [x, x + st / 2] : [x]) { b.stamp(mu, { x: xx, y: yG + G * 0.12 - o.out * 0.08 - 0.05, z: o.out * 0.52, rx: sl } as any); b.with({ lod: 'near', shadow: false }, () => { for (let g = 0; g < 6; g++) for (let j = 0; j < 3; j++) b.stamp(gu, { x: xx + (g - 2.5) * o.tw / 6, y: yG + G * 0.12 - o.out * 0.16 * ((0.25 + j * 0.26)) - 0.085, z: o.out * (0.25 + j * 0.26), s: 0.9 }); }); } } });
      if (q.reliefs) { const wm = st - o.tw; for (let k = 0; k < N; k++) { const x = o.tw + k * st + wm / 2; q.reliefs(e, k, x, -0.03, 0, wm, F, yF); } }
    });
  }
}
/** Gable with tympanum, raking cornice and painted sima; stands at the local origin facing +z, width w between outer architrave faces. */
export function pediment(cx: Ctx, w: number, rise: number, o: Order, y: number, t: { tymp: string; tint: string; sima: string }) {
  const { b, orn } = cx; const W = w / 2 + o.out, a = Math.atan2(rise, W), L = W / Math.cos(a), g = o.G * 0.75;
  b.with({ collide: false, s: t.tymp, tint: t.tint, bevel: 0 }, () => b.prism([[-w / 2, y - 0.02], [w / 2, y - 0.02], [0, y + rise * (w / 2) / W]], 0.25, { z: -0.35 }));
  for (const s of [-1, 1]) b.at({ x: s * W, y, ry: s > 0 ? Math.PI : 0 }, () => b.at({ rz: a }, () => { const z = s > 0 ? -1 : 1; b.with({ collide: false, s: o.ent, bevel: 0.01 }, () => b.box(L + g * 0.3, g, o.out + 0.35, { x: L / 2, y: -0.01, z: z * (o.out / 2 - 0.17), skip: 'y+' })); b.with({ collide: false, s: t.sima, bevel: 0.01 }, () => b.box(L + 0.2, g * 0.7, 0.14, { x: L / 2, y: g, z: z * (o.out + 0.0) })); if (s < 0) { orn.strip(b, [0.1, g * 1.06, o.out + 0.07], [L, g * 1.06, o.out + 0.07], [0, g * 0.58, 0], 'anthemion'); orn.strip(b, [0.1, g * 0.55, o.out + 0.005], [L, g * 0.55, o.out + 0.005], [0, g * 0.38, 0], 'leaf'); } else { orn.strip(b, [L, g * 1.06, -o.out - 0.07], [0.1, g * 1.06, -o.out - 0.07], [0, g * 0.58, 0], 'anthemion'); orn.strip(b, [L, g * 0.55, -o.out - 0.005], [0.1, g * 0.55, -o.out - 0.005], [0, g * 0.38, 0], 'leaf'); } }));
}
/** palmette antefixes along both eaves of a gable roof whose ridge runs along x */
export function antefixes(b: Builder, w: number, z: number, y: number, step: number, tint: string, s = 'tile') { const p = b.proto(() => b.with({ s, tint, bevel: 0 }, () => { b.prism([[-0.09, 0], [0.09, 0], [0.11, 0.1], [0.075, 0.19], [0, 0.24], [-0.075, 0.19], [-0.11, 0.1]], 0.05); b.with({ s: 'paint', tint: '#3a2a22' }, () => { for (let i = -2; i <= 2; i++) b.at({ x: 0, y: 0.05, z: 0.052, rz: -i * 0.5 }, () => b.box(0.018, 0.14, 0.006, { y: 0.02 })); }); })); b.with({ lod: 'near', collide: false }, () => { const n = Math.round(w / step); for (let i = 0; i <= n; i++) for (const k of [1, -1]) b.stamp(p, { x: (i / n - 0.5) * w, y, z: k * z, ry: k > 0 ? 0 : Math.PI }); }); }
/** exposed timber roof: principal rafters over the supports, purlins, common rafters */
export function timbers(b: Builder, w: number, d: number, y: number, rise: number, o: { rafters: number; purlins?: number; size?: number; ridgeY?: number }) { const k = o.size ?? 0.16; b.with({ s: 'wood', bevel: 0, collide: false, ev: 'C', shadow: false }, () => { for (let i = 0; i <= o.rafters; i++) { const x = (i / o.rafters - 0.5) * (w - 0.3); for (const s of [-1, 1]) b.beam([x, y - k * 0.6, s * d / 2], [x, y + rise - k * 0.6, 0], k * 0.9, k * 1.2); } const n = o.purlins ?? 3; for (let j = 0; j <= n; j++) for (const s of j === n ? [1] : [-1, 1]) { const t = j / n; b.beam([-w / 2, y + rise * t - k * 1.9 * (j ? 1 : 0.9), s * d / 2 * (1 - t)], [w / 2, y + rise * t - k * 1.9 * (j ? 1 : 0.9), s * d / 2 * (1 - t)], k * 1.2, k * 1.3); } }); }
export { gableRoof };
