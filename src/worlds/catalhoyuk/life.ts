/** Info points, footsteps, sounds and the opening shots. */
import type { Shot, Stage } from '../../core/Stage.ts';
import type { SoundSpec } from '../../audio/types.ts';
import { H, roofAt } from './houses.ts';
import { sd } from './geom.ts';
import { houses } from './site.ts';
import { ground, houseDist, laneDist, PLAIN } from './terrain.ts';

/** every point sits on something that can be seen and touched */
export function buildPoints(s: Stage) {
  const R = (id: string, x: number, z: number, up: number, r = 0.4) => s.point(id, [x, roofAt(x, z) + up, z], r), I = (id: string, h: string, x: number, up: number, z: number, r = 0.4) => s.point(id, [x, H[h].floorY + up, z], r, 3.2), G = (id: string, x: number, z: number, up: number, r = 0.5) => s.point(id, [x, ground(x, z) + up, z], r);
  R('roofs', 0.5, 0.35, 0.3); R('roof-surface', 11.35, 3.35, 0.1); R('neighbours-unknown', 12.9, -5.5, 0.25); I('b1-ladder', 'B1', 0.75, 1.35, 1.72); I('b1-burials', 'B1', -2.35, 0.3, -2.2, 0.5); I('b1-painting', 'B1', -3.15, 1.2, -2.35, 0.4); I('kinship', 'B1', 1.1, 0.3, -0.4); G('b131-plot', -0.7, 7.0, 0.4); G('space-85', 5.6, 4.7, 0.3);
  I('b77-horns', 'B77', 1.9, 0.75, 9.25, 0.5); I('b77-hands', 'B77', 0.35, 1.6, 7.9, 0.5); I('b77-hearth', 'B77', 1.15, 0.45, 11.55, 0.4); I('b77-store', 'B77', -3.1, 0.85, 8.9, 0.5); I('b77-loft', 'B77', 2.75, 1.5, 9.1); I('b52-bull', 'B52', 0.95, 0.85, 21.7, 0.5); I('b52-bins', 'B52', 2.6, 0.5, 18.45, 0.45); I('b52-mustard', 'B52', 2.7, 0.55, 19.2, 0.25); I('b49-hands', 'B49', 8.45, 0.16, 20.35, 0.4); I('b59-large', 'B59', -11.95, 1.5, 27.35, 0.4);
  G('space-271', 3.0, 27.25, 0.25); R('obsidian', 10.5, 6.6, 0.1); R('pot', 5.5, 15.5, 0.15, 0.3); R('cloth', -0.5, 15.45, 1.2, 0.6); s.point('river', [-10, PLAIN + 0.3, -163], 1.5, 9); s.point('flocks', [-9.6, ground(-9.6, -95.5) + 0.9, -95.5], 0.8, 6); R('hasan-dag', 12.9, 0.9, 1.15, 0.5);
}
export function buildFooting(s: Stage) {
  s.defaultSurface = 'dirt'; s.footing('grass', (_x, y, z) => y < -3.6 && z < -12); s.footing('dirt', (x, _y, z) => laneDist(x, z) < 1.2); s.footing('mud', (x, y, z) => y < PLAIN - 0.05 && z < -100 && x < 200); s.footing('gravel', (x, y, z) => houseDist(x, z, 1) > 0 && y < -0.9 && y > -3.5 && Math.sin(x * 1.7) * Math.sin(z * 1.9) > 0.35);
  const open = houses.filter(h => h.use === 'enter'); s.footing('plaster', (x, y, z) => open.some(h => y < h.roofY - 1.3 && sd(x, z, h.poly) < 0)); const mats: [number, number, number, number][] = [[-3.35, -0.75, 1, 0.7], [6.6, 13.1, 0.75, 0.55], [-6.9, 11.7, 0.85, 0.65], [2.1, 21.2, 0.7, 0.5], [0.15, 9.7, 0.45, 0.45], [-13, 28.5, 0.95, 0.75], [-0.9, -1.7, 0.75, 0.5]]; s.footing('reed', (x, _y, z) => mats.some(m => Math.abs(x - m[0]) < m[2] && Math.abs(z - m[1]) < m[3]));
}
const F = (h: string, x: number, z: number, up = 0.4): [number, number, number] => [x, H[h].floorY + up, z];
export const sounds: SoundSpec[] = [
  { kind: 'wind', gain: 0.4 }, { kind: 'songbirds', gain: 0.26, hours: [5, 18.5] }, { kind: 'sparrows', at: [7, 2, 10], range: 46, gain: 0.3, hours: [5.5, 19] }, { kind: 'crickets', gain: 0.25, hours: [18.3, 5] }, { kind: 'crows', at: [30, 8, -20], range: 130, gain: 0.25, every: [25, 80], hours: [6, 19] },
  { kind: 'murmur', at: [6.9, 1.6, 13.6], range: 26, gain: 0.3 }, { kind: 'murmur', at: [26, 3, 30], range: 60, gain: 0.25 }, { kind: 'murmur', at: [-24, 1, 8], range: 52, gain: 0.2 }, { kind: 'chisel', at: [10.5, 0.7, 7], range: 30, gain: 0.3, every: [2.5, 9] }, { kind: 'grind', at: F('B52', 4.75, 21.4), range: 20, gain: 0.5 }, { kind: 'grind', at: [18, 1, 16], range: 34, gain: 0.25 },
  { kind: 'fire', at: F('B77', 1.0, 11.5), range: 8, gain: 0.5 }, { kind: 'fire', at: F('B52', 4.2, 22.7), range: 8, gain: 0.45 }, { kind: 'fire', at: F('B59', -15.9, 30), range: 9, gain: 0.5 }, { kind: 'fire', at: F('B1', -5.4, 1), range: 7, gain: 0.4 }, { kind: 'fire', at: [5.55, -2.6, 4.7], range: 10, gain: 0.4 }, { kind: 'flies', at: [3, -1.2, 27.5], range: 9, gain: 0.25, hours: [8, 18] }, { kind: 'flies', at: [5, -2.5, 3], range: 7, gain: 0.2, hours: [8, 18] },
  { kind: 'dog', at: [5.1, -2.4, 3.2], range: 70, gain: 0.3, every: [45, 150] }, { kind: 'sheep', at: [-14, -11, -96], range: 150, gain: 0.5, every: [6, 20] }, { kind: 'goats', at: [-14, -11, -96], range: 140, gain: 0.4, every: [9, 30] }, { kind: 'river', at: [-10, -13.8, -172], range: 60, gain: 0.3 }, { kind: 'frogs', at: [-34, -13.5, -172], range: 110, gain: 0.35 }, { kind: 'ducks', at: [-24, -13.5, -175], range: 120, gain: 0.3, every: [18, 60] }, { kind: 'leaves', at: [-26, -8, -176], range: 60, gain: 0.35 },
];
export const intro: Shot[] = [
  { from: [-58, -6.5, -168], to: [-44, -3.5, -138], look: [-4, -1, -8], look2: [-2, 0, 4], t: 6 }, { from: [29, 9.5, 31], to: [17.5, 6.2, 24], look: [-4, -1, 12], look2: [-6, -1, 9], t: 6.5 }, { from: [-4.6, 3.9, -5.2], to: [-0.6, 1.66, -0.9], look: [2.2, 0.2, 3.6], look2: [3.1, 0.9, 4.0], t: 5.5 },
];
