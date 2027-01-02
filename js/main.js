// Boot, streaming, input, and the frame loop.
import { Renderer, QUALITY, T } from './renderer.js';
import { loadWorld } from './assets.js';
import { buildSpecies, makeChunk, CH } from './forest.js';
import { Atmosphere } from './atmosphere.js';
import { Player } from './player.js';
import { Effects, Lamps } from './fx.js';
import { findStart, ground, creek } from './terrain.js';
import { Soundscape } from './audio.js';
import { UI } from './ui.js';
import { Herd, Beast } from './animals/herd.js';
import { Zoo } from './animals/zoo.js';
import * as moves from './animals/moves.js';
import { clamp } from './util.js';

const params = new URLSearchParams(location.search), TEST = params.has('test'), base = new URL('../assets/', import.meta.url).href;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('igarape.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('igarape.' + k, JSON.stringify(v)); } catch { } } };

/** Picks a preset from the GPU name. Apple M-series Airs and integrated chips get the budgeted one. */
function guessQuality() {
  const c = document.createElement('canvas').getContext('webgl2'); if (!c) return null; const e = c.getExtension('WEBGL_debug_renderer_info'), n = e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; c.getExtension('WEBGL_lose_context')?.loseContext();
  if (/Mobi|Android|iPhone|iPad/.test(navigator.userAgent) || navigator.maxTouchPoints > 2 && /Mac/.test(navigator.platform) && !/Apple M/.test(n)) return 'low'; if (/Apple M\d+ (Pro|Max|Ultra)|RTX|RX [67]\d\d\d|RX 9\d\d\d|Arc A7|Arc B/.test(n)) return 'high'; if (/Intel.*(HD|UHD) Graphics/.test(n)) return 'low'; return 'balanced';
}

class Game {
  constructor() { this.set = { quality: store.get('quality', 'auto'), fps: store.get('fps', 60), sens: store.get('sens', 1), fov: store.get('fov', 68), volume: store.get('volume', .9), bright: store.get('bright', 0), stats: params.has('stats') || store.get('stats', false) }; this.chunks = new Map(); this.queue = []; this.gen = null; this.atm = new Atmosphere(); this.player = new Player(findStart()); this.player.sens = this.set.sens; this.player.view.fov = this.set.fov; this.lamps = new Lamps(); this.audio = new Soundscape(base + 'audio/'); this.playing = false; this.ui = new UI(this); this.stepI = 0; this.wadeI = 0; this.perf = { ms: 16.7, acc: 0, n: 0, good: 0, wait: 6, fps: 0 }; this.dirty = 0; }
  get quality() { const q = params.get('q') || this.set.quality; return QUALITY[q] ? q : (this.auto ||= guessQuality() || 'low'); }
  save(k, v) { this.set[k] = v; store.set(k, v); }

  async start() {
    if (!document.createElement('canvas').getContext('webgl2')) { this.ui.fail('This forest needs WebGL 2. Please open it in a current version of Chrome, Edge, Firefox or Safari.'); return; }
    await this.initGPU(); this.ui.ready(); if (!TEST) requestAnimationFrame(t => this.loop(t));
  }
  async initGPU() {
    const old = document.getElementById('view'), cv = document.createElement('canvas'); cv.id = 'view'; old.replaceWith(cv); this.canvas = cv; this.ui.bindCanvas(cv); const q = QUALITY[this.quality]; const gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (this.canvas === cv) this.ui.fail('The graphics driver reset. Reload the page to go back in, and choose a lower quality in the menu if it happens again.'); });
    const { tex, scans, zoo } = await loadWorld(gl, q, base, p => this.ui.progress(p * .86)); this.species = buildSpecies(scans); this.R = new Renderer(cv, q, tex, this.species.list); const was = this.R0; this.R.herd = new Herd(this.R, q, zoo, base + 'animals/'); this.zoo ||= new Zoo(this); this.zoo.tune(); this.zoo.moveIn(was); this.R0 = this.R.herd; this.R0.prefetch(); this.fx = new Effects(this.R); this.atm.onThunder = (km, a) => this.audio.thunder(km, a); this.player.onStep = s => this.step(s); this.size();
    for (const c of this.chunks.values()) if (c.inst) this.R.addGround(c); this.stream(true); const n = this.queue.length + 1; while (this.queue.length || this.gen) { this.work(28); this.ui.progress(.86 + .12 * (1 - this.queue.length / n)); await new Promise(r => setTimeout(r)); } this.dirty = 1; if (!TEST) await this.warm();
    for (let i = 0; i < (TEST ? 1 : 3); i++) { this.frame(.016); await new Promise(r => setTimeout(r)); } this.ui.progress(1);
  }
  /** Draws one hidden frame with each light and with rain, so their shaders are compiled before they are needed. */
  async warm() { const L = this.lamps, a = this.atm, was = [L.sel, L.on, L.burn, L.glow], cur = { ...a.cur }, w = [a.wet, a.puddle]; for (const k of ['torch', 'flashlight']) { Object.assign(L, { sel: k, on: true, burn: k === 'torch' ? 1 : 0, glow: 1 }); a.cur.rain = 1; this.frame(.001); await new Promise(r => setTimeout(r)); } [L.sel, L.on, L.burn, L.glow] = was; L.kind = null; a.cur = cur; [a.wet, a.puddle] = w; this.R.reset = 4; this.snap = true; }
  async changeQuality(q) { this.save('quality', q); this.ui.busy(true); const was = this.playing; this.playing = false; this.hold = true; for (const c of this.chunks.values()) c.mesh = null; const old = this.canvas.getContext('webgl2'); await this.initGPU(); old?.getExtension('WEBGL_lose_context')?.loseContext(); this.hold = false; this.ui.busy(false); this.playing = was; }
  size() { const w = innerWidth, h = innerHeight; this.R.resize(Math.max(2, w), Math.max(2, h), devicePixelRatio || 1); }

  /** Keeps the forest around the walker; generation is sliced so it never costs more than a couple of ms per frame. */
  stream(force) {
    const px = Math.floor(this.player.pos.x / CH), pz = Math.floor(this.player.pos.z / CH); if (!force && px === this.sx && pz === this.sz) return; this.sx = px; this.sz = pz; const R = Math.ceil((QUALITY[this.quality].view + 8) / CH), want = []; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = Math.hypot(i, j); if (d > R + .3) continue; const k = (px + i) + ',' + (pz + j); if (!this.chunks.has(k)) want.push([d, px + i, pz + j, k]); } this.queue = want.sort((a, b) => a[0] - b[0]);
    for (const [k, c] of this.chunks) if (Math.hypot(c.cx - px, c.cz - pz) > R + 2.2) { this.R.dropGround(c); this.chunks.delete(k); }
  }
  work(ms) { const t = performance.now(); while (performance.now() - t < ms) { if (!this.gen) { const n = this.queue.shift(); if (!n) return; if (this.chunks.has(n[3])) continue; this.gen = { k: n[3], g: makeChunk(n[1], n[2], this.species.by) }; } const s = this.gen.g.next(); if (s.done) { const c = s.value; this.chunks.set(this.gen.k, c); this.R.addGround(c); this.gen = null; if (Math.hypot(c.x - this.player.pos.x, c.z - this.player.pos.z) < 60) this.dirty = 1; } } }

  step(s) { this.audio.step(s, this.atm); const U = this.R.U; if (s.surface === 'water') { U.uWade.value[this.wadeI++ % 6].set(s.x, s.z, this.atm.time, clamp(.35 + s.v * .3)); } else { const v = U.uSteps.value[this.stepI++ % 24]; v.set(s.x, s.z, -s.heading, s.surface === 'mud' ? 1 : .55); } }
  lampKey(k) { const was = this.lamps.on, ws = this.lamps.sel; k === 'toggle' ? this.lamps.toggle() : this.lamps.select(k); const l = this.lamps; this.audio.lamp(l.on ? l.sel : null, was ? ws : null); this.ui.hint(l.on ? (l.sel === 'torch' ? 'Torch' : 'Flashlight') : 'Lights out'); }

  frame(dt) {
    const a = this.atm, p = this.player, R = this.R, U = R.U; a.exposure = this.set.bright; a.update(dt, this.playing || TEST); this.stream(); this.work(this.playing ? 2.2 : 5); const view = p.update(dt, this.chunks); view.fov = this.set.fov; if (innerHeight > innerWidth) view.fov = Math.min(88, view.fov * 1.22); U.uPlayer.value.set(p.pos.x, p.y, p.pos.z, .85);
    const env = a.apply(U, this.lamps.on); env.lamp = this.lamps.update(dt, view, p.speed, p.phase, env, U, a.gust, a.cur.rain); env.heldOn = this.lamps.sel === 'torch' && (this.lamps.on || this.lamps.burn > .02); env.dirtyCanopy = this.dirty > 0 && !this.gen && !this.queue.length; if (env.dirtyCanopy) this.dirty = 0; env.snap = this.snap; this.snap = false; this.fx.update(env, this.lamps, view.fov); if (this.playing || TEST) this.zoo.update(dt, env); env.posed = () => this.fx.eyes(this.zoo.shine); R.render(view, this.chunks, env, dt); this.env = env; this.audio.update(dt, this, env);
  }
  loop(t) {
    requestAnimationFrame(t => this.loop(t)); if (this.hold || document.hidden) { this.last = t; return; } const cap = this.playing ? this.set.fps : this.ui.first ? 15 : 30, gap = 1000 / cap; if (this.last && cap < 60 && t - this.last < gap - 3) return; const raw = t - (this.last || t - 16); this.last = t; this.frame(Math.min(raw / 1000, .07)); if (this.playing) this.tune(raw, gap);
  }
  /** Fanless laptops slow down as they warm up. Trade resolution for smoothness, and try to win it back patiently. */
  tune(raw, gap) {
    const P = this.perf; if (raw > 250) return; P.acc += raw; P.n++; if (P.acc < 900) return; const ms = P.acc / P.n; P.ms = ms; P.fps = 1000 / ms; P.acc = P.n = 0; const q = this.R.q, s = this.R.scale; if (this.set.stats) this.ui.stats(`${P.fps.toFixed(0)} fps   ${this.R.w}×${this.R.h} → ${this.R.W}×${this.R.H}   ${(this.R.stats.tris / 1e6).toFixed(2)}M tris   ${this.R.stats.calls} draws   ${this.quality}`);
    const goal = Math.max(gap, 16.7); if (ms > goal * 1.16 && s > q.minScale) { this.R.setScale(Math.max(q.minScale, s * (ms > goal * 1.5 ? .84 : .93))); P.good = 0; P.wait = Math.min(60, P.wait * 1.6); } else if (ms < goal * 1.05 && s < q.scale) { if (++P.good > P.wait) { this.R.setScale(Math.min(q.scale, s + .04)); P.good = 0; } } else P.good = 0;
    if (ms > goal * 1.7 && s <= q.minScale && !this.told && this.playing) { this.slow = (this.slow || 0) + 1; if (this.slow > 7) { this.told = true; this.ui.hint(this.quality === 'low' ? 'Running slowly here. A 30 fps limit in the menu will feel steadier.' : 'Running slowly here. Try Low quality in the menu (Esc).', 7000); } } else this.slow = 0;
  }
}
const game = new Game(); window.addEventListener('resize', () => { clearTimeout(game.rz); game.rz = setTimeout(() => game.R && game.size(), 120); });
if (TEST || params.has('debug')) { window.game = game; window.T = T; window.Beast = Beast; window.moves = moves; import('./animals/zoo.js').then(m => { window.CASTX = m.RESIDENTS; window.ENTERX = m.ENTER; }); window.ter = { ground, creek }; }
game.start().catch(e => { console.error(e); game.ui.fail('The forest could not load: ' + e.message + '. Check your connection and reload.'); });
