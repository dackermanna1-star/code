// The train. Each wagon is one (or a few) moving meshes; `Train` puts them on the line, lets them sway out of step, bends them round a curve and lets some of them go.
import { prop } from '../game.js';
import { v3, quat, mat4, lerp, sat, smooth, damp, clamp, noise1, rng, TAU, RAD } from '../math.js';
export const NOM = 12.5, BED = -1.51; // metres a second when nothing is the matter; the ground beside the rails, seen from the floor of a wagon
// where each wagon begins and ends, in the chapter's own metres, and the ways over them that are not flat
export const X = {
  w13: [-8, 9.7], w12: [10.5, 33.2], w11: [34.3, 58.4], w10: [59.4, 84.0], w9: [85.1, 109.5], w8: [110.4, 134.2], w7: [135.2, 155.6], w14: [156.5, 167.4], van: [168.3, 179.3], ten: [180.2, 190.7], loco: [190.7, 216.0],
  ceil: 2.45, roof: 2.95, chim: 211.6, load: [[13.05, 2.04], [15, 2.16], [18.2, 2.10], [21.5, 2.24], [25, 2.16], [28.4, 2.22], [31.25, 2.03]], coal: [[182.5, 1.78], [184.4, 2.02], [186.6, 1.92], [188.6, 1.98], [190.8, 1.58]],
};
export const at = (pts, x) => { let i = 0; while (i < pts.length - 2 && pts[i + 1][0] < x) i++; const [a, b] = [pts[i], pts[i + 1]]; return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0]), 0, 1)); };
export const B0 = { bev: 0 };

export class Train {
  constructor(L) { this.L = L; this.t = 0; this.s = 0; this.v = NOM; this.want = NOM; this.k = 0; this.kt = 0; this.jolt = 0; this.jt = 9; this.cars = []; this.hooks = []; this.on = undefined; this.A = (X.w9[0] + X.w9[1]) / 2; this.sag = (X.w9[1] - X.w9[0]) / 2; for (const id of ['w13', 'w12', 'w11', 'w10', 'w9', 'w8', 'w7', 'w14', 'van', 'ten', 'loco']) this.cars.push(this[id] = { id, x0: X[id][0], x1: X[id][1], cx: (X[id][0] + X[id][1]) / 2, ph: this.cars.length * 7.3 + 1, kids: [], lit: [], p: [0, 0, 0], q: [0, 0, 0, 1], back: ['w13', 'w12', 'w11', 'w10', 'w9', 'w8', 'w7', 'w14'].includes(id) }); }
  // a mesh that rides on a wagon. Drawn in the chapter's own metres, but round the middle of the wagon. o.f(kid, t): [x, y, z, quat, scale] for what moves on it
  art(car, fn, o = {}) { const c = this[car], own = o.geo || o.p || o.f, d = this.L.dyn(o.geo || (own ? fn : k => k.at([-c.cx, 0, 0], 0, fn)), [c.cx, 0, 0], { seed: o.seed || 5, noShadow: o.noShadow, em: o.em }); const kid = { d, c, f: o.f, if: o.if, p: o.p || [c.cx, 0, 0] }; if (own) kid.own = 1; c.kids.push(kid); return kid; }
  // a lamp that hangs on a wagon
  lamp(car, l, p, o = {}) { this[car].lit.push({ l, p: p || [l.p[0] - this.L.ox, l.p[1] - this.L.oy, l.p[2]], f: o.f }); return l; }
  // a point of the line, u metres along it from the middle of the wagon that counts: [x, z, heading]
  way(x) { const k = this.k, u = x - this.A; if (Math.abs(k) < 1e-5) return [x, 0, 0]; const a = clamp(k * u, -1.9, 1.9), o = (1 - Math.cos(k * this.sag)) / k; return [this.A + Math.sin(a) / k, -(1 - Math.cos(a)) / k + o, a]; }
  slack() { return .5 + .5 * Math.sin(this.t * 3.1); }
  show(v) { if (this.on === v) return; this.on = v; if (!v) { for (const c of this.cars) for (const q of c.kids) q.d.hide = true; for (const q of this.hooks) q.d.hide = true; } }
  step(h, S) {
    this.t += h; this.s += this.v * h; const t = this.t, w = this.v / NOM, L = this.L; if (this.jolt) { this.jt = 0; this.jk = this.jolt; this.jolt = 0; } this.jt += h;
    for (const c of this.cars) {
      const a = this.way(c.x0), b = this.way(c.x1), n = c.ph, hl = (c.x1 - c.x0) / 2, lag = this.jt - (this.cars.length - this.cars.indexOf(c)) * .05, jo = lag > 0 && lag < 3 ? this.jk * .10 * Math.exp(-lag * 3.2) * Math.sin(lag * 15) : 0;
      // rail joints: one bogie, then the other, a short knock each; and a slow lazy roll on top
      const jn = o => { const u = ((this.s + n * 1.7 + o) % 12) / 12; return Math.exp(-u * 16) * Math.cos(u * 46); }, dy = w * (.007 * (jn(hl * .7) + jn(-hl * .7)) + .004 * noise1(t * 6 + n)), pit = w * .0007 * (jn(hl * .7) - jn(-hl * .7)), dx = w * .035 * noise1(t * .55 + n) + (c.id === 'w14' && !S.free ? (this.slack() - .5) * .07 : 0) - jo, dz = w * .018 * Math.sin(t * 1.35 + n), roll = w * (.0052 * Math.sin(t * 1.9 + n) + .0035 * noise1(t * 1.1 + n * 3)), lost = c.back ? S.lost : 0;
      c.p = [(a[0] + b[0]) / 2 + dx - lost + L.ox, dy + L.oy, (a[1] + b[1]) / 2 + dz]; c.q = quat.mul(quat.mul(quat.y((a[2] + b[2]) / 2), quat.z(pit)), quat.x(roll)); c.off = lost > 200;
      for (const q of c.lit) q.l.p = this.to(c, q.f ? q.f(t) : q.p);
      for (const q of c.kids) { q.d.hide = c.off || (q.if ? !q.if(S) : false); if (q.d.hide) continue; if (!q.own && !q.f) { q.d.set(c.p, c.q); continue; } const r = q.f ? q.f(t, q) : null, l = r ? [r[0], r[1], r[2]] : q.p; q.d.set(this.to(c, l), r && r[3] ? quat.mul(c.q, r[3]) : c.q, r && r[4]); }
    }
    for (const q of this.hooks) { q.d.hide = q.gone() || q.a.off; if (q.d.hide) continue; const a = this.to(q.a, [q.a.x1 + .02, -.28, 0]), b = this.to(q.b, [q.b.x0 - .02, -.28, 0]), d = v3.sub(b, a), l = v3.len(d); q.d.set(v3.lerp(a, b, .5), quat.mul(quat.y(Math.atan2(-d[2], d[0])), quat.z(Math.atan2(d[1], Math.hypot(d[0], d[2])))), [l, 1, 1]); }
  }
  // from the chapter's metres on a wagon at rest to where that is now
  to(c, l) { return v3.add(c.p, quat.rot(c.q, [l[0] - c.cx, l[1], l[2]])); }
}
