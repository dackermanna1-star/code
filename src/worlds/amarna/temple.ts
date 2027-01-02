/**
 * The Small Aten Temple, c. 1340 BCE (Mallinson phase IIa): brick First Pylon, Great Altar still standing, 106 small altars, open gateways, stone sanctuary beyond.
 * Plan: City of Akhenaten III pl. XVI and Mallinson, Amarna Reports V; heights are reconstruction (dossier §2.2). Frame: (U, V).
 */
import type { Stage } from '../../core/Stage.ts';
import { rng } from '../../kit/noise.ts';
import { inT, T, height } from './site.ts';
import { frustum, cavetto, scar, steps } from './parts.ts';
import * as O from './objects.ts';
import { offeringRelief, brickStamp } from './art.ts';

export const MASTS: [number, number][] = [[0.34, -17.7], [0.34, -10.6], [0.34, 10.6], [0.34, 17.7]];

function tower(s: Stage, u0: number, du: number, v0: number, v1: number, h: number, slots: number[], ev: 'B' | 'C' = 'B') {
  const b = s.b, k = h / 13, iu = 0.95 * k, iv = 0.75 * k, y0 = -0.35, H = h + 0.35;
  b.with({ s: 'mud', wobble: 0.035, seg: 1.1, ev }, () => {
    if (!slots.length) frustum(b, u0, u0 + du, v0, v1, y0, H, [iu, iu, iv, iv], { faces: { 'x-': 'white' } });
    else {
      // core behind the flagstaff slots, then a battered skin left open at each slot
      frustum(b, u0 + 0.92, u0 + du, v0, v1, y0, H, [iu * 0.45, iu, iv, iv]);
      const hs = h * 0.9, f = (hs - y0) / H, cuts = [v0, ...slots.flatMap(q => [q - 0.62, q + 0.62]), v1];
      for (let i = 0; i < cuts.length; i += 2) frustum(b, u0, u0 + 1.55, cuts[i], cuts[i + 1], y0, hs - y0, [iu * f, 0, i === 0 ? iv * f : 0, i === cuts.length - 2 ? iv * f : 0], { faces: { 'x-': 'white', 'x+': null, 'y+': null, 'z-': i ? 'white' : 'mud', 'z+': i < cuts.length - 2 ? 'white' : 'mud' } });
      frustum(b, u0 + iu * f, u0 + 1.55, v0 + iv * f, v1 - iv * f, hs, h - hs, [iu * (1 - f), 0, iv * (1 - f), iv * (1 - f)], { faces: { 'x-': 'white', 'x+': null } }); b.with({ s: 'white', wobble: 0 }, () => { for (const q of slots) b.box(1.0, 0.25, 1.26, { x: u0 + 0.9 + iu * f * 0.5, y: hs - 0.01, z: q }); });
    }
  });
  b.with({ s: 'white', wobble: 0, ev: 'C' }, () => {
    b.at({ x: u0 + du / 2, z: (v0 + v1) / 2 }, () => cavetto(b, du - iu * 2, v1 - v0 - iv * 2, h - 0.02, 1.15 * k, { proj: 0.55 * k, torus: 0.15 * k }));
    for (const [x, z, ix, iz] of [[u0, v0, iu, iv], [u0, v1, iu, -iv]] as const) b.tube([[x - 0.02, y0, z], [x + ix - 0.02, h, z + iz]], 0.15 * k, 8, { caps: false });
  });
  // low plinth
  b.with({ s: 'white', wobble: 0.03, ev: 'B' }, () => frustum(b, u0 - 0.28, u0 + 0.3, v0 - 0.1, v1 + 0.1, -0.35, 0.68, [0.1, 0, 0, 0], { faces: { 'x+': null } }));
}

