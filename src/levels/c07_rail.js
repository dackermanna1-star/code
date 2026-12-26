// The rail of the lost property office: a conveyor on which everybody's coats go round. It is a small network of tracks with switches; every hanger
// is a carrier that keeps its distance to the one in front, so where one has to wait the others close up behind it and bump softly together.
import { v3, quat, clamp, lerp, sat, smooth, damp, noise1, wrapPi } from '../math.js';
export const GAP = .38, MIN = .27, HOLD = .40, RUN = 2.0; // between hangers, closest, from the rail down to what she holds, metres a second
const ST = .1;
// a smooth line through points, measured in even steps
export function track(P) {
  const n = P.length, d = P.slice(1).map((p, i) => v3.len(v3.sub(p, P[i]))), m = P.map((p, i) => i === 0 ? v3.mul(v3.sub(P[1], p), 1 / d[0]) : i === n - 1 ? v3.mul(v3.sub(p, P[n - 2]), 1 / d[n - 2]) : v3.mul(v3.sub(P[i + 1], P[i - 1]), 1 / (d[i - 1] + d[i])));
  const fine = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < 40; j++) { const t = j / 40, a = t * t, b = a * t; fine.push([0, 1, 2].map(k => (2 * b - 3 * a + 1) * P[i][k] + (b - 2 * a + t) * d[i] * m[i][k] + (3 * a - 2 * b) * P[i + 1][k] + (b - a) * d[i] * m[i + 1][k])); } fine.push(P[n - 1]);
  const q = [fine[0]]; let acc = 0; for (let i = 1; i < fine.length; i++) { const a = fine[i - 1], b = fine[i], l = v3.len(v3.sub(b, a)); let s = ST - acc; while (s <= l) { q.push(v3.lerp(a, b, s / l)); s += ST; } acc = l - (s - ST); }
  const len = (q.length - 1) * ST; return { q, len, at(s) { const u = clamp(s / ST, 0, q.length - 1.001), i = Math.floor(u); return v3.lerp(q[i], q[i + 1], u - i); }, dir(s) { const i = clamp(Math.floor(s / ST), 0, q.length - 2); return v3.norm(v3.sub(q[Math.min(q.length - 1, i + 2)], q[Math.max(0, i - 1)])); } };
}
// def: {id: {pts, next: () => id, or null: out through the wall, hold: () => bool, spawn, fill}}, in the order in which they are worked: what lies downstream first.
// geos: shapes for the carriers, [0] is the empty bar she can take hold of; pick(i): which one hanger i has
export class Rail {
  constructor(L, def, geos, n, pick) {
    this.L = L; this.S = {}; this.order = []; for (const id in def) { const t = track(def[id].pts); this.S[id] = { ...def[id], ...t, id, list: [] }; this.order.push(id); }
    this.all = Array.from({ length: n }, (_, i) => { const k = pick(i); return { i, bar: k === 0, d: L.dyn(geos[k], [0, -60, 0], { hide: true }), seed: (i * 37 % 101) / 101 }; }); this.top = RUN; this.reset();
  }
  reset() { this.V = this.want = this.top; this.dV = 0; this.pool = this.all.slice(); for (const c of this.all) { c.seg = null; c.th = c.om = c.ro = c.rm = c.pu = c.pt = c.v = c.vs = 0; c.yw = null; c.d.hide = true; } for (const id of this.order) { const S = this.S[id]; S.list = []; S.barT = 0; if (S.fill) for (let s = S.len - .1; s > 0; s -= GAP) this.put(S, s); } }
  // the next hanger out of the store: every sixth one is empty
  take(S) { const want = S.barT <= 0, i = this.pool.findIndex(c => c.bar === want), c = this.pool.splice(i < 0 ? 0 : i, 1)[0]; if (c) S.barT = c.bar ? 5 : S.barT - 1; return c; }
  put(S, s) { const c = this.take(S); if (!c) return null; c.seg = S; c.s = s; c.v = c.vs = this.V; c.yw = null; S.list.push(c); return c; }
  step(h, g) {
    const v0 = this.V; this.V += clamp(this.want - this.V, -h * 2.6, h * 1.5); this.dV = (this.V - v0) / h; const dv = this.V * h;
    for (const id of this.order) { const S = this.S[id], N = S.next && S.next(), T = N && this.S[N], stop = S.hold && S.hold(); let lim = !S.next ? 1e9 : stop ? S.len - .02 : S.len + (T.list.length ? T.list[T.list.length - 1].s - MIN : 1e9);
      for (const c of S.list) { const s0 = c.s; c.s = Math.min(c.s + dv, Math.max(lim, c.s)); c.v = (c.s - s0) / h; lim = c.s - MIN; }
      while (S.list.length && S.list[0].s >= S.len && !stop) { const c = S.list.shift(); if (!T) { c.seg = null; c.d.hide = true; this.pool.push(c); } else { c.s -= S.len; c.seg = T; T.list.push(c); } }
      if (S.spawn) while (!S.list.length || S.list[S.list.length - 1].s >= GAP) { if (!this.put(S, S.list.length ? S.list[S.list.length - 1].s - GAP : 0)) break; } }
    this.swing(h, g);
  }
  // every hanger is a pendulum: it stays behind when the rail starts, runs on when it stops, leans out of a bend and turns into it late
  swing(h, g) {
    const P = g.player, L = this.L, X = g.cam ? (g.cam.at[0] + P.x) / 2 : P.x, me = this.mine, mp = me && me.w, walk = !me && P.st !== 'rope' && Math.abs(P.z || 0) < .4 ? [P.x - L.ox, P.y - L.oy + 1.36] : null;
    for (const c of this.all) { if (!c.seg) continue; const p = c.seg.at(c.s), near = Math.abs(p[0] + L.ox - X) < 25; c.d.hide = !near; c.w = p; if (!near) { c.th = c.om = c.ro = c.rm = 0; c.yw = null; continue; }
      const t = c.seg.dir(c.s), psi = Math.atan2(-t[2], t[0]); c.t = t; const v1 = damp(c.vs, c.v, 9, h), acc = (v1 - c.vs) / h; c.vs = v1; const turn = c.yw === null ? 0 : wrapPi(psi - (c.psi ?? psi)) / h; c.psi = psi; if (c.yw === null) c.yw = psi; c.tr = damp(c.tr || 0, turn, 6, h);
      const load = c === me ? 1 : 0, q = load && P.I ? P.I.x * Math.sign(t[0] || 1) * 1.1 : 0; c.om += (-17 * Math.sin(c.th) - (load ? 1.6 : 1.1) * c.om - acc * 1.05 + q + (load ? 0 : noise1(g.t * .8 + c.i * 7.3) * .35 * sat(this.V))) * h; c.th = clamp(c.th + c.om * h, -.7, .7); const out = clamp(-c.tr * c.vs * .16, -.42, .42); c.rm += ((out - c.ro) * 20 - 2.2 * c.rm) * h; c.ro += c.rm * h; c.yw += wrapPi(psi - c.yw) * (1 - Math.exp(-2.6 * h));
      // they part round her
      let pu = 0; if (mp && c !== me) { const d = v3.sub(p, mp), l = v3.dot(d, t), r = Math.hypot(d[0], d[1], d[2]); if (r < .85) pu = (l < 0 ? -1 : 1) * (1 - r / .85); } else if (walk && !c.bar && Math.abs(p[2]) < .4 && p[1] - 1.5 < walk[1] && p[1] > walk[1]) { const d = (p[0] - walk[0]) * (t[0] < 0 ? -1 : 1); if (Math.abs(d) < .5) pu = (d < 0 ? -1 : 1) * (1 - Math.abs(d) / .5) * 1.1; } /* and round her head when she walks below them */ c.pu = damp(c.pu, pu, 5, h);
      const a = [Math.sin(psi), 0, Math.cos(psi)], th = c.th + c.pu * .30, A = quat.mul(quat.axis(...a, th), quat.mul(quat.axis(Math.cos(psi), 0, -Math.sin(psi), c.ro), quat.y(c.yw + (c.bar ? Math.PI / 2 : .92 + (c.seed - .5) * .5)))); const o = c.pu * .24; c.d.set([p[0] + L.ox + t[0] * o, p[1] + L.oy + t[1] * o, p[2] + t[2] * o], A); }
  }
  // the bar of hanger c in the world, and how it moves
  bar(c) { const p = c.w, t = c.t || [1, 0, 0], h = Math.hypot(t[0], t[2]) || 1, u = t[0] / h, w = t[2] / h, s = Math.sin(c.th) * HOLD; return [p[0] + this.L.ox + u * s, p[1] + this.L.oy - HOLD * Math.cos(c.th), p[2] + w * s]; }
}
// What her hands can do with it: it answers like the last links of a hanging chain, so the way she catches, swings and lets go of a chain is the way she does it here.
export function ride(L, rail, o = {}) {
  const g = L.g, P = g.player, mk = () => ({ p: { x: 0, y: -99 }, v: { x: 0, y: 0 }, getPosition() { return this.p; }, getLinearVelocity() { return this.v; }, applyForce() { }, applyLinearImpulse() { } }), R = { x: -1e4, y: 0, links: [mk(), mk(), mk()], seg: .3, bar: .12, yaw: 0, snd: 'couple', off: true }; g.ropes.push(R); const Q = { on: false, t: 0, tuck: 0, low: 0, R };
  const place = c => { const b = rail.bar(c), v = c.vs, t = c.t || [1, 0, 0]; R.links[2].p = { x: b[0], y: b[1] }; R.links[1].p = { x: b[0] - Math.sin(c.th) * .3, y: b[1] + .3 }; R.links[0].p = { x: b[0] - Math.sin(c.th) * .6 * Math.sign(t[0] || 1), y: b[1] + .6 }; for (const l of R.links) l.v = { x: v * t[0], y: v * t[1] }; R.x = b[0]; R.y = b[1]; R.off = false; R.yaw = Math.atan2(-t[2], Math.abs(t[0]) + 1e-3) * Math.sign(t[0] || 1); return b; };
  Q.reset = () => { rail.mine = null; Q.on = false; Q.t = Q.tuck = Q.low = 0; P.tuck = 0; R.off = true; Q.cand = null; };
  Q.step = (h, I) => {
    if (P.rope === R && P.st === 'rope') { if (!rail.mine) { rail.mine = Q.cand; Q.t = 0; Q.cand.om += .9; } Q.on = true; Q.t += h; const c = rail.mine; if (!c.seg) { Q.on = false; return; } const b = place(c), z = b[2]; P.z = z * Math.exp(7 * h); if (Math.abs(z) > .5 || (o.keep && o.keep())) I.jumpP = 0; // over the back rooms she does not let go
      const want = I.crouch || I.y < -.5 ? 1 : 0; Q.tuck = want; P.tuck = want; Q.low = want ? Math.min(1, Q.low + h * 4) : Math.max(0, Q.low - h * 4); if (!g.camF) g.camF = Q.cf = cam => { cam.focus = Math.hypot(cam.eye[0] - P.x, cam.eye[1] - P.y - .8, cam.eye[2] - (P.z || 0)); }; return; }
    if (Q.on) { if (g.camF === Q.cf) g.camF = null; Q.on = false; rail.mine = null; P.tuck = 0; Q.low = 0; }
    let best = null, bd = 1.2; for (const c of rail.all) { if (!c.bar || !c.seg || c.d.hide || Math.abs(c.w[2]) > .35) continue; const b = rail.bar(c), d = Math.hypot(b[0] - P.x, b[1] - P.y - 1.42); if (d < bd) { bd = d; best = c; } } Q.cand = best; if (best) place(best); else R.off = true;
  };
  return Q;
}
