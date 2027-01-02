import type { WorldConfig } from '../../core/Stage.ts';
import { houses, openSpaces } from './site.ts';
import { bbox, sd } from './geom.ts';
import { laneDist } from './terrain.ts';

const boxes = [...houses.filter(h => !['B58', 'B54', 'B67', 'B45'].includes(h.id)).map(h => h.poly), ...openSpaces.slice(0, 5).map(o => o.poly)].map(p => ({ p, b: bbox(p) }));
/** the excavated block, the lane beside it and the north slope down to the channel */
function inBounds(x: number, z: number) { for (const { p, b } of boxes) if (x > b[0] - 0.7 && x < b[2] + 0.7 && z > b[1] - 0.7 && z < b[3] + 0.7 && sd(x, z, p) < 0.7) return true; const d = laneDist(x, z); return d < (z > -40 ? 2.6 : z > -70 ? 2.6 + (-40 - z) * 0.35 : z > -160 ? 13 : 15); }

export const config: WorldConfig = {
  materials: {
    // house interiors: lime-rich white clay, smoothed by hand in arcs; buff preparation coats; trodden floors
    lime: { tex: 'plaster_fine', tint: '#f2e5d7', recolor: true, normal: 0.8, tile: 2.2, macro: 0.16, dirt: 0.16, rough: 0.95 }, buff: { tex: 'clay_smoothed', tint: '#cdbb98', recolor: true, normal: 0.5, tile: 1.4, macro: 0.3, dirt: 0.3 }, floor: { tex: 'packed_earth', tint: '#b3a78f', recolor: true, normal: 0.5, tile: 1.8, macro: 0.5, dirt: 0 },
    red: { tex: 'clay_smoothed', tint: '#8f3d2b', recolor: true, normal: 0.35, tile: 1.3, macro: 0.3, dirt: 0.15, rough: 0.9 },
    // earth building
    roof: { tex: 'packed_earth', tint: '#c2ab84', recolor: true, normal: 0.9, macro: 0.55, dirt: 0 }, render: { tex: 'mud_plaster', tint: '#a98f6b', recolor: true, tile: 1.6, macro: 0.6, dirt: 0.5 }, brick: { tex: 'mudbrick', tint: '#a48a68', recolor: true, macro: 0.55, dirt: 0.55, normal: 0.8 },
    rubble: { tex: 'mud_rough', tint: '#9c6a50', recolor: true, macro: 0.6, dirt: 0.2 }, oven: { tex: 'mud_plaster', tint: '#a9906c', recolor: true, tile: 1.1, macro: 0.5, dirt: 0.3 },
    // ground
    midden: { tex: 'mud_wet', tint: '#857762', recolor: true, macro: 0.5, dirt: 0 }, soil: { tex: 'packed_earth', tint: '#a8926d', recolor: true, tile: 2.4, macro: 0.4 }, steppe: { tex: 'steppe_grass', tint: '#b3a271', recolor: true, macro: 0.5 }, clay: { tex: 'mud_cracked', tint: '#aa9f86', recolor: true, tile: 2.6, macro: 0.4 }, ash: { tex: 'burnt_ground', tint: '#8d8780', recolor: true, tile: 0.9, macro: 0.5, dirt: 0 },
    // plant, hide, bone, stone
    wood: { tex: 'timber', tint: '#7d6549', recolor: true, tile: 0.7, dirt: 0.2 }, soot: { tex: 'timber', tint: '#3b322b', recolor: true, tile: 0.7, dirt: 0, macro: 0.5 }, reed: { tex: 'straw', tint: '#8f744a', recolor: true, dirt: 0.1 }, mat: { tex: 'linen', tint: '#b8955e', recolor: true, tile: 0.55, normal: 1.4, dirt: 0 }, cloth: { tex: 'linen', tint: '#cbb794', recolor: true, dirt: 0 }, hide: { tint: '#a8845c', rough: 0.92, macro: 0.7, dirt: 0 },
    bark: { tex: 'bark', tint: '#ffffff' }, grain: { tex: 'sand', tint: '#c3a663', recolor: true, tile: 0.35, normal: 1.6, dirt: 0 }, bone: { tex: 'plaster_fine', tint: '#cfc3a4', recolor: true, tile: 0.8, dirt: 0.1, rough: 0.9 }, horn: { tint: '#2d2620', rough: 0.5, dirt: 0 }, stone: { tex: 'plaster_fine', tint: '#8c7f78', recolor: true, tile: 0.5, normal: 2, dirt: 0 }, glass: { tint: '#0b0b0d', rough: 0.14, dirt: 0 }, pot: { tex: 'mud_plaster', tint: '#40352c', recolor: true, tile: 0.6, rough: 0.72, dirt: 0 }, ember: { tint: '#ff5a1c', rough: 1, glow: 2.2, dirt: 0 },
  },
  spawn: { pos: [-0.6, 0, -0.9], yaw: -2.5 },
  time: { lat: 37.668, dayOfYear: 166, hour: 9.6, daySpeed: 0.35, range: [6, 19] },
  weather: [['fair', 5], ['clear', 4], ['cloudy', 1]], startWeather: 'fair',
  fog: { density: 0.00032, falloff: 0.006, base: -13, mist: 0 },
  wind: [-0.7, 0.6], grade: { saturation: 1.14 },
  volume: { min: [-22, -4.4, -9], size: [42, 7.6, 46], cell: 0.26, cellY: 0.21, minIndoor: 0.075, bounce: 0.22 },
  bounds: { min: [-34, -172], max: [20, 40], inside: inBounds },
  dirt: '#8d7a5e',
};
