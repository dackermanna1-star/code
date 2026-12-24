// Where is water, and how deep? Pools, ponds and the ocean all answer the same question.
import { W } from '../world/ctx.js'; import { G } from '../core/glsl.js';
export const DRY = [[-22.05, -.4, -9.05, 22.05, 9, 7.05], [-8.05, -.4, -11.05, 8.05, 9, -9.05], [22.05, -3, -7.05, 36.05, 3.9, 7.05], [-34.05, -.4, -9.05, -22.05, 3.9, -.95]];
export const isDry = (x, y, z) => DRY.some(b => x > b[0] && x < b[3] && y > b[1] && y < b[4] && z > b[2] && z < b[5]);
export const bodies = []; // {id,x0,z0,x1,z1,y(),floor}
export const addWater = o => { bodies.push(o); return o; };
export const seaOn = () => W.env && W.env.c.sea > -40;
// long, slow swell shared with the ocean shader
export function swell(x, z, t, amp) { const s = Math.sin, c = Math.cos; let y = 0; for (const [dx, dz, k, a, w] of SW) y += a * s((x * dx + z * dz) * k + t * w); return y * amp; }
export const SW = [[.82, .57, .085, .42, .91], [-.35, .94, .13, .26, 1.13], [.98, -.2, .21, .14, 1.44], [.4, .92, .33, .08, 1.80]];
export const waveAmp = () => { const c = W.env.c; return .32 + .9 * Math.max(0, c.wind - .4) + 0; };
export function waterAt(x, y, z) { // -> {y surface, kind, floor} or null
  for (const b of bodies) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && (!b.when || b.when())) { const l = b.y(); if (y < l + .6 && y > (b.floor ?? -20) - 1) return { y: l, kind: b.id, b }; }
  if (seaOn() && !isDry(x, Math.max(y, 0), z)) { const l = W.env.c.sea; const lv = l + swell(x, z, G.uTime.value, waveAmp() * .55); if (y < lv + .6) return { y: lv, kind: 'sea' }; } return null;
}
