// Lamps that are things: wall lights with cloth shades, chandeliers, bedside lamps, hanging reflectors.
// Each one is a light source, the glowing part that follows it, and something a bullet can hit.
import { Geo, bend } from './kit.js';
import { ownProp, later } from './props.js';
import { surface } from '../render/surface.js';

export const WARM = [1, 0.69, 0.38];
const hitbox = (L, lamp, x, y, z, r, h) => L.box(x - r, y - h, z - r, x + r, y + h, z + r, 'lamp', null, { lamp, nolight: true, soft: true, thin: true });
const add = (L, o) => { L.fixtures.push({ tint: WARM, state: 'on', level: 1, warm: 0, ...o }); return L.fixtures.length - 1; };

// brass arm, cloth shade. (x, z) on the wall, out = into the room
export function sconce(L, x, z, out, o = {}) {
  const y = o.y || 1.86, d = 0.155, X = (u) => x + out[0] * u, Z = (u) => z + out[1] * u, lx = X(d), lz = Z(d), i = add(L, { type: 'point', x: lx, y: y + 0.10, z: lz, ax: [out[0] * 0.9, -0.42, out[1] * 0.9], tan: Math.tan(1.2), r: 0.07, shade: 1, power: 5.2, range: 7.2, ...o }), g = L.deco.at(o.metal || 'brass', x, z);
  g.tube([0, 0.006, 0.011, 0.018].map((u) => [X(u), y - 0.02, Z(u)]), [0.052, 0.05, 0.036, 0.012], 18, true); g.tube(bend([[X(0.012), y - 0.02, Z(0.012)], [X(0.075), y - 0.075, Z(0.075)], [X(d), y - 0.075, Z(d)], [X(d), y + 0.015, Z(d)]], 0.045), 0.0065, 8, false); g.lathe(lx, y, lz, [[0.004, -0.012], [0.026, 0], [0.028, 0.006], [0.013, 0.014], [0.0135, 0.075], [0, 0.076]], 14);
  L.glow.push({ lamp: i, k: o.k ?? 0.62, cloth: 1, make: (q) => { const r = [[0.088, 0.03, 0.72], [0.078, 0.068, 1.15], [0.066, 0.115, 1.0], [0.054, 0.165, 0.62]]; q.lathe(lx, y, lz, r, 24); q.paint[1] = 7; q.paint[2] = 0; q.lathe(lx, y, lz, [[0, 0.076], [0.016, 0.082], [0.019, 0.098], [0.012, 0.118], [0, 0.126]], 10); q.paint[1] = o.k ?? 0.62; } });
  hitbox(L, i, lx, y + 0.09, lz, 0.075, 0.075); return i;
}
// a cast-iron lamp behind thick glass and a wire cage; n = the way it looks
export function bulkhead(L, x, y, z, n, o = {}) {
  const P = (t) => [x + n[0] * t, y + n[1] * t, z + n[2] * t], i = add(L, { type: 'point', x: x + n[0] * 0.10, y: y + n[1] * 0.10, z: z + n[2] * 0.10, ax: n, tan: Math.tan(1.38), r: 0.07, power: 8, range: 8, tint: [1, 0.62, 0.36], ...o }), g = L.deco.at(o.metal || 'dark', x, z), u = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [-n[2], 0, n[0]], v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], Q = (a, r, t) => [0, 1, 2].map((k) => [x, y, z][k] + n[k] * t + (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * r);
  g.tube([P(0), P(0.03), P(0.034), P(0.046)], [0.128, 0.128, 0.118, 0.112], 20, true); for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI, p = []; for (let j = 0; j <= 10; j++) { const w = (j / 10) * Math.PI, r = Math.cos(w) * 0.108, t = 0.045 + Math.sin(w) ** 0.7 * 0.088; p.push(Q(a, r, t)); } g.tube(p, 0.0038, 5, false); } const c = []; for (let j = 0; j <= 20; j++) c.push(Q((j / 20) * 2 * Math.PI, 0.1, 0.092)); g.tube(c, 0.0038, 5, false);
  L.glow.push({ lamp: i, k: o.k ?? 1.5, cloth: -1, make: (q) => q.tube([P(0.03), P(0.06), P(0.088), P(0.108), P(0.117), P(0.119)], [0.088, 0.09, 0.08, 0.056, 0.024, 0.004], 18, false) }); hitbox(L, i, x + n[0] * 0.07, y + n[1] * 0.07, z + n[2] * 0.07, 0.1, 0.1); return i;
}
// ceiling-hung props: candles of the chandelier, the single bulb of the lantern
const CANDLES = [[0.352, [78, 47, -104, -136, 19, -13, -163, 165, 135, 102, -44, -76], -0.665], [0.23, [63, -120, 3, -179, 119, -60], -0.585]];
export function chandelier(L, x, y, z, o = {}) {
  const i = add(L, { type: 'point', x, y: y - 0.74, z, ax: [0, -1, 0], tan: Math.tan(1.25), r: 0.3, power: 20, range: 13, ...o }); L.props.push({ type: 'chandelier', x, y, z, yaw: 0, hung: 1, lamp: i }); L.glow.push({ lamp: i, k: 1.1, cloth: -1, make: (q) => { for (const [r, A, top] of CANDLES) for (const a of A) { const w = (a * Math.PI) / 180; q.lathe(x + Math.cos(w) * r, y + top, z + Math.sin(w) * r, [[0, -0.058], [0.0105, -0.044], [0.0115, -0.03], [0.006, -0.010], [0, 0.002]], 8); } } }); return i;
}
export function lantern(L, x, y, z, o = {}) { const i = add(L, { type: 'point', x, y: y - 0.47, z, ax: [0, -1, 0], tan: Math.tan(1.2), r: 0.10, power: 7.5, range: 8, ...o }); L.props.push({ type: 'lantern', x, y, z, yaw: o.yaw || 0, hung: 1, lamp: i }); L.glow.push({ lamp: i, k: 1.6, cloth: -1, make: (q) => q.lathe(x, y, z, [[0, -0.51], [0.022, -0.502], [0.035, -0.478], [0.033, -0.45], [0.016, -0.42], [0.013, -0.405]], 14) }); return i; }
export function reflector(L, x, y, z, o = {}) { const i = add(L, { type: 'cone', x, y: y - 1.30, z, ax: [0, -1, 0], tan: Math.tan(1.05), cut: 0.42, r: 0.14, power: 26, range: 9.5, tint: [1, 0.86, 0.62], ...o }); L.props.push({ type: 'hanglamp', x, y, z, yaw: 0, hung: 1, lamp: i }); L.glow.push({ lamp: i, k: 0.7, cloth: -1, make: (q) => q.lathe(x, y, z, [[0, -1.352], [0.09, -1.343], [0.16, -1.313], [0.2, -1.283], [0.24, -1.235]], 20) }); return i; }

