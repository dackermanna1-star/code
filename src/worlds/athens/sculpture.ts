/** Places the sculpture: temple reliefs, cult statues, roof figures, herms, and the doors of the council buildings. */
import { plankDoor } from '../../kit/arch.ts';
import { C, near, type Ctx } from './ctx.ts';
import { D, H, SITE, world2 } from './site.ts';
import { herms, type HermAt } from './monuments.ts';
import { bronzeTone, cast, stand, type Cast } from './statues.ts';
import { CELLA, HEPH } from './temple.ts';

/** Sculptured metopes: ten on the east front (labours of Herakles) and four at the east end of each flank (deeds of Theseus); the others were plain. */
export function metopeMaker(cx: Ctx) {
  const { b } = cx; const set = [0, 1, 2, 3].map(i => cast(b, ('combat' + i) as 'combat0', 'marble', '#fff6e6')); let n = 0; const cloak = [C.red, '#3f6291', '#b9893c'];
  return (k: number, x: number, y: number, z: number, w: number, h: number) => { const east = k < 7 * 1 + 10 && Math.abs(z - 15.77) < 0.6; const ry = east ? 0 : x > 0 ? Math.PI / 2 : -Math.PI / 2; const c = set[(n * 3 + (n >> 2)) % 4]; n++; b.with({ ev: 'B' }, () => stand(b, c, { x, y: y + 0.015, z, ry, s: h * 0.98 / 1.78, sz: 0.7, tint: n % 2 ? '#ffffff' : '#f2e2cc' }, 0)); void w; void cloak; };
}
export function templeSculpture(cx: Ctx) {
  const { b } = cx, c = CELLA, o = HEPH; const set = [0, 1, 2, 3].map(i => cast(b, ('combat' + i) as 'combat0', 'marble', '#fff6e6')), dr = cast(b, 'draped1', 'marble', '#f4e6d0'), mo = cast(b, 'mother', 'marble', '#f4e6d0');
  cx.in(SITE.heph, () => {
    // frieze over the front porch: a battle watched by seated gods; individual figures are generalised
    b.with({ ev: 'B' }, () => { const y = o.h + o.A + 0.03, z = c.pron + 0.24, s = 0.6 / 1.78; for (let i = 0; i < 13; i++) { const x = (i - 6) * 0.9; if (i === 3 || i === 9) { for (const q of [-0.3, 0, 0.3]) stand(b, mo, { x: x + q, y, z: z - 0.02, ry: (i === 3 ? 1 : -1) * 1.15, s: s * 1.2, sz: 0.8 }, 0); } else stand(b, set[(i * 5) % 4], { x, y, z, ry: i % 3 === 0 ? 0.3 : -0.2, s, sz: 0.7, tint: i % 2 ? '#ffffff' : '#ecd8c0' }, 0); } for (let i = 0; i < 9; i++) stand(b, i % 3 ? set[i % 4] : dr, { x: -(i - 4) * 0.78, y, z: c.opis - 0.24, ry: Math.PI, s, sz: 0.7 }, 0); });
    // base of dark Eleusinian stone with white figures pinned to it; two bronze statues by Alkamenes, just finished
    b.at({ z: -3.75, y: 0.055 }, () => { b.with({ s: 'paint', tint: C.eleusis, ev: 'B', rough: -0.3 }, () => { b.box(3.5, 0.16, 1.9); b.box(3.2, 0.82, 1.6, { y: 0.16 }); b.box(3.42, 0.14, 1.82, { y: 0.98 }); }); b.with({ ev: 'B' }, () => { for (let i = 0; i < 9; i++) stand(b, i % 2 ? dr : mo, { x: (i - 4) * 0.34, y: 0.2, z: 0.8, ry: (i - 4) * -0.12, s: (i % 2 ? 0.72 : 0.8) / 1.78, sz: 0.5, tint: '#ffffff' }, 0); });
      const he = cast(b, 'hephaistos', 'bronze', '#ffffff', bronzeTone), at = cast(b, 'athena', 'bronze', '#f0dcb8', bronzeTone); b.with({ ev: 'C' }, () => { stand(b, at, { x: -0.78, y: 1.12, z: 0, s: 1.36, ry: 0.12 }, 0); stand(b, he, { x: 0.78, y: 1.12, z: 0.02, s: 1.36, ry: -0.12 }, 0); });
      b.with({ s: 'bronze', ev: 'D' }, () => { b.tube([[-1.5, 1.12, 0.45], [-1.5, 4.3, 0.45]], 0.018, 6); }); });
    // offering table and two bronze basins
    b.with({ s: 'marble', ev: 'D' }, () => { b.box(1.5, 0.1, 0.6, { y: 0.8, z: -1.9 }); for (const x of [-0.6, 0.6]) b.box(0.12, 0.76, 0.5, { x, y: 0.055, z: -1.9 }); }); near(b, () => b.with({ s: 'bronze', ev: 'D' }, () => { b.at({ x: -0.35, y: 0.9, z: -1.9 }, () => b.lathe([[0.001, 0.012], [0.06, 0], [0.14, 0.035], [0.15, 0.05], [0.14, 0.05], [0.06, 0.016], [0.001, 0.02]], 22)); b.at({ x: 0.3, y: 0.9, z: -1.88 }, () => b.lathe([[0.001, 0], [0.04, 0], [0.065, 0.07], [0.03, 0.14], [0.04, 0.19], [0.03, 0.19], [0.02, 0.14]], 16)); }));
  });
}
/** Mother of the Gods in the council house: cult attested, place and date of the statue not. */
export function mother(cx: Ctx) { const { b } = cx, m = cast(b, 'mother', 'marble', '#fbf3e2'); cx.in(SITE.oldB, () => b.with({ ev: 'D' }, () => b.at({ x: 5.25, z: 3.75, ry: Math.PI }, () => { b.with({ s: 'marble' }, () => { b.box(1.2, 0.5, 1.1); b.box(1.3, 0.08, 1.2, { y: 0.5 }); }); stand(b, m, { x: 0, y: 0.58, z: 0, s: 1.15 }, 0.6); }))); }
/** Terracotta figures on the roof corners of the Royal Stoa: Theseus throwing Skiron, and Dawn carrying Kephalos (Paus. 1.3.1). Their shapes are stand-ins. */
export function akroteria(cx: Ctx) { const { b } = cx, f = SITE.royal, a = cast(b, 'combat2', 'pot', '#e8c4a0'), c = cast(b, 'combat0', 'pot', '#f0d8b8'), y = 4.31; cx.in(f, () => b.with({ ev: 'C' }, () => { stand(b, a, { x: f.w / 2 + 0.1, y: y + 1.25, z: 0, ry: Math.PI / 2 * 0, s: 0.62 }, 0); stand(b, c, { x: -f.w / 2 - 0.1, y: y + 1.25, z: 0, s: 0.62 }, 0); b.with({ s: 'pot' }, () => { for (const k of [-1, 1]) b.box(0.7, 0.16, 0.5, { x: k * (f.w / 2 + 0.1), y: y + 1.11 }); }); })); }

