/** Hell Creek, Montana, latest Cretaceous, about 66.1 million years ago. Plan, evidence and sources: docs/research/hellcreek.md */
import * as THREE from 'three';
import type { WorldModule } from '../../core/Stage.ts';
import { content } from './content.ts';
import { buildDeadwood } from './deadwood.ts';
import { buildGround } from './ground.ts';
import { buildRemains } from './remains.ts';
import { height, walkable } from './site.ts';
import { buildLife, INTRO, SOUNDS } from './life.ts';
import { buildPlants } from './plants.ts';
import { buildWater } from './water.ts';

export const world: WorldModule = {
  content,
  config: {
    materials: {
      // ground
      litter: { tex: 'litter_brown', tile: 1.9, tint: '#735a43', recolor: true, rough: 0.95 }, humus: { tex: 'forest_floor', tile: 2.35, tint: '#4d3c2d', recolor: true, rough: 0.9 }, needles: { tex: 'litter_needle', tile: 2, tint: '#a88468' },
      mud: { tex: 'mud_wet', tile: 1.3, tint: '#f2e8d6', rough: 0.8 }, cracked: { tex: 'dirt', tile: 2.3, tint: '#d8d0c0', normal: 1.3 }, sand: { tex: 'sand', tile: 2.4, tint: '#a69b7e', recolor: true, normal: 0.55 }, ripple: { tex: 'sand_ripple', tile: 6, tint: '#8d8268', recolor: true, normal: 1.25 }, bank: { tex: 'mud_rough', tile: 2.2, tint: '#cfc8ba' },
      canopy: { tex: 'litter_brown', tile: 26, tint: '#4c6136', recolor: true, normal: 1.6, rough: 1 },
      // bark and dead wood
      conifer: { tex: 'bark_metasequoia', grain: 'v', tile: 1.5 }, plane: { tex: 'bark_plane', grain: 'v', tint: '#c3b797', recolor: true }, bark: { tex: 'bark', tint: '#6b5f50', recolor: true }, palm: { tex: 'bark_palm', grain: 'v', tile: 1.3, tint: '#d9cdb8' },
      drift: { tex: 'timber', tint: '#a89c88', recolor: true }, rotten: { tex: 'bark', tint: '#6b503a', recolor: true },
      // bodies and shells
      bone: { tex: 'plaster_fine', tint: '#c9ad8b', recolor: true, tile: 0.9, rough: 0.8 }, hide: { tex: 'leather', tint: '#43302a', recolor: true, tile: 0.45, rough: 0.88, normal: 1.6 }, shell: { tint: '#d8cdb4', rough: 0.5 }, stalk: { tint: '#7f9150', rough: 0.7 }, hoof: { tint: '#2f2720', rough: 0.55 }, resin: { tint: '#b8701c', rough: 0.12 }, clay: { tex: 'mud_rough', tint: '#8f9486', recolor: true, tile: 1.6 },
    },
    spawn: { pos: [0, 0, 1.5], yaw: 0.02 },
    time: { lat: 53, dayOfYear: 148, hour: 8.2, daySpeed: 0.35, range: [5.2, 19.8] },
    atmosphere: { mie: 3.4, ground: '#39402a' },
    weather: [['fair', 5], ['clear', 2], ['mist', 1.6], ['cloudy', 2], ['overcast', 0.8], ['rain', 0.8], ['drizzle', 0.5]], startWeather: 'mist',
    fog: { density: 0.0012, falloff: 0.02, base: -3, mist: 0.0032, mistTop: -1.2, mistFalloff: 0.42, tint: '#fff0df' },
    wind: [0.94, 0.2],
    volume: { min: [-110, -6, -100], size: [270, 30, 206], cell: 1.15, cellY: 1.25, minIndoor: 0.05, bounce: 0.45 },
    bounds: { min: [-98, -88], max: [150, 74], inside: walkable },
    dirt: '#4a3d2e', sounds: SOUNDS, intro: INTRO, veil: '#dfe3d8',
  },
  async build(s) {
    // own ground mesh (ground.ts); the stage only needs to know the heights
    s.terrain = { height, group: new THREE.Group(), dispose() {} } as any; s.phys.height = height;
    const t0 = performance.now(); const g = buildGround(s); const t1 = performance.now(); buildWater(s); const t2 = performance.now(); const pl = buildPlants(s); buildDeadwood(s); buildRemains(s); buildLife(s);
    console.warn(`[hellcreek] ground ${Math.round(t1 - t0)} ms, ${Math.round(g.tris / 1000)} k tris, water ${Math.round(t2 - t1)} ms, plants ${Math.round(performance.now() - t2)} ms, ${Math.round(pl.grove.tris / 1000)} k far tris, ${pl.trees.length} trees`);
  },
};
export default world;
