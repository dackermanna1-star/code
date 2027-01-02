// PODYEZD - boot, main loop, input and menu.
import { initGL, gl } from './engine/gl.js';
import { initRenderer, render, Rn, TIERS, initVisibility, resize, roomSeen, setExtraTextures, view } from './engine/renderer.js';
import { loadFlipbooks } from './engine/flipbooks.js';
import * as I from './engine/instances.js';
import { initPhysics, P } from './world/objects.js';
import { W, buildStructure, roomAt } from './world/world.js';
import { initAtmos, updateAtmos, setEnv, resetAtmos, A, gasAt } from './sim/atmos.js';
import { initBits, stepBits, Bits } from './sim/debris.js';
import * as FX from './sim/particles.js';
import * as DX from './sim/destruction.js';
import * as Fire from './sim/fire.js';
import { buildArt } from './world/art.js';
import { buildOpenings, stepDoors, doors } from './world/openings.js';
import { buildStairs } from './world/stairs.js';
import { furnish } from './world/furnish.js';
import { buildExterior } from './world/exterior.js';
import { buildDecals } from './world/kit.js';
import { resetWorld } from './world/reset.js';
import { solveWall } from './sim/structure.js';
import { marks } from './world/objects.js';
import { buildViewModels, vms } from './game/viewmodel.js';
import { Pl, initPlayer, stepPlayer, updateCamera, teleport } from './game/player.js';
import { T, TOOLS, select, cycle, updateTools, stepProjectiles, stepHold, interact, prompt, resetTools } from './game/tools.js';
import { hookAftermath, stepAftermath, AM } from './sim/aftermath.js';
import { Water } from './sim/water.js';
import * as Au from './audio/audio.js';
import { clamp, norm, qrot } from './engine/math.js';

const $ = i => document.getElementById(i), c = $('c'), DS = DX.DS, Q = DX.Q, tick = () => new Promise(r => setTimeout(r));
const url = new URLSearchParams(location.search), S = { time: 'day', qual: 'auto', sens: 1, vol: .8, spawn: 'street', fps: false }; try { Object.assign(S, JSON.parse(localStorage.getItem('podyezd') || '{}')); } catch { } const save = () => { try { localStorage.setItem('podyezd', JSON.stringify(S)); } catch { } };
const n3 = (...d) => norm(d);
const ENV = {
  day: { name: 'Day', sun: { d: n3(-.42, .60, .68), c: [15, 13.3, 10.8], on: true }, sky: { z: [.75, 1.25, 2.3], h: [2.3, 2.5, 2.7], g: [.6, .54, .45] }, tone: [1.06, 1.04], lamps: .5 },
  evening: { name: 'Evening', sun: { d: n3(-.62, .25, -.74), c: [13, 7.2, 3.1], on: true }, sky: { z: [.22, .34, .72], h: [1.35, .85, .55], g: [.22, .17, .13] }, tone: [1.02, 1.08], lamps: .7, street: true },
  night: { name: 'Night', sun: { d: n3(-.5, .62, .6), c: [.16, .23, .40], on: true }, sky: { z: [.008, .014, .034], h: [.030, .036, .055], g: [.008, .008, .010] }, tone: [.86, 1.02], lamps: .85, street: true, night: true },
};
const SPAWN = { street: ['Street', 10.3, -.97, 17.5, 0, .1], stair: ['Stairwell', 10.3, 2.82, 6.3, Math.PI * 1.06, .02], flat: ['Flat 1', 2.9, .02, 4.9, -.05, -.06], communal: ['Communal flat', 13.9, 2.82, 7.3, Math.PI * .86, -.08], cellar: ['Cellar', 9.2, -2.78, 6.25, Math.PI / 2, 0], roof: ['Roof', 8.4, 14.06, 8.5, -.9, -.1] };
const keys = new Set(), inp = { x: 0, y: 0, jump: false, run: false, crouch: false, mx: 0, my: 0, active: false, reload: false }; let playing = false, ready = false, locked = false, noLock = false, mov = new Set(), serial = 0, acc = 0, last = 0, now = 0, physMs = 0, frameMs = 16.7, hud = 0, toolIdle = 0, camMenu = 0, building = false;
export const Dbg = { fails: [], ms: {}, frames: 0, steps: 0, events: 0 };

