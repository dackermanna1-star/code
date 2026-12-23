// The body of the player: a Jolt capsule driven by a ground-friction model, with crouch, slide,
// lean, jump and vaulting, and a head that moves like a head.
import { clamp, damp, lerp, Spring, noise1, wrapAngle, smooth, approach } from '../core/math.js';

export const STAND = 1.76, CROUCH = 1.12, RAD = 0.27;
const EYE = 0.115;             // eye below the top of the head
export const WALK = 3.05, SPRINT = 5.25, CROUCHV = 1.65;

export class Player {
  constructor(game) {
    this.rp = this.ry = 0;
    this.g = game; this.x = this.y = this.z = 0; this.px = this.py = this.pz = 0; this.vx = this.vy = this.vz = 0; this.yaw = 0; this.pitch = 0; this.crouch = 0; this.pcrouch = 0; this.lean = 0; this.plean = 0; this.ground = true; this.stamina = 1; this.hp = 100; this.maxHp = 100; this.armor = 0; this.maxArmor = 100; this.alive = true; this.events = [];
    this.slide = 0; this.mantle = null; this.bob = 0; this.air = 0; this.lastHurt = -99; this.time = 0; this.speedK = 1; this.wantCrouch = false; this.sprinting = false; this.dip = new Spring(140, 15); this.roll = 0; this.tilt = new Spring(120, 14); this.shk = 0; this.steps = 0; this.jumpBuf = 0; this.coyote = 0; this.exert = 0; this.fear = 0; this.stagger = 0;
    this.vp = new Spring(210, 19); this.vy2 = new Spring(210, 19); this.vr = new Spring(170, 15); // view punch: pitch, yaw, roll
  }
  spawn(x, z, yaw) { const P = this.g.world.phys; this.x = this.px = x; this.z = this.pz = z; this.y = this.py = 0; this.vx = this.vy = this.vz = 0; this.yaw = yaw; this.pitch = 0; this.crouch = this.pcrouch = 0; this.slide = 0; this.mantle = null; this.lean = 0; this.ch = P.character(x, 0.02, z, RAD, STAND); this.h = STAND; this.wantCrouch = false; this.ground = true; this.air = 0; }
  get eyeH() { return lerp(STAND, CROUCH, this.crouch) - EYE; }
  get speed() { return Math.hypot(this.vx, this.vz); }
  hurt(d, from) {
    if (!this.alive || this.god) return 0; let a = 0; if (this.armor > 0) { a = Math.min(this.armor, d * 0.62); this.armor -= a; d -= a; } this.hp -= d; this.lastHurt = this.time; this.events.push({ type: 'hurt', dmg: d, armor: a, from }); if (this.hp <= 0) { this.hp = 0; this.alive = false; this.events.push({ type: 'death', from }); } return d;
  }
  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); }
  punch(p, y, r) { this.vp.kick(p); this.vy2.kick(y); this.vr.kick(r); }
  shake(a) { this.shk = Math.min(1, this.shk + a); }
  shove(x, y, z) { this.vx += x; this.vz += z; if (y > 0.8) { this.vy = Math.max(this.vy, y); this.ground = false; this.air = 0.05; this.coyote = 0; } }

  // inp: {mx, mz (-1..1), jump, crouchHold, crouchPress, sprint, lean (-1..1), ads (0..1)}
  step(dt, inp) {
    const g = this.g; this.time += dt; this.px = this.x; this.py = this.y; this.pz = this.z; this.pcrouch = this.crouch; this.plean = this.lean; if (!this.ch) return;
    if (this.mantle) { this.stepMantle(dt); return; }
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw); let ix = inp.mx, iz = inp.mz; const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; } if (!this.alive) ix = iz = 0;
    const wx = ix * c + iz * s, wz = -ix * s + iz * c, fwd = -iz; // iz = -1 is forward (-z at yaw 0)
    // stances
    const toggle = inp.crouchPress && this.alive; if (inp.toggleCrouch ? toggle : false) this.wantCrouch = !this.wantCrouch; if (!inp.toggleCrouch) this.wantCrouch = inp.crouchHold;
    const sp = this.speed; const canSprint = this.alive && fwd > 0.55 && inp.sprint && inp.ads < 0.25 && this.stamina > 0.03 && !inp.noSprint && this.wade < 0.5;
    if (canSprint && this.wantCrouch && this.slide <= 0 && !toggle) { if (inp.toggleCrouch) this.wantCrouch = false; }
    if (toggle && this.sprinting && this.ground && sp > 4.1 && this.slide <= 0) { this.slide = 0.72; this.wantCrouch = true; const k = 6.4 / Math.max(sp, 0.1); this.vx *= k; this.vz *= k; this.events.push({ type: 'slide' }); this.tilt.kick(-1.6); }
    if (this.slide > 0) { this.slide -= dt; if (sp < 2.2 || !this.ground) this.slide = 0; if (this.slide <= 0 && inp.toggleCrouch && canSprint) this.wantCrouch = false; }
    this.sprinting = canSprint && this.crouch < 0.35 && this.slide <= 0 && l > 0.1; this.stamina = clamp(this.stamina + (this.sprinting ? -0.105 : sp > 0.5 ? 0.13 : 0.22) * dt); this.exert = damp(this.exert, this.sprinting ? 1 : 0, 0.25, dt);
    // crouch, with a head-room test before standing up
    let ct = this.wantCrouch || this.slide > 0 ? 1 : 0; if (ct < this.crouch && !this.room(STAND)) ct = 1; this.crouch = approach(this.crouch, ct, dt * (this.slide > 0 ? 8 : 5.2)); const h = lerp(STAND, CROUCH, this.crouch); const want = this.crouch > 0.5 ? CROUCH : STAND; if (want !== this.h && g.world.phys.charShape(this.ch, RAD, want)) this.h = want; void h;
    // ground speed
    const wade = this.wade = g.waterAt ? clamp((g.waterAt(this.x, this.z) - this.y) / 1.1) : 0; let v = this.sprinting ? SPRINT : WALK; v = lerp(v, CROUCHV, this.crouch); v *= lerp(1, 0.62, inp.ads) * this.speedK * (inp.moveK || 1) * (1 - 0.5 * wade) * (1 - 0.55 * this.stagger); if (fwd < -0.2) v *= 0.82; else if (fwd < 0.5) v *= 0.93; if (this.hp < 25) v *= 0.94; this.stagger = Math.max(0, this.stagger - dt * 1.8);
    if (this.slide > 0) { const k = Math.exp(-1.55 * dt); this.vx = this.vx * k + wx * 1.6 * dt; this.vz = this.vz * k + wz * 1.6 * dt; }
    else { const acc = this.ground ? (l > 0.05 ? 13 : 11) : 1.8, tx = wx * v, tz = wz * v, k = 1 - Math.exp(-acc * dt); if (this.ground || l > 0.05) { this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k; } }
    // jump / vault
    this.jumpBuf = inp.jump ? 0.14 : this.jumpBuf - dt; this.coyote = this.ground ? 0.1 : this.coyote - dt;
    if (this.jumpBuf > 0 && this.alive) { if (this.tryMantle(wx, wz, fwd)) { this.jumpBuf = 0; return; } if (this.coyote > 0 && this.stamina > 0.05) { this.jumpBuf = 0; this.coyote = 0; if (this.crouch > 0.5 && this.room(STAND)) { this.wantCrouch = false; } this.vy = 3.75 * (1 - 0.4 * wade); this.ground = false; this.stamina -= 0.06; this.events.push({ type: 'jump' }); } }
    this.vy -= 12.5 * dt; if (this.ground && this.vy < -1) this.vy = -1;
    if (sp > 4.1 && this.alive) { const q = g.world.glass.ahead(this.x, this.y + 0.9, this.z, this.vx / sp, this.vz / sp, RAD + 0.16 + sp * dt); if (q) { g.world.glass.smash(q.box, this.x + (this.vx / sp) * q.t, this.y + 1.3, this.z + (this.vz / sp) * q.t, [this.vx / sp, 0.05, this.vz / sp], 1.7); this.vx *= 0.86; this.vz *= 0.86; this.punch(-1.8, 0, 2.4); this.shake(0.3); } }
    const ch = this.ch, vyIn = this.vy, x0 = this.x, z0 = this.z; g.world.phys.charMove(ch, dt, this.vx, this.vy, this.vz, 0.34); const p = ch.GetPosition(); this.x = p.GetX(); this.y = p.GetY(); this.z = p.GetZ(); const was = this.ground, gs = ch.GetGroundState(); this.ground = gs === 0; // OnGround
    // what the walls let us keep
    const rvx = (this.x - x0) / dt, rvz = (this.z - z0) / dt, rs = Math.hypot(rvx, rvz); if (rs < sp * 0.8) { this.vx = lerp(this.vx, rvx, 0.5); this.vz = lerp(this.vz, rvz, 0.5); }
    if (this.ground) { if (!was) { const f = -vyIn; if (this.air > 0.16) { this.events.push({ type: 'land', v: f }); this.dip.kick(-Math.min(2.6, f * 0.32)); this.vp.kick(-Math.min(1.2, f * 0.09)); if (f > 8.2) this.hurt((f - 8.2) * 16, 'fall'); } } this.vy = Math.min(this.vy, 0); this.air = 0; } else { this.air += dt; if (this.vy > 0 && this.y - this.py < vyIn * dt * 0.3) this.vy = 0; }
    if (this.y < -4) { this.fell = true; }
    // steps
    if (this.ground && this.slide <= 0) { const st = Math.min(sp, rs); this.bob += (dt * st) / lerp(lerp(1.42, 1.95, clamp((sp - WALK) / 2)), 1.05, this.crouch); if (Math.floor(this.bob) !== this.steps) { this.steps = Math.floor(this.bob); if (st > 0.6) this.events.push({ type: 'step', foot: this.steps & 1, v: st, crouch: this.crouch, wade }); } }
    // lean, refused where a wall is in the way
    let lt = this.alive && !this.sprinting && this.slide <= 0 ? inp.lean : 0; if (lt) { const o = this.g.world.level, q = {}; const ex = c * lt, ez = -s * lt; if (o.raycast(this.x, this.y + this.eyeH, this.z, ex, 0, ez, 0.72, q)) lt *= clamp((q.t - 0.2) / 0.5); } this.lean = damp(this.lean, lt, 11, dt); if (Math.abs(this.lean) < 0.002) this.lean = 0;
  }
  room(h) { const o = this.g.world.level, q = this._q || (this._q = {}); if (this.y + h > o.H - 0.03) return false; return !o.raycast(this.x, this.y + 0.6, this.z, 0, 1, 0, h - 0.55, q, 1) || q.kind === 'ceil'; }
  // a ledge ahead, 0.45 .. 1.75 m up, with space above it
  tryMantle(wx, wz, fwd) {
    if (fwd < 0.2) return false; const W = this.g.world, L = W.level, q = this._q || (this._q = {}), fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw); let hit = null; const o = {};
    for (const y of [0.35, 0.7, 1.05, 1.4]) { if (L.raycast(this.x, this.y + y, this.z, fx, 0, fz, 0.85, q) && (!hit || q.t < hit.t)) hit = { t: q.t }; if (W.props.raycast(this.x, this.y + y, this.z, fx, 0, fz, 0.85, o) && (!hit || o.t < hit.t)) hit = { t: o.t, prop: o.prop }; }
    if (!hit) return false; const tx = this.x + fx * (hit.t + 0.22), tz = this.z + fz * (hit.t + 0.22), top = this.topAt(tx, tz, this.y + 1.95); if (top === null || top - this.y < 0.42 || top - this.y > (this.ground ? 1.62 : 1.45)) return false; if (hit.prop && !hit.prop.fixed && hit.prop.def.m < 18) return false;
    if (top + 1.2 > L.H) return false; const over = this.topAt(this.x + fx * (hit.t + 0.75), this.z + fz * (hit.t + 0.75), this.y + 1.95), vault = over !== null && over < top - 0.4; const d = vault ? hit.t + 0.8 : hit.t + 0.34, ex = this.x + fx * d, ez = this.z + fz * d, ey = vault ? Math.max(over, 0) : top; const m = { x: ex, z: ez }; if (L.collide(m, RAD * 0.9, ey + 0.3 - 0, ey + 1.1) && Math.hypot(m.x - ex, m.z - ez) > 0.25) return false;
    const hgt = top - this.y; this.mantle = { t: 0, dur: (vault ? 0.42 : 0.46) + hgt * 0.16, x0: this.x, y0: this.y, z0: this.z, x1: m.x, y1: ey, z1: m.z, top: top + 0.03, vault, crouch: ey + STAND > L.H - 0.05 }; if (this.mantle.crouch) this.wantCrouch = true; this.events.push({ type: 'mantle', vault, h: hgt }); this.tilt.kick(vault ? 1.5 : 0.7); this.stamina = Math.max(0, this.stamina - 0.05); return true;
  }
  topAt(x, z, from) { const W = this.g.world, q = this._q2 || (this._q2 = {}), o = this._o2 || (this._o2 = {}); let y = null; if (W.level.raycast(x, from, z, 0, -1, 0, from + 0.1, q)) y = from - q.t; if (W.props.raycast(x, from, z, 0, -1, 0, from + 0.1, o)) y = Math.max(y ?? -1, from - o.t); return y; }
  stepMantle(dt) {
    const m = this.mantle; m.t += dt / m.dur; const t = clamp(m.t), up = smooth(0, m.vault ? 0.45 : 0.62, t), fw = smooth(m.vault ? 0.2 : 0.38, 1, t); this.x = lerp(m.x0, m.x1, fw); this.z = lerp(m.z0, m.z1, fw); const peak = Math.max(m.top, m.y0); this.y = m.vault ? lerp(lerp(m.y0, peak, up), m.y1, smooth(0.62, 1, t)) : lerp(m.y0, m.y1, up); this.crouch = approach(this.crouch, m.vault ? 0.75 : t < 0.7 ? 0.5 : m.crouch ? 1 : 0, dt * 5);
    if (m.t >= 1) { const P = this.g.world.phys; this.mantle = null; P.r.Set(this.x, this.y + 0.02, this.z); this.ch.SetPosition(P.r); const s = m.vault ? 3.2 : 1.6; this.vx = -Math.sin(this.yaw) * s; this.vz = -Math.cos(this.yaw) * s; this.vy = 0; this.ground = true; this.dip.kick(-0.9); this.events.push({ type: 'land', v: 3 }); }
  }

  // camera pose, interpolated; called once per rendered frame
  camera(cam, a, dt, o) {
    const x = lerp(this.px, this.x, a), z = lerp(this.pz, this.z, a), cr = lerp(this.pcrouch, this.crouch, a), ln = lerp(this.plean, this.lean, a); this.sy = this.sy === undefined || Math.abs(this.sy - this.y) > 1.2 ? this.y : damp(this.sy, lerp(this.py, this.y, a), this.mantle ? 60 : 22, dt);
    this.dip.step(dt); this.tilt.step(dt); this.vp.step(dt); this.vy2.step(dt); this.vr.step(dt); this.shk = Math.max(0, this.shk - dt * 1.7);
    const sp = this.ground && !this.mantle ? this.speed : 0, k = clamp(sp / WALK, 0, 1.7) * o.bob * lerp(1, 0.32, o.ads) * lerp(1, 0.7, cr), ph = this.bob * Math.PI; this.bk = damp(this.bk || 0, this.slide > 0 ? 0 : k, 9, dt); const bk = this.bk;
    const by = -Math.abs(Math.cos(ph)) * 0.034 * bk + 0.017 * bk, bx = Math.sin(ph) * 0.017 * bk, t = this.time + this.g.alphaT; const br = Math.sin(t * lerp(1.35, 3.2, this.exert)) * lerp(0.0022, 0.0075, this.exert) * (1 - 0.6 * o.ads);
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), lx = ln * 0.4 + bx, eh = lerp(STAND, CROUCH, cr) - EYE - Math.abs(ln) * 0.07 + by + this.dip.x * 0.06 + br * 0.6; const sh = this.shk * this.shk * o.shake, n = t * 23;
    cam.position.set(x + c * lx + noise1(n, 1) * sh * 0.03, this.sy + eh + noise1(n, 2) * sh * 0.03, z - s * lx + noise1(n, 3) * sh * 0.02); const side = (this.vx * c - this.vz * s) / SPRINT; this.roll = damp(this.roll, -side * 0.022, 7, dt);
    const dead = this.alive ? 0 : smooth(0, 0.9, this.deadT = (this.deadT || 0) + dt); if (this.alive) this.deadT = 0; cam.position.y = lerp(cam.position.y, this.sy + 0.2, dead);
    const pit = this.pitch + (this.rp || 0) + (this.swy || 0) + this.vp.x * 0.01 + this.dip.x * 0.012 + br * 0.35 + by * 0.12 + noise1(n, 4) * sh * 0.03 + (this.mantle ? -0.1 * Math.sin(clamp(this.mantle.t) * Math.PI) : 0), yw = this.yaw + (this.ry || 0) + (this.swx || 0) + this.vy2.x * 0.01 + noise1(n, 5) * sh * 0.03 + bx * 0.05; cam.rotation.set(clamp(pit, -1.54, 1.54), yw, this.roll - ln * 0.16 + this.tilt.x * 0.03 + this.vr.x * 0.01 + bx * 0.16 + noise1(n, 6) * sh * 0.04 + dead * 1.15, 'YXZ');
  }
}
export { wrapAngle };
