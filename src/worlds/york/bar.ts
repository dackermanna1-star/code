/**
 * Monk Bar, its barbican and the city wall on the earth bank, as in 1396: three storeys, flat roof.
 * Plan and levels after RCHME York II (1972) with the stairs inside the side walls. The top storey (15th–16th c.),
 * the giant figures (17th c.), the half-tower and the restored wall walks with arches and railings are left out.
 */
import type { Stage } from '../../core/Stage.ts';
import type { Builder } from '../../kit/Builder.ts';
import { distToPolyline, fbm2, rng, smoothstep } from '../../kit/noise.ts';
import { BAR, H, WALL_NW, WALL_SE, bankAt, fromBar, toBar, wallDist, plen, along, type P2 } from './site.ts';
import { archFill, boardDoor, carve, voussoirs, type Vol } from './timber.ts';
import { crenels, curtain, vault } from './masonry.ts';
import { form, jug, trestle } from './wares.ts';

type V3 = [number, number, number];
export const F1 = 4.6, F2 = 8.0, DECK = 11.4, TOP = 12.5;
const HW = 4.05, ZC = -4.3, ZO = 4.3; // half width, city face, outer face

/** grass mesh that carries the bank up to the masonry where the terrain is cut away */
function bankPatch(s: Stage) {
  const b = s.b; for (const sd of [1, -1]) { const nu = 14, nv = 34; const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [], T: number[] = []; const h = (X: number, Z: number) => { const [x, z] = fromBar(X, Z); const d = wallDist(x, z); const full = H(x, z) - bankAt(x, z, d) + bankAt(x, z, d, true); return full; };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const X = sd * (3.96 + 3.6 * i / nu), Z = -6.4 + 20.6 * j / nv; const [x, z] = fromBar(X, Z); const low = i === nu || j === 0 || j === nv ? -0.06 : 0.02; const y = h(X, Z) + low; const e = 0.25; const gx = (h(X + e, Z) - h(X - e, Z)) / (2 * e), gz = (h(X, Z + e) - h(X, Z - e)) / (2 * e), l = Math.hypot(gx, 1, gz); P.push(X, y, Z); N.push(-gx / l, 1 / l, -gz / l); U.push(x, z); const w = 0.92 + 0.3 * fbm2(x * 0.3, z * 0.3, 3); T.push(w); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i; sd > 0 ? I.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2) : I.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); }
    b.at({ x: BAR.x, z: BAR.z, ry: BAR.ry }, () => b.with({ s: 'grass', tint: '#d9d6bc', bevel: 0, wobble: 0, ev: 'B' }, () => b.raw(P, N, U, I, { collide: true, tints: T }))); }
}

/** cross slit with round oillets seen from outside, in a wall already pierced or solid */
function crossSlit(b: Builder, h: number, o: { dark?: boolean } = {}) { b.with({ s: 'soot', collide: false, bevel: 0, wobble: 0 }, () => { if (o.dark !== false) { b.box(0.075, h, 0.012, {}); b.box(0.5, 0.075, 0.013, { y: h * 0.52 }); } for (const [x, y] of [[0, 0], [0, h], [-0.26, h * 0.52 + 0.037], [0.26, h * 0.52 + 0.037]]) b.at({ x, y, z: 0.0, rx: Math.PI / 2 }, () => b.lathe([[0.075, 0], [0.075, 0.008], [0.001, 0.0085]], 12)); }); }