// ---- build ----------------------------------------------------------------------------------------------------------------
const say = (m, p) => { $('msg').textContent = m; $('bar').firstElementChild.style.width = Math.round(p * 100) + '%'; };
async function buildWorld(first) {
  building = true; say('Laying bricks', .72); await tick(); buildStructure(); say('Hanging doors and windows', .78); await tick(); buildOpenings(); buildStairs(); say('Moving the tenants in', .84); await tick(); Dbg.fails = furnish(); say('Planting birches', .9); await tick(); Rn.city = buildExterior(); Rn.decals = buildDecals(); buildViewModels(); initVisibility(); say('Painting walls', .94); await tick(); for (const p of W.panels) p.buildMesh(); hooks(); initPlayer(); resetTools(); mov = new Set(); if (first) { initAtmos(); initBits(); FX.initParticles(); } else resetAtmos(); W.shadowDirty = true; applyTime(); go(S.spawn); DX.update(1e-3, now); P.world.step(P.ev); Rn.snap = true; building = false;
}
function hooks() {
  DS.snd = (k, x, y, z, g, s, b) => Au.impact(k, x, y, z, g, s, b); DS.camera = Pl.eye;
  W.onDoor = D => { const t = D.o.p; Au.play('latch', t[0], t[1] + 1, t[2], .5); Au.play('hinge', t[0], t[1] + 1, t[2], .45, { delay: .08, dur: 1.1, rate: D.kind === 'street' ? .7 : 1 }); }; W.onDoorShut = D => { const t = D.o.p; Au.play('slam', t[0], t[1] + 1, t[2], .5, { rate: D.kind === 'street' ? .82 : 1.05 }); }; W.onSwitch = p => Au.play('click', ...p, .7); W.onBell = p => Au.play('bell', ...p, .6, { ref: 3 }); W.onLampBreak = l => { if (l.on) for (let i = 0; i < 8; i++) FX.spark(l.x, l.y, l.z, Math.random() * 4 - 2, Math.random() * 2, Math.random() * 4 - 2, [1, .8, .5], 14, .4, .005); };
  W.onBroken = (o, p) => { o.onBroken?.(p); if (o.gas) { o.gas = 0; Fire.startGas(o.p[0], o.p[1] + .8, o.p[2]); } }; hookAftermath(); Fire.F.onGas = g => { DX.explode(g.x, g.y, g.z, 1.3 + g.k * .6, 120 + 110 * g.k, { fire: 1, smoke: .6, loud: .9 }); for (let i = 0; i < 5; i++) Fire.pool(g.x + Math.random() - .5, g.y - .75, g.z + Math.random() - .5, .4, 4); };
}
function applyTime() { const e = ENV[S.time] || ENV.day; Rn.env = e; Rn.tone = e.tone; setEnv(e); let i = 0; for (const l of W.lamps) { i++; if (l.street) l.set(!!e.street); else if (l.room === undefined) l.set(true); else if (l.dflt === undefined || true) l.set(((i * 7919 + (l.room || 0) * 104729) % 100) / 100 < e.lamps); } W.shadowDirty = true; Rn.snap = true; }
const go = k => { const s = SPAWN[k] || SPAWN.street; teleport(s[1], s[2], s[3], s[4], s[5]); Rn.snap = true; };

