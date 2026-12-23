// What a bullet does to a person after it has gone in: how fast the blood leaves, what still works, how
// much it hurts, whether the legs hold, and how long somebody lasts. LiveBody moves the body; this knows
// what is wrong with it.
import { B, qrot, qinv } from './skeleton.js';
import { PARTS } from '../physics/ragdoll.js';
import { DC } from '../fx/decals.js';
import { clamp, damp, rand, chance, pick, gauss, wrapAngle } from '../core/math.js';

// hp a second for an ordinary hole, pain it adds, chance that it opened an artery
const BLEED = { head: 2, neck: 3.2, chest: 1.5, abdomen: 1.35, pelvis: 1.1, uparm: 0.55, forearm: 0.45, hand: 0.25, thigh: 0.8, shin: 0.5, foot: 0.25 };
const HURT = { head: 0.7, neck: 0.95, chest: 0.65, abdomen: 0.85, pelvis: 0.85, uparm: 0.5, forearm: 0.55, hand: 0.6, thigh: 0.7, shin: 0.75, foot: 0.6 };
const ARTERY = { neck: 0.7, thigh: 0.2, uparm: 0.1, pelvis: 0.12 };
const LAST = { neck: [3.5, 6.5], chest: [4, 8.5], abdomen: [6, 13], pelvis: [5, 11], limb: [5, 10], head: [0.8, 1.8], hollow: [0.9, 2.6] }; // seconds on the floor
const NONE = [], H = {}, MZ = {}, q0 = new Float32Array(4), v0 = new Float32Array(3), v1 = new Float32Array(3);
const boneOf = (i) => B[PARTS[i][1]];

export class Vitals {
  constructor(a) { this.a = a; this.human = a.T.kind !== 'hollow'; this.w = []; this.pain = 0; this.dull = 0; this.rate = 0; this.floorRate = 0; this.lost = 0; this.leg = [1, 1]; this.arm = [1, 1]; this.phys = false; this.agony = false; this.crip = false; this.lie = 0; this.dripT = 0; this.beat = 0; this.jet = 0; this.cryT = 0; this.spray = 0; this.pool = null; this.sm = null; this.last = null; this.stand = 0; }
  // a leg that will not carry, a chest that will not let him run
  get speedK() { return (1 - (this.human ? 0.30 * clamp(this.pain * 0.7) : 0)) * (0.45 + 0.55 * Math.min(this.leg[0], this.leg[1])); }
  get shake() { return this.human ? 1 + 0.9 * clamp(this.pain) + 0.9 * (1 - this.arm[0]) + 0.5 * (1 - this.arm[1]) : 1; }

