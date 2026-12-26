// Foot planner. Each foot is either planted (fixed in the world) or swinging along a path measured from the capture data,
// so nothing slides by construction. Changes of plan never pop: the old position and velocity decay into the new path.
import { v3, quat, clamp, lerp, sat, smooth, damp, TAU, wrapPi } from './math.js';
const wrap = x => x - Math.round(x), S = ['L', 'R'];
export const GAITS = ['Walk_Slow', 'Walk', 'Jog_Fwd', 'Sprint', 'Walk_Back', 'Crouch_Fwd', 'Crouch_Jog', 'Walk_Tired', 'Walk_Limp', 'Walk_Feel', 'Push', 'Jog_Wild', 'Sprint_Wild', 'Crouch_Low']; const RUN = { Jog_Fwd: 1, Sprint: 1, Jog_Wild: 1, Sprint_Wild: 1 };
// critically damped follow, exact for any dt
export class Spring { constructor(x = 0, w = 12) { this.x = x; this.v = 0; this.w = w; } to(t, dt, w = this.w, vt = 0) { const d = this.x - t + vt * dt, e = Math.exp(-w * dt), v = this.v - vt, b = (v + w * d) * dt; this.v = vt + (v - w * b) * e; this.x = t + (d + b) * e; return this.x; } }
// periodic curve kept as a few harmonics: smooth to every order
class Curve {
  constructor(a, k = 7) { const n = a.length; this.c = [a.reduce((x, y) => x + y, 0) / n]; this.k = k; for (let h = 1; h <= k; h++) { let c = 0, s = 0; for (let i = 0; i < n; i++) { c += a[i] * Math.cos(TAU * h * i / n); s += a[i] * Math.sin(TAU * h * i / n); } const f = 2 / n * (h > k - 2 ? .5 : 1); this.c.push(c * f, s * f); } }
  at(p) { let r = this.c[0]; const w = TAU * p; for (let h = 1; h <= this.k; h++) r += this.c[h * 2 - 1] * Math.cos(w * h) + this.c[h * 2] * Math.sin(w * h); return r; }
}
// loops are stored at 30 Hz: rebuild them from harmonics on a finer grid so joints move in curves, not in straight segments
export function smoothLoop(c, nb, k = 8, N = 97) {
  if (c.sm) return; const n = c.n - 1, q = new Int16Array(N * nb * 4), h = new Float32Array(N * 3); const fit = (get, put) => { const cv = new Curve(Array.from({ length: n }, (_, i) => get(i)), Math.min(k, Math.floor(n / 2) - 1)); for (let i = 0; i < N; i++) put(i, cv.at(i / (N - 1))); };
  for (let b = 0; b < nb; b++) { const sg = [1]; for (let i = 1; i < n; i++) { let d = 0; for (let j = 0; j < 4; j++) d += c.q[(i * nb + b) * 4 + j] * c.q[((i - 1) * nb + b) * 4 + j]; sg.push(d < 0 ? -sg[i - 1] : sg[i - 1]); } const t = [0, 1, 2, 3].map(j => { const o = new Float32Array(N); fit(i => sg[i] * c.q[(i * nb + b) * 4 + j] / 32767, (i, v) => { o[i] = v; }); return o; }); for (let i = 0; i < N; i++) { const l = 32767 / (Math.hypot(t[0][i], t[1][i], t[2][i], t[3][i]) || 1); for (let j = 0; j < 4; j++) q[(i * nb + b) * 4 + j] = Math.round(t[j][i] * l); } }
  for (let j = 0; j < 3; j++) fit(i => c.h[i * 3 + j], (i, v) => { h[i * 3 + j] = v; }); c.q = q; c.h = h; c.n = N; c.sm = 1;
}
export class Gait {
  constructor(r, clips) {
    this.r = r; const nb = clips.bones.length; for (const n of [...GAITS, 'Swim_Fwd', 'Swim_Idle']) if (clips.clips[n]) smoothLoop(clips.clips[n], nb, 9);
    this.toe = r.off[r.ix.toeL].slice(); this.toe[0] = 0; this.heel = [0, -.075, -.045]; this.ah = .078; this.th = .026; this.leg = v3.len(r.off[r.ix.shinL]) + v3.len(r.off[r.ix.footL]);
    this.c = {}; for (const n of GAITS) if (clips.clips[n]) this.c[n] = this.study(n, clips.clips[n]);
    this.f = {}; for (const s of S) this.f[s] = { p: null, v: [0, 0, 0], on: true, A: [0, 0], e: [0, 0, 0], ev: [0, 0, 0], g: 0, th: 0, sw: 0, yaw: 0, q: null }; this.ph = 0; this.mode = 'stand'; this.t = 0; this.hip = new Spring(0, 15); this.dip = 0; this.dipv = 0; this.w = { Walk: 1 };
  }
  // where the ankles go, relative to the ground point under the hips, over one full stride
  study(n, clip) {
    const r = this.r, N = 96, p = r.pose(), P = { L: [], R: [] }; let hy = 0; for (let i = 0; i < N; i++) { r.sample(n, clip.t * i / N, p); hy += p.h[1]; r.fk(p, { p: [0, 0, 0], q: [0, 0, 0, 1], s: 1 }); for (const s of S) { const a = r.gp[r.ix['foot' + s]], b = r.gp[r.ix['toe' + s]], q = r.gq[r.ix['foot' + s]], f = quat.rot(q, [0, 0, 1]), he = v3.add(a, quat.rot(q, this.heel)); P[s].push({ a, lo: Math.min(he[1], b[1] - this.th), th: Math.atan2(-f[1], Math.hypot(f[0], f[2])), z: b[2] }); } }
    const all = [...P.L, ...P.R].map(o => o.lo).sort((x, y) => x - y), floor = all[Math.floor(N * .1)], thr = RUN[n] ? .040 : .030; const ct = {};
    for (const s of S) { const on = P[s].map((o, i) => o.lo - floor < thr && P[s][(i + 1) % N].z - P[s][(i + N - 1) % N].z < .002); let best = [0, 0]; for (let i = 0; i < N; i++) { if (on[(i + N - 1) % N]) continue; let k = 0; while (k < N && on[(i + k) % N]) k++; if (k > best[1]) best = [i, k]; } ct[s] = { mid: (best[0] + best[1] / 2) / N, d: best[1] / N }; }
    // left and right are averaged half a stride apart, so she cannot limp
    const m = ct.L.mid, lag = wrap(ct.R.mid - m - .5), g = (s, f) => new Curve(Array.from({ length: N }, (_, i) => { const at = (o, x) => { const u = ((x % 1) + 1) % 1 * N, a = Math.floor(u), w = u - a; return f(P[o][a % N], o) * (1 - w) + f(P[o][(a + 1) % N], o) * w; }; return .5 * (at('L', i / N + m) + at('R', i / N + m + .5 + lag)); }), 7);
    const X = g(0, o => o.a[2]), Y = g(0, o => o.a[1] - floor), Z = g(0, (o, s) => o.a[0] * (s === 'L' ? 1 : -1)), T = g(0, o => o.th), d = (ct.L.d + ct.R.d) / 2; const u = d * .28, str = Math.abs((X.at(-u) - X.at(u)) / (2 * u)); return { X, Y, Z, T, hy: hy / N, d: { Jog_Fwd: .30, Sprint: .26, Jog_Wild: .29, Sprint_Wild: .25, Push: .62, Walk: .60 }[n] || Math.max(d, .61), dm: d, m, floor, str, xc: X.c[0], t: clip.t };
  }
  mix(k) { let v = 0, w = 0; for (const n in this.w) if (this.w[n] > 0) { const c = this.c[n]; v += this.w[n] * (typeof c[k] === 'number' ? c[k] : 0); w += this.w[n]; } return v / (w || 1); }
  cur(k, p) { let v = 0, w = 0; for (const n in this.w) if (this.w[n] > 0) { v += this.w[n] * this.c[n][k].at(p); w += this.w[n]; } return v / (w || 1); }
  // ankle height when the lowest part of a foot pitched by th touches the ground
  lift(th) { return th > 0 ? this.ah + this.toe[1] - this.toe[1] * Math.cos(th) + this.toe[2] * Math.sin(th) : -this.heel[1] * Math.cos(th) - this.heel[2] * Math.sin(-th); }
  // ankle of a planted foot rolling over heel, sole and ball. A: where the ankle sits when the foot is flat
  roll(A, g, yq, th) { const piv = th > 0 ? this.toe : this.heel, flat = quat.rot(yq, piv), b = v3.add([A[0], g + this.ah, A[1]], flat); b[1] = g + (th > 0 ? this.ah + this.toe[1] : .003); return v3.sub(b, quat.rot(quat.mul(yq, quat.x(th)), piv)); }
  // touchdown no further ahead than a slightly bent leg can reach
  land(x, F, h, run) { if (!h) return x; const y = h[1] - .012 * run - F.g - this.ah, m = this.leg * .972, r = Math.sqrt(Math.max(.0064, m * m - y * y)); F.xl = F.xl === undefined ? r : F.xl + (r - F.xl) * .12; return Math.abs(x) > F.xl ? lerp(x, Math.sign(x) * F.xl, run) : x; }
  // decides walk or stand and moves the stride along; must run before the pose is sampled so body and feet agree
  advance(o) {
    const { dt, v } = o, dir = v < 0 ? -1 : 1, fx = Math.sin(o.yaw), hw = Math.min(this.mix('d'), o.reach / Math.max(.3, o.stride)) / 2; this.t += dt; if (this.f.L.p && Math.abs(this.f.L.p[0] - o.x) > 1.6) { this.f.L.p = this.f.R.p = null; this.mode = 'stand'; this.ph = 0; } // moved by a respawn
    if (o.move && this.mode !== 'move') { // set off with whichever foot is behind; after a jump the front foot is about to land
      const fr = s => this.f[s].p ? (this.f[s].p[0] - o.x) * fx * dir : 0, back = fr('L') < fr('R') ? 'L' : 'R', off = s => s === 'L' ? 0 : -.5; if (this.mode === 'air') { const fw = back === 'L' ? 'R' : 'L'; this.ph = off(fw) - (hw + .05) * dir; } else this.ph = off(back) + hw * .90 * dir; this.mode = 'move'; this.t = 0; }
    if (!o.move && this.mode !== 'stand') { this.hard = this.mode === 'air'; this.mode = 'stand'; this.t = 0; } if (this.mode === 'move') this.ph += dt * v / o.stride;
  }
  // o: {x, y, z, yaw, dt, v (signed along facing), stride, move, stand: {L,R: [x,y,z,yaw]}, ground(x), gv, reach, landed}
  // Every foot has a plan (where it should be: x, y, z, pitch, yaw) and an error that dies away. When the plan changes, the
  // error takes up the difference in place and speed, so the shown foot is continuous to first order whatever happens.
  update(o) {
    const { dt, v } = o, dir = v < 0 ? -1 : 1, fx = Math.sin(o.yaw); const out = {}, hw = Math.min(this.mix('d'), o.reach / Math.max(.3, o.stride)) / 2, sc = o.stride / this.mix('str'), xm = this.mix('xc'), run = Object.keys(RUN).reduce((a, k) => a + (this.w[k] || 0), 0), wk = 1 - run, lf = clamp(sc, .45, 1.06);
    const tn = lerp(1, .45, run); for (const s of S) {
      const F = this.f[s], m = s === 'L' ? 1 : -1, O = this.f[s === 'L' ? 'R' : 'L'], T = o.stand[s]; if (!F.p) { F.p = [T[0], T[1], T[2]]; F.A = [T[0], T[2]]; F.yw = F.yaw = T[3]; F.pt = 0; F.g = o.ground(T[0]) ?? o.y; F.on = true; F.e = [0, 0, 0, 0, 0]; F.ev = [0, 0, 0, 0, 0]; F.V = [0, 0, 0, 0, 0]; F.id = ''; }
      { const cx = o.gv * dt, cy = (o.gvy || 0) * dt; F.p[0] += cx; F.A[0] += cx; F.p[1] += cy; F.g += cy; if (F.from) { F.from[0] += cx; F.from[1] += cy; } if (F.frz !== undefined) F.frz += cx; if (F.id === 'a') { F.V[0] -= o.gv; F.V[1] -= o.gvy || 0; } } const phs = wrap(this.ph + (s === 'L' ? 0 : .5)); let id, om; const rem = 1 - 2 * hw, su = sat((dir > 0 ? (phs > 0 ? phs - hw : phs + 1 - hw) : (phs < 0 ? -phs - hw : 1 - phs - hw)) / rem);
      if (this.mode === 'move') {
        const con = Math.abs(phs) < hw && (F.on || F.p[1] - F.g - this.ah < .045 || Math.abs(phs) < hw * .45); F.st = 0; F.v0 = null; F.rest = 1;
        const tall = o.hipY && phs * dir > 0 && F.on && Math.hypot(F.p[0] - o.x, F.p[1] - o.hipY) > this.leg * 1.03; if (con && !F.on && !F.rel) { F.on = true; F.yaw = F.yw; F.g = o.ground(F.p[0]) ?? o.y; const r0 = this.roll([0, 0], 0, quat.y(F.yaw), F.pt); F.A = [F.p[0] - r0[0], F.p[2] - r0[2]]; o.step && o.step(s); } const tw = F.on && (this.w.Crouch_Fwd || 0) + (this.w.Crouch_Low || 0) > .5 && Math.abs(wrapPi(o.yaw - F.yaw)) > 1.2; if (!con || tall || tw) { F.on = false; F.rel = con; }
        id = F.on ? 'p' : 's'; om = F.on ? 30 : lerp(11, 24, su) * clamp(Math.abs(v) / o.stride / rem / 2, .7, 1.5);
      } else { // standing: a foot stays put until the pose has drifted away from it, then takes one proper step
        const lim = x => clamp(x, o.x - .40, o.x + .40), cx = lim(T[0]), go = (h, d0) => { F.st = 1e-6; F.ty = F.yw; F.from = [F.p[0], F.p[1], F.p[2], F.pt, F.yw]; F.v0 = F.on ? [0, 0, 0, 0, 0] : F.V.map(x => clamp(x, -4, 4)); const d = Math.hypot(cx - F.p[0], T[2] - F.p[2]); F.dur = d0 ?? clamp(.22 + d * .24 + Math.abs(wrapPi(T[3] - F.yw)) * .03, .22, .36); F.h = h ?? .03 + d * .12; F.on = false; F.frz = undefined; if (o.brake && !(O.on && !O.st)) { const ahead = O.p ? (F.p[0] - O.p[0]) * o.brake > 0 : true; if (ahead) { F.frz = cx; F.dur = .11; F.h = 0; } else F.dur = Math.max(F.dur, .28); } };
        if (F.on && !F.st) { const d = Math.hypot(cx - F.A[0], T[2] - F.A[1]), dy = Math.abs(wrapPi(T[3] - F.yaw)), far = Math.abs(F.A[0] - o.x) > (o.brake ? .50 : .40) || dy > 2.2; if ((d > (this.t > 1.2 ? .04 : .07) || dy > .32) && ((O.on && !O.st && (O.rest ?? 1) > .04) || far)) { const Ot = o.stand[s === 'L' ? 'R' : 'L'], od = O.A ? Math.hypot(lim(Ot[0]) - O.A[0], Ot[2] - O.A[1]) : 0; if (far || d + dy * .2 >= od || od < .04) go(); } }
        if (!F.on && !F.st) go(F.p[1] - F.g - this.ah > .05 ? 0 : undefined, this.hard ? .13 : undefined);
        if (F.st) { F.st += dt / F.dur; F.cx = F.frz ?? cx; F.tz = T[2]; F.ty += wrapPi(T[3] - F.ty); F.gy = o.ground(cx) ?? o.y; F.g = damp(F.g, F.gy, 26, dt); if (F.st >= 1) { F.st = 0; F.on = true; F.rest = 0; F.yaw = F.yw; F.A = [F.p[0], F.p[2]]; F.g = F.gy; o.step && F.h > .024 && o.step(s, 1); } } id = F.st ? 'k' + (F.kn = F.st < 2e-1 * 0 ? F.kn : F.kn ?? 0) : 'r'; om = 24; if (!F.st) F.rest = (F.rest ?? 1) + dt;
      }
      // ground under the foot, with a look ahead so a swinging foot clears a step before it gets there
      if (F.on) { F.g = damp(F.g, o.ground(F.p[0]) ?? o.y, 26, dt); } else if (id === 's') { const x1 = F.p[0], d = Math.sign(v * fx), gy = x => o.ground(x) ?? o.y, xe = o.x + (1 - su) * rem * o.stride * d + d * .16, a = gy(x1); let hi = a; if (su < .92) for (let x = x1 + d * .09, k = 0; (xe - x) * d > 0 && k < 9; x += d * .12, k++) hi = Math.max(hi, gy(x) - Math.max(0, (x - x1) * d - lerp(.22, .50, run)) * .62); F.g = Math.min(F.g + 6 * dt, damp(F.g, hi > a + .05 ? hi + .04 : hi, hi > F.g ? lerp(26, 38, run) : 13, dt)); }
      const plan = a => { // a: seconds ahead
        if (id === 'p') { const t = clamp(this.cur('T', clamp(phs + a * v / o.stride, -hw, hw)), -.45, 1.15); return [0, 0, 0, t < 0 ? t * tn : t, F.yaw]; } if (id === 'r') return [0, 0, 0, 0, F.yaw];
        if (id === 's') { const p = phs + a * v / o.stride, yw = o.yaw + (o.yv || 0) * a, u = sat(su + a * Math.abs(v) / o.stride / rem), pl = -hw * dir, wl = smooth(.70, 1, u), xl = this.land(xm + (this.cur('X', pl) - xm) * sc, F, o.hips && o.hips[s], run), fw = lerp(xm + (this.cur('X', p) - xm) * sc, xl - wrap(p - pl) * o.stride, wl), zl = this.cur('Z', p) * m, c = [zl * Math.cos(yw) + fw * clamp(Math.sin(yw) * 1.25, -1, 1), 0, -zl * Math.sin(yw)], l = u * (1 - u) * 4; return [o.x + a * v * fx + c[0], F.g + this.ah + Math.max(0, this.cur('Y', p) - this.ah) * lf * (1 - smooth(.80, 1, u)) + .022 * l * l, o.z + c[2], (x => x < 0 ? x * tn : x)(clamp(this.cur('T', p), -.45, 1.15)) * lerp(.6, 1, sat(sc)) * lerp(1, .84, wk), yw]; }
        const u = Math.min(1, F.st + a / F.dur), e = u * u * u * (10 - 15 * u + 6 * u * u), w = 1 - u, vk = u * w * w * w * F.dur, f = F.from, V = F.v0; return [lerp(f[0], F.cx, e) + V[0] * vk, lerp(f[1], F.gy + this.ah, e) + V[1] * vk + F.h * 16 * u * u * w * w, lerp(f[2], F.tz, e) + V[2] * vk, f[3] * (1 - e) + V[3] * vk + .30 * 16 * u * u * w * w * sat(F.h * 12) * (1 - u), lerp(f[4], F.ty, e) + V[4] * vk]; };
      const on = id === 'p' || id === 'r', P0 = plan(0), P1 = plan(.004), kid = id + (o.set || ''); if (!F.st) { P0[4] = F.yw + wrapPi(P0[4] - F.yw); P1[4] = F.yw + wrapPi(P1[4] - F.yw); } const cur = [F.p[0], F.p[1], F.p[2], F.pt, F.yw], k = Math.exp(-om * dt), pn = [0, 0, 0, 0, 0]; if (on) { P0[0] = P1[0] = 0; }
      if (kid !== F.id) { for (let j = 3; j < 5; j++) { F.e[j] = cur[j] - P0[j]; F.ev[j] = on && j === 3 ? clamp(F.V[3], -1, 3) : clamp(F.V[j] - (P1[j] - P0[j]) / .004, -14, 14); } }
      const dec = j => { const b = (F.ev[j] + om * F.e[j]) * dt; F.ev[j] = (F.ev[j] - om * b) * k; F.e[j] = (F.e[j] + b) * k; return P0[j] + F.e[j]; }; pn[3] = clamp(dec(3), -.6, 1.3); pn[4] = dec(4);
      // when the hip has travelled further than the leg is long the heel comes up and the foot rolls over the ball
      if (id === 'p' && o.hips && phs * dir > -.08) { const h = o.hips[s], yq = quat.y(pn[4]), far = th => { const q = this.roll(F.A, F.g, yq, th); return Math.hypot(q[0] - h[0], q[1] - h[1], q[2] - h[2]) - this.leg * .978; }; if (far(pn[3]) > 0) { let lo = Math.max(0, pn[3]), hi = 1.15; if (far(hi) < 0) for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (far(m) > 0) lo = m; else hi = m; } pn[3] = damp(Math.max(pn[3], F.pt), hi, 40, dt); } }
      if (on) { const D = this.roll(F.A, F.g, quat.y(pn[4]), pn[3]); P0[0] = D[0]; P0[1] = D[1]; P0[2] = D[2]; if (kid !== F.id) { for (let j = 0; j < 3; j++) { F.e[j] = cur[j] - D[j]; F.ev[j] = clamp(F.V[j] * (j === 1 ? .6 : .35), -2.5, 2.5); } } }
      else if (kid !== F.id) for (let j = 0; j < 3; j++) { F.e[j] = cur[j] - P0[j]; F.ev[j] = clamp(F.V[j] - (P1[j] - P0[j]) / .004, -7, 7); }
      for (let j = 0; j < 3; j++) pn[j] = dec(j); const low = F.g + this.lift(pn[3]) - .004 + (id === 's' ? .045 * 4 * su * (1 - su) : 0); if (pn[1] < low) { pn[1] = low; F.e[1] = low - P0[1]; F.ev[1] = Math.max(F.ev[1], 0); }
      if (!on && o.hips) { const h = o.hips[s], d = [pn[0] - h[0], pn[1] - h[1], pn[2] - h[2]], L = v3.len(d), b = this.leg * lerp(.997, .968, run); if (kid !== F.id) F.lm = clamp(Math.hypot(cur[0] - h[0], cur[1] - h[1], cur[2] - h[2]) / this.leg, .92, lerp(.994, .955, run)); else F.lm = damp(F.lm ?? .94, lerp(.94, .925, run), 9, dt); const a = this.leg * F.lm; if (L > a) { const q = (a + (b - a) * (1 - Math.exp(-(L - a) / (b - a)))) / L; for (let j = 0; j < 3; j++) pn[j] = h[j] + d[j] * q; } }
      F.V = pn.map((x, j) => (x - cur[j]) / dt); F.id = kid; F.p = [pn[0], pn[1], pn[2]]; F.pt = pn[3]; F.yw = pn[4]; F.tk = damp(F.tk ?? 1, F.on ? 1 : .3, 16, dt); const yq = quat.y(F.yw); out[s] = { p: F.p, q: quat.mul(yq, quat.x(F.pt)), yq, th: F.pt, tk: F.tk, on: F.on && !F.st, g: F.g };
    } return out;
  }
  // called while she is off her feet, so the next landing starts from where the feet really are and how they move
  free(s, p, dt, yaw, th = 0) { const F = this.f[s]; F.e = F.e && F.e.length === 5 ? F.e : [0, 0, 0, 0, 0]; F.ev = F.ev && F.ev.length === 5 ? F.ev : [0, 0, 0, 0, 0]; const y = F.yw === undefined ? yaw : F.yw + wrapPi(yaw - F.yw); F.V = F.p ? [(p[0] - F.p[0]) / dt, (p[1] - F.p[1]) / dt, (p[2] - F.p[2]) / dt, (th - (F.pt ?? th)) / dt, (y - (F.yw ?? y)) / dt] : [0, 0, 0, 0, 0]; F.p = p.slice(); F.pt = th; F.yw = F.yaw = y; F.on = false; F.st = 0; F.id = 'a'; F.A = [p[0], p[2]]; F.g = p[1] - this.lift(th) + .01; this.mode = 'air'; }
}
