/**
 * Seven doorways. Each frame is a modern reconstruction in the building tradition (or the rock) of the place behind it.
 * Local frame: +z faces the visitor, floor at y = 0, width ±2.4, depth 0 … −3.4. The view hangs at z = −3.3.
 */
import type { Ctx, V3 } from './ctx.ts';
import { column, roofPlane, stones } from '../kit/arch.ts';
import { rng } from '../kit/noise.ts';

const ground = (c: Ctx, s: string, tint = '#ffffff', y = 0.02) => { const b = c.b; b.with({ s, tint, wobble: 0.02, seg: 0.35, bevel: 0.03, collide: false }, () => b.box(4.8, 0.12, 3.5, { y: y - 0.1, z: -1.72, skip: 'y-' })); };
/** opening in a wall that closes the niche at depth z */
const screen = (c: Ctx, z: number, t: number, w: number, h: number, o: { s: string; tint?: string; wobble?: number; batter?: number; H?: number; lintel?: { s: string; h: number; over?: number; tint?: string } }) => c.b.with({ s: o.s, tint: o.tint ?? '#ffffff', wobble: o.wobble ?? 0, seg: 0.3, bevel: 0.03 }, () => c.b.wall([-2.45, z], [2.45, z], { h: o.H ?? 5.9, t, batter: o.batter, openings: [{ at: 2.45, w, h, lintel: o.lintel }] }));
const strata = (c: Ctx, bands: [number, string, string][], seed: number, lean = 0.12) => { const b = c.b, r = rng(seed); for (const q of [-1, 1]) { let y = -0.1; for (const [h, s, tint] of bands) { const k = r() * 0.16; b.with({ s, tint, wobble: 0.09, seg: 0.24, bevel: 0.05, collide: false }, () => b.box(1.15 - y * lean * 0.4 + k, h + 0.03, 3.5, { x: q * (2.1 + y * lean * 0.1), y, z: -1.75, ry: (r() - 0.5) * 0.05 })); y += h; } } };
const over = (c: Ctx, y: number, s: string, tint: string, h = 1.2, z = -1.7, d = 3.3) => c.b.with({ s, tint, wobble: 0.1, seg: 0.25, bevel: 0.06, collide: false }, () => c.b.box(4.9, h, d, { y, z }));

