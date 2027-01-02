/** Renderer, frame loop, quality governor. Owns exactly one active Stage. */
import * as THREE from 'three';
import { installShaderLib, G } from '../render/shaderlib.ts';
import { Sky } from '../render/Sky.ts';
import { SunRig } from '../render/SunRig.ts';
import { Post, DEFAULT_GRADE } from '../render/Post.ts';
import { Weather } from '../render/Weather.ts';
import { Player } from './Player.ts';
import { Stage, type WorldModule } from './Stage.ts';
import type { Settings } from './settings.ts';
import { clamp, lerp } from '../kit/noise.ts';

installShaderLib();
const SHADOW = [[1024, 18, 60, 3], [1024, 20, 80, 2], [2048, 24, 120, 1], [2048, 30, 170, 1]] as const;

export class Engine {
  readonly r: THREE.WebGLRenderer; readonly cam = new THREE.PerspectiveCamera(68, 1, 0.06, 6000); readonly sky: Sky; readonly post: Post; readonly player: Player; stage: Stage = null; sun: SunRig = null; weather: Weather = null; hour = 12; world: WorldModule = null; private lights: THREE.PointLight[] = []; time = 0; private last = 0; private acc = 0; scale = 1; private ft: number[] = []; private slow = 0; private fast = 0; running = false; onFrame: ((dt: number) => void)[] = []; indoor = 0; stats = { fps: 0, ms: 0, calls: 0, tris: 0, w: 0, h: 0 }; freeze = false; timeDir = 1; manualTime = false; lens = 0; lensOn = false; cine: { from: THREE.Vector3; to: THREE.Vector3; l0: THREE.Vector3; l1: THREE.Vector3; t: number; d: number } = null; private probe = new THREE.Vector3(); paused = false;
  constructor(canvas: HTMLCanvasElement, public s: Settings) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); this.r.toneMapping = THREE.NoToneMapping; this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.info.autoReset = false; this.r.setPixelRatio(1);
    this.sky = new Sky(this.r); this.post = new Post(this.r); this.player = new Player(this.cam, canvas, null); this.cam.layers.enable(3); addEventListener('resize', () => this.resize());
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.running = false; document.dispatchEvent(new CustomEvent('ttm-contextlost')); });
    document.addEventListener('visibilitychange', () => { this.last = performance.now(); }); this.apply(s);
  }
  apply(s: Settings) { this.s = s; this.cam.fov = s.fov; const p = this.player; p.sensitivity = s.sensitivity; p.invertY = s.invertY; p.bobAmount = s.reducedMotion ? 0 : s.headBob; Object.assign(this.post.q, { msaa: s.msaa, ao: s.ao, bloom: s.bloom, shafts: s.shafts, sharpen: 0.35 }); this.r.shadowMap.enabled = true; if (this.stage) this.applyStage(); this.scale = 1; this.resize(true); }
  private applyStage() { const s = this.s, st = this.stage; const sh = SHADOW[s.shadows]; this.sun?.configure(sh[0], sh[1], sh[2], sh[3]); st.detailDist = 42 * s.detail; st.plants.distScale = 0.55 + s.vegetation * 0.55; st.plants.density = s.vegetation; if (this.weather) this.weather.particles = s.particles; for (const w of st.waters) { const m = (w as any).wantMirror; w.useMirror(m && s.reflections > 0 ? m : null); if (m) m.enabled = s.reflections > 0; } for (const m of st.mirrors) { m.m.every = s.reflections > 1 ? 1 : 2; } st.actors.list.forEach((a, i) => { a.obj.userData.off = (i * 0.618) % 1 > s.people; }); }
  resize(force = false) { const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2); const native = w * h * dpr * dpr; const max = this.s.megapixels * 1e6 * this.scale * this.scale; const k = Math.min(1, Math.sqrt(max / native)); const pw = Math.round(w * dpr), ph = Math.round(h * dpr); if (force || this.r.domElement.width !== pw || this.r.domElement.height !== ph) { this.r.setSize(pw, ph, false); } this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.post.setSize(Math.round(pw * k / 8) * 8, Math.round(ph * k / 8) * 8); }

  /* ------------------------------------------------ stages */
  async unload() { const st = this.stage; if (!st) return; this.stage = null; this.sun?.dispose(); this.weather?.dispose(); this.sky.dome.removeFromParent(); await st.dispose(); this.sky.dispose(); this.r.renderLists.dispose(); this.lights = []; this.player.phys = null; }
  async load(w: WorldModule, progress: (label: string, f: number) => void = () => {}) {
    await this.unload(); const c = w.config; const yieldNow = () => new Promise<void>(r => { let d = false; const go = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(go); setTimeout(go, 30); }); const y = async (l: string, f: number) => { progress(l, f); await yieldNow(); };
    await y('Loading surfaces', 0.04); const st = new Stage(this.r, w.content, c); st.plants.msaa = this.s.msaa > 0; st.plants.density = this.s.vegetation; await st.mats.load(this.r, this.s.textureSize, this.s.anisotropy, f => progress('Loading surfaces', 0.04 + f * 0.36));
    await y('Raising walls', 0.42); await w.build(st);
    this.world = w; this.stage = st; st.scene.add(this.sky.dome); const S = this.sky; S.atm = { rayleigh: 1, mie: 1, mieG: 0.78, ozone: 1, ground: '#8a7a60', ...c.atmosphere }; S.cloudScale = c.cloudScale ?? 0.05; this.sun = new SunRig(st.scene, SHADOW[this.s.shadows][0]); this.sun.far.shadow.camera.layers.set(2); this.sun.near.shadow.camera.layers.enable(1); for (const l of [this.sun.near, this.sun.far]) l.layers.enable(5);
    if (!w.light) for (let i = 0; i < 4; i++) { const l = new THREE.PointLight('#ffa04a', 0, 8, 1.7); st.scene.add(l); this.lights.push(l); }
    const W = this.weather = new Weather(); st.scene.add(W.group); W.table = c.weather; W.baseFog = c.fog.density; W.baseMist = c.fog.mist ?? 0; W.fogTint.set(c.fog.tint ?? '#ffffff'); W.set(c.startWeather ?? c.weather[0][0], true); G.uFogP.value.set(c.fog.density, c.fog.falloff ?? 0.012, c.fog.base ?? 0, 1); G.uMist.value.set(0, c.fog.mistTop ?? 1, c.fog.mistFalloff ?? 0.5, 0); G.uWind.value.set(...new THREE.Vector2(...(c.wind ?? [1, 0.3])).normalize().toArray() as [number, number], 0.4, 0); G.uDirt.value.set(c.dirt ?? '#9a8468');
    this.hour = c.time.hour; this.timeDir = 1; this.manualTime = false; this.setSun(); W.update(0.001, S); S.update(st.scene, this.cam.position, true);
    await st.finish(y, { shadows: this.s.shadows > 0, directions: this.s.preset === 'low' ? 24 : 40, own: !!w.light }); if (st.volume) { W.setRoof(st.volume.roof.depthTexture, st.volume.roofMatrix); st.volume.updateSun(st.occ, S.sunDir, true); } else { await y('Lighting the rooms', 0.8); await w.light(st, this.cam); }
    this.applyStage(); this.player.phys = st.phys; st.player = this.player.pos; this.player.eye = c.eye ?? 1.66; this.player.bounds = { min: new THREE.Vector2(...c.bounds.min), max: new THREE.Vector2(...c.bounds.max), inside: c.bounds.inside }; this.player.place(new THREE.Vector3(...c.spawn.pos), c.spawn.yaw); if (this.stage.terrain || st.phys.bvh) { const p = this.player.pos; p.y = st.phys.ground(p.x, p.y + 0.6, p.z, 20); this.player.place(p, c.spawn.yaw); }
    Object.assign(this.post.grade, DEFAULT_GRADE, c.grade); this.post.snapExposure = true;
    await y('Preparing light', 0.93); this.r.compile(st.scene, this.cam); st.uncull(); this.frame(0.016, true); await y('Ready', 1); return st;
  }
  setSun() { const t = this.world.config.time; Sky.sunPosition(t.lat, t.dayOfYear, this.hour, this.sky.sunDir); Sky.sunPosition(t.lat, (t.dayOfYear + 182) % 365, (this.hour + 11) % 24, this.sky.moonDir); if (this.sky.moonDir.y < 0.25) { this.sky.moonDir.y = 0.35; this.sky.moonDir.normalize(); } }

  /* ------------------------------------------------ loop */
  /** stops all rendering while a full-screen page covers the view */
  hold = false;
  start() { if (this.running) return; this.running = true; this.last = performance.now(); const loop = (now: number) => { if (!this.running) return; requestAnimationFrame(loop); const cap = this.s.fpsCap; if (cap && now - this.last < 1000 / cap - 3.2) return; const dt = Math.min(0.1, (now - this.last) / 1000); const raw = now - this.last; this.last = now; if (document.hidden || this.hold) return; this.governor(raw); this.frame(dt); }; requestAnimationFrame(loop); }
  private governor(ms: number) { this.ft.push(ms); if (this.ft.length < 45) return; const a = this.ft.slice().sort((x, y) => x - y); const med = a[22]; this.stats.ms = med; this.stats.fps = 1000 / med; this.ft = []; if (!this.s.dynamicRes || !this.stage) return; const target = 1000 / (this.s.fpsCap || 60); if (med > target * 1.18) { this.slow++; this.fast = 0; } else if (med < target * 1.06) { this.fast++; this.slow = 0; } else this.slow = this.fast = 0; if (this.slow >= 2 && this.scale > 0.55) { this.scale = Math.max(0.55, this.scale - 0.08); this.slow = 0; this.resize(); } else if (this.fast >= 14 && this.scale < 1) { this.scale = Math.min(1, this.scale + 0.05); this.fast = 0; this.resize(); } }
  frame(dt: number, warm = false) {
    const st = this.stage; if (!st) return; const c = this.world.config; this.r.info.reset(); this.time += dt; G.uTime.value = this.time;
    if (!this.freeze && !this.s.freezeTime && !warm && !this.paused) { const sp = (c.time.daySpeed ?? 0.35) / 60; this.hour += sp * dt * this.timeDir; const R = c.time.range ?? [5.3, 19.5]; if (!this.manualTime) { if (this.hour > R[1]) { this.hour = R[1]; this.timeDir = -1; } if (this.hour < R[0]) { this.hour = R[0]; this.timeDir = 1; } } this.hour = (this.hour + 24) % 24; }
    this.setSun(); if (!this.paused) this.weather.update(dt, this.sky);
    if (this.cine) { const k = this.cine; k.t += dt; const e = clamp(k.t / k.d); const s = e * e * (3 - 2 * e) * 0.5 + e * 0.5; this.cam.position.lerpVectors(k.from, k.to, s); this.cam.up.set(0, 1, 0); this.cam.lookAt(new THREE.Vector3().lerpVectors(k.l0, k.l1, s)); this.cam.updateMatrixWorld(); } else if (!this.paused) { this.player.update(dt); st.actors.push(this.player.pos); }
    const p = this.cam.position; if (!this.paused) { st.actors.update(dt, p); for (const f of st.onUpdate) f(dt, this.time); this.world.update?.(st, dt, this.time); } for (const f of this.onFrame) f(dt);
    this.lens += ((this.lensOn ? 1 : 0) - this.lens) * (1 - Math.exp(-dt * 7)); G.uLens.value = this.lens < 0.01 ? 0 : this.lens;
    this.sky.update(st.scene, p); if (st.env) st.scene.environment = st.env; st.volume?.updateSun(st.occ, this.sky.sunDir);
    this.indoorProbe(dt); const shade = this.s.shadows > 0 && !this.world.light; this.sun.update(this.sky, this.cam, shade); this.updateLamps(st, p);
    if (st.smokeMat) { st.smokeMat.uniforms.tN.value = this.sky.noiseTexture; const w = G.uWind.value; st.smokeMat.uniforms.uW.value.set(w.x, w.y, w.z * 1.3); st.smokeMat.uniforms.uL.value.setScalar(0.5 * (1 - this.sky.night) + 0.01).add(new THREE.Color().copy(this.sky.sunColor).multiplyScalar(0.11)); }
    st.cull(this.cam); const vis = st.chunks.map(k => k.mesh.visible);
    // shadow passes need casters that the camera cannot see
    const sh = this.sun.near.shadow, sf = this.sun.far.shadow; if (shade && (sh.needsUpdate || sf.needsUpdate)) { for (const k of st.chunks) if (k.lod === 'all') k.mesh.visible = true; this.shadowPass(st); st.chunks.forEach((k, i) => k.mesh.visible = vis[i]); }
    this.r.shadowMap.autoUpdate = false; if (this.s.reflections > 0) for (const m of st.mirrors) m.m.render(this.r, st.scene, this.cam, m.hide, m.far);
    st.queryNow = true; this.r.setRenderTarget(this.post.hdr); this.r.clear(); this.r.render(st.scene, this.cam); st.queryNow = false;
    this.post.render(this.cam, dt); const i = this.r.info.render; this.stats.calls = i.calls; this.stats.tris = i.triangles; this.stats.w = this.post.w; this.stats.h = this.post.h;
  }
  private dummy = new THREE.WebGLRenderTarget(1, 1); private nullCam = new THREE.PerspectiveCamera();
  /** Update due shadow maps through an otherwise empty render: only the lights live on layer 5. */
  private shadowPass(st: Stage) { this.nullCam.layers.set(5); this.r.shadowMap.autoUpdate = true; this.r.setRenderTarget(this.dummy); this.r.render(st.scene, this.nullCam); this.r.shadowMap.autoUpdate = false; }
  /** how enclosed the visitor is: drives reverb, footstep echo and outdoor sound muffling */
  private indoorT = 0; private indoorTo = 0;
  private indoorProbe(dt: number) { if ((this.indoorT -= dt) < 0) { this.indoorT = 0.25; let n = 0; const D = [[0, 1, 0], [0.6, 0.8, 0], [-0.6, 0.8, 0], [0, 0.8, 0.6], [0, 0.8, -0.6], [0.8, 0.35, 0.5], [-0.8, 0.35, -0.5]]; for (const d of D) { this.probe.set(d[0], d[1], d[2]).normalize(); if (this.stage.phys.cast(this.cam.position, this.probe, 25) < 25) n++; } this.indoorTo = n / D.length; } this.indoor = lerp(this.indoor, this.indoorTo, 1 - Math.exp(-dt * 3)); }
  private updateLamps(st: Stage, p: THREE.Vector3) { const night = this.sky.night; const L = st.lamps.filter(l => !l.nightOnly || night > 0.3).map(l => ({ l, d: l.pos.distanceTo(p) })).filter(x => x.d < 34).sort((a, b) => a.d - b.d); for (let i = 0; i < this.lights.length; i++) { const t = this.lights[i], x = L[i]; if (!x) { t.intensity = 0; continue; } t.position.copy(x.l.pos); t.color.copy(x.l.color); t.distance = x.l.range; const f = 1 - x.l.flicker * (0.5 + 0.5 * Math.sin(this.time * 11 + x.l.seed) * Math.sin(this.time * 7.3 + x.l.seed * 2.1)); t.intensity = x.l.power * f * (1 - THREE.MathUtils.smoothstep(x.d, 24, 34)) * (L.length > 4 ? 1 - THREE.MathUtils.smoothstep(x.d, (L[4]?.d ?? 99) * 0.8, L[4]?.d ?? 99) * 0.9 : 1); } }
  playShot(s: { from: number[]; to?: number[]; look: number[]; look2?: number[]; t?: number }) { const v = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]); this.cine = { from: v(s.from), to: v(s.to ?? s.from), l0: v(s.look), l1: v(s.look2 ?? s.look), t: 0, d: s.t ?? 5 }; this.post.snapExposure = true; return new Promise<void>(r => setTimeout(r, (s.t ?? 5) * 1000)); }
  endShots() { this.cine = null; this.player.apply(0); this.post.snapExposure = true; }
  memory() { const m = this.r.info.memory; return { geometries: m.geometries, textures: m.textures, programs: this.r.info.programs?.length, arrays: +(this.stage?.mats.bytes / 1e6 || 0).toFixed(1) + ' MB' }; }
}
