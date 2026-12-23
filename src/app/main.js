// Boot, settings and the frame loop.
import { initGL, caps, gl, programs, gpuBytes } from '../core/gl.js';
import { initAssets } from '../core/assets.js';
import { Renderer } from '../render/pipeline.js';
import { build } from '../world/world.js';
import { DEG, clamp, sat } from '../core/math.js';
import { quality, PRESETS, LIVE, guess } from './quality.js';
import * as Clock from './clock.js';
import { Walker } from './walker.js';
import { Sound } from './sound.js';
import { html as creditsHTML } from './credits.js';
import { installHooks } from './dev.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), store = { get(k, d) { try { const v = localStorage.getItem('camphor.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('camphor.' + k, JSON.stringify(v)); } catch { /* private windows */ } } };
const breathe = () => new Promise((r) => { let d = 0; const f = () => { if (!d) { d = 1; r(); } }; requestAnimationFrame(() => setTimeout(f)); setTimeout(f, 60); });
const say = async (t, p) => { if (t) $('msg').textContent = t; if (p != null) $('bar').style.transform = `scaleX(${p})`; await breathe(); };
const S = { hour: 10.3, haze: 0.5, q: 'auto', fov: 62, sound: true, bob: !matchMedia('(prefers-reduced-motion:reduce)').matches };
for (const k in S) S[k] = store.get(k, S[k]);