// ---- loop -----------------------------------------------------------------------------------------------------------------
const budget = { snd: 0, fx: 0, brk: 0 };
function physics(dt) {
  for (const o of mov) o.r0.set(o.r1); stepPlayer(dt, inp); stepHold(dt); stepProjectiles(dt, now); P.world.numSolverIterations = mov.size > 420 ? 2 : 4; const t0 = performance.now(); P.world.step(P.ev); serial++; Dbg.steps++; const lost = [];
  P.world.forEachActiveRigidBody(b => { const o = b.userData; if (!o || o.gone || b.isKinematic() && !o.dynamic) return; const t = b.translation(), q = b.rotation(), r = o.r1; r[0] = t.x; r[1] = t.y; r[2] = t.z; r[3] = q.x; r[4] = q.y; r[5] = q.z; r[6] = q.w; o.act = serial; mov.add(o); if (t.y < -9) lost.push(o); }); for (const o of lost) o.destroy(); for (const o of mov) if (o.gone) mov.delete(o); else if (o.act !== serial) { o.r0.set(o.r1); o.sync(1); mov.delete(o); } else calm(o);
  P.ev.drainContactForceEvents(e => { Dbg.events++; if (budget.snd > 0 || budget.brk > 0) DX.onContact(e, budget); }); physMs += ((performance.now() - t0) - physMs) * .1; inp.jump = false;
}
// Nearly motionless pieces get heavy damping, so a heap of rubble stops jittering and whole piles fall asleep.
const O3 = [0, 0, 0]; let oidx = 0;
function calm(o) {
  const a = o.r0, b = o.r1, l = o.parts?.[0]?.p || O3, qa = qrot([a[3], a[4], a[5], a[6]], ...l), qb = qrot([b[3], b[4], b[5], b[6]], ...l), x = b[0] + qb[0], y = b[1] + qb[1], z = b[2] + qb[2];
  const turn = 2 * Math.sqrt((a[3] - b[3]) ** 2 + (a[4] - b[4]) ** 2 + (a[5] - b[5]) ** 2 + (a[6] - b[6]) ** 2), s = Math.abs(a[0] + qa[0] - x) + Math.abs(a[1] + qa[1] - y) + Math.abs(a[2] + qa[2] - z) + (turn > 1 ? 0 : turn * Math.min(o.size, .6) * .7); // measured at the piece itself: its body origin can be far away
  // sliding: carried by something (no vertical motion) while moving sideways
  const hx = b[0] - a[0], hz = b[2] - a[2], hv = Math.sqrt(hx * hx + hz * hz) * 60; if (hv > .35 && hv < 9 && Math.abs(b[1] - a[1]) < .007) { if ((o.slid = (o.slid || 0) + 1) > 3 && o !== T.hold?.o) { const m = o.mass || (o.kg ||= o.body.mass()); if (m > 1.2) Au.slide(o.panel ? o.panel.phys.snd : o.parts[0]?.phys.snd, x, y, z, Math.min(1, hv * .3) * Math.min(1, .07 + Math.sqrt(m) * .075)); } } else o.slid = 0;
  // wedged: it spins or trembles but its centre of mass goes nowhere. One such piece would keep the whole heap awake.
  const k = o.com ||= [0, 0, 0, 0, oidx++ & 15]; if (((serial + k[4]) & 15) === 0) { const c = o.body.worldCom(); if (Math.abs(c.x - k[0]) + Math.abs(c.y - k[1]) + Math.abs(c.z - k[2]) < .035 + Math.min(o.size || 1, 3) * .075) { if (++k[3] === 4 && !o.damped) { o.body.setLinearDamping(6); o.body.setAngularDamping(14); o.damped = 1; } else if (k[3] === 7 && !o.spot?.[4] && o !== T.hold?.o && !o.hinge) { (o.spot ||= [x, y, z, 0, 0])[4] = 1; o.body.lockRotations(true, false); } } else { k[3] = 0; k[0] = c.x; k[1] = c.y; k[2] = c.z; } } const pin = k[3] > 3;
  if (s < .0045) { if ((o.slow = (o.slow || 0) + 1) === 18) { o.body.setLinearDamping(6); o.body.setAngularDamping(14); o.damped = 1; } } else if (!pin && (s > .012 || !o.damped)) { o.slow = 0; if (o.damped) { o.damped = 0; o.body.setLinearDamping(.03); o.body.setAngularDamping(o.ad || .35); if (o.spot?.[4]) { o.spot[4] = 0; o.body.lockRotations(false, true); } } }
  if (s > .42) { const v = o.body.linvel(), m = Math.hypot(v.x, v.y, v.z); if (m > 24) { const k = 24 / m; o.body.setLinvel({ x: v.x * k, y: Math.min(v.y * k, 12), z: v.z * k }, true); } }
  // whatever has not left its spot for a while is at rest, even if a sliver keeps trembling between two bricks
  // (sleeping needs low spin too, which a trembling sliver never reaches, so its rotation is held until it is disturbed)
  const h = o.spot ||= [x, y, z, 0, 0]; if (Math.abs(h[0] - x) + Math.abs(h[1] - y) + Math.abs(h[2] - z) > .03) { h[0] = x; h[1] = y; h[2] = z; h[3] = 0; if (h[4] && !pin) { h[4] = 0; o.body.lockRotations(false, true); } } else if (++h[3] === 50 && o !== T.hold?.o) { h[4] = 1; o.body.lockRotations(true, false); if (!o.damped) { o.body.setLinearDamping(6); o.body.setAngularDamping(14); o.damped = 1; } }
}
function frame(ts) {
  requestAnimationFrame(frame); if (url.has('manual')) return; if (!ready || building || document.hidden) { last = ts; return; } const raw = ts - last; if (raw > 0 && raw < 400) frameMs += (raw - frameMs) * .06; advance(Math.min(.05, Math.max(.001, raw / 1000))); last = ts; adapt(raw);
}
const bitHit = (x, y, z, imp, s, sh) => { if (budget.snd > 2 && s > .018 && imp > 2) { budget.snd--; Au.play(sh === 3 ? 'glass_s' : sh === 2 ? 'wood_s' : sh === 4 ? 'metal_s' : 'stone_s', x, y, z, clamp(imp * .05, .05, .22), { rate: 1.1 + Math.random() * .3, ref: 1.2 }); } };
export function advance(dt, blind) {
  now += dt; Dbg.frames++; const paused = !playing; inp.active = playing; if (!paused) { inp.x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0); inp.y = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0); inp.run = keys.has('ShiftLeft') || keys.has('ShiftRight'); inp.crouch = keys.has('KeyC') || keys.has('ControlLeft'); inp.reload = keys.has('KeyR'); edgeLook(dt); }
  budget.snd = 9; budget.fx = 5; budget.brk = 9; let cam; if (!paused) { const sdt = T.freeze > 0 ? dt * .12 : dt; acc = Math.min(acc + sdt, .05); let n = 0; while (acc >= 1 / 60 && n < 3) { physics(1 / 60); acc -= 1 / 60; n++; } if (n === 3 || physMs > 11) acc = Math.min(acc, 1 / 60); const a = clamp(acc * 60, 0, 1); for (const o of mov) o.sync(a);
    DS.camera = Pl.eye; DX.update(dt, now); stepAftermath(dt); stepDoors(dt); stepBits(Math.min(dt, .034), bitHit); cam = updateCamera(dt, a, now); FX.stepParticles(dt); Fire.stepFire(dt, now, Pl.eye); updateTools(dt, now, inp); inp.mx = inp.my = 0; Rn.vm = T.zone ? [T.zone, 1] : []; const g = gasAt(...Pl.eye), fl = DS.flash ? Math.max(0, 1 - DS.flash.t / .2) / (1 + Math.hypot(DS.flash.x - Pl.eye[0], DS.flash.y - Pl.eye[1], DS.flash.z - Pl.eye[2]) ** 2 * .12) : 0; Rn.fx[0] = fl * .5; Rn.fx[1] = clamp(DS.shake * .35 - .05, 0, .6); torch(cam);
    Au.updateAudio(dt, cam, now, { fire: Fire.F.loud, hum: 1 }); ui(dt);
  } else { camMenu += dt; const q = camMenu * .05, p = ready === 2 ? null : [10.5 + Math.sin(q) * 11, 3.2 + Math.sin(q * .7), 29 - Math.cos(q) * 2]; cam = p ? { p, f: norm([14.5 - p[0] - 9, 6.3 - p[1], 11 - p[2]]), u: [0, 1, 0] } : updateCamera(dt, 1, now); Rn.vm = []; Rn.flash[3] = 0; DX.update(dt, now); FX.beginFlames(); }
  updateAtmos(dt, now, cam.p, r => roomSeen(r, now), DS.air, Fire.F.src); if (blind) { W.shadowDirty = true; return; } render(cam, dt, now); if (url.has('debug')) { const e = gl.getError(); if (e) console.error('GL error', e); }
}
function torch(cam) { const f = Rn.flash; T.tk = (T.tk || 0) + ((T.torch ? 1 : 0) - (T.tk || 0)) * .3; if (T.tk < .01) { f[3] = 0; return; } f[0] = cam.p[0] + Pl.R[0] * .16; f[1] = cam.p[1] - .12; f[2] = cam.p[2] + Pl.R[2] * .16; f[3] = 9 * T.tk; const d = norm([cam.f[0] - Pl.R[0] * .02, cam.f[1] + .01, cam.f[2] - Pl.R[2] * .02]); f[4] = d[0]; f[5] = d[1]; f[6] = d[2]; f[7] = .90; }
// Holds the frame rate by trading resolution first and fragment budgets second.
let slow = 0, fast = 0, ceil = 1; function adapt(raw) { if (url.has('fixed') || raw > 250) return; const target = 17.4; if (frameMs > target + 1.3) { slow += raw; fast = 0; } else { slow = 0; fast += raw; } if (slow > 700 && Rn.scale > Rn.q.min) { ceil = Rn.scale; Rn.scale = Math.max(Rn.q.min, Rn.scale * .92); slow = 0; } else if (fast > 5000 && Rn.scale < 1 && frameMs < target) { const n = Math.min(1, Rn.scale * 1.06); if (n < ceil * .995 || fast > 20000) { Rn.scale = n; if (fast > 20000) ceil = 1; fast = 0; } } const k = physMs > 8 ? .5 : physMs > 5 ? .75 : 1; Q.maxPieces = (Q.base || 340) * k; FX.Parts.scale = (Q.pscale || 1) * (frameMs > 24 ? .6 : 1); }

