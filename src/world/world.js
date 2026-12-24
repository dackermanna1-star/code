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
import { loadCars, placeCars, trafficPick } from './cars.js';
import { TrafficLayer } from '../drive/layer.js';
import { CabinLayer } from '../drive/cabinlayer.js';
import { Traffic } from '../drive/traffic.js';
import { loadFoliage } from './foliage.js';
import { Planter } from './flora.js';
import { Yard, dressLot, parkways, embankment } from './dress.js';
import { Rng } from '../core/rand.js';
import { loadProps, Clutter } from './props.js';
import { land, neighbours } from './backdrop.js';
import { LifeLayer } from './life.js';
// what is overhead: [roof 0..1, foliage 0..1], read from the voxel model of the street
const cover = (g) => { const [nx, ny, nz] = g.n.map((v) => v * 2), h = g.spacing / 2; return (x, y, z) => { let roof = 0, tree = 0; for (const [ox, oz] of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) { const i = Math.floor((x + ox - g.min[0]) / h), k = Math.floor((z + oz - g.min[2]) / h); if (i < 0 || k < 0 || i >= nx || k >= nz) continue; let leaf = 0, r = 0; for (let j = Math.max(0, Math.floor((y + 0.35 - g.min[1]) / h)); j < ny; j++) { const a = g.vox[(i + nx * (k + nz * j)) * 4 + 3] / 255; if (a > 0.93) { r = 1; break; } if (a > 0.05) leaf += a; } roof += r / 5; tree += Math.min(1, leaf) / 5; } return [roof, roof > 0.5 ? 0 : tree]; }; };
export async function build(R, q, say) {
  const T = [performance.now()], lap = (n) => { const t = performance.now(); if (DEV) console.log(n, (t - T[0]) | 0); T[0] = t; }, tell = async (m, p) => say && (await say(m, p));
  await tell('Pouring the street', 0.05); const mats = await loadMaterials(q, () => 0); lap('materials'); const maps = paintMaps(q); lap('paint'); await tell('Cracking the asphalt', 0.17); const yard = yardPaint(q); const G = new Ground(maps, yard, mats, q); G.build(); lap('ground');
  const site = new Site(), SL = new StaticLayer(mats.std), TL = new TileLayer(mats.std); const houses = [], fences = []; let nt = 0, hi = 0; for (const L of P.lots) { if (hi++ % 6 === 0) await tell('Raising the houses', 0.2 + 0.14 * (hi / P.lots.length)); const H = makeHouse(L, site), m = H.finish(); nt += m.ni / 3; H.main = m; H.chunk = SL.add(m, { detailDist: 38 }); TL.add(H); houses.push(H); } lap('houses ' + (nt | 0) + ' tris, tiles ' + TL.roofs.reduce((a, r) => a + r.sets.reduce((b, q) => b + (q[0]?.n || 0), 0), 0));
  await tell('Parking the cars', 0.36); const IL = new InstLayer(), cars = await loadCars(q); lap('cars load'); const parked = placeCars(cars, site); lap('cars ' + parked.length);
  await tell('Growing the leaves', 0.44); const lset = await loadFoliage(q); lap('foliage textures'); const props = await loadProps(q, mats); lap('props'); await tell('Planting the yards', 0.5); const PLT = new Planter(site, yard, maps, q), X = { ground: G, yard: new Yard(yard), site, plants: PLT, r: new Rng(99) }; const CL = new Clutter({ props, site, houses, cars: parked, plants: PLT, yard: X.yard, q }); P.lots.forEach((L, i) => { const { fences: F } = dressLot(L, houses[i], X), m = F.done(); if (m) fences.push([F, SL.add(m, { detailDist: 24 })]); }); CL.fixtures(); parkways(X); for (const m of embankment(X)) SL.add(m, { detailDist: 24 }); CL.lots(); await tell('Laying out the rest of the city', 0.56); land(G, SL); const nb = neighbours({ SL, plants: PLT, models: cars, site }); lap('backdrop ' + nb.houses + ' tris, cars ' + nb.cars); for (const m of Object.values(cars)) if (m.n) IL.add(m); const C = CL.done(); R.lights = [...houses.flatMap((H) => H.lights), ...C.lamps]; G.upload(); lap('dressing, weeds ' + CL.nWeeds);
  await tell('Growing jacarandas', 0.6);
  // ---- voxel world for global illumination
  const sp = q.giSp, bx = q.giBox ? q.giBox.split(',').map(Number) : [-164, -100, 176, 64], VX = new Voxels([bx[0], -3, bx[1]], [Math.ceil((bx[2] - bx[0]) / sp), Math.ceil(20 / sp), Math.ceil((bx[3] - bx[1]) / sp)], sp);
  VX.ground((x, z) => { const [s, t] = P.toST(x, z), a = Math.abs(t), side = t >= 0 ? 1 : -1; if (a < P.HW - 0.6 || (Math.abs(x) < P.HW && a > 9)) return [0.17, 0.165, 0.16]; const e = P.edges(s, side); if (a < P.HW + 0.2 || (a > e[0] && a < e[1])) return [0.4, 0.365, 0.31]; return [0.085, 0.105, 0.035]; }); for (const H of houses) VX.house(H); VX.cars(parked); const VL = new InstLayer(), nk = PLT.build(lset, VL, VX); lap('plants ' + PLT.list.length + ' of ' + nk + ' kinds'); await tell('Rolling out the lawns', 0.68); const nl = PLT.leaves(lset, VL), GL = PLT.grass(lset, [[-172, -26, 215, 40], [-32, -76, 32, 76], [40, -80, 215, 30]], G); lap('litter ' + nl + ' grass ' + PLT.nGrass); const spr = CL.sprays.filter((s, i) => i % 2 === 0).slice(0, 2), LF = new LifeLayer({ plants: PLT, sprays: spr }); for (const l of [VL, LF, C.decals, C.wires]) if (l) l.noRain = true; /* crowns drip, they do not shelter */ const TF = new TrafficLayer(cars), CB = new CabinLayer(cars, q), traffic = new Traffic({ seed: q.seed ?? 77, parked, pick: trafficPick(cars) }); TF.bind(traffic); for (const l of [G, GL, LF, C.decals, C.wires]) if (l) l.noBeam = true; R.layers.push(TF, CB, SL, IL, VL, TL, C.items, C.signs, GL, LF, G, C.decals, C.wires); // solid things first: the ground has the costliest shader and most of it is hidden behind them lap('voxels');
  // ---- reflection probes down the middle of the street
  const probes = [], map = { w: 256, h: 64, data: new Uint8Array(256 * 64 * 4), xf: [-170, -70, 1 / 330, 1 / 110] }; { let st = 13.5; for (let s = -150; s <= 152; s += st) { const [x, z] = P.toWorld(s, 0); probes.push([x, P.elev(s) + 1.75, z, P.elev(s) - 0.05]); } for (let j = 0; j < 64; j++) for (let i = 0; i < 256; i++) { const x = -170 + ((i + 0.5) / 256) * 330, z = -70 + ((j + 0.5) / 64) * 110, d = probes.map((p, k) => [Math.hypot(p[0] - x, p[2] - z), k]).sort((a, b) => a[0] - b[0]), w = sat(0.5 - (d[1][0] - d[0][0]) / st); map.data.set([d[0][1], d[1][1], w * 255, 255], (j * 256 + i) * 4); } }
  return { models: cars, bounds: [-205, -4, -110, 195, 30, 80], gi: q.gi ? VX.data() : null, probes: q.gi ? probes : [], probeMap: map, site, sprays: spr, cars: parked, traffic, moving: TF, cabin: CB, life: LF, cover: q.gi ? cover(VX.data()) : () => [0, 0], soft: (x, z) => PLT.mask(x, z, 3) > 128 || PLT.mask(x, z, 0) > 128, spawn: { pos: [-75, 1.7, 8.4], yaw: 1.72, pitch: -0.02 }, ground: P.heightAt, dx: { houses, fences, SL, TL, CL, PLT, VX, VL, IL, LF, mats, C, G, lset } };
}
