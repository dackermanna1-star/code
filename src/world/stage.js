// Development stage: plants and props lined up on an empty street for inspection (?stage=plants).
import { loadMaterials } from './materials.js';
import { InstLayer, tint } from '../render/layers.js';
import { Ground, paintMaps, yardPaint } from './ground.js';
import { loadFoliage, plantModel, TINT1, GrassLayer } from './foliage.js';
import * as PL from './plants.js';
import * as P from './street.js';
import { trs } from '../core/math.js';
import { loadProps } from './props.js';
import { loadCars } from './cars.js';
async function propStage(R, q) { // every movable prop on a flat stretch, fronts (+z) towards the camera side
  const mats = await loadMaterials(q, () => 0), maps = paintMaps({ ...q, tex: 512 }), yard = yardPaint({ ...q, tex: 512 }), G = new Ground(maps, yard, mats, q); G.build(); G.upload(); const { m } = await loadProps(q, mats), IL = new InstLayer(), T = []; let x = -56, row = 0; for (const [k, o] of Object.entries(m)) { const w = Math.max(0.5, o.dim ? o.dim[0] : 1.0) + 0.5, z = -1.5 + row * 0; x += w / 2; o.add(trs(x, P.heightAt(x, z), z, 0), TINT1, [1, 0, 0, 0.3]); IL.add(o); T.push([k, +x.toFixed(1)]); x += w / 2; } console.log(JSON.stringify(T)); R.layers.push(G, IL); return { bounds: [-205, -4, -110, 195, 30, 80], gi: null, probes: [], probeMap: { w: 1, h: 1, data: new Uint8Array(4), xf: [0, 0, 1, 1] }, spawn: { pos: [-60, 1.7, 2], yaw: 1.5, pitch: 0 } };
}
export async function stage(R, q) {
  if (q.stage === 'props') return propStage(R, q);
  if (q.stage === 'cars') { const mats = await loadMaterials(q, () => 0), maps = paintMaps({ ...q, tex: 512 }), yard = yardPaint({ ...q, tex: 512 }), G = new Ground(maps, yard, mats, q); G.build(); G.upload(); const cars = await loadCars(q), IL = new InstLayer(), T = []; let x = -130; for (const [k, m] of Object.entries(cars)) { m.add(trs(x, P.heightAt(x, 0), 0, 0), new Float32Array([0.62, 0.6, 0.56].map((v) => Math.sqrt(v)).concat(1)), [1, 0.1, 0.3, (x * 0.37) % 1 + 1]); IL.add(m); T.push([k, +x.toFixed(1)]); x += 3; } console.log(JSON.stringify(T)); R.layers.push(G, IL); return { bounds: [-205, -4, -110, 195, 30, 80], gi: null, probes: [], probeMap: { w: 1, h: 1, data: new Uint8Array(4), xf: [0, 0, 1, 1] }, spawn: { pos: [-60, 1.7, 2], yaw: 1.5, pitch: 0 } }; }
  const mats = await loadMaterials(q, () => 0), maps = paintMaps({ ...q, tex: 512 }), yard = yardPaint({ ...q, tex: 512 }), G = new Ground(maps, yard, mats, q); G.build(); G.upload(); const set = await loadFoliage(q), IL = new InstLayer(); const T = [];
  const put = (name, p, s, t, k = 1, o = {}) => { const m = plantModel(name, p, set, o); m.add(trs(s, P.heightAt(s, t), t, 0.4, k), TINT1, [1, o.sway ?? 0.35, 0, 0.3]); IL.add(m); T.push([name, s]); };
  let s = -120; for (const k of Object.keys(PL.SPECIES)) { put(k, PL.SPECIES[k](7), s, 0); s += 12; } put('queen', PL.queenPalm({ seed: 3, h: 9 }), s, 0); s += 10; put('fan', PL.fanPalm({ seed: 3, h: 12, skirt: 2 }), s, 0); s += 10;
  let x = -120; const sh = (n, p, o) => { put(n, p, x, 4.2, 1, o); x += 3; }; sh('hedge', PL.shrub({ seed: 1, shape: 'box', dim: [1.2, 1.1, 0.8], n: 170, size: 0.3, layers: ['box'], col: [0.045, 0.078, 0.022] })); sh('dome', PL.shrub({ seed: 2, shape: 'dome', dim: [1.6, 1.1, 1.6], n: 260, size: 0.34, layers: ['box'], col: [0.045, 0.078, 0.022] })); sh('cone', PL.shrub({ seed: 3, shape: 'cone', dim: [1.3, 7, 1.3], n: 460, size: 0.62, layers: ['cypress'], col: [0.022, 0.045, 0.016] }));
  sh('pink', PL.shrub({ seed: 4, shape: 'dome', dim: [2.2, 1.7, 2.2], n: 420, size: 0.42, layers: ['box'], col: [0.045, 0.075, 0.022], flower: 0.72, flayer: 'pink', fcol: [1.05, 1.05, 1.05] })); sh('boug', PL.shrub({ seed: 5, shape: 'dome', dim: [2.4, 2.0, 1.6], n: 420, size: 0.5, layers: ['ivy'], col: [0.05, 0.085, 0.022], flower: 0.7, flayer: 'boug', fcol: [1.05, 1.05, 1.05], up: 0.1 }));
  sh('carpet', PL.carpet({ seed: 6, n: 60, size: 0.42, h: 0.18, layer: 'ivy', col: [0.04, 0.078, 0.02] })); sh('agave', PL.agave({ seed: 7, s: 0.8, col: [0.17, 0.235, 0.2], edge: 0.35 })); sh('tuft', PL.tuft({ seed: 8, n: 9, h: 0.75, w: 0.7, col: [0.06, 0.09, 0.03] }));
  const GL = new GrassLayer(set, q); for (let i = 0; i < 26; i++) for (let j = 0; j < 14; j++) { const X = -90 + i * 0.56, Z = 1.2 + j * 0.56; GL.add(X, P.heightAt(X, Z), Z, 0, 0, [1, 1, 1]); } GL.bake(); void tint;
  R.layers.push(G, IL, GL); console.log(JSON.stringify(T)); return { bounds: [-205, -4, -110, 195, 30, 80], gi: null, probes: [], probeMap: { w: 1, h: 1, data: new Uint8Array(4), xf: [0, 0, 1, 1] }, spawn: { pos: [-60, 1.7, 2], yaw: 1.5, pitch: 0 } };
}