  // ---- a hole in somebody ----
  // kept in the frame of the bone it is in, so that hands, blood and pain find it again
  hit(b, C, d, dmg, armour) {
    const a = this.a, G = a.g, z = C.zone, sev = clamp(d / 34, 0.1, 1.9) / Math.sqrt(a.T.tough || 1); this.last = b; if (armour || (b.blade && !b.claw)) { this.pain = Math.min(1.6, this.pain + (armour ? 0.25 : 0.5) * sev); return; } this.pain = Math.min(1.9, this.pain + HURT[z] * sev); this.dull = Math.min(0.65, this.dull + HURT[z] * sev * 0.2);
    const i = C.part; if (b.blast) { for (let k = 0, n = 2 + 4 * (b.near || 0); k < n; k++) { const p = pick([0, 1, 1, 3, 4, 7, 8, 9, 10]), o = a.ch.pose.at(boneOf(p), H); this.open(p, ['pelvis', 'chest', 'head', 'uparm', 'uparm', 'forearm', 'forearm', 'thigh', 'thigh', 'shin', 'shin'][p], o.x - b.dx * 0.1 + gauss() * 0.05, o.y - rand(0, 0.12), o.z - b.dz * 0.1 + gauss() * 0.05, b, 0.35 + 0.5 * (b.near || 0), 0.05); if (p > 6) this.leg[(p - 7) & 1] = Math.max(0.2, this.leg[(p - 7) & 1] - 0.25); } return; }
    if (i >= 7) { const s = (i - 7) & 1; this.leg[s] = Math.max(0, this.leg[s] - sev * (i < 9 ? 0.5 : i < 11 ? 0.58 : 0.36)); } else if (i >= 3) { const s = (i - 3) & 1; this.arm[s] = Math.max(0, this.arm[s] - sev * (i < 5 ? 0.46 : z === 'hand' ? 0.45 : 0.55)); if (this.human && s === 0 && this.arm[0] < 0.55 && chance(this.arm[0] < 0.2 ? 0.95 : 0.55) && a.ch.gun && a.disarm) G.later(0.06, () => a.disarm()); }
    this.open(i, z, b.x, b.y, b.z, b, sev, clamp(0.045 + d * 0.0011, 0.045, 0.12)); if (C.thru && !b.pellet) { const l = (C.deep || 0.2) * 0.9; a.ch.wound(b.x + b.dx * l, b.y + b.dy * l, b.z + b.dz * l, C.bone, clamp(0.07 + d * 0.0014, 0.07, 0.15)); const w = this.w[this.w.length - 1]; if (w) w.rate *= 1.35; } // out of the back, and bigger
  }
  open(part, zone, x, y, z, b, sev, r) {
    const a = this.a, ch = a.ch, G = a.g, P = ch.pose, bo = boneOf(part), o = bo * 3, s = ch.s, fresh = this.w.find((w) => w.part === part && G.time - w.t < 0.06), slot = !fresh || chance(0.4) ? ch.wound(x, y, z, bo, r) : -1; if (fresh) { fresh.k = Math.min(2.4, fresh.k + sev * 0.8); fresh.rate = Math.min(3.4, fresh.rate + BLEED[zone] * sev * 0.6); return; }
    qinv(q0, 0, P.wq, bo * 4); const px = x - P.wp[o], py = y - P.wp[o + 1], pz = z - P.wp[o + 2]; qrot(v0, 0, q0, 0, px / s, py / s, pz / s); const far = PARTS[part][2] ? B[PARTS[part][2]] : part === 0 ? B.Spine1 : -1; let ax = 0, ay = 1, az = 0; if (far >= 0) { ax = P.wp[far * 3] - P.wp[o]; ay = P.wp[far * 3 + 1] - P.wp[o + 1]; az = P.wp[far * 3 + 2] - P.wp[o + 2]; const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; }
    const k = px * ax + py * ay + pz * az; let nx = px - ax * k, ny = py - ay * k, nz = pz - az * k; const l = Math.hypot(nx, ny, nz) || 1; nx = nx / l - b.dx * 0.8; ny = ny / l - b.dy * 0.8; nz = nz / l - b.dz * 0.8; const m = Math.hypot(nx, ny, nz) || 1; qrot(v1, 0, q0, 0, nx / m, ny / m, nz / m); const art = this.human && sev > 0.3 && chance(ARTERY[zone] || 0);
    this.w.push({ part, zone, bone: bo, l: [v0[0], v0[1], v0[2]], n: [v1[0], v1[1], v1[2]], k: sev * (zone === 'neck' ? 1.8 : zone === 'head' ? 0.4 : 1), rate: art ? rand(3.4, 5) * Math.min(1.1, 0.6 + sev * 0.5) : BLEED[zone] * sev * rand(0.75, 1.3), art, slot, id: ch.wn, r0: r, out: 0, held: 0, t: G.time }); if (this.w.length > 10) this.w.shift();
  }
  // a stump
  torn(part) { if (part >= 7) this.leg[(part - 7) & 1] = 0; else if (part >= 3) this.arm[(part - 3) & 1] = 0; if (part === 2) return; const j = this.a.ch.joint(part, H); this.open(PARTS[part][5], part >= 7 ? 'thigh' : 'uparm', j.x, j.y, j.z, { dx: 0, dy: 0, dz: 0 }, 1.6, 0.12); const w = this.w[this.w.length - 1]; if (w && this.human) { w.art = true; w.rate = 5; } }
  spot(w, o, n) { const P = this.a.ch.pose, s = this.a.ch.s, b = w.bone; qrot(o, 0, P.wq, b * 4, w.l[0] * s, w.l[1] * s, w.l[2] * s); for (let i = 0; i < 3; i++) o[i] += P.wp[b * 3 + i]; if (n) qrot(n, 0, P.wq, b * 4, w.n[0], w.n[1], w.n[2]); }

