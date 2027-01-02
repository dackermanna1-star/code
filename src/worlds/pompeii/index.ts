/**
 * Pompeii, Via dell'Abbondanza on an August morning of 79 CE, about two weeks before the eruption.
 * Evidence and dimensions: docs/research/pompeii.md. Layout: frame.ts (street coordinates), street.ts, lots.ts + fronts.ts.
 */
import type { WorldModule } from '../../core/Stage.ts';
import { content } from './content.ts';
import { Site, ROT, toStreet, toWorld, road } from './frame.ts';
import { buildStreet } from './street.ts';
import { plot } from './fronts.ts';
import { NORTH, SOUTH } from './lots.ts';
import { terrain, town } from './land.ts';
import { Gallery } from './art.ts';
import { Tools } from './tools.ts';
import { shops } from './shops.ts';
import { alleys } from './alleys.ts';
import { awnings, props, walls } from './walls.ts';
import { amandio, placidus, proculus, stephanus } from './south.ts';
import { asellina, bakery, flat } from './north.ts';

const at = (X: number, Y: number, Z: number): [number, number, number] => { const [x, z] = toWorld(X, Z); return [x, Y, z]; };
export const world: WorldModule = {
  content,
  config: {
    materials: {
      // stone and masonry
      lava: { tex: 'lava_worn', tint: '#68665f', recolor: true, tile: 1.5, macro: 0.3, dirt: 0.1 }, tuff: { tex: 'tuff', tint: '#a79e8c', recolor: true, tile: 1.6, macro: 0.3 }, rubble: { tex: 'opus_incertum', tint: '#e8dcc6', tile: 1.9 }, brick: { tex: 'brick', tint: '#e6b89a', tile: 1.3 }, marble: { tex: 'plaster_fine', tint: '#ddd5c6', recolor: true, tile: 1.3, rough: 0.5, normal: 0.25, macro: 0.3, dirt: 0.15 },
      // plaster and floors
      wall: { tex: 'plaster_aged', tint: '#ffffff', recolor: true, tile: 2.2, macro: 0.35, dirt: 0.75, normal: 0.8 }, fresco: { tex: 'plaster_fine', tint: '#ffffff', recolor: true, tile: 2.4, rough: 0.8, macro: 0.15, dirt: 0.15 }, stucco: { tex: 'plaster_fine', tint: '#ece5d6', recolor: true, tile: 2, macro: 0.2, dirt: 0.25 },
      cocci: { tex: 'cocciopesto', tint: '#a07c6b', recolor: true, tile: 1.6, macro: 0.3, dirt: 0.1 }, lavapesta: { tex: 'cocciopesto', tint: '#45413e', recolor: true, tile: 1.6, macro: 0.25, dirt: 0.1 }, earth: { tex: 'packed_earth', tint: '#a0917c', recolor: true, tile: 2, dirt: 0.1 }, soil: { tex: 'peat_soil', tint: '#5d4e40', recolor: true, tile: 1.7, dirt: 0 }, tile: { tex: 'plaster_aged', tint: '#a8734f', recolor: true, tile: 1.4, macro: 0.5, dirt: 0 },
      // wood, cloth, metal, small things
      wood: { tex: 'wood_old', tint: '#8a6a4c', recolor: true }, planks: { tex: 'wood_old', tint: '#9a8166', recolor: true }, timber: { tex: 'timber', tint: '#a58e74', recolor: true }, cloth: { tex: 'linen', tint: '#ffffff', recolor: true, tile: 0.6, dirt: 0.1 }, wicker: { tex: 'straw', tint: '#b08a5f', recolor: true, tile: 0.5 }, bark: { tex: 'bark' },
      bronze: { tint: '#a8763a', metal: 1, rough: 0.38 }, iron: { tint: '#3b3836', metal: 0.7, rough: 0.6 }, pipe: { tint: '#85898c', metal: 0.5, rough: 0.55 }, glass: { tint: '#7fb0a6', rough: 0.12 }, matte: { tint: '#ffffff', rough: 0.85 }, pot: { tex: 'plaster_fine', tint: '#ffffff', recolor: true, tile: 0.8, rough: 1, dirt: 0.1 }, glaze: { tint: '#ffffff', rough: 0.3 }, ember: { tint: '#ff6a24', rough: 0.9, glow: 2.2 }, jet: { tint: '#e8f2f4', rough: 0.05 }, grass: { tex: 'grass_ground', tint: '#8c8f52', recolor: true, tile: 2.2 }, rock: { tex: 'tuff', tint: '#a9a092', recolor: true, tile: 9, macro: 0.5 },
    },
    spawn: { pos: at(-7, road(-7) - 0.02, 0), yaw: -59 * Math.PI / 180 },
    time: { lat: 40.75, dayOfYear: 222, hour: 9.5, daySpeed: 0.3, range: [5.4, 21] },
    weather: [['clear', 5], ['fair', 4], ['cloudy', 1]], startWeather: 'clear', fog: { density: 0.00017, falloff: 0.002, base: -20 }, wind: [0.5, -0.4],
    volume: { min: [-58, -2.6, -72], size: [164, 12.4, 146], cell: 0.62, cellY: 0.8, bounce: 1, directions: 10 },
    bounds: { min: [-420, -140], max: [150, 420], inside: (x, z) => { const [X, Z] = toStreet(x, z); return X > -62.5 && X < 125.5 && Z > -30 && Z < 55; } },
    sounds: [],
  },
  async build(s) {
    const t = new Site(s); s.setTerrain(terrain); const b = s.b; let t0 = performance.now(), n0 = 0; const mark = (k: string) => { console.log(k, Math.round(performance.now() - t0) + 'ms', b.tris - n0); t0 = performance.now(); n0 = b.tris; };
    b.at({ ry: ROT }, () => {
      mark('0'); buildStreet(t); mark('street'); b.set({ ev: 'C' }); const g = new Gallery(t.paint), o = new Tools(t); for (const l of [...SOUTH, ...NORTH]) plot(t, l); mark('fronts');
      proculus(t, g, o); mark('proculus'); amandio(t, g, o); mark('amandio'); placidus(t, g, o); mark('placidus'); stephanus(t, g, o); mark('stephanus'); bakery(t, g, o); mark('bakery'); flat(t, g, o); mark('flat'); asellina(t, g, o); mark('asellina'); shops(t, g, o); mark('shops'); alleys(t, o); mark('alleys'); walls(t, g, o); mark('walls'); awnings(t); props(t, o); mark('props');
      town(t, [[-36.5, -23, 3, 37.3], [3, 28.5, 3, 54], [69, 80.7, 3, 36.6], [63.4, 81, -27.2, -2], [46.4, 63.6, -11.2, -2]]); mark('town');
    });
    (globalThis as any).__atlas = (t.paint as any).cv; (globalThis as any).__g = new Gallery(t.paint);
    console.log('atlas', JSON.stringify(t.paint.finish()), 'tris', b.tris); const B = (b as any).buckets as Map<string, any>; const by: Record<string, number[]> = {}; for (const [k, v] of B) { const q = k.split('|')[1]; (by[q] ??= [0, 0]); by[q][0]++; by[q][1] += v.m / 3; } console.log(JSON.stringify(by));
  },
};
export default world;
