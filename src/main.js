import { Vector3, Matrix4, Matrix3 } from 'three';
// Entry point.
import { Renderer } from './render/renderer.js';
import { Game, Character } from './game/game.js'; import { B } from './actors/skeleton.js';
import { initPhysics } from './physics/jolt.js';
import { loadProps } from './world/props.js';
const q = new URLSearchParams(location.search), canvas = document.getElementById('game');
const R = new Renderer(canvas, { keep: q.has('shot') }); window.__br = { R };
const fit = () => R.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 2)); fit(); addEventListener('resize', fit);
(async () => {
  await Promise.all([initPhysics(), loadProps()]); const G = new Game(R, canvas), W = G.world; Object.assign(window.__br, { G, W, THREE: { Vector3, Matrix4, Matrix3 }, Character, B });
  W.rounds = +(q.get('rounds') || 24); const t0 = performance.now(); let last = '';
  for (const [p, msg] of G.load(q.get('level') || 'lobby', +(q.get('seed') || 7))) { if (msg !== last) { console.log(Math.round(performance.now() - t0), msg); last = msg; } void p; }
  await Promise.all([W.ready(), G.weapons.show(), q.has('mute') ? 0 : G.audio.load()]); console.log('loaded', Math.round(performance.now() - t0)); G.state = 'play'; window.__br.step = (dt) => G.frame(dt); window.__br.ready = true;
  if (q.has('shot')) return; canvas.addEventListener('click', () => { G.input.lock(); G.audio.unlock(); }); let prev = performance.now(); const loop = (t) => { const dt = Math.min(0.1, (t - prev) / 1000); prev = t; G.frame(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
})();