  // ---- how the body takes it ----
  get walks() { const c = this.a.ch; return c.style !== 'quad' && !this.a.quad; }
  // k: 1 = a rifle round
  push(b, dmg, armour) { return (clamp(dmg / 36, 0.3, 2.8) * (b.pellet ? 0.34 : 1) * (armour ? 0.75 : 1) * (b.blade ? 0.9 : 1)) / (this.a.T.tough || 1); }
  react(b, C, d, dmg, armour) {
    const a = this.a, T = a.T.tough || 1, k = this.push(b, dmg, armour), ch = a.ch; if (!this.walks) { a.poise += d / T; if (a.poise > 34) { a.stagger(b, C, clamp(a.poise / 34, 1, 2)); a.poise = 0; } return; } if (this.phys) { ch.motor.hit(C.part, b.dx, b.dy, b.dz, k, b.x, b.y, b.z); this.weak(); return; }
    const leg = C.part >= 7, s = (C.part - 7) & 1, z = C.zone; a.poise += (d * (leg ? 1.7 : z === 'head' ? 1.7 : z === 'abdomen' || z === 'pelvis' ? 1.25 : 1) + (armour ? dmg * 0.25 : 0)) / T; const out = leg && this.leg[s] < 0.34 && T < 2; if (T > 2.2) { if (a.poise > 34) { a.stagger(b, C, clamp(a.poise / 34, 1, 2)); a.poise = 0; } return; } if (a.poise < 24 && !out) return; a.poise = 0; if (a.g.time < this.stand && !out && chance(0.6)) { a.stun = Math.max(a.stun, 0.3); return; }
    this.reel(b, C, k, out);
  }
  weak() { const a = this.a, m = a.ch.motor; if (m.mode === 'reel' && Math.min(this.leg[0], this.leg[1]) < 0.25 && !m.fate) { m.fate = 'fall'; m.fateT = m.t + rand(0.05, 0.35); } }
  wire(m) { const a = this.a; m.leg = this.leg; m.arm = this.arm; m.hurt = this.human ? this.w : NONE; m.pain = clamp(this.pain); m.gun = !!a.ch.gun && !a.ch.gunLoose; m.free = chance(0.5) ? 1 : 0; m.crawlYaw = undefined; m.seated = null; m.script = null; m.end = 0; m.onStep = (f, v) => a.ch.step && a.ch.step(f, v + 1); }
  take() { const a = this.a, m = a.ch.physical(); this.phys = true; a.down = 99; a.rising = 0; a.path = null; a.dvx = a.dvz = a.vx = a.vz = 0; a.kinOff(); a.onDown && a.onDown(); return m; }
  // loses the balance, fights for it
  reel(b, C, k, out) {
    const a = this.a, ch = a.ch, hp = clamp(a.hp / a.max), low = ch.pose.wp[B.Pelvis * 3 + 1] < ch.body.hip * ch.s * 0.55; if (low) return this.thrown(b.dx * 1.4 * k, 0.4, b.dz * 1.4 * k, C, rand(0.7, 1.3)); const gut = C.zone === 'abdomen' || C.zone === 'pelvis'; const bal = 0.98 - 0.13 * k - 0.16 * clamp(this.pain) * (this.human ? 1 : 0) - 0.18 * (1 - hp) - 0.25 * (1 - Math.min(this.leg[0], this.leg[1])) + rand(-0.10, 0.12) + ((a.T.tough || 1) > 1.2 ? 0.12 : 0); const m = this.take(); this.wire(m); m.yaw = a.yaw; m.fold = this.human ? (gut ? 1 : 0.35) : 0.1; m.lean = 0;
    m.reel({ bal, leg: this.leg, t: 0.32 + 0.22 * Math.min(k, 1.6), fate: out ? 'fall' : gut && this.pain > 1 && chance(0.3) ? 'kneel' : '', fateT: out ? rand(0.12, 0.5) : rand(0.5, 1.1) }); m.hit(C.part, b.dx, b.dy, b.dz, Math.max(0.55, k), b.x, b.y, b.z); this.lie = rand(0.7, 1.4) + 0.6 * clamp(this.pain); if (this.human && a.gd && !a.gd.pump && !a.gd.laser && a.gd.rpm > 300 && chance(0.24)) this.spray = rand(0.18, 0.5);
  }
  // off the feet: a kick, a blast, a door
  thrown(vx, vy, vz, C, t, o) { const a = this.a, ch = a.ch; if (!this.walks) return false; const m = this.phys ? ch.motor : this.take(); if (!m.on || m.mode === 'reel' || m.mode === 'kneel') { this.wire(m); m.thrown(); } if (o) ch.rag.burst(o.x, o.y, o.z, Math.hypot(vx, vz) * 0.62, vy * 0.6); else ch.rag.push(vx * 0.5, vy * 0.5, vz * 0.5); if (C) ch.rag.impulse(C.part, vx * 14, vy * 9, vz * 14, undefined); this.lie = Math.max(t, 0.4) + 0.5 * clamp(this.pain) * (this.human ? 1 : 0); return true; }

