// What is stacked comes down. Racking that loses an upright drops its bays, loads burst into what they were
// packed from, falling weight hurts whoever is under it, fragile things break when they land, and the
// forklifts still start.
import * as THREE from 'three';
import { Prop } from './propfield.js';
import { RACK } from './stock.js';
import { clamp, rand, chance, gauss, pick, damp } from '../core/math.js';

const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), M = {}, CAP = 64, FRAGILE = { glass: 1, ceramic: 1 };

export class Stacks {
  constructor(G) { this.g = G; G.stacks = this; G.systems.push(this); this.of = new Map(); this.loose = []; this.q = []; this.trucks = []; this.wrapped = []; this.tick = 0; G.on('explosion', (e) => this.blast(e)); }
  onLevel(L) {
    for (const t of this.trucks) this.g.use.remove(t.item); this.of.clear(); this.loose.length = this.q.length = this.trucks.length = 0; this.rack = L.racks || []; this.soundT = 0; this.cocoT = rand(35, 70);
    for (const r of this.rack) { r.frames.forEach((e, k) => e && e.ref && this.of.set(e.ref, [r, k, -1])); r.bays.forEach((b, k) => { b.gone = false; b.beams.forEach((e, l) => e && e.ref && this.of.set(e.ref, [r, k, l])); }); }
    for (const e of L.props) if (e.type === 'forklift' && e.ref) this.truck(e.ref);
  }

  // ---- racking ----
  // called when a part of it has taken all it can
  give(p, dx = 0, dz = 0) { const o = this.of.get(p); if (!o || !p.fixed) { p.hp = p.def.hp; return; } const [r, k, l] = o; if (l < 0) this.fail(r, k, Math.abs(dx) > 0.25 ? Math.sign(dx) : r.f); else this.beam(r.bays[k], l, r.f); }
  noise(x, y, z, big) { const A = this.g.audio, e = { x, y, z }; A.at('x_metal', e, { g: big ? 1.25 : 0.7, r: big ? 0.62 : 0.85, d0: 5, max: 80, far: true }); A.at('creak', e, { g: big ? 1.2 : 0.6, r: 0.5, d0: 4, max: 60, lim: 0.2 }); if (big) { A.at('x_metal', e, { g: 0.9, r: 0.8, t: 0.22, d0: 5, max: 80 }); A.at('stomp', e, { g: 0.8, r: 0.7, t: 0.6, d0: 5, max: 80 }); this.g.actors.noise(x, z, 34, 'crash'); } }
  fail(r, k, side, n = 0) {
    const G = this.g, W = G.world, f = r.frames[k] && r.frames[k].ref; if (!f || !f.alive || !f.fixed) return; const x = f.x, z = f.z; this.noise(x, 2, z, n < 2); W.props.release(f, side * 0.4, 0, gauss() * 0.25, gauss() * 0.15, 0, -side * rand(0.35, 0.7)); f.hp = f.def.hp;
    if (r.bays[k - 1]) this.drop(r, k - 1, 1, side); if (r.bays[k]) this.drop(r, k, -1, side); for (const e of [-1, 1]) if (n < 4 && r.frames[k + e] && chance(0.6 - n * 0.1)) G.later(rand(0.4, 0.8), () => this.fail(r, k + e, side, n + 1));
    for (let i = 0; i < 5; i++) G.fx.puff(x + gauss() * 0.5, rand(0.3, 4), z + gauss() * 0.7, side * 0.5, -0.2, 0, [0.42, 0.38, 0.32], 2, 1.3, 1.4, 0.4, 3); const P = G.player, d = Math.hypot(P.x - x, P.z - z); P.shake(clamp(0.9 - d * 0.05, 0, 0.7));
  }
  // one bay loses the upright at its +z (end = 1) or -z end: the beams turn about the end that still hangs
  drop(r, k, end, side) {
    const b = r.bays[k], G = this.g, W = G.world, P = W.props; if (b.gone) return; b.gone = true;
    b.beams.forEach((e) => { const p = e.ref; if (!p || !p.alive || !p.fixed) return; const w = rand(0.7, 1.3); P.release(p, side * rand(0, 0.4), -w * 1.1, 0, end * w, 0, 0); p.hp = p.def.hp; });
    for (const e of b.items) { const p = e.ref; if (!p || !p.alive || p.fixed || !(e.lvl > 0 || e.loose)) continue; P.wakeup(p); W.phys.nudge(p.body, side * rand(0.3, 1.4), -0.4, end * rand(0, 0.4), end * rand(0, 0.6), 0, -side * rand(0, 0.9)); }
    if (b.veil && !b.veil.dead) this.clear(b.veil); G.later(0.55, () => { const x = r.x + side * 0.6; for (let i = 0; i < 6; i++) G.fx.puff(x + gauss() * 0.7, rand(0.05, 0.5), b.z + gauss(), side * 0.6, 0.25, gauss() * 0.4, [0.45, 0.41, 0.35], 2, 1.7, 1.8, 0.42, 4); });
  }
  // a single beam lets go
  beam(b, l, side) { const W = this.g.world, P = W.props, p = b.beams[l].ref, y = RACK.y[l]; this.noise(p.x, y, p.z, false); P.release(p, side * rand(0, 0.3), -0.6, 0, pick([-1, 1]) * rand(0.4, 1.2), 0, -side * rand(0, 0.5)); p.hp = p.def.hp; for (const e of b.items) { const q = e.ref; if (q && q.alive && !q.fixed && q.y > y - 0.1 && q.y < y + 1.45) { P.wakeup(q); W.phys.nudge(q.body, side * rand(0.1, 0.8), -0.3, 0, 0, 0, -side * rand(0, 0.4)); } } }
  // light and sight pass where the goods stood
  clear(v) { const W = this.g.world, b = v.b, x = (b[0] + b[3]) / 2, z = (b[2] + b[5]) / 2; v.dead = true; W.vox.set([b[0] - 0.05, b[1], b[2], b[3] + 0.05, b[4], b[5]], false); W.lights.soon(x, z, 1.4); W.R.shadows.invalidate(x, z, 1.4); W.gi.boost = Math.max(W.gi.boost, 0.8); W.level.version++; }
  blast({ x, y, z, k }) { for (const r of this.rack) { if (Math.abs(r.x - x) > 3.4 * k) continue; for (const e of r.frames) { const p = e.ref, d = Math.hypot(r.x - x, p ? (p.z - z) * 0.9 : 0); if (p && p.alive && p.fixed && d < 2.9 * k && y < 5 && this.g.world.props.hurt(p, 330 * (1 - d / (3.1 * k)))) this.g.later(rand(0.05, 0.25), () => this.give(p, r.x - x, 0)); } } }