export const HERMS: HermAt[] = (() => { const out: HermAt[] = []; const R = SITE.royal; [-7.9, -5.7, -3.4, 7.0, 8.9].forEach((lx, i) => { const [x, z] = world2(R, lx, 7.3 + (i % 2) * 0.35); out.push({ x, z, yaw: R.yaw + (i % 3 - 1) * 4, kind: [1, 2, 4, 3, 1][i], broken: i === 2, lean: [0, 0.02, -0.03, 0, 0.015][i], s: 1 + (i % 3) * 0.03 }); });
  ([[-2.3, 11.8, 139, 3, 0, 1], [1.6, 14.4, 142, 2, 0.045, 1.03], [5.3, 17.1, 139, 1, -0.02, 0.98], [-7.6, -8.6, 24, 4, 0, 1], [-4.5, -9.2, 18, 2, 0, 1.02], [-0.4, -22.4, 20, 1, 0.02, 1], [4.4, -21.2, 15, 3, 0, 1], [-10.6, 13.6, 84, 0, 0, 0.97], [6.0, -13.6, 190, 2, 0, 1], [-14.5, 12.2, 74, 4, 0.03, 1]] as const).forEach(([x, z, yaw, kind, lean, s], i) => out.push({ x, z, yaw, kind, lean, s, broken: i === 1 || i === 6, wrap: i === 8 })); return out; })();
