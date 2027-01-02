/** Akhetaten (Tell el-Amarna), c. 1340 BCE. Research, sources and every measurement: docs/research/amarna.md. */
import type { WorldModule, Stage } from '../../core/Stage.ts';
import { content } from './content.ts';
import { materials } from './mats.ts';
import { height, paint, tint, inside, T, E, toT, toE, TR } from './site.ts';
import { temple } from './temple.ts';
import { villa } from './villa.ts';
import { estate } from './estate.ts';
import { shrineGarden, neighbours, palace, cliffs, TREES, BEDS, CELL } from './surround.ts';
import { riverfront } from './river.ts';
import { plants } from './plants.ts';
import { people } from './people.ts';
import { cloths } from './cloth.ts';

const V = (fr: typeof T, a: number, y: number, b: number): [number, number, number] => { const [x, z] = fr(a, b); return [x, y, z]; };
/** painted panels and the two busts are single meshes: draw them only where they can be read */
let small: { m: any; r: number; x: number; z: number }[] = [], tick = 0;
function cullSmall(s: Stage) { if (tick++ % 12) return; if (!small.length) s.scene.traverse((o: any) => { if (o.isMesh && !o.isInstancedMesh && o.material?.isMeshStandardMaterial && o.geometry.boundingSphere && !/^(chunk|terrain)/.test(o.name)) { o.geometry.computeBoundingSphere(); const p = o.geometry.boundingSphere.center.clone().applyMatrix4(o.matrixWorld); small.push({ m: o, r: 16 + 20 * o.geometry.boundingSphere.radius, x: p.x, z: p.z }); } }); for (const q of small) q.m.visible = Math.hypot(q.x - s.player.x, q.z - s.player.z) < q.r; }
export const world: WorldModule = {
  content,
  config: {
    materials, spawn: { pos: [0, 0, 0], yaw: -60 * Math.PI / 180 }, time: { lat: 27.645, dayOfYear: 298, hour: 15.25, daySpeed: .3, range: [6.5, 17.25] }, weather: [['clear', 6], ['fair', 2], ['dust', .35]], startWeather: 'clear', fog: { density: .00016, falloff: .0025 }, wind: [-.2, .98], atmosphere: { ground: '#c0aa88' }, dirt: '#85735a', grade: { saturation: 1.14, temperature: .06 },
    volume: { min: [28, -3.6, 24], size: [92, 9.6, 104], cell: .62, cellY: .3, minIndoor: .045, bounce: .5 },
    bounds: { min: [-110, -130], max: [150, 170], inside }, veil: '#e6d3ae',
    sounds: [
      { kind: 'wind', gain: .32 }, { kind: 'wind', at: V(T, 1, 14, -14), range: 45, gain: .35 }, { kind: 'river', at: V(T, -106, -2, 8), range: 60, gain: .4 }, { kind: 'creak', at: V(T, -106, -1, 9), range: 26, gain: .4, every: [5, 12] }, { kind: 'creak', at: V(T, -98.6, 0, 45), range: 24, gain: .4, every: [7, 11] }, { kind: 'water', at: V(T, -98.4, -1, 45.6), range: 15, gain: .3 },
      { kind: 'chisel', at: V(E, 41, .6, 24.7), range: 42, gain: .55, hours: [7.5, 17.2] }, { kind: 'chisel', at: V(E, 40.4, .6, 27.8), range: 36, gain: .4, hours: [8, 17] }, { kind: 'grind', at: V(E, 6.6, .6, 51.7), range: 16, gain: .45 }, { kind: 'loom', at: V(E, 24.3, 1, 55.5), range: 12, gain: .35, hours: [8, 17] }, { kind: 'fire', at: V(E, 2.2, .6, 51.6), range: 11, gain: .4 },
      { kind: 'doves', at: V(E, 15.5, 3.6, 33), range: 30, gain: .35, every: [6, 16] }, { kind: 'sparrows', at: V(E, 18, 3, 5), range: 30, gain: .3 }, { kind: 'murmur', at: V(E, 18, 1.4, 60), range: 34, gain: .22 }, { kind: 'murmur', at: V(T, -90, 1, 10), range: 32, gain: .2 }, { kind: 'donkey', at: V(T, -12.5, 1, 58.5), range: 70, gain: .3, every: [50, 120] }, { kind: 'goats', at: V(E, 34.5, .6, 62.3), range: 30, gain: .3, every: [14, 32] }, { kind: 'pigs', at: V(E, -9.5, .5, 60.5), range: 16, gain: .3, every: [10, 24] }, { kind: 'flies', at: V(E, 26, .2, 44.3), range: 6, gain: .25 }, { kind: 'dog', at: V(E, -19, 1, 90), range: 140, gain: .2, every: [40, 110], hours: [5, 8] }, { kind: 'frogs', at: V(T, -106, -2, -10), range: 60, gain: .3, hours: [17, 20] }, { kind: 'leaves', at: V(T, -81, 8, -40), range: 45, gain: .3 },
    ],
    intro: [{ from: [-52, 9, 32], to: [-34, 7.5, 24], look: [45, 6, -35], look2: [60, 5, -30], t: 6 }, { from: V(E, 4, 15, -16), to: V(E, 11, 11, -9), look: V(E, 19, 1, 30), look2: V(E, 21, 1, 26), t: 6 }, { from: [-9, 3.4, 7], to: [0, 1.66, 0], look: [44, 5, -26], look2: [44, 4, -26], t: 5 }],
  },
  /** the mirror pass is only worth its cost at the river; elsewhere the water reflects the sky */
  update(s) { const w = s.waters[0], m = s.mirrors[0]?.m; if (!s.player) return; cullSmall(s); if (!w || !m) return; const near = toT(s.player.x, s.player.z)[0] < -48; m.every = near ? 2 : 1e9; const want = near && m.enabled ? m : null; if (w.mirror !== want) w.useMirror(want); },
  async build(s) {
    s.defaultSurface = 'sand'; s.setTerrain({ height, layers: ['street', 'sand', 'gravel', 'silt'], paint, tint, center: [15, 15], rings: [[96, 1], [400, 5], [5600, 130]], evidence: 'C' });
    small = []; tick = 0; TREES.length = 0; BEDS.length = 0; s.b.cell = CELL;
    const log: string[] = []; const run = (n: string, f: () => void) => { const t = performance.now(), k = s.b.tris; f(); log.push(`${n} ${s.b.tris - k} tris ${Math.round(performance.now() - t)} ms`); };
    run('temple', () => temple(s)); run('villa', () => villa(s)); run('estate', () => estate(s)); run('garden', () => shrineGarden(s)); run('houses', () => neighbours(s)); run('palace', () => palace(s)); run('river', () => riverfront(s)); run('cliffs', () => cliffs(s)); run('cloth', () => cloths(s)); run('plants', () => plants(s));
    // footsteps
    s.footing('mud', (x, y, z) => { const [u] = toT(x, z); return u < -84; }); s.footing('dirt', (x, y, z) => { const [a, b] = toE(x, z); return a > -5 && a < 44 && b > 0 && b < 59; }); s.footing('dirt', (x, y, z) => { const [u, v] = toT(x, z); return u > 0 && u < 74 && Math.abs(v) < 52; }); s.footing('wood', (x, y, z) => { const [u, v] = toT(x, z); return u < -92 && v > 5.5 && v < 10.5 && y > -1.3; }); s.footing('stone', (x, y, z) => { const [a, b] = toE(x, z); return a > -46 && a < -37 && b > -1 && b < 4.6 && y > .3; });
    await people(s);
    if ((import.meta as any).env?.DEV) { (window as any).__amarna = log.join('\n') + `\ntotal ${s.b.tris} plants ${Math.round(s.plants.tris)}`; } void TR;
  },
};
export default world;