// ---- interface -------------------------------------------------------------------------------------------------------------
function ui(dt) {
  hud -= dt; toolIdle += dt; $('tools').className = $('info').style.opacity = ''; if (toolIdle > 3.2) $('tools').className = 'idle'; const t = TOOLS.find(a => a[0] === (T.next || T.tool)); if (hud < 0) { hud = .09; const p = prompt(); if ($('use').textContent !== p) $('use').textContent = p; const a = T.tool === 'shotgun' ? `${T.shells} / 6` : T.tool === 'sticky' ? (n => n ? `${n} charge${n > 1 ? 's' : ''} set · RMB detonate` : 'LMB throw')(T.proj.filter(q => q.type === 'sticky').length) : t[2]; $('info').lastElementChild.textContent = a; $('info').firstElementChild.textContent = t[1]; [...$('tools').children].forEach((e, i) => e.classList.toggle('on', TOOLS[i][0] === t[0])); if (S.fps) $('fps').textContent = `${Math.round(1000 / frameMs)} fps  ${Rn.w}×${Rn.h}\nphysics ${physMs.toFixed(1)} ms, ${mov.size} moving\n${Bits.count} crumbs, ${Fire.F.count} fires`; }
}
const seg = (id, o, cur, f) => { const e = $(id); e.textContent = ''; for (const [k, n] of o) { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', k === cur()); b.addEventListener('click', () => { f(k); for (const q of e.children) q.setAttribute('aria-pressed', q === b); save(); }); e.append(b); } };
function setQuality(k) { S.qual = k; const t = k === 'auto' ? autoTier() : k; const was = Rn.q; Rn.q = { ...TIERS[t], steps: was.steps, tex: was.tex, shadow: was.shadow }; Q.base = { low: 200, medium: 340, high: 480, test: 340 }[t]; Q.scale = { low: .55, medium: 1, high: 1.3, test: 1 }[t]; Q.pscale = { low: .6, medium: 1, high: 1.25, test: 1 }[t]; Q.maxChunks = { low: 50, medium: 90, high: 120, test: 90 }[t]; Fire.F.quads = { low: 120, medium: 230, high: 320, test: 230 }[t]; Rn.scale = 1; ceil = 1; if (ready) resize(true); }
function autoTier() { let n = ''; try { const x = gl.getExtension('WEBGL_debug_renderer_info'); n = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { } if (/swiftshader|llvmpipe|software/i.test(n)) return 'test'; if (/Apple M\d+ (Pro|Max|Ultra)|RTX|RX [67]\d{3}|Apple M[3-9]/i.test(n)) return 'high'; if (/Intel|UHD|Iris|Mali|Adreno/i.test(n)) return 'low'; return 'medium'; }
function menu(on) { playing = !on && ready; $('menu').hidden = !on; $('hud').hidden = on; T.lmb = T.rmb = false; keys.clear(); Au.pauseAudio(on); if (on) { if (document.pointerLockElement) { locked = false; document.exitPointerLock(); } $('go').textContent = Dbg.played ? 'Resume' : 'Enter the building'; if (Dbg.played) ready = 2; } }
function start() { if (!ready || building) return; Au.startAudio(); Au.setVolume(S.vol); Dbg.played = true; menu(false); toolIdle = 0; last = performance.now(); c.focus(); lock(); }
function lock() { if (!c.requestPointerLock) { noLock = true; return; } try { const p = c.requestPointerLock({ unadjustedMovement: false }); p?.catch?.(() => { noLock = true; }); } catch { noLock = true; } }
let ex = 0, ey = 0; const edgeLook = dt => { if (locked || !noLock) return; Pl.yaw -= ex * dt * 2.2; Pl.pitch = clamp(Pl.pitch - ey * dt * 1.4, -1.5, 1.5); }; // fallback when the page may not capture the mouse
document.addEventListener('pointerlockchange', () => { const w = locked; locked = document.pointerLockElement === c; if (locked) noLock = false; else if (w && playing) menu(true); }); document.addEventListener('pointerlockerror', () => { noLock = true; });
addEventListener('mousemove', e => { if (!playing) return; const k = .00215 * S.sens, mx = clamp(e.movementX || 0, -260, 260), my = clamp(e.movementY || 0, -260, 260); Pl.yaw -= mx * k; Pl.pitch = clamp(Pl.pitch - my * k, -1.5, 1.5); inp.mx += mx; inp.my += my; if (!locked) { const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1, d = v => Math.sign(v) * Math.max(0, Math.abs(v) - .72) / .28; ex = d(x); ey = d(y); } });
c.addEventListener('mousedown', e => { if (!playing) return; if (!locked && !noLock) lock(); if (e.button === 0) { T.lmb = T.lclick = true; } if (e.button === 2) { T.rmb = T.rclick = true; } if (e.button === 1) { cycle(1); toolIdle = 0; } e.preventDefault(); }); addEventListener('mouseup', e => { if (e.button === 0) T.lmb = false; if (e.button === 2) T.rmb = false; }); addEventListener('contextmenu', e => { if (playing) e.preventDefault(); });
let wheelAt = 0; addEventListener('wheel', e => { if (!playing) return; const t = performance.now(); if (t - wheelAt < 110 || Math.abs(e.deltaY) < 4) return; wheelAt = t; cycle(Math.sign(e.deltaY)); toolIdle = 0; }, { passive: true });
addEventListener('keydown', e => { if (!playing) return; if (e.code === 'Escape' && !locked) { menu(true); return; } if (/^(Key|Digit|Arrow|Space|Shift|Control|Tab)/.test(e.code) && !e.metaKey) e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (/^Digit[1-9]$/.test(e.code)) { select(TOOLS[+e.code[5] - 1][0]); toolIdle = 0; } if (e.code === 'Space') inp.jump = true; if (e.code === 'KeyE') interact(); if (e.code === 'KeyF') { T.torch = !T.torch; Au.ui('click', .5); } if (e.code === 'KeyT') { const k = Object.keys(ENV); setTime(k[(k.indexOf(S.time) + 1) % k.length]); } });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); T.lmb = T.rmb = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden && playing) { document.exitPointerLock?.(); menu(true); } });
function setTime(k) { S.time = k; if (ready) applyTime(); drawTime(); save(); }
const drawTime = () => seg('time', Object.entries(ENV).map(([k, v]) => [k, v.name]), () => S.time, k => { S.time = k; if (ready) applyTime(); });
/** A rehearsal behind the loading screen: one blast, one fire, a few frames. Afterwards the code is compiled, the shaders
 *  are ready, and the first real explosion does not stutter. Then the building is put up again. */