export const ERA: Record<string, (c: Ctx) => void> = {
  carboniferous(c) {
    const b = c.b; strata(c, [[0.7, 'shale', '#8f8a80'], [0.34, 'shale', '#2c2b2a'], [0.9, 'shale', '#a39c8d'], [0.5, 'shale', '#6b6a66'], [0.24, 'shale', '#232322'], [1.1, 'shale', '#9a9384'], [0.8, 'shale', '#7d7a72'], [1.4, 'shale', '#958e80']], 4); over(c, 4.7, 'shale', '#8d877b', 1.3); ground(c, 'litter', '#b3a892');
    // trunks of scale trees, standing as they do in the cliffs at Joggins
    for (const [x, z, r, rz] of [[-1.62, -0.9, 0.36, 0.03], [1.72, -1.7, 0.3, -0.05], [-1.9, -2.7, 0.26, 0.02]]) b.at({ x, z, rz }, () => { b.with({ s: 'bark', tint: '#8f8a7c', wobble: 0.02, seg: 0.3 }, () => b.lathe([[r * 1.7, 0], [r * 1.25, 0.16], [r * 1.05, 0.5], [r, 1.4], [r * 0.96, 5.4]], 26)); });
    b.with({ s: 'bark', tint: '#6f6a60', wobble: 0.03 }, () => b.tube([[2.3, 0.2, 0.2], [0.9, 0.16, -0.9], [-0.6, 0.14, -2.5]], [0.15, 0.13, 0.1], 12));
  },
  hellcreek(c) {
    strata(c, [[0.55, 'mudstone', '#8c8577'], [0.5, 'mudstone', '#a79d8a'], [0.3, 'mudstone', '#5f4a44'], [0.75, 'mudstone', '#b9ae97'], [0.45, 'mudstone', '#7f7a70'], [0.18, 'mudstone', '#35302c'], [0.9, 'mudstone', '#c5b593'], [0.5, 'mudstone', '#8f7d6d'], [1.8, 'mudstone', '#cdbd99']], 9, 0.2); over(c, 4.5, 'mudstone', '#c9b88f', 1.5); ground(c, 'dirt', '#c7b89d'); const b = c.b; b.with({ s: 'mudstone', tint: '#b9a888', collide: false }, () => b.at({ x: -1.35, z: -0.8 }, () => stones(b, 9, 0.5, [0.08, 0.3], { seed: 5 }))); b.at({ x: 1.45, z: -2.1 }, () => b.with({ s: 'mudstone', tint: '#a89a80', collide: false }, () => stones(b, 8, 0.45, [0.06, 0.24], { seed: 8 })));
  },
  catalhoyuk(c) {
    const b = c.b; screen(c, -1.9, 0.5, 2.5, 2.5, { s: 'mudplaster', wobble: 0.03, tint: '#efe7d8', lintel: { s: 'timber', h: 0.2, over: 0.35, tint: '#b59d7c' } }); for (const q of [-1, 1]) b.with({ s: 'mudplaster', tint: '#efe7d8', wobble: 0.03, seg: 0.3, bevel: 0.05 }, () => { b.box(0.5, 5.9, 1.75, { x: q * 2.25, z: -0.8 }); b.box(0.9, 0.4, 1.2, { x: q * 1.75, z: -1.1 }); b.box(0.3, 4, 1.3, { x: q * 2.35, z: -2.8 }); });
    b.with({ s: 'timber', tint: '#b59d7c', collide: false }, () => { for (let i = 0; i < 7; i++) b.tube([[-2.3, 3.35, -0.1 - i * 0.26], [2.3, 3.37, -0.1 - i * 0.26]], 0.06, 7); }); b.with({ s: 'reed', wobble: 0.02, collide: false }, () => b.box(4.6, 0.12, 1.9, { y: 3.42, z: -0.85 })); b.with({ s: 'mudplaster', tint: '#cbb896', wobble: 0.03, collide: false }, () => b.box(4.7, 0.35, 1.95, { y: 3.52, z: -0.85 })); ground(c, 'mudplaster', '#e6dcc8');
    // the way in was a ladder from the roof
    b.at({ x: -1.45, z: -0.25, ry: -0.25 }, () => b.with({ s: 'timber', tint: '#a88d68', collide: false }, () => { for (const x of [-0.22, 0.22]) b.tube([[x, 0, 0], [x, 3.9, -0.95]], 0.04, 7); for (let i = 1; i < 12; i++) b.tube([[-0.27, i * 0.32, -i * 0.078 + 0.02], [0.27, i * 0.32, -i * 0.078 + 0.02]], 0.022, 6); }));
  },
  amarna(c) {
    const b = c.b; const LT = '#f1e6d0'; screen(c, -1.7, 0.9, 2.7, 3.5, { s: 'mudplaster', tint: '#d9b98a', wobble: 0.02, batter: 0.9 }); b.with({ s: 'limestone', tint: LT, bevel: 0.015 }, () => { for (const q of [-1, 1]) b.box(0.42, 3.5, 1.06, { x: q * 1.5, z: -1.7 }); b.box(3.6, 0.5, 1.06, { y: 3.5, z: -1.7 }); });
    // torus and cavetto cornice
    b.with({ s: 'limestone', tint: LT, collide: false }, () => { b.tube([[-1.85, 4.06, -1.15], [1.85, 4.06, -1.15]], 0.055, 10); for (const q of [-1, 1]) b.tube([[q * 1.76, 0, -1.16], [q * 1.76, 4.06, -1.16]], 0.05, 9); b.prism([[0, 0], [0.56, 0], [0.57, 0.14], [0.62, 0.3], [0.74, 0.44], [0.86, 0.5], [0.86, 0.66], [0, 0.66]], 3.9, { x: -1.95, y: 4.1, z: -1.72, ry: Math.PI / 2 }); });
    b.with({ s: 'mudplaster', tint: '#d9b98a', wobble: 0.02, seg: 0.3, bevel: 0.03 }, () => { for (const q of [-1, 1]) { b.box(0.45, 5.9, 1.3, { x: q * 2.3, z: -0.62 }); b.box(0.5, 5.9, 1.2, { x: q * 2.3, z: -2.8 }); } }); ground(c, 'packed', '#ecd3a6');
  },
  athens(c) {
    const b = c.b; const P = '#efe8da'; for (const q of [-1, 1]) { b.at({ x: q * 1.72, y: 0.36, z: -0.75 }, () => b.with({ s: 'limestone', tint: P }, () => column(b, { h: 3.9, d: 0.68, order: 'doric', flutes: 20 }))); b.with({ s: 'limestone', tint: P, bevel: 0.012 }, () => b.box(0.55, 4.26, 0.7, { x: q * 2.2, z: -2.4 })); }
    b.with({ s: 'limestone', tint: P, bevel: 0.01 }, () => { b.box(4.9, 0.12, 2.9, { z: -1.8 }); b.box(4.9, 0.12, 2.6, { y: 0.12, z: -1.95 }); b.box(4.9, 0.12, 2.3, { y: 0.24, z: -2.1 }); b.box(4.9, 0.42, 0.62, { y: 4.26, z: -0.75 }); b.box(4.9, 0.06, 0.7, { y: 4.68, z: -0.73 }); b.box(4.9, 0.5, 0.58, { y: 4.74, z: -0.76 }); b.box(4.9, 0.2, 0.95, { y: 5.24, z: -0.62 }); b.box(4.9, 0.5, 0.3, { y: 5.44, z: -0.8 }); });
    for (let i = 0; i < 6; i++) { const x = -2.05 + i * 0.82; b.with({ s: 'paintS', tint: '#33507a', bevel: 0, collide: false }, () => { for (const d of [-0.115, 0, 0.115]) b.box(0.085, 0.46, 0.05, { x: x + d, y: 4.75, z: -0.45 }); }); b.with({ s: 'paintS', tint: '#8c3b2b', bevel: 0, collide: false }, () => b.box(0.36, 0.05, 0.05, { x, y: 4.69, z: -0.37 })); } b.with({ s: 'timber', tint: '#a98f6e', collide: false }, () => { for (let i = 0; i < 5; i++) b.box(0.16, 0.2, 2.4, { x: -1.7 + i * 0.85, y: 4.45, z: -2.2 }); });
  },
  pompeii(c) {
    const b = c.b; screen(c, -1.8, 0.5, 2.9, 3.3, { s: 'incertum', H: 5.9, lintel: { s: 'timber', h: 0.26, over: 0.3, tint: '#8f7455' } }); b.with({ s: 'tuff', bevel: 0.02 }, () => { for (const q of [-1, 1]) for (let i = 0; i < 7; i++) b.box(i % 2 ? 0.62 : 0.44, 0.475, 0.58, { x: q * (1.45 + (i % 2 ? 0.31 : 0.22)), y: i * 0.475, z: -1.8, rnd: true }); });
    for (const q of [-1, 1]) { b.with({ s: 'plasterA', tint: '#9c3325', bevel: 0.01 }, () => b.box(0.3, 1.5, 1.6, { x: q * 2.36, z: -0.75 })); b.with({ s: 'plasterA', tint: '#e9dfca', bevel: 0.01 }, () => b.box(0.28, 4.4, 1.6, { x: q * 2.37, y: 1.5, z: -0.75 })); b.with({ s: 'paintS', tint: '#e0c26a', collide: false, bevel: 0 }, () => b.box(0.01, 0.04, 1.6, { x: q * 2.205, y: 1.5, z: -0.75 })); b.with({ s: 'incertum' }, () => b.box(0.3, 5.9, 1.3, { x: q * 2.35, z: -2.75 })); }
    roofPlane(b, { e0: [-2.3, 4.0, -0.35], e1: [2.3, 4.0, -0.35], r1: [2.3, 4.55, -1.56], r0: [-2.3, 4.55, -1.56], kind: 'roman', s: 'terracotta', seed: 4 }); b.with({ s: 'timber', tint: '#8f7455', collide: false }, () => { for (let i = 0; i < 6; i++) b.beam([-2 + i * 0.8, 3.9, -0.4], [-2 + i * 0.8, 4.42, -1.6], 0.09, 0.11); });
    // basalt paving with a stepping stone
    ground(c, 'lava', '#c9c4bb'); b.with({ s: 'lava', tint: '#d8d2c8', wobble: 0.02, bevel: 0.05, seg: 0.2 }, () => { b.box(1.0, 0.16, 0.5, { x: 0.1, z: -0.7 }); });
  },
  york(c) {
    const b = c.b; const O = '#8d7760'; const oak = { s: 'timber', tint: O, bevel: 0.012, wobble: 0.006, seg: 0.5 }; const z = -1.6; b.with({ s: 'limewash', tint: '#efe6d2', wobble: 0.012, seg: 0.4 }, () => { for (const q of [-1, 1]) b.box(0.8, 2.7, 0.14, { x: q * 1.95, y: 0.3, z }); b.box(4.7, 2.2, 0.14, { y: 3.55, z: z + 0.45 }); });
    b.with(oak, () => { for (const q of [-1, 1]) { b.box(0.24, 3.1, 0.24, { x: q * 1.5, z, rnd: true }); b.box(0.24, 3.1, 0.24, { x: q * 2.3, z, rnd: true }); b.box(0.24, 2.3, 0.22, { x: q * 2.3, y: 3.5, z: z + 0.45, rnd: true }); b.box(0.2, 2.3, 0.22, { x: q * 0.82, y: 3.5, z: z + 0.45, rnd: true }); b.beam([q * 1.5, 2.25, z], [q * 0.85, 3.02, z], 0.16, 0.2); b.beam([q * 2.3, 3.7, z + 0.46], [q * 1.1, 5.5, z + 0.46], 0.15, 0.18); } b.box(4.8, 0.26, 0.28, { y: 3.02, z, rnd: true }); b.box(4.8, 0.28, 0.28, { y: 3.28, z: z + 0.5, rnd: true }); b.box(4.8, 0.22, 0.24, { y: 5.65, z: z + 0.45, rnd: true }); for (let i = 0; i < 9; i++) b.box(0.15, 0.2, 1.1, { x: -2.1 + i * 0.525, y: 3.08, z: z + 0.1, rnd: true }); for (const q of [-1, 1]) { b.box(1.1, 0.16, 0.2, { x: q * 1.95, y: 1.15, z: z + 0.02, rnd: true }); } });
    b.with({ s: 'stoneR', wobble: 0.02, seg: 0.3 }, () => { for (const q of [-1, 1]) b.box(0.95, 0.3, 0.34, { x: q * 1.93, z }); }); b.with({ s: 'limewash', tint: '#e6dcc6', wobble: 0.012 }, () => { for (const q of [-1, 1]) { b.box(0.16, 5.9, 1.4, { x: q * 2.44, z: -2.6 }); b.box(0.16, 5.9, 1.3, { x: q * 2.44, z: -0.7 }); } });
    b.at({ y: 3.95, z: z + 0.55 }, () => b.with(oak, () => { b.box(1.3, 0.1, 0.14, { y: 0 }); b.box(1.3, 0.1, 0.14, { y: 1.15 }); for (let i = 0; i < 5; i++) b.box(0.07, 1.1, 0.07, { x: -0.6 + i * 0.3, y: 0.06, ry: Math.PI / 4 }); })); ground(c, 'cobble', '#d5cfc2');
  },
};
export const PORTAL = { z: -3.3, w: 4.7, h: 5.6 } as const; export type { V3 };
