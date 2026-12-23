import * as THREE from 'three';
import '@fontsource-variable/overpass';
import { CityPlan } from './world/CityPlan'; import { Ground } from './world/Ground'; import { PhysicsWorld, DT } from './sim/PhysicsWorld'; import { PropSystem } from './sim/PropSystem'; import { EventBus } from './core/events'; import { CrushSolver } from './sim/CrushSolver';
import { CityView } from './world/CityView'; import { loadSurfaceTextures } from './render/textures'; import { Sky } from './render/Sky'; import { Post } from './render/Post'; import { U } from './render/shared';
import { VehicleSim } from './vehicle/VehicleSim'; import { SPECS } from './vehicle/specs'; import { CarVisual } from './render/car/CarVisual'; import { WheelPool } from './render/car/Wheels'; import { buildLivery } from './render/car/CarMaterial'; import { Probe } from './render/Probe';
interface CarDef { id: string; x: number; z: number; yaw: number; paint?: number; v?: number; head?: boolean; siren?: boolean; brake?: boolean; steer?: number }
(async () => {
  const t0 = performance.now(), log = (s: string) => console.log((performance.now() - t0).toFixed(0), s);
  const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setSize(innerWidth, innerHeight); document.body.style.margin = '0'; document.body.append(r.domElement);
  await PhysicsWorld.init(); await document.fonts.load('900 20px "Overpass Variable"');
  const bus = new EventBus(), plan = new CityPlan(), ground = new Ground(plan), pw = new PhysicsWorld(plan, ground), ps = new PropSystem(pw, bus, plan.props), solver = new CrushSolver(pw, ps, bus);
  await loadSurfaceTextures('./', 512, 4, () => {}); buildLivery();
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.12, 1600), city = new CityView(plan, ps); await city.build(scene, () => {});
  const sky = new Sky(r, scene, 2048), post = new Post(r), pool = new WheelPool(scene), probe = new Probe(r); Probe.show(city.root); Probe.show(sky.dome); sky.sun.layers.enable(1);
  let sims: VehicleSim[] = [], vis: CarVisual[] = []; const W = window as unknown as Record<string, unknown>;
  W.shot = (o: { p: number[]; t: number[]; hour?: number; cover?: number; rain?: number; fog?: number; wet?: number; fov?: number; frames?: number; cars?: CarDef[]; steps?: number; rel?: boolean; lod?: number; kill?: string[]; cock?: boolean }) => {
    sky.hour = o.hour ?? 13; sky.cover = o.cover ?? 0.25; sky.rainDim = o.rain ?? 0; sky.fogAmt = o.fog ?? 0; U.uWet.value = o.wet ?? 0; U.uPuddle.value = o.wet ?? 0; U.uRain.value = o.rain ?? 0; cam.fov = o.fov ?? 62; cam.updateProjectionMatrix();
    if (o.cars) { for (const v of vis) v.dispose(); for (const s of sims) s.destroy(); sims = []; vis = []; for (const c of o.cars) { const sp = SPECS[c.id], s = new VehicleSim(sp, pw, bus, c.x, ground.heightAt(c.x, c.z) + 0.02, c.z, c.yaw); if (c.v) s.teleport(c.x, ground.heightAt(c.x, c.z) + 0.01, c.z, c.yaw, c.v); s.lights.head = !!c.head; s.siren = !!c.siren; s.ctrl.steer = c.steer ?? 0; if (c.brake) s.ctrl.brake = 1; sims.push(s); vis.push(new CarVisual(sp, s, sp.paint[(c.paint ?? 0) % sp.paint.length], pool, scene, 0.137 + sims.length * 0.21)); } }
    const st = o.steps ?? 40; for (let i = 0; i < st; i++) { for (const s of sims) s.step(DT); solver.step(sims, DT); pw.step(); ps.step(DT, sims[0]?.pos.x ?? 0, sims[0]?.pos.z ?? 0); } for (const s of sims) { s.readBody(); s.prevPos.copy(s.pos); s.prevQuat.copy(s.quat); }
    for (const k of o.kill ?? []) { (sims[0].dmg.parts as Record<string, number>)[k] = 2; sims[0].dmg.version++; }
    if (o.rel) { const s = sims[0], a = new THREE.Vector3(), b = new THREE.Vector3(); s.toWorld(o.p[0], o.p[1], o.p[2], a as never); s.toWorld(o.t[0], o.t[1], o.t[2], b as never); cam.position.copy(a); cam.lookAt(b); } else { const gy = ground.heightAt(o.p[0], o.p[2]); cam.position.set(o.p[0], gy + o.p[1], o.p[2]); cam.lookAt(o.t[0], ground.heightAt(o.t[0], o.t[2]) + o.t[1], o.t[2]); }
    sky.update(true); city.update(cam.position.x, cam.position.z, 1); post.resize(innerWidth, innerHeight); post.look.exposure = sky.exposure; post.cut(); const h = o.lod === 0 ? [0, 0] : o.lod === 1 ? [0, 999] : [999, 999]; pool.begin(); for (const v of vis) { v.cockpit = !!o.cock; v.update(1, cam.position, false, h[0], h[1], 0.1); } pool.end();
    const a = performance.now(); const p0 = sims[0]?.pos ?? cam.position; probe.update(scene, p0.x, p0.y + 1.1, p0.z, true); for (let k = 0; k < (o.frames ?? 2); k++) { U.uTime.value = 3 + k * 0.016; r.info.reset(); post.render(scene, cam, 0.016, null); } r.getContext().finish();
    return { ms: Math.round(performance.now() - a), calls: r.info.render.calls, tris: r.info.render.triangles, cars: vis.map(v => v.model.triangles), v: sims.map(s => [+(s.speed * 3.6).toFixed(1), +s.crush.avg('front').toFixed(2), s.dmg.parts]) };
  };
  log('ready'); W.ready = true;
})().catch(e => { console.error(e); (window as unknown as { err: string }).err = String(e?.stack ?? e); });
