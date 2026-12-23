// What each level is made of. Colours for the voxel scene come from the average of the real textures.
import AVG from './avg.json';
import { TINT } from '../render/lights.js';
const mul = (a, b) => a.map((x, i) => x * b[i]);
export const avg = (name, tint = [1, 1, 1]) => mul(AVG[name] || [0.4, 0.4, 0.4], tint);

export const THEMES = {
  lobby: {
    id: 'lobby', name: 'LEVEL 0', title: 'THE LOBBY', cell: 1.2, nx: 48, nz: 48, height: 2.7, probeStep: 2, gen: 'lobby',
    wall: { tex: 'lobby_wall', tile: 1.2, tint: [1.06, 1.16, 2.5], rough: [0.5, 0.52], matte: 0.6, grime: [0.55, 0.22, 0.7, 0.10] },
    base: { tex: 'panel_wood', tile: 1.1, tint: [0.62, 0.52, 0.36], rough: [0.8, 0.05], h: 0.1, d: 0.014 },
    floor: { tex: 'lobby_carpet', tile: 1.2, tint: [0.95, 1.12, 2.5], rough: [0.6, 0.4], bump: 1.2, flat: 0.72, grime: [0.62, 0.30, 0, 0.12], wet: 1 },
    ceil: { tex: 'ceil_tile', tile: 1.2, tint: [1.16, 1.20, 1.36], rough: [0.8, 0.2], flat: 0.55, grime: [0, 0.22, 0, 0.05], drop: 1 },
    lamp: { power: 9.5, tint: TINT.neutral }, fog: { p: [0.010, 0, 40, 0.35], c: [1, 0.96, 0.84, 0] }, expo: [0.55, 3.2], grade: [1.0, 0.995, 0.96, 1.05], step: 'carpet',
  },
};
for (const t of Object.values(THEMES)) { t.wallCol = avg(t.wall.tex, t.wall.tint); t.floorCol = avg(t.floor.tex, t.floor.tint); t.ceilCol = avg(t.ceil.tex, t.ceil.tint); }