  // ---- loads ----
  // the parts of a burst load keep its motion and fly apart; how many depends on what already lies about
  spill(p, f = 2, dx = 0, dz = 0) {
    const G = this.g, W = G.world, P = W.props, S = p.def.spill; if (!p.alive || !S) return; const q = [p.qx, p.qy, p.qz, p.qw], o = W.phys.motion(p.body, {}), s = p.def.s, c = G.fx.dustCol(s); if (p.fixed) o.x = o.y = o.z = 0; G.emit('break', { surf: s, x: p.x, y: p.y + p.cy, z: p.z, prop: p, m: p.def.m }); G.fx.unmark(p); P.destroy(p);
    const room = this.room(S.n + 1), n = Math.max(Math.min(S.n, room), 3), L = [...S.list.slice(0, n), ...(S.bare ? [] : [['pallet', 0, 0, 0, 0]])]; for (const [t, x, y, z] of L) { _q.set(...q); _v.set(x, y, z).applyQuaternion(_q); const e = P.spawn(t, p.x + _v.x, Math.max(0.005, p.y + _v.y), p.z + _v.z, 0, { quat: q, wake: true }); if (!e) continue; const pal = t === 'pallet' && !S.bare, l = Math.max(0.2, Math.hypot(_v.x, _v.z)), g = pal ? 0.1 : f * rand(0.25, 0.75); W.phys.setVel(e.body, o.x * 0.75 + (_v.x / l) * g + dx * g * 0.7, o.y * 0.35 + (pal ? 0 : rand(0, g * 0.7)), o.z * 0.75 + (_v.z / l) * g + dz * g * 0.7, o.wx * 0.5 + gauss() * g, gauss() * g * 0.6, o.wz * 0.5 + gauss() * g); if (p.by) e.by = p.by; this.loose.push(e); if (t === 'wrapped') this.cocoon(e); }
    const y = p.y + p.cy; for (let i = 0; i < 5; i++) G.fx.puff(p.x + gauss() * 0.4, y + gauss() * 0.3, p.z + gauss() * 0.4, gauss() * 0.4, 0.2, gauss() * 0.4, c, 2, 1.2, 1.5, 0.42, 2.6); G.fx.chips(p.x, y, p.z, 0, 0.4, 0, c, 18, 3.4); if (p.def.dust) this.dust(p); if (s === 'card' || s === 'plastic') G.fx.pp.burst(p.x, y, p.z, 4, 2, 0, [0, 0.3, 0]); if (s === 'glass') G.fx.sh.burst(p.x, y, p.z, 40, 0.024, 3);
  }
  dust(p) { const G = this.g; for (let i = 0; i < 14; i++) G.fx.puff(p.x + gauss() * 0.4, p.y + rand(0.1, 0.9), p.z + gauss() * 0.4, gauss() * 0.6, rand(0, 0.5), gauss() * 0.6, [0.66, 0.63, 0.56], 1, 2.3, 2.4, 0.62, 5.5); }
  // makes room for new pieces by taking away resting ones nobody looks at
  room(n) { const S = this.g.world.sight, P = this.g.world.props, a = this.loose = this.loose.filter((p) => p.alive); for (let i = 0; i < a.length && a.filter((p) => p.alive).length + n > CAP; i++) { const p = a[i]; if (p.alive && p.rest && !(S && S.sees(p.x, p.y + 0.2, p.z, 0.6))) P.destroy(p); } this.loose = a.filter((p) => p.alive); return CAP - this.loose.length; }
  // not a person. some of them breathe
  cocoon(p) { this.wrapped.push(p); p.live = chance(0.45); }

