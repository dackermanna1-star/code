/** Terrain: trodden yards and loam inside the wall, grazed bank, ditch, hay closes outside, hills on the horizon. */
import type { Stage } from '../../core/Stage.ts';
import { distToPolyline, fbm2, inPoly, smoothstep } from '../../kit/noise.ts';
import { CHURCHYARD, FOSS, H, dAld, dBark, dBed, dColl, dFoss, dGood, dGoose, dMonk, dOgle, wallDist } from './site.ts';

export const isNear = (x: number, z: number) => x > -330 && x < 175 && z > -230 && z < 260;
/** 0 = bare trodden ground … 1 = grass sward */
export function sward(x: number, z: number): number {
  if (!isNear(x, z)) return 1; const d = wallDist(x, z), n = fbm2(x * 0.13, z * 0.13, 3);
  const st = Math.min(dGood(x, z), dMonk(x, z)), ln = Math.min(dGoose(x, z), dBark(x, z));
  const side = Math.min(dAld(x, z), dOgle(x, z), dColl(x, z), dBed(x, z));
  let g: number; if (d > 0) { g = smoothstep(4.6, 6.6, st + n * 1.2) * smoothstep(1.5, 3.0, ln + n * 0.8); const dd = Math.abs(d - 21); g *= 1 - 0.85 * smoothstep(3.4, 1.6, dd + n); } // outside; wet ditch bottom
  else if (d > -12.5) { g = smoothstep(4.2, 6, st + n) * (1 - smoothstep(1.6, 0.7, Math.abs(d + 11.1))); } // bank and King's Ditch
  else if (inPoly(x, z, CHURCHYARD)) g = smoothstep(0.1, 1.6, distToPolyline(x, z, [[-119, 158], [-127, 162], [-134, 166]])[0] + n * 0.7);
  else g = smoothstep(7, 13, Math.min(st, side + 2) + n * 5) * smoothstep(-0.25, 0.25, n + fbm2(x * 0.05, z * 0.05, 2) * 0.8 - 0.02);
  if (Math.abs(d) < 3.5) g *= 1 - 0.75 * smoothstep(0.75, 0.3, Math.abs(Math.abs(d) - 1.55 + n * 0.5)); // path on the crest
  return g;
}
export function ground(s: Stage) {
  s.setTerrain({
    height: H, center: [-62, 92], rings: [[120, 1.25], [330, 5], [1300, 26], [4200, 120]], layers: ['mud', 'grass', 'loam', 'street'], evidence: 'B',
    paint: (x, z, _y, sl) => { const g = sward(x, z); const n = fbm2(x * 0.07 + 4, z * 0.07, 3); const inside = isNear(x, z) && wallDist(x, z) < -12; const loam = (inside ? 0.5 + n : 0.12) * (1 - g); void sl; return [(1 - g) * (1 - loam * 0.9), g, loam, 0]; },
    tint: (x, z, y) => { const far = Math.hypot(x + 60, z - 90); let k = 0.92 + 0.22 * fbm2(x * 0.045, z * 0.045, 3); let r = 1, gg = 1, bb = 1; if (far > 130) { // closes: hay, pasture, fallow, each with its own colour
        const u = x * 0.84 + z * 0.54, v = -x * 0.54 + z * 0.84; const c = Math.floor(u / 62 + fbm2(x * 0.004, z * 0.004, 2) * 1.5) * 7.3 + Math.floor(v / 88) * 3.1; const q = Math.abs(Math.sin(c * 12.9898) * 43758.5453) % 1; const a = smoothstep(130, 190, far); if (q < 0.4) { r = 1 + 0.28 * a; gg = 1 + 0.12 * a; bb = 1 - 0.05 * a; } else if (q < 0.55) { r = 1 + 0.12 * a; gg = 1 - 0.1 * a; } else if (q < 0.7) { k *= 1 - 0.18 * a; } const h = smoothstep(900, 2600, far); r *= 1 - 0.38 * h; gg *= 1 - 0.3 * h; bb *= 1 - 0.1 * h; }
      if (isNear(x, z)) { const d = wallDist(x, z); if (d > 12 && d < 30) k *= 1 - 0.35 * smoothstep(-0.6, -2, y); if (Math.abs(d + 11.1) < 1.3) k *= 0.55; } const f = x > 60 || z < -150 ? dFoss(x, z) : 99; if (f < 40) k *= 0.85; return [r * k, gg * k, bb * k]; },
  });
  // the Foss and its ponds
  s.addWater({ y: -1.35, outline: ribbon(FOSS, 17), color: '#3c4230', clarity: 0.5, flow: [0.02, 0.06], step: 6 } as any);
}
function ribbon(pl: [number, number][], w: number): [number, number][] { const L: [number, number][] = [], R: [number, number][] = []; for (let i = 0; i < pl.length; i++) { const a = pl[Math.max(0, i - 1)], c = pl[Math.min(pl.length - 1, i + 1)]; const dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz); L.push([pl[i][0] - dz / l * w, pl[i][1] + dx / l * w]); R.unshift([pl[i][0] + dz / l * w, pl[i][1] - dx / l * w]); } return [...L, ...R]; }
