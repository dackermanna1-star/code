// Entry point.
import { Renderer } from './render/renderer.js';
import { World } from './world/world.js';
const q = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const R = new Renderer(canvas, { keep: q.has('shot') });
const W = new World(R);
window.__br = { R, W };
const fit = () => R.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 2)); fit(); addEventListener('resize', fit);
(async () => {
  W.rounds = +(q.get('rounds') || 24); const t0 = performance.now(); let last = '';
  for (const [p, msg] of W.load(q.get('level') || 'lobby', +(q.get('seed') || 7))) { if (msg !== last) { console.log(Math.round(performance.now() - t0), msg); last = msg; } if (__DEV__ && q.has('shot')) continue; void p; }
  await W.ready(); const s = W.level.start; R.camera.position.set(s.x, 1.62, s.z); R.camera.rotation.set(0, s.yaw, 0, 'YXZ'); console.log('loaded', Math.round(performance.now() - t0)); window.__br.ready = true;
  if (q.has('shot')) return; let prev = performance.now(); const loop = (t) => { const dt = Math.min(0.05, (t - prev) / 1000); prev = t; W.update(dt); R.camera.rotation.y += dt * 0.1; R.render(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
})();