  // ---- while the body is physical ----
  body(dt) {
    const a = this.a, ch = a.ch, m = ch.motor; m.pain = clamp(this.pain); m.step(dt); a.px = a.x; a.pz = a.z; a.x = m.pp[0]; a.z = m.pp[2]; const ev = m.ev; m.ev = null; if (this.spray > 0) this.panic(dt); if (!this.phys) return;
    if (ev === 'up') { ch.stand(); this.release(); a.x = a.px = ch.x; a.z = a.pz = ch.z; a.yaw = a.tyaw = a.pyaw = ch.yaw; const p = { x: a.x, z: a.z }; a.g.world.level.collide(p, a.r); a.x = a.px = p.x; a.z = a.pz = p.z; a.kinOn(); a.stun = Math.max(a.stun, 0.1); this.stand = a.g.time + 0.5; return; }
    if (ev === 'fall') { this.cry(true); a.M.emit('knock', { a, x: a.x, y: 0.5, z: a.z }); if (this.human && a.disarm && chance(0.12 + 0.5 * (1 - this.arm[0]))) a.disarm(); }
    if (ev === 'down') this.settle(); if (m.mode !== 'floor') return;
    if (this.crip) { m.life = clamp(0.30 + 0.9 * (a.hp / (a.max * 0.4)), 0.3, 1); this.floorT += dt; if (this.gunUp) this.standLast(dt); else if (m.crawlYaw !== undefined && (this.headT -= dt) < 0) { this.headT = 1.6; m.crawlYaw = this.away(); } this.smear(m); return; }
    this.lie -= dt; if (this.lie <= 0 && (Math.hypot(m.vx, m.vy, m.vz) < 0.9 || this.lie < -1.2)) { this.release(); a.getUp(); }
  }
  release() { this.phys = false; this.a.down = 0; this.spray = 0; }
  // on the floor: is that all?
  settle() {
    const a = this.a, m = a.ch.motor, l = Math.min(this.leg[0], this.leg[1]), sum = this.leg[0] + this.leg[1]; if (!this.human || a.team === 'ally' || (a.T.tough || 1) > 1.6) return; if (!(l < 0.16 || sum < 0.8 || (a.hp < a.max * 0.16 && this.rate > 0.9))) return; this.crip = a.crippled = true; this.floorT = 0; this.floorRate = a.hp / rand(9, 17); const P = a.g.player, d = Math.hypot(P.x - a.x, P.z - a.z), n = a.g.run ? a.g.run.wave : 1, short = a.gd && a.ch.gun && !a.ch.gunLoose && a.ch.gun.def.short;
    if (short && n >= 3 && this.arm[0] > 0.5 && chance(0.4)) { this.gunUp = true; this.shotT = rand(0.8, 1.4); m.script = [['aim', 30, 30, { k: chance(0.5) ? 1 : 0 }]]; return; } if (a.disarm && chance(0.7)) a.disarm(true); if (d < 7 && chance(0.45)) { m.script = [['scoot', 3, 5, { k: this.arm[0] > this.arm[1] ? 0 : 1 }]]; } if (chance(0.6)) { this.headT = 1; m.crawlYaw = this.away(); }
  }
  // the longest way that does not lead to him
  away() { const a = this.a, P = a.g.player, L = a.g.world.level, y0 = Math.atan2(a.x - P.x, a.z - P.z); let best = y0, bs = -9; for (let i = 0; i < 8; i++) { const y = y0 + (i - 3.5) * 0.45, t = L.raycast(a.x, 0.4, a.z, Math.sin(y), 0, Math.cos(y), 6, H) ? H.t : 6, s = t + 2.2 * Math.cos(y - y0); if (s > bs) { bs = s; best = y; } } return wrapAngle(best); }
  // flat on his back with a pistol: slow, shaky, and still a pistol
  standLast(dt) { const a = this.a, G = a.g, P = G.player, ch = a.ch, d = Math.hypot(P.x - a.x, P.z - a.z); this.shotT -= dt; if (this.shotT > 0 || d > 15 || !P.alive || a.mag <= 0 || !ch.gun || ch.gunLoose) return; const m = ch.muzzle(MZ); if (!a.M.clear(m.x, m.y + 0.1, m.z, P.x, P.y + 1.3, P.z)) { this.shotT = 0.3; return; } this.shotT = rand(0.55, 1.2); const e = 0.10 * d; ch.aim[0] = P.x + gauss() * e; ch.aim[1] = P.y + 1.2 + gauss() * e * 0.7; ch.aim[2] = P.z + gauss() * e; a.shoot(); ch.rag.impulse(5, -m.dx * 2, 2, -m.dz * 2); }
  // a finger that closes when it should not
  panic(dt) { const a = this.a, g = a.gd, ch = a.ch; this.spray -= dt; if (!g || !ch.gun || ch.gunLoose || !(a.mag > 0)) { this.spray = 0; return; } a.fireT = Math.min(a.fireT, 0.1) - dt; if (a.fireT <= 0) { const m = ch.muzzle(MZ); ch.aim[0] = m.x + m.dx * 9; ch.aim[1] = m.y + m.dy * 9; ch.aim[2] = m.z + m.dz * 9; a.shoot(); ch.rag && ch.rag.impulse(5, -m.dx * 3, 4, -m.dz * 3); a.fireT += 60 / g.rpm; } }