  // ---- things meeting ----
  meet(p, o, c) {
    if (!(p instanceof Prop) || !p.alive || p.leaf) return; const G = this.g, P = G.world.props, d = p.def, v = c.v, t = G.time, q = o instanceof Prop ? o : null;
    if (d.give && p.fixed) { if (q && !q.fixed && q.def.m > 25 && v > 2.2 && P.hurt(p, q.def.m * v * 0.27)) this.q.push(() => this.give(p, this.push(q))); return; }
    if (o && o.actor) { this.crush(p, o.actor, c); return; } if (v < 2.5 || t - (p.impT || -9) < 0.1) return; p.impT = t; const drive = p.drive || (q && q.drive);
    if (d.m > 38 && v > 3) { G.fx.puff(c.x, c.y + 0.05, c.z, 0, 0.4, 0, G.fx.dustCol('concrete'), 3, 1.1, 1.4, 0.36, 2.4); const l = Math.hypot(G.player.x - c.x, G.player.z - c.z); G.player.shake(clamp(v * d.m * 0.0006 * (1 - l / 16), 0, 0.35)); if (t > this.soundT) { this.soundT = t + 0.07; G.audio.at('stomp', c, { g: clamp(v * 0.09, 0.2, 0.8), r: 1.1, d0: 3, max: 46 }); } }
    if (p.fixed || d.hp > 1e8 || !d.hp) return; if (d.spill || d.burst === 'fire' || d.burst === 'tank') { if (v > (drive ? 2.2 : 4.3) + (d.burst === 'fire' ? 1.6 : 0)) this.q.push(() => { if (p.alive) { p.by = p.by || { owner: G.player }; G.fx.breakProp(p, c.x, c.y, c.z, 0, 0, 0, clamp(v * 0.4, 1.4, 4)); } }); return; }
    const th = FRAGILE[d.s] ? 2.5 : d.s === 'card' ? 6.3 : 4.8; if (v > th && P.hurt(p, (v - th) * (FRAGILE[d.s] ? 55 : 15))) this.q.push(() => G.fx.breakProp(p, c.x, c.y, c.z, 0, 0.2, 0, clamp(v * 0.35, 1, 3.4)));
  }
  push(p) { const v = this.g.world.phys.vel(p.body, M); return Math.abs(v.x) > 0.4 ? v.x : 0; }
  crush(p, a, c) {
    const G = this.g, m = p.def.m, v = G.world.phys.vel(p.body, M); let s = Math.hypot(v.x, v.y, v.z); if (c.v > s) s = c.v; if (m < 5 || s < 2.4 || !a.alive || a.y > 1.4 || G.time - (a.crushT || -9) < 0.35) return; a.crushT = G.time; const f = Math.min(m, 420) * s * 0.26, l = Math.hypot(v.x, v.y, v.z) || 1, big = f > 45, dx = v.x / l, dz = v.z / l; G.emit('kickhit', { x: c.x, y: c.y, z: c.z, surf: 'flesh' });
    this.q.push(() => { if (!a.alive) return; a.struck({ x: a.x - dx * 0.1, y: clamp(c.y, 0.3, 1.7), z: a.z - dz * 0.1, dx, dy: v.y / l, dz, blade: true, blunt: true, owner: (p.by && p.by.owner) || G.player, gone: 1 }, { zone: c.y > 1.45 ? 'head' : 'chest', part: 1, bone: 5, t: 0 }, clamp(f, 6, 420)); if (a.alive && big && (a.T.tough || 1) < 3) a.knock(dx * 3.5, 0.8, dz * 3.5, null, rand(1, 1.8)); });
  }
  // the player's body is not a physics body: look for heavy things that move through it
  under() {
    const G = this.g, Pl = G.player, W = G.world; if (!Pl.alive) return; for (const p of W.props.awake) { const d = p.def, m = d.m; if (m < 5 || p.leaf || p === this.ride) continue; const dx = Pl.x - p.x, dz = Pl.z - p.z; if (Math.abs(dx) > p.r + 0.4 || Math.abs(dz) > p.r + 0.4 || G.time - (p.hitT || -9) < 0.8) continue; const v = W.phys.vel(p.body, M), s = Math.hypot(v.x, v.y, v.z); if (s < 3 || v.x * dx + v.z * dz + v.y * -1 < 0) continue; _q.set(p.qx, p.qy, p.qz, p.qw).invert();
      for (const h of [1.6, 1, 0.4]) { _v.set(dx, Pl.y + h * (1 - 0.35 * Pl.crouch) - p.y, dz).applyQuaternion(_q); if (_v.x < d.min[0] - 0.24 || _v.x > d.max[0] + 0.24 || _v.y < d.min[1] - 0.2 || _v.y > d.max[1] + 0.2 || _v.z < d.min[2] - 0.24 || _v.z > d.max[2] + 0.24) continue; p.hitT = G.time; G.hurtPlayer(clamp(m * s * 0.085, 2, 60), { x: p.x, y: p.y, z: p.z, ox: p.x, oz: p.z, dx: v.x / s, dy: v.y / s, dz: v.z / s, melee: true, owner: null }); Pl.shove && Pl.shove(v.x * 0.5, 0.4, v.z * 0.5); break; } }
  }