async function rehearse() {
  say('Testing the charges', .95); await tick(); const snd = DS.snd, sc = Rn.scale; DS.snd = null; Rn.scale = .2; resize(true); ready = 1; playing = true; try {
    teleport(3.4, .02, 4.9, .1, 0); const run = (n, blind) => { for (let i = 0; i < n; i++) advance(1 / 60, blind); }; run(1, false); DX.explode(2.6, .6, 2.4, 2.35, 330, { smoke: 1 }); Fire.molotov(4.2, .05, 3, [0, 0, 0]); run(14, true); run(1, false); DX.explode(3.4, 1.4, 5.4, 2.75, 540, { smoke: 1 }); run(12, true); for (let i = 0; i < 6; i++) DX.hit(1 + i * .2, 1.2, 5.4, [0, 0, 1], { rad: .36, pow: 230, imp: 130 }); run(14, true); run(1, false);
  } catch (e) { console.warn('rehearsal', e); } playing = false; ready = 0; building = true; DS.snd = snd; Rn.scale = sc; resize(true); await tick(); await resetWorld(); await buildWorld(false);
}
async function rebuild() { if (!ready || building) return; building = true; $('go').disabled = true; $('load').hidden = false; say('Clearing the rubble', .1); await tick(); await resetWorld(); await buildWorld(false); $('load').hidden = true; $('go').disabled = false; Dbg.played = false; ready = 1; menu(true); }
(async () => {
  try {
    drawTime(); seg('qual', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], () => S.qual, setQuality); seg('spawn', Object.entries(SPAWN).map(([k, v]) => [k, v[0]]), () => S.spawn, k => { S.spawn = k; if (ready) { go(k); ready = Dbg.played ? 2 : ready; } }); $('sens').value = S.sens; $('vol').value = S.vol; $('sens').addEventListener('input', e => { S.sens = +e.target.value; save(); }); $('vol').addEventListener('input', e => { S.vol = +e.target.value; Au.setVolume(S.vol); save(); }); $('go').addEventListener('click', start); $('rebuild').addEventListener('click', rebuild); const sf = () => { $('fps').hidden = !S.fps; $('showfps').setAttribute('aria-pressed', S.fps); }; $('showfps').addEventListener('click', () => { S.fps = !S.fps; sf(); save(); }); sf(); TOOLS.forEach((t, i) => { const s = document.createElement('span'), b = document.createElement('b'); b.textContent = i + 1; s.append(b, t[1]); $('tools').append(s); });
    if (url.has('time')) S.time = url.get('time'); if (url.has('spawn')) S.spawn = url.get('spawn'); const t0 = performance.now(); say('Starting graphics', .02); await tick(); initGL(c); Au.prepareAudio(); const tier = (url.get('q') in TIERS ? url.get('q') : '') || (S.qual === 'auto' ? autoTier() : S.qual); await initPhysics(); await initRenderer(c, tier, p => say('Mixing plaster and paint', .04 + p * .54)); Dbg.ms.renderer = performance.now() - t0; let k = 0; setExtraTextures({ ...await loadFlipbooks(() => say('Lighting matches', .6 + .03 * ++k)), decals: buildArt() }); setQuality(S.qual === 'auto' ? 'auto' : S.qual); if (url.get('q')) Rn.q = { ...TIERS[tier] }; await buildWorld(true); if (!url.has('cold')) await rehearse(); Dbg.ms.total = performance.now() - t0; say('', 1); $('load').hidden = true; $('go').disabled = false; ready = 1; menu(true); last = performance.now(); requestAnimationFrame(frame);
    if (url.has('debug')) Object.assign(window, { game: { AM, Water, marks, solveWall, tele: teleport, start, menu, advance, go, rebuild, setTime, Pl, T, TOOLS, DX, DS, Fire, W, P, Rn, A, Au, I, FX, Bits, Dbg, inp, keys, select, interact, prompt, doors, vms, mov: () => mov, phys: () => physMs, S, view, play: v => { playing = v; $('menu').hidden = v; $('hud').hidden = !v; } } });
  } catch (e) { console.error(e.stack || e.message); $('go').textContent = 'Could not start'; const p = document.createElement('p'); p.id = 'err'; p.textContent = /webgl/i.test(e.message) ? 'This needs WebGL 2. Try a current version of Chrome, Edge, Safari or Firefox with hardware acceleration turned on.' : 'Something went wrong while starting: ' + e.message; $('load').replaceChildren(p); }
  window.done = 1;
})();
