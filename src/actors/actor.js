// What everybody in the halls has in common: a body that moves, gets hurt, staggers, falls and dies.
import { clamp, lerp, damp, wrapAngle, rand, chance, gauss, pick } from '../core/math.js';
import { ZONE } from './character.js';
import { B } from './skeleton.js';
import { LAYER } from '../physics/jolt.js';
import { Vitals } from './injury.js';

let uid = 1; const P2 = { x: 0, z: 0 }, J = { x: 0, y: 0, z: 0 };
export class Actor {
  constructor(M, T, ch) {
    this.M = M; this.g = M.g; this.T = T; this.ch = ch; this.id = uid++; this.team = T.team || 'enemy'; this.max = this.hp = T.hp; this.alive = true; this.y = 0; this.x = this.z = this.px = this.pz = 0; this.vx = this.vz = this.dvx = this.dvz = 0; this.yaw = this.tyaw = this.pyaw = 0; this.r = 0.27 * (T.scale || 1) * (T.warp === 'brute' ? 1.25 : 1); this.path = null; this.pi = 0; this.pathT = 0; this.stuckT = 0; this.stun = 0; this.poise = 0; this.down = 0; this.t = rand(0, 10); this.tk = Math.random(); this.accel = 9; this.turn = 7; this.limb = {}; this.helmet = T.helmet || 0; this.vest = T.vest || 0; this.bleed = 0; this.noTurn = 0; this.lastHit = -9; this.dead = 0; this.k = 1; this.vit = new Vitals(this);
    ch.step = (foot, sp) => this.M.emit('npcstep', { a: this, x: this.x, y: this.y, z: this.z, sp, foot });
  }
  get h() { return (this.ch.style === 'quad' ? 0.85 : 1.72 - 0.52 * this.ch.crouch) * this.ch.s; }
  get eye() { return this.y + this.h - 0.1; }
  spawn(x, z, yaw) {
    this.x = this.px = x; this.z = this.pz = z; this.y = -this.g.world.level.depth(x, z); this.yaw = this.tyaw = this.pyaw = yaw; this.ch.place(x, this.y, z, yaw); const ph = this.g.world.phys, q = this.ch.style === 'quad', h = (q ? 0.8 : 1.6) * this.ch.s; this.kh = h; this.kin = ph.body(ph.capsule(this.r, h), { layer: LAYER.ENEMY, kinematic: true, x, y: 0.03, z, obj: { actor: this }, feel: 'flesh' });
  }

