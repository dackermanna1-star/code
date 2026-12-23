// People with guns. They see with light, hear, pass on what they know, use cover that really covers
// them, peek, pin you down while somebody goes round, throw what you leave them time to throw.
import { Actor } from './actor.js';
import { EGUNS } from './types.js';
import { clamp, lerp, damp, smooth, rand, randInt, chance, gauss, wrapAngle, fbm1 } from '../core/math.js';

const A = { x: 0, y: 0, z: 0 }, MZ = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0 }, Q = {};
export class Gunman extends Actor {
  constructor(M, T, ch, gun) {
    super(M, T, ch); this.gk = gun; this.gd = EGUNS[gun]; this.mag = this.gd.mag; this.state = 'hunt'; this.plan = null; this.brainT = rand(0, 0.2); this.see = 0; this.vis = false; this.visT = 0; this.blindT = 9; this.reactT = 0; this.sup = 0; this.burst = 0; this.fireT = 0; this.restT = rand(0.2, 0.6); this.err = 0.12; this.ex = 0; this.ey = 0; this.seed = rand(0, 99); this.know = null; this.rel = 0; this.fire = false; this.lowT = 0; this.meleeT = 0; this.frags = Math.random() < (T.frag || 0) ? 1 : 0; this.skill = clamp(T.skill * 1); this.goalT = 0; this.scan = rand(0, 6); this.aimOn = 0; this.charge = 0; this.expect = 0; this.planN = 0; this.laser = null; this.wary = 0;
  }
  // ---- senses ----
  spotOf(t, o) { if (t.isPlayer) { const P = t.p, c = Math.cos(P.yaw), s = Math.sin(P.yaw); o.x = P.x + c * P.lean * 0.3; o.z = P.z - s * P.lean * 0.3; o.y = P.y + P.eyeH * (P.crouch > 0.5 ? 0.82 : 0.76); o.head = P.y + P.eyeH; o.vx = P.vx; o.vz = P.vz; } else { t.chest(o); o.head = t.eye; o.vx = t.rvx || 0; o.vz = t.rvz || 0; } return o; }
  perceive(dt) {
    const M = this.M, G = this.g, ey = this.eye, hot = this.know && G.time - this.know.t < 6; let best = null, bd = 1e9; for (const t of M.foes(this)) {
      const o = this.spotOf(t, Q), d = Math.hypot(o.x - this.x, o.z - this.z); if (d > 48 || d > bd) continue; const an = this.off(o.x, o.z); if (an > (hot ? 1.9 : d < 2.6 ? 2.4 : 1.12)) continue; const reach = t.isPlayer ? M.playerSeen(this, hot) : 40; if (d > reach) continue; if (!M.clear(this.x, ey, this.z, o.x, o.head - 0.04, o.z) && !M.clear(this.x, ey, this.z, o.x, o.y, o.z)) continue; bd = d; best = t; }
    if (!best) { this.see = Math.max(0, this.see - dt * 0.6); if (this.vis) { this.vis = false; this.lostT = G.time; } this.visT = 0; this.blindT += dt; return; }
    const o = this.spotOf(best, A), rate = hot ? 9 : best.isPlayer ? lerp(3.4, 0.7, clamp(bd / 30)) * clamp(M.playerLit(), 0.35, 1.4) * (1 - 0.45 * best.p.crouch) * (this.wary > 0 ? 1.8 : 1) : 5; this.see = Math.min(1.2, this.see + dt * rate);
    if (this.see < 1) { if (this.see > 0.35 && !this.know && this.state === 'hunt') { this.glance = { x: o.x, z: o.z, t: 1.2 }; } return; }
    if (!this.vis) { const old = this.know ? G.time - this.know.t : 99, exp = old < 5 && this.off(o.x, o.z) < 0.5; this.reactT = (exp ? rand(0.10, 0.24) : old < 12 ? rand(0.22, 0.42) : rand(this.T.react[0], this.T.react[1])) * M.react; this.err = Math.max(this.err, (exp ? 0.05 : 0.10) * (1.35 - this.skill)); if (old > 9) M.bark(this, 'contact', 1); }
    this.vis = true; this.visT += dt; this.blindT = 0; this.learn(best, o.x, o.y, o.z, o.vx, o.vz, 0); M.share(this);
  }
  learn(t, x, y, z, vx = 0, vz = 0, fuzz = 0) { const a = rand(0, 6.28), k = this.know || (this.know = {}); k.tgt = t; k.x = x + Math.cos(a) * fuzz; k.z = z + Math.sin(a) * fuzz; k.y = y; k.vx = vx; k.vz = vz; k.t = this.g.time; k.fuzz = fuzz; if (this.state !== 'fight') { this.state = 'fight'; this.plan = null; this.path = null; this.brainT = Math.min(this.brainT, 0.05); } }
  // something was heard over there
  hear(x, z, how) { if (this.state === 'fight' && this.vis) return; this.wary = 6; const d = Math.hypot(x - this.x, z - this.z); if (how === 'gun' || how === 'boom') { const f = this.know && this.g.time - this.know.t < 4 ? 0.6 : 1.2; this.learn(this.M.me, x, 1.3, z, 0, 0, clamp(d * 0.09, 0.4, 3) * f); return; } if (this.state === 'fight') { if (!this.vis && this.know && this.g.time - this.know.t > 1.5) { this.know.x = x; this.know.z = z; this.know.t = this.g.time - 1; } return; } this.state = 'check'; this.goTo(x + rand(-1, 1), z + rand(-1, 1)); this.checkT = 7; this.M.bark(this, 'heard', 0.6); }
  shotAt(near) { this.sup = Math.min(1, this.sup + (0.34 - 0.2 * this.skill) * (this.T.tough > 2 ? 0.2 : 1) * near); this.wary = 8; }

