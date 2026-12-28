// Everything that moves by itself near the viewer: drivers, people on foot, and trains on the open-air lines.
import { Net } from './net.js';
import { Traffic } from './traffic.js';
import { People } from './people.js';
import { CARS } from './cars.js';
import { BODIES } from './human.js';
const KINDS = Object.keys(CARS), DAY = [.22, .15, .12, .12, .18, .35, .7, .95, 1, .92, .88, .9, .94, .94, .96, 1, 1, 1, .95, .82, .68, .55, .42, .3, .22];
import { Wear } from './wear.js';
export class Life {
  constructor(W, idx, player) { this.W = W; this.idx = idx; this.player = player; this.t = 0; this.net = new Net(W); this.net.solid = (x, y) => { const t = W.tileAt(x, y); return !!t && !!t.d.b_np && player.roof(t, x - t.x, y - t.y, 1e9) > t.h(x - t.x + 128, y - t.y + 128) + 1.4; }; this.wear = W.wear = new Wear(W, this.net); this.traffic = new Traffic(this); this.people = new People(this); this.trains = []; W.life = this; this.tr = W.tracks.map((a, i) => { const n = a.length / 3, p = new Float32Array(a.length); for (let k = 0; k < a.length; k++) p[k] = a[k] / 10; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < n; k++) { x0 = Math.min(x0, p[k * 3]); x1 = Math.max(x1, p[k * 3]); y0 = Math.min(y0, p[k * 3 + 1]); y1 = Math.max(y1, p[k * 3 + 1]); } return { p, n, len: (n - 1) * 14, bb: [x0, y0, x1, y1], dir: i & 1 ? -1 : 1 }; }); }
  get cars() { return this.traffic.cars; } get ppl() { return this.people.all; }
  streets(t) { return this.net.streets(t); }
  heap() { return 0; }                                 // height of rubble lying here; the destruction engine fills this in
  solid(x, y, z) { const t = this.W.tileAt(x, y); return !!t && !!t.d.b_np && this.player.roof(t, x - t.x, y - t.y, 1e9) > z + 1.4; }
  seen(x, y) { const c = this.W.cam, f = this.W.fwd, dx = x - c[0], dy = y - c[1], l = Math.hypot(dx, dy) || 1, m = Math.hypot(f[0], f[1]); return m < .3 ? l < 150 : (dx * f[0] + dy * f[1]) / l / m > .45; }
  stopNear(c) { const t = this.W.tileAt(c.x, c.y); if (!t) return null; let b = null; for (const s of this.people.tile(t).bus) { const dx = s.x - c.x, dy = s.y - c.y, f = dx * c.hx + dy * c.hy, r = dx * c.hy - dy * c.hx; if (f > -3 && f < 45 && r > 0 && r < c.s.w * .75 + 3 && (!b || f < b[0] - c.q)) b = [c.q + f, s]; } return b; }
  refresh() {                                          // rebuild the network only when the set of nearby tiles changes
    const [cx, cy] = this.W.cam, r = 480; let k = '', T = []; for (const t of this.W.mid.values()) if (Math.abs(t.x - cx) < r + 128 && Math.abs(t.y - cy) < r + 128) { k += t.k + ';'; if (Math.abs(t.x - cx) < 270 && Math.abs(t.y - cy) < 270) T.push(t); } this.people.tiles = T; if (k !== this.nk) { this.nk = k; this.net.refresh(cx, cy, r); for (const c of this.traffic.cars) if (!c.cv && c.s && !c.me && !c.loose && !c.idle) this.traffic.plan(c); }
    // how lively each block is: shops, building height, width of the street
    const S = []; for (const s of this.net.segs) { if (!(s.ty === 1 && s.flat && s.w > 5 || s.ty === 5 || s.ty === 6 || s.ty === 7) || s.L < 18) continue; const m = this.net.at(s, s.L / 2); if (Math.hypot(m[0] - cx, m[1] - cy) > 125 + s.L / 2) continue; if (s.pop === undefined) { const t = this.W.tileAt(m[0], m[1]); let n = 0; if (t && t.sl) for (let q = 0; q < t.sl.length; q += 4) if (Math.hypot(t.sl[q] + t.x - m[0], t.sl[q + 1] + t.y - m[1]) < 45 + s.L * .3) n++; s.pop = s.ty === 5 ? 1 : s.ty === 1 ? Math.min(1, .2 + n * .045 + (s.w > 14 ? .12 : 0)) : .3; } S.push(s); } this.people.walkS = S; let tot = 0; for (const s of S) tot += s.L * s.pop; this.pw = tot; let cw = 0; for (const s of this.net.drive || []) cw += s.L * (s.ty === 1 ? Math.max(.55, s.tl * (s.w > 12 ? .85 : .5)) : s.tl * .9); this.cw = cw;
  }
  update(dt) {
    const W = this.W, M = W.models, [cx, cy, cz] = W.cam, alt = cz - W.gzc, on = W.q.life; this.t += dt; const [ox, oy] = W.po; for (let v = 0; v < BODIES.length; v++) for (const m of M['p' + v]) m.cnt = 0; M.train[0].cnt = 0; for (const k of KINDS) for (const m of M['m_' + k]) m.cnt = 0;
    this.nt = (this.nt || 0) - dt; if (this.nt <= 0) { this.nt = .5; this.refresh(); } this.wear.update(dt); const h = W.hour % 24, a = h | 0, act = DAY[a] + (DAY[a + 1] - DAY[a]) * (h - a), D = W.q.crowd ?? 1, list = this.list = []; const sub = Math.max(1, Math.ceil(dt / .05));
    if (on && alt < 420) { const want = Math.min(96, Math.round(this.cw / 115 * (.35 + .65 * act))) * D; for (let k = 0; k < sub; k++) this.traffic.update(dt / sub, want); this.traffic.draw(list); } else { const Q = this.traffic.cars; for (let k = Q.length - 1; k >= 0; k--) { const c = Q[k]; if (!c.own || c.dead) Q.splice(k, 1); else if (c.me) this.traffic.locate(c); } this.traffic.warm = 0; }
    if (on && alt < 110) { this.people.update(dt, Math.min(190, this.pw / 7.5 * act + 5) * D * (1 - .5 * W.wx.r)); this.people.draw(); } else { for (const p of this.people.all) this.people.leave(p); this.people.all.length = 0; this.people.warm = 0; } if (this.extra) this.extra(dt, list);
    this.trainsGo(cx, cy, alt, ox, oy, on, dt); for (const m of M.train) W.flush(m); for (let v = 0; v < BODIES.length; v++) for (const m of M['p' + v]) W.flush(m); for (const [k, q, x, y, z, yaw, c, lamps, pt, rl, spin, steer, sd = 0] of list) W.put(M['m_' + k][q], x - ox, y - oy, z, yaw, 1, 1 + Math.floor(sd * 255) * 1e-5, c, lamps, pt, rl, spin, steer); for (const k of KINDS) for (const m of M['m_' + k]) W.flush(m);
  }
  // Trains keep their own place and speed. They brake for broken track and for a stopped train ahead; a car caught over a gap goes down through it.
  trainsGo(cx, cy, alt, ox, oy, on, dt) {
    const W = this.W, M = W.models, D = W.D && W.D.on ? W.D : null, CAR = 18.7, N = 8; this.trains.length = 0; if (alt > 1600 || !on) return;
    for (let i = 0; i < this.tr.length; i++) {
      const t = this.tr[i], b = t.bb; if (cx < b[0] - 1500 || cx > b[2] + 1500 || cy < b[1] - 1500 || cy > b[3] + 1500) continue;
      const cuts = t.cut ? t.cut.map(e => t.dir < 0 ? t.len - e : e) : null; if (!t.T) { const n = Math.max(1, Math.floor(t.len / 1900)); t.T = []; for (let k = 0; k < n; k++) { let s = (W.t * 10.5 + k * t.len / n + i * 400) % t.len; if (cuts) for (const c of cuts) if (s > c - 45 && s < c + N * CAR + 20) s = c - 45; t.T.push({ s, v: 10.5, off: 0, stop: 0 }); } }
      for (const T of t.T) {
        let vm = T.stop ? 0 : 10.5, hard = T.stop; const see = d => { if (d < 0) { vm = 0; hard = 1; } else vm = Math.min(vm, Math.sqrt(2.4 * d)); };
        if (cuts) for (const c of cuts) if (c > T.s - N * CAR - 12 && c < T.s + 160) { if (c < T.s + 6) { vm = 0; hard = 1; } else see(c - T.s - 34); }
        for (const o of t.T) if (o !== T && o.s > T.s) { const d = o.s - N * CAR - T.s - 22; if (d < 90) see(Math.max(0, d)); }
        T.v += Math.max(-(hard ? 3.4 : 1.5) * dt, Math.min(.9 * dt, vm - T.v)); if (T.v < .02) T.v = 0; T.s += T.v * dt; if (T.s > t.len + N * CAR) { T.s = 0; T.off = 0; }
        for (let c = 0; c < N; c++) {
          let q = T.s - c * CAR; if (q < 10 || q > t.len - 10 || T.off >> c & 1) continue; if (t.dir < 0) q = t.len - q;
          const P = u => { const f = Math.max(0, Math.min(t.n - 1.001, u / 14)), a = f | 0, e = f - a, p = t.p, o = a * 3; return [p[o] + (p[o + 3] - p[o]) * e, p[o + 1] + (p[o + 4] - p[o + 1]) * e, p[o + 2] + (p[o + 5] - p[o + 2]) * e]; }, a = P(q - 6), e = P(q + 6), x = (a[0] + e[0]) / 2, y = (a[1] + e[1]) / 2, z = (a[2] + e[2]) / 2 + .2, r = Math.hypot(x - cx, y - cy); if (r > 1500) continue;
          const pt = Math.atan2(e[2] - a[2], 12) * t.dir, yaw = Math.atan2((e[1] - a[1]) * t.dir, (e[0] - a[0]) * t.dir); if (D && cuts && (D.void(x, y) || D.zones.length && D.zcut(x, y) < z - W.groundFar(x, y) - 1)) { T.off |= 1 << c; T.stop = 1; D.derail(x, y, z, yaw, T.v); continue; }
          this.trains.push([x, y, z, r, T, c, yaw]); W.put(M.train[0], x - ox, y - oy, z, yaw, 1, 1, [255, 255, 255], 255, pt);
        }
      }
    }
  }
}
