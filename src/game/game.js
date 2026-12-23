// The session: input, fixed-step simulation, interpolation, and everybody who takes part.
import * as THREE from 'three';
import { Input } from '../core/input.js';
import { settings } from '../core/settings.js';
import { clamp, damp } from '../core/math.js';
import { World } from '../world/world.js';
import { Player } from '../player/player.js';
import { Viewmodel } from '../player/viewmodel.js';
import { Weapons } from '../player/weapons.js';
import { Ballistics } from '../player/ballistics.js';
import { FX } from '../fx/fx.js';
import { Character } from '../actors/character.js';
import { Actors } from '../actors/actors.js';
import { Throwables } from '../player/throwables.js';
import { Sound } from '../audio/audio.js';
import { Interact } from './interact.js';
import { Services } from './services.js';
import { Loot } from './loot.js';
import { ExitDoor } from '../world/door.js';
import { Stacks } from '../world/stacks.js';
import { Steam } from '../world/steam.js';
import { Wet } from '../world/wet.js';
import { Doors } from '../world/doors.js';
import { Run } from './run.js';

export const DT = 1 / 60;
// the next painted frame, or soon after when the tab is hidden
const tick = () => new Promise((r) => { let d = false; const f = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 120); });
const NONE = () => ({ mx: 0, mz: 0, lean: 0, ads: 0, pressed: [], wheel: 0, toggleCrouch: settings.toggleCrouch });
// the setting is the horizontal angle on a 16:9 screen; the camera wants the vertical one
const vfov = (h, z = 1) => (Math.atan((Math.tan((h * Math.PI) / 360) * 0.5625) / z) * 360) / Math.PI;
export class Game {
  constructor(renderer, canvas) {
    this.R = renderer; this.world = new World(renderer); this.input = new Input(canvas); this.handlers = new Map(); this.timers = []; this.time = 0; this.acc = 0; this.alphaT = 0; this.state = 'menu'; this.slow = 1; this.slowT = 0; this.systems = []; this.fov = vfov(settings.fov); this.zoom = 1; this.adsK = 0; this.look = [0, 0]; this.lightHere = 1; this.bobSet = settings.bob; this.perks = {}; this.boosts = {}; this.actors = null;
    this.player = new Player(this); this.vm = new Viewmodel(this); this.weapons = new Weapons(this); this.weapons.reset(); this.bal = new Ballistics(this); this.fx = new FX(this); this.throwables = new Throwables(this); new Actors(this); new Sound(this); new Interact(this); new Loot(this); new Services(this); new ExitDoor(this); new Doors(this); new Stacks(this); new Steam(this); new Wet(this); this.world.lampOut = (i) => { const l = this.world.lights.list[i]; this.fx.lamp(i, l.x, l.z); }; new Run(this); this.wire();
  }
  // ---- events ----
  on(t, f) { let l = this.handlers.get(t); if (!l) this.handlers.set(t, (l = [])); l.push(f); return () => l.splice(l.indexOf(f), 1); }
  emit(t, d) { const l = this.handlers.get(t); if (l) for (const f of [...l]) f(d); const a = this.handlers.get('*'); if (a) for (const f of a) f(t, d); }
  later(t, fn) { this.timers.push({ t: this.time + t, fn }); }
  perk(k) { return this.perks[k] || 0; }
  boost(k) { return !!this.boosts[k]; }
  wire() {
    this.on('shot', ({ gun, quiet, mz, dir }) => { const P = this.player, d = gun.def; this.fx.muzzle(mz.x, mz.y, mz.z, dir.x, dir.y, dir.z, { k: d.vm.flash, quiet, slot: 0, vx: P.vx, vz: P.vz }); });
    this.on('eject', (gun) => this.fx.eject(gun, this.vm, this.R.camera, this.player));
    this.on('magdrop', (gun) => { if (gun.def.shells || gun.def.mount) return; const p = this.vm.pt, P = this.player, e = this.R.camera.matrixWorld.elements; this.fx.db.add(gun.def.slot === 'side' ? 'mag9' : 'mag', p.x - e[8] * 0.05 - e[0] * 0.05, p.y - 0.22, p.z - e[10] * 0.05 - e[2] * 0.05, { v: [P.vx - e[0] * 0.3, -0.8, P.vz - e[2] * 0.3], w: [2, 1, 3], q: [0, Math.sin(P.yaw / 2), 0, Math.cos(P.yaw / 2)] }); });
  }
  *load(theme, seed) {
    this.emit('leave'); this.timers.length = 0; this.bal.clear(); yield* this.world.load(theme, seed); const L = this.world.level, s = L.start; this.openView(s); this.player.spawn(s.x, s.z, s.yaw); this.acc = 0; this.fx.onLevel(L); for (const o of this.systems) o.onLevel && o.onLevel(L); this.placeCamera(0, 1); this.emit('level', L);
  }
  // nobody should arrive with a column in the face: a clear spot near the planned one, looking down the longest view
  openView(s) {
    const L = this.world.level, N = this.world.nav, q = {}, ray = (x, z, a, max) => (L.raycast(x, 1.5, z, -Math.sin(a), 0, -Math.cos(a), max, q) ? q.t : max); let best = null, bs = -1; for (let i = 0; i < 60; i++) { const x = s.x + (i ? (Math.random() - 0.5) * 5 : 0), z = s.z + (i ? (Math.random() - 0.5) * 5 : 0), c = N.at(x, z); if (!N.open(c) || N.cost[c] > 1 || !N.walk(s.x, s.z, x, z) && i) continue; for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.2832, d = Math.min(ray(x, z, a, 26), ray(x, z, a + 0.16, 18) * 1.4, ray(x, z, a - 0.16, 18) * 1.4, ray(x, z, a + 0.45, 6) * 3.4, ray(x, z, a - 0.45, 6) * 3.4); if (d > bs) { bs = d; best = [x, z, a]; } } } if (best) { [s.x, s.z] = best; s.yaw = best[2]; }
  }
  // builds a floor in slices short enough for the loading screen to keep moving, then drops the player into it
  async enter(theme, seed, o = {}) {
    const W = this.world, P = this.player, D = this.loading = { k: 0, msg: '' }; if (this.fresh && W.theme && W.theme.id === theme) { this.fresh = false; const S = W.level.start; this.fade(1, 0); await this.weapons.show(); P.spawn(S.x, S.z, S.yaw); P.y = Math.min(W.level.H - 1.95, 1.4); this.state = 'play'; this.acc = 0; this.R.cut = true; this.fade(0, 1.4); return W.level; } this.fresh = false; this.state = 'load'; this.frozen = false; this.fade(1, 0); let t = performance.now();
    for (const [k, msg] of this.load(theme, seed)) { D.k = k * 0.9; D.msg = msg; if (k > 0.55 || performance.now() - t > 13) { await tick(); t = performance.now(); } }
    D.msg = 'opening your eyes'; await Promise.all([W.ready(), this.weapons.show()]); D.k = 0.95; await tick(); this.warmUp(); D.k = 1; await tick(); P.y = Math.max(0, Math.min(W.level.H - 1.95, 1.4)); P.vy = 0; this.state = 'play'; this.acc = 0; this.fade(0, 1.6); void o; return W.level;
  }
  // picture to black (1) or back (0) within s seconds
  fade(k, s) { this.fadeK = k; this.fadeS = s; if (!s) this.R.fxState.black = k; }
  // every shader and texture gets used once behind the black screen
  warmUp() { const R = this.R; this.placeCamera(0, 1); this.world.update(0.016); this.vm.frame(0.016); this.fx.frame(0.016, 0); for (let i = 0; i < 2; i++) R.render(1 / 60); R.cut = true; }
  controls() {
    const I = this.input, d = (...k) => I.down(...k), on = this.state === 'play' && I.locked && !this.frozen; const { p, w } = I.take(); if (!on) return NONE();
    return { mx: (d('KeyD', 'ArrowRight') ? 1 : 0) - (d('KeyA', 'ArrowLeft') ? 1 : 0), mz: (d('KeyS', 'ArrowDown') ? 1 : 0) - (d('KeyW', 'ArrowUp') ? 1 : 0), jump: p.includes('Space'), crouchHold: d('KeyC', 'ControlLeft'), crouchPress: p.includes('KeyC') || p.includes('ControlLeft'), toggleCrouch: settings.toggleCrouch, sprint: d('ShiftLeft', 'ShiftRight'), lean: this.leaning(d, p), fire: I.b0, aim: I.b2, aimKey: d('KeyZ'), use: d('KeyF'), pressed: p, wheel: w, ads: 0 };
  }
  leaning(d, p) { if (!settings.toggleLean) return (d('KeyE') ? 1 : 0) - (d('KeyQ') ? 1 : 0); if (p.includes('KeyE')) this.leanT = this.leanT === 1 ? 0 : 1; if (p.includes('KeyQ')) this.leanT = this.leanT === -1 ? 0 : -1; if (this.player.sprinting) this.leanT = 0; return this.leanT || 0; }
  // mouse look goes straight to the view, once per rendered frame. Pulling down eats recoil first.
  turn() {
    const [x, y] = this.input.look(); if (this.state !== 'play' || !this.player.alive || this.frozen) return; const P = this.player, W = this.weapons, k = (0.0021 * settings.sens) / this.zoom, dx = x * k, dy = y * k * (settings.invert ? -1 : 1);
    if (dy > 0 && W.rpT > 0) { const q = Math.min(dy, W.rpT); W.rpT -= q; const r = Math.min(q, P.rp); P.rp -= r; P.pitch = clamp(P.pitch - (dy - r), -1.5, 1.5); } else P.pitch = clamp(P.pitch - dy, -1.5, 1.5); if (dx * W.ryT > 0) { const q = Math.sign(dx) * Math.min(Math.abs(dx), Math.abs(W.ryT)), r = Math.sign(dx) * Math.min(Math.abs(q), Math.abs(P.ry)); W.ryT -= q; P.ry -= r; P.yaw -= dx - r; } else P.yaw -= dx; this.look[0] += dx; this.look[1] += dy;
  }
  step(dt) {
    this.time += dt; const inp = this.inp || this.controls(); this.inp = null; for (let i = 0; i < this.timers.length; i++) { const t = this.timers[i]; if (t.t <= this.time) { this.timers.splice(i--, 1); t.fn(); } }
    for (const o of this.systems) o.pre && o.pre(dt, inp); this.weapons.step(dt, inp); this.player.step(dt, inp); this.bal.step(dt); const ev = this.world.step(dt); if (ev.length) this.world.glass.scan(ev); this.fx.step(dt); for (const o of this.systems) o.step && o.step(dt, inp, ev); for (const e of this.player.events) this.emit('player:' + e.type, e); this.player.events.length = 0; if (ev.length) this.emit('contacts', ev);
  }
  // ---- what the player can do to the world ----
  interact() { for (const o of this.systems) if (o.interact && o.interact()) return true; return false; }
  kick() {
    const P = this.player, W = this.world, L = W.level, e = this.R.camera.matrixWorld.elements, dx = -e[8], dz = -e[10], l = Math.max(0.2, Math.hypot(dx, dz)), fx = dx / l, fz = dz / l, fy = clamp(-e[9] * 0.6, -0.5, 0.35), x = P.x, y = P.y + 0.95 * (1 - 0.35 * P.crouch) + fy * 0.3, z = P.z, max = 1.35; let what = null, t = max;
    if (this.actors) { const h = this.actors.melee(x, y, z, fx, fz, max); if (h) { this.emit('kickhit', { x: x + fx * 0.8, y, z: z + fz * 0.8, surf: 'flesh' }); P.punch(-1.6, 0, 1.4); return; } }
    const p = {}, a = {}; for (const oy of [0, -0.45, 0.35]) { if (W.props.raycast(x, y + oy, z, fx, 0, fz, max, p) && p.t < t) { t = p.t; what = { p: p.prop, y: y + oy, nx: p.nx, ny: p.ny, nz: p.nz }; } } if (L.raycast(x, y, z, fx, 0, fz, Math.min(t, max - 0.1), a, 1) && a.box) what = { a, t: a.t };
    if (!what) return; P.punch(-2.2, 0, 2); P.shake(0.16); if (what.p) { const q = what.p, m = clamp(q.def.m, 1.2, 46) * 4.2, hx = x + fx * t, hz = z + fz * t; if (q.leaf) { this.emit('kickhit', { x: hx, y: what.y, z: hz, surf: q.def.s, prop: q }); this.doors.kick(q, hx, what.y, hz, fx, fz); return; } W.props.push(q, fx * m, m * (q.def.m < 14 ? 0.3 : 0.12), fz * m, hx, Math.max(q.y + 0.1, what.y), hz); this.emit('kickhit', { x: hx, y: what.y, z: hz, surf: q.def.s, prop: q }); this.fx.puff(hx, what.y, hz, -fx, 0, -fz, this.fx.dustCol(q.def.s), 2, 0.25, 0.8, 0.3); if (W.props.hurt(q, 34, { owner: P })) this.fx.breakProp(q, hx, what.y, hz, fx, 0.1, fz, 3); return; }
    if (a.box.glass) { this.emit('kickhit', { x: x + fx * a.t, y, z: z + fz * a.t, surf: 'glass' }); W.glass.smash(a.box, x + fx * a.t, y, z + fz * a.t, [fx, 0, fz], 1.5); return; }
    const hx = x + fx * a.t, hz = z + fz * a.t, s = a.box.seg, surf = a.box.surf || (L.theme.surf || {}).wall || 'gypsum'; this.emit('kickhit', { x: hx, y, z: hz, surf }); this.fx.puff(hx, y, hz, a.nx, 0, a.nz, this.fx.dustCol(surf), 4, 0.4, 1, 0.45); if (s && s.breakable && s.kind !== 'lintel') { const u = s.u(hx, hz), v = y - s.y0, near = W.walls_.near(s, u, v, 0.34), q = s.boot && Math.hypot(s.boot[0] - u, s.boot[1] - v) < 0.4; if (!near && !q) { s.boot = [u, v]; this.fx.crack(hx, y, hz, a.nx, a.nz); } else { const R = 0.29 + Math.random() * 0.08; W.walls_.carve(s, s.u(hx, hz), y - s.y0, R, 0.8); W.walls_.carve(s, s.u(hx, hz) + (Math.random() - 0.5) * 0.2, y - s.y0 - 0.25, R * 0.8, 0.8); this.fx.opened(s, hx, y, hz, a.nx, a.nz, R, fx, fz); } }
  }
  throwFrag() { const P = this.player, e = this.R.camera.matrixWorld.elements; if (this.throwables) this.throwables.throw(e[12] - e[8] * 0.35 + e[0] * 0.12, e[13] + 0.02, e[14] - e[10] * 0.35 + e[2] * 0.12, -e[8] * 14.5 + P.vx * 0.7, -e[9] * 14.5 + 2.4, -e[10] * 14.5 + P.vz * 0.7, P); }
  hurtPlayer(d, b) { const P = this.player; if (!P.alive || this.state !== 'play') return; const before = P.hp; P.hurt(d * (this.tough || 1), b); if (P.hp < before || !b.blast) { P.punch(d * 0.10, (Math.random() - 0.5) * d * 0.14, (Math.random() - 0.5) * d * 0.2); P.shake(clamp(d / 70, 0.08, 0.45)); } }

  placeCamera(a, dt) { const c = this.R.camera; if (this.view) { this.view.place(c, dt); return; } this.player.camera(c, a, dt, { ads: this.adsK || 0, bob: settings.bob, shake: settings.shake }); const run = this.player.sprinting ? 1.045 : this.player.slide > 0 ? 1.06 : 1; this.runF = damp(this.runF || 1, run, 7, dt); this.fov = damp(this.fov, vfov(settings.fov * this.runF, this.zoom), 30, dt); c.fov = this.fov; c.updateMatrixWorld(true); }
  torch(dt) { const F = this.R.flash, c = this.R.camera.matrixWorld.elements, on = this.weapons.light && this.player.alive ? 1 : 0; F.on = damp(F.on, on, 40, dt); if (F.on < 0.01) F.on = 0; const m = this.vm.mz, d = this.vm.mzDir, k = 1 - this.adsK * 0.5; F.pos.set(c[12] + (m.x - c[12]) * 0.4 * k, c[13] + (m.y - c[13]) * 0.4 * k - 0.02, c[14] + (m.z - c[14]) * 0.4 * k); F.dir.set(d.x * 0.6 - c[8] * 0.4, d.y * 0.6 - c[9] * 0.4, d.z * 0.6 - c[10] * 0.4).normalize(); }
  frame(real) {
    this.turn(); if (this.slowT > 0) { this.slowT -= real; if (this.slowT <= 0) this.slow = 1; } const dt = Math.min(real, 0.1) * this.slow; let n = 0; if (this.state !== 'pause' && this.state !== 'menu') { this.acc += dt; while (this.acc >= DT && n < 5) { this.step(DT); this.acc -= DT; n++; } if (this.acc > DT * 2) this.acc = 0; }
    const a = clamp(this.acc / DT), P = this.player, W = this.world, R = this.R; this.alphaT = this.acc; const fdt = this.state === 'pause' ? 0 : dt, sdt = Math.max(fdt, 1e-4); this.placeCamera(a, sdt); W.props.frame(a); W.update(fdt); this.vm.frame(sdt); this.torch(sdt); this.fx.frame(fdt, a); for (const o of this.systems) o.frame && o.frame(fdt, a); if (W.sight) { W.cull(R.camera); this.actors && this.actors.cull(W.sight); }
    this.lightT = (this.lightT || 0) - real; if (this.lightT <= 0) { this.lightT = 0.12; this.lightRaw = W.lights.levelAt(P.x, P.y + 1.4, P.z); } this.lightHere = damp(this.lightHere, clamp(0.15 + this.lightRaw * 0.9, 0.12, 1.6), 5, sdt);
    const S = R.fxState; S.scope = this.weapons.scoped > 0.92 ? 1 : 0; S.damage = damp(S.damage, 0, 3.2, sdt); S.blind = damp(S.blind, 0, 2.2, sdt); S.low = damp(S.low, P.alive ? clamp(1 - P.hp / 45) : 1, 4, sdt); if (this.fadeK !== undefined) S.black += clamp(this.fadeK - S.black, -real / this.fadeS, real / this.fadeS); if (S.glitch > 0) S.glitch = Math.max(0, S.glitch - sdt * 1.6); R.render(sdt);
  }
}
export { THREE, Character };
