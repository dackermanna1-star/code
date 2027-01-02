/** Goodramgate, York, a June morning in 1396. Research: docs/research/york.md. */
import type { Stage, WorldModule } from '../../core/Stage.ts';
import { content } from './content.ts';
import { materials } from './mats.ts';
import { monkBar, cityWalls } from './bar.ts';
import { cityBehind, frontages, streets } from './street.ts';
import { minster } from './minster.ts';
import { ground } from './ground.ts';
import { couperHouse } from './couper.ts';
import { ladyRow } from './ladyrow.ts';
import { church } from './church.ts';
import { bedern } from './bedern.ts';
import { suburb } from './suburb.ts';

export const world: WorldModule = {
  content,
  config: {
    materials,
    spawn: { pos: [0, 0, 0], yaw: 137 * Math.PI / 180 },
    time: { lat: 53.96, dayOfYear: 167, hour: 8, daySpeed: 0.3, range: [5.6, 20.2] },
    weather: [['fair', 4], ['clear', 2], ['cloudy', 3], ['overcast', 1], ['drizzle', 0.7], ['rain', 0.4], ['mist', 0.5]], startWeather: 'fair',
    fog: { density: 0.0009, mist: 0.0035, mistTop: -0.5, mistFalloff: 0.5 },
    wind: [0.8, -0.35],
    volume: { min: [-152, -2.5, 14], size: [152, 16.5, 198], cell: 0.72, cellY: 0.68 },
    bounds: { min: [-170, -60], max: [70, 212] },
  },
  build(s: Stage) { const prof: Record<string, number[]> = (globalThis as any).__prof = {}; for (const [n, f] of Object.entries({ ground, streets, monkBar, cityWalls, frontages, couperHouse, ladyRow, church, bedern, suburb, minster, cityBehind })) { const t = performance.now(), a = s.b.tris; f(s); prof[n] = [Math.round(s.b.tris - a), Math.round(performance.now() - t)]; } },
};
export default world;
