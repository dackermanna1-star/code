// The Verge: what moves. The car that still rolls, the cart, the gate, the eyes on the posts, the sluice.
import { v3, quat, lerp, clamp, damp, sat, TAU } from '../math.js';
import { lamp } from '../kit.js';
import { car } from '../city.js';
const B0 = { bev: 0 };
export const hatch = k => k.at([0, -.71, 0], 0, q => car(q, { kind: 'hatch', seed: 5, c: [.185, .150, .080], dust: 1, glass: 'whole' }));
// a supply cart: two cases under a net, small wheels, a bar to pull it by. It was pushed in, and never came out
export function cart(k) {
  k.mat('steel', { c: [.13, .137, .134], r: .55 }); k.bx(-.74, .74, -.44, -.36, -.60, .60, { bev: .01 }); for (const x of [-.52, .52]) for (const z of [-.5, .5]) { k.bx(x - .05, x + .05, -.50, -.42, z - .04, z + .04, B0); k.mat('rub').cyl([x, -.52, z - .03], [x, -.52, z + .03], .09, { seg: 14 }); k.mat('steel', { c: [.13, .137, .134], r: .55 }); }
  for (const x of [-.72, .72]) { for (const z of [-.52, .52]) k.cyl([x, -.38, z], [x, .57, z], .022, { seg: 8 }); k.cyl([x, .57, -.52], [x, .57, .52], .024, { seg: 8 }); }
  for (const [a, b, h, c] of [[-.66, .08, .44, [.095, .112, .080]], [.12, .66, .30, [.105, .118, .092]]]) { k.mat('paint', { c, r: .72, g: 1 }); k.bx(a, b, -.36, h, -.53, .53, { bev: .025 }); k.bx(a - .012, b + .012, h - .13, h - .10, -.542, .542, B0); k.mat('steel'); for (const s of [.25, .75]) k.box(lerp(a, b, s), h - .115, .548, .06, .09, .02, { bev: .004 }); k.mat('rub').box((a + b) / 2, h * .1, .545, .22, .035, .03, { bev: .01 }); }
  k.mat('linen', { c: [.15, .15, .115] }); k.box(-.29, .50, 0, .64, .13, .92, { bev: .05 }); k.mat('rub', { c: [.05, .05, .045] }); for (const x of [-.45, -.1]) { k.bx(x - .02, x + .02, .44, .575, -.55, .55, B0); k.bx(x - .02, x + .02, -.36, .50, .54, .55, B0); } k.mat('blackM').bx(-.7, .7, -.56, -.44, -.45, .45, B0);
}
// the grille that falls between the pillars. Its teeth are on the far side
export function gate(k) {
  k.mat('steel', { c: [.095, .102, .102], r: .5 }); for (let i = 0; i <= 12; i++) k.bx(-.035, .035, -1.15, 1.19, -1.75 + i * .291 - .022, -1.75 + i * .291 + .022, B0); for (const y of [-1.08, -.52, .04, .60, 1.13]) k.bx(-.07, .07, y - .05, y + .05, -1.8, 1.8, { bev: .01 }); k.mat('yellow', { c: [.30, .22, .05] }); for (let i = 0; i < 9; i += 2) k.bx(-.075, .075, -1.14, -1.02, -1.78 + i * .4, -1.40 + i * .4, B0);
  k.mat('steel', { c: [.22, .225, .22], r: .45 }); for (let i = 0; i < 6; i++) for (const y of [-.52, .04, .60]) k.lathe([.06, y, -1.6 + i * .6], [.42, y + .05, -1.6 + i * .6], [[0, .035], [1, .003]], 5);
}
// two stubs that come up out of the road
export function stubs(k) { for (const z of [-.52, .52]) { k.mat('steel', { c: [.15, .155, .15], r: .5 }).lathe([0, -.25, z], [0, .25, z], [[0, .105], [.96, .105], [1, .09], [1, 0]], 16); k.mat('yellow', { c: [.34, .25, .05] }).cyl([0, .02, z], [0, .12, z], .108, { seg: 16 }); } }
// boards in an iron frame, hung on four chains
export function plate(k) {
  k.mat('wood', { c: [.155, .125, .092] }); for (let i = 0; i < 6; i++) k.bx(-.72 + i * .242, -.49 + i * .242, -.02, .05, -1.05, .60, { bev: .008 }); k.mat('rust'); for (const x of [-.72, .72]) k.bx(x - .03, x + .03, -.05, .02, -1.1, .65, B0); for (const z of [-1.08, .63]) k.bx(-.75, .75, -.05, .035, z - .03, z + .03, B0);
  k.mat('steel', { c: [.055, .056, .055], r: .6 }); for (const x of [-.70, .70]) for (const z of [-1.0, .34]) { k.cyl([x, .03, z], [x, 3.5, z], .012, { seg: 5 }); for (let i = 0; i < 17; i++) k.box(x, .12 + i * .2, z, .034, .09, .034, { bev: .008 }); }
}
export function grate(k) { k.mat('rust', { c: [.10, .075, .06] }); for (let i = 0; i <= 9; i++) k.bx(-.025, .025, -.57, .57, -.80 + i * .184 - .02, -.80 + i * .184 + .02, B0); for (const y of [-.53, 0, .53]) k.bx(-.045, .045, y - .035, y + .035, -.84, .90, { bev: .006 }); k.mat('steel', { c: [.13, .137, .134] }); for (const z of [-.5, .1]) k.cyl([0, .55, z], [0, 3.0, z], .022, { seg: 7 }); }
// the cameras on their posts. All of them look out, until something moves behind them
export const EYES = [[143.6, 6.6, -1.75], [147.6, 8.6, -1.9], [152.4, 7.6, -2.6], [158.8, 8.3, -1.8]];
export function eyes(L) {
  const E = EYES.map(([x, y, z]) => ({ p: [x, y, z], yaw: Math.PI / 2, pit: .12, d: L.dyn(k => { k.mat('white', { c: [.34, .35, .34], r: .5, g: 1 }).box(0, 0, .10, .17, .17, .48, { bev: .025 }); k.box(0, .10, .16, .22, .02, .56, { bev: .006 }); k.mat('black').cyl([0, 0, .33], [0, 0, .40], .062, { seg: 14 }); k.mat('glassD', { r: .08 }).cyl([0, 0, .395], [0, 0, .405], .05, { seg: 14 }); k.mat('steel').box(0, -.06, -.02, .05, .10, .08, B0); }, [x, y, z]) }));
  const put = e => e.d.set([L.ox + e.p[0], L.oy + e.p[1], e.p[2]], quat.mul(quat.y(e.yaw), quat.x(e.pit)));
  return { E, reset() { for (const e of E) { e.yaw = Math.PI / 2; e.pit = .12; e.v = 0; put(e); } }, aim(h, t) { let m = 0; E.forEach((e, i) => { let y = Math.PI / 2, p = .12; if (t) { const d = v3.sub(t, e.p); y = Math.atan2(d[0], d[2]); if (y > Math.PI * .5 + 2.4) y -= TAU; p = -Math.atan2(d[1], Math.hypot(d[0], d[2])); } const v = t ? 3.6 - i * .4 : 1.1, a = clamp(y - e.yaw, -v * h, v * h); e.yaw += a; e.pit += clamp(p - e.pit, -v * h * .5, v * h * .5); m = Math.max(m, Math.abs(a) / h / 3); put(e); }); return sat(m); } };
}
// the wheel over the drain: it turns by itself when the plate goes down
export function sluice(L) {
  const p = [201.5, 6.9, .52], d = L.dyn(k => { k.mat('red', { c: [.21, .050, .036] }); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, b = (i + 1.04) / 22 * TAU; k.beam([Math.cos(a) * .46, Math.sin(a) * .46, 0], [Math.cos(b) * .46, Math.sin(b) * .46, 0], .05, .05, B0); } for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; k.beam([0, 0, 0], [Math.cos(a) * .45, Math.sin(a) * .45, 0], .035, .05, B0); } k.mat('rust').cyl([0, 0, -.35], [0, 0, .06], .055, { seg: 10 }); }, p);
  return y => d.set([L.ox + p[0], L.oy + p[1], p[2]], quat.z(y * 2.0));
}
