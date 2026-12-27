// What the close-up architecture is to feet and hands. The builders note a few plain shapes beside the geometry they draw:
// 0 a solid box, 1 a flight of steps rising along its own axis, 2 a deck you can come up through, 3 a ladder (axis points away from the wall).
// record: kind, centre x y, axis x y, half length along the axis, half width, bottom, top, building
export const HN = 10;
const add = (Q, ...v) => { if (Q.hd) Q.hd.push(...v, Q.bid ?? -1); };
// O = [x, y, along x y, out x y] as for QB.box
export const hbox = (Q, k, O, a0, a1, d0, d1, z0, z1) => { const a = (a0 + a1) / 2, d = (d0 + d1) / 2; add(Q, k, O[0] + O[2] * a + O[4] * d, O[1] + O[3] * a + O[5] * d, O[2], O[3], (a1 - a0) / 2, Math.abs(d1 - d0) / 2, z0, z1); };
// steps that climb towards the wall, from d1 (low) to d0 (high)
export const hsteps = (Q, O, a0, a1, d0, d1, z0, z1) => { const a = (a0 + a1) / 2, d = (d0 + d1) / 2; add(Q, 1, O[0] + O[2] * a + O[4] * d, O[1] + O[3] * a + O[5] * d, -O[4], -O[5], (d1 - d0) / 2, (a1 - a0) / 2, z0, z1); };
// steps along the wall from a (low) to b (high)
export const hflight = (Q, O, a, b, d0, d1, z0, z1) => { const m = (a + b) / 2, d = (d0 + d1) / 2, s = Math.sign(b - a); add(Q, 1, O[0] + O[2] * m + O[4] * d, O[1] + O[3] * m + O[5] * d, O[2] * s, O[3] * s, Math.abs(b - a) / 2, (d1 - d0) / 2, z0, z1); };
export const hladder = (Q, O, a, d, z0, z1) => add(Q, 3, O[0] + O[2] * a + O[4] * d, O[1] + O[3] * a + O[5] * d, O[4], O[5], .06, .24, z0, z1);