export function temple(s: Stage) {
  const b = s.b; const r = rng(21);
  inT(b, () => {
    b.set({ s: 'mud', wobble: 0.035, seg: 0.9, ev: 'B', bevel: 0.05, collide: true });
    /* ---- enclosure wall: buttressed on every side except the west */
    const y = -0.5, h = 5, t = 2;
    for (const q of [-1, 1]) {
      b.wall([2.6, q * 52.3], [191, q * 52.3], { y, h, t, ext: 1, openings: [{ at: 90.9, w: 4, h: 3.7, lintel: { s: 'wood', h: 0.22 } }] });
      for (let u = 12; u < 192; u += 13.06) if (Math.abs(u - 93.5) > 4) b.box(2.4, h * (0.96 + r() * 0.03), 1.45, { x: u, y, z: q * (52.3 + 1.66), taper: 0.94, taperZ: 0.86 });
      b.wall(q > 0 ? [2.6, 27.1] : [2.6, -52.3], q > 0 ? [2.6, 52.3] : [2.6, -27.1], { y, h, t, ext: q > 0 ? 0 : 1, ext2: q > 0 ? 1 : 0, openings: [{ at: q > 0 ? 8.5 : 16.7, w: 3.7, h: 3.8, lintel: { s: 'wood', h: 0.24 } }] });
      // two-cell lodge beside each side gate
      b.at({ x: 4.9, z: q * 31.9 }, () => b.with({ wobble: 0.03, seg: 0.7 }, () => { b.box(2.6, 2.9, 4.4, { y: -0.3 }); b.with({ s: 'char', wobble: 0, collide: false }, () => { for (const z of [-1.1, 1.1]) b.box(0.03, 1.75, 0.72, { x: 1.31, z, y: 0 }); }); b.with({ wobble: 0.02 }, () => { b.box(2.7, 0.18, 0.2, { y: 2.6, z: 2.1 }); b.box(2.7, 0.18, 0.2, { y: 2.6, z: -2.1 }); b.box(0.2, 0.18, 4.4, { y: 2.6, x: 1.2 }); }); }));
    }
    b.wall([191, -52.3], [191, 52.3], { y, h, t, ext: 1 }); for (let v = -45; v < 50; v += 13.06) b.box(1.45, h * 0.97, 2.4, { x: 191 + 1.66, y, z: v, taper: 0.86, taperZ: 0.94 });
    // rounded mud coping and plaster scars along the street side
    b.with({ bevel: 0.14, wobble: 0.05, collide: false }, () => { for (const q of [-1, 1]) b.box(190.5, 0.24, 2.12, { x: 96.8, y: h + y - 0.08, z: q * 52.3 }); for (const q of [-1, 1]) b.box(2.12, 0.24, 25, { x: 2.6, y: h + y - 0.08, z: q * 40 }); });
    for (let i = 0; i < 26; i++) { const u = 9 + r() * 108; b.at({ x: u, z: 53.3 }, () => scar(b, 0, 0.35 + r() * r() * 3.2, 0.8 + r() * 1.9, 0.5 + r() * 1.0, 100 + i, 'brick', 0.05)); } for (let i = 0; i < 7; i++) b.at({ x: 1.6, z: 29 + i * 3.1 + r(), ry: -Math.PI / 2 }, () => { if (i !== 2) scar(b, 0, 0.3 + r() * 2.2, 0.8 + r() * 1.2, 0.5 + r() * 0.8, 40 + i, 'brick', 0.05); });

    /* ---- first pylon */
    tower(s, 0, 7.5, 5.65, 27.15, 13, [10.6, 17.7]); tower(s, 0, 7.5, -27.15, -5.65, 13, [-17.7, -10.6]);
    for (const q of [-1, 1]) b.with({ s: 'white', wobble: 0.025, ev: 'C' }, () => { frustum(b, 2.3, 5.6, q > 0 ? 4.42 : -5.75, q > 0 ? 5.75 : -4.42, -0.35, 6.75, [0.12, 0.12, q > 0 ? 0.1 : 0, q > 0 ? 0 : 0.1]); b.at({ x: 3.95, z: q * 5.08 }, () => cavetto(b, 3.06, 1.2, 6.38, 0.62, { proj: 0.3 })); });
    b.with({ s: 'white', tint: '#d9cdb8', wobble: 0.02, ev: 'B' }, () => b.box(6.8, 0.34, 2.5, { x: 3.75, y: -0.05 })); // low brick platform, two courses
    // flagstaffs in their slots; streamers are added by cloth.ts
    for (const [u, v] of MASTS) { b.with({ s: 'wood', tint: '#e0c7a2', wobble: 0, ev: 'C', bevel: 0 }, () => b.at({ x: u, z: v }, () => { b.lathe([[0.19, 0], [0.19, 0.9], [0.17, 1], [0.09, 17], [0.06, 17.15], [0, 17.2]], 10, { collide: true }); })); b.with({ s: 'bronze', wobble: 0, ev: 'C', collide: false }, () => b.at({ x: u, z: v }, () => { b.lathe([[0.25, 0], [0.24, 0.9], [0.2, 0.92]], 12); b.cyl(0.03, 0.005, 0.5, 6, { y: 17.1 }); })); b.with({ s: 'wood', wobble: 0, ev: 'C', collide: false }, () => { for (const y2 of [4.2, 8.6]) { b.box(0.16, 0.16, 1.5, { x: u + 0.28 + y2 * 0.055, y: y2, z: v }); } }); }

    /* ---- processional ramp, Great Altar */
    b.with({ s: 'white', tint: '#e6dcc8', wobble: 0.02, ev: 'B' }, () => b.at({ z: -2.5 }, () => b.prism([[7.3, -0.2], [20.1, -0.2], [20.1, 0.02], [12, 0.05], [7.3, 0.03]], 5)));
    b.with({ s: 'white', wobble: 0.03, seg: 0.6, ev: 'B' }, () => {
      frustum(b, 27.6, 36.95, -4.9, 4.9, -0.3, 2.0, [0.12, 0.12, 0.12, 0.12], { seg: 0.7 }); frustum(b, 22.7, 27.7, -4.67, 4.67, -0.3, 1.3, [0.08, 0, 0.08, 0.08], { seg: 0.7 });
      for (let i = 0; i < 5; i++) b.box(0.54, 0.2 * (i + 1) + 0.2, 3.7, { x: 20.35 + i * 0.52, y: -0.2 }); for (let i = 0; i < 2; i++) b.box(0.5 * (2 - i), 0.233 * (i + 1), 3.1, { x: 27.7 - 0.25 * (2 - i), y: 1 }); });
    b.with({ s: 'white', wobble: 0.02, ev: 'C' }, () => { for (const q of [-1, 1]) { b.box(9.1, 0.3, 0.5, { x: 32.3, y: 1.68, z: q * 4.5 }); b.box(0.5, 0.3, 3, { x: 27.95, y: 1.68, z: q * 3.15 }); } b.box(0.5, 0.3, 9.4, { x: 36.55, y: 1.68 }); });
    b.with({ s: 'street', wobble: 0.01, ev: 'B' }, () => b.box(8.2, 0.06, 8.6, { x: 32.3, y: 1.68 }));
    O.altarHeap(b, { x: 33.4, y: 1.74, z: 0, big: true, seed: 3 }); for (const q of [-1, 1]) { O.jarStand(b, { x: 30.4, y: 1.74, z: q * 2.6 }, q > 0 ? 1 : 2); O.altarHeap(b, { x: 33.6, y: 1.74, z: q * 3, big: false, seed: 8 + q }); }

    /* ---- 106 small altars */
    b.with({ ev: 'B', wobble: 0 }, () => {
      const prot = [0, 1, 2].map(i => b.proto(() => b.with({ s: 'white', wobble: 0, bevel: 0.05 }, () => { b.box(0.8, 1.15, 0.9, { y: -0.25, taper: 0.93 + i * 0.015 }); b.box(0.84, 0.07, 0.94, { y: 0.86, rnd: true }); })));
      const places: [number, number, boolean][] = []; for (const q of [-1, 1]) { for (let i = 0; i < 10; i++) for (const v of [7.5, 10.5, 13.4, 16.3, 19.2]) places.push([11.4 + i * 3.05, q * v, false]); places.push([14.5, q * 4.7, false], [17.6, q * 4.7, false], [11.5, q * 5.3, true]); }
      places.forEach(([u, v, big], i) => { const w = ['#ffffff', '#f2ead9', '#e9dfca', '#f6f0e2'][i % 4]; b.stamp(prot[i % 3], { x: u + (r() - 0.5) * 0.06, y: (r() - 0.5) * 0.05, z: v + (r() - 0.5) * 0.06, ry: (r() - 0.5) * 0.05, sz: big ? 2.3 : 1, sx: big ? 1.3 : 1, tint: w, collide: 'box' }); const row = Math.round((u - 11.4) / 3.05); const dressed = Math.abs(v) < 8 ? r() < 0.8 : Math.abs(v) < 11 ? r() < 0.35 : r() < 0.08; if (dressed && row < 9) O.altarHeap(b, { x: u, y: 0.93, z: v, big: false, seed: 30 + i }); });
    });

    /* ---- second pylon, second court, third pylon */
    tower(s, 72.3, 6.3, 5, 23.2, 11, []); tower(s, 72.3, 6.3, -23.2, -5, 11, []); tower(s, 113.2, 6.3, 5, 23.2, 10, []); tower(s, 113.2, 6.3, -23.2, -5, 10, []);
    b.with({ s: 'mud', wobble: 0.035, seg: 1, ev: 'B', bevel: 0.05 }, () => { for (const u of [75.5, 116.4]) for (const q of [-1, 1]) b.wall([u, q > 0 ? 23 : -52.3], [u, q > 0 ? 52.3 : -23], { y: -0.4, h: 4.6, t: 1.4, openings: [{ at: q > 0 ? 8.4 : 20.9, w: 3, h: 3.4, lintel: { s: 'wood', h: 0.2 } }] }); });
    b.with({ s: 'lime', wobble: 0, ev: 'C' }, () => { b.box(4, 0.95, 4, { x: 92, z: -4, y: -0.1, taper: 0.96 }); for (let i = 0; i < 4; i++) b.box(0.4, 0.21 * (i + 1), 1.5, { x: 88.5 + i * 0.4, z: -4 }); }); b.with({ s: 'quartzite', tint: '#b98f96', wobble: 0, ev: 'C' }, () => b.at({ x: 92.3, y: 0.85, z: -4, ry: Math.PI / 2 }, () => { const p: [number, number][] = [[-0.6, 0], [0.6, 0], [0.6, 1.6]]; for (let i = 1; i < 8; i++) p.push([Math.cos(i / 8 * Math.PI) * 0.6, 1.6 + Math.sin(i / 8 * Math.PI) * 0.6]); p.push([-0.6, 1.6]); b.prism(p, 0.3, { z: -0.15 }); }));
    b.with({ s: 'mud', wobble: 0.03, ev: 'B' }, () => b.at({ x: 105, z: 15 }, () => { b.box(9.4, 3.3, 14.4, { y: -0.3 }); b.box(4.6, 1.1, 5, { y: 2.9 }); b.with({ s: 'char', wobble: 0, collide: false }, () => b.box(0.04, 1.85, 0.9, { x: -4.72, z: 2 })); }));

    /* ---- stone sanctuary: view only. Kept low (4.3 m) so that the wadi notch stays visible over it from the Great Altar */
    const sw = (x0: number, x1: number, v: number, hh: number) => { b.with({ s: 'lime', wobble: 0, ev: 'C' }, () => { for (const q of [-1, 1]) { b.wall([x0, q * v], [x1, q * v], { y: -0.2, h: hh + 0.2, t: 0.9, ext: 0.45 }); for (const x of [x0, x1]) b.wall([x, q * 2.2], [x, q * v], { y: -0.2, h: hh + 0.2, t: 0.9 }); b.at({ x: (x0 + x1) / 2, z: q * v }, () => cavetto(b, x1 - x0 + 0.9, 0.9, hh, 0.45)); b.at({ x: x0, z: q * (2.2 + v) / 2 }, () => cavetto(b, 0.9, v - 2.2, hh, 0.45)); } }); };
    sw(134, 153, 15, 3.9); sw(153.4, 181.4, 14, 3.9);
    for (const q of [-1, 1]) { s.panel({ at: [133.53, 1.85, q * 8.7], w: 11.6, h: 3.3, ry: -Math.PI / 2, px: 60, key: 'offer' + q, ev: 'C', relief: 0.5, paint: (c, W, H) => offeringRelief(c, W, H, q > 0) }); for (const v of [4.6, 8.4]) O.papyrusColumn(b, { x: 131, z: q * v, h: 4.1 }); }
    // stamped brick where the plaster is gone, street side near the corner (hidden discovery)
    b.with({ s: 'brick', wobble: 0, ev: 'A', collide: false }, () => scar(b, 0, 0, 0, 0)); b.at({ x: 17.5, z: 53.32 }, () => { scar(b, 0, 1.18, 1.5, 0.95, 77, 'brick', 0.07); b.with({ s: 'brick', tint: '#f0dcc0', wobble: 0.004, seg: 0.12, collide: false, ev: 'A', bevel: 0.012 }, () => b.box(0.37, 0.145, 0.05, { y: 1.15, z: 0.07 })); s.panel({ at: [0, 1.2225, 0.0975], w: 0.3, h: 0.125, px: 900, ev: 'A', relief: 2, paint: brickStamp }); });
  });
  const P = (u: number, y: number, v: number): [number, number, number] => { const [x, z] = T(u, v); return [x, height(x, z) + y, z]; };
  s.point('pylon', P(-0.3, 2.2, 7.4), 1.6, 9); s.point('altars', P(14.4, 1.2, 10.5), 0.6, 5); s.point('great-altar', P(20.2, 1.3, 2.4), 0.8, 6); s.point('open-sky', P(71, 1.9, 0), 1, 8); s.point('notch', [...P(36.2, 3.4, 0)] as any, 0.5, 5); s.point('stamped-brick', P(17.5, 1.22, 53.45), 0.15, 2.4);
  s.footing('sand', (x, y) => y > -50 && x < 1e9);
}
