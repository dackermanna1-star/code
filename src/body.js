// What makes the body feel alive on top of the captured motion: weight that arrives late, wider swings, and hands that
// really rest on things. A hand asks for a point, the way the fingers lie and the way the palm faces; it travels there,
// stays there while the body moves behind it, and lets go again without a jump.
import { v3, quat, sat } from './math.js';
import { Spring } from './gait.js';
const S = ['L', 'R'];
// follows a goal and overshoots it a little
export class Loose {
  constructor(w = 15, z = .45) { this.x = 0; this.v = 0; this.w = w; this.z = z; }
  to(t, dt) { const n = Math.max(1, Math.ceil(dt / .009)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.w * this.w - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; }
}
// Average local rotation of some bones over a loop, so the swing around it can be widened.
export class Swing {
  constructor(rig, clips, names, bones) { this.r = rig; this.b = bones; this.m = {}; const p = rig.pose(); for (const n of names) { const t = clips.clips[n].t, o = this.m[n] = {}; for (let i = 0; i < 48; i++) { rig.sample(n, t * i / 48, p); for (const b of bones) { const q = rig.get(p, b), a = o[b] || (o[b] = [0, 0, 0, 0]), s = a[0] * q[0] + a[1] * q[1] + a[2] * q[2] + a[3] * q[3] < 0 ? -1 : 1; for (let j = 0; j < 4; j++) a[j] += q[j] * s; } } for (const b of bones) o[b] = quat.norm(o[b]); } }
  widen(p, w, k) { const r = this.r; for (const b of this.b) { const f = k(b); if (Math.abs(f - 1) < .01) continue; let m = null; for (const n in w) if (w[n] > 0) { const a = this.m[n][b]; if (!m) m = a.map(x => x * w[n]); else { const s = a[0] * m[0] + a[1] * m[1] + a[2] * m[2] + a[3] * m[3] < 0 ? -1 : 1; for (let j = 0; j < 4; j++) m[j] += a[j] * w[n] * s; } } m = quat.norm(m); let d = quat.mul(quat.inv(m), r.get(p, b)); if (d[3] < 0) d = d.map(x => -x); r.set(p, b, quat.norm(quat.mul(m, quat.slerp([0, 0, 0, 1], d, f)))); } }
}
const frame = (F, N) => { const X = v3.norm(F), Y = v3.norm(v3.sub(N, v3.mul(X, v3.dot(X, N)))); return quat.basis(X, Y, v3.cross(X, Y)); };
const H0 = { L: quat.inv(frame([.7071, -.7071, 0], [-.7071, -.7071, 0])), R: quat.inv(frame([-.7071, -.7071, 0], [.7071, -.7071, 0])) };
export class Hands {
  constructor(hero) { this.h = hero; this.H = {}; this.T = { L: null, R: null }; for (const s of S) this.H[s] = { w: new Spring(0, 14), p: [0, 0, 0], F: [1, 0, 0], N: [0, -1, 0], curl: 0, pole: [0, -1, 0], on: 0 }; }
  // p: where the middle of the palm goes, F: the way the fingers point, N: the way the palm faces, v: how fast the thing moves
  ask(s, p, F, N, o = {}) { this.T[s] = { p, F, N, w: 1, r: 13, k: 16, curl: 6, ...o }; }
  apply(dt) {
    const h = this.h, r = h.r, H = this.H; for (const s of S) { const a = H[s], T = this.T[s]; this.T[s] = null;
      if (T) { if (a.w.x < .03) { a.p = T.p.slice(); a.F = T.F; a.N = T.N; a.curl = T.curl; } else { const k = 1 - Math.exp(-T.k * dt); if (T.v) a.p = v3.mad(a.p, T.v, dt); { const d = v3.sub(T.p, a.p), l = v3.len(d), m = 6.5 * dt; a.p = v3.mad(a.p, d, l * k > m ? m / l : k); /* no hand moves faster than a hand */ } a.F = v3.norm(v3.lerp(a.F, T.F, k)); a.N = v3.norm(v3.lerp(a.N, T.N, k)); a.curl += (T.curl - a.curl) * k; } a.pole = T.pole; }
      const w = a.w.to(T ? T.w : 0, dt, T ? T.r : 9); a.on = T ? w : 0; if (w < .003) { if (!T) { a.w.x = Math.max(0, a.w.x); } continue; }
      const u = sat(w), sh = r.gp[r.ix['uarm' + s]], wr = v3.mad(v3.mad(a.p, a.F, -.058), a.N, -.020); let W = wr; { const d = v3.sub(wr, sh), l = v3.len(d); if (!T && l > .46) W = v3.mad(sh, d, .46 / l); }
      r.ik('uarm' + s, 'farm' + s, 'hand' + s, W, a.pole, u); h.fist(s, a.curl, u); const i = r.ix['hand' + s]; r.setG('hand' + s, quat.slerp(r.gq[i], quat.norm(quat.mul(frame(a.F, a.N), H0[s])), u * (T && T.turn !== undefined ? T.turn : 1))); }
  }
}