  // ---- the last of it ----
  // returns false when it is over at once
  dying(b, C, dmg) {
    const a = this.a, ch = a.ch, M = a.M, z = C.zone; if (!this.walks) return false; const cam = a.g.R.camera.position; if (Math.hypot(cam.x - a.x, cam.z - a.z) > 30) return false; const limb = C.part >= 3, head = z === 'head'; if (dmg > 135 && !limb) return false; if (b.blast && b.near > 0.3) return false; if (head && !chance(0.3)) return false;
    const was = this.phys && ch.motor && ch.motor.on, m = was ? ch.motor : this.take(), k = this.push(b, dmg, false), r = Math.random(); if (!was) this.wire(m); this.agony = true; this.crip = this.gunUp = false; m.crawlYaw = undefined; const over = clamp(-a.hp0 / a.max, 0, 1), [t0, t1] = LAST[!this.human ? 'hollow' : LAST[z] ? z : 'limb']; let end = rand(t0, t1) * (1 - 0.5 * over); m.free = chance(0.5) ? 1 : 0;
    if (head) m.script = [['spasm', 1.6, 2.4, {}]]; else if (!this.human) m.script = [[chance(0.5) ? 'spasm' : 'writhe', 1, 2, {}]]; m.fold = z === 'abdomen' || z === 'pelvis' ? 1 : z === 'neck' ? 0.5 : 0.3;
    if (was && (m.mode === 'floor' || m.mode === 'fall')) { if (b.bled) { m.life = Math.min(m.life, 0.32); end = rand(1.5, 3); } else m.hit(C.part, b.dx, b.dy, b.dz, k, b.x, b.y, b.z); }
    else if (was) { m.hit(C.part, b.dx, b.dy, b.dz, k, b.x, b.y, b.z); m.bal = Math.min(m.bal, 0.55); m.fate = m.fate || (chance(0.3) ? 'kneel' : 'fall'); m.fateT = Math.min(m.fateT, m.t + rand(0.1, 0.8)); }
    else { const how = b.bled ? (r < 0.65 ? 'kneel' : 'drop') : head ? 'drop' : C.part >= 7 ? 'drop' : z === 'abdomen' || z === 'pelvis' ? (r < 0.46 ? 'kneel' : r < 0.8 ? 'fall' : 'drop') : z === 'neck' ? (r < 0.7 ? 'fall' : 'kneel') : r < 0.5 ? 'fall' : r < 0.72 ? 'kneel' : 'drop'; m.yaw = a.yaw; m.reel({ bal: how === 'drop' ? 0.05 : rand(0.4, 0.68), leg: this.leg, t: 9, fate: how === 'kneel' ? 'kneel' : 'fall', fateT: how === 'drop' ? 0.03 : b.bled ? rand(0.15, 0.5) : rand(0.4, 1.35) }); if (!b.bled) m.hit(C.part, b.dx, b.dy, b.dz, Math.max(0.6, k), b.x, b.y, b.z); }
    m.end = end; this.cryT = rand(0.7, 1.3); this.dullE = 1; if (this.human && !head && a.gd && a.gd.rpm > 300 && !a.gd.pump && !a.gd.laser && ch.gun && chance(0.22)) this.spray = rand(0.2, 0.55); const L = M.throes || (M.throes = []); L.push(this); while (L.length > 5) { const o = L.shift(); if (o.agony && o.a.ch.motor) o.a.ch.motor.end = 0.8; } return true;
  }
  throe(dt) {
    const a = this.a, ch = a.ch, m = ch.motor; if (!m) { this.agony = false; return; } m.pain = 1; m.step(dt); const ev = m.ev; m.ev = null; if (this.spray > 0) this.panic(dt); if (ev === 'fall') { a.gunT = Math.min(a.gunT || 1, rand(0.02, 0.3)); a.M.emit('knock', { a, x: m.cx, y: 0.5, z: m.cz }); if (chance(0.5)) this.cry(true); } if (ev === 'knees' || ev === 'wall') a.gunT = Math.min(a.gunT || 1, rand(0.1, 0.7)); if (ev === 'wall') a.M.emit('knock', { a, x: m.cx, y: 1.2, z: m.cz }); if (m.mode === 'slump') this.wallSmear(m); a.x = m.pp[0]; a.z = m.pp[2]; if (m.mode === 'floor') this.smear(m); if (ev === 'still') this.over(); }
  over() { const ch = this.a.ch, L = this.a.M.throes; this.agony = false; this.phys = false; ch.faceT.pain = ch.faceT.fear = 0; ch.faceT.eye = pick([0.12, 0.3, 0.55, 1]); ch.blinkT = 1e9; ch.jawRest = rand(0.12, 0.4); if (L) { const i = L.indexOf(this); if (i >= 0) L.splice(i, 1); } }
  // shot again while it is still moving
  again(b, C, dmg) { const m = this.a.ch.motor, k = this.push(b, dmg, false); m.hit(C.part, b.dx, b.dy, b.dz, k, b.x, b.y, b.z); if (C.zone === 'head' || dmg > 130) { m.limp(); m.ev = null; this.over(); return; } m.life -= 0.22 * k; m.end = Math.max(0.8, m.end * (1 - 0.35 * Math.min(1, k))); if (chance(0.6)) this.cry(true); }