export function monkBar(s: Stage) {
  const b = s.b; const y0 = H(BAR.x, BAR.z); bankPatch(s);
  b.at({ x: BAR.x, y: y0, z: BAR.z, ry: BAR.ry }, () => b.with({ s: 'ashlar', ev: 'A', wobble: 0, bevel: 0.03 }, () => {
    const sol: Vol[] = [{ x: [-HW, HW], y: [-1, DECK], z: [ZC, ZO] }]; const V: Vol[] = []; const v = (x: [number, number], y: [number, number], z: [number, number]) => V.push({ x, y, z });
    // passage: outer arch, portcullis slot, vaulted bay, rear arch, recess towards the city
    v([-1.8, 1.8], [-1, 3.8], [3.62, ZO]); v([-2.2, 2.2], [-1, 4.2], [-1.5, 3.62]); v([-1.8, 1.8], [-1, 3.8], [-2.2, -1.5]); v([-2.2, 2.2], [-1, 4.2], [ZC, -2.2]); v([-1.95, 1.95], [4.2, F2], [3.38, 3.62]);
    // first floor room and its openings
    v([-2.35, 2.35], [F1, 7.56], [-3.55, 3.62]); v([1.05, 1.75], [F1, F1 + 2.05], [ZC, -3.55]); for (const x of [-1.35, 0.1]) v([x - 0.42, x + 0.42], [F1 + 0.95, F1 + 2.2], [ZC, -3.55]);
    for (const x of [-0.72, 0.72]) { v([x - 0.04, x + 0.04], [F1 + 0.85, F1 + 1.95], [3.62, ZO]); v([x - 0.24, x + 0.24], [F1 + 1.38, F1 + 1.46], [3.62, ZO]); }
    v([2.35, 2.8], [F1, F1 + 1.45], [-2.7, -1.3]); // fireplace
    // stair 1 inside the north-west wall, from a door in the city face
    const n1 = 20, zs = -3.7, run = 5.5; v([2.86, 3.64], [0.05, 2.15], [ZC, zs]); for (let i = 0; i < n1; i++) { const y = F1 * (i + 1) / n1, z = zs + run * i / n1; v([2.86, 3.64], [y, y + 2.32], [z, i === n1 - 1 ? 1.95 : zs + run * (i + 1) / n1]); }
    v([2.62, 3.75], [F1, F1 + 2.34], [1.8, 3.35]); v([2.35, 2.62], [F1, F1 + 2.05], [2.1, 2.95]); v([3.75, HW], [F1, F1 + 2.05], [1.75, 2.5]); v([2.75, 3.5], [F1, F1 + 2.05], [3.35, ZO]);
    for (const z of [-1.6, 0.6]) v([3.64, HW], [(z - zs) / run * F1 + 1.1, (z - zs) / run * F1 + 1.95], [z - 0.05, z + 0.05]);
    // south-east wall: passage to the barbican walk, garderobe, stair 2
    v([-2.95, -2.35], [F1, F1 + 2.05], [2.2, 3.0]); v([-3.7, -2.75], [F1, F1 + 2.34], [1.9, 3.35]); v([-3.5, -2.75], [F1, F1 + 2.05], [3.35, ZO]);
    const n2 = 15, z2 = 1.9, r2 = 4.65; for (let i = 0; i < n2; i++) { const y = F1 + (F2 - F1) * (i + 1) / n2; v([-3.64, -2.86], [y, y + 2.32], [i === n2 - 1 ? -3.6 : z2 - r2 * (i + 1) / n2, z2 - r2 * i / n2]); } v([-2.86, -2.6], [F2, F2 + 2.05], [-3.6, -2.82]);
    v([-HW, -3.64], [F1 + 1.9, F1 + 2.7], [0.55, 0.65]); v([-HW, -3.64], [F1 + 3.6, F1 + 4.4], [-1.65, -1.55]);
    // second floor
    v([-2.6, 2.6], [F2, 11.0], [-3.7, 3.72]); v([-1.05, 1.05], [F2 + 0.85, F2 + 2.35], [ZC, -3.7]); v([-HW, -2.6], [F2 + 1.0, F2 + 1.9], [-1.1, -0.4]); v([2.6, 2.94], [F2, F2 + 1.4], [-1.5, -0.1]);
    for (const x of [-0.42, 0.42]) { v([x - 0.04, x + 0.04], [F2 + 0.75, F2 + 1.9], [3.72, ZO]); v([x - 0.24, x + 0.24], [F2 + 1.3, F2 + 1.38], [3.72, ZO]); }
    v([-3.0, -2.6], [F2, F2 + 2.1], [1.95, 2.75]); v([-3.35, -3.0], [F2 - 0.25, F2 + 2.1], [1.95, 2.75]); v([-3.7, -3.35], [F2 - 0.5, F2 + 2.1], [1.95, 2.75]); v([-HW, -3.7], [F2 - 0.75, F2 + 1.9], [1.95, 2.75]); // three steps down to the SE walk
    // stair 3 to the leads
    v([2.6, 2.96], [F2, F2 + 2.05], [-3.55, -2.77]); const n3 = 15, z3 = -2.75, r3 = 4.6; v([2.9, 3.7], [F2, F2 + 2.32], [-3.55, z3]); for (let i = 0; i < n3; i++) { const y = F2 + (DECK - F2) * (i + 1) / n3; v([2.94, 3.7], [y, Math.min(DECK, y + 2.32)], [z3 + r3 * i / n3, i === n3 - 1 ? 2.1 : z3 + r3 * (i + 1) / n3]); }
    carve(b, sol, V);
    // arch heads inside the rectangular voids
    for (const [z0, z1] of [[3.62, ZO], [-2.2, -1.5]] as const) archFill(b, 0, 3.6, 2.0, 3.8, z0, z1, 'round', 16);
    archFill(b, 0, 4.4, 3.3, 4.2, ZC, ZC + 0.5, 'segment', 14); archFill(b, 3.25, 0.78, 1.5, 2.15, ZC, ZC + 0.35, 'pointed', 8); for (const x of [-1.35, 0.1]) archFill(b, x, 0.84, F1 + 1.9, F1 + 2.2, ZC, -3.55, 'pointed', 6); archFill(b, 1.4, 0.7, F1 + 1.7, F1 + 2.05, ZC, -3.55, 'pointed', 6);
    b.at({ ry: Math.PI / 2 }, () => { archFill(b, -2.52, 0.85, F1 + 1.55, F1 + 2.05, 2.36, 2.61, 'pointed', 8); archFill(b, -2.6, 0.8, F1 + 1.55, F1 + 2.05, -2.74, -2.36, 'pointed', 8); archFill(b, 3.21, 0.78, F2 + 1.55, F2 + 2.05, -2.85, -2.61, 'pointed', 8); archFill(b, 3.16, 0.78, F2 + 1.55, F2 + 2.05, 2.61, 2.9, 'pointed', 8); });
    // mouldings of the gate arches
    voussoirs(b, 0, 3.6, 2.0, 3.8, ZO, { n: 19, t: 0.36 }); voussoirs(b, 0, 4.36, 2.0, 4.18, ZO, { n: 21, t: 0.3, d: 0.2 }); voussoirs(b, 0, 4.4, 3.3, 4.2, 0, {}); void 0;
    b.at({ ry: Math.PI }, () => { voussoirs(b, 0, 3.6, 2.0, 3.8, 2.2, { n: 19, t: 0.22, d: 0.16 }); voussoirs(b, -3.25, 0.78, 1.5, 2.15, 4.3, { kind: 'pointed', n: 9, t: 0.2 }); });
    // vaults
    for (const x of [-1, 1]) b.with({ s: 'ashlar', bevel: 0.02 }, () => { for (const z of [-1.4, 1.0, 3.3]) { b.cyl(0.11, 0.11, 2.2, 10, { x: x * 2.16, y: -0.5, z }); b.at({ x: x * 2.16, y: 1.7, z }, () => b.lathe([[0.11, 0], [0.19, 0.16], [0.19, 0.24], [0.001, 0.25]], 10)); } });
    vault(b, -2.2, 2.2, -1.5, 3.38, 2.0, 2.12, { oct: true, k: 1.0, n: 16 }); vault(b, -2.2, 2.2, -4.28, -2.2, 3.3, 0.82, { k: 1.0, n: 10, boss: false });
    for (const [z0, z1] of [[-3.55, 0], [0, 3.36]] as const) vault(b, -2.35, 2.35, z0, z1, F1 + 1.5, 1.38, { k: 1.12 }); for (const [z0, z1] of [[-3.7, 0], [0, 3.72]] as const) vault(b, -2.6, 2.6, z0, z1, F2 + 1.45, 1.5, { k: 1.12 });
    b.with({ collide: false }, () => { for (const [y, hx] of [[F1, 2.35], [F2, 2.6]] as const) for (const x of [-1, 1]) b.at({ x: x * (hx - 0.02), y: y + 1.05, z: 0 }, () => b.lathe([[0.001, 0], [0.06, 0.05], [0.16, 0.32], [0.18, 0.44], [0.001, 0.45]], 10)); });
    // portcullis: raised, its foot just visible in the slot above the outer arch
    b.with({ s: 'oak', tint: '#8c7f6c', collide: false, bevel: 0.008 }, () => { const w = 3.73, h = 4.27, y = 3.74, z = 3.5; for (let i = 0; i < 12; i++) { const x = -w / 2 + 0.06 + (w - 0.12) * i / 11; b.box(0.11, h - 0.16, 0.085, { x, y: y + 0.16, z, rnd: true }); b.with({ s: 'iron' }, () => b.box(0.12, 0.3, 0.095, { x, y: y - 0.02, z, taper: 0.9 }).at({ x, y: y - 0.02, z, rx: Math.PI }, () => b.lathe([[0.07, 0], [0.012, 0.15]], 4))); } for (let j = 0; j < 9; j++) b.box(w, 0.1, 0.06, { y: y + 0.42 + j * 0.46, z: z + 0.045, rnd: true }); });
    b.with({ s: 'iron', collide: false, lod: 'near', bevel: 0 }, () => { for (const x of [-1.5, 1.5]) b.tube([[x, F2 + 1.07, 3.3], [x, 7.98, 3.5]], 0.018, 5); });
    // windlass on the second floor
    b.at({ y: F2, z: 3.1 }, () => { b.with({ s: 'oak', bevel: 0.012 }, () => { for (const x of [-1.95, 1.95]) { b.box(0.2, 1.32, 0.26, { x, rnd: true }); b.beam([x, 0.08, -0.75], [x, 0.85, -0.1], 0.14, 0.14); } b.at({ x: -1.95, y: 1.07, rz: -Math.PI / 2 }, () => b.lathe([[0.1, 0], [0.1, 3.9]], 8)); b.with({ collide: false }, () => { for (const [x, a] of [[-1.35, 0.5], [-1.35, 2.07], [1.3, 0.5], [1.3, 2.07]] as const) b.at({ x, y: 1.07, rx: a }, () => b.box(0.06, 1.15, 0.06, { y: -0.57, rnd: true })); }); }); b.with({ s: 'iron', collide: false }, () => { b.at({ x: 1.72, y: 1.07, rz: -Math.PI / 2 }, () => { b.lathe([[0.001, 0], [0.17, 0], [0.17, 0.045], [0.001, 0.045]], 14); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.box(0.04, 0.045, 0.05, { x: Math.cos(a) * 0.18, z: Math.sin(a) * 0.18, ry: -a }); } }); b.beam([1.745, 1.32, 0.2], [1.745, 1.2, 0.1], 0.03, 0.05); for (const x of [-1.5, 1.5]) b.at({ x: x - 0.1, y: 1.07, rz: -Math.PI / 2 }, () => b.lathe([[0.12, 0], [0.13, 0.03], [0.12, 0.06], [0.13, 0.09], [0.12, 0.12], [0.13, 0.15], [0.12, 0.2]], 12)); }); });
    // oak gates, folded back against the recess on the city side
    const gate = boardDoor(b, 1.82, 3.5, { s: 'oak', seed: 12 }); for (const sd of [-1, 1]) b.at({ x: sd * 2.1, y: 0.06, z: -2.24, ry: sd > 0 ? Math.PI / 2 - 0.03 : Math.PI / 2 + 0.03 }, () => b.stamp(gate)); for (const sd of [-1, 1]) b.blocker(0.14, 2, 1.9, { x: sd * 2.1, z: -3.2 });
    // exterior: plinth, strings, niches, platform on seven corbels
    b.with({ collide: false }, () => { for (const sd of [-1, 1]) { b.box(1.92, 0.55, 0.14, { x: sd * 3.08, z: ZO + 0.05, taperZ: 0.3 }); } for (const sd of [-1, 1]) b.at({ x: sd * 3.08 }, () => { if (sd < 0) b.box(1.92, 0.5, 0.12, { z: ZC - 0.04, taperZ: 0.3 }); }); for (const y of [F1 - 0.12, F2 - 0.1]) { b.box(2 * HW + 0.12, 0.13, 0.1, { y, z: ZC - 0.03, taperZ: 0.5 }); } b.box(2 * HW - 2, 0.14, 0.1, { y: 7.2, z: ZO + 0.03, taperZ: 0.5 }); });
    b.box(4.5, 0.2, 0.78, { y: F1 - 0.2, z: ZC - 0.37 }); for (let i = 0; i < 7; i++) b.with({ collide: false, bevel: 0.02 }, () => b.prism([[0, 0], [0.62, 0], [0.62, -0.14], [0.38, -0.3], [0.3, -0.5], [0.06, -0.62], [0, -0.62]], 0.2, { ry: Math.PI / 2, x: -2.0 + i * 0.667 + 0.1 - 0.2, y: F1 - 0.2, z: ZC }));
    for (const sd of [-1, 1]) b.at({ x: sd * 1.95, y: F2 + 0.75, z: ZC }, () => { b.with({ s: 'soot', tint: '#8d8576', collide: false, bevel: 0 }, () => b.box(0.5, 1.35, 0.01, { z: -0.004 })); b.with({ collide: false }, () => { for (const q of [-0.31, 0.31]) b.box(0.12, 1.4, 0.12, { x: q, z: -0.03 }); b.box(0.78, 0.14, 0.24, { y: -0.14, z: -0.08, taper: 0.8 }); b.at({ ry: Math.PI }, () => voussoirs(b, 0, 0.5, 1.3, 1.75, 0.03, { kind: 'pointed', n: 7, t: 0.14, d: 0.1 })); }); });
    // three-light window to the city at second floor
    b.at({ y: F2 + 0.85, z: ZC + 0.15 }, () => { for (const x of [-0.35, 0.35]) b.box(0.13, 1.5, 0.2, { x, rnd: true }); for (const x of [-0.7, 0, 0.7]) archFill(b, x, 0.57, 1.18, 1.5, -0.08, 0.08, 'pointed', 7); }); b.with({ s: 'oak', collide: false }, () => { for (const x of [-0.7, 0, 0.7]) b.box(0.58, 1.5, 0.03, { x, y: F2 + 0.85, z: -3.62 - 0.02, ry: x < 0 ? 0.0 : 0 }); }, );
    // fireplaces
    for (const [x, y, zc, d] of [[2.35, F1, -2.0, 0.45], [2.6, F2, -0.8, 0.34]] as const) b.at({ x, y, z: zc, ry: -Math.PI / 2 }, () => { b.with({ collide: false }, () => { b.box(1.95, 0.28, 0.2, { y: 1.35, z: 0.02 }); for (const q of [-0.85, 0.85]) b.box(0.26, 1.36, 0.16, { x: q, z: 0.0 }); }); b.with({ s: 'brick', collide: false }, () => b.box(1.38, 1.3, 0.04, { z: -d + 0.02 })); b.with({ s: 'soot', collide: false, rough: 1 }, () => b.box(1.2, 0.025, 0.5, { z: -0.1 })); });
    // garderobe seat, and its shaft on two corbels outside
    b.at({ x: -HW, y: F1 - 0.2, z: 1.0 }, () => { b.box(0.75, 2.1, 1.1, { x: -0.3 }); b.with({ collide: false }, () => b.box(0.8, 0.5, 1.2, { x: -0.3, y: 2.1, taper: 0.3 })); for (const z of [-0.4, 0.4]) b.box(0.5, 0.5, 0.25, { x: -0.2, y: -0.5, z, taper: 1.3, collide: false } as any); }); b.box(0.8, 0.48, 0.34, { x: -3.25, y: F1, z: 1.98 + 1.18 }); b.with({ s: 'boards', collide: false }, () => b.box(0.84, 0.035, 0.38, { x: -3.25, y: F1 + 0.48, z: 3.16 }));
    // leads, parapet, gallery, bartizans
    b.with({ s: 'lead', bevel: 0 }, () => { b.box(2 * HW - 0.95, 0.03, 2 * 4.3 - 1, { x: -0.48, y: DECK, z: 0 }); b.box(0.9, 0.03, 2.0, { x: 3.4, y: DECK, z: 3.05 }); b.with({ collide: false, lod: 'near' }, () => { for (let i = 0; i < 11; i++) b.at({ x: -3.7 + i * 0.64, y: DECK + 0.02, z: -3.9 }, () => b.tube([[0, 0, 0], [0, 0, 7.8]], 0.032, 6)); }); });
    const par = (x: number, z: number, w: number, d: number) => b.box(w, 0.55, d, { x, y: DECK, z }); par(0, ZC + 0.2, 2 * HW, 0.4); par(-HW + 0.2, 0, 0.4, 7.8); par(HW - 0.17, 0, 0.34, 7.8); crenels(b, [-HW, ZC + 0.2], [HW, ZC + 0.2], DECK + 0.55, 0.6, 0.4); crenels(b, [-HW + 0.2, ZC + 0.6], [-HW + 0.2, 3.0], DECK + 0.55, 0.6, 0.4); crenels(b, [HW - 0.17, ZC + 0.6], [HW - 0.17, 3.0], DECK + 0.55, 0.6, 0.34);
    b.with({ s: 'boards' }, () => { b.at({ x: 2.94, y: DECK + 0.06, z: -0.2, rz: 1.75 }, () => b.box(0.05, 0.95, 2.1, {})); }); // hatch over the stair, leaning open
    b.with({ s: 'oak', collide: false }, () => { for (const z of [-1.3, 0.9]) b.box(0.82, 0.12, 0.1, { x: 3.32, y: DECK, z: z < 0 ? -1.35 : 2.2 }); }); b.blocker(0.1, 1, 3.6, { x: 2.9, y: DECK, z: 0.0 });
    const gz = 5.1; b.with({ bevel: 0 }, () => { const pts: [number, number][] = [[-2.75, 7.7], [-2.35, 7.7]]; const R = 2.35, h = 2.55, r = (R * R + h * h) / (2 * R), c = r - R; const am = Math.atan2(h, c); for (let i = 1; i <= 10; i++) { const a = am * i / 10; pts.push([-(Math.cos(a) * r - c), 7.7 + Math.sin(a) * r]); } for (let i = 9; i >= 0; i--) { const a = am * i / 10; pts.push([Math.cos(a) * r - c, 7.7 + Math.sin(a) * r]); } pts.push([2.75, 7.7], [2.75, 11.75], [-2.75, 11.75]); b.prism(pts, 0.36, { z: gz - 0.18 }); }); b.at({ z: 0 }, () => voussoirs(b, 0, 4.7, 7.7, 10.25, gz + 0.16, { kind: 'pointed', n: 19, t: 0.3, d: 0.14 }));
    b.box(5.5, 0.16, 0.95, { y: 10.7 - 0.16, z: 4.55 }); crenels(b, [-2.5, gz], [2.5, gz], 11.75, 0.72, 0.36, { m: 1.3, gap: 0.52 }); b.box(5.2, 0.28, 0.4, { y: DECK - 0.35, z: 4.2 }); par(0, ZO - 0.1, 1.2, 0.3); // step between deck and gallery
    for (const sd of [-1, 1]) b.at({ x: sd * 3.78, z: 4.12 }, () => { b.lathe([[0.001, 6.55], [0.3, 6.6], [0.52, 6.82], [0.55, 6.95], [0.78, 7.08], [0.82, 7.22], [1.02, 7.36], [1.14, 7.55], [1.14, 12.55], [1.2, 12.6], [1.2, 12.72], [1.14, 12.76], [0.86, 12.76]], 22); b.with({ s: 'lead', collide: false }, () => b.lathe([[1.0, 12.6], [0.5, 12.85], [0.001, 12.98]], 16)); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.3; b.box(0.86, 0.66, 0.28, { x: Math.sin(a) * 1.0, z: Math.cos(a) * 1.0, y: 12.74, ry: a }); } for (const [a, y] of [[0.35 * sd, 8.5], [1.5 * sd, 8.5], [0.35 * sd, 11.0], [1.5 * sd, 11.0]] as const) b.at({ y, ry: a }, () => b.at({ z: 1.14 }, () => crossSlit(b, 1.0))); });
    for (const x of [-0.72, 0.72]) b.at({ x, y: F1 + 0.85, z: ZO + 0.001 }, () => crossSlit(b, 1.1, { dark: false })); for (const x of [-0.42, 0.42]) b.at({ x, y: F2 + 0.75, z: ZO + 0.001 }, () => crossSlit(b, 1.15, { dark: false }));
    // floors: worn flags
    b.with({ s: 'limeW', tint: '#c9bfa8', bevel: 0.012, lod: 'near', collide: false }, () => { const r = rng(8); for (const [y, hx, z0, z1] of [[F1, 2.35, -3.55, 3.35], [F2, 2.6, -3.7, 3.72]] as const) { for (let z = z0; z < z1 - 0.1;) { const d = Math.min(z1 - z, 0.5 + r() * 0.25); for (let x = -hx; x < hx - 0.1;) { const w = Math.min(hx - x, 0.55 + r() * 0.5); b.with({ tint: ['#c9bfa8', '#bdb29a', '#d2c9b4', '#b3a992'][Math.floor(r() * 4)] }, () => b.box(w - 0.014, 0.03, d - 0.014, { x: x + w / 2, y: y - 0.012, z: z + d / 2, rnd: true })); x += w; } z += d; } } });
    // guard room furniture: sparse, as the accounts of a rented gatehouse suggest
    b.with({ ev: 'C' }, () => { trestle(b, 1.8, 0.7, { x: -1.2, y: F1, z: -1.6, ry: Math.PI / 2 + 0.05 }); form(b, 1.5, { x: -0.55, y: F1, z: -1.7, ry: Math.PI / 2 - 0.06 }); jug(b, { x: -1.25, y: F1 + 0.76, z: -1.25 }); b.with({ s: 'hay', wobble: 0.03, seg: 0.15 }, () => b.box(0.8, 0.14, 1.85, { x: 1.75, y: F1, z: 0.65 })); b.with({ s: 'cloth', tint: '#7b6350', wobble: 0.03, seg: 0.15, collide: false }, () => b.box(0.84, 0.05, 1.2, { x: 1.75, y: F1 + 0.13, z: 0.9 })); b.with({ s: 'oakNew', collide: false, lod: 'near', bevel: 0.002 }, () => { for (let i = 0; i < 6; i++) b.box(0.24, 0.008, 0.018, { x: -1.15 + (i % 3) * 0.03, y: F1 + 0.762 + i * 0.008, z: -1.75 + i * 0.012, ry: 0.3 * i }); }); });
    b.with({ s: 'boards' }, () => { const dr = boardDoor(b, 0.62, 1.8, { s: 'oak', seed: 3 }); for (const sd of [-1, 1]) b.at({ x: sd * 2.15, y: F2 + 0.02, z: 3.66, ry: Math.PI }, () => { b.with({ s: 'ashlar', collide: false }, () => b.box(0.84, 1.98, 0.05, { z: -0.03 })); b.at({ x: -0.31, z: 0.03 }, () => b.stamp(dr)); }); });
  }));
  // arms: city (argent, cross gules, lions) and the king's (France ancient and England quarterly, as before c. 1395)
  b.at({ x: BAR.x, y: y0, z: BAR.z, ry: BAR.ry }, () => { const sh = (x: number, y: number, z: number, w: number, kind: 'city' | 'king') => { b.with({ s: 'ashlar', ev: 'C', bevel: 0.02, collide: false }, () => { b.box(w + 0.2, 0.12, 0.2, { x, y: y + w * 0.62, z: z + 0.06, taper: 0.7 }); b.box(w * 0.98, w * 1.1, 0.06, { x, y: y - w * 0.58, z: z + 0.02, taper: 1 }); }); s.panel({ at: [x, y, z + 0.056], w: w * 0.94, h: w * 1.08, key: 'arms-' + kind, px: 300, ev: 'C', paint: (c, W, Hh) => shield(c, W, Hh, kind) }); }; sh(-1.7, 11.28, gz0, 0.62, 'city'); sh(1.7, 11.28, gz0, 0.62, 'city'); sh(0, 12.12, gz0, 0.6, 'king'); });
  s.lamp(barW(-1.25, y0 + F1 + 1.02, -1.95), { power: 2.2, flame: 0.035, range: 6 }); s.lamp(barW(-1.9, y0 + F2 + 1.1, -2.4), { power: 2.2, range: 6, flame: 0.035 });
  b.at({ x: BAR.x, y: y0, z: BAR.z, ry: BAR.ry }, () => b.with({ ev: 'C' }, () => { for (const [x, y, z] of [[-1.25, F1 + 0.76, -1.95], [-1.9, F2 + 0.84, -2.4]] as const) lantern(b, x, y, z); b.with({ s: 'oak' }, () => b.box(0.4, 0.82, 0.34, { x: -1.95, y: F2, z: -2.4 })); }));
  barbican(s, y0);
}
const gz0 = 5.28;
export const barW = (X: number, y: number, Z: number): V3 => { const [x, z] = fromBar(X, Z); return [x, y, z]; };
/** candle lantern with horn panes */
export function lantern(b: Builder, x: number, y: number, z: number) { b.at({ x, y, z }, () => { b.with({ s: 'iron', collide: false, lod: 'near', bevel: 0.003 }, () => { b.cyl(0.07, 0.07, 0.02, 10); b.at({ y: 0.24 }, () => b.lathe([[0.075, 0], [0.05, 0.05], [0.015, 0.08], [0.001, 0.085]], 10)); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; b.box(0.01, 0.23, 0.01, { x: Math.cos(a) * 0.066, z: Math.sin(a) * 0.066, y: 0.02 }); } b.tube([[-0.03, 0.315, 0], [-0.035, 0.36, 0], [0, 0.385, 0], [0.035, 0.36, 0], [0.03, 0.315, 0]], 0.004, 4); }); b.with({ s: 'paint', tint: '#e8dfc8', collide: false, lod: 'near' }, () => b.cyl(0.013, 0.013, 0.1, 7, { y: 0.02 })); }); }

