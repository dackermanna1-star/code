/**
 * Çatalhöyük East Mound, c. 6500 BCE (Hodder Level North G). Measured plans: site.ts; evidence and reasoning: docs/research/catalhoyuk.md.
 * The visitor arrives on the roof of Building 1 and moves the way the residents did: over the roofs and down the ladders.
 */
import type { Stage, WorldModule } from '../../core/Stage.ts';
import { content } from './content.ts';
import { config } from './config.ts';
import { buildSkyline, buildTerrain } from './terrain.ts';
import { buildBlock, buildInfill, planInfill } from './houses.ts';
import { buildInteriors } from './interiors.ts';
import { makeKit } from './objects.ts';
import { buildOutdoors } from './outdoor.ts';
import { buildPlants } from './plants.ts';
import { buildPeople } from './people.ts';
import { buildFooting, buildPoints, intro, sounds } from './life.ts';

export const world: WorldModule = {
  content, config: { ...config, sounds, intro },
  async build(s: Stage) {
    const log: string[] = [], step = (n: string, f: () => void) => { const t = performance.now(), k = s.b.tris; f(); log.push(`${n} ${(s.b.tris - k) / 1000 | 0}k ${performance.now() - t | 0}ms`); };
    step('terrain', () => { buildTerrain(s); buildSkyline(s); }); step('block', () => buildBlock(s)); const infill = planInfill(); step('infill', () => buildInfill(s, infill)); const kit = makeKit(s.b); step('rooms', () => buildInteriors(s, kit)); step('outdoor', () => buildOutdoors(s, kit)); step('plants', () => buildPlants(s, infill)); buildPoints(s); buildFooting(s); await buildPeople(s); console.warn('[catal] ' + log.join(' | '));
  },
};
export default world;
