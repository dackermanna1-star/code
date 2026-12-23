// World assembly.
import { loadMaterials, M } from './materials.js';
import { StaticLayer, InstLayer } from '../render/layers.js';
import { Ground, paintMaps, yardPaint } from './ground.js';
import * as P from './street.js';
import { Site } from './site.js';
import { makeHouse } from './types.js';
import { TileLayer } from './tiles.js';
import { Voxels } from './voxel.js';
import { sat } from '../core/math.js';
import { loadCars, placeCars } from './cars.js';
import { stage } from './stage.js';
import { loadFoliage } from './foliage.js';
import { Planter } from './flora.js';
import { Yard, dressLot, parkways, embankment } from './dress.js';
import { Rng } from '../core/rand.js';
import { loadProps, Clutter } from './props.js';
import { land, neighbours } from './backdrop.js';
import { LifeLayer } from './life.js';
export async function build(R, q, say) {
  if (q.stage) return stage(R, q);
  const T = [performance.now()], lap = (n) => { const t = performance.now(); console.log(n, (t - T[0]) | 0); T[0] = t; };
  const mats = await loadMaterials(q, () => 0); lap('materials'); const maps = paintMaps(q); lap('paint'); const yard = yardPaint(q); const G = new Ground(maps, yard, mats, q); G.build(); lap('ground');
  const site = new Site(), SL = new StaticLayer(mats.std), TL = new TileLayer(mats.std); const houses = []; let nt = 0; for (const L of P.lots) { const H = makeHouse(L, site), m = H.finish(); nt += m.ni / 3; H.main = m; SL.add(m, { detailDist: 38 }); TL.add(H); houses.push(H); } lap('houses ' + (nt | 0) + ' tris, tiles ' + TL.roofs.reduce((a, r) => a + r.sets.reduce((b, q) => b + (q[0]?.n || 0), 0), 0));
  const IL = new InstLayer(), cars = await loadCars(q); lap('cars load'); const parked = placeCars(cars, site); lap('cars ' + parked.length);
  const lset = await loadFoliage(q); lap('foliage textures'); const props = await loadProps(q, mats); lap('props'); const PLT = new Planter(site, yard, maps, q), X = { ground: G, yard: new Yard(yard), site, plants: PLT, r: new Rng(99) }; const CL = new Clutter({ props, site, houses, cars: parked, plants: PLT, yard: X.yard, q }); P.lots.forEach((L, i) => { const { fences: F } = dressLot(L, houses[i], X), m = F.done(); if (m) SL.add(m, { detailDist: 24 }); }); CL.fixtures(); parkways(X); for (const m of embankment(X)) SL.add(m, { detailDist: 24 }); CL.lots(); land(G, SL); const nb = neighbours({ SL, plants: PLT, models: cars }); lap('backdrop ' + nb.houses + ' tris, cars ' + nb.cars); for (const m of Object.values(cars)) if (m.n) IL.add(m); const C = CL.done(); R.lights = [...houses.flatMap((H) => H.lights), ...C.lamps]; G.upload(); lap('dressing, weeds ' + CL.nWeeds);
  // ---- voxel world for global illumination
  const sp = q.giSp, bx = q.giBox ? q.giBox.split(',').map(Number) : [-164, -100, 176, 64], VX = new Voxels([bx[0], -3, bx[1]], [Math.ceil((bx[2] - bx[0]) / sp), Math.ceil(20 / sp), Math.ceil((bx[3] - bx[1]) / sp)], sp);
  VX.ground((x, z) => { const [s, t] = P.toST(x, z), a = Math.abs(t), side = t >= 0 ? 1 : -1; if (a < P.HW - 0.6 || (Math.abs(x) < P.HW && a > 9)) return [0.17, 0.165, 0.16]; const e = P.edges(s, side); if (a < P.HW + 0.2 || (a > e[0] && a < e[1])) return [0.4, 0.365, 0.31]; return [0.085, 0.105, 0.035]; }); for (const H of houses) VX.house(H); const VL = new InstLayer(), nk = PLT.build(lset, VL, VX); lap('plants ' + PLT.list.length + ' of ' + nk + ' kinds'); const nl = PLT.leaves(lset, VL), GL = PLT.grass(lset, [[-172, -26, 215, 40], [-32, -76, 32, 76], [40, -80, 215, 30]], G); lap('litter ' + nl + ' grass ' + PLT.nGrass); R.layers.push(G, C.decals, SL, TL, IL, C.items, C.signs, C.wires, GL, VL, new LifeLayer({ plants: PLT, sprays: CL.sprays.filter((s, i) => i % 2 === 0).slice(0, 2) })); lap('voxels');
  console.log('sprays ' + JSON.stringify(CL.sprays.map((a) => a.map((v) => +v.toFixed(1)))) + ' jac ' + PLT.list.filter((p) => p.kind === 'jacaranda' && Math.abs(p.z) < 9).map((p) => [p.x | 0, p.z | 0]).join(' '));
  // ---- reflection probes down the middle of the street
  const probes = [], map = { w: 256, h: 64, data: new Uint8Array(256 * 64 * 4), xf: [-170, -70, 1 / 330, 1 / 110] }; { let st = 13.5; for (let s = -150; s <= 152; s += st) { const [x, z] = P.toWorld(s, 0); probes.push([x, P.elev(s) + 1.75, z, P.elev(s) - 0.05]); } for (let j = 0; j < 64; j++) for (let i = 0; i < 256; i++) { const x = -170 + ((i + 0.5) / 256) * 330, z = -70 + ((j + 0.5) / 64) * 110, d = probes.map((p, k) => [Math.hypot(p[0] - x, p[2] - z), k]).sort((a, b) => a[0] - b[0]), w = sat(0.5 - (d[1][0] - d[0][0]) / st); map.data.set([d[0][1], d[1][1], w * 255, 255], (j * 256 + i) * 4); } }
  return { bounds: [-205, -4, -110, 195, 30, 80], gi: q.gi ? VX.data() : null, probes: q.gi ? probes : [], probeMap: map, site, sprays: CL.sprays, spawn: { pos: [-60, 1.7, 2], yaw: Math.PI / 2, pitch: -0.05 }, ground: P.heightAt };
}
