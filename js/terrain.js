// The lie of the land. Everything is an analytic function of (x,z), so the forest is endless and deterministic.
// Creeks and trails follow the zero lines of noise fields: they wander, never stop, and the creek surface is flat (y = 0)
// as it is in the Amazon lowlands.
import { noise, fbm, clamp, lerp, smooth } from './util.js';

const S = 7;                                                     // world seed
const wrapX = (x, z) => x + 14 * noise(x * .021, z * .021, S + 40) + 4 * noise(x * .07, z * .07, S + 41);
const wrapZ = (x, z) => z + 14 * noise(x * .021, z * .021, S + 50) + 4 * noise(x * .07, z * .07, S + 51);

/** Distance (m, approximate) to the zero line of a field, and the line's direction. */
function lineDist(f, x, z, e = .6) {
  const a = f(x, z), gx = (f(x + e, z) - f(x - e, z)) / (2 * e), gz = (f(x, z + e) - f(x, z - e)) / (2 * e), g = Math.hypot(gx, gz) + 1e-5;
  return { d: a / g, tx: -gz / g, tz: gx / g };
}
const creekF = (x, z) => noise(wrapX(x, z) * .0058 + 3.3, wrapZ(x, z) * .0058 + 1.7, S + 1);
const trailF = (x, z) => noise(wrapX(z, x) * .0105 + 8.1, wrapZ(z, x) * .0105 - 2.2, S + 2);

export const creek = (x, z) => lineDist(creekF, x, z);           // .d is signed: sides of the creek
export const trail = (x, z) => lineDist(trailF, x, z);
export const creekHalf = (x, z) => 2.9 + 1.1 * noise(x * .045, z * .045, S + 3);
export const trailHalf = (x, z) => .62 + .22 * noise(x * .12, z * .12, S + 4);

/** All ground information at one point. */
export function ground(x, z, out = {}) {
  const c = creek(x, z), t = trail(x, z), cd = Math.abs(c.d), td = Math.abs(t.d), cw = creekHalf(x, z), tw = trailHalf(x, z);
  let h = 1.75 + 2.6 * fbm(x * .011, z * .011, S + 5, 2) + .55 * noise(x * .052, z * .052, S + 7) + .17 * noise(x * .21, z * .21, S + 8) + .05 * noise(x * .63, z * .63, S + 9);
  h = Math.max(h, .42 + .1 * (h - .42));                         // never lower than the floodplain
  const bank = smooth(cw + 11, cw + .6, cd);
  h = lerp(h, .34 + .16 * noise(x * .16, z * .16, S + 10), bank * .86);
  const bed = smooth(cw + .9, cw - 1.9, cd);                     // cut the channel
  h = lerp(h, -.62 - .34 * noise(x * .11, z * .11, S + 11), bed);
  const tr = smooth(tw + .55, tw - .25, td) * (1 - bed);         // trodden, slightly sunken trail
  h -= tr * .07; h += tr * .035 * noise(x * 1.3, z * 1.3, S + 12);
  out.h = h; out.creek = cd; out.creekW = cw; out.trail = td; out.trailW = tw; out.mud = tr; out.bed = bed;
  out.bank = smooth(cw + 3.2, cw + .2, cd);
  out.hollow = clamp(.5 - 1.1 * noise(x * .33, z * .33, S + 13));          // where rain collects
  out.flow = c;
  return out;
}
const tmp = {};
export const height = (x, z) => ground(x, z, tmp).h;
export function normal(x, z, e = .25) {
  const nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e), l = Math.hypot(nx, 2 * e, nz);
  return [nx / l, 2 * e / l, nz / l];
}
/** How open the forest is here (0 closed … 1 natural gap): creek corridors and old tree falls. */
export const gap = (x, z) => clamp(smooth(.38, .62, noise(x * .019 + 5, z * .019, S + 20)) + .55 * smooth(creekHalf(x, z) + 3, creekHalf(x, z), Math.abs(creek(x, z).d)));

/** Somewhere worth waking up: on a trail, a short walk from water. */
export function findStart() {
  let best = null;
  for (let i = 0; i < 4000; i++) {
    const a = i * 2.39996, r = 4 * Math.sqrt(i), x = Math.cos(a) * r, z = Math.sin(a) * r, t = trail(x, z);
    if (Math.abs(t.d) > .4) continue;
    const c = Math.abs(creek(x, z).d); const s = Math.abs(c - 20) + r * .03 + gap(x, z) * 10;
    if (!best || s < best.s) best = { s, x: x - Math.sign(t.d) * Math.abs(t.d) * -t.tz, z: z - t.d * t.tx * -1, t };
  }
  const a = ground(best.x + best.t.tx * 8, best.z + best.t.tz * 8).creek, b = ground(best.x - best.t.tx * 8, best.z - best.t.tz * 8).creek, s = a < b ? 1 : -1;
  return { x: best.x, z: best.z, yaw: Math.atan2(-best.t.tx * s, -best.t.tz * s) };
}
