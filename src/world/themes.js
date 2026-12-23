// What each level is made of. Colours for the voxel scene come from the average of the real textures.
import AVG from './avg.json';
import { TINT } from '../render/lights.js';
const mul = (a, b) => a.map((x, i) => x * b[i]);
export const avg = (name, tint = [1, 1, 1]) => mul(AVG[name] || [0.4, 0.4, 0.4], tint);

export const THEMES = {
  lobby: {
    id: 'lobby', name: 'LEVEL 0', title: 'THE LOBBY', cell: 1.2, nx: 48, nz: 48, height: 2.7, probeStep: 2, gen: 'lobby',
    wall: { tex: 'lobby_wall', tile: 1.2, tint: [0.96, 0.90, 0.70], rough: [0.5, 0.52], matte: 0.6, grime: [0.55, 0.22, 0.7, 0.10] },
    base: { tex: 'panel_wood', tile: 1.1, tint: [0.62, 0.52, 0.36], rough: [0.8, 0.05], h: 0.1, d: 0.014 },
    floor: { tex: 'lobby_carpet', tile: 1.2, tint: [0.64, 0.66, 0.86], rough: [0.6, 0.4], bump: 1.2, flat: 0.72, grime: [0.62, 0.30, 0, 0.12], wet: 1 },
    ceil: { tex: 'ceil_tile', tile: 1.2, tint: [1.08, 1.10, 1.20], rough: [0.8, 0.2], flat: 0.55, grime: [0, 0.22, 0, 0.05], drop: 1 },
    lamp: { power: 9.5, tint: TINT.neutral }, fog: { p: [0.010, 0, 40, 0.35], c: [1, 0.96, 0.84, 0] }, expo: [0.55, 3.2], grade: [1.0, 0.995, 0.96, 1.05], step: 'carpet',
  },
  hotel: {
    id: 'hotel', name: 'LEVEL 1', title: 'TERROR HOTEL', cell: 1.2, nx: 42, nz: 42, height: 4.2, probeStep: 2, gen: 'hotel', inner: [0.30, 0.24, 0.18], core: [0.72, 0.69, 0.63],
    wall: { tex: 'hotel_wall', tile: 0.9, tint: [0.60, 0.56, 0.54], rough: [0.75, 0.16], matte: 0.25, grime: [0.45, 0.28, 0.6, 0.10], dado: { tex: 'wood_dark', tile: 1.1, tint: [1.05, 0.85, 0.70], rough: [0.72, 0.06], bump: 0.7, h: 0.94, pw: 0.60 } },
    bands: [{ mat: 'oak', y: 0, h: 0.17, d: 0.02 }, { mat: 'oak', y: 0.925, h: 0.055, d: 0.026, bevel: 0.009 }, { mat: 'trimwhite', y: 2.69, h: 0.11, d: 0.045, bevel: 0.03 }, { mat: 'trimwhite', y: 4.04, h: 0.16, d: 0.07, bevel: 0.05, tall: true }],
    floor: { tex: 'hotel_carpet', tile: 1.5, tint: [0.66, 0.62, 0.70], rough: [0.55, 0.45], bump: 1.1, flat: 0.9, grime: [0.70, 0.30, 0, 0.12] },
    floors: [
      { tex: 'marble', tile: 1.9, tint: [0.98, 0.93, 0.86], rough: [0.5, 0.05], grime: [0.7, 0.35, 0, 0.08], step: 'hard', surf: 'concrete', code: { fsurf: '{ vec2 q = vP.xz / 0.6, c = floor(q), e = abs(fract(q) - 0.5); float d = mod(c.x + c.y, 2.0), h = hash12(c); alb = mix(alb * (0.86 + 0.2 * h), (alb * 0.045 + 0.006) * (0.7 + 0.8 * h), d); float g = smoothstep(0.4965, 0.499, max(e.x, e.y)); alb = mix(alb, vec3(0.10, 0.09, 0.075), g); rough = mix(rough + 0.05 * h, 0.8, g); nx += (vec2(h, hash12(c + 7.3)) - 0.5) * 0.012; float w = texture(uMasks, vP.xz / 2.3).g; rough = mix(rough, 0.45, w * 0.6); }' } },
      { tex: 'planks', tile: 1.5, tint: [0.92, 0.64, 0.43], rough: [0.6, 0.1], bump: 0.7, grime: [0.7, 0.4, 0, 0.10], step: 'wood', surf: 'wood' },
      { tex: 'office_carpet', tile: 1.3, tint: [0.66, 0.28, 0.24], rough: [0.4, 0.6], bump: 1.0, grime: [0.7, 0.5, 0, 0.16], step: 'carpet', surf: 'carpet' },
      { tex: 'office_carpet', tile: 1.3, tint: [0.42, 0.56, 0.42], rough: [0.4, 0.6], bump: 1.0, grime: [0.7, 0.5, 0, 0.16], step: 'carpet', surf: 'carpet' },
    ],
    ceil: { tex: 'plaster', tile: 2.2, tint: [0.98, 0.92, 0.80], rough: [0.6, 0.35], bump: 0.7, flat: 0.8, grime: [0, 0.42, 0, 0.08] },
    mats: {
      oak: { tex: 'wood_dark', tile: 1.1, tint: [1.15, 0.86, 0.66], rough: [0.7, 0.06], bump: 0.6 }, trimwhite: { tex: 'plaster', tile: 2.6, tint: [1.0, 0.93, 0.80], rough: [0.5, 0.25], bump: 0.3, flat: 0.6 },
      brass: { tex: 'steel', tile: 0.8, tint: [1.0, 0.70, 0.30], metal: 0.95, rough: [0.45, 0.12], bump: 0.3, flat: 0.4 }, marble: { tex: 'marble', tile: 1.4, tint: [0.98, 0.94, 0.88], rough: [0.5, 0.08], bump: 0.5, bevel: 0.008 }, iron: { tex: 'steel', tile: 0.7, tint: [0.10, 0.095, 0.09], metal: 0.8, rough: [0.5, 0.35] },
      brick: { tex: 'block_wall', tile: 0.9, tint: [0.62, 0.34, 0.25], rough: [0.8, 0.2], bump: 1.4, surf: 'brick' }, soot: { tex: 'block_wall', tile: 0.7, tint: [0.10, 0.075, 0.06], rough: [0.6, 0.4], bump: 1.5 }, chimney: { tex: 'plaster', tile: 2.2, tint: [0.62, 0.42, 0.34], rough: [0.6, 0.35] },
      curtain: { tex: 'office_carpet', tile: 0.8, tint: [0.62, 0.13, 0.11], rough: [0.3, 0.66], bump: 0.5, matte: 0.55, flat: 0.55, twoSided: true }, rug: { tex: 'hotel_carpet', tile: 0.8, tint: [0.62, 0.5, 0.5], rough: [0.4, 0.6], surf: 'carpet' }, rug2: { tex: 'office_carpet', tile: 0.9, tint: [0.34, 0.24, 0.30], rough: [0.4, 0.6], surf: 'carpet' },
    },
    surf: { wall: 'plaster', floor: 'carpet', ceil: 'plaster' }, lamp: { power: 6, tint: TINT.warm }, fog: { p: [0.0062, 0, 40, 0.35], c: [1, 0.88, 0.70, 0] }, expo: [0.8, 8], grade: [1.02, 0.99, 0.95, 1.06], step: 'carpet',
    audio: { rt: [0.62, 0.46, 0.22], soft: 0.72, wet: 0.48, hum: 0.35, beds: [['air', 0.4], ['eerie1', 0.16]], far: ['far_knock', 'far_knock', 'creak'] },
  },
  warehouse: {
    id: 'warehouse', name: 'LEVEL 3', title: 'THE WAREHOUSE', cell: 1.2, nx: 52, nz: 48, height: 6.8, probeStep: 2, gen: 'warehouse', wip: true, inner: [0.24, 0.21, 0.17], core: [0.40, 0.38, 0.35],
    wall: { tex: 'concrete_wall', tile: 2.6, tint: [0.98, 0.83, 0.61], rough: [0.4, 0.5], bump: 0.9, matte: 0.1, grime: [0.62, 0.42, 0.7, 0.16], dado: { tex: 'concrete_wall', tile: 2.6, tint: [0.32, 0.082, 0.050], rough: [0.5, 0.28], bump: 0.8, h: 1.28, flat: true, bare: true } },
    base: { tex: 'concrete_rough', tile: 1.2, tint: [0.9, 0.85, 0.8], rough: [0.3, 0.65], h: 0.09, d: 0.02 },
    floor: { tex: 'concrete_floor', tile: 3.2, tint: [1.95, 1.62, 1.34], rough: [0.75, 0.06], bump: 0.7, flat: 0.8, grime: [0.64, 0.5, 0, 0.20], wet: 1, step: 'hard', surf: 'concrete', code: { fsurf: '{ vec2 q = vP.xz / 4.8, e = abs(fract(q) - 0.5) * 4.8; float g = 1.0 - smoothstep(0.004, 0.011, 2.4 - max(e.x, e.y)); alb *= 1.0 - 0.72 * g; rough = mix(rough, 0.85, g); float tr = texture(uMasks, vec2(vP.x / 7.3, vP.z / 2.1)).r; alb *= 1.0 - 0.30 * smoothstep(0.45, 0.8, tr); rough = mix(rough, 0.55, 0.5 * tr); }' } },
    floors: [
      { tex: 'terrazzo', tile: 1.2, tint: [0.62, 0.66, 0.66], rough: [0.35, 0.18], flat: 0.5, grime: [0.56, 0.5, 0, 0.14], wet: 1, step: 'wet', surf: 'concrete' },
      { tex: 'terrazzo', tile: 0.9, tint: [0.42, 0.47, 0.34], rough: [0.5, 0.18], flat: 0.45, grime: [0.7, 0.5, 0, 0.14], step: 'hard', surf: 'concrete', code: { fsurf: '{ vec2 q = vP.xz / 0.5, c = floor(q), e = abs(fract(q) - 0.5); float d = mod(c.x + c.y, 2.0); alb *= mix(0.80, 1.16, d) * (0.94 + 0.1 * hash12(c)); float g = smoothstep(0.494, 0.4985, max(e.x, e.y)); alb *= 1.0 - 0.5 * g; }' } },
      { tex: 'office_carpet', tile: 1.3, tint: [0.62, 0.50, 0.34], rough: [0.4, 0.6], bump: 1.0, grime: [0.7, 0.5, 0, 0.18], step: 'carpet', surf: 'carpet' },
      { tex: 'planks', tile: 1.1, tint: [2.3, 2.3, 2.2], rough: [0.6, 0.35], bump: 1.0, grime: [0.7, 0.6, 0, 0.2], step: 'wood', surf: 'wood' },
    ],
    ceil: { tex: 'corrugated', tile: 2.6, tint: [1.05, 0.52, 0.40], rough: [0.5, 0.4], bump: 1.3, grime: [0, 0.4, 0, 0.1] },
    mats: {
      steelwork: { tex: 'steel', tile: 1.1, tint: [0.115, 0.125, 0.13], metal: 0, rough: [0.4, 0.4], bump: 0.4, surf: 'metal' }, galv: { tex: 'steel', tile: 0.8, tint: [0.62, 0.64, 0.65], metal: 0.85, rough: [0.55, 0.25], bump: 0.5, flat: 0.5, surf: 'metal' }, duct: { tex: 'steel', tile: 1.0, tint: [0.60, 0.61, 0.61], metal: 0.9, rough: [0.6, 0.28], bump: 0.5 }, dark: { tex: 'steel', tile: 0.8, tint: [0.045, 0.045, 0.048], metal: 0, rough: [0.4, 0.4], bump: 0.3 },
      red: { tex: 'steel', tile: 0.9, tint: [0.33, 0.045, 0.025], metal: 0, rough: [0.4, 0.34], bump: 0.4 }, redpipe: { tex: 'steel', tile: 0.7, tint: [0.42, 0.045, 0.022], metal: 0, rough: [0.4, 0.30], bump: 0.3 }, brass: { tex: 'steel', tile: 0.8, tint: [1.0, 0.70, 0.30], metal: 0.95, rough: [0.45, 0.16], bump: 0.3, flat: 0.4 }, rubber: { tex: 'steel', tile: 0.6, tint: [0.022, 0.022, 0.023], metal: 0, rough: [0.2, 0.68], bump: 0.5, surf: 'rubber', bevel: 0.02 }, wire: { tex: 'steel', tile: 0.4, tint: [0.55, 0.56, 0.56], metal: 0.7, rough: [0.4, 0.35], bump: 0.1 },
      conc: { tex: 'concrete_rough', tile: 1.2, tint: [2.0, 1.9, 1.8], rough: [0.3, 0.65], bump: 1.0 }, panel: { tex: 'steel', tile: 1.4, tint: [0.66, 0.70, 0.71], metal: 0, rough: [0.35, 0.3], bump: 0.25, code: { fsurf: '{ float s = min(abs(fract(vP.x / 1.2) - 0.5), 9.0); alb *= 1.0 - 0.45 * smoothstep(0.494, 0.4985, s); }' } }, lowceil: { tex: 'ceil_tile', tile: 1.2, tint: [0.98, 0.95, 0.86], rough: [0.8, 0.2], flat: 0.55 },
      corr: { tex: 'corrugated', tile: 1.3, tint: [1.25, 0.66, 0.54], rough: [0.6, 0.3], bump: 1.4, metal: 0, surf: 'metal' }, ply: { tex: 'planks', tile: 0.9, tint: [3.4, 3.4, 3.0], rough: [0.6, 0.35], bump: 0.8, surf: 'wood' }, steelplate: { tex: 'steel', tile: 0.9, tint: [0.30, 0.31, 0.32], metal: 0.8, rough: [0.6, 0.3], bump: 0.8 },
      roller: { tex: 'steel', tile: 1.0, tint: [0.36, 0.37, 0.37], metal: 0.2, rough: [0.5, 0.35], bump: 0.4, surf: 'metal', code: { fsurf: '{ float k = vP.y / 0.105, f = fract(k), s = floor(k); nx.y += (f < 0.86 ? (f / 0.86 - 0.5) * 0.9 : -0.8); float g = smoothstep(0.90, 0.95, f); alb *= (0.92 + 0.14 * hash12(vec2(s, floor(vP.x)))) * (1.0 - 0.65 * g); ao *= 1.0 - 0.6 * g; }' } },
      haz: { tex: 'steel', tile: 0.9, tint: [0.70, 0.42, 0.02], metal: 0, rough: [0.4, 0.34], bump: 0.4, surf: 'metal', code: { fsurf: '{ float s = fract((vP.x + vP.z + vP.y) / 0.26), k = smoothstep(0.48, 0.50, s) * (1.0 - smoothstep(0.98, 1.0, s)); float w = smoothstep(0.62, 0.80, texture(uMasks, vec2(vP.x + vP.z, vP.y) * 1.3).r); alb = mix(alb, vec3(0.018), k); alb = mix(alb, vec3(0.20, 0.17, 0.14), 0.75 * w); rough = mix(rough, 0.7, w); }' } },
      line: { tex: 'concrete_floor', tile: 1.6, tint: [6.4, 4.0, 0.42], rough: [0.6, 0.25], bump: 0.5, bevel: 0, code: { fsurf: '{ float w = texture(uMasks, vP.xz / 1.7).r * 0.7 + texture(uMasks, vP.zx / 0.61).g * 0.5; w = smoothstep(0.42, 0.72, w); alb = mix(alb, vec3(0.17, 0.15, 0.12), 0.92 * w); rough = mix(rough, 0.4, w); }' } },
      pvc: { tex: 'plaster', tile: 1.4, tint: [0.50, 0.66, 0.68], rough: [0.15, 0.10], bump: 0.25, matte: 0.9, twoSided: true, code: { fsurf: '{ float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + fract(uTime * 7.13)), y = vP.y, d = texture(uMasks, vP.xy * vec2(0.9, 0.5) + vP.z).g; float o = 0.42 + 0.35 * smoothstep(0.75, 0.0, y) + 0.45 * d; if (n > o) discard; alb = mix(alb, vec3(0.16, 0.14, 0.11), sat(0.55 * smoothstep(0.6, 0.0, y) + 0.35 * d)); rough = mix(rough, 0.45, 0.6 * d); }' } },
    },
    lamp: { power: 10, tint: [1, 0.95, 0.80] }, fog: { p: [0.0055, 0, 60, 0.35], c: [1, 0.88, 0.70, 0] }, expo: [0.5, 3.4], grade: [1.015, 0.995, 0.965, 1.06], step: 'hard', surf: { floor: 'concrete' },
    audio: { rt: [2.2, 1.6, 0.7], soft: 0.2, wet: 0.62, hum: 0.7, beds: [['air', 0.5], ['vent', 0.18]], far: ['far_knock', 'mdoor', 'far_knock', 'creak'] },
  },

  office: {
    id: 'office', name: 'LEVEL 5', title: 'ABANDONED OFFICE', cell: 1.2, nx: 44, nz: 44, height: 2.8, probeStep: 2, gen: 'office',
    wall: { tex: 'plaster', tile: 2.4, tint: [0.80, 0.82, 0.78], rough: [0.2, 0.68], bump: 0.05, flat: 0.75, matte: 0.2, grime: [0.55, 0.26, 0.5, 0.10] },
    base: { tex: 'steel', tile: 0.9, tint: [0.075, 0.075, 0.08], rough: [0.3, 0.45], h: 0.1, d: 0.012 },
    floor: { tex: 'office_carpet', tile: 1.2, tint: [0.56, 0.64, 0.76], rough: [0.5, 0.5], bump: 1.1, flat: 0.8, grime: [0.66, 0.34, 0, 0.12], wet: 1, code: { fsurf: '{ vec2 q = vP.xz / 0.6, c = floor(q), e = abs(fract(q) - 0.5); float d = mod(c.x + c.y, 2.0), h = hash12(c + 3.7); alb *= 0.90 + 0.11 * d + 0.10 * h; float g = smoothstep(0.490, 0.497, max(e.x, e.y)); alb *= 1.0 - 0.35 * g; nx += vec2(d - 0.5, h - 0.5) * 0.03; }' } },
    floors: [
      { tex: 'terrazzo', tile: 0.75, tint: [0.80, 0.79, 0.72], rough: [0.5, 0.12], flat: 0.55, grime: [0.7, 0.45, 0, 0.12], step: 'hard', surf: 'concrete', code: { fsurf: '{ vec2 q = vP.xz / 0.6, e = abs(fract(q) - 0.5); float g = smoothstep(0.494, 0.4985, max(e.x, e.y)); alb *= (0.94 + 0.1 * hash12(floor(q))) * (1.0 - 0.55 * g); rough = mix(rough, 0.8, g); }' } },
      { tex: 'steel', tile: 1.2, tint: [0.36, 0.38, 0.40], rough: [0.4, 0.34], bump: 0.5, metal: 0, grime: [0.6, 0.4, 0, 0.12], step: 'metal', surf: 'metal', code: { fsurf: '{ vec2 q = vP.xz / 0.6, c = floor(q), e = abs(fract(q) - 0.5); float g = smoothstep(0.490, 0.496, max(e.x, e.y)), pr = step(0.72, hash12(c)); vec2 o = fract(q * 16.0) - 0.5; float ho = pr * (1.0 - smoothstep(0.20, 0.27, length(o))) * step(max(e.x, e.y), 0.45); alb *= (0.92 + 0.12 * hash12(c + 9.1)) * (1.0 - 0.8 * max(g, ho)); rough = mix(rough, 0.9, max(g, ho)); ao *= 1.0 - 0.6 * ho; }' } },
      { tex: 'office_carpet', tile: 1.3, tint: [0.28, 0.36, 0.52], rough: [0.4, 0.6], bump: 1.0, grime: [0.7, 0.5, 0, 0.16], step: 'carpet', surf: 'carpet' },
      { tex: 'tile_white', tile: 1.0, tint: [0.90, 0.92, 0.89], rough: [0.6, 0.06], grime: [0.8, 0.5, 0, 0.14], step: 'tile', surf: 'poolt' },
    ],
    ceil: { tex: 'ceil_tile', tile: 1.2, tint: [1.15, 1.22, 1.46], rough: [0.8, 0.2], flat: 0.55, grime: [0, 0.30, 0, 0.05], drop: 1 },
    mats: {
      alu: { tex: 'steel', tile: 0.9, tint: [0.72, 0.73, 0.74], metal: 0.9, rough: [0.45, 0.2], bump: 0.3, flat: 0.5 }, cloth: { tex: 'office_carpet', tile: 0.5, tint: [1.15, 1.38, 1.50], rough: [0.35, 0.62], bump: 0.6, matte: 0.5, surf: 'cloth', bevel: 0.008 }, grey: { tex: 'steel', tile: 1.2, tint: [0.34, 0.35, 0.36], metal: 0, rough: [0.4, 0.35], bump: 0.2, bevel: 0.005 },
      lam: { tex: 'plaster', tile: 2.4, tint: [0.54, 0.32, 0.17], rough: [0.3, 0.22], bump: 0.1, code: { fsurf: '{ vec3 g = abs(Ng); vec2 q = g.y > 0.6 ? vP.xz : g.x > 0.6 ? vP.zy : vP.xy; if (g.y <= 0.6) q = q.yx; float a = vnoise(vec2(q.x * 1.7, q.y * 34.0)), b = vnoise(vec2(q.x * 7.0 + 3.0, q.y * 150.0)), c = vnoise(vec2(q.x * 0.9, q.y * 7.0)); alb *= 0.62 + 0.42 * a + 0.20 * b + 0.22 * c; rough = mix(rough, 0.55, 0.3 * a); }' }, surf: 'wood', bevel: 0.004 }, white: { tex: 'plaster', tile: 2.4, tint: [0.95, 0.94, 0.90], rough: [0.4, 0.2], bump: 0.15, bevel: 0.006 }, dark: { tex: 'steel', tile: 0.8, tint: [0.07, 0.07, 0.075], metal: 0.3, rough: [0.5, 0.4], bump: 0.3 }, lift: { tex: 'steel', tile: 0.7, tint: [0.50, 0.51, 0.52], metal: 0.95, rough: [0.5, 0.26], bump: 0.4, flat: 0.4 },
      blind: { tex: 'plaster', tile: 1.0, tint: [0.84, 0.82, 0.74], rough: [0.4, 0.3], bump: 0.1, matte: 0.4 }, duct: { tex: 'steel', tile: 1.0, tint: [0.66, 0.67, 0.68], metal: 0.9, rough: [0.6, 0.28] }, cable: { tex: 'steel', tile: 0.5, tint: [0.05, 0.05, 0.055], metal: 0, rough: [0.4, 0.4], bump: 0.1 },
      tile: { tex: 'ceil_tile', tile: 1.2, tint: [1.0, 0.99, 0.93], rough: [0.8, 0.2], bevel: 0.003 }, rug: { tex: 'office_carpet', tile: 0.9, tint: [0.44, 0.15, 0.13], rough: [0.4, 0.6], surf: 'carpet' },
    },
    lamp: { power: 11, tint: [0.93, 1, 0.94] }, fog: { p: [0.0085, 0, 40, 0.35], c: [0.93, 1, 0.98, 0] }, expo: [0.55, 4.5], grade: [0.975, 1.0, 0.985, 1.06], step: 'carpet',
    audio: { rt: [0.44, 0.38, 0.2], soft: 0.8, wet: 0.36, hum: 0.9, beds: [['air', 0.45], ['vent', 0.22]], far: ['far_knock', 'creak', 'far_knock'] },
  },
};
for (const t of Object.values(THEMES)) { t.wallCol = avg(t.wall.tex, t.wall.tint); t.floorCol = avg(t.floor.tex, t.floor.tint); t.ceilCol = avg(t.ceil.tex, t.ceil.tint); for (const f of t.floors || []) if (f.code && f.code.fsurf && f.tex === 'marble') f.col = avg(f.tex, f.tint).map((c) => c * 0.52); }
