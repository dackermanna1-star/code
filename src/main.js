import { App } from './app.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
const $ = q => document.querySelector(q), store = { get(k) { try { return localStorage.getItem('ward.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('ward.' + k, v); } catch { } } };
const canvas = $('#view'), ui = $('#ui'), mobile = matchMedia('(pointer: coarse)').matches; const TIER = { low: { q: { shadows: 2, shSize: 1024, ssr: false, dof: false, vol: 2 }, px: .95e6, fx: .5 }, medium: { q: { shadows: 3, shSize: 1536, ssr: true, dof: true, vol: 2 }, px: 1.5e6, fx: .8 }, high: { q: { shadows: 4, shSize: 2048, ssr: true, dof: true, vol: 2 }, px: 2.4e6, fx: 1 } };
let tier = store.get('tier') || (mobile ? 'low' : 'high'); if (!TIER[tier]) tier = 'high'; const T = TIER[tier]; const audio = new Audio(), input = new Input(canvas); let app, state = 'load', last = 0, ds = 1, ft = 16, slow = 0, fast = 0, cap = 1, vol = +(store.get('vol') ?? .9);
const show = s => { document.body.dataset.s = s; state = s; input.on = s === 'play'; };
const bar = f => { $('#bar i').style.transform = `scaleX(${f})`; };
function size() { const d = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight; let w = Math.round(W * d), h = Math.round(H * d); const k = Math.min(1, Math.sqrt(T.px / (w * h))); if (app) { app.R.scale = k * ds; app.R.resize(w, h); } }
function frame(now) {
  requestAnimationFrame(frame); const raw = now - last; last = now; if (state === 'load' || state === 'pause' || document.hidden) return; const dt = Math.min(.05, Math.max(.001, raw / 1000)), g = app.g; if (raw < 200) ft += (raw - ft) * .06;
  // hold frame rate by trading resolution, never the other way round
  if (raw < 200) { if (ft > 21) { if (++slow > 45 && ds > .45) { cap = Math.max(.45, ds * .97); ds = Math.max(.45, ds * .86); slow = 0; fast = 0; ft = 16; size(); } } else { slow = Math.max(0, slow - 1); if (ft < 17.4 && ds < cap - .01 && ++fast > 420) { ds = Math.min(cap, ds * 1.08); fast = 0; size(); } } }
  const I = input.read(g.player), idle = { x: 0, y: 0 }; if (input.start) { input.start = 0; if (state === 'play') return pause(true); } app.step(dt, state === 'play' ? I : idle); audio.update(dt, { x: g.cam.at[0] * .4 + g.player.x * .6, y: g.player.y + 1, under: g.player.under && g.player.st === 'swim' }, { emit: g.emit, env: g.env, ch: g.ci }); if (state === 'play' || g.done) for (const e of g.ev) audio.event(e, { x: g.cam.at[0] * .4 + g.player.x * .6, y: g.player.y + 1 }); g.ev.length = 0; app.draw(dt);
  if (state === 'title' && input.any) begin(); if (g.done && state === 'play') ending();
}
function begin() { if (state !== 'title') return; audio.start(); audio.setVol(vol); show('play'); $('#hint').classList.add('on'); setTimeout(() => $('#hint').classList.remove('on'), 11000); app.g.begin && app.g.begin(); input.any = 0; }
function pause(p) { if (p && state === 'play') { show('pause'); audio.suspend(true); $('#resume').focus(); } else if (!p && state === 'pause') { show('play'); audio.suspend(false); last = performance.now(); } }
function ending() { show('end'); store.set('cp', 0); store.set('done', 1); }
function chapters() { const el = $('#chap'), g = app.g, best = Math.max(+(store.get('best') || 0), g.cp); el.innerHTML = ''; g.chap.forEach((c, i) => { const k = g.checks.findIndex(q => q.ch === i), ok = k >= 0 && (k <= best || store.get('done')), b = document.createElement('button'); b.textContent = c.name; b.disabled = !ok; b.onclick = () => { pause(false); g.fadeTo(1, 2); setTimeout(() => g.respawn(k), 600); }; el.append(b); }); }
async function boot() {
  try { app = new App(canvas, { quality: T.q, fx: T.fx }); size(); const parts = [0, 0], up = () => bar(parts[0] * .8 + parts[1] * .2); await Promise.all([app.load(f => { parts[0] = f; up(); }), audio.load('./assets/snd/', f => { parts[1] = f; up(); })]); } catch (e) { $('#msg').textContent = e.message; $('#msg').hidden = false; console.error(e); return; }
  const g = app.g; g.onCheck = i => { store.set('cp', i); store.set('best', Math.max(i, +(store.get('best') || 0))); }; const cp = +(store.get('cp') || 0); if (cp > 0 && cp < g.checks.length) { g.respawn(cp); $('#go').textContent = 'Continue'; $('#fresh').hidden = false; } else g.respawn(0); size(); g.fade[3] = 1; show('title'); last = performance.now(); requestAnimationFrame(frame);
}
addEventListener('resize', size); $('#go').onclick = begin; $('#fresh').onclick = () => { app.g.respawn(0); begin(); }; $('#resume').onclick = () => pause(false); $('#again').onclick = () => { app.g.replay ? app.g.replay() : location.reload(); }; $('#vol').value = vol; $('#vol').oninput = e => { vol = +e.target.value; store.set('vol', vol); audio.setVol(vol); }; $('#tier').value = tier; $('#tier').onchange = e => { store.set('tier', e.target.value); location.reload(); }; $('#full').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => { }); };
addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') { chapters(); pause(true); } else pause(false); } }); document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') { chapters(); pause(true); } }); $('#menu').onclick = () => { chapters(); pause(true); };
boot();
