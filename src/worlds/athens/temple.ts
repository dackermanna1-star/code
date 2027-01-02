/**
 * The Hephaisteion. Stylobate 13.71 × 31.78 m, 6 × 13 columns, column spacing 2.583 m contracted to 2.413 m at the corners.
 * Plan of the cella and its inner colonnade after Agora XIV pls. 5 and 12; heights from the standing building.
 */
import { C, crepis, near, put, sweep, type Ctx } from './ctx.ts';
import { lite } from './ctx.ts';
import { antefixes, doricCol, entablature, gableRoof, pediment, type Order } from './order.ts';
import { SITE } from './site.ts';

export const HEPH: Order = { h: 5.71, d: 1.018, fl: 20, A: 0.84, F: 0.83, G: 0.34, t: 0.9, tw: 0.515, out: 0.62, col: 'marble', ent: 'marble', met: 'marble', ev: 'C', taper: 0.776 };
export const CELLA = { hx: 3.5, pron: 10.33, wallE: 5.35, wallW: -7.5, opis: -11.4, t: 0.76 };
const along = (n: number, c: number, s: number) => { const p = [0]; for (let i = 1; i < n; i++) p.push(p[i - 1] + (i === 1 || i === n - 1 ? c : s)); const L = p[n - 1]; return p.map(x => x - L / 2); };
export const FX = along(6, 2.413, 2.583), FZ = along(13, 2.413, 2.583);
export function temple(cx: Ctx, metope: (k: number, x: number, y: number, z: number, w: number, h: number) => void) {
  const { b, orn } = cx, f = SITE.heph, o = HEPH, H = o.h + o.A + o.F + o.G;
  cx.in(f, () => {
    b.with({ ev: 'A', s: 'marbleA' }, () => crepis(b, f.w, f.d, 3, 0.35, 0.37, 'fblr', { deep: 0.5, s: ['marbleA', 'marbleA', 'porosA'] }));
    const col = doricCol(b, o); b.with({ ev: 'A' }, () => { FX.forEach((x, i) => FZ.forEach((z, j) => { if (i === 0 || i === 5 || j === 0 || j === 12) put(b, col, { x, z }); })); });
    const hx = f.w / 2 - 0.12, hz = f.d / 2 - 0.12; entablature(cx, [[-hx, hz], [hx, hz], [hx, -hz], [-hx, -hz]], true, [10, 24, 10, 24], o, o.h, { reliefs: (e, k, x, z, _r, wm, h, y) => { if (e === 0 || (e === 1 && k < 4) || (e === 3 && k > 19)) metope((e * 7 + k), x, y, z, wm, h); } });
    // ceiling of the colonnade: marble beams and coffers with painted stars
    const yc = o.h + o.A + 0.55, c = CELLA; b.with({ ev: 'A', s: 'marble', collide: false }, () => {
      b.with({ bevel: 0 }, () => { b.box(2 * hx - 1, 0.2, hz - c.pron - 0.6, { y: yc + 0.18, z: (hz + c.pron) / 2 - 0.1 }); b.box(2 * hx - 1, 0.2, hz + c.opis - 0.5, { y: yc + 0.18, z: -(hz - c.opis) / 2 + 0.1 }); for (const k of [-1, 1]) b.box(hx - c.hx - 0.9, 0.2, 2 * hz - 1.4, { x: k * (hx + c.hx) / 2, y: yc + 0.18 }); });
      FZ.forEach(z => { for (const k of [-1, 1]) if (Math.abs(z) < 12) b.box(hx - c.hx - 1.2, 0.34, 0.36, { x: k * (hx + c.hx) / 2, y: yc - 0.16, z }); }); FX.slice(1, 5).forEach(x => { b.box(0.36, 0.34, hz - c.pron - 1, { x, y: yc - 0.16, z: (hz + c.pron) / 2 - 0.1 }); b.box(0.36, 0.34, hz + c.opis - 1, { x, y: yc - 0.16, z: -(hz - c.opis) / 2 + 0.1 }); }); });
    const cof = (x0: number, x1: number, z0: number, z1: number) => { const n = Math.max(1, Math.round((z1 - z0) / 0.56)), h = (z1 - z0) / n, m = Math.max(1, Math.round((x1 - x0) / h)); for (let i = 0; i < n; i++) orn.strip(b, [x0, yc + 0.175, z0 + i * h], [x1, yc + 0.175, z0 + i * h], [0, 0, h], 'star', { u: m / 16 }); };
    for (let j = 0; j < 12; j++) for (const k of [-1, 1]) if (Math.abs(FZ[j] + 1.2) < 12) cof(k > 0 ? c.hx + 0.5 : -hx + 0.9, k > 0 ? hx - 0.9 : -c.hx - 0.5, FZ[j] + 0.2, FZ[j + 1] - 0.2); for (let i = 0; i < 5; i++) { cof(FX[i] + 0.2, FX[i + 1] - 0.2, c.pron + 0.5, hz - 0.95); cof(FX[i] + 0.2, FX[i + 1] - 0.2, -hz + 0.95, c.opis - 0.4); }
    // cella walls in regular ashlar with a tall orthostate course
    const Hw = yc + 0.25; b.with({ ev: 'A', s: 'marbleA', bevel: 0.006 }, () => { for (const k of [-1, 1]) b.wall([k * c.hx, c.opis + 0.35], [k * c.hx, c.pron - 0.35], { h: Hw, t: c.t }); b.wall([-c.hx, c.wallE], [c.hx, c.wallE], { h: Hw, t: c.t, openings: [{ at: c.hx, w: 2.5, h: 4.9 }] }); b.wall([-c.hx, c.wallW], [c.hx, c.wallW], { h: Hw, t: c.t });
      b.with({ s: 'marble' }, () => { for (const k of [-1, 1]) { b.box(0.06, 1.05, c.pron - c.opis - 0.9, { x: k * (c.hx + c.t / 2 + 0.02), z: (c.pron + c.opis) / 2 }); for (const [z, zz] of [[c.pron - 0.1, 1], [c.opis + 0.1, -1]] as const) { b.box(0.86, o.h - 0.32, 0.9, { x: k * c.hx, z }); b.box(0.98, 0.32, 1.02, { x: k * c.hx, y: o.h - 0.32, z }); void zz; } } b.box(0.24, 5.2, 0.9, { x: -1.37, z: c.wallE + 0.05 }); b.box(0.24, 5.2, 0.9, { x: 1.37, z: c.wallE + 0.05 }); b.box(3.3, 0.5, 0.95, { y: 4.9, z: c.wallE + 0.05 }); b.box(2.5, 0.06, 1.1, { z: c.wallE, y: -0.02 }); }); });
    b.with({ ev: 'A', s: 'marbleA' }, () => { b.box(2 * c.hx, 0.06, c.pron - c.wallW, { y: -0.005, z: (c.pron + c.wallW) / 2, skip: 'y-' }); b.box(2 * c.hx, 0.06, c.wallW - c.opis, { y: -0.005, z: (c.opis + c.wallW) / 2, skip: 'y-' }); });
    for (const x of [-1, 1]) b.with({ ev: 'A' }, () => { put(b, col, { x: x * 1.29, z: c.pron - 0.1, s: 0.985 }); put(b, col, { x: x * 1.29, z: c.opis + 0.1, s: 0.985 }); });
    // architrave and continuous frieze course over both inner porches; on the east it runs across to the outer colonnade
    b.with({ ev: 'A', s: 'marble', collide: false, bevel: 0.01 }, () => { for (const [z, w] of [[c.pron - 0.1, 2 * hx - 1.2], [c.opis + 0.1, 2 * c.hx + 0.9]] as const) { b.box(w, o.A, 0.8, { y: o.h, z }); b.with({ s: 'paint', tint: C.blue, ev: 'C' }, () => b.box(w, 0.66, 0.66, { y: o.h + o.A, z })); } }); orn.strip(b, [-hx + 0.6, o.h + o.A - 0.14, c.pron + 0.31], [hx - 0.6, o.h + o.A - 0.14, c.pron + 0.31], [0, 0.12, 0], 'egg'); orn.strip(b, [c.hx + 0.4, o.h + o.A - 0.14, c.opis - 0.31], [-c.hx - 0.4, o.h + o.A - 0.14, c.opis - 0.31], [0, 0.12, 0], 'egg');
    // inner two-storey Doric colonnade on three sides (positions from the plan; the order of its parts is restored)
    const lo = doricCol(b, { ...o, h: 3.15, d: 0.5, fl: 16 }), up = doricCol(b, { ...o, h: 2.0, d: 0.38, fl: 16 }); b.with({ ev: 'B' }, () => { const zs = [3.6, 1.35, -0.9, -3.15, -5.4]; const pos: [number, number][] = [...zs.flatMap(z => [[-2.25, z], [2.25, z]] as [number, number][]), [0, -5.4]]; for (const [x, z] of pos) { put(b, lo, { x, z, y: 0.05 }); put(b, up, { x, z, y: 3.62 }, false); } b.with({ s: 'marble', collide: false, bevel: 0.01 }, () => { for (const [y, h] of [[3.2, 0.42], [5.62, 0.4]] as const) { for (const k of [-1, 1]) b.box(0.44, h, 9.4, { x: k * 2.25, y, z: -0.95 }); b.box(4.1, h, 0.44, { y, z: -5.4 }); } }); });
    // timber ceiling of the cella, door leaves folded back
    b.with({ s: 'wood', ev: 'C', collide: false }, () => { b.with({ bevel: 0 }, () => b.box(2 * c.hx, 0.12, c.wallE - c.wallW, { y: yc + 0.06, z: (c.wallE + c.wallW) / 2 })); for (let i = 0; i < 9; i++) b.box(2 * c.hx - 0.6, 0.24, 0.22, { y: yc - 0.18, z: c.wallW + 1 + i * 1.38 }); });
    b.with({ s: 'wood', ev: 'C' }, () => { for (const k of [-1, 1]) b.at({ x: k * 1.22, z: c.wallE - 0.42, ry: k > 0 ? Math.PI / 2 + 0.12 : Math.PI / 2 - 0.12 }, () => { b.box(1.2, 4.8, 0.09, { x: 0.6, y: 0.06 }); near(b, () => { for (const y of [0.4, 1.7, 3.0, 4.4]) b.box(1.14, 0.16, 0.04, { x: 0.6, y, z: k * -0.06 }); b.with({ s: 'bronze' }, () => { for (const y of [0.48, 1.78, 3.08, 4.48]) for (let i = 0; i < 6; i++) b.sphere(0.03, { x: 0.12 + i * 0.19, y, z: k * -0.085, seg: 4 }); }); }); }); });
    // roof: marble tiles, painted sima along the gables, palmettes along the eaves
    const rise = 1.92; b.at({ ry: Math.PI / 2 }, () => { lite(b, () => gableRoof(b, f.d - 0.2, f.w - 0.24 + o.out * 2, { y: H + 0.05, rise, kind: 'corinthian', s: 'marble', deckS: 'marble', over: 0.04, overEnd: o.out + 0.02, across: 0.62, course: 0.72, tintVar: 0.12 })); antefixes(b, f.d, f.w / 2 - 0.12 + o.out, H + 0.05, 1.03, '#efe6d2', 'marble'); for (const k of [-1, 1]) orn.strip(b, [-k * (f.d / 2 + o.out - 0.1), H - 0.02, k * (f.w / 2 - 0.08 + o.out)], [k * (f.d / 2 + o.out - 0.1), H - 0.02, k * (f.w / 2 - 0.08 + o.out)], [0, 0.1, 0], 'maeander'); });
    for (const k of [0, Math.PI]) b.at({ ry: k }, () => b.at({ z: hz }, () => pediment(cx, 2 * hx, rise * (hx + o.out) / (hx + o.out), o, H, { tymp: 'paint', tint: C.blue, sima: 'marble' })));
    void sweep;
  });
}
