import * as THREE from 'three';
import type { Simulation } from './Simulation';
import type { TrafficCar } from '../ai/Traffic';
import { Peds } from '../ai/Peds';
import { Parked, type ParkedRec } from '../ai/Parked';
import { CityView } from '../world/CityView';
import { Weather } from '../world/Weather';
import { loadSurfaceTextures } from '../render/textures';
import { Sky } from '../render/Sky';
import { Post } from '../render/Post';
import { Probe } from '../render/Probe';
import { QUALITY, U, patch } from '../render/shared';
import { Rain } from '../render/fx/Particles';
import { CarVisual } from '../render/car/CarVisual';
import { PI } from '../render/car/CarGeo';
import { Cluster } from '../render/car/Cluster';
import { WheelPool, wheelGeometry } from '../render/car/Wheels';
import { shapeFor } from '../render/car/shapes';
import { buildLivery, carMaterial, newCarUniforms } from '../render/car/CarMaterial';
import type { CarState } from '../vehicle/CarState';
import type { VehicleSpec } from '../vehicle/specs';
import { VehicleSim } from '../vehicle/VehicleSim';
import { newHit } from '../world/Ground';
import { Effects } from './Effects';
import { Shards } from '../render/fx/Shards';
import { SpillMap } from '../render/fx/SpillMap';
import type { Playback } from './Replay';
import { AutoRes, QUALITY_PRESETS, postSettings, type Quality } from './Quality';
import type { Preset, Settings } from './Save';
import { clamp, damp, hash2 } from '../core/math';

