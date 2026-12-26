// Where her weight is not on her feet: falling, hanging, hauling herself up, climbing rungs, moving things without touching them, floating.
// Nothing here is a pose that is held. The legs are pendulums, the hands close round what they hold, the feet push from points on the wall that stay where they are.
import { v3, quat, clamp, lerp, sat, smooth, damp, TAU, noise1 } from './math.js';
const S = ['L', 'R'], mm = s => s === 'L' ? 1 : -1, u = v3.norm;
// Two legs that hang from the hips: a hip and a knee each, a little different from one another, thrown about by the way the body is moved.
export class Dangle {
  constructor() { this.l = { L: { a: 0, b: 0, va: 0, vb: 0, w: 7.4, z: .20 }, R: { a: 0, b: 0, va: 0, vb: 0, w: 6.4, z: .17 } }; this.v = 0; this.ax = 0; this.on = 0; }
  // hip and knee in degrees, forward and bent are positive; v: speed along the way she faces
  to(rest, v, dt, face = 1) {
    if (!this.on) { this.v = this.on === 0 && this.v0 !== undefined ? this.v0 : v; this.ax = 0; for (const s of S) { const q = this.l[s]; q.a = rest[s][0]; q.b = rest[s][1]; q.va = q.vb = 0; } } this.on = 1; if (this.face !== face) { this.v = v; this.face = face; }
    const n = Math.max(1, Math.ceil(dt / .009)), h = dt / n; this.ax = damp(this.ax, clamp((v - this.v) / Math.max(dt, 1e-3), -34, 34), 26, dt); this.v = v;
    for (const s of S) { const q = this.l[s], w = q.w; for (let i = 0; i < n; i++) { const A = -w * w * (q.a - rest[s][0]) - 2 * q.z * w * q.va - this.ax * 52; q.va += A * h; q.a = clamp(q.a + q.va * h, -58, 96); q.vb += (-1.45 * w * w * 1.45 * (q.b - rest[s][1]) - 2 * .26 * w * 1.45 * q.vb + A * .42) * h; q.b += q.vb * h; if (q.b < 3) { q.b = 3; q.vb = Math.max(0, q.vb) + Math.abs(q.vb) * .2; } } } return this.l;
  }
  off(v) { this.on = 0; this.v0 = v; }
}
// ---------------------------------------------------------------- poses: called from Hero.update before the bones are placed
// a long way down: arms go round for a hold that is not there, legs run on nothing
export function falling(h, P, dt) {
  h.fallT = P.vy < -4.8 ? (h.fallT || 0) + dt : 0; const w = smooth(.20, .55, h.fallT); if (w <= 0) return; const t = h.t; h.fph = (h.fph ?? 1) + dt * (7.4 + 1.6 * noise1(t * 1.7)); const f = h.fph;
  h.bend((7 + 8 * Math.sin(f * .43)) * w); h.add('hips', 6 * Math.sin(f * .37 + 1) * w, 0, 7 * Math.sin(f * .46) * w); h.add('chest', 0, 12 * Math.sin(f * .5 + .7) * w, -6 * Math.sin(f * .46) * w); h.add('neck', 9 * w); h.add('head', 7 * w, 8 * noise1(t * 1.1) * w);
  for (const s of S) { const L = s === 'L', A = f * (L ? 1 : .93) + (L ? 0 : 2.5), B = f * .86 + (L ? 0 : Math.PI); h.arm(s, 82 + 66 * Math.sin(A), 54 + 30 * Math.cos(A + .5), 30 + 22 * Math.sin(A + 1.3), w); h.leg(s, 30 + 36 * Math.sin(B), 7 + 4 * Math.sin(f * .6 + mm(s)), 52 + 34 * Math.cos(B + .35), -14 + 12 * Math.sin(B), w * .92); }
}
export function hanging(h, P, dt, r) {
  const t = h.t, k = P.stT, q = h.dang.to({ L: [12 + noise1(t * .9) * 7, 26 + noise1(t * .7 + 4) * 9], R: [0 + noise1(t * .8 + 9) * 7, 40 + noise1(t * .6 + 2) * 9] }, h.vf, dt, P.face), a = (q.L.a + q.R.a) * .5 - 6;
  h.add('hips', -a * .30, 0, noise1(t * .7) * 3); h.leg('L', q.L.a - a * .1, 4, q.L.b, -22); h.leg('R', q.R.a - a * .1, 3, q.R.b, -26); for (const s of S) { h.arm(s, 172, 9, 10); h.add('clav' + s, 0, 0, mm(s) * 15 * smooth(0, .18, k)); } h.bend(3 + a * .10); h.add('neck', -21); h.add('head', -6); h.p.h[1] += .13 - .05 * Math.exp(-k * 9) * Math.cos(k * 21); void r;
}
// up over a high edge. u 0..1. Pull with the feet walking on the wall, fold over the edge, one leg up, press, stand
export function hauling(h, P, c, U, dt) {
  const pull = smooth(.10, .50, U), over = smooth(.36, .60, U), sit = smooth(.60, .84, U), up = smooth(.82, 1, U), ld = mm(c.lead || 'L'), q = h.dang.to({ L: [16, 40], R: [4, 48] }, h.vf, dt, P.face);
  h.bend(lerp(lerp(2, 44, over), 26, sit) * (1 - .72 * up)); h.add('hips', 16 * over * (1 - sit) + 8 * sit * (1 - up), 0, ld * -6 * pull * (1 - sit)); h.add('chest', 0, ld * (11 * Math.sin(pull * Math.PI) - 7 * over * (1 - sit)), ld * 5 * Math.sin(pull * Math.PI)); h.add('neck', lerp(-24, -20, over) * (1 - .6 * up)); h.add('head', -8 * (1 - up));
  h.leg('L', lerp(q.L.a, 66, sit) * (1 - .5 * up), 6, lerp(q.L.b, 92, sit) * (1 - .55 * up), -8); h.leg('R', lerp(q.R.a, 58, sit) * (1 - .5 * up), 5, lerp(q.R.b, 88, sit) * (1 - .55 * up), -8); for (const s of S) { h.arm(s, lerp(172, 30, over), 14, lerp(12, 62, pull) * (1 - .5 * up)); h.add('clav' + s, 0, 0, mm(s) * lerp(15, 9, over) * (1 - up)); } h.p.h[1] += (c.fromHang ? .13 : .06) * (1 - pull);
}
export function rungs(h, P, dt) {
  const t = h.t, c = (P.ly - P.lad.y0) / .6 * TAU, a = Math.sin(c), b = -a, v = P.lv || 0, go = h.lgo = damp(h.lgo || 0, sat(Math.abs(v) / .8), 7, dt), dn = h.ldn = damp(h.ldn || 0, v < -.2 ? 1 : 0, 5, dt), p = h.p; p.h = [p.h[0] * .3 + a * .034, -.045 + Math.cos(c * 2) * .016 * go, p.h[2] * .3 + .012 - .02 * Math.abs(a) * go];
  h.bend(4 + 3 * go * Math.abs(a)); h.add('hips', 0, a * 7, a * 5); h.add('chest', 0, -a * 11, -a * 6); h.add('neck', lerp(-22, 12, dn), a * 5); h.add('head', lerp(-6, 16, dn), noise1(t * .5) * 8 * (1 - go));
  h.leg('L', 62 + 26 * a, 12, 82 + 24 * a, 6); h.leg('R', 62 + 26 * b, 12, 82 + 24 * b, 6); h.arm('L', 138 + 20 * b, 8, 50 - 24 * b); h.arm('R', 138 + 20 * a, 8, 50 - 24 * a); h.add('clavL', 0, 0, 7 + 7 * b); h.add('clavR', 0, 0, -7 - 7 * a);
}
export function onRope(h, P, dt, tuck) {
  const t = h.t, b = P.rope && P.rope.bar ? 1 : 0, n = (a, k, m) => noise1(t * a + k) * m, q = h.dang.to(b ? { L: [15 + n(.8, 1, 6), 28 + n(.7, 5, 8)], R: [3 + n(.9, 3, 6), 38 + n(.6, 8, 8)] } : { L: [58, 78], R: [44, 88] }, h.vf * (b ? .8 : .35), dt, P.face), a = b ? (q.L.a + q.R.a) * .5 - 9 : 0;
  h.bend(lerp(b ? 3 + a * .12 : 10, 26, tuck)); h.add('hips', -a * .28 * (1 - tuck), 0, n(.6, 2, 3)); h.leg('L', lerp(q.L.a, 122, tuck), 3, lerp(q.L.b, 138, tuck), -16 - 8 * b); h.leg('R', lerp(q.R.a, 112, tuck), -1, lerp(q.R.b, 134, tuck), -18 - 8 * b); h.arm('L', 158, 2, 44); h.arm('R', 168, 0, 24); for (const s of S) h.add('clav' + s, 0, 0, mm(s) * 12); h.add('neck', lerp(-12 + a * .1, 8, tuck)); h.add('head', 0, n(.4, 7, 9));
}
// she takes hold of something with nothing but the will to. One hand out, the other close and low, a foot behind her, and it shakes her
export function willing(h, P, w, q, dt) {
  const b = w ? w.b.getPosition() : null, v = w ? w.b.getLinearVelocity() : null, m = w ? sat(w.b.getMass() / 260) : h.wm || 0, t = h.t, y = b ? clamp((b.y - P.y - 1.1) / 3, -.4, 1) : 0; h.wm = m; const U = h.wy = damp(h.wy || 0, y, 5, dt), px = h.wx = damp(h.wx || 0, v ? clamp(v.x * P.face * 5, -11, 11) : 0, 4, dt), pyv = h.wv = damp(h.wv || 0, v ? clamp(v.y * 5, -9, 10) : 0, 4, dt), ld = P.face > 0 ? 'R' : 'L', d = mm(ld), sh = (noise1(t * 14) * .7 + noise1(t * 23 + 5) * .4) * q * (.5 + 1.3 * m), p = h.p;
  h.bend((-4 + 7 * m * (1 - U) - 9 * U + px * .9 - pyv * .6) * q + sh); h.add('hips', -3 * q, -d * 13 * q, d * 2.5 * q); h.add('chest', -5 * U * q, d * 21 * q, -d * 5 * q); h.add('neck', (6 - 12 * U) * q, -d * 5 * q, d * 5 * q); h.add('head', (9 - 16 * U) * q + sh * .6, 0, d * 6 * q);
  h.add('thigh' + ld, -15 * q, 0, mm(ld) * 3 * q); h.add('shin' + ld, 13 * q); const o = ld === 'L' ? 'R' : 'L'; h.add('thigh' + o, 13 * q, 0, mm(o) * 5 * q); h.add('shin' + o, 10 * q); p.h[1] -= (.045 + .035 * m) * q; p.h[2] -= (.035 - .01 * px * .2) * q;
  h.add('clav' + ld, 0, -d * 6 * q, d * 10 * q); h.arm(ld, 72 + 40 * U, 12, 16, q); h.arm(o, 26 + 26 * U, 26, 74 - 16 * m, q);
}
export function floating(h, P, q, dt) {
  const t = h.t, n = (a, k) => noise1(t * a + k), vx = P.vx * P.face, l = h.fl = damp(h.fl || 0, clamp(vx / 3.6, -.4, 1), 2.6, dt), c = h.fc = damp(h.fc || 0, clamp(P.vy / 3.2, -1, 1), 2.2, dt), dn = Math.max(0, -c), up = Math.max(0, c), D = h.dang.to({ L: [lerp(24, -4, l) - 12 * up + n(.33, 5) * 7, lerp(50, 24, l) - 16 * up + n(.37, 7) * 9], R: [lerp(2, -15, l) - 6 * up + n(.3, 2) * 6, lerp(14, 12, l) + 10 * dn + n(.35, 1) * 7] }, vx * .55, dt, P.face), p = h.p;
  h.bend((13 * l - 11 * up + 7 * dn) * q + n(.3, 3) * 4); h.add('hips', (27 * l - 5 * c) * q + n(.25, 8) * 3, n(.19, 4) * 6, n(.21, 1) * 6 * q); h.add('chest', 0, n(.17, 6) * 7, n(.23, 9) * 4); h.leg('L', D.L.a, 5 + n(.2, 3) * 3, D.L.b, -34, q); h.leg('R', D.R.a, 4 + n(.24, 8) * 3, D.R.b, -40, q);
  for (const s of S) { const m = mm(s), k = m * 4; h.arm(s, -8 - 30 * l + 20 * dn + n(.31, k) * 12, 30 + 26 * up + 14 * dn - 8 * l + n(.27, k + 9) * 9, 20 + n(.29, k + 3) * 12, q, 10); h.fist(s, 8 + 10 * n(.4, k), q); } h.add('neck', (-9 - 11 * up + 8 * dn - 9 * l) * q); h.add('head', (-9 - 10 * up + 6 * dn - 8 * l) * q, n(.22, 2) * 8, n(.18, 5) * 6); p.h[1] += Math.sin(t * .9) * .012 * q;
}
// ---------------------------------------------------------------- feet and hands on the thing itself: called when the bones stand in the world
const bez = (a, b, c, k) => { const m = 1 - k; return [0, 1, 2].map(i => m * m * a[i] + 2 * m * k * b[i] + k * k * c[i]); };
export function wallFeet(h, P, c, w, U, q, fw) {
  const r = h.r, G = h.gait, f = P.face, sd = quat.rot(q, [1, 0, 0]), z = P.z || 0; if (c.wall === undefined) { const at = y => { const k = P.ray(w.x - f * .34, w.y - y, w.x + f * .22, w.y - y); return k ? k.x : null; }; c.wall = [at(1.05), at(.86)]; c.lead = h.lead || 'L'; }
  for (const s of S) { const ld = s === c.lead, i = r.ix['foot' + s], X = c.wall[ld ? 0 : 1], y0 = w.y - (ld ? 1.05 : .86), a = r.gp[i].slice(), side = v3.mul(sd, mm(s) * .085), [t0, t1, t2, t3] = ld ? [.08, .22, .34, .66] : [.24, .38, .54, .90], on = X === null ? 0 : smooth(t0, t1, U) * (1 - smooth(t2, t2 + .05, U)), A = X === null ? a : [X - f * .118, y0, z + side[2]], top = [w.x + f * (ld ? .19 : .10), w.y + G.ah, z + side[2] * .9], k = smooth(t2, t3, U);
    let T = v3.lerp(a, A, on), th = -.85 * on; if (k > 0) { const from = X === null ? [Math.min((a[0] - w.x) * f, -.12) * f + w.x, Math.min(a[1], w.y - .2), a[2]] : A; T = bez(from, [w.x - f * .16, w.y + .20, z + side[2] * 5.2], top, k); /* between her and the wall there is no room for a knee: the leg goes round the outside */ if (X === null) T = v3.lerp(a, T, smooth(0, .4, k)); th = lerp(-.85, 0, smooth(.4, 1, k)) + .75 * Math.sin(k * Math.PI) * (ld ? .5 : 1); }
    if (on <= 0 && k <= 0) { if ((a[0] - (w.x - f * .12)) * f <= 0) continue; T = [w.x - f * .12, a[1], a[2]]; } const hip = r.gp[r.ix['thigh' + s]], d = v3.sub(T, hip), l = v3.len(d), lo = .36; if (l < lo) T = v3.mad(hip, d, (lo * .5 + l * l * .5 / lo) / Math.max(l, .01)); // the pelvis is never sat on its own heel
    r.ik('thigh' + s, 'shin' + s, 'foot' + s, T, v3.add(v3.mul(fw, .8), v3.add([0, .35, 0], v3.mul(sd, mm(s) * .55 * smooth(.1, .5, k)))), 1); const W = Math.max(on, smooth(0, .25, k)); if (W > 0) r.setG('foot' + s, quat.slerp(r.gq[i], quat.mul(quat.y(h.yaw), quat.x(th)), W)); }
}
// hands on the edge: palms down, fingers over it; the leading one goes further in when there is weight to press with
export function edgeHands(h, P, w, U, fw, sd, dt) {
  const f = P.face, z = P.z || 0, H = h.hands, c = P.cl, press = U === null ? 0 : smooth(.36, .60, U); if (U !== null && U > .80) return; const v = P.st === 'hang' ? P.hg.L.b : c.L.b, V = v.getLinearVelocityFromWorldPoint(w);
  for (const s of S) { const m = mm(s), ld = U !== null && s === c.lead, x = .048 + (ld ? .13 * smooth(.42, .56, U) : .02 * press), lift = ld ? .05 * Math.sin(smooth(.42, .56, U) * Math.PI) : 0; H.ask(s, v3.add([w.x + f * x, w.y + .016 + lift, z], v3.mul(sd, m * (.15 + .03 * press))), u([f, -.10 + .10 * press, 0]), [0, -1, 0], { pole: u(v3.add(v3.add(v3.mul(sd, m * (.55 + .4 * press)), v3.mul(fw, -.25 - .55 * press)), [0, lerp(-1, .35, press), 0])), curl: lerp(38, 8, press), r: 26, k: 30, v: [V.x, V.y, 0] }); }
}
export function rungHands(h, P, l, lim, fw, sd) { for (const [i, s] of S.entries()) { const m = mm(s), [hy, ho] = lim(i); h.hands.ask(s, [l.x - l.side * (.012 + ho * .075), Math.min(hy + 1.42, l.y1 - .03) + .012, (l.z || 0) + m * .13], u([l.side * .25, 1, 0]), u([l.side, -.2, 0]), { pole: v3.add(v3.mul(sd, m * .8), [0, -.8, 0]), curl: 82 - 50 * ho, r: 17, k: 26 }); } }
export function mindHands(h, P, held, fw, sd, st) {
  const f = P.face, b = held.b.getPosition(), t = h.t, m = h.wm || 0, ld = f > 0 ? 'R' : 'L', big = st === 'lift', D = u([b.x - P.x, b.y - (P.y + 1.14), .10]), sh = (k, a) => noise1(t * 15 + k) * a * (.5 + 1.4 * m), sr = h.r.gp[h.r.ix['uarm' + ld]];
  { const k = [sh(1, .007), sh(4, .009), sh(7, .005)], T = v3.add(v3.mad(sr, D, .47), k); h.hands.ask(ld, T, u(v3.add([0, .95, 0], v3.mul(D, -.35 * D[1] + .30))), u(D), { pole: v3.add(v3.mul(sd, mm(ld) * .55), [0, -1, 0]), curl: -7 + 9 * noise1(t * 2.1), k: 9, r: 9, v: [P.vx || P.mv, 0, 0] }); }
  if (big) { const o = ld === 'L' ? 'R' : 'L', so = h.r.gp[h.r.ix['uarm' + o]], k = [sh(11, .008), sh(14, .010), 0], T = v3.add(v3.add(v3.add(so, v3.mul(D, .25 + .10 * m)), v3.add(v3.mul(sd, mm(o) * .09), [0, -.22 + .12 * m, 0])), k); h.hands.ask(o, T, u(v3.add(v3.mul(D, .75), [0, .55, 0])), u(v3.add(v3.mul(D, .65), [0, .45, 0])), { pole: v3.add(v3.mul(sd, mm(o) * .7), v3.add(v3.mul(fw, -.7), [0, -.5, 0])), curl: 16 + 10 * noise1(t * 1.7 + 4), k: 8, r: 8, v: [P.vx || P.mv, 0, 0] }); }
}