export function placeHerms(cx: Ctx, hs: Cast[]) {
  herms(cx, hs, HERMS); const { b } = cx;
  // one pillar has already been lowered onto rollers for the carvers' street
  const x = -13.6, z = 3.4; b.at({ x, y: H(x, z), z, ry: 0.35 }, () => b.with({ ev: 'D' }, () => { b.with({ s: 'wood' }, () => { for (let i = 0; i < 4; i++) b.cyl(0.055, 0.055, 0.8, 9, { x: -0.4, y: 0.055, z: -0.5 + i * 0.36, rz: -Math.PI / 2 }); b.beam([-0.16, 0.13, -0.8], [-0.16, 0.13, 0.9], 0.1, 0.05); b.beam([0.16, 0.13, -0.8], [0.16, 0.13, 0.9], 0.1, 0.05); }); b.with({ s: 'marble', tint: '#f6f0e4', bevel: 0.012 }, () => { b.box(0.33, 0.28, 1.46, { y: 0.16 }); b.box(0.52, 0.13, 0.11, { y: 0.235, z: -0.515 }); }); stand(b, hs[2], { x: 0, y: 0.3, z: -0.735, rx: -Math.PI / 2 }, 0); b.with({ s: 'straw' }, () => { for (const q of [-0.3, 0.35]) b.tube([[-0.2, 0.15, q], [-0.19, 0.45, q], [0.19, 0.45, q], [0.2, 0.15, q], [-0.2, 0.15, q]], 0.014, 5); b.tube([[0, 0.3, 0.74], [0.1, 0.1, 1.3], [0.3, 0.02, 1.9], [0.1, 0.02, 2.3], [-0.3, 0.02, 2.2]], 0.014, 5); }); })); b.blocker(0.6, 0.5, 1.9, { x, y: H(x, z), z, ry: 0.35 });
}
/** Double doors of the Tholos and the council house. */
export function doors(cx: Ctx) {
  const { b, s } = cx; const pair = (f: { x: number; z: number; yaw: number }, y: number, lx: number, lz: number, w: number, h: number, label: string, open: boolean, ang = 1.5) => { const p = plankDoor(b, w / 2 - 0.01, h, { s: 'wood', planks: 4, iron: 'bronze' }); for (const k of [-1, 1]) { const [x, z] = world2(f, lx + k * w / 2, lz); s.door(p, { x, y, z, ry: f.yaw * D + (k > 0 ? Math.PI : 0) }, { w: w / 2 - 0.01, h, startOpen: open, open: k > 0 ? -ang : ang, label }); } };
  const t = SITE.tholos; pair(t, t.y + 0.03, 0, 8.72, 1.42, 2.26, 'door of the Tholos', true, 1.9); const f = SITE.oldB, hd = f.d / 2 - 0.4; pair(f, f.y + 0.02, -4.1, hd - 0.2, 1.7, 3.08, 'council house door', true, 1.62); pair(f, f.y + 0.02, 4.3, hd - 0.2, 1.7, 3.08, 'council house door', false, 1.62); pair(f, f.y + 0.02, -1.9, hd - 6.75, 1.5, 2.88, 'inner door', true, 1.6); pair(f, f.y + 0.02, 2.6, hd - 6.75, 1.5, 2.88, 'inner door', true, 1.6);
}
