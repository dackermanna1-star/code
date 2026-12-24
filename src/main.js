import * as THREE from '../vendor/three.module.min.js';
import { World } from './world.js';
import { Governor } from './pipeline.js';
import { Sim } from './sim.js';
import { Player } from './player.js';
import { Audio } from './audio.js';
import { UI, store } from './ui.js';

const BASE = 'assets/', TOTAL = 27.6e6, qs = new URLSearchParams(location.search), canvas = document.getElementById('view');

const App = {
  canvas, comfort: { volume: 1, sens: 1, shake: 1, ...store.get('comfort', {}) }, muted: false, entered: false, time: 40, cap: 60, soft: false, fms: 16, cpu: 0,

  pickTier() { const s = qs.get('q') || store.get('tier', null); if (['low', 'medium', 'high', 'ultra'].includes(s)) return s; const gl = this.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'), n = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; if (/SwiftShader|llvmpipe|Intel|Mali|Adreno/i.test(n) || matchMedia('(pointer:coarse)').matches) return 'low'; if (/M[1-9]\d* (Pro|Max|Ultra)|RTX|RX [67]\d{3}|M[3-9]\b/i.test(n)) return 'high'; return 'medium'; },

  async boot() {
    try { this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); } catch { return this.fatal('This needs WebGL 2', 'Your browser could not start a WebGL 2 context. Try a current version of Safari or Chrome, with hardware acceleration switched on.'); }
    const r = this.renderer, gl = r.getContext(); if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return this.fatal('This graphics chip is too old', 'The simulator needs floating-point render targets, which this device does not offer.'); gl.getExtension('OES_texture_float_linear'); r.autoClear = false; r.setClearColor(0, 1); r.info.autoReset = true; r.debug.checkShaderErrors = qs.has('debug');
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.dead = true; this.ui?.fail('The graphics driver stopped', 'The browser took the graphics context away, usually because memory ran short. Reload the page, and choose a lower quality in Settings.'); });
    this.audio = new Audio(BASE); this.world = new World(r, BASE); let got = 0; const bytes = n => { got += n; this.ui?.progress(Math.min(.86, got / TOTAL * .86)); };
    this.sim = new Sim({ height: () => 0 }); Object.assign(this.sim.p, store.get('impact', {}), { rate: 1 }); for (const k of ['distance', 'approach', 'diameter', 'velocity', 'angle']) if (qs.has(k)) this.sim.p[k] = +qs.get(k); this.sim.configure(); this.tier = this.pickTier();
    this.player = { release() { } }; this.ui = new UI(this); const snd = this.audio.prefetch(bytes); await this.world.load(bytes, this.tier === 'low'); this.sim.hf = this.world.hf; const pl = this.player = new Player(canvas, this.world.hf); this.applyComfort(); pl.onLock = on => { this.ui.live(!on); if (on) this.ui.panel(false); }; pl.onFly = on => this.ui.fly(on); pl.onHit = k => this.audio.fall(k); pl.onStep = run => this.audio.foot(run, this.sim.t > this.sim.Tb);
    this.ui.progress(.88, 'Growing the trees'); await new Promise(f => setTimeout(f, 30)); await this.world.build(this.tier); this.size(); this.gov = new Governor(this.world.pipe); this.adapt(store.get('adapt', true)); this.ui.progress(.92, 'Preparing the light'); await this.world.compile(); await this.warm(); this.ui.progress(1); await Promise.race([snd, new Promise(f => setTimeout(f, 4000))]);
    new ResizeObserver(() => { this.size(); this.ui.layoutTicks(); }).observe(canvas); document.addEventListener('visibilitychange', () => { this.last = 0; if (this.entered) this.audio.suspend(document.hidden || this.sim.paused); });
    canvas.classList.add('on'); this.ui.loaded(() => { this.entered = true; pl.enabled = true; this.audio.setVolume(this.comfort.volume); this.audio.start(); pl.lock(); canvas.focus({ preventScroll: true }); }); this.ready = true; if (!qs.has('manual')) requestAnimationFrame(this.loop);
  },
  fatal(a, b) { UI.prototype.fail(a, b); },
  // touch every program and pipeline state once behind the loading screen
  async warm() { const s = this.sim, w = this.world; this.step(.016); s.start(0, 0); for (const t of [-2, .5, s.Tb + .6, s.Tb + 14, s.tE + 8]) { s.t = t; s.step(0, this.player.cam); w.fx.setHits(s.hits); w.pipe.reset = 1; w.frame(s, this.player, this.time, .016, { fade: 0 }); await new Promise(f => setTimeout(f, 0)); } s.reset(); w.pipe.reset = 2; },
  size() { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; this.world.pipe.resize(w, h, window.devicePixelRatio || 1); this.world.pipe.reset = 2; },

  begin() { const s = this.sim; if (s.running) return this.reset(); const p = this.player.pos; s.start(p.x, p.z); this.world.fx.setHits(s.hits); this.audio.flush(); this.audio.suspend(false); },
  pause() { const s = this.sim; if (!s.running) return; s.paused = !s.paused; this.audio.suspend(s.paused); },
  reset() { this.sim.reset(); this.audio.flush(); this.audio.suspend(false); this.world.pipe.reset = 2; const p = this.player; if (!p.fly) p.pos.y = this.world.hf.height(p.pos.x, p.pos.z) + 1.72; },
  seek(t) { const s = this.sim; if (!s.running) return; const j = Math.abs(t - s.t); s.t = t; if (j > .4) this.audio.flush(); else this.audio.lastT = null; this.player.knock = null; this.player.lastT = null; if (j > .4) { this.world.pipe.reset = 1; this.world.pipe.volReset = 2; } },
  reconfigure() { const s = this.sim, t = s.t, a = Math.max(-s.p.approach, t); s.configure(); s.makeHits(...s.origin); s.t = a; this.world.fx.setHits(s.hits); this.world.pipe.reset = 1; },
  rate(r) { this.sim.p.rate = r; }, applyComfort(k) { this.player.sens = this.comfort.sens; this.player.falls = this.comfort.falls !== false; if ((!k || k === 'volume') && !this.muted) this.audio.setVolume(this.comfort.volume); }, adapt(on) { if (!this.gov) return; this.gov.on = on; if (!on) { this.world.pipe.dyn = 1; this.world.pipe.internal(); } },
  async setTier(t, save) { if (save) store.set('tier', t); if (this.busy) return; this.busy = true; this.tier = t; this.ui.say('Rebuilding the forest at the new quality', 3); await new Promise(f => setTimeout(f, 60)); await this.world.build(t); this.size(); this.world.fx.setHits(this.sim.hits); this.gov = new Governor(this.world.pipe); this.gov.on = store.get('adapt', true); await this.world.compile(); this.last = 0; this.busy = false; },

  // one simulation + render step; `dt` is wall time in seconds
  step(dt) {
    const { sim, player, world } = this, k = sim.paused ? 0 : sim.running ? sim.p.rate : 1; this.time += dt * k; sim.step(dt, player.cam); const q = sim.quake; sim.quake = q * this.comfort.shake; sim.shake = this.comfort.shake; if (sim.aim(player.pos.x, player.pos.z)) world.fx.setHits(sim.hits); player.update(dt, sim, (x, z) => world.ground(x, z, sim), p => { world.forest.collide(p, sim); world.props.collide(p); }); sim.quake = q; sim.step(0, player.cam);
    const age = sim.age, run = sim.running && sim.t > 0; world.frame(sim, player, this.time, dt * (sim.paused ? 1 : 1), { fade: this.fade = Math.min(1, (this.fade ?? 0) + dt * 1.2), shock: run ? 2.2 * Math.exp(-Math.max(0, sim.t) * 2.2) + (age > 0 ? 3.4 * Math.exp(-age * 1.1) : 0) + 1.3 * Math.min(1.5, sim.jolt) : 0, daze: player.daze, lid: player.lid, ev: this.soft && run ? 1 - .72 * Math.exp(-sim.t / 5) : 1 });
  },
  loop: now => {
    const A = App; requestAnimationFrame(A.loop); if (A.dead || A.busy || document.hidden) return; if (!A.last) { A.last = now; return; } const ms = now - A.last; if (A.cap && ms < 1000 / A.cap - 3.5) return; A.last = now; const dt = Math.min(ms, 100) / 1000;
    const t0 = performance.now(); if (!A.entered) { const a = now * .00006; A.player.tYaw = .21 + Math.sin(a) * .10; A.player.tPitch = .045; } A.step(dt); A.audio.update(dt, A.sim, A.player.cam, A.player.yaw, A.world.inForest || 0, A.player.daze); A.cpu = (A.cpu || 0) * .92 + (performance.now() - t0) * .08; A.fms = (A.fms || 16) * .92 + ms * .08; A.gov.target = A.cap ? Math.max(1000 / A.cap, 16.7) : 16.7; A.gov.frame(ms); A.relief(ms); A.ui.frame(A.sim, now, A.player, A.perf);
  },
  // second line of defence once resolution is already at its floor: fewer blades and shorter mesh range
  relief(ms) { const g = this.gov, w = this.world; if (!g.on) { if (w.detail !== 1) w.setDetail(1); return; } if (w.pipe.dyn < .58 && g.ema > g.target * 1.17) { this.strain = (this.strain || 0) + ms; if (this.strain > 1800 && w.detail > .4) { w.setDetail(Math.max(.4, w.detail - .2)); this.strain = 0; } } else { this.strain = 0; if (w.pipe.dyn > .95 && w.detail < 1) { this.ease = (this.ease || 0) + ms; if (this.ease > 9000) { w.setDetail(Math.min(1, w.detail + .1)); this.ease = 0; } } } },
  perf: () => { const A = App, w = A.world, p = w.pipe, i = A.renderer.info, k = x => x > 1e6 ? (x / 1e6).toFixed(2) + ' M' : Math.round(x / 1e3) + ' k'; return `${(1000 / A.fms).toFixed(0)} fps   ${A.fms.toFixed(1)} ms   cpu ${A.cpu.toFixed(1)} ms\n${p.main.width}×${p.main.height} → ${p.W}×${p.H}   detail ${Math.round(w.detail * 100)}%\n${p.calls} draws   ${k(p.tris)} triangles\n${w.forest.stats.vis} far trees   ${i.memory.geometries} geometries`; },
};
window.app = App; // handy for automation: app.seek(12), app.step(1/60)
App.boot().catch(e => { console.error(e); UI.prototype.fail.call(null, 'The forest did not load', `Something went wrong while starting: ${e.message}. Check the connection and reload the page.`); });
