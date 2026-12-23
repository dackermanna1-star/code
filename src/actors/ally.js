// The contractor: the same head as the people he fights, pointed the other way. Stays close, finds his
// own cover, and does not die at once when he goes down.
import { Gunman } from './gunman.js';
import { rand, chance, clamp } from '../core/math.js';

const V = { x: 0, y: 0, z: 0 };
export class Ally extends Gunman {
  constructor(M, T, ch, gun) { super(M, T, ch, gun); this.team = 'ally'; this.wounded = 0; this.slot = rand(-1, 1) < 0 ? -1 : 1; this.regen = 0; }
  bearing() { const P = this.g.player, N = this.g.world.nav; for (const [s, b] of [[1.5, 1.4], [-1.5, 1.4], [0.8, 2], [-0.8, 2], [0, 1.6]]) { const c = Math.cos(P.yaw), n = Math.sin(P.yaw), x = P.x + c * s * this.slot + n * b, z = P.z - n * s * this.slot + c * b; if (N.open(N.at(x, z)) && N.walk(P.x, P.z, x, z)) return { x, z }; } return { x: P.x, z: P.z }; }
  think() {
    const P = this.g.player, d = Math.hypot(P.x - this.x, P.z - this.z), now = this.g.time; if (!P.alive) return super.think(); if (this.state === 'fight' && d > 13 && !(this.vis && d < 20)) { if (!this.path || now > this.goalT) { const g = this.bearing(); this.plan = { kind: 'close', until: now + 2.5, back: true }; this.goTo(g.x, g.z); this.goalT = now + 1.2; } return; }
    if (this.state !== 'fight') { this.state = 'hunt'; if (d > 3.4 && now > this.goalT) { const g = this.bearing(); if (this.goTo(g.x, g.z)) this.goalT = now + 0.5; else this.goalT = now + 1; } else if (d > 30) { const p = this.M.place(7, 14, true); if (p) { this.x = this.px = p.x; this.z = this.pz = p.z; this.path = null; } } return; } super.think();
  }
  roam(dt) { const P = this.g.player, d = Math.hypot(P.x - this.x, P.z - this.z); this.M.pace, super.roam(dt); if (this.path) { const sp = clamp(d * 0.85, 1.5, this.T.speed * 1.2) * (P.speedK || 1); this.follow(dt, sp); if (Math.hypot(this.dvx, this.dvz) > 0.3) this.tyaw = Math.atan2(this.dvx, this.dvz); } else if (d < 0.9) { const k = 1.2 / Math.max(d, 0.2); this.dvx = (this.x - P.x) * k; this.dvz = (this.z - P.z) * k; } else if (!this.glance && Math.sin(this.t * 0.9 + this.seed) > 0.995) this.tyaw = P.yaw + Math.PI + rand(-1.6, 1.6); this.ch.aimT = 0.45; }
  hear(x, z, how) { if (this.state === 'fight') return; if (how === 'gun' || how === 'boom') return; this.glance = { x, z, t: 1.4 }; }
  // down, not out
  die(b, C, dmg) {
    if (this.wounded > 0 || (b.blast && dmg > 400)) return this.leave(b, C, dmg); this.hp = 1; this.wounded = 38; this.last = [b, C, dmg]; this.knock((b.dx || 0) * 2, 0.6, (b.dz || 0) * 2, C, 1e9); this.M.bark(this, 'hurt', 1); this.g.emit('note', 'CONTRACTOR DOWN'); this.item = this.g.use.add({ x: this.x, y: 0.4, z: this.z, r: 2.2, hold: 2, label: 'REVIVE CONTRACTOR', begin: () => this.g.audio.play('bandage', { g: 0.6 }), on: () => this.revive() });
  }
  leave(b, C, dmg) { this.wounded = 0; if (this.item) { this.g.use.remove(this.item); this.item = null; } this.down = 0; this.g.emit('note', 'CONTRACTOR LOST'); super.die(b, C, Math.min(dmg, 60)); }
  revive() { const v = this.vit; this.g.use.remove(this.item); this.item = null; this.wounded = 0; this.hp = this.max * 0.55; v.w.length = 0; v.dull = v.pain = 0; v.leg.fill(1); v.arm.fill(1); if (v.phys) v.lie = 0; else this.down = 0.05; this.know = null; this.state = 'hunt'; this.plan = null; this.g.later(1.4, () => this.alive && this.M.bark(this, 'thanks', 1)); }
  struck(b, C, dmg) { if (this.wounded > 0) return; super.struck(b, C, dmg * 0.7); }
  step(dt) {
    if (this.wounded > 0 && this.alive) { this.wounded -= dt; const p = this.ch.bone('Pelvis', V); this.x = this.px = p.x; this.z = this.pz = p.z; if (this.item) { this.item.x = p.x; this.item.z = p.z; } this.vit.step(dt); if (this.vit.phys) this.vit.body(dt); if (this.wounded <= 0) this.leave(...this.last); return; } if (this.alive && this.g.time - this.lastHit > 7 && this.hp < this.max) this.hp = Math.min(this.max, this.hp + dt * 7); super.step(dt);
  }
}
