// Entry point: loads what everything needs, then moves between the first screen, the floors and the menus.
import { GENS } from './world/world.js';
import { THEMES } from './world/themes.js';
import { Vector3, Matrix4, Matrix3 } from 'three';
import CSS from './ui/ui.css';
import { Renderer } from './render/renderer.js';
import { Game, Character } from './game/game.js';
import { Attract } from './game/attract.js';
import { B } from './actors/skeleton.js';
import { initPhysics } from './physics/jolt.js';
import { loadProps } from './world/props.js';
import { assets } from './core/assets.js';
import { settings, store } from './core/settings.js';
import { HUD } from './ui/hud.js';
import { Screens } from './ui/screens.js';
import { el } from './ui/dom.js';

const q = new URLSearchParams(location.search), test = q.has('shot'), canvas = document.getElementById('game'); const css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css);
const root = el('div', '', '', document.body); root.id = 'page';
const fonts = async () => { await Promise.all([['Barlow Condensed', 500, 'barlow500'], ['Barlow Condensed', 700, 'barlow700'], ['IBM Plex Mono', 500, 'plex500']].map(async ([n, w, f]) => { const face = new FontFace(n, await assets.bytes(`ui/${f}.woff2`), { weight: w }); document.fonts.add(await face.load()); })); };