const V = new THREE.Vector3(), W = new THREE.Vector3(), HIT = newHit();
const PART_MASS: Record<string, number> = { hood: 18, trunk: 15, bumperF: 7, bumperR: 7, doorL: 28, doorR: 28, fenderL: 4, fenderR: 4, mirrorL: 1.2, mirrorR: 1.2 };
/** Everything on screen that is not interface. Owns the renderer and mirrors the simulation. */
export class View {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(62, 1.6, 0.25, 1700); city!: CityView; sky!: Sky; weather!: Weather; post!: Post; probe!: Probe; pool!: WheelPool; fx!: Effects; rain!: Rain; dash = new Cluster(); peds!: Peds; parked!: Parked; cars = new Map<object, CarVisual>(); q: Quality = QUALITY_PRESETS.high; auto = new AutoRes(); playerKey: object | null = null; playback: Playback | null = null; shelter = 0; time = 0;
  private spare = new Map<string, CarVisual[]>(); private ghosts = new Map<object, CarVisual>(); private debris = new Map<number, THREE.Object3D>(); shards!: Shards; spill!: SpillMap; private strips = new Map<number, THREE.Object3D>(); private stripMat!: THREE.Material; private sizeKey = ''; lost = false; private wetLens = 0;
  constructor(public sim: Simulation, parent: HTMLElement) {
    this.r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false }); const r = this.r; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.domElement.className = 'view'; parent.prepend(r.domElement);
    r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); r.domElement.addEventListener('webglcontextrestored', () => location.reload());
  }
  setQuality(p: Preset) { this.q = QUALITY_PRESETS[p]; const q = this.q; QUALITY.ssrSteps = Math.max(1, q.ssrSteps); QUALITY.dyn = q.dyn; }
  async build(progress: (f: number, t: string) => void) {
    const s = this.sim, scene = this.scene; progress(0.02, 'Loading surfaces'); await loadSurfaceTextures('./', this.q.tex, Math.min(this.q.aniso, this.r.capabilities.getMaxAnisotropy()), f => progress(0.02 + f * 0.33, 'Loading surfaces')); buildLivery();
    this.city = new CityView(s.plan, s.props); await this.city.build(scene, (f, t) => progress(0.35 + f * 0.45, t)); this.sky = new Sky(this.r, scene, this.q.shadow); this.weather = new Weather(this.sky, s.ground); this.post = new Post(this.r); this.pool = new WheelPool(scene); this.probe = new Probe(this.r, 128); Probe.show(this.city.root); Probe.show(this.sky.dome); this.sky.sun.layers.enable(1);
    this.fx = new Effects(scene, s.bus, (x, y, z) => s.groundY(x, y, z), s.wreck.fluids); this.shards = new Shards(scene, s.wreck.frags); this.spill = new SpillMap(s.wreck.fluids); this.rain = new Rain(scene); const gy = (x: number, z: number) => s.ground.heightAt(x, z); this.peds = new Peds(s.plan, gy, scene);
    this.parked = new Parked(s.plan, gy, scene, r => this.promote(r), r => { this.removeCar(r); s.drop(r.sim!); }); this.decals();
    s.hooks = { onTraffic: (c, a) => (a ? this.addTraffic(c) : this.removeCar(c)), onCop: (c, a) => { if (!a) this.removeCar(c); else if (![...this.cars.values()].some(q => q.sim === c.v)) this.addCar(c, c.v.spec, c.v, c.v.spec.paint[c.unit % c.v.spec.paint.length], ((c.unit * 7 + 3) % 20) / 20 + 0.01); }, onPatrolAdopted: (from, to) => { const v = this.cars.get(from); if (v) { this.cars.delete(from); v.sim = to.v; this.cars.set(to, v); } } };
    s.bus.on('partDetach', e => this.flyOff(e.vehicle, e.part, e.pos)); s.bus.on('propBreak', e => this.city.props.onBreak(e.index, this.city.grid)); this.applyQuality(); progress(0.86, 'Warming up');
  }
  private addTraffic(c: TrafficCar) { const p = c.spec.paint; this.addCar(c, c.spec, c.state, p[Math.floor(c.seed * 997) % p.length], c.seed); }
  addCar(key: object, sp: VehicleSpec, sim: CarState, paint: string, seed: number) { const pool = this.spare.get(sp.id), v = pool?.pop(); let c: CarVisual; if (v) { v.recycle(sim, paint, seed); c = v; } else c = new CarVisual(sp, sim, paint, this.pool, this.scene, seed); this.cars.set(key, c); return c; }
  removeCar(key: object) { const v = this.cars.get(key); if (!v) return; this.cars.delete(key); if (v.pristine && !v.sp.player) { v.show(false); const l = this.spare.get(v.sp.id); if (l) { if (l.length < 6) { l.push(v); return; } } else { this.spare.set(v.sp.id, [v]); return; } } v.dispose(); }
  private promote(r: ParkedRec): VehicleSim { const s = this.sim, v = s.make(r.spec, r.x, r.y + 0.005, r.z, r.yaw, 0); const q = new THREE.Quaternion(); r.m.decompose(V, q, W); v.body.setRotation(q, false); v.readBody(); v.prevPos.copy(v.pos); v.prevQuat.copy(v.quat); v.driverless = true; v.engineOn = false; v.rpm = 0; v.engineW = 0; v.tag = 'parked'; v.ctrl.handbrake = 1; v.ctrl.brake = 0.25; v.rest(); this.addCar(r, r.spec, v, r.hex, hash2(r.x, r.z)); return v; }
  /** Panels, bumpers and wheels leave the car as rigid bodies in whatever shape the crash gave them. */
  private flyOff(v: VehicleSim, part: string, pos: THREE.Vector3) {
    let c: CarVisual | null = null; for (const q of this.cars.values()) if (q.sim === v) { c = q; break; } if (!c || v.pos.distanceTo(this.cam.position) > 130) return; const vel = v.vel.clone().multiplyScalar(0.72 + Math.random() * 0.25), out = V.copy(pos).sub(v.com as THREE.Vector3).setY(0).normalize(); vel.addScaledVector(out, 1.5 + Math.random() * 2.5); vel.y += 1.4 + Math.random() * 2.6; const inherit = (mesh: THREE.Object3D, half: THREE.Vector3, at: THREE.Vector3, mass: number, kind: string, mat: 'metal' | 'plastic') => { const d = this.sim.props.spawnDebris(kind, at, v.quat, half, vel, mass, 0, mat, mesh); mesh.visible = false; this.scene.add(mesh); this.debris.set(d.id, mesh); };
    if (part.startsWith('wheel')) { const i = +part[5], d = v.spec.dims, g = wheelGeometry(v.spec, 1), u = newCarUniforms(), s = shapeFor(v.spec.body, d); u.uCols.value[0].set(v.spec.police ? 0x1a1b1d : s.rimColor); u.uCols.value[1].set(s.caliper); g.setAttribute('aWheel', new THREE.InstancedBufferAttribute(new Float32Array(4), 4)); const m = new THREE.InstancedMesh(g, carMaterial(u, 'wheel'), 1); m.setMatrixAt(0, new THREE.Matrix4()); m.castShadow = true; m.frustumCulled = false; const w = v.wheels[i]; v.toWorld(w.x * 1.1, d.R, w.z, W); inherit(m, new THREE.Vector3(d.tireW / 2, d.R * 0.96, d.R * 0.96), W, 24, 'wheel', 'plastic'); return; }
    const id = PI[part as keyof typeof PI]; if (!id) return; c.pos.copy(v.pos as THREE.Vector3); const x = c.extract(id); if (!x) return; v.toWorld(x.center.x, x.center.y, x.center.z, W); inherit(x.mesh, x.half.clone().multiplyScalar(0.92).max(new THREE.Vector3(0.03, 0.03, 0.03)), W, PART_MASS[part] ?? 6, part, part.startsWith('bumper') || part.startsWith('mirror') ? 'plastic' : 'metal');
  }
  /** Painted service bays, plus the material for spike strips. */
  private decals() {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; const g = cv.getContext('2d')!; g.strokeStyle = g.fillStyle = '#e8b32c'; g.lineWidth = 12; g.strokeRect(12, 12, 232, 488); g.save(); g.beginPath(); g.rect(18, 18, 220, 476); g.clip(); g.globalAlpha = 0.55; for (let k = -10; k < 22; k++) { g.beginPath(); g.moveTo(0, k * 40); g.lineTo(256, k * 40 + 110); g.lineTo(256, k * 40 + 128); g.lineTo(0, k * 40 + 18); g.fill(); } g.restore(); g.clearRect(34, 196, 188, 120); g.font = '900 52px "Overpass Variable", sans-serif'; g.textAlign = 'center'; g.fillStyle = '#f1efe6'; g.fillText('AUTO', 128, 248); g.fillText('REPAIR', 128, 298); g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 900; k++) { g.globalAlpha = Math.random() * 0.7; g.fillRect(Math.random() * 256, Math.random() * 512, 1 + Math.random() * 4, 1 + Math.random() * 3); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = patch(new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { key: 'bay' }); for (const s of this.sim.plan.repair) { const p = new THREE.PlaneGeometry(3.6, 7, 2, 4); p.rotateX(-Math.PI / 2); const a = p.getAttribute('position') as THREE.BufferAttribute, c = Math.cos(s.yaw), n = Math.sin(s.yaw); for (let i = 0; i < a.count; i++) { const x = s.x + a.getX(i) * c + a.getZ(i) * n, z = s.z - a.getX(i) * n + a.getZ(i) * c; a.setXYZ(i, x, this.sim.ground.heightAt(x, z) + 0.025, z); } p.computeVertexNormals(); const o = new THREE.Mesh(p, m); o.receiveShadow = true; o.renderOrder = 1; this.scene.add(o); }
    this.stripMat = patch(new THREE.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 0.5, metalness: 0.4 }), { key: 'strip' });
  }
  private stripMesh(half: number) { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 0.035, 0.34), this.stripMat); b.position.y = 0.02; const n = Math.floor(half * 9), c = new THREE.InstancedMesh(new THREE.ConeGeometry(0.018, 0.09, 5), this.stripSpike ??= patch(new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.3, metalness: 1 }), { key: 'spike' }), n * 3); const M = new THREE.Matrix4(); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) c.setMatrixAt(i * 3 + k, M.makeTranslation(-half + ((i + 0.5 + (k % 2) * 0.3) / n) * half * 2, 0.075, (k - 1) * 0.11)); g.add(b, c); return g; }
  private stripSpike: THREE.Material | null = null;
  /** Re-apply settings that can change while running. Shader detail is recompiled only when it differs. */
  applyQuality(s?: Settings) {
    const q = this.q; this.sky.setShadow(q.shadow, q.shadowFar); this.fx.dyn.max = q.dyn; this.fx.fx.budget = q.particles; this.sim.wreck.amount = q.debris; this.spill.setQuality(q.spill, q.spill > 1500 ? 82 : 62); this.city.detailRange = q.detail; this.city.viewRange = q.view; this.city.props.range = q.props; this.probe.enabled = q.probe; this.sim.traffic.target = Math.round(q.traffic * (s?.traffic ?? 1)); this.sim.police.maxUnits = q.units; this.peds.target = q.peds; this.parked.keep = q.parked; this.parked.mid = q.midDist; if (s) Object.assign(this.post.s, postSettings(q, this.auto.k, s.motionBlur, s.grain)); this.cam.far = Math.max(1000, q.view + 700);
    this.scene.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !Array.isArray(m) && m.defines && 'LAMP_N' in m.defines) { const d = m.defines as Record<string, number>; if (d.SSR_N !== QUALITY.ssrSteps || d.DYN_N !== QUALITY.dyn) { d.SSR_N = QUALITY.ssrSteps; d.DYN_N = QUALITY.dyn; m.needsUpdate = true; } } });
  }
  resize(w: number, h: number) { const k = Math.min(devicePixelRatio || 1, this.q.dpr), key = `${w}|${h}|${k}|${this.post.s.scale}|${this.post.s.msaa}`; if (key === this.sizeKey) return; const pr = this.sizeKey.split('|').slice(0, 3).join('|') !== `${w}|${h}|${k}`; this.sizeKey = key; if (pr) { this.r.setPixelRatio(k); this.r.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); } this.post.resize(w * k, h * k); }
  /** Fill the streets and compile shaders before the first frame is shown. */
  arrive(x: number, z: number) { this.city.update(x, z, 1); this.parked.update(x, z, []); this.probe.update(this.scene, x, this.sim.groundY(x, 60, z) + 1.4, z, true); this.post.cut(); this.fx.clear(); }

  /** alpha blends physics steps; dt is game time, rdt wall-clock time. */
  frame(alpha: number, dt: number, rdt: number, camVel: THREE.Vector3, s: Settings, look: { cine: number; damage: number; fade: number; sat: number; warm: number }) {
    const cam = this.cam, cp = cam.position, sim = this.sim, pb = this.playback; this.time += dt; const T = pb ? pb.t + sim.time - pb.end : sim.time; U.uTime.value = T % 3600; const pk = this.playerKey ? this.cars.get(this.playerKey) : null;
    CarVisual.blur = damp(CarVisual.blur, clamp(dt / rdt, 0, 1), 12, rdt); this.pool.begin(); const haze = clamp(this.weather.rain * 0.5 + this.weather.fog * 0.8, 0, 1), q = this.q; const src = pb ? this.ghosts : this.cars;
    for (const [k, c] of src) { if (!pb && 'rail' in k) c.sim = (k as TrafficCar).state; const live = pb ? null : c.sim; if (live instanceof VehicleSim && c.paintHex) live.paint = c.paintHex; const isP = k === (pb ? pb.player : this.playerKey), d = c.sim.pos.distanceTo(cp as never); if (pb && !(k as unknown as { visible: boolean }).visible) { c.show(false); continue; } c.show(d < q.view); if (d > q.view) continue; if (!isP) c.cockpit = false; c.update(pb ? 1 : alpha, cp, isP && d < 40, q.hiDist, q.midDist, T); if (d < 260) this.fx.lamps(c, cp, T, isP, haze + this.weather.wet * 0.15); if (live instanceof VehicleSim && !live.dormant && dt > 0) this.fx.vehicle(c, live, dt, cp, this.weather.wet); else if (pb && dt > 0) this.ghostFx(c, k as unknown as { slide: number; vent: number; speed: number }, dt); }
    this.pool.end(); this.dash.update(pk ?? null, sim.player, !pb && !!pk?.cockpit, s.mph, rdt);
    // panels in flight
    const ds = pb ? pb.debris : sim.props.debris; const seen = new Set<number>(); for (const d of ds) { const m = this.debris.get(d.id); if (!m) continue; seen.add(d.id); m.visible = true; m.position.lerpVectors(d.ppos, d.pos, pb ? 1 : alpha); m.quaternion.slerpQuaternions(d.pquat, d.quat, pb ? 1 : alpha); } for (const [id, m] of this.debris) if (!seen.has(id)) { m.visible = false; if (!pb && this.keepDebris && !this.keepDebris(id)) { m.removeFromParent(); m.traverse(o => (o as THREE.Mesh).geometry?.dispose()); this.debris.delete(id); } }
    for (const st of sim.police.strips) if (!this.strips.has(st.id)) { const m = this.stripMesh(st.half); m.position.set(st.x, st.y, st.z); m.rotation.y = st.yaw; this.scene.add(m); this.strips.set(st.id, m); } for (const [id, m] of this.strips) if (!sim.police.strips.some(q => q.id === id)) { m.removeFromParent(); this.strips.delete(id); }
    this.city.props.debrisSrc = pb ? pb.debris : null; this.city.update(cp.x, cp.z, pb ? 1 : alpha);
    const up = sim.cast(cp.x, cp.y + 0.2, cp.z, 0, 1, 0, 30), under = up < 29.5 || this.deckAbove(cp); this.shelter = damp(this.shelter, under ? 1 : 0, 5, rdt); this.rain.shelter = this.shelter; this.rain.update(dt, this.weather.rain, camVel, this.weather.wx, this.weather.wz); if (!pb) this.weather.update(dt || rdt * 0.0001);
    const sf = pb?.player?.pos ?? pk?.pos ?? cp, near = Math.hypot(sf.x - cp.x, sf.z - cp.z) < 30; this.spill.update(this.r, near ? (sf.x + cp.x) / 2 : cp.x, near ? (sf.z + cp.z) / 2 : cp.z, T, rdt); this.shards.update(cp, clamp(sim.wreck.frags.blend(alpha), 0, 1), rdt, pb ? T : null, pb ? sim.time - (pb.end - pb.start) : 0);
    this.fx.update(dt, cp, this.weather.wx, this.weather.wz); const f = pk?.pos ?? cp; this.sky.sun.shadow.needsUpdate = true; if (this.probe.enabled) { const g = pb?.player?.pos ?? f; this.probe.update(this.scene, g.x, g.y + 1.25, g.z); }
    const L = this.post.look; L.exposure = this.sky.exposure; L.cine = look.cine; L.damage = look.damage; L.fade = look.fade; L.sat = look.sat; L.warm = look.warm; this.wetLens = damp(this.wetLens, this.weather.rain * (1 - this.shelter) * (this.outside ? 1 : 0.25), 1.2, rdt); L.wetLens = this.wetLens; L.flash = this.sky.flash; U.uCine.value = look.cine;
    Object.assign(this.post.s, postSettings(q, this.auto.k, s.motionBlur, s.grain)); this.resize(innerWidth, innerHeight); const own = pb ? (pb.player ? this.ghosts.get(pb.player) : null) : pk, box = own ? own.group.matrix : null; if (own) { const d = own.sp.dims; this.post.boxHalf.set(d.W / 2 + 0.12, d.H + 0.05, d.L / 2 + 0.15); } this.r.info.reset(); this.post.render(this.scene, cam, Math.max(rdt, 1 / 240), box);
  }
  outside = true; keepDebris: ((id: number) => boolean) | null = null;
  private ghostFx(c: CarVisual, g: { slide: number; vent: number; speed: number }, dt: number) { this.fx.ghost(c, g.slide, g.vent, g.speed, dt); }
  private deckAbove(p: THREE.Vector3) { const g = this.sim.ground, h = g.sample(p.x, p.y + 25, p.z, HIT).h; return h > p.y + 1.5; }
  /** Swap the live cars for recorded ones. */
  setPlayback(pb: Playback | null) { for (const c of this.ghosts.values()) c.dispose(); this.ghosts.clear(); this.playback = pb; for (const c of this.cars.values()) c.show(!pb); this.peds.mesh.visible = !pb; if (pb) for (const g of pb.ghosts) { const i = g.info, c = new CarVisual(i.spec, g, i.paint, this.pool, this.scene, i.seed); c.setPaint(i.paint, i.finish); this.ghosts.set(g, c); } this.fx.fx.clear(); this.post.cut(); }
  ghostOf(g: object) { return this.ghosts.get(g); }
  reset() { this.parked.reset(); this.peds.clear(); this.fx.clear(); this.city.props.restore(this.city.grid); for (const m of this.debris.values()) m.removeFromParent(); this.debris.clear(); }
  /** Movers wake nearby parked cars so they can be hit. */
  streamParked() { const s = this.sim, p = s.player; if (!p) return; const m = [{ x: p.pos.x, z: p.pos.z, r: 9 + Math.abs(p.speed) * 0.7 }]; for (const c of s.police.cops) if (c.role !== 'block' && Math.abs(c.v.speed) > 4 && c.v.pos.distanceTo(p.pos) < 110) m.push({ x: c.v.pos.x, z: c.v.pos.z, r: 6 + Math.abs(c.v.speed) * 0.4 }); for (const c of s.traffic.cars) if (c.sim && (c.mode === 'panic' || c.sim.contactT < 1) && Math.abs(c.sim.speed) > 2) m.push({ x: c.sim.pos.x, z: c.sim.pos.z, r: 9 }); this.parked.update(p.pos.x, p.pos.z, m, 10); }
}
