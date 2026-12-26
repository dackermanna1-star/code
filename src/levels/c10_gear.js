// The Verge: what moves. The car that still rolls, the cart, the gate, the eyes on the posts, the sluice.
import { v3, quat, lerp, clamp, damp, sat, TAU } from '../math.js';
import { lamp } from '../kit.js';
import { car } from '../city.js';
export const hatch = k => k.at([0, -.71, 0], 0, q => car(q, { kind: 'hatch', seed: 5, c: [.30, .225, .075], dust: 1, glass: 'whole' }));
// a flat supply cart with two cases strapped to it
export function cart(k) { k.mat('paintD', { c: [.085, .105, .080] }); k.bx(-.72, .72, -.42, -.34, -.62, .62, { bev: .01 }); k.bx(-.66, .10, -.34, .60, -.55, .55, { bev: .02 }); k.bx(.14, .68, -.34, .60, -.55, .55, { bev: .02 }); }
export function gate(k) { k.mat('steel', { c: [.10, .105, .105] }); for (let i = 0; i <= 8; i++) k.bx(-.05, .05, -1.19, 1.19, -1.75 + i * .42, -1.67 + i * .42, { bev: .01 }); for (const y of [-1.15, -.4, .4, 1.15]) k.bx(-.09, .09, y - .06, y + .06, -1.8, 1.8, { bev: .01 }); }
export function stubs(k) { for (const z of [-.52, .52]) { k.mat('yellow', { c: [.34, .25, .05] }).cyl([0, -.25, z], [0, .25, z], .10, { seg: 14 }); k.mat('black').cyl([0, .06, z], [0, .14, z], .103, { seg: 14 }); } }
export function plate(k) { k.mat('wood').bx(-.75, .75, -.05, .05, -1.1, .55); }
export function grate(k) { k.mat('steel', { c: [.09, .095, .095] }); for (let i = 0; i <= 8; i++) k.bx(-.03, .03, -.57, .57, -.62 + i * .155, -.59 + i * .155, { bev: 0 }); for (const y of [-.53, 0, .53]) k.bx(-.05, .05, y - .04, y + .04, -.66, .66, { bev: .01 }); }
// the cameras on their posts. All of them look out, until something moves behind them
export const EYES = [[143.6, 6.6, -1.75], [147.6, 8.6, -1.9], [152.4, 7.6, -2.6], [158.8, 8.3, -1.8]];
export function eyes(L) {
  const E = EYES.map(([x, y, z]) => ({ p: [x, y, z], yaw: Math.PI / 2, pit: .12, d: L.dyn(k => { k.mat('white', { c: [.34, .35, .34] }).box(0, 0, .10, .16, .16, .46, { bev: .02 }); k.mat('glassD').cyl([0, 0, .33], [0, 0, .36], .055); }, [x, y, z]) }));
  const put = e => e.d.set([L.ox + e.p[0], L.oy + e.p[1], e.p[2]], quat.mul(quat.y(e.yaw), quat.x(e.pit)));
  return { E, reset() { for (const e of E) { e.yaw = Math.PI / 2; e.pit = .12; e.v = 0; put(e); } }, aim(h, t) { let m = 0; E.forEach((e, i) => { let y = Math.PI / 2, p = .12; if (t) { const d = v3.sub(t, e.p); y = Math.atan2(d[0], d[2]); if (y > Math.PI * .5 + 2.4) y -= TAU; p = -Math.atan2(d[1], Math.hypot(d[0], d[2])); } const v = t ? 3.6 - i * .4 : 1.1, a = clamp(y - e.yaw, -v * h, v * h); e.yaw += a; e.pit += clamp(p - e.pit, -v * h * .5, v * h * .5); m = Math.max(m, Math.abs(a) / h / 3); put(e); }); return sat(m); } };
}
// the wheel over the drain
export function sluice(L) { const d = L.dyn(k => { k.mat('rust'); k.cyl([0, 0, -.05], [0, 0, .05], .5, { seg: 20 }); }, [201.4, 6.2, -.9]); return y => d.set([L.ox + 201.4, L.oy + 6.2, -.9], quat.z(y * 2.0)); }
