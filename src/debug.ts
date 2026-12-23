import * as THREE from 'three';
import '@fontsource-variable/overpass';
import { CityPlan } from './world/CityPlan'; import { Ground } from './world/Ground'; import { PhysicsWorld } from './sim/PhysicsWorld'; import { PropSystem } from './sim/PropSystem'; import { EventBus } from './core/events';
import { CityView } from './world/CityView'; import { loadSurfaceTextures } from './render/textures'; import { Sky } from './render/Sky'; import { Post } from './render/Post'; import { U } from './render/shared';
(async () => {
  const t0 = performance.now(), log = (s: string) => console.log((performance.now() - t0).toFixed(0), s);
  const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setSize(innerWidth, innerHeight); document.body.style.margin = '0'; document.body.append(r.domElement);
  await PhysicsWorld.init(); await document.fonts.load('900 20px "Overpass Variable"'); log('init');
  const plan = new CityPlan(), ground = new Ground(plan), pw = new PhysicsWorld(plan, ground), ps = new PropSystem(pw, new EventBus(), plan.props); log('sim');
  await loadSurfaceTextures('./', 512, 4, () => {}); log('tex');
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.12, 1600), city = new CityView(plan, ps); await city.build(scene, (f, t) => log(`${f} ${t}`));
  const sky = new Sky(r, scene, 1024), post = new Post(r);
  let tris = 0; scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry.index) tris += m.geometry.index.count / 3; }); log('tris ' + tris);
  (window as unknown as { shot: unknown }).shot = (o: { p: number[]; t: number[]; hour?: number; cover?: number; rain?: number; fog?: number; wet?: number; fov?: number; frames?: number }) => {
    sky.hour = o.hour ?? 13; sky.cover = o.cover ?? 0.25; sky.rainDim = o.rain ?? 0; sky.fogAmt = o.fog ?? 0; U.uWet.value = o.wet ?? 0; U.uPuddle.value = o.wet ?? 0; U.uRain.value = o.rain ?? 0; cam.fov = o.fov ?? 62; cam.updateProjectionMatrix();
    const gy = ground.heightAt(o.p[0], o.p[2]); cam.position.set(o.p[0], gy + o.p[1], o.p[2]); cam.lookAt(o.t[0], ground.heightAt(o.t[0], o.t[2]) + o.t[1], o.t[2]); sky.update(true); city.update(o.p[0], o.p[2], 1); post.resize(innerWidth, innerHeight); post.look.exposure = sky.exposure; post.cut();
    const a = performance.now(); for (let k = 0; k < (o.frames ?? 2); k++) { U.uTime.value = 3 + k * 0.016; r.info.reset(); post.render(scene, cam, 0.016, null); } const g = r.getContext(); g.finish();
    return { ms: performance.now() - a, calls: r.info.render.calls, tris: r.info.render.triangles };
  };
  log('ready'); (window as unknown as { ready: boolean }).ready = true;
})().catch(e => { console.error(e); (window as unknown as { err: string }).err = String(e?.stack ?? e); });