  // ---- decisions, a few times a second ----
  think() {
    const M = this.M, G = this.g, K = this.know, now = G.time, T = this.T; if (this.state === 'fight') {
      const age = now - K.t; if (age > 16) { this.state = 'hunt'; this.know = null; this.plan = null; this.path = null; M.bark(this, 'lost', 0.6); return; } if (K.tgt && !K.tgt.alive && !K.tgt.isPlayer) { this.know = null; this.state = 'hunt'; this.plan = null; return; }
      const p = this.plan; if (p && !p.done && now < p.until && (p.kind !== 'cover' || p.stage === 'go' || !this.exposed(p))) return; if (!M.budget()) return; this.decide(age); }
    else if (this.state === 'hunt' && now > this.goalT && !this.path) { if (this.pause === undefined && chance(0.4)) { this.pause = now + rand(0.8, 2.4); return; } if (this.pause && now < this.pause) return; this.pause = undefined; const g = M.huntGoal(this); if (g && this.goTo(g.x, g.z)) this.goalT = now + 0.5; else this.goalT = now + 1.2; }
  }
  // hidden place that no longer hides: somebody came round
  exposed(p) { const K = this.know; return this.vis && p.stage === 'hide' && this.M.clear(p.x, 0.95, p.z, K.x, 1.45, K.z); }
  decide(age) {
    const M = this.M, K = this.know, T = this.T, now = this.g.time, d = this.dist(K), role = T.role; this.planN++; this.path = null; this.crouchAt = 0; const need = this.unarmed || this.mag < this.gd.mag * 0.3 || this.rel > 0;
    if (role === 'push') { this.plan = { kind: 'march', until: now + rand(2.5, 4) }; this.goTo(K.x, K.z); return; }
    if (role === 'sniper') { const s = M.perch(this, K); if (s && this.goTo(s.x, s.z)) { this.plan = { kind: 'perch', ...s, until: now + rand(9, 14), stage: 'go' }; return; } }
    if (this.frags > 0 && !need && age > 0.8 && age < 7 && d > 5 && d < 17 && M.mayFrag(this)) { const v = M.lob(this, K); if (v) { this.plan = { kind: 'frag', v, t: 0, until: now + 1.6 }; this.frags--; M.bark(this, 'grenade', 1); return; } }
    if (role === 'rush' && !need && (d > 1.4 || age > 0.5)) { this.plan = { kind: 'rush', until: now + rand(1.4, 2.6) }; if (this.goTo(K.x, K.z)) return; }
    const hurt = (this.hp < this.max * 0.35 || this.vit.pain > 0.95 || this.unarmed) && (!this.fell || this.unarmed); if (hurt) { this.fell = true; M.bark(this, 'hurt', 0.5); }
    // nobody has seen him for a while: close in, two at a time
    if (age > 4.2 && !need && !hurt) { if (M.mayPush(this)) { if (this.goTo(K.x, K.z)) { this.plan = { kind: 'close', until: now + 9 }; M.bark(this, 'move', 0.5); return; } } }
    const fl = !need && !hurt && (role === 'flank' || this.skill > 0.45) && M.mayFlank(this); const rng = { skirmish: [4.5, 9.5, 20], rush: [2, 5, 12], suppress: [6, 12, 24], flank: [4, 8, 18] }[role] || [4.5, 9.5, 20];
    const s = M.findSpot(this, K, { min: hurt ? 8 : rng[0], ideal: hurt ? 16 : rng[1], max: rng[2] + (hurt ? 8 : 0), flank: fl, hide: need || hurt, reach: fl ? 15 : hurt ? 14 : 9 });
    if (s) { const w = fl ? M.avoid(K) : null; if (this.goTo(s.x, s.z, { extra: w })) { this.plan = { kind: 'cover', ...s, stage: 'go', n: randInt(2, 3), flank: fl, until: now + (fl ? 14 : rand(7, 11)) }; if (fl) M.bark(this, 'flank', 0.6); else if (chance(0.25)) M.bark(this, 'move', 0.4); return; } }
    // nothing to hide behind: keep moving sideways and shoot, or walk up to him
    if (this.vis) { const sd = chance(0.5) ? 1 : -1, dx = (K.x - this.x) / d, dz = (K.z - this.z) / d, q = rand(1.6, 3.2); const x = this.x - dz * sd * q + dx * (d > rng[1] ? 1.4 : -1), z = this.z + dx * sd * q + dz * (d > rng[1] ? 1.4 : -1); if (this.g.world.nav.open(this.g.world.nav.at(x, z))) this.goTo(x, z); this.plan = { kind: 'strafe', until: now + rand(1, 2) }; if (d > 9 && chance(0.5)) this.crouchAt = 1; }
    else { this.goTo(K.x, K.z); this.plan = { kind: 'close', until: now + 5 }; }
  }