  // ---- walking ----
  goTo(x, z, o = {}) { const N = this.g.world.nav; const p = N.path(this.x, this.z, x, z, o.extra || null, o.limit || 9000); this.path = p && p.length ? p : null; this.pi = 0; this.stuckT = 0; this.pathT = this.g.time; this.pcost = p ? N.lastCost : 1e9; this.gx = x; this.gz = z; return !!this.path; }
  get arrived() { return !this.path; }
  // steers along the path at the given speed; returns the distance left on the current leg
  follow(dt, sp) {
    const p = this.path; if (!p) { this.dvx = this.dvz = 0; return 0; } const N = this.g.world.nav; let w = p[this.pi], dx = w.x - this.x, dz = w.z - this.z, d = Math.hypot(dx, dz); const last = this.pi === p.length - 1;
    if (d < (last ? 0.16 : 0.42)) { if (last) { this.path = null; this.dvx = this.dvz = 0; return 0; } this.pi++; return this.follow(dt, sp); } if (!last && (this.M.tick + this.id) % 9 === 0 && N.walk(this.x, this.z, p[this.pi + 1].x, p[this.pi + 1].z)) { this.pi++; w = p[this.pi]; dx = w.x - this.x; dz = w.z - this.z; d = Math.hypot(dx, dz); }
    const v = last ? Math.min(sp, 0.5 + d * 3.2) : sp; this.dvx = (dx / d) * v; this.dvz = (dz / d) * v; const moved = Math.hypot(this.x - this.px, this.z - this.pz) / dt; if (moved < sp * 0.22) this.stuckT += dt; else this.stuckT = Math.max(0, this.stuckT - dt * 2); if (this.stuckT > 0.8) { this.stuckT = 0; const a = rand(0, 6.28); this.vx += Math.cos(a) * 1.2; this.vz += Math.sin(a) * 1.2; if (this.g.time - this.pathT > 0.6) this.goTo(this.gx, this.gz); } return d;
  }
  // desired velocity -> real velocity, people do not walk through each other
  integrate(dt) {
    const slow = (this.stun > 0 ? 0.25 : 1) * this.vit.speedK * (1 - 0.5 * (this.wade || 0)); let ax = this.dvx * slow - this.vx, az = this.dvz * slow - this.vz; const l = Math.hypot(ax, az), m = this.accel * dt; if (l > m) { ax *= m / l; az *= m / l; } this.vx += ax; this.vz += az; this.px = this.x; this.pz = this.z; this.pyaw = this.yaw; let x = this.x + this.vx * dt, z = this.z + this.vz * dt; const r = this.r;
    for (const o of this.M.list) { if (o === this || !o.solid || Math.abs(o.x - x) > 1.2) continue; const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), R = r + o.r + 0.05; if (d < R && d > 1e-4) { const k = ((R - d) / d) * (o.T.tough > this.T.tough ? 0.8 : 0.45); x += dx * k; z += dz * k; } }
    { const P = this.g.player, dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz), R = r + 0.27; if (P.alive && d < R && d > 1e-4 && Math.abs(P.y - this.y) < 1.3) { const k = (R - d) / d; x += dx * k; z += dz * k; } }
    if (this.y < 0.6) { P2.x = x; P2.z = z; this.g.world.level.collide(P2, r, 0.35, 1.7, !this.swims); this.x = P2.x; this.z = P2.z; } else { this.x = x; this.z = z; } const rx = (this.x - this.px) / dt, rz = (this.z - this.pz) / dt, rs = Math.hypot(rx, rz), vs = Math.hypot(this.vx, this.vz); if (rs < vs * 0.7) { this.vx = lerp(this.vx, rx, 0.4); this.vz = lerp(this.vz, rz, 0.4); } this.rvx = damp(this.rvx || 0, rx, 18, dt); this.rvz = damp(this.rvz || 0, rz, 18, dt); if (this.g.world.level.pit && !(this.up < 0)) this.settle(dt);
    const dy = wrapAngle(this.tyaw - this.yaw), t = this.turn * (this.stun > 0 ? 0.3 : 1); this.yaw = wrapAngle(this.yaw + clamp(dy * Math.min(1, dt * 9), -t * dt, t * dt)); if (this.kin) this.g.world.phys.moveTo(this.kin, this.x, this.y + 0.03, this.z, UP, dt);
  }
  // the ground under the feet: down into the shallows, or over the edge of a pool
  settle(dt) {
    const L = this.g.world.level, gy = -L.depth(this.x, this.z), w = this.g.world.water; this.wade = w.on ? clamp((w.at(this.x, this.z) - this.y) / 1.1) : 0; if (gy === this.y) { this.fy = 0; return; }
    if (gy < this.y - 0.4 || this.fy < 0) { const was = this.y; this.fy = (this.fy || 0) - 11 * dt; this.y = Math.max(gy, this.y + this.fy * dt); if (was > L.sea && this.y <= L.sea && w.deep(this.x, this.z) > 0.5) this.g.fx.splash(this.x, L.sea, this.z, 2.2, { body: 0.5 }); if (this.y === gy) this.fy = 0; }
    else if (gy > this.y + 0.4) this.ledge ? this.ledge(gy) : (this.y = damp(this.y, gy, 6, dt)); else { const k = damp(this.y, gy, 10, dt); this.y = Math.abs(k - gy) < 0.002 ? gy : k; }
  }
  face(x, z) { this.tyaw = Math.atan2(x - this.x, z - this.z); }
  off(x, z) { return Math.abs(wrapAngle(Math.atan2(x - this.x, z - this.z) - this.yaw)); }
  dist(o) { return Math.hypot(o.x - this.x, o.z - this.z); }
  get solid() { return this.alive && this.down <= 0; }

  // ---- being hurt ----
  // b: the bullet (or blow), C: {zone, part, bone, t}. Returns what happened, for sound and score
  struck(b, C, dmg) {
    const ch = this.ch, G = this.g, x = b.x, y = b.y, z = b.z, T = this.T; if (!this.alive) { this.corpseHit(b, C, dmg); return; } let k = ZONE[C.zone], armour = false; const head = C.zone === 'head';
    if (head && this.helmet > 0) { this.helmet--; if ((b.pen || 0) < 0.9) { armour = true; k = dmg > 100 ? 1.2 : 0.35; } else k *= 0.8; if (this.helmet === 0) G.emit('helmet', { a: this, x, y, z, off: true }); else G.emit('helmet', { a: this, x, y, z }); G.fx.sparks(x, y, z, -b.dx, 0.3, -b.dz, 7, 4); }
    else if ((C.zone === 'chest' || C.zone === 'abdomen') && this.vest > 0 && !b.blade) { const v = clamp(this.vest * (1.25 - (b.pen || 0) * 0.75)); k *= 1 - v; armour = v > 0.45; }
    const d = dmg * k * (b.k || 1) * this.k; this.hp -= d; this.lastHit = G.time; const s = clamp(dmg / 34, 0.35, 2.6) * (b.pellet ? 0.55 : 1); ch.flinch(C.zone, C.bone, b.dx, b.dy, b.dz, s * (armour ? 0.6 : 1), x, y, z);
    if (armour) { G.fx.puff(x, y, z, -b.dx, 0.2, -b.dz, [0.3, 0.29, 0.27], 2, 0.12, 0.5, 0.3); G.fx.sparks(x, y, z, -b.dx, 0.2, -b.dz, 4, 3); } else { G.fx.flesh(x, y, z, b.dx, b.dy, b.dz, dmg * Math.min(k, 1.6) * (b.blade ? 0.3 : 1), { head, col: this.blood }); this.bleed += d; } this.vit.hit(b, C, d, dmg, armour);
    if (this.limb[C.part] === undefined) this.limb[C.part] = 0; this.limb[C.part] += dmg * (b.pellet ? 1.5 : 1); const kill = this.hp <= 0; G.emit('fleshhit', { a: this, x, y, z, zone: C.zone, kill, armour, head, dmg: d, by: b.owner, b }); this.M.onHurt(this, b, d); if (kill) { this.die(b, C, dmg); return; }
    this.vit.react(b, C, d, dmg, armour); this.hurtBy(b, C, d);
  }
  hurtBy() {}
  stagger(b, C, k) { this.stun = Math.max(this.stun, 0.34 * k); const v = 0.7 * k / (this.T.tough || 1); this.vx += b.dx * v; this.vz += b.dz * v; if (k > 1.75 && (this.T.tough || 1) < 1.5 && (b.pellet || b.blast || C.zone === 'thigh' || C.zone === 'shin')) this.knock(b.dx * 2.4 * k, 1.2, b.dz * 2.4 * k, C); }
  // off the feet, but not out of the fight
  knock(vx, vy, vz, C, t = rand(0.9, 1.5), o) { if (!this.alive) return; if (this.vit.phys || this.vit.walks) { this.vit.thrown(vx, vy, vz, C, t, o); return; } if (this.down > 0) return; const r = this.ch.ragdoll(0.55, 0.5); r.push(vx * 0.5, vy * 0.5, vz * 0.5); if (C) r.impulse(C.part, vx * 14, vy * 9, vz * 14, undefined); this.down = t; this.stun = 0; this.path = null; this.dvx = this.dvz = this.vx = this.vz = 0; this.kinOff(); this.onDown && this.onDown(); this.M.emit('knock', { a: this, x: this.x, y: 0.5, z: this.z }); }
  kinOff() { if (this.kin) { this.g.world.phys.remove(this.kin); this.kin = null; } }
  kinOn() { const ph = this.g.world.phys; if (!this.kin) this.kin = ph.body(ph.capsule(this.r, this.kh), { layer: LAYER.ENEMY, kinematic: true, x: this.x, y: this.y + 0.03, z: this.z, obj: { actor: this }, feel: 'flesh' }); }
  // while on the floor: waits, then gets up from wherever it rolled
  getUp() { this.down = 0; this.standUp(); }
  grounded(dt) { if (this.vit.phys) return this.vit.body(dt); this.down -= dt; const ch = this.ch, b = ch.bone('Pelvis', J); this.x = this.px = b.x; this.z = this.pz = b.z; if (this.down <= 0 && ch.mode === 'rag') { const v = this.g.world.phys.vel(ch.rag.h[0], {}); if (Math.hypot(v.x, v.y, v.z) > 0.7 && this.down > -1.5) return; this.standUp(); } }
  standUp() { const ch = this.ch; { if (this.M.getup && ch.rise(this.M.getup)) { this.x = this.px = ch.x; this.z = this.pz = ch.z; this.yaw = this.tyaw = this.pyaw = ch.yaw; const p = { x: this.x, z: this.z }; this.g.world.level.collide(p, this.r); this.x = ch.x = p.x; this.z = ch.z = p.z; this.rising = ch.upD - 0.35; this.kinOn(); } else this.down = 0.2; } }

  // ---- the end ----
  die(b, C, dmg) {
    const G = this.g, ch = this.ch; this.alive = false; this.dead = G.time; this.hp0 = this.hp; this.hp = 0; this.kinOff(); const head = !b.bled && (C.zone === 'head' || C.zone === 'neck'), big = dmg > 90 || b.blast, last = this.vit.dying(b, C, dmg);
    if (!last) { const m = ch.motor, r = ch.ragdoll(head ? 0.28 : rand(0.4, 0.95), head ? 0.22 : rand(0.3, 0.75)); if (m && m.on) { m.limp(); m.ev = null; } const f = clamp(dmg * 0.62, 10, 95) * (b.pellet ? 0.8 : 1) * (b.blast || b.bled ? 0 : 1), up = b.dy * f + f * 0.08; if (f > 0) r.impulse(C.part, b.dx * f, up, b.dz * f, b.x, b.y, b.z); if (b.blast) r.burst(b.ox, b.oy, b.oz, b.push, 2.1); this.vit.over(); }
    this.limbs(b, C, dmg, big); this.gunT = ch.gun ? (last ? rand(0.5, 1.6) : rand(0.10, 0.45)) : 0; this.poolT = last ? 0 : rand(1.4, 2.2); ch.jawRest = 0.25; ch.jawT = 0.25; this.M.onDeath(this, b, C, head); this.onDie && this.onDie(b, C);
  }
  // what comes off
  limbs(b, C, dmg, big) { const T = this.limb[C.part] || 0; if (C.zone === 'head' && (dmg > 140 || (b.pellet && b.gone < 4.5 && T > 60))) this.cut(2, b); else if ((C.zone === 'forearm' || C.zone === 'hand' || C.zone === 'uparm' || C.zone === 'shin' || C.zone === 'foot') && (dmg > 140 || T > 95)) this.cut(C.part, b); else if (big && b.blast && b.near) for (const p of [3, 4, 9, 10, 7, 8]) if (chance(0.34 * b.near)) this.cut(p, b); }
  cut(part, b) { const ch = this.ch; if (part === 11 || part === 12) part -= 2; if (!ch.sever(part)) return false; const j = ch.joint(part, J), G = this.g; G.fx.gib(j.x, j.y, j.z, b.dx, b.dy, b.dz); for (let i = 0; i < 3; i++) G.fx.flesh(j.x, j.y, j.z, b.dx * 0.6 + gauss() * 0.4, 0.4 + gauss() * 0.3, b.dz * 0.6 + gauss() * 0.4, 60, { col: this.blood }); G.fx.db.gibs && G.fx.db.gibs(j.x, j.y, j.z, b, part); G.emit('gore', { a: this, x: j.x, y: j.y, z: j.z, part }); this.vit.torn(part); this.spurt = { part, t: 1.6 }; if ((part === 3 || part === 5) && ch.gun) this.gunT = 0.01; return true; }
  corpseHit(b, C, dmg) { const ch = this.ch; this.g.fx.flesh(b.x, b.y, b.z, b.dx, b.dy, b.dz, dmg * 0.6, { head: C.zone === 'head', col: this.blood }); ch.wound(b.x, b.y, b.z, C.bone, 0.05); this.limb[C.part] = (this.limb[C.part] || 0) + dmg * (b.pellet ? 1.5 : 1); if (this.vit.agony) this.vit.again(b, C, dmg); else if (ch.rag) { const f = clamp(dmg * 0.4, 5, 45); ch.rag.impulse(C.part, b.dx * f, b.dy * f + f * 0.15, b.dz * f, b.x, b.y, b.z); } this.limbs(b, C, dmg, false); this.g.emit('fleshhit', { a: this, x: b.x, y: b.y, z: b.z, zone: C.zone, corpse: true, b }); }
  deadStep(dt) {
    const G = this.g, ch = this.ch; if (this.vit.agony) this.vit.throe(dt); else if (ch.motor && ch.motor.on) ch.motor.step(dt); if (G.time - this.dead < 30) this.vit.step(dt); if (this.gunT > 0) { this.gunT -= dt; if (this.gunT <= 0) this.dropGun(); } if (this.spurt) { const s = this.spurt; s.t -= dt; if (chance(dt * 26 * s.t)) { const j = ch.joint(s.part, J); G.fx.flesh(j.x, j.y, j.z, gauss() * 0.5, 0.7, gauss() * 0.5, 9, { col: this.blood }); } if (s.t <= 0) this.spurt = null; }
    if (this.poolT > 0) { this.poolT -= dt; if (this.poolT <= 0 && this.bleed > 20) { const b = ch.bone(pick(['Spine1', 'Spine', 'Spine2']), J); if (b.y < 0.6) G.fx.pool(b.x, b.z, clamp(0.28 + this.bleed * 0.0016, 0.3, 0.62)); } }
  }
  dropGun() { const ch = this.ch, d = ch.dropGun(ch.vx * 0.5 + gauss() * 0.5, 0.6, ch.vz * 0.5 + gauss() * 0.5); if (d) this.M.dropped(d, this); }
  frame(dt, a) { const c = this.ch; if (c.mode !== 'rag') { c.x = lerp(this.px, this.x, a); c.z = lerp(this.pz, this.z, a); c.y = this.y; c.yaw = this.pyaw + wrapAngle(this.yaw - this.pyaw) * a; c.vx = this.rvx || 0; c.vz = this.rvz || 0; } c.frame(dt); }
  // a point on the body, for aiming at it
  chest(o) { return this.ch.pose.at(B.Spine2, o); }
  dispose() { this.kinOff(); this.ch.dispose(); }
}
const UP = [0, 0, 0, 1];