// ---- small lamps that stand on furniture and can be knocked over ----
function lampMat(moving) { const m = surface({ name: 'lamp-prop', rough: [0, 0.35], defines: { VCOLOR: 1, ...(moving ? { INST_PREV: 1 } : {}) }, code: { fsurf: 'metal = step(0.9, vCol.a) * 0.95; float cl = step(0.4, vCol.a) * step(vCol.a, 0.6); alb = vCol.rgb * mix(1.0, 0.86 + 0.14 * sin(atan(vL.x, vL.z) * 90.0), cl); rough = mix(mix(0.16, 0.92, cl), 0.28, metal); sss = cl * 0.5; float dk = texture(uMasks, vUv * 1.3).g; alb *= 1.0 - 0.25 * dk; rough = mix(rough, 0.6, 0.4 * dk);' } }); m.ready = Promise.resolve(); return m; }
const BASES = { tablelamp: { c: [0.05, 0.13, 0.12], shade: [[0.150, 0.235], [0.105, 0.43]], top: 0.43, bulb: 0.32 }, desklamp: { c: [0.10, 0.10, 0.09], shade: [[0.13, 0.27], [0.085, 0.40]], top: 0.40, bulb: 0.33 } };
later(() => {
  for (const id in BASES) {
    const b = BASES[id], g = new Geo([...b.c, 0.2]), brass = [0.78, 0.57, 0.26, 1], cloth = [0.70, 0.62, 0.46, 0.5], [[r0, y0], [r1, y1]] = b.shade; g.paint = brass; const lath = (p, col, s = 20) => { const c = [...col]; g.paint = c; g.lathe(0, 0, 0, p.map(([r, y]) => [r, y, c[3]]), s); };
    if (id === 'tablelamp') { lath([[0, 0], [0.066, 0], [0.066, 0.012], [0.05, 0.02], [0.03, 0.026]], brass); lath([[0.03, 0.026], [0.052, 0.05], [0.068, 0.09], [0.066, 0.125], [0.044, 0.165], [0.022, 0.19], [0.018, 0.2]], [...b.c, 0.2], 24); lath([[0.022, 0.198], [0.022, 0.206], [0.008, 0.21], [0.007, 0.27], [0.016, 0.272], [0.016, 0.3], [0, 0.302]], brass, 14); }
    else { lath([[0, 0], [0.085, 0], [0.085, 0.014], [0.07, 0.022], [0.012, 0.028], [0.0085, 0.05], [0.0085, 0.27], [0.017, 0.273], [0.017, 0.31], [0, 0.312]], brass, 20); }
    lath([[r0, y0], [r1, y1]], cloth, 28); lath([[r1 - 0.002, y1], [r0 - 0.002, y0]], cloth, 28); lath([[0.013, b.bulb - 0.02], [0.022, b.bulb], [0.028, b.bulb + 0.025], [0.02, b.bulb + 0.05], [0, b.bulb + 0.058]], [0.75, 0.73, 0.68, 0.2], 12);
    ownProp(id, { m: 1.7, hp: 16, s: 'ceramic', min: [-r0, 0, -r0], max: [r0, b.top, r0], boxes: [[-0.066, 0, -0.066, 0.066, 0.2, 0.066], [-r1, y0, -r1, r1, y1, r1]], parts: [{ key: id, col: [0.3, 0.27, 0.2] }] }, g.build(), lampMat, id === 'desklamp');
  }
});
// on: put the lamp on a piece of furniture; the light goes out when it moves
export function tableLamp(L, F, on, u = 0, v = 0, o = {}) {
  const id = o.type || 'tablelamp', b = BASES[id], i = L.fixtures.length, q = F.on(on, id, u, v, o.yaw || 0, { ...(o.h !== undefined ? { h: o.h } : {}), ...(o.lit === false ? {} : { lamp: i }) }); if (!q || o.lit === false) return q; const { x, y, z } = q, [[r0, y0], [r1, y1]] = b.shade; add(L, { type: 'point', x, y: y + b.bulb + 0.02, z, ax: [0, -1, 0], tan: Math.tan(1.1), r: 0.09, shade: 1, power: o.power || 3.4, range: 5.6, tint: o.tint || WARM, state: o.state || 'on' });
  L.glow.push({ lamp: i, k: 0.85, cloth: -1, make: (g) => { g.lathe(x, y, z, [[r0 + 0.0015, y0 - 0.001, 0.8], [(r0 + r1) / 2 + 0.0015, (y0 + y1) / 2, 1.2], [r1 + 0.0015, y1 + 0.001, 0.7]], 28); g.paint[1] = 7; g.lathe(x, y, z, [[0.0135, b.bulb - 0.02], [0.0225, b.bulb], [0.0285, b.bulb + 0.025], [0.0205, b.bulb + 0.05], [0, b.bulb + 0.059]], 12); g.paint[1] = 0.85; } }); return q;
}