class App {
  constructor(G, R) {
    this.g = G; this.R = R; this.ui = new Screens(G, root, this); this.hud = new HUD(G, root); this.attract = new Attract(G); G.systems.push(this.attract); this.still = 0; this.inRun = false;
    G.on('run', (s) => { if (s === 'load') { this.hud.show(false); if (!G.fresh) this.ui.loading(G.run.theme, G.run.depth); } else if (s === 'arrive') { this.inRun = true; this.ui.close(); this.hud.show(true); if (!test) setTimeout(() => { if (!G.input.locked && G.state === 'play' && !this.ui.open) this.pause(); }, 800); } }); // the browser hands over the mouse a moment later
    G.on('gameover', () => this.over(false)); G.on('won', () => this.over(true)); G.input.onLock = (on) => { if (!on && G.state === 'play' && !this.ui.open && !test) this.pause(); };
    addEventListener('keydown', (e) => { if (e.code === 'KeyB' && !e.repeat && !e.defaultPrevented && G.state === 'play' && !this.ui.open && G.player.alive) this.shop(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play' && !this.ui.open) this.pause(); });
  }
  soft(on) { canvas.classList.toggle('soft', on); this.still = 3; }
  // the first key press also lets the browser play sound
  wake() { this.g.audio.unlock(); this.ui.main(); this.g.audio.score.set('calm', 0.35); this.g.fade(0, 1.5); }
  async menu() {
    const G = this.g; G.input.unlock(); this.inRun = false; this.soft(false); this.hud.show(false); G.run.set('idle'); if (!G.fresh) { this.ui.loading('lobby', 0); await G.enter('lobby', (Math.random() * 1e9) | 0); G.fresh = true; } G.state = 'menu'; this.attract.start(this.ui); this.ui.main(); G.audio.score.set('calm', 0.35);
  }
  async start(depth = 1, cash = null) { const G = this.g; G.audio.unlock(); G.input.lock(); this.soft(false); this.attract.stop(); if (depth > 1) G.fresh = false; await this.into(() => G.run.start(depth, cash)); }
  // a floor that cannot be built must never leave a frozen bar behind: the run is saved before loading, so reloading picks it up there
  async into(f) { try { await f(); } catch (e) { console.error(e); this.g.input.unlock(); this.ui.broken(); } }
  async resume() { const G = this.g, s = store.get('save', null); if (!s) return this.start(); G.audio.unlock(); G.input.lock(); this.soft(false); this.attract.stop(); G.fresh = false; await this.into(() => G.run.resume(s)); }
  async deeper() { const G = this.g; G.input.lock(); this.soft(false); await this.into(() => G.run.enter(G.run.depth + 1)); }
  pause() { const G = this.g; if (G.state !== 'play') return; G.state = 'pause'; this.soft(true); this.hud.show(false); this.ui.pause(); }
  unpause() { const G = this.g; G.input.lock(); G.audio.unlock(); G.state = 'play'; this.soft(false); this.ui.close(); this.hud.show(true); }
  shop(on) { const G = this.g; if (on) { if (!G.run.safe) { this.hud.note('THE QUARTERMASTER ONLY ANSWERS BETWEEN WAVES'); return; } G.state = 'pause'; G.shopping = true; this.soft(true); this.hud.show(false); this.ui.shop(); G.input.unlock(); this.g.emit('ui', ['velcro', 0.6]); } else { G.shopping = false; this.unpause(); } }
  over(won) { const G = this.g; G.input.unlock(); this.hud.show(false); this.ui.over(won); this.canv = 1; canvas.classList.add('soft'); }
  // a setting changed: what has to hear about it
  applied(k) { const R = this.R; if (k === 'quality') R.setPreset(settings.quality); if (k === 'dynamic' && !settings.dynamic) { R.dyn = 1; R.alloc(); } if (k === 'bodycam') R.camK = settings.bodycam; this.still = 14; }
  run() {
    const G = this.g, R = this.R; let prev = performance.now(); const loop = (t) => {
      requestAnimationFrame(loop); const ms = t - prev; if (settings.cap && ms < 1000 / 60 - 4.5) return; prev = t; const dt = Math.min(0.1, ms / 1000); if (G.state === 'load') { this.ui.progress(G.loading.k, G.loading.msg); return; }
      if (G.state === 'pause') { if (this.still > 0) { this.still--; G.frame(1 / 120); } else G.audio.frame(dt); return; } if (this.ui.name === 'any' && this.idle++ % 2) return; G.frame(dt); this.hud.frame(dt); if (settings.dynamic) R.govern(ms);
    }; this.idle = 0; requestAnimationFrame(loop);
  }
}

const R = new Renderer(canvas, { keep: test }); window.__br = { R }; R.setPreset(q.get('quality') || settings.quality); R.camK = settings.bodycam;
const fit = () => { R.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 2)); if (app) app.still = 14; }; let app = null; fit(); addEventListener('resize', fit);
(async () => {
  const early = new Screens({ emit() {} }, root, {}); if (!test) { await fonts().catch(() => {}); early.boot(); assets.onProgress = (d, w) => early.progress(0.04 + 0.2 * Math.min(1, d / Math.max(w, 40))); await new Promise((r) => setTimeout(r, 30)); } else await fonts().catch(() => {});
  await Promise.all([initPhysics(), loadProps()]); const G = new Game(R, canvas), W = G.world; early.root.remove(); app = new App(G, R); Object.assign(window.__br, { G, W, app, ui: app.ui, hud: app.hud, THREE: { Vector3, Matrix4, Matrix3 }, Character, B, GENS, THEMES }); W.rounds = +(q.get('rounds') || 24); const seed = +(q.get('seed') || (test ? 7 : (Math.random() * 1e9) | 0));
  if (test) { const t0 = performance.now(); for (const [p, msg] of G.load(q.get('level') || 'lobby', seed)) void p, msg; await Promise.all([W.ready(), G.weapons.show(), q.has('mute') ? 0 : G.audio.load()]); console.log('loaded', Math.round(performance.now() - t0)); G.state = 'play'; window.__br.step = (dt) => G.frame(dt); window.__br.ready = true; return; }
  app.ui.boot(); app.ui.progress(0.24, 'reaching level 0'); const sound = G.audio.load(); const tick = setInterval(() => { if (G.loading) app.ui.progress(0.24 + 0.7 * G.loading.k, G.loading.msg); }, 60); await G.enter('lobby', seed); app.ui.progress(0.95, 'tuning the microphone'); await sound; clearInterval(tick); app.ui.progress(1); G.fresh = true; G.state = 'menu'; app.attract.start(app.ui); app.ui.any(); G.fade(0, 2.4); app.run(); window.__br.ready = true;
})().catch((e) => { console.error(e); const m = el('div', '', '', document.body); m.style.cssText = 'position:fixed;left:7%;bottom:12%;max-width:60ch;font:500 16px/1.5 Menlo,monospace;color:#f3ecdb;z-index:9'; m.textContent = `The recording is damaged and cannot be played. ${e && e.message ? e.message : e}. A current Chrome, Edge, Firefox or Safari with WebGL 2 is needed.`; });