  // ---- every step ----
  step(dt) {
    if (!this.alive) return this.deadStep(dt); this.t += dt; this.vit.step(dt); if (!this.alive) return; if (this.down > 0) return this.grounded(dt); if (this.rising > 0) { this.rising -= dt; this.dvx = this.dvz = 0; this.ch.aimT = 0; this.integrate(dt); return; } if (this.unarmed) this.draw(dt);
    this.stun = Math.max(0, this.stun - dt); this.poise = Math.max(0, this.poise - dt * 22); this.sup = Math.max(0, this.sup - dt * 0.42); this.wary = Math.max(0, this.wary - dt); this.meleeT -= dt; if (this.reactT > 0) this.reactT -= dt; if ((this.M.tick + this.id * 3) % 6 === 0) this.perceive(dt * 6); this.brainT -= dt; if (this.brainT <= 0 && this.stun <= 0) { this.brainT = rand(0.10, 0.17); this.think(); }
    this.fire = false; this.aimOn = 0; this.ch.leanT = 0; this.ch.crouchT = 0; this.dvx = this.dvz = 0; if (this.state === 'fight') this.fight(dt); else this.roam(dt); this.guns(dt); this.integrate(dt);
  }
  roam(dt) {
    const chk = this.state === 'check'; if (chk) { this.checkT -= dt; if (this.checkT <= 0) { this.state = 'hunt'; this.path = null; } } const sp = (chk ? 1.7 : this.M.pace) * (this.T.speed / 3.4); if (this.path) { this.follow(dt, sp); if (Math.hypot(this.dvx, this.dvz) > 0.2) this.tyaw = Math.atan2(this.dvx, this.dvz); } else if (this.glance) this.face(this.glance.x, this.glance.z); else if (chk || this.pause) { this.scan += dt; if (Math.sin(this.scan * 1.3) > 0.985) this.tyaw = wrapAngle(this.yaw + rand(-1.4, 1.4)); }
    if (this.glance) { this.glance.t -= dt; if (this.glance.t <= 0) this.glance = null; } this.turn = 4.5; this.ch.aimT = chk || this.wary > 0 ? 0.55 : 0; const a = this.yaw + Math.sin(this.t * 0.7 + this.seed) * 0.7, g = this.glance; this.ch.look = g ? [g.x, 1.5, g.z] : [this.x + Math.sin(a) * 5, 1.5, this.z + Math.cos(a) * 5]; this.ch.aim[0] = this.x + Math.sin(this.yaw) * 6; this.ch.aim[1] = 1.15; this.ch.aim[2] = this.z + Math.cos(this.yaw) * 6;
  }
  fight(dt) {
    const K = this.know, p = this.plan, M = this.M, G = this.g, T = this.T, now = G.time, run = T.speed * M.speed; this.turn = 7.5; const d = this.dist(K); this.face(K.x, K.z); this.aimOn = 1; if (!p) return;
    // hand to hand
    if (this.vis && d < 1.35 && this.meleeT <= 0 && this.stun <= 0 && this.off(K.x, K.z) < 0.6) this.bash(K);
    const go = (sp, glide) => { // sprint where he cannot see us, walk and shoot where he can
      const f = this.vis && glide; this.follow(dt, f ? Math.min(sp, 1.9 + this.skill) : sp); const v = Math.hypot(this.dvx, this.dvz); if (!f && v > 2.2) { this.tyaw = Math.atan2(this.dvx, this.dvz); this.aimOn = 0; } if (f) this.fire = true; };
    switch (p.kind) {
      case 'cover': {
        if (p.stage === 'go') { const left = this.path ? this.dist(p) : 0; go(run, d < 15 && this.skill > 0.35 && left > 1.2 && this.sup < 0.6); if (!this.path) { p.stage = 'hide'; p.t = rand(0.2, 0.8) * (1 + this.sup); if (left > 1.2) p.done = true; } if (left < 1.6) this.ch.crouchT = p.low ? 0.6 : 0; break; }
        const home = p.stage === 'hide'; const tx = home ? p.x : p.px, tz = home ? p.z : p.pz, ex = tx - this.x, ez = tz - this.z, e = Math.hypot(ex, ez), v = Math.min(home ? 2.6 : 1.7, e * 6); if (e > 0.03) { this.dvx = (ex / e) * v; this.dvz = (ez / e) * v; }
        if (home) { this.ch.crouchT = p.low || this.sup > 0.35 || this.rel > 0 ? 1 : 0.25; p.t -= dt; if (this.mag < this.gd.mag * 0.35 && this.rel <= 0) this.reload(); if (p.t <= 0 && this.rel <= 0 && this.sup < 0.7) { p.stage = 'peek'; p.t = 0; p.shots = randInt(1, 2 + (this.skill * 2 | 0)); this.expect = 1; p.n--; } }
        else { p.t += dt; this.ch.crouchT = p.low ? 0 : p.duck ? 1 : 0; this.ch.leanT = (p.side || 0) * smooth(0, 0.25, p.t) * 0.8; this.fire = true; const spent = this.bursts >= p.shots; if ((spent && this.burst <= 0) || this.sup > 0.75 || this.mag <= 0 || (p.t > 2.4 && !this.vis) || p.t > 5) { p.stage = 'hide'; p.t = rand(0.5, 1.5) * (1 + this.sup * 1.4) / M.agg; this.bursts = 0; if (p.n <= 0 || (!this.vis && now - K.t > 3.5)) p.done = true; } }
        break; }
      case 'rush': { const near = d < this.gd.range * 0.45; if (!this.path || Math.hypot(this.gx - K.x, this.gz - K.z) > 1.6) { if (M.budget()) this.goTo(K.x, K.z); } go(run, near); if (near && this.vis && d < 2.4) { this.dvx *= 0.3; this.dvz *= 0.3; } this.fire = this.vis; if (this.mag <= 0 && this.rel <= 0) { p.done = true; } break; }
      case 'march': { if (!this.path || Math.hypot(this.gx - K.x, this.gz - K.z) > 2) { if (M.budget()) this.goTo(K.x, K.z); } if (d > 3.5) this.follow(dt, run * (this.vis ? 0.62 : 1)); else this.dvx = this.dvz = 0; if (!this.vis && Math.hypot(this.dvx, this.dvz) > 0.4) this.tyaw = Math.atan2(this.dvx, this.dvz); this.fire = true; break; }
      case 'perch': { if (p.stage === 'go') { go(run, false); if (!this.path) p.stage = 'aim'; } else { this.ch.crouchT = 1; this.fire = true; if (this.sup > 0.8 || (d < 7 && this.vis)) p.done = true; if (this.mag <= 0 && this.rel <= 0) this.reload(); } break; }
      case 'close': { const w = this.path ? this.follow(dt, run * 0.62) : 0; void w; const v = Math.hypot(this.dvx, this.dvz), up = this.path && this.path[Math.min(this.pi + 1, this.path.length - 1)]; this.tyaw = v > 0.4 ? Math.atan2(this.dvx, this.dvz) : this.yaw; if (up) { this.ax = up.x; this.az = up.z; } this.fire = true; if (this.vis) p.until = Math.min(p.until, now + 0.7); if (!this.path) { this.searchT = (this.searchT || rand(1, 2.4)) - dt; if (Math.sin(this.t * 2.1 + this.seed) > 0.97) this.tyaw = this.yaw + rand(-1.6, 1.6); if (this.searchT <= 0) { this.searchT = 0; const g = M.searchPoint(this, K); if (!g || !this.goTo(g.x, g.z)) p.done = true; } } break; }
      case 'strafe': { this.follow(dt, 1.9 + this.skill); this.ch.crouchT = this.path ? 0 : this.crouchAt; this.fire = true; break; }
      case 'frag': { p.t += dt; const ch = this.ch; if (!p.wind) { p.wind = true; ch.toss = { t: 0, d: 1.05 }; } if (p.t > 0.62 && !p.gone) { p.gone = true; const b = ch.bone('L_Hand', A); G.throwables && G.throwables.throw(b.x, Math.max(b.y, 1.3), b.z, p.v[0], p.v[1], p.v[2], this, { fuse: 2.6 }); } if (p.t > 1.1) p.done = true; break; }
    }
  }
  bash(K) { this.meleeT = 1.5; this.burst = 0; this.ch.kickS.kick(-20); this.ch.tw.vy += 5; this.M.emit('npcmelee', { a: this, x: this.x, y: 1.3, z: this.z }); const t = K.tgt; this.g.later(0.16, () => { if (!this.alive || this.down > 0 || this.dist(t.isPlayer ? t.p : t) > 1.75) return; const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); if (t.isPlayer) { this.g.hurtPlayer(17 * this.M.dmg, { x: this.x, y: 1.3, z: this.z, ox: this.x, oz: this.z, dx: fx, dy: 0, dz: fz, melee: true, owner: this }); t.p.shove(fx * 3.2, 0, fz * 3.2); } else t.struck({ x: t.x, y: 1.3, z: t.z, dx: fx, dy: 0, dz: fz, blade: true, owner: this }, { zone: 'chest', part: 1, bone: 9 }, 25); }); }

  // ---- losing the weapon ----
  // it leaves the hand; most of them carry something smaller
  disarm(quiet) { const ch = this.ch; if (!ch.gun || ch.gunLoose) return; this.dropGun(); this.gunT = 0; this.burst = 0; this.rel = 0; ch.rel = null; this.laser = null; this.charge = 0; if (!this.alive) return; this.unarmed = true; this.plan = null; this.path = null; this.brainT = 0.05; this.drawT = rand(2, 3.6); if (!quiet) this.M.bark(this, 'hurt', 0.5); }
  draw(dt) { const ch = this.ch; this.drawT -= dt * (this.vit.arm[0] > 0.3 ? 1 : 0.6); if (this.drawT > 0 || this.vit.phys || this.stun > 0) return; this.unarmed = false; ch.gunLoose = false; ch.setGun('pistol'); this.gk = 'pistol'; this.gd = EGUNS.pistol; this.mag = 8; this.restT = 0.7; this.plan = null; this.M.emit('npcreload', { a: this, gun: this.gd, x: this.x, y: 1.2, z: this.z, d: 0.6 }); }

  // ---- trigger work ----
  reload() { if (this.rel > 0 || this.unarmed) return; const g = this.gd; this.rel = g.reload * (1.25 - this.skill * 0.35); this.relD = this.rel; this.ch.rel = { t: 0, d: this.rel }; this.burst = 0; this.M.emit('npcreload', { a: this, gun: this.gd, x: this.x, y: 1.2, z: this.z, d: this.rel }); this.M.bark(this, 'reload', 0.35); }
  guns(dt) {
    const g = this.gd, K = this.know, ch = this.ch, M = this.M, G = this.g; if (this.rel > 0) { this.rel -= dt; if (this.rel <= 0) this.mag = g.mag; } this.fireT -= dt; this.restT -= dt; if (this.state !== 'fight') { this.laser = null; return; } if (this.unarmed || !ch.gun) { this.laser = null; ch.aimT = 0; ch.look = [K.x, 1.5, K.z]; return; }
    ch.aimT = this.aimOn ? 1 : 0; const t = K.tgt; let ax, ay, az, far; if (this.vis && t) { const o = this.spotOf(t, A), d = this.dist(o), tt = d / g.vel; ax = o.x + o.vx * tt; ay = o.y; az = o.z + o.vz * tt; far = d; this.seenY = ay; } else { const cl = this.plan && this.plan.kind === 'close' && this.path; ax = cl ? this.ax ?? K.x : K.x; ay = cl ? 1.35 : this.seenY ? Math.max(1.05, this.seenY) : 1.3; az = cl ? this.az ?? K.z : K.z; far = Math.hypot(ax - this.x, az - this.z); if (far < 1.2) { ax = this.x + Math.sin(this.yaw) * 5; az = this.z + Math.cos(this.yaw) * 5; far = 5; } }
    // steadiness: settles while he stays in sight, worse for a fast target, own steps, fear and pain
    const lat = this.vis && t ? Math.hypot(K.vx, K.vz) : 0, own = Math.hypot(this.vx, this.vz), floor = (g.spread * (1.9 - this.skill * 0.8) + 0.024 * (1.25 - this.skill)) * M.spread * this.vit.shake * (1 + lat * 0.20 + own * 0.22 + this.sup * 1.6 + (this.stun > 0 ? 3 : 0)) * (ch.crouch > 0.6 ? 0.8 : 1); this.err = damp(this.err, floor, (0.9 + this.skill * 1.7) * M.track, dt); const q = this.t * (1.1 + this.skill); this.ex = fbm1(q, this.seed) * 2.2; this.ey = fbm1(q, this.seed + 31) * 1.7; const e = this.err * far; const dx = (ax - this.x) / Math.max(far, 0.1), dz = (az - this.z) / Math.max(far, 0.1); const px = ax - dz * this.ex * e, py = ay + this.ey * e * 0.7, pz = az + dx * this.ex * e; const kk = 1 - Math.exp(-dt * (this.vis ? 13 : 7)); ch.aim[0] += (px - ch.aim[0]) * kk; ch.aim[1] += (py - ch.aim[1]) * kk; ch.aim[2] += (pz - ch.aim[2]) * kk; ch.look = this.aimOn ? [ax, ay + 0.15, az] : [K.x, 1.5, K.z];
    if (this.mag <= 0 && this.rel <= 0 && this.stun <= 0) { if (!this.plan || this.plan.kind !== 'cover' || this.plan.stage !== 'peek') this.reload(); return; }
    if (g.laser) { this.snipe(dt, far); return; } const ok = this.fire && this.rel <= 0 && this.stun <= 0 && this.reactT <= 0 && ch.aimW > 0.82 && this.off(ax, az) < 0.35, live = this.vis || (G.time - K.t < (this.T.role === 'suppress' || this.T.role === 'push' ? 3.4 : 1.1) && this.skill > 0.35 && far > 2.5);
    if (this.burst > 0) { if (!ok) { this.burst = 0; this.restT = 0.2; } } else if (ok && live && this.restT <= 0 && M.token(this)) { this.burst = Math.min(this.mag, randInt(g.burst[0], g.burst[1])); if (far < 5) this.burst = Math.max(this.burst, Math.min(this.mag, g.burst[1])); this.blindShot = !this.vis; }
    while (this.burst > 0 && this.fireT <= 0) { this.shoot(); this.burst--; this.fireT = Math.max(this.fireT, -0.02) + 60 / g.rpm; if (this.burst <= 0) { this.bursts = (this.bursts || 0) + 1; this.restT = rand(0.32, 0.95) * (1.35 - this.skill * 0.6) * (g.pump ? 0.6 : 1) / M.agg * (far < 6 ? 0.55 : 1); } if (this.mag <= 0) this.burst = 0; }
  }
  shoot() {
    const g = this.gd, G = this.g, ch = this.ch, m = ch.muzzle(MZ), a = ch.aim; const o = { x: m.x, y: m.y, z: m.z }; if (!this.M.clear(this.x, this.y + 1.25 * ch.s * (1 - 0.3 * ch.crouch), this.z, m.x, m.y, m.z)) { this.burst = 1; return; } this.mag--; let dx = a[0] - m.x, dy = a[1] - m.y, dz = a[2] - m.z; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; if (dx * m.dx + dy * m.dy + dz * m.dz < 0.5) { dx = m.dx; dy = m.dy; dz = m.dz; }
    const s = g.spread * 0.45 * this.M.spread * (this.blindShot ? 2.4 : 1), n = g.pellets || 1; for (let i = 0; i < n; i++) { const c = (g.cone || 0) + s, r1 = gauss() * c * 0.6, r2 = gauss() * c * 0.6; let ux = dx - dz * r1, uy = dy + r2, uz = dz + dx * r1; const k = Math.hypot(ux, uy, uz); ux /= k; uy /= k; uz /= k; G.bal.shoot({ x: o.x, y: o.y, z: o.z, dx: ux, dy: uy, dz: uz, vel: g.vel, dmg: g.dmg * (this.team === 'enemy' ? this.M.dmg : 1.6), fall: [g.range * 0.5, g.range * 1.6, 0.45], pen: g.pen, team: this.team, owner: this, pellet: n > 1, tracer: n === 1 ? chance(0.6) : i < 2, from: { ...o } }); }
    ch.shot(g.k); if (g.pump) G.later(0.32, () => { if (this.alive) { ch.kickS.kick(3); this.M.emit('npcpump', { a: this, x: this.x, y: 1.3, z: this.z }); } }); G.fx.muzzle(m.x, m.y, m.z, dx, dy, dz, { k: g.k, slot: 1 + (this.id & 1), vx: this.vx, vz: this.vz }); if (!g.pump) G.fx.db.add(g.pellets ? 'shell12' : g.vel < 500 ? 'brass9' : 'brass5', m.x - m.dx * 0.45, m.y + 0.02, m.z - m.dz * 0.45, { v: [-m.dz * 1.8 + gauss() * 0.3, 1.6 + rand(0, 0.6), m.dx * 1.8 + gauss() * 0.3], w: [gauss() * 20, gauss() * 20, gauss() * 20] }); G.emit('npcshot', { a: this, gun: g, x: m.x, y: m.y, z: m.z, dx, dy, dz }); this.M.lastShot = G.time;
  }
  // one shot that you can see coming: the beam steadies, stops, and then
  snipe(dt, far) {
    const ch = this.ch, ok = this.fire && this.vis && this.rel <= 0 && this.stun <= 0 && ch.aimW > 0.9 && this.reactT <= 0; const m = ch.muzzle(MZ); if (ok) { this.charge += dt / (this.gd.aim * this.M.react); if (this.charge > 0.82 && !this.lock) this.lock = [...ch.aim]; if (this.lock) { ch.aim[0] = this.lock[0]; ch.aim[1] = this.lock[1]; ch.aim[2] = this.lock[2]; } if (this.charge >= 1) { this.charge = -0.6; this.lock = null; this.shoot(); this.burst = 0; this.M.emit('npcbolt', { a: this, x: this.x, y: 1.2, z: this.z }); } } else { this.charge = Math.max(-0.5, this.charge - dt * 0.9); this.lock = null; }
    this.laser = ok && this.charge > 0.05 ? { x: m.x, y: m.y, z: m.z, dx: ch.aim[0] - m.x, dy: ch.aim[1] - m.y, dz: ch.aim[2] - m.z, k: clamp(this.charge) } : null; void far;
  }

  // ---- reactions ----
  hurtBy(b, C, d) {
    const G = this.g, o = b.owner; this.sup = Math.min(1, this.sup + 0.35); if (o && (o === G.player || o.alive)) { const t = o === G.player ? this.M.me : o; if (!this.vis || this.dist(this.know || o) > 40) { const f = clamp(this.dist(o) * 0.05, 0.2, 1.6); this.learn(t, o.x, 1.3, o.z, 0, 0, f); this.reactT = Math.max(this.reactT, rand(0.25, 0.5)); } }
    if (this.plan && (this.plan.kind === 'strafe' || this.plan.kind === 'close' || (this.plan.kind === 'cover' && this.plan.stage === 'peek' && chance(0.6)))) { if (this.plan.kind === 'cover') { this.plan.stage = 'hide'; this.plan.t = rand(0.7, 1.5); } else this.plan.done = true; } this.burst = 0; this.restT = Math.max(this.restT, 0.25); this.charge = Math.min(this.charge, 0); this.err = Math.min(0.2, this.err + 0.03 + d * 0.0009); this.ch.jawT = 0.5; this.vit.sq = 0.35; this.M.bark(this, d > 26 && chance(0.4) ? 'scream' : 'pain', 0.8, d); void lerp;
  }
  onDown() { this.burst = 0; this.plan = null; if (this.rel > 0) this.mag = 0; this.rel = 0; this.ch.rel = null; this.charge = 0; this.lock = null; this.laser = null; }
  onDie() { this.laser = null; this.ch.rel = null; this.ch.magOut = false; }
}