  // ---- forklifts ----
  truck(p) { const t = { p, spent: false, item: null }; t.item = this.g.use.add({ x: p.x, y: 1.1, z: p.z, r: 2.0, label: 'START FORKLIFT', hold: 0.5, when: () => !t.spent && p.alive && !this.run && 1 - 2 * (p.qx * p.qx + p.qz * p.qz) > 0.9, begin: () => this.g.audio.at('switch', p, { g: 0.8 }), on: () => this.start(t) }); this.trucks.push(t); }
  start(t) { const G = this.g, p = t.p, A = G.audio, e = { x: p.x, y: 1, z: p.z }; t.spent = true; p.by = { owner: G.player }; p.drive = true; G.world.props.wakeup(p); this.ride = p; this.run = { t: 0, v: 0, low: 0, p, tk: t, a: A.loop('a_machine', { ...e, g: 0.75, r: 1.5, d0: 3, max: 50 }), wob: rand(-1, 1) }; A.at('breaker_on', e, { g: 0.6, r: 1.2 }); A.at('beep', e, { g: 0.7, t: 0.05, d0: 4, max: 60 }); A.at('beep', e, { g: 0.7, t: 0.5, d0: 4, max: 60 }); G.actors.noise(p.x, p.z, 20, 'crash'); }
  drive(dt) {
    const R = this.run, p = R.p, G = this.g, W = G.world, B = W.phys; if (!p.alive) { this.halt(); return; } R.t += dt; _q.set(p.qx, p.qy, p.qz, p.qw); _v.set(0, 0, 1).applyQuaternion(_q); const fx = _v.x, fz = _v.z, up = 1 - 2 * (p.qx * p.qx + p.qz * p.qz), o = B.motion(p.body, M), go = o.x * fx + o.z * fz, l = Math.hypot(fx, fz) || 1;
    if (up < 0.8 || R.t > 9) { this.halt(); return; } if (R.t > 0.35) { const lost = R.v - go; for (const a of G.actors.list) { if (!a.alive || a.y > 1) continue; const dx = a.x - p.x, dz = a.z - p.z, u = dx * fx + dz * fz, w = dx * fz - dz * fx; if (u < 0.6 || u > 7.5 || Math.abs(w) > 1.0) continue; if (u < 2.35 && Math.abs(w) < 0.78 && R.v > 1.2) { R.soft = 0.3; B.setVel(p.body, fx * R.v, o.y, fz * R.v, 0, 0, 0); this.crush(p, a, { x: a.x, y: 1, z: a.z, v: R.v }); } else if (a.goTo && a.team === 'enemy' && a.down <= 0 && a.leapt !== R && chance(dt * 9)) { a.leapt = R; const sd = (w >= 0 ? 1 : -1) * 2.2; if (a.goTo(a.x + fz * sd, a.z - fx * sd)) { a.plan = { kind: 'strafe', until: G.time + 1.1 }; G.actors.bark(a, 'grenade', 0.7); } } }
      R.soft = Math.max(0, (R.soft || 0) - dt); if (R.v > 1.4 && lost > 0.9 && !R.hit && !R.soft) { R.hit = R.t; this.crash(p, fx, fz, R.v); } R.low = R.v > 0.5 && go < 0.3 ? R.low + dt : 0; if (R.low > 0.7 || (R.hit && R.t - R.hit > 1.7)) { this.halt(true); return; } R.v = R.hit ? 1.7 : Math.min(5.2, R.v + 2.7 * dt); B.wake(p.body); B.setVel(p.body, (fx / l) * R.v, Math.min(o.y, 0.4), (fz / l) * R.v, o.wx * 0.9, damp(o.wy, Math.sin(R.t * 1.7 + R.wob) * 0.05, 4, dt), o.wz * 0.9); }
    if (R.a && !R.a.dead) { R.a.o.x = p.x; R.a.o.z = p.z; } if ((R.nT = (R.nT || 0) - dt) <= 0) { R.nT = 0.4; G.actors.noise(p.x, p.z, 16, 'crash'); G.fx.flash(2, p.x, p.y + 2.35, p.z, 2.4, 7, 0.2, [1, 0.45, 0.05], false); }
  }
  crash(p, fx, fz, v) { const G = this.g, x = p.x + fx * 1.6, z = p.z + fz * 1.6, e = { x, y: 0.7, z }; G.audio.at('x_metal', e, { g: 1.3, r: 0.6, d0: 6, max: 90, far: true }); G.audio.at('boomfar', e, { g: 0.7, r: 1.3, d0: 6, max: 90 }); G.fx.sparks(x, 0.5, z, -fx, 0.4, -fz, 46, 7); G.fx.puff(x, 0.4, z, -fx, 0.3, -fz, [0.4, 0.37, 0.33], 8, 1.6, 2, 0.45, 3); G.actors.noise(x, z, 32, 'crash'); const P = G.player; P.shake(clamp(1 - Math.hypot(P.x - x, P.z - z) * 0.06, 0, 0.6)); for (const [f, [r, k]] of this.of) if (this.of.get(f)[2] < 0 && f.fixed && f.alive && Math.hypot(f.x - x, f.z - z) < 1.15 + v * 0.08) this.q.push(() => this.fail(r, k, fx > 0.4 ? 1 : fx < -0.4 ? -1 : r.f)); }
  halt(smoke) { const R = this.run, G = this.g; this.run = null; if (!R) return; const p = R.p; p.drive = false; G.audio.stop(R.a, 0.5); G.audio.at('zap', p, { g: 0.6 }); G.later(1.2, () => { if (this.ride === p) this.ride = null; }); if (smoke) { G.fx.sparks(p.x, 0.9, p.z, 0, 1, 0, 24, 4); for (let i = 0; i < 9; i++) G.later(i * 0.5, () => G.fx.puff(p.x, p.y + 1, p.z, 0, 1, 0, [0.16, 0.16, 0.17], 2, 1.1, 0.9, 0.4, 3.4)); } }