function shield(c: CanvasRenderingContext2D, W: number, Hh: number, kind: 'city' | 'king') {
  c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, Hh * 0.45); c.quadraticCurveTo(W, Hh * 0.8, W / 2, Hh); c.quadraticCurveTo(0, Hh * 0.8, 0, Hh * 0.45); c.closePath(); c.clip();
  const lion = (x: number, y: number, k: number, col = '#c9a13c') => { c.save(); c.translate(x, y); c.scale(k, k); c.strokeStyle = col; c.fillStyle = col; c.lineCap = 'round'; c.lineWidth = 0.17; c.beginPath(); c.ellipse(0, 0, 0.42, 0.15, -0.05, 0, 7); c.fill(); c.beginPath(); c.arc(-0.48, -0.1, 0.15, 0, 7); c.fill(); for (const [a, d] of [[-0.35, -0.62], [-0.2, -0.3], [0.2, 0.08], [0.36, 0.4]]) { c.lineWidth = 0.085; c.beginPath(); c.moveTo(a, 0.06); c.lineTo(d, 0.36); c.stroke(); } c.lineWidth = 0.06; c.beginPath(); c.moveTo(0.42, -0.02); c.quadraticCurveTo(0.75, -0.1, 0.5, -0.38); c.stroke(); c.restore(); };
  if (kind === 'city') { c.fillStyle = '#d9d0bb'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#93372a'; c.fillRect(W * 0.38, 0, W * 0.24, Hh); c.fillRect(0, Hh * 0.33, W, Hh * 0.22); lion(W / 2, Hh * 0.14, W * 0.19); lion(W / 2, Hh * 0.44, W * 0.19); lion(W / 2, Hh * 0.78, W * 0.19); lion(W * 0.18, Hh * 0.44, W * 0.19); lion(W * 0.82, Hh * 0.44, W * 0.19); }
  else { const q = (x: number, y: number, fr: boolean) => { c.fillStyle = fr ? '#3b4f78' : '#93372a'; c.fillRect(x, y, W / 2, Hh / 2); if (fr) { c.fillStyle = '#c9a13c'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const px = x + (i + (j % 2 ? 0.9 : 0.4)) * W / 8, py = y + (j + 0.5) * Hh / 8; c.beginPath(); c.ellipse(px, py, W * 0.012, Hh * 0.03, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(px, py + Hh * 0.004, W * 0.03, Hh * 0.009, 0, 0, 7); c.fill(); } } else for (let i = 0; i < 3; i++) lion(x + W / 4, y + Hh * (0.085 + i * 0.15), W * 0.3); }; q(0, 0, true); q(W / 2, 0, false); q(0, Hh / 2, false); q(W / 2, Hh / 2, true); }
  // weathering
  c.globalCompositeOperation = 'multiply'; const r = rng(4); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(150,140,118,${0.1 + r() * 0.25})`; c.fillRect(r() * W, r() * Hh, 1 + r() * 7, 1 + r() * 5); } c.globalCompositeOperation = 'source-over'; for (let i = 0; i < 150; i++) { c.fillStyle = `rgba(200,192,170,${0.2 + r() * 0.4})`; c.fillRect(r() * W, r() * Hh, 1 + r() * 4, 1 + r() * 4); }
}

/** Barbican: an open stone corridor across the ditch, outer arch, low walk reached from the first floor. */
function barbican(s: Stage, y0: number) {
  const b = s.b; const Z0 = ZO, Z1 = 18.0, W = 4.1, T = 1.7, wy = 4.35, tp = 5.5; b.at({ x: BAR.x, y: y0, z: BAR.z, ry: BAR.ry }, () => b.with({ s: 'ashlar', ev: 'B', bevel: 0.03, wobble: 0.012, seg: 0.9 }, () => {
    const V: Vol[] = [{ x: [-1.8, 1.8], y: [-3, 3.9], z: [16.7, Z1] }, { x: [W - T, W], y: [0.15, 2.3], z: [13.5, 14.5] }];
    const S: Vol[] = [{ x: [-W, -W + T], y: [-2.6, wy], z: [Z0, Z1] }, { x: [W - T, W], y: [-2.6, wy], z: [Z0, Z1] }, { x: [-W + T, W - T], y: [-2.6, wy], z: [16.7, Z1] }, { x: [-W, -W + 0.45], y: [wy, tp - 0.55], z: [Z0, Z1] }, { x: [W - 0.45, W], y: [wy, tp - 0.55], z: [Z0, Z1] }, { x: [-W + 0.45, W - 0.45], y: [wy, tp - 0.55], z: [Z1 - 0.45, Z1] }, { x: [-W + T - 0.22, -W + T], y: [wy, wy + 0.5], z: [Z0 + 0.9, 16.7] }, { x: [W - T, W - T + 0.22], y: [wy, wy + 0.5], z: [Z0 + 0.9, 16.7] }, { x: [-W + T - 0.22, W - T + 0.22], y: [wy, wy + 0.5], z: [16.7, 16.92] }];
    b.with({ wobble: 0 }, () => carve(b, S, V)); archFill(b, 0, 3.6, 2.1, 3.9, 16.7, Z1, 'round', 16); voussoirs(b, 0, 3.6, 2.1, 3.9, Z1, { n: 19, t: 0.36, d: 0.16 }); b.at({ ry: Math.PI }, () => voussoirs(b, 0, 3.6, 2.1, 3.9, -16.7, { n: 19, t: 0.3, d: 0.1 })); b.at({ ry: Math.PI / 2 }, () => archFill(b, -14, 1.0, 1.75, 2.3, W - T, W, 'pointed', 8));
    for (const sd of [-1, 1]) crenels(b, [sd * (W - 0.225), Z0 + 0.5], [sd * (W - 0.225), Z1 - 1.5], tp - 0.55, 0.62, 0.45, { slit: true }); crenels(b, [-2.6, Z1 - 0.225], [2.6, Z1 - 0.225], tp - 0.55, 0.62, 0.45, { slit: true });
    b.with({ collide: false }, () => { b.box(2 * W - 0.02, 0.15, 0.12, { y: wy - 0.1, z: Z1 + 0.03, taperZ: 0.4 }); for (const sd of [-1, 1]) { b.box(0.12, 0.15, Z1 - Z0 - 1, { x: sd * (W + 0.03), y: wy - 0.1, z: (Z0 + Z1) / 2, taper: 0.4 }); b.box(2.2, 0.6, 0.16, { x: sd * 2.98, y: -0.1, z: Z1 + 0.05, taperZ: 0.25 }); } });
    for (const sd of [-1, 1]) b.at({ x: sd * 3.5, z: Z1 - 0.15 }, () => { b.with({ wobble: 0 }, () => b.lathe([[0.001, 2.6], [0.28, 2.66], [0.42, 2.95], [0.46, 3.05], [0.68, 3.3], [0.78, 3.45], [0.78, 6.1], [0.84, 6.15], [0.84, 6.27], [0.78, 6.3], [0.001, 6.32]], 8)); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.39; b.box(0.62, 0.5, 0.24, { x: Math.sin(a) * 0.6, z: Math.cos(a) * 0.6, y: 6.28, ry: a }); } for (const a of [0.39 * sd, 1.18 * sd]) b.at({ ry: a, y: 4.1 }, () => b.at({ z: 0.725 }, () => crossSlit(b, 0.85))); });
  }));
  const dr = boardDoor(b, 0.98, 1.95, { s: 'oak', seed: 41 }); { const [x, z] = fromBar(W - 1.2, 14.49); s.door(dr, { x, y: y0 + 0.16, z, ry: BAR.ry - Math.PI / 2 + Math.PI }, { w: 0.98, h: 1.95, open: -1.5, startOpen: false, label: 'sally-port' }); }
}

/** levels of the walks near the Bar; further off they ride 1.7 m above the crest of the bank */
const crest = (p: P2) => H(p[0], p[1]);
export function cityWalls(s: Stage) {
  const b = s.b; const nw = WALL_NW as P2[], se = WALL_SE as P2[]; const y0 = H(BAR.x, BAR.z);
  const nwW = (d: number, p: P2) => { const far = crest(p) + 1.75; const k = smoothstep(6, 20, d); const near = d < 0.7 ? y0 + F1 : Math.min(y0 + 5.65, y0 + F1 + 0.21 * Math.ceil((d - 0.7) / 0.42)); return near * (1 - k) + far * k; }; const seW = (d: number, p: P2) => { const k = smoothstep(2, 20, d); return (y0 + F2 - 0.75) * (1 - k) + (crest(p) + 1.9) * k; };
  const nwT = (d: number, p: P2) => Math.max(crest(p) + 3.6, nwW(d, p) + 1.78), seT = (d: number, p: P2) => Math.max(crest(p) + 3.7, seW(d, p) + 1.72);
  b.with({ s: 'rubble', ev: 'B', wobble: 0.025, seg: 0.8, bevel: 0.03 }, () => {
    curtain(b, { pts: nw, walk: nwW, top: nwT, base: p => crest(p) - 1.2, out: -1, step: 0.42, from: 0, to: 6, gaps: false, par: 0.45, seed: 2 }); curtain(b, { pts: nw, walk: nwW, top: nwT, base: p => crest(p) - 1.2, out: -1, step: 2.2, from: 6, to: 58, seed: 3 }); curtain(b, { pts: se, walk: seW, top: seT, base: p => crest(p) - 1.2, out: 1, step: 2.2, from: 0, to: 58, seed: 4 });
    b.with({ wobble: 0 }, () => { curtain(b, { pts: nw, walk: nwW, top: nwT, base: p => crest(p) - 1.5, out: -1, step: 4.4, from: 58, seed: 5 }); curtain(b, { pts: se, walk: seW, top: seT, base: p => crest(p) - 1.5, out: 1, step: 4.4, from: 58, seed: 6 }); });
    // interval towers: 30 on the north-west stretch, the round-backed 28, the north angle; 31 towards Layerthorpe
    for (const [x, z, ry, round] of [[-93, -24, 139, 0], [-190, -112, 138, 1], [-264, -170, 120, 0], [85, 132, 40, 0]] as const) { const y = H(x, z); b.at({ x, y: y - 2, z, ry: ry * Math.PI / 180 }, () => { if (round) b.lathe([[3.4, 0], [3.3, 7.1], [2.8, 7.1], [0.001, 7.0]], 16); else { b.at({ z: 1.4 }, () => { b.box(6.4, 7.1, 5.2, { taper: 0.985 }); crenels(b, [-3.2, 2.4], [3.2, 2.4], 7.1, 0.7, 0.45); for (const q of [-1, 1]) crenels(b, [q * 2.98, -2.4], [q * 2.98, 2.2], 7.1, 0.7, 0.45); for (const q of [-1.3, 1.3]) b.at({ x: q, y: 4.3, z: 2.6 }, () => crossSlit(b, 1.0)); }); } }); }
  });
  // where the visitor's walk ends: wattle hurdles
  for (const [pl, d] of [[nw, 27], [se, 27]] as const) { const q = along(pl, d); const y = (pl === nw ? nwW : seW)(d, q.p); const ry = -Math.atan2(q.d[1], q.d[0]) + Math.PI / 2; b.at({ x: q.p[0], z: q.p[1], y, ry }, () => b.with({ s: 'oak', ev: 'D', bevel: 0.005, wobble: 0 }, () => { const r = rng(9); for (let i = 0; i < 7; i++) b.tube([[-0.7 + i * 0.23, 0, 0], [-0.7 + i * 0.23 + (r() - 0.5) * 0.03, 1.15 + r() * 0.1, 0]], 0.018, 5); b.with({ lod: 'near' }, () => { for (let k = 0; k < 15; k++) b.tube(Array.from({ length: 8 }, (_, i) => [-0.78 + i * 0.225, 0.1 + k * 0.07 + (r() - 0.5) * 0.01, ((i + k) % 2 ? 1 : -1) * 0.02] as V3), 0.011, 4); }); b.blocker(1.6, 2, 0.1); })); }
  // worn stone stair from the bank behind the wall up to the south-east walk
  { const d0 = 9.5, q = along(se, d0), yT = seW(d0, q.p); const ry = -Math.atan2(q.d[1], q.d[0]); const inn = 1.05; const base = crest(q.p); const n = Math.ceil((yT - base) / 0.24); b.at({ x: q.p[0], z: q.p[1], ry }, () => b.with({ s: 'ashlar', ev: 'C', bevel: 0.03, wobble: 0.01 }, () => { for (let i = 0; i < n; i++) b.box(0.3 * (n - i) , 0.24, 0.85, { x: 0.3 * i + 0.3 * (n - i) / 2 - 0.3 * n, y: yT - 0.24 * (n - i), z: inn + 0.1 }); b.box(0.9, 0.5, 0.85, { x: 0.45, y: yT - 0.5, z: inn + 0.1 }); b.box(0.9, 1.9, 0.85, { x: 0.45, y: base - 1, z: inn + 0.1 }); })); }
  void plen; void toBar; void distToPolyline;
}