  // ---- blood, noise, face ----
  step(dt) {
    const a = this.a, ch = a.ch, live = a.alive; if (!this.w.length && this.pain < 0.01 && !this.agony) return; const m = ch.motor, E = this.agony ? m.life : 1; this.pain = this.dull + (this.pain - this.dull) * Math.exp(-dt / (this.phys ? 3.6 : 2.2)); let r = 0, top = null; for (const w of this.w) { if (w.held > 0) w.held -= dt; if (w.rate < 0.02) continue; const q = w.rate * (w.held > 0 ? 0.55 : 1); r += q; w.out += q * dt * (live || E > 0 ? 1 : 0.4); w.rate *= Math.exp(-dt / (w.art ? (live ? 60 : 9) : live ? 26 : 7)); if (w.slot >= 0 && ch.wn - w.id <= 7) ch.wr[w.slot] = Math.min(0.20, w.r0 + w.out * 0.010); if (!top || w.rate > top.rate) top = w; }
    this.rate = Math.min(8, Math.max(r, live ? this.floorRate : 0)); this.lost += this.rate * dt; if (top) this.leak(dt, top); if (!this.human) { ch.lame = this.leg; return; }
    if (live) { if (a.hp > 0 && !(a.wounded > 0)) { a.hp -= this.rate * dt * (a.T.boss ? 0.35 : a.team === 'ally' ? 0.3 : 1); if (a.hp <= 0) { this.bled(top); return; } } const up = !this.phys; ch.lame = this.leg; const gut = top && (top.zone === 'abdomen' || top.zone === 'pelvis' || top.zone === 'chest') ? 1 : 0.4; ch.bend = up ? damp(ch.bend || 0, clamp(this.pain * 0.22 * gut + 0.12 * (1 - a.hp / a.max)), 4, dt) : 0; ch.hang = this.arm[1] < 0.35; ch.hug = up && !ch.hang ? this.reachable() : null; if (ch.hugW > 0.5 && ch.hug) ch.hug.held = 0.2; }
    if (!live && !this.agony) return;
    // teeth, eyes, breath
    const f = ch.faceT; f.pain = clamp(this.pain * 1.05) * (0.25 + 0.75 * E); f.fear = clamp((this.phys ? 0.6 : 0.15) + 0.3 * (1 - a.hp / a.max)) * E; if (this.sq > 0) { this.sq -= dt; f.eye = 0.95; } else f.eye = this.agony && E < 0.4 ? 0.45 : this.phys && this.pain > 0.7 ? 0.22 : 0;
    if (this.phys || this.agony || this.pain > 1.05) { this.cryT -= dt; if (this.cryT <= 0) this.cry(); }
  }
  // which wound the left hand holds while he is still on his feet
  reachable() { let b = null, bs = 0.35; for (const w of this.w) { if (w.part === 4 || w.part === 6 || w.part === 2 || w.part >= 9 || (w.part === 7 && this.a.ch.gun)) continue; const s = w.k * (0.4 + clamp(w.rate * 0.6)); if (s > bs) { bs = s; b = w; } } return b; }
  bled(w) { const a = this.a, L = this.last || {}; w = w || this.w[0] || { zone: 'chest', part: 1, bone: boneOf(1) }; this.spot(w.l ? w : { l: [0, 0, 0], n: [0, 0, 1], bone: w.bone }, v0, v1); a.hp = 0; a.die({ ...L, x: v0[0], y: v0[1], z: v0[2], dx: 0, dy: 0, dz: 0, bled: true, blast: false, blade: false, pellet: false, walls: 0 }, { zone: w.zone, part: w.part, bone: w.bone }, 20); }
  // blood you can follow
  leak(dt, w) {
    const a = this.a, G = a.g, c = G.R.camera.position, e = a.ch.cast; if ((c.x - e.x) ** 2 + (c.z - e.z) ** 2 > 420) return; this.spot(w, v0, v1); const [x, y, z] = v0, low = y < 0.5, col = a.blood; if (w.art && !(w.held > 0) && (a.alive || this.agony)) { this.beat += dt * (1.6 + 0.8 * clamp(this.pain)); if (this.beat > 1) { this.beat -= 1; this.jet = 0.16; } if (this.jet > 0) { this.jet -= dt; const f = (0.5 + 0.5 * clamp(w.rate / 4)) * (0.45 + this.jet * 4); G.fx.jet(x, y, z, v1[0], v1[1] + 0.25, v1[2], 2.5 * f, col); } }
    this.dripT -= dt * Math.min(2.4, 0.3 + this.rate * 0.5); if (this.dripT <= 0) { this.dripT = rand(0.3, 0.8); if (!low) G.fx.drip(x + gauss() * 0.02, y, z + gauss() * 0.02, 0.7 + 0.25 * Math.min(3, this.rate), col); }
    if (low && this.rate > 0.12) { const p = this.pool, d = p ? Math.hypot(p.x - x, p.z - z) : 9; if (d > 0.5 + (p ? p.s * 0.6 : 0)) { this.poolT = (this.poolT ?? 0.7) - dt; if (this.poolT <= 0) { this.poolT = 0.8; const s = clamp(0.16 + this.rate * 0.07 + (this.agony ? 0.10 : 0), 0.18, 0.5); this.pool = { x, z, s }; G.fx.pool(x, z, s, 9); } } }
  }
  // what a body leaves behind when it drags itself along
  smear(m) { if (!this.w.length) return; const x = m.pp[0], z = m.pp[2], s = this.sm; if (!s) { this.sm = [x, z]; return; } const d = Math.hypot(x - s[0], z - s[1]); if (d < 0.2) return; if (d < 1 && this.rate > 0.1) this.a.g.fx.smear(s[0], s[1], x, z, clamp(0.09 + this.rate * 0.02, 0.09, 0.17)); this.sm = [x, z]; }
  // and down a wall
  wallSmear(m) { const N = m.seated; if (!N || !this.w.some((w) => w.part <= 2 && w.rate > 0.1)) return; const y = m.pp[4] + 0.05; if (this.wy === undefined) { this.wy = y + 0.1; } if (this.wy - y < 0.11) return; const x = m.pp[3], z = m.pp[5], t = (x - m.wx) * N.nx + (z - m.wz) * N.nz; this.a.g.fx.dc.add(DC.SMEAR, x - N.nx * t, (y + this.wy) / 2 + 0.03, z - N.nz * t, N.nx, 0, N.nz, 0.15 + 0.03 * Math.min(2, this.rate), { roll: 0, aspect: 1.7, alpha: rand(0.75, 0.95) }); this.wy = y; }
  // now: something just happened to them
  cry(now) {
    const a = this.a, ch = a.ch, M = a.M, t = a.g.time, E = this.agony ? ch.motor.life : 1; if (!this.human || (a.team !== 'enemy' && a.team !== 'ally')) return; if (!now && t < (M.cryT || 0)) { this.cryT = rand(0.2, 0.5); return; } const neck = this.w.some((w) => w.zone === 'neck' && w.rate > 0.3), lung = this.w.some((w) => w.zone === 'chest' && w.rate > 1.6); let k = neck ? 'gurgle' : E > 0.62 ? (this.pain > 0.75 && chance(0.62) ? 'scream' : 'pain') : E > 0.30 ? (lung && chance(0.35) ? 'gurgle' : 'moan') : chance(0.4) && lung ? 'gurgle' : 'gasp'; if (now && k === 'pain' && chance(0.5)) k = 'scream';
    M.cryT = t + 0.35; this.cryT = (k === 'gasp' ? rand(1.1, 1.9) : rand(0.9, 2.4)) / (0.55 + 0.45 * E); ch.jawT = k === 'scream' ? 1 : k === 'gasp' ? 0.35 : 0.65; ch.jawRest = 0.12; this.sq = k === 'gasp' ? 0 : rand(0.3, 0.9); M.emit('bark', { a, kind: k, x: a.x, y: 1, z: a.z, d: 0 });
  }
}
void damp;
