// Times Square, 11 PM. Boot, frame loop, station life.
import * as THREE from '../vendor/three.module.min.js';
import { loadWorld, Nav, screenMat, HALF, MOD } from './world.js';
import { Pipeline, Governor } from './render.js';
import { Train, TRACKS } from './trains.js';
import { Player } from './player.js';
import { Props } from './props.js';
import { Sound } from './audio.js';
import { Cast, Body } from './people.js';
import { Crowd } from './crowd.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), num = (k, d) => Q.has(k) ? parseFloat(Q.get(k)) : d;
const touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches, lowmem = touch || Q.has('low');
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

async function boot() {
  const canvas = $('c'); let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); } catch (e) { return fail('This needs WebGL 2. Try a current version of Chrome or Safari with hardware acceleration on.'); }
  renderer.info.autoReset = false; renderer.setPixelRatio(1); renderer.sortObjects = true; const gl = renderer.getContext(); if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return fail('This browser cannot render to HDR buffers, which the lighting depends on.'); gl.getExtension('OES_texture_float_linear');
  const scene = new THREE.Scene(); scene.matrixAutoUpdate = false; const bar = $('bar'), W = await loadWorld(renderer, scene, { lowmem }, p => { bar.style.transform = `scaleX(${p * .9})`; }); const { U, J, groups } = W;
  const cast = new Cast(W, renderer, scene); await cast.load(); let crowd = null;
  const pipe = new Pipeline(renderer, scene, U, { msaa: num('msaa', touch ? 2 : 4), reflect: num('refl', touch ? .3 : .5), probe: num('probe', touch ? 128 : 256), exposure: num('ev', 2.35), scale: 1 });
  const snd = new Sound('assets/audio/', W.M), nav = W.nav = new Nav(J); for (const s of [1, -1]) nav.B.push([21.30, 21.37, 4.42, 6.4, s > 0 ? 1.16 : -1.24, s > 0 ? 1.24 : -1.16]); let props, player;
  const onTrain = (e, tr) => { snd.train(e, tr, player); crowd?.event(e, tr, player); if (e === 'stop' || e === 'gone') clocks(true); };
  const trains = TRACKS.map(T => new Train(T, W.cars, W.mk, scene, onTrain)), by = Object.fromEntries(trains.map(t => [t.T.id, t]));
  props = new Props(scene, W, J, snd, await W.L.bin('geo/dyn.txt', W.M['geo/dyn.txt'] || 1));
  player = new Player(nav, trains, { step: (k, st, side) => snd.step(k, surface(), side), board: tr => snd.board(tr), alight: tr => snd.alight(tr) }); const cam = player.cam;
  const surface = () => player.train ? 'train' : nav.ramp ? 'stair' : player.p.y > 3 || (player.p.y < -3 && player.p.y > -6) ? 'terrazzo' : 'concrete';

  // ---- countdown clocks, drawn live from the timetable the trains are actually running
  const scr = {}; for (const k of ['up', 'dn', '7']) { const c = document.createElement('canvas'); c.width = 896; c.height = 240; const tx = new THREE.CanvasTexture(c); tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.anisotropy = 4; scr[k] = { c, x: c.getContext('2d'), tx, m: screenMat(U, tx, .95), sig: '' }; }
  for (const s of J.screens) { const g = new THREE.PlaneGeometry(s.w, s.h), m = new THREE.Mesh(g, scr[s.pl].m), x = new THREE.Vector3(...s.r), z = new THREE.Vector3(...s.n), y = new THREE.Vector3(0, 1, 0); m.matrixAutoUpdate = false; m.matrix.makeBasis(x, y, z).setPosition(s.c[0] + s.n[0] * .004, s.c[1], s.c[2] + s.n[2] * .004); m.matrixWorldNeedsUpdate = true; scene.add(m); }
  let ct = 0; function clocks(force) {
    for (const k in scr) {
      const S = scr[k], rows = trains.filter(t => t.T.plat === k).map(t => [t.T, t.eta()]).filter(r => r[1] < 900); for (const t of trains) if (t.T.plat === k) rows.push([t.T, (t.eta() > 900 ? 40 : t.eta()) + 95 + t.T.off * 2 % 30 + 60]); rows.sort((a, b) => a[1] - b[1]); const R = rows.slice(0, 2).map(([T, e]) => [T, e < 9 ? 0 : Math.max(1, Math.round(e / 22))]), sig = R.map(r => r[0].id + r[1]).join(); if (sig === S.sig && !force) continue; S.sig = sig;
      const x = S.x; x.fillStyle = '#050607'; x.fillRect(0, 0, 896, 240); R.forEach(([T, m], i) => { const y = 62 + i * 116, col = T.line === '7' ? '#8e2a98' : '#c81e1e'; x.fillStyle = '#b9bcb6'; x.font = '500 58px "Helvetica Neue",Helvetica,Arial,sans-serif'; x.textBaseline = 'middle'; x.fillText(`${i + 1}.`, 20, y + 2); x.fillStyle = col; x.beginPath(); x.arc(126, y, 44, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '700 62px "Helvetica Neue",Helvetica,Arial,sans-serif'; x.textAlign = 'center'; x.fillText(T.line, 126, y + 4); x.textAlign = 'left'; x.fillStyle = m ? '#eceee8' : '#ffb84a'; x.font = '600 58px "Helvetica Neue",Helvetica,Arial,sans-serif'; x.fillText(T.dest, 192, y + 2, 470); x.textAlign = 'right'; x.fillText(m ? `${m} min` : '0 min', 876, y + 2); x.textAlign = 'left'; }); x.fillStyle = '#22262a'; x.fillRect(16, 119, 864, 2); S.tx.needsUpdate = true;
    }
  }

  // ---- what can be seen from where
  const setVis = p => {
    const y = p.y, F = y < -5.6, L = !F && y < -1.2, M = y > 4.6, S = !F && !L && !M, ax = Math.abs(p.x); const v = (k, on) => { if (groups[k]) groups[k].visible = on; };
    v('F', F || L); v('TF', F && Math.abs(p.z) > 6 || F); v('L', L || F && Math.abs(p.z) < 16 || S && p.x > -34 && p.x < 8); v('S', !F); v('TS', S); v('M', M || S); for (const t of trains) t.group.visible = t.state !== 'gone' && (t.T.zone === 'F' ? F || L : !F);
    if (M) for (const m of groups.S.children) { const n = m.name; m.visible = /^S:[1-4]$|^U:S.[12]/.test(n); } else for (const m of groups.S.children) m.visible = true;
  };
  const lights = () => {
    const e = U.uCE.value, l = U.uCL.value, f = U.uCF.value, a = [0, 0]; const w = (t, v, x, y) => { t.extent(a, 0); v[x] = a[0]; v[y] = a[1]; }; w(by.u2, e, 'x', 'y'); w(by.d2, e, 'z', 'w'); w(by.u1, l, 'x', 'y'); w(by.d1, l, 'z', 'w'); w(by.h7, f, 'x', 'y'); w(by.q7, f, 'z', 'w');
    const c = cam.position, F = c.y < -5.2, near = trains.filter(t => t.state !== 'gone' && (t.T.zone === 'F') === F && c.y < 4.2).map(t => { const h = t.axis + 78.4 * t.T.dir, x = F ? t.T.off : h, z = F ? h : t.T.off; return [Math.hypot(x - c.x, z - c.z), t, x, z]; }).sort((p, q) => p[0] - q[0]);
    for (let i = 0; i < 2; i++) { const n = near[i], P = U.uHP.value[i], D = U.uHD.value[i]; if (!n || player.train === n[1]) { P.w = 0; continue; } P.set(n[2], F ? -8.62 : .48, n[3], 260); D.set(F ? 0 : n[1].T.dir, -.035, F ? n[1].T.dir : 0).normalize(); }
  };

  // ---- reflection probes
  const PL = []; for (let i = 0; i < 7; i++) PL.push({ pos: [-68.58 + i * MOD, 1.45, 7.0] }); for (let i = 0; i < 4; i++) PL.push({ pos: [0, -7.55, 11.43 + i * MOD] }); for (let i = 0; i < 4; i++) PL.push({ pos: [-27 + i * 18, 6.0, 7.0 - (i === 2 ? 3.4 : 0)] }); PL.push({ pos: [-4.4, -3.1, 1.2] }, { pos: [0, -3.2, 21] }, { pos: [41.2, 8.6, 7] }, null, { pos: [1.2, 1.25, 12.05], car: 'u1' }, { pos: [1.2, 1.25, 1.95], car: 'u2' });
  PL.forEach((p, i) => { if (p) U.uPP.value[i].set(...p.pos, 1); });
  const all = trains.map(t => [t.state, t.s, t.open]);
  await pipe.probes(PL, p => { for (const t of trains) { t.state = 'gone'; if (p.car === t.T.id) { t.state = 'dwell'; t.s = 0; t.open = 0; } t.place(); } setVis(new THREE.Vector3(...p.pos)); lights(); U.uCE.value.set(1e4, 1e4, 1e4, 1e4); U.uCL.value.set(1e4, 1e4, 1e4, 1e4); U.uCF.value.set(1e4, 1e4, 1e4, 1e4); }, p => { bar.style.transform = `scaleX(${.9 + p * .1})`; });
  trains.forEach((t, i) => { [t.state, t.s, t.open] = all[i]; t.place(); }); by.u2.standing(); by.u2.place(); clocks(true); if (!Q.has('empty')) { crowd = new Crowd(cast, W, nav, trains, props, snd, J, scene); crowd.start(lowmem); }

  // ---- size and adaptive resolution
  const gov = new Governor(); const fit = () => { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2), budget = num('mp', touch ? .9 : 2.1) * 1e6, cap = Math.min(1, Math.sqrt(budget / (w * h * d * d))); pipe.scale = num('scale', cap); gov.reset(cap); renderer.setSize(Math.round(w * d), Math.round(h * d), false); cam.aspect = w / h; player.fov = w < h ? 78 : 66; pipe.resize(w, h, d); }; addEventListener('resize', fit); fit();

  // ---- input
  let refused = touch; const no = () => { if (refused || document.pointerLockElement) return; refused = true; cap_.textContent = 'Drag to look around. Esc to pause.'; hint = 6; };   // some embedded pages do not allow the pointer to be captured
  document.addEventListener('pointerlockerror', no); let hint = 0; let live = false, fade = 0, started = false; const el = document.documentElement, menu = $('menu'), cap_ = $('cap'), dot = $('dot'); const go = () => { snd.start(); if (!touch) canvas.requestPointerLock?.()?.catch?.(no); setLive(true); };
  const setLive = v => { live = v; started ||= v; menu.classList.toggle('off', v); if (!v) { $('go').textContent = 'Click to continue'; player.keys = {}; } snd.duck(!v); };
  // ---- who recorded the sounds, sewed the clothes and did the walking
  const credits = $('credits'); $('cr').addEventListener('click', async e => {
    e.preventDefault(); credits.showModal(); const t = $('crt'); if (t.childNodes.length) return; let md; try { const q = await fetch('CREDITS.md'); if (!q.ok) throw 0; md = await q.text(); } catch { t.textContent = 'The credits did not load. Close this and try again.'; setTimeout(() => t.replaceChildren(), 4000); return; }
    const rich = (el, s) => { for (const m of s.matchAll(/\[([^\]]+)\]\((https?:[^)\s]+)\)|\*\*([^*]+)\*\*|`([^`]+)`|\*([^*]+)\*|[^[*`]+|./g)) { if (m[1]) { const a = el.appendChild(document.createElement('a')); a.href = m[2]; a.target = '_blank'; a.rel = 'noopener'; a.textContent = m[1]; } else if (m[3]) el.appendChild(document.createElement('b')).textContent = m[3]; else el.append(m[4] || m[5] || m[0]); } return el; };
    let ul = null; for (const l of md.split('\n')) { const h = l.match(/^#+ (.*)/), i = l.match(/^\s*- (.*)/); if (i) { ul ||= t.appendChild(document.createElement('ul')); ul.append(rich(document.createElement('li'), i[1])); continue; } if (l.trim()) ul = null; if (h) t.append(rich(document.createElement('h2'), h[1])); else if (l.trim()) t.append(rich(document.createElement('p'), l)); }
  });
  $('crx').addEventListener('click', () => credits.close()); credits.addEventListener('click', e => { if (e.target === credits) credits.close(); });
  menu.addEventListener('click', e => { if (!e.target.closest('a')) go(); }); document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && live && !touch) setLive(false); });
  addEventListener('mousemove', e => { if (live && (document.pointerLockElement || drag)) { player.look(e.movementX, e.movementY); moved += Math.abs(e.movementX) + Math.abs(e.movementY); } }); let drag = false, moved = 0; canvas.addEventListener('mousedown', e => { if (e.button === 2) player.keys.Mouse2 = true; else if (live) { if (document.pointerLockElement) use(); else { drag = true; moved = 0; if (!refused) canvas.requestPointerLock?.()?.catch?.(no); } } }); addEventListener('mouseup', e => { if (e.button === 2) player.keys.Mouse2 = false; else if (drag && live && refused && moved < 5) use(); drag = false; }); addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey) return; if (!live) { if ((e.code === 'Enter' || e.code === 'Space') && !$('credits').open && !e.target.closest?.('a, button')) go(); return; } if (e.repeat) return; if (e.code === 'Escape' && !document.pointerLockElement) { setLive(false); return; } player.keys[e.code] = true; if (e.code === 'KeyE' || e.code === 'KeyF') use(); if (e.code === 'KeyC') player.sit = player.sit ? null : 1; if (e.code === 'KeyM') snd.mute(); if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault(); }); addEventListener('keyup', e => { player.keys[e.code] = false; }); addEventListener('blur', () => { player.keys = {}; });
  if (touch) { const T = {}; const st = e => { for (const t of e.changedTouches) T[t.identifier] = { x: t.clientX, y: t.clientY, l: t.clientX < innerWidth * .45, sx: t.clientX, sy: t.clientY, t: performance.now() }; }; canvas.addEventListener('touchstart', e => { e.preventDefault(); st(e); }, { passive: false }); canvas.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { const o = T[t.identifier]; if (!o) continue; if (o.l) player.touch = [clamp((t.clientX - o.sx) / 60, -1, 1), clamp((t.clientY - o.sy) / 60, -1, 1)]; else player.look((t.clientX - o.x) * 2.4, (t.clientY - o.y) * 2.4); o.x = t.clientX; o.y = t.clientY; } }, { passive: false }); const en = e => { for (const t of e.changedTouches) { const o = T[t.identifier]; if (o?.l) player.touch = [0, 0]; else if (o && performance.now() - o.t < 250 && Math.hypot(t.clientX - o.sx, t.clientY - o.sy) < 12) use(); delete T[t.identifier]; } }; canvas.addEventListener('touchend', en); canvas.addEventListener('touchcancel', en); }

  // ---- things worth a closer look
  let hot = null; const fwd = new THREE.Vector3(), v3 = new THREE.Vector3(); const find = () => { if (player.focus || player.train) return null; cam.getWorldDirection(fwd); let b = null, bs = .86; for (const o of J.poi) { v3.set(...o.p).sub(cam.position); const d = v3.length(); if (d > 3.1 + o.d * .4) continue; const c = v3.dot(fwd) / d, s = c - d * .02; if (c > .9 && s > bs && (o.n[0] * v3.x + o.n[1] * v3.y + o.n[2] * v3.z) < 0) { bs = s; b = o; } } return b; };
  const use = () => { if (player.focus) { player.release(); return; } if (hot) { player.focus = hot; player.ft = 0; cap_.textContent = hot.t; snd.cloth(); } };

  // ---- flicker: a ballast on its way out
  let fl = 1, fw = 3, fb = 0; const flicker = (dt, t) => { fw -= dt; if (fw < 0) { fb = fb > 0 ? 0 : 1; fw = fb ? .4 + Math.random() * 1.8 : 1.5 + Math.random() * 7; } const tg = fb ? (Math.sin(t * 61) + Math.sin(t * 37.3) + Math.random() * 1.6 > .2 ? 1 : .06) : .96 + .04 * Math.sin(t * 90); fl += (tg - fl) * Math.min(1, dt * 40); U.uFl.value = fl; snd.flick(fb ? fl : 1); };

  let last = performance.now(), T = 0, frame = 0, owed = 0, even = 1 / 60; const hideR = h => { props.lite(h); cast.lite(h); };
  const step = (dt, draw = true) => {
    T += dt; U.uT.value = T; flicker(dt, T); for (const t of trains) t.update(dt, player.train === t ? player.lx : 0); if (started || Q.has('auto')) player.update(dt, T); else { player.update(0, T); player.cam.position.x += Math.sin(T * .11) * .05; }
    const pt = player.train, wp = player.p; if (pt && pt.T.zone === 'S') { for (const e of [1, -1]) W.tunnels('S', e, Math.max(0, Math.floor((wp.x * e - HALF) / MOD) - 2)); } else for (const e of [1, -1]) W.tunnels('S', e, 0); if (pt && pt.T.zone === 'F') { for (const e of [1, -1]) W.tunnels('F', e, Math.max(0, Math.floor((wp.z * e - HALF) / MOD) - 2)); } else for (const e of [1, -1]) W.tunnels('F', e, 0);
    props.update(dt, T, player, trains, cam); crowd?.update(dt, T, player, cam); U.uEye.value.copy(cam.position); setVis(cam.position); lights(); ct -= dt; if (ct < 0) { ct = 1; clocks(); }
    const F = cam.position.y < -5.6, out = pt ? clamp((Math.abs(F ? wp.z : wp.x) - 76) / 24, 0, 1) : 0; U.uHz.value.set(.052, .053, .048).multiplyScalar(F ? .8 : cam.position.y > 4.6 ? .55 : 1); if (pt) U.uHz.value.multiplyScalar(.6); snd.update(dt, T, cam, player, trains, out);
    hot = find(); dot.classList.toggle('on', !!hot && live && !player.focus); if (hint > 0 && live) hint -= dt; cap_.classList.toggle('on', !!player.focus || hint > 0); if (!draw) return;
    const fy = pt ? null : [0, 4.42, 8.84, -4.6, -9.1].reduce((a, b) => Math.abs(b - player.y) < Math.abs(a - player.y) ? b : a), near = fy === null ? 1 : Math.abs(player.y - fy); U.uPl.value.y = fy === null ? 0 : clamp(1.35 - near * 1.1, 0, 1) * num('pk', 1); renderer.info.reset(); if (U.uPl.value.y > 0 && pipe.opt.reflect > 0) pipe.reflection(cam, fy, hideR); pipe.render(cam, dt, T, fade);
  };
  const loop = now => { requestAnimationFrame(loop); const raw = now - last; last = now; // even frame times: browsers report them unevenly, and motion shows it
    owed = Math.min(.1, owed + Math.min(.05, raw / 1000)); even += (Math.min(.05, raw / 1000) - even) * .12; let dt = Math.max(.001, Math.min(owed, even + (owed - even) * .15)); owed -= dt; fade = Math.min(1, fade + dt * .5); if (!live && started) dt *= .0; step(dt); frame++; if (!document.hidden && !Q.has('scale')) { const k = gov.tick(raw, pipe.scale); if (k !== pipe.scale) { pipe.scale = k; pipe.resize(...pipe.css); } } };
  // keep your place when a new version of the page is published while you are in it
  window.claude?.hot?.snapshot?.(() => ({ p: player.train ? null : player.p.toArray(), a: [player.yaw, player.pitch] })); window.claude?.hot?.ready?.(d => { if (Array.isArray(d?.p) && d.p.length === 3 && d.p.every(Number.isFinite)) { player.p.fromArray(d.p); player.y = d.p[1]; [player.yaw, player.pitch] = d.a; } });
  window.__ts = { get crowd() { return crowd; }, cast, Body, THREE, W, U, pipe, trains, by, player, props, snd, nav, step, renderer, scene, cam, setLive, J, setVis, clocks, set fade(v) { fade = v; }, get hot() { return hot; } };
  $('load').classList.add('off'); $('go').classList.add('on'); menu.classList.add('ready'); document.body.classList.add('ready'); if (!Q.has('manual')) requestAnimationFrame(n => { last = n; loop(n); }); else window.__ready = true;
}
function fail(m) { $('load').textContent = m; document.body.classList.add('failed'); }
boot().catch(e => { console.error(e); fail('Could not load the station: ' + e.message); });
