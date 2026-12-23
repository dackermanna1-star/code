// Page start: loading card, then the title screen and the frame loop.
import { Game } from './main.js';
const $ = q => document.querySelector(q), load = $('#load');
const fail = (h, p) => { $('#load h2').textContent = h; $('#loadnote').textContent = p; };
addEventListener('error', e => { if (load.isConnected) fail('Won\u2019t start', e.message || 'Something went wrong while loading.'); });
(async () => {
  const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return fail('No WebGL', 'This game needs WebGL 2. Try a current version of Chrome or Safari with hardware acceleration on.'); gl.getExtension('WEBGL_lose_context')?.loseContext();
  const Q = new URLSearchParams(location.search), test = Q.has('test'); if (test) { const { setSetting } = await import('./core/settings.js'); setSetting('quality', Q.get('q') || 'low'); }
  const g = window.game = new Game($('#view')); try { await g.load(p => { $('.bar i').style.width = Math.round(p * 100) + '%'; $('#pct').textContent = Math.round(p * 100) + '%'; }); } catch (e) { console.error(e?.stack || e); return fail('Won\u2019t start', 'A file did not load. Reload the page to try again.'); }
  g.manual = test; g.toTitle(); g.titleReady = true; const wake = () => { g.audio.start(); if (g.title && !g.audio.mus) g.audio.themeMusic(true, false); }; addEventListener('pointerdown', wake, { once: true }); addEventListener('keydown', wake, { once: true }); let last = performance.now(); const loop = n => { const dt = Math.min(.05, (n - last) / 1000); g.view.adapt((n - last) / 1000); last = n; if (!g.manual) { try { g.step(dt); if (!g.paused || g.dirty !== g.view.w) g.draw(dt); } catch (e) { if (!g.err) console.error(e.stack || e); g.err = (g.err || 0) + 1; } } requestAnimationFrame(loop); }; requestAnimationFrame(loop); load.style.opacity = 0; setTimeout(() => load.remove(), 1100);
  document.addEventListener('visibilitychange', () => { if (document.hidden && g.playing && !g.ui.modal && !g.busy) g.ui.menus.pause(); });
})();
