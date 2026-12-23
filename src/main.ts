import * as THREE from 'three';
import { createGfx, dataTexture, U } from './render/gfx';
import { ElementRenderer, noiseVolume } from './render/elements';
import { loadMaterials } from './render/textures';
import { glassTexture } from './render/designs';
import { Terrain } from './render/terrain';
import { SunShadows } from './render/sun';
import { LightGrid } from './render/lights';
import { Pipeline } from './render/pipeline';
import { ClothRenderer } from './render/cloth';
import { Grass } from './render/grass';
import { Gi } from './render/gi';
import { Sky } from './render/sky';
import { TIMES } from './shared/atmosphere';
import { castleLamps } from './gi/scene';
import { buildCastle } from './world/castle';
import { SimClient } from './game/simclient';
import { Lamps } from './game/lamps';
import { Soot } from './game/soot';
import type { MoveInput } from './sim/protocol';
import { Air } from './fx/air';
import { loadBooks } from './fx/books';
import { Effects } from './fx/effects';

const q = new URLSearchParams(location.search);
async function main(): Promise<void> {
  const canvas = document.getElementById('view') as HTMLCanvasElement, g = createGfx(canvas), base = `${import.meta.env.BASE_URL}assets/`;
  const log = (m: string): void => console.log(`[${(performance.now() / 1000).toFixed(1)}] ${m}`);
  log(`gpu ${g.caps.name} s3tc ${g.caps.s3tc}`);
  const w = Number(q.get('w') ?? innerWidth), h = Number(q.get('h') ?? innerHeight), half = q.has('half');
  const time = TIMES.find((t) => t.id === (q.get('time') ?? 'golden'))!, gi = new Gi(2, 1291);
  const [mats, props] = await Promise.all([loadMaterials(g, base, { heroSize: half ? 512 : 1024, detailSize: half ? 256 : 512, aniso: 4 }, () => {}), fetch(`${base}props.bin`).then((r) => r.arrayBuffer())]);
  log('textures');
  const world = buildCastle(); log(`castle ${world.store.n}`);
  const soot = new Soot(), sky = new Sky(), noise = noiseVolume();
  const shared = { ...gi.uniforms, ...sky.uniforms, uNoise: { value: noise }, uSoot: { value: soot.texture }, uGlass: { value: glassTexture() }, uSmoke: { value: dataTexture(new Uint8Array(4), 1, 1, 'rgba8') }, uSmokeOn: { value: 0 }, uFog: { value: new THREE.Vector4(time.fog, 0.12, 0.0065, 0.72) }, uFogTint: { value: new THREE.Vector3(...time.fogTint) } };
  const el = new ElementRenderer(world.store, mats, props, shared); log('elements');
  const sun = new SunShadows(g, half ? [1024, 1024, 2048] : [2048, 2048, 4096]), lights = new LightGrid();
  await sky.load(time, base); await gi.ready;
  const start = castleLamps(world, time.torch), sim = new SimClient(world.store, el), lamps = new Lamps(world.lights, lights, gi, sim, start);
  await gi.light(sky.atm, `${base}gi/${time.id}.bin`, start); log('gi'); await lamps.warm(); log('lamp shadows');
  const structure = await fetch(`${base}structure.bin`).then((r) => r.arrayBuffer());
  await sim.init(1291, props.slice(0), structure, { maxActive: 1200, maxBodies: 2600, minFragment: 0.0016, cloth: true, maxFires: 300 }); log(`sim ${sim.loadMs.toFixed(0)} ms`);
  const air = new Air(world.store); sim.beforeLoss = (ids) => air.lose(ids); log('air');
  const terrain = new Terrain(el.uniforms, el.shadowVP, (x, y, z) => air.outdoors(x, y, z));
  sun.extra.add(terrain.shadow);
  const pipe = new Pipeline(g, el, sun, lights, shared, { maxW: w, maxH: h, ao: 2, ssr: true, volumeSteps: 24, volumeDiv: 3, motionBlur: true, sunTaps: 10 });
  pipe.gExtra.add(terrain.main);
  pipe.setSize(w, h, Number(q.get('scale') ?? 0.75));
  const cloth = new ClothRenderer(world.cloths, sim.layout, el.uniforms, el.shadowVP); cloth.step(sim.last!.cloth); cloth.snap(); pipe.gExtra.add(cloth.main); sun.extra.add(cloth.shadow);
  const grass = new Grass({ ...el.uniforms, ...pipe.shared }, terrain.heightMap, terrain.maskMap, 110, 0.2); pipe.gExtra.add(grass.mesh);
  const books = await loadBooks(g.renderer, base, half ? 512 : 1024), fx = new Effects(g.renderer, pipe, books, air, lamps, soot, terrain, sim, { puffs: 1400, sparks: 3000, gravel: 3000, smoke: true, smokeIterations: 10 }); log('effects');
  sim.listeners.push(lamps, fx);
  sim.listeners.push({ step: (m) => { cloth.step(m.cloth); if (m.lost && m.lostAt) for (let k = 0; k < m.lostAt.length; k += 4) gi.damage(k ? [] : m.lost, null, [m.lostAt[k]!, m.lostAt[k + 1]!, m.lostAt[k + 2]!], m.lostAt[k + 3]!); }, event: () => {} });
  const still: MoveInput = { x: 0, z: 0, yaw: 0, pitch: 0, jump: false, crouch: false, sprint: false, fly: false, up: 0 };
  const run = async (steps: number): Promise<object> => { for (let i = 0; i < steps; i++) { const t = sim.last!.step; sim.update(1 / 60, 1, still); while (sim.last!.step === t && !sim.backlog) await new Promise((r) => setTimeout(r, 1)); sim.update(0, 1, still); lamps.update(1 / 60, 1 / 60); U.uTime.value += 1 / 60; g.renderer.info.reset(); fx.update(1 / 60, 1 / 60); gi.update(performance.now(), cam.position); } const m = sim.last!; return { active: m.active, total: m.total, ms: +m.ms.toFixed(1), solving: m.solving }; };
  const cam = new THREE.PerspectiveCamera(72, w / h, 0.05, 900);
  const dbg = {
    cam, frame: (n = 1) => { for (let i = 0; i < n; i++) { U.uTime.value += 1 / 60; gi.update(performance.now(), cam.position); pipe.render(cam, 1 / 60); } g.gl.finish(); return g.renderer.info.render; },
    look: (x: number, y: number, z: number, tx: number, ty: number, tz: number) => { cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); pipe.reset(); }, U, el, pipe, lights, world, gi, THREE, sim, lamps, run, fx,
  };
  dbg.look(0, 1.7, 18, 0, 3, 0);
  (window as unknown as { dbg: typeof dbg }).dbg = dbg;
  dbg.frame(2);
  log('ready');
}
main().catch((e) => { console.error(e); });
