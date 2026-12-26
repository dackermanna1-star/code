// What she can do after the hole. Things move when she asks. Nothing glows; it shows only in what it does to other things.
// Level 1: rooted to the spot, both hands, the movement keys move the thing. 2: one hand, she walks and it comes along. 3: no hands, and it stays where she leaves it. 4: anything. 5: herself.
import * as pl from '../vendor/planck.mjs';
import { clamp, damp, sat, noise1, lerp } from './math.js';
const V = (x, y) => new pl.Vec2(x, y);
export const LV = [null, { r: 4.8, m: 700, v: 2.5, up: 4.2 }, { r: 7, m: 3000, v: 3.6, up: 5.5 }, { r: 11, m: 2e4, v: 4.2, up: 8, stay: 1 }, { r: 15, m: 1e6, v: 5, up: 12, stay: 1 }, { r: 15, m: 1e6, v: 5, up: 12, stay: 1 }];
export class Power {
  constructor(g) { this.g = g; this.all = []; this.keys = []; this.lv = 0; this.k = 0; this.held = null; this.sel = null; this.T = [0, 0]; }
  // level by place, so that waking at any checkpoint gives her what she had there
  at(x) { let l = 0; for (const q of this.keys) if (x >= q.x && x < (q.x1 ?? 1e9)) l = q.lv; return l; }
  add(b, d, o, ch) { const e = { b, d, o: o === 1 || o === true ? {} : o, ch, tr: 0, hung: 0, m: b.getMass() || o.m || 200, kin: b.isKinematic() }; this.all.push(e); return e; }
  reset() { this.drop(0); for (const e of this.all) { e.hung = 0; e.tr = 0; if (e.b.isDynamic()) e.b.setGravityScale(1); } this.k = 0; this.sel = null; }
  pick() { const g = this.g, P = g.player, L = LV[this.lv]; let best = null, bd = 1e9; for (const e of this.all) { if (e.off || e.o.off || Math.abs(e.ch - g.ci) > 1 || e.m > L.m || (P.gr && P.gr.b === e.b)) continue; const p = e.b.getPosition(), dx = p.x - P.x, dy = p.y - (P.y + 1.1), hw = e.d.w / 2 || 0, D = Math.hypot(Math.max(0, Math.abs(dx) - hw), Math.max(0, Math.abs(dy) - (e.d.h / 2 || 0))); if (D > (e.o.r || L.r)) continue; const c = D + (dx * P.face < -.3 ? 2.2 : 0) + (e.o.pri ? -e.o.pri : 0); if (c < bd) { bd = c; best = e; } } return best; }
  grab() { const e = this.sel; if (!e) return false; const p = e.b.getPosition(), P = this.g.player; this.held = e; e.hung = 0; if (e.b.isStatic()) e.b.setDynamic(); this.T = [p.x, p.y + (e.o.kick ?? .18)]; this.off = [p.x - P.x, p.y - P.y]; this.a0 = e.b.getAngle(); this.t = 0; this.g.snd('stonegrind', { x: p.x, y: p.y, v: .5 }); this.g.fxBurst && this.g.fxBurst('dust', p.x, p.y - (e.d.h / 2 || .2), .8); e.o.on && e.o.on(this.g, e); return true; }
  drop(thr) { const e = this.held; if (!e) return; this.held = null; const stay = (LV[this.lv] || {}).stay || e.o.stay; if (e.kin) { if (!stay || e.o.fall) e.free = 1; e.b.setLinearVelocity(V(0, 0)); } else if (thr) { e.b.setGravityScale(1); e.b.setLinearVelocity(V(thr * (e.o.throw ?? 15), 3.4)); e.b.setAngularVelocity(-thr * 1.5); this.g.snd('whoosh', { x: e.b.getPosition().x, y: e.b.getPosition().y, v: .9 }); } else if (stay) { e.hung = 1; const p = e.b.getPosition(); e.hp = [p.x, p.y]; } else e.b.setGravityScale(1); e.o.off_ && e.o.off_(this.g, e); }
  // called once a tick, before the world moves
  step(h, I) {
    const g = this.g, P = g.player; this.lv = this.at(P.x); const L = LV[this.lv]; if (!L || P.dead) { if (this.held) this.drop(0); this.sel = null; this.k = damp(this.k, 0, 3, h); g.powK = this.k; return I; }
    const e = this.held, free = !g.cine || g.cine.pow; if (!e) { this.sel = free && (P.st === 'ground' || P.st === 'fly' || P.st === 'lift') ? this.pick() : null; if (this.lv >= 3 && I.grabP && this.sel && P.st === 'ground' && !P.nearUse()) this.grab(); } if (P.st === 'fly' && I.grabP && !e && this.sel) this.grab();
    for (const q of this.all) { if (Math.abs(q.ch - g.ci) > 1) continue; q.tr = damp(q.tr, q === this.held ? .55 : q === this.sel ? .30 : q.hung ? .16 : 0, 5, h); if (q.hung) { const p = q.b.getPosition(), s = .05 * Math.sin(g.t * .8 + p.x); q.b.setAwake(true); q.b.setGravityScale(0); q.b.setLinearVelocity(V(clamp((q.hp[0] - p.x) * 5, -3, 3), clamp((q.hp[1] + s - p.y) * 5, -3, 3))); q.b.setAngularVelocity(clamp(-(q.b.getAngle() - (q.o.a ?? 0)) * 3, -1, 1)); } else if (q.free) { const p = q.b.getPosition(), y0 = q.o.y0 ?? -1e9; if (p.y <= y0) { q.free = 0; q.b.setLinearVelocity(V(0, 0)); } else q.b.setLinearVelocity(V(0, -(q.o.fall || 3))); } }
    if (e) {
      this.t += h; const p = e.b.getPosition(), B = e.o.box, ox = e.ox ?? 0, oy = e.oy ?? 0; q: { if (!I.grab) { this.drop(0); break q; } if (this.lv >= 2 && I.jumpP && this.t > .25 && !e.kin && !e.o.nothrow) { this.drop(P.face); I = { ...I, jumpP: 0, jump: 0 }; g.carry = null; break q; }
        const ramp = sat(this.t / .5), v = (e.o.v || L.v) * ramp; if (this.lv === 1) { this.T[0] += I.x * v * h; this.T[1] += I.y * v * h; } else { this.T[0] = P.x + this.off[0]; this.off[1] = clamp(this.off[1] + I.y * v * h, -6, L.up); this.T[1] = Math.max(this.T[1], -1e9); this.T[1] = P.y + this.off[1] + .18; }
        const d = Math.hypot(this.T[0] - P.x, this.T[1] - P.y - 1), R = (e.o.r || L.r) + 2.5 + (e.d.w || 0) / 2; if (d > R) { this.T[0] = P.x + (this.T[0] - P.x) * R / d; this.T[1] = P.y + 1 + (this.T[1] - P.y - 1) * R / d; } if (B) { this.T[0] = clamp(this.T[0], B[0] + ox, B[1] + ox); this.T[1] = clamp(this.T[1], B[2] + oy, B[3] + oy); }
        // it must not run ahead of the thing itself, or it winds up against walls
        this.T[0] = clamp(this.T[0], p.x - .8, p.x + .8); this.T[1] = clamp(this.T[1], p.y - .8, p.y + .8); if (this.lv > 1 && Math.abs(P.x + this.off[0] - p.x) > 1.6) this.off[0] = p.x - P.x;
        const vm = v * 1.6 + 1, w = .035 * (1 + sat(e.m / 900)); e.b.setAwake(true); if (!e.kin) { e.b.setGravityScale(0); e.b.setAngularVelocity(clamp(-(e.b.getAngle() - (e.o.a ?? Math.round(this.a0 / (Math.PI / 2)) * Math.PI / 2)) * 4 + noise1(g.t * 1.7) * .15, -2, 2)); } e.b.setLinearVelocity(V(clamp((this.T[0] + noise1(g.t * 1.1) * w - p.x) * 7, -vm, vm), clamp((this.T[1] + noise1(g.t * 1.3 + 9) * w - p.y) * 7, -vm, vm))); if ((this.dt = (this.dt || 0) - h) < 0) { this.dt = .22; g.fxBurst && g.fxBurst('rise', p.x + noise1(g.t * 9) * (e.d.w || 1) * .5, p.y - (e.d.h || .5) / 2, .4); } if (e.o.move) e.o.move(g, e, p.x, p.y); }
    }
    this.k = damp(this.k, this.held ? 1 : this.all.some(q => q.hung && Math.abs(q.ch - g.ci) < 1) ? .35 : 0, 2.2, h); g.powK = this.k; return I;
  }
  // lamps near her sink while she does it
  dim(l, t) { if (this.k < .02 || l.pw === 0) return 1; const P = this.g.player, d = Math.hypot(l.p[0] - P.x, l.p[1] - P.y - 1, l.p[2] * .6), q = 1 - sat((d - 2) / 9); return q <= 0 ? 1 : 1 - this.k * q * (.55 + .25 * Math.max(0, noise1(t * 11 + l.p[0]))); }
}
