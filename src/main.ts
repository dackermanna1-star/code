import * as THREE from 'three';
import { createGfx, data3D, dataTexture, U } from './render/gfx';
import { ElementRenderer, noiseVolume } from './render/elements';
import { loadMaterials } from './render/textures';
import { glassTexture } from './render/designs';
import { Terrain } from './render/terrain';
import { SunShadows } from './render/sun';
import { LightGrid } from './render/lights';
import { Pipeline } from './render/pipeline';
import { Gi } from './render/gi';
import { Sky } from './render/sky';
import { TIMES } from './shared/atmosphere';
import { castleLamps } from './gi/scene';
import { buildCastle } from './world/castle';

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
  const soot = data3D(new Uint8Array(1), 1, 1, 1, 'r8'), sky = new Sky(), noise = noiseVolume();
  const shared = { ...gi.uniforms, ...sky.uniforms, uNoise: { value: noise }, uSoot: { value: soot }, uGlass: { value: glassTexture() }, uSmoke: { value: dataTexture(new Uint8Array(4), 1, 1, 'rgba8') }, uSmokeOn: { value: 0 }, uFog: { value: new THREE.Vector4(time.fog, 0.12, 0.0065, 0.72) }, uFogTint: { value: new THREE.Vector3(...time.fogTint) } };
  const el = new ElementRenderer(world.store, mats, props, shared); log('elements');
  const sun = new SunShadows(g, half ? [1024, 1024, 2048] : [2048, 2048, 4096]), lights = new LightGrid();
  await sky.load(time, base); await gi.ready;
  const lamps = castleLamps(world, time.torch);
  await gi.light(sky.atm, `${base}gi/${time.id}.bin`, lamps); log('gi');
  await Promise.all(lamps.map((l, i) => new Promise<void>((ok) => { const p = lights.add({ pos: l.pos, color: l.color, radius: l.radius }); gi.shadow(l.pos, l.radius, (d) => { lights.setShadow(i, d); p.layer = i; ok(); }); }))); log('lamp shadows');
  const terrain = new Terrain(el.uniforms, el.shadowVP);
  sun.extra.add(terrain.shadow);
  const pipe = new Pipeline(g, el, sun, lights, shared, { maxW: w, maxH: h, ao: 2, ssr: true, volumeSteps: 24, volumeDiv: 3, motionBlur: true, sunTaps: 10 });
  pipe.gExtra.add(terrain.main);
  pipe.setSize(w, h, Number(q.get('scale') ?? 0.75));
  const cam = new THREE.PerspectiveCamera(72, w / h, 0.05, 900);
  const dbg = {
    cam, frame: (n = 1) => { for (let i = 0; i < n; i++) { U.uTime.value += 1 / 60; gi.update(performance.now(), cam.position); pipe.render(cam, 1 / 60); } g.gl.finish(); return g.renderer.info.render; },
    look: (x: number, y: number, z: number, tx: number, ty: number, tz: number) => { cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); pipe.reset(); }, U, el, pipe, lights, world, gi, THREE,
  };
  dbg.look(0, 1.7, 18, 0, 3, 0);
  (window as unknown as { dbg: typeof dbg }).dbg = dbg;
  dbg.frame(2);
  log('ready');
}
main().catch((e) => { console.error(e); });
