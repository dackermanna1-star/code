// Where the wheels run. Each street near the viewer gets a strip per lane that follows the road surface: two paths polished by tyres, oil dripped
// between them, rubber and drips where cars queue at a light. The lanes are the painted ones (Net); how worn each is, is a guess. Drawn by multiplying (wearFS).
import { QB } from './qb.js';
import { flatEnough } from './geom/ground.js';
const R = 190, S = 5;
export class Wear {
  constructor(W, net) { this.W = W; this.net = net; this.m = new Map(); this.q = new QB(600); this.t = 0; }
  // height of the road as it is drawn: flat between the corners of the grid the ground was cut to
  z(x, y) { const t = this.W.tileAt(x, y); if (!t) return null; const c = t.cell ||= flatEnough(t) < .07 ? 16 : 8, X = x - t.x + 128, Y = y - t.y + 128, i = Math.floor(X / c) * c, j = Math.floor(Y / c) * c, u = (X - i) / c, v = (Y - j) / c; return Math.max(t.h(X, Y), (t.h(i, j) * (1 - u) + t.h(i + c, j) * u) * (1 - v) + (t.h(i, j + c) * (1 - u) + t.h(i + c, j + c) * u) * v) + .007; }
  build(s) {
    const N = this.net, a0 = N.at(s, s.L / 2), ox = Math.round(a0[0]), oy = Math.round(a0[1]), z0 = Math.round(this.z(a0[0], a0[1]) ?? 0), Q = this.q.reset(z0); Q.flag = 256;
    for (const d of [1, -1]) { const F = d > 0 ? s.fw : s.bw; for (let l = 0; l < F.length; l++) {
      const o = F[l] * d, w = F.length > 1 ? Math.min(3.7, Math.abs(F[1] - F[0])) : Math.min(3.4, s.lw || 3.2), hw = Math.max(1.25, w / 2), e = d > 0 ? 1 : 0, ctl = s.ctl ? s.ctl[e] : 0, bar = s.bar ? s.bar[e] : 0, n = Math.max(1, Math.ceil(s.L / S)); let P = null;
      for (let k = 0; k <= n; k++) { const q = s.L * k / n, p = N.pos(s, d, q, o), hx = p[2], hy = p[3], left = s.L - bar - q, W = hw + .05, A = [p[0] - hy * W, p[1] + hx * W], B = [p[0] + hy * W, p[1] - hx * W], za = this.z(...A), zb = this.z(...B); if (za === null || zb === null) { P = null; continue; }
        const queue = ctl && left > -1 ? Math.max(0, 1 - left / 24) * (ctl === 1 ? 1 : .7) : 0, into = Math.min(q, s.L - q), end = Math.min(1, .12 + into / 14), C = [Math.round(queue * 255), Math.round(end * 255), Math.min(255, Math.round(hw / 4 * 255))], V = [[A[0] - ox, A[1] - oy, za, -W], [B[0] - ox, B[1] - oy, zb, W]], v = q % 60, v1 = P ? P.v + q - P.q : v;
        if (P) { const [a, b] = P.V; Q.v(0, a[0], a[1], a[2], 0, 0, 1, 1, a[3], P.v, 0, ...P.C); Q.v(1, b[0], b[1], b[2], 0, 0, 1, 1, b[3], P.v, 0, ...P.C); Q.v(2, V[1][0], V[1][1], V[1][2], 0, 0, 1, 1, W, v1, 0, ...C); Q.v(3, V[0][0], V[0][1], V[0][2], 0, 0, 1, 1, -W, v1, 0, ...C); Q.end(); }
        P = { V, C, q, v }; } } }
    const m = this.W.mesh(Q.view()); return { m, x: ox, y: oy, r: s.L / 2 + 6 };
  }
  update(dt) {                                           // at most one new street a frame
    if ((this.t -= dt) > 0) return; const [cx, cy] = this.W.cam, on = this.W.cam[2] - this.W.gzc < 90; let best = null, bd = R; const live = new Set();
    if (on) for (const s of this.net.drive || []) { if (!s.flat) continue; const p = s.p, a = p[0], b = p[p.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], u = Math.max(0, Math.min(1, ((cx - a[0]) * dx + (cy - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(a[0] + dx * u - cx, a[1] + dy * u - cy); if (d > R + (this.m.has(s) ? 40 : 0)) continue; live.add(s); if (!this.m.has(s) && d < bd) { bd = d; best = s; } }
    for (const [s, w] of this.m) if (!live.has(s)) { this.W.free(w.m); this.m.delete(s); } if (best) this.m.set(best, this.build(best)); else this.t = .4;
  }
}