  step(dt, inp, ev) {
    if (this.run) this.drive(dt); for (const c of ev) if (c.v > 2.1) { this.meet(c.a, c.b, c); this.meet(c.b, c.a, c); } if (this.q.length) { const q = this.q; this.q = []; for (const f of q) f(); } if (this.g.world.props.awake.size) this.under(); if (++this.tick % 60 === 0) this.wait();
    for (let i = this.wrapped.length - 1; i >= 0; i--) { const p = this.wrapped[i]; if (!p.alive) { this.wrapped.splice(i, 1); if (p.live) this.born(p); continue; } if (p.live && p.rest) { p.squirm = (p.squirm || rand(1.2, 5)) - dt; if (p.squirm < 1.3 && chance(0.16)) { this.g.world.props.push(p, gauss() * 14, 9, gauss() * 14, p.x + gauss() * 0.2, p.y + rand(0.1, 0.6), p.z + gauss() * 0.4); } if (p.squirm <= 0) { p.hp = 0; this.g.fx.breakProp(p, p.x, p.y + 0.3, p.z, 0, 0.5, 0, 2.4); } } else if (p.live && p.squirm > 0 && p.squirm < 1.3) { p.squirm -= dt; if (p.squirm <= 0) { p.hp = 0; this.g.fx.breakProp(p, p.x, p.y + 0.3, p.z, 0, 0.5, 0, 2.4); } } }
  }
  born(p) { const G = this.g, A = G.actors, W = G.world; if (!W.nav || A.list.length > 14) return; const c = W.nav.snap(p.x, p.z, 6), P = G.player; if (c < 0) return; const s = { x: W.nav.x(c), z: W.nav.z(c) }; G.audio.at('hollowscream', { x: p.x, y: 1, z: p.z }, { g: 1, r: rand(0.9, 1.1), d0: 3, max: 50 }); A.spawn('hollow', s.x, s.z, Math.atan2(P.x - s.x, P.z - s.z), { extra: true }); }
  // now and then one of the wrapped loads stops waiting
  wait() { const G = this.g; if (!this.rack.length) return; if ((this.backT = (this.backT ?? rand(20, 50)) - 1) <= 0) this.reversing(); if (!G.run || G.run.state !== 'wave' || (this.cocoT -= 1) > 0) return; const P = G.player, S = G.world.sight; for (const p of G.world.props.list) if (p.type === 'load18' && p.alive && p.y < 0.3) { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d > 2.6 && d < 9 && S.sees(p.x, 1, p.z, 0.6)) { this.cocoT = rand(45, 90); this.burst(p); return; } } }
  // something reverses, somewhere. there is nothing there
  reversing() { const G = this.g, L = G.world.level, a = rand(0, 6.28), d = rand(16, 32); this.backT = rand(50, 120); const x0 = clamp(G.player.x + Math.cos(a) * d, 3, L.W - 3), z0 = clamp(G.player.z + Math.sin(a) * d, 13, 46), n = 5 + ((Math.random() * 5) | 0), vx = gauss() * 0.5, vz = gauss() * 0.5; for (let i = 0; i < n; i++) G.later(i * 0.92, () => G.audio.at('beep', { x: x0 + vx * i, y: 1, z: z0 + vz * i }, { g: 0.34, vary: 0, d0: 5, max: 70, lp: 2600, wet: 1.8 })); if (chance(0.5)) G.later(n * 0.92 + 0.5, () => G.audio.at('boomfar', { x: x0, y: 1, z: z0 }, { g: 0.3, r: 1.3, d0: 6, max: 80, lp: 700, wet: 2 })); }
  burst(p) { const G = this.g; for (let i = 0; i < 9; i++) G.later(0.1 + i * 0.13 + rand(0, 0.06), () => { if (!p.alive) return; G.world.props.push(p, gauss() * 40, 20, gauss() * 40, p.x + gauss() * 0.3, 1.2, p.z + gauss() * 0.3); G.audio.at('p_soft', p, { g: 0.8, d0: 2 }); if (i === 3) G.audio.at('howl', { x: p.x, y: 1.2, z: p.z }, { g: 0.5, lp: 900, d0: 2.5 }); }); G.later(1.5, () => p.alive && this.spill(p, 2.6)); }
}