async function main() {
  window.__state = 'boot'; const cv = $('c'); await say('Opening the neighborhood', 0.02); if (!initGL(cv)) throw { ui: 'This page needs WebGL 2. Please open it in a current version of Chrome, Edge, Firefox or Safari with hardware acceleration turned on.' }; if (!caps.cbf) throw { ui: 'This graphics card cannot render to floating-point images, which the lighting here depends on.' };
  let lost = false; cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; fail('The browser reset the graphics card. Reload the page to continue; a lower picture quality in the settings helps if it happens again.'); S.q !== 'low' && store.set('q', 'low'); });
  initAssets(); const auto = S.q === 'auto', preset = Q.get('q') || (Q.has('test') ? 'test' : auto ? guess(caps.renderer) : S.q), q = quality(preset in PRESETS ? preset : 'high'); if (DEV) for (const [k, v] of Q) if (k in q) q[k] = isNaN(+v) ? v : +v;
  const R = new Renderer(cv, q), W = await build(R, q, say); R.setWorld(W); const cam = { pos: [0, 2, 0], yaw: 0, pitch: 0, fov: S.fov * DEG, near: 0.1, far: 6000, dir: [1, 0, 0] }; const size = () => { const d = Math.min(devicePixelRatio || 1, q.dpr); R.resize(Math.max(64, Math.round(innerWidth * d)), Math.max(64, Math.round(innerHeight * d))); };
  if (DEV && Q.has('test')) { Clock.apply(R, S.hour, S.haze); R.resize(innerWidth, innerHeight); return installHooks({ R, W, cam, q, cv, Q }); }
  // shaders compile in the background while the bar moves
  for (;;) { const n = programs.length, k = programs.filter((p) => p.ready).length; await say('Mixing the light', 0.72 + 0.14 * (k / n)); if (k === n) break; await new Promise((r) => setTimeout(r, 40)); }
  const walk = new Walker(cv, W.site, W.spawn), snd = new Sound(); walk.bob = S.bob; let hour = Q.has('t') ? +Q.get('t') || S.hour : S.hour; walk.sens = S.fov / 62; walk.update(0, cam); Clock.apply(R, hour, S.haze); size();
  const warm = q.name === 'low' ? 14 : 30; for (let i = 0; i < warm; i++) { R.giBoost = 9; R.frame(cam, 0.016); if (i === 0) gl.finish(); await say('Letting the sun in', 0.86 + (0.14 * (i + 1)) / warm); }

  // ------------------------------------------------------------------ interface
  const body = document.body, start = $('start'), panel = $('panel'), touch = matchMedia('(pointer:coarse)').matches || Q.has('touch'); body.classList.toggle('touch', touch); let mode = 'start', tt = 0; const show = (e, on) => { if (on) { e.hidden = false; void e.offsetWidth; } e.classList.toggle('off', !on); if (!on) setTimeout(() => e.classList.contains('off') && (e.hidden = true), 460); }, toast = (t, ms = 3600) => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), ms); };
  const go = (m) => { if (m === mode && m !== 'start') return; mode = m; show(start, m === 'start'); show(panel, m === 'panel'); body.classList.toggle('panel', m === 'panel'); walk.on = m === 'walk'; if (m !== 'walk') { walk.k = {}; if (document.pointerLockElement) document.exitPointerLock(); } if (m === 'panel') { credits(false); $('back').focus({ preventScroll: true }); } if (m === 'walk') { document.activeElement?.blur?.(); if (!touch) walk.lock(); snd.set(S.sound); if (!store.get('seen', false)) { store.set('seen', true); toast(touch ? 'Left thumb walks, right thumb looks around' : 'Press Esc for settings'); } } };
  $('keys').innerHTML = (touch ? [['Left thumb', 'walk'], ['Right thumb', 'look around'], ['Push the stick fully', 'jog']] : [['W A S D', 'walk'], ['Mouse', 'look around'], ['Shift', 'jog'], ['Esc', 'settings'], ['H', 'hide text'], ['P', 'save a photo'], ['M', 'sound']]).map(([a, b]) => `<li><b>${a}</b>${b}</li>`).join('');
  $('go').onclick = $('back').onclick = () => go('walk'); $('opts').onclick = $('gear').onclick = () => go('panel'); const credits = (on) => { $('main').style.display = on ? 'none' : 'contents'; $('credits').hidden = !on; if (on) { $('credits').innerHTML = creditsHTML(); $('uncred').onclick = () => credits(false); $('uncred').focus(); panel.scrollTop = 0; } }; $('cred').onclick = () => credits(true);
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== cv && mode === 'walk' && !touch && !walk.drag) go('panel'); });
  const setTime = (h) => { hour = clamp(h, 5, 22); const [a, b] = Clock.label(hour); $('clock').innerHTML = `${a}<small>${b}</small>`; $('when').textContent = Clock.describe(hour); $('time').value = hour; Clock.apply(R, hour, S.haze); for (const e of $('times').children) e.setAttribute('aria-pressed', Math.abs(+e.dataset.h - hour) < 0.06); };
  $('times').innerHTML = Clock.TIMES.map(([n, h]) => `<button data-h="${h}">${n}</button>`).join(''); $('times').onclick = (e) => { if (e.target.dataset.h) { setTime(+e.target.dataset.h); S.hour = hour; store.set('hour', hour); } }; $('time').oninput = (e) => setTime(+e.target.value); $('time').onchange = () => store.set('hour', hour);
  const hz = () => { $('hazeV').textContent = S.haze < 0.2 ? 'after rain' : S.haze < 0.42 ? 'clear' : S.haze < 0.62 ? 'a little' : S.haze < 0.82 ? 'hazy' : 'smoggy'; }; $('haze').value = S.haze; hz(); $('haze').oninput = (e) => { S.haze = +e.target.value; hz(); Clock.apply(R, hour, S.haze); store.set('haze', S.haze); };
  const fv = () => { $('fovV').textContent = Math.round(S.fov) + '°'; cam.fov = S.fov * DEG; walk.sens = S.fov / 62; }; $('fov').value = S.fov; fv(); $('fov').oninput = (e) => { S.fov = +e.target.value; fv(); store.set('fov', S.fov); };
  $('snd').checked = S.sound; $('snd').onchange = (e) => { S.sound = e.target.checked; store.set('sound', S.sound); snd.set(S.sound); }; $('bob').checked = S.bob; $('bob').onchange = (e) => { walk.bob = S.bob = e.target.checked; store.set('bob', S.bob); };
  const adapt = { on: auto && !Q.has('q'), avg: 16, n: 0, bad: 0, good: 0, cap: PRESETS[q.name].scale, tier: ['low', 'medium', 'high', 'ultra'].indexOf(q.name) }; const setQ = (n) => { for (const k of LIVE) q[k] = PRESETS[n][k]; q.name = n; adapt.cap = q.scale; R.shadowRes = R.shadowRes === q.shadowRes ? R.shadowRes : 0; size(); R.reset = true; }; const quals = [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], pq = () => { for (const e of $('quals').children) e.setAttribute('aria-pressed', e.dataset.q === S.q); };
  $('quals').innerHTML = quals.map(([k, n]) => `<button data-q="${k}">${n}</button>`).join(''); pq(); $('quals').onclick = (e) => { const k = e.target.dataset.q; if (!k) return; S.q = k; store.set('q', k); pq(); adapt.on = k === 'auto'; setQ(k === 'auto' ? guess(caps.renderer) : k); adapt.tier = ['low', 'medium', 'high', 'ultra'].indexOf(q.name); };
  let snap = false; $('photo').onclick = () => { snap = true; }; addEventListener('keydown', (e) => { if (e.repeat || e.metaKey || e.ctrlKey) return; if (e.code === 'KeyH') { body.classList.toggle('clean'); } else if (e.code === 'KeyP') snap = true; else if (e.code === 'KeyM') { $('snd').checked = S.sound = !S.sound; store.set('sound', S.sound); snd.set(S.sound); toast(S.sound ? 'Sound on' : 'Sound off', 1400); } else if (e.code === 'Escape' && mode === 'panel') { e.preventDefault(); if (!$('credits').hidden) credits(false); } else if (e.code === 'Escape' && mode === 'walk' && !document.pointerLockElement) go('panel'); });
  walk.onStep = (sp, x, z) => snd.step(sp, W.soft?.(x, z)); let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(size, 120); });
  setTime(hour);

  // ------------------------------------------------------------------ frames
  let last = performance.now(), frames = 0, ft = last; const tune = (ms) => { // keep the frame time near 60 Hz: internal resolution first, then the expensive effects
    adapt.avg += (Math.min(ms, 120) - adapt.avg) * 0.06; if (!adapt.on || ++adapt.n < 45) return; const lo = Math.max(0.45, adapt.cap * 0.6); if (adapt.avg > 20.5) { adapt.good = 0; if (++adapt.bad > 18) { adapt.bad = 0; adapt.n = 0; if (q.scale > lo + 0.02) { q.scale = Math.max(lo, q.scale * (adapt.avg > 30 ? 0.82 : 0.91)); size(); adapt.fell = performance.now(); } else if (adapt.tier > 0) { adapt.tier--; setQ(['low', 'medium', 'high', 'ultra'][adapt.tier]); q.scale = adapt.cap * 0.8; size(); } } } else { adapt.bad = 0; if (adapt.avg < 17.6 && q.scale < adapt.cap - 0.01 && ++adapt.good > 420 && performance.now() - (adapt.fell || 0) > 20000) { adapt.good = 0; adapt.n = 0; q.scale = Math.min(adapt.cap, q.scale * 1.06); size(); } } };
  const loop = (now) => {
    if (lost) return; requestAnimationFrame(loop); const ms = now - last; last = now; if (document.hidden || ms <= 0) return; const dt = Math.min(0.05, ms / 1000); walk.update(dt, cam); R.frame(cam, dt); tune(ms);
    if (snap) { snap = false; cv.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `camphor-avenue-${Clock.label(hour).join('').replace(':', '')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Photo saved', 1600); }, 'image/png'); }
    if (++frames % 12 === 0) { const L = W.life, p = L?.m; snd.update({ night: R.night, t: R.time, planeDist: p ? Math.hypot(p[12] - cam.pos[0], p[13] - cam.pos[1], p[14] - cam.pos[2]) : 1e4, waterDist: Math.min(...(W.sprays || []).map((s) => Math.hypot(s[0] - cam.pos[0], s[2] - cam.pos[2])), 1e3) }); }
    if (now - ft > 600) { if (mode === 'panel') $('perf').textContent = `${R.w} × ${R.h} pixels, ${Math.round(1000 / Math.max(1, adapt.avg))} frames per second`; ft = now; }
  };
  requestAnimationFrame((t) => { last = t; loop(t); }); await say('', 1); $('load').classList.add('done'); setTimeout(() => ($('load').hidden = true), 1400); show(start, true); $('go').focus({ preventScroll: true }); window.__state = 'ready'; if (DEV) window.__app = { R, W, walk, cam, q, go, setTime, adapt, gpu: () => gpuBytes }; void sat;
}
function fail(t) { const e = $('load'); e.hidden = false; e.classList.remove('done'); e.classList.add('fail'); $('msg').textContent = t; document.exitPointerLock?.(); }
main().catch((e) => { console.error(e.stack || e); window.__state = 'error'; fail(e.ui || 'Something went wrong while building the scene. Reloading the page usually helps. Details are in the browser console.'); });
