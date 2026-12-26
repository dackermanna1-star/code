// On hands and knees. Not a clip: opposite hand and knee go together, and whatever carries her stays where it was put until it is lifted.
// The hips ride on the knees, the back stays flat, and the head keeps under whatever is above her.
import { v3, quat, clamp, lerp, sat, smooth, damp, TAU, RAD, noise1 } from './math.js';
const S = ['L', 'R'], mm = s => s === 'L' ? 1 : -1, ID = [0, 0, 0, 1], u = v3.norm;
const LEN = .44, DUTY = .62, THIGH = .30, KNEE = .046; // metres a cycle, share of it on the ground, hip to knee, thickness of a knee
const LIMB = [['hand', 'L', 0], ['knee', 'R', -.05], ['hand', 'R', .5], ['knee', 'L', .45]], fr = x => x - Math.floor(x), ease = s => s * s * (3 - 2 * s);
export class Crawl {
  constructor() { this.L = LIMB.map(([k, s, o]) => ({ k, s, o, p: [0, 0, 0], a: [0, 0, 0], on: 1, t: 0, y: 0 })); this.ph = 0; this.t = 9; this.hy = .34; this.cl = 1; this.bk = 0; }
  // where a limb is when it is right under the joint that uses it
  at(P, l, fw, sd) { const o = l.k === 'hand' ? .165 : -.255, w = l.k === 'hand' ? .125 : .080; return [P.x + fw[0] * (o - this.bk) + sd[0] * mm(l.s) * w, 0, (P.z || 0) + fw[2] * (o - this.bk) + sd[2] * mm(l.s) * w]; }
  ground(g, P, x) { const h = g.groundAt(x, P.y + .38, P.y - .30); return h === null ? P.y : clamp(h, P.y - .22, P.y + .26); }
  pose(h, P, dt, fresh) {
    const g = h.g, f = P.face, fw = quat.rot(quat.y(h.yaw), [0, 0, 1]), sd = quat.rot(quat.y(h.yaw), [1, 0, 0]), v = (P.mv || 0) * f, sp = Math.abs(v), dir = v < 0 ? -1 : 1, r = h.r, p = h.p;
    if (fresh) { this.t = 0; this.bk = 0; this.ph = 0; this.lx = P.x; for (const l of this.L) { const c = fr(this.ph + l.o), a = this.at(P, l, fw, sd), k = c < DUTY ? (DUTY / 2 - c) * LEN : 0; l.p = [a[0] + fw[0] * k, 0, a[2] + fw[2] * k]; l.p[1] = l.y = this.ground(g, P, l.p[0]); l.on = 1; } } this.t += dt;
    { const c = [.02, .24, .46].map(o => { const q = P.ray(P.x + f * o, P.y + .30, P.x + f * o, P.y + 1.05); return q ? q.y - P.y : 1.05; }); this.cl = damp(this.cl, Math.min(...c), 9, dt); const w = P.ray(P.x, P.y + .42, P.x + f * .56, P.y + .42); this.bk = damp(this.bk, w ? clamp(.56 - Math.abs(w.x - P.x), 0, .30) : 0, 8, dt); } // room overhead, room ahead
    const dx = Math.abs(P.x - this.lx) > .5 ? 0 : (P.x - this.lx) * f - (P.gvx || 0) * dt * f; this.lx = P.x; const dp = Math.max(0, dx * dir) / LEN; this.ph += dp; const far = (1 - DUTY) * LEN, slow = 1 - smooth(.10, .40, sp);
    for (const l of this.L) { const a = this.at(P, l, fw, sd), c = fr(this.ph + l.o); l.a = a; if (l.on) { l.p[0] += (P.gvx || 0) * dt; const off = Math.hypot(l.p[0] - a[0], l.p[2] - a[2]); if ((c >= DUTY && sp > .06) || (off > .25 && !this.L.some(q => !q.on && q !== l && q.k === l.k))) { l.on = 0; l.t = 0; l.f = l.p.slice(); } }
      if (!l.on) { l.t = Math.min(1, l.t + dp / (1 - DUTY) + dt * (2.6 * slow + (Math.abs(h.dy || 0) > .3 ? 4 : 0))); const k = dir * (((1 - l.t) * far + DUTY * LEN / 2) * (1 - slow)), T = [a[0] + fw[0] * k, 0, a[2] + fw[2] * k], e = ease(l.t); T[1] = this.ground(g, P, T[0]); l.p = [lerp(l.f[0], T[0], e), lerp(l.f[1], T[1], smooth(.25, .8, l.t)) + Math.sin(Math.PI * Math.min(1, l.t * 1.06)) * (l.k === 'hand' ? .055 : .026), lerp(l.f[2], T[2], e)]; if (l.t >= 1) { l.on = 1; l.p[1] = T[1]; if (this.t > .1) { if (l.k === 'hand') { g.step('crouch', P.surf, .34); g.snd('scuff', { v: .22, surf: P.surf }); } else { g.snd('cloth', { v: .34 }); g.step('crouch', P.surf, .15); } } } } }
    const lo = sat((.80 - this.cl) / .14), am = 1 - .75 * slow, w = Math.cos(TAU * (this.ph - DUTY / 2)) * am, q = Math.cos(TAU * this.ph) * am, n = (a, b) => noise1(h.t * a + b), br = Math.sin(h.br * TAU * .32), P0 = lerp(81, 86, lo) + br * .8;
    // the hips hang between the knees that carry them
    { let y = 9; for (const l of this.L) if (l.k === 'knee' && l.on) y = Math.min(y, l.p[1] - P.y + KNEE + Math.sqrt(Math.max(.03, THIGH * THIGH - Math.min(.045, (l.p[0] - l.a[0]) ** 2 + (l.p[2] - l.a[2]) ** 2)))); if (y > 8) y = this.hy; this.hy = damp(this.hy, y - .004 - .012 * lo, 16, dt); }
    r.sample('Crouch_Idle', 0, p); for (const b of ['hips', 'spine1', 'spine2', 'chest', 'neck', 'head']) r.set(p, b, ID); p.h = [-.020 * w, this.hy - .778, -.255 - this.bk];
    h.add('hips', P0 - 6, 5 * q, -4.5 * w); h.add('spine1', 6, 2 * w, 3 * q); h.add('spine2', 5, 3 * w, 5 * q); h.add('chest', -2, 5 * w, 6 * q); // the back gives sideways, a little, with every reach
    h.add('neck', lerp(-30, -12, lo) + n(.5, 3) * 3, 0, -4 * q + n(.33, 7) * 7); h.add('head', lerp(-34, -20, lo) + n(.41, 1) * 3 - 1.5 * w * w, n(.27, 9) * 9, -3 * q);
    for (const s of S) { h.arm(s, 80, 8, 16); h.fist(s, 8); h.leg(s, 82, 3, 92, -42); }
  }
  // called with the bones standing in the world
  hold(h, P, dt) {
    const r = h.r, yq = quat.y(h.yaw), fw = quat.rot(yq, [0, 0, 1]), sd = quat.rot(yq, [1, 0, 0]), W = smooth(.02, .30, this.t), H = h.hands;
    for (const l of this.L) { const s = l.s, m = mm(s);
      if (l.k === 'hand') { const sw = l.on ? 0 : Math.sin(Math.PI * l.t); H.ask(s, [l.p[0], l.p[1] + .005, l.p[2]], u(v3.add(v3.add(fw, v3.mul(sd, m * .16)), [0, -.55 * sw, 0])), u(v3.add([0, -1, 0], v3.mul(fw, -.5 * sw))), { pole: v3.add(v3.mul(sd, m * .55), v3.mul(fw, -1)), k: 70, r: 15, curl: 5 + 22 * sw, w: 1 }); continue; }
      const it = r.ix['thigh' + s], is = r.ix['shin' + s], hip = r.gp[it], T = [l.p[0], l.p[1] + KNEE, l.p[2]], turn = (i, k, to) => { const c = u(v3.sub(r.gp[k], r.gp[i])), d = u(v3.sub(to, r.gp[i])); r.gq[i] = quat.norm(quat.mul(quat.slerp(ID, quat.between(c, d), W), r.gq[i])); r.sub(i); };
      turn(it, is, T); const sw = l.on ? 0 : Math.sin(Math.PI * l.t), kn = r.gp[is], back = v3.add(v3.mad(kn, fw, -.335), v3.mul(sd, -m * .012)); back[1] = this.ground(h.g, P, back[0]) + .062 + .022 * sw; turn(is, r.ix['foot' + s], back);
      const i = r.ix['foot' + s]; r.setG('foot' + s, quat.slerp(r.gq[i], quat.mul(yq, quat.x((158 + 6 * sw) * RAD)), W)); }
  }
}
