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
  hotel: {wip: true, 
    id: 'hotel', name: 'LEVEL 1', title: 'TERROR HOTEL', cell: 1.2, nx: 42, nz: 42, height: 4.2, probeStep: 2, gen: 'hotel', inner: [0.30, 0.24, 0.18], core: [0.72, 0.69, 0.63],
    wall: { tex: 'hotel_wall', tile: 0.9, tint: [0.92, 0.80, 0.74], rough: [0.75, 0.16], matte: 0.25, grime: [0.45, 0.28, 0.6, 0.10], dado: { tex: 'wood_dark', tile: 1.1, tint: [1.35, 1.02, 0.80], rough: [0.72, 0.06], bump: 0.7, h: 0.94, pw: 0.60 } },
    bands: [{ mat: 'oak', y: 0, h: 0.17, d: 0.02 }, { mat: 'oak', y: 0.925, h: 0.055, d: 0.026, bevel: 0.009 }, { mat: 'trimwhite', y: 2.69, h: 0.11, d: 0.045, bevel: 0.03 }, { mat: 'trimwhite', y: 4.04, h: 0.16, d: 0.07, bevel: 0.05, tall: true }],
    floor: { tex: 'hotel_carpet', tile: 1.5, tint: [0.92, 0.84, 0.80], rough: [0.55, 0.45], bump: 1.1, flat: 0.9, grime: [0.70, 0.30, 0, 0.12] },
    floors: [
      { tex: 'marble', tile: 1.9, tint: [0.98, 0.93, 0.86], rough: [0.5, 0.05], grime: [0.7, 0.35, 0, 0.08], step: 'hard', surf: 'concrete', code: { fsurf: '{ vec2 q = vP.xz / 0.6, c = floor(q), e = abs(fract(q) - 0.5); float d = mod(c.x + c.y, 2.0), h = hash12(c); alb = mix(alb * (0.86 + 0.2 * h), (alb * 0.045 + 0.006) * (0.7 + 0.8 * h), d); float g = smoothstep(0.4965, 0.499, max(e.x, e.y)); alb = mix(alb, vec3(0.10, 0.09, 0.075), g); rough = mix(rough + 0.05 * h, 0.8, g); nx += (vec2(h, hash12(c + 7.3)) - 0.5) * 0.012; float w = texture(uMasks, vP.xz / 2.3).g; rough = mix(rough, 0.45, w * 0.6); }' } },
      { tex: 'planks', tile: 1.5, tint: [0.60, 0.42, 0.29], rough: [0.6, 0.1], bump: 0.7, grime: [0.7, 0.4, 0, 0.10], step: 'wood', surf: 'wood' },
      { tex: 'office_carpet', tile: 1.3, tint: [0.9, 0.36, 0.30], rough: [0.4, 0.6], bump: 1.0, grime: [0.7, 0.5, 0, 0.16], step: 'carpet', surf: 'carpet' },
      { tex: 'office_carpet', tile: 1.3, tint: [0.42, 0.56, 0.42], rough: [0.4, 0.6], bump: 1.0, grime: [0.7, 0.5, 0, 0.16], step: 'carpet', surf: 'carpet' },
    ],
    ceil: { tex: 'plaster', tile: 2.2, tint: [0.98, 0.92, 0.80], rough: [0.6, 0.35], bump: 0.7, flat: 0.8, grime: [0, 0.42, 0, 0.08] },
    mats: {
      oak: { tex: 'wood_dark', tile: 1.1, tint: [1.15, 0.86, 0.66], rough: [0.7, 0.06], bump: 0.6 }, trimwhite: { tex: 'plaster', tile: 2.6, tint: [1.0, 0.93, 0.80], rough: [0.5, 0.25], bump: 0.3, flat: 0.6 },
      brass: { tex: 'steel', tile: 0.8, tint: [1.0, 0.70, 0.30], metal: 0.95, rough: [0.45, 0.12], bump: 0.3, flat: 0.4 }, marble: { tex: 'marble', tile: 1.4, tint: [0.98, 0.94, 0.88], rough: [0.5, 0.08], bump: 0.5, bevel: 0.008 }, iron: { tex: 'steel', tile: 0.7, tint: [0.10, 0.095, 0.09], metal: 0.8, rough: [0.5, 0.35] },
      brick: { tex: 'block_wall', tile: 0.9, tint: [0.62, 0.34, 0.25], rough: [0.8, 0.2], bump: 1.4, surf: 'brick' }, soot: { tex: 'block_wall', tile: 0.7, tint: [0.10, 0.075, 0.06], rough: [0.6, 0.4], bump: 1.5 }, chimney: { tex: 'plaster', tile: 2.2, tint: [0.62, 0.42, 0.34], rough: [0.6, 0.35] },
      curtain: { tex: 'office_carpet', tile: 0.8, tint: [0.62, 0.13, 0.11], rough: [0.3, 0.66], bump: 0.5, matte: 0.55, flat: 0.55, twoSided: true }, rug: { tex: 'hotel_carpet', tile: 0.8, tint: [0.62, 0.5, 0.5], rough: [0.4, 0.6], surf: 'carpet' }, rug2: { tex: 'office_carpet', tile: 0.9, tint: [0.34, 0.24, 0.30], rough: [0.4, 0.6], surf: 'carpet' },
    },
    surf: { wall: 'plaster', floor: 'carpet', ceil: 'plaster' }, lamp: { power: 6, tint: TINT.warm }, fog: { p: [0.012, 0, 40, 0.35], c: [1, 0.88, 0.70, 0] }, expo: [0.8, 6], grade: [1.02, 0.99, 0.95, 1.06], step: 'carpet',
    audio: { rt: [0.62, 0.46, 0.22], soft: 0.72, wet: 0.48, hum: 0.35, beds: [['air', 0.4], ['eerie1', 0.16]], far: ['far_knock', 'far_knock', 'creak'] },
  },
};
for (const t of Object.values(THEMES)) { t.wallCol = avg(t.wall.tex, t.wall.tint); t.floorCol = avg(t.floor.tex, t.floor.tint); t.ceilCol = avg(t.ceil.tex, t.ceil.tint); for (const f of t.floors || []) if (f.code && f.code.fsurf && f.tex === 'marble') f.col = avg(f.tex, f.tint).map((c) => c * 0.52); }
