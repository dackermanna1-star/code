/** Joggins, Nova Scotia, c. 318 million years ago. Plan and sources: docs/research/carboniferous.md */
import type { WorldModule } from '../../core/Stage.ts';
import { content } from './content.ts';
import { G, GRID, paint, tint, walkable } from './site.ts';
import { BarkKit } from './bark.ts';
import { leafAtlas } from './atlas.ts';
import { makeSpecies } from './plants.ts';
import { Foliage } from './foliage.ts';
import { buildBands, buildForest, buildLitter } from './forest.ts';
import { buildFeatures } from './features.ts';
import { buildGround } from './ground.ts';
import { buildLife } from './life.ts';
import { buildWater } from './water.ts';

export const world: WorldModule = {
  content,
  config: {
    materials: {
      peat: { tex: 'peat_soil', tile: 1.7, rough: 0.8, tint: '#868d90' }, sand: { tex: 'sand_damp', tile: 1.9 }, clay: { tex: 'clay_red', tile: 1.5 }, mud: { tex: 'mud_dark', tile: 1.3, rough: 1.15, normal: 0.7, tint: '#c6c8ca' },
      limb: { tex: 'bark', tint: '#64613f', recolor: true, tile: 0.6, dirt: 0 }, fibre: { tex: 'bark_cedar', tint: '#5e4c36', recolor: true, tile: 0.7, dirt: 0.2 }, cedar: { tex: 'bark_cedar', tint: '#6a5844', recolor: true, tile: 0.9, dirt: 0.3 }, stalk: { tint: '#7d7a45', rough: 0.7, dirt: 0 }, plain: { tint: '#ffffff', rough: 0.72, dirt: 0 },
    },
    spawn: { pos: [0, 0, 0], yaw: -Math.PI / 2 },
    time: { lat: -8, dayOfYear: 313, hour: 8.2, daySpeed: 0.35, range: [6.2, 17.8] },
    atmosphere: { mie: 2.2, ground: '#3b3524' },
    weather: [['fair', 5], ['mist', 1.4], ['cloudy', 2], ['clear', 1.6], ['overcast', 1], ['rain', 1.2], ['drizzle', 0.5]], startWeather: 'mist',
    fog: { density: 0.0017, falloff: 0.02, base: 0, mist: 0.013, mistTop: 0.3, mistFalloff: 0.55, tint: '#ffeedb' },
    wind: [0.9, -0.3],
    grade: { saturation: 1.3, contrast: 1.38, exposure: 0.92 },
    volume: { min: [-38, -1, -96], size: [150, 27, 186], cell: 1, cellY: 1.1, minIndoor: 0.05, bounce: 0.45 },
    bounds: { min: [-36, -93], max: [107, 83], inside: walkable },
    // no birds, frogs or insect song: none existed yet, or none had sound organs
    sounds: [
      { kind: 'wind', gain: 0.32 }, { kind: 'leaves', at: [44, 12, -20], range: 75, gain: 0.3 }, { kind: 'leaves', at: [84, 9, 66], range: 40, gain: 0.34 },
      { kind: 'river', at: [-12, 0, 35], range: 30, gain: 0.34 }, { kind: 'water', at: [-15, 0, -4], range: 26, gain: 0.28 }, { kind: 'water', at: [-12, 0, -34], range: 24, gain: 0.26 }, { kind: 'waves', at: [38, 0, -86], range: 48, gain: 0.2 }, { kind: 'waves', at: [-4, 0, -98], range: 44, gain: 0.16 },
      { kind: 'dripping', at: [30, 2, -12], range: 26, gain: 0.34, hours: [5, 11] }, { kind: 'dripping', at: [56, 2, -14], range: 26, gain: 0.34, hours: [5, 11] }, { kind: 'dripping', at: [34, 2, -44], range: 24, gain: 0.3, hours: [5, 11] }, { kind: 'dripping', at: [12, -0.5, 44], range: 7, gain: 0.3 },
      { kind: 'creak', at: [15, 3, 42], range: 34, gain: 0.26, every: [70, 210] }, { kind: 'creak', at: [66, 4, 26], range: 34, gain: 0.24, every: [90, 260] }, { kind: 'creak', at: [50, 8, -24], range: 40, gain: 0.2, every: [110, 300] },
    ],
    intro: [
      { from: [-19, 5.6, 32], to: [-20.5, 4.6, 12], look: [-22, 6.5, -30], look2: [-16, 5.5, -40], t: 6.5 },
      { from: [33, 2.1, -24.5], to: [31.2, 1.5, -26.6], look: [38, 7.5, -40], look2: [38.5, 4.2, -38], t: 6 },
      { from: [-6.5, 4.4, 1.6], to: [-0.6, 3.25, 0.05], look: [30, 8, -3], look2: [30, 5.2, 0], t: 5.5 },
    ],
  },
  build(s) {
    const t0 = performance.now(), lap = (n: string) => console.info('[joggins]', n, Math.round(performance.now() - t0), 'ms');
    s.setTerrain({ height: G, layers: ['peat', 'sand', 'clay', 'mud'], paint, tint, center: [GRID.cx, GRID.cz], rings: [[GRID.R, GRID.st], [320, 5], [1600, 40]], evidence: 'B' }); s.terrain.group.children.forEach(o => { o.castShadow = false; }); const ground = buildGround(s); lap('terrain');
    buildWater(s); lap('water');
    const map = leafAtlas(); lap('atlas'); const species = makeSpecies(s.mats, map); lap('species');
    const bark = new BarkKit(s); lap('bark'); const leaves = new Foliage(s, map); buildForest(s, bark, leaves, species); lap('forest'); buildLife(s, buildFeatures(s, bark, leaves, species.crown[0])); lap('features');
    const litter = buildLitter(s), band = buildBands(s); lap('litter');
    const barkUpdate = bark.finish(), leafUpdate = leaves.finish(); lap('merge'); console.info('[joggins] bark tris', bark.tris, 'leaf tris', leaves.tris.join(' '));
    s.mirrors[0].hide.push(litter.group, ground.group, ...leaves.covers); void band;
    // level of detail needs the camera, which only the plant system receives
    const pu = s.plants.update.bind(s.plants); s.plants.update = p => { pu(p); barkUpdate(p); leafUpdate(p); litter.update(p); ground.update(p); };
  },
};
export default world;
