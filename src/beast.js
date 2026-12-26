// The dog. Four feet that really stand where they are put: each paw is planted in the world, lifted, and set down where the body will be.
import { v3, quat, lerp, sat, smooth, damp, noise1, wrapPi, clamp } from './math.js';
import { Rig, Inertia } from './rig.js';
const D = Math.PI / 180, fr = x => x - Math.floor(x), LEGS = ['HL', 'FL', 'HR', 'FR'];
// phase of each foot in the stride: walk, trot, gallop
const OFF = { HL: [0, 0, 0], FL: [.25, .5, .44], HR: [.5, .5, .12], FR: [.75, 1, .58] };
export class Dog {
  constructor(char, o) { this.r = new Rig(char.bones); this.p = this.r.pose(); this.in = new Inertia(this.r.n); Object.assign(this, { x: 0, y: 0, z: 0, yaw: Math.PI / 2, vx: 0, s: 1, mode: 'stand', look: null, tint: [1, 1, 1, 1], who: 2 }, o); this.seed = Math.random() * 99; this.t = 0; this.ph = 0; this.v = 0; this.yw = this.yaw; this.jaw = 0; this.bk = 0; this.k = { h: 1, neck: 0, head: 0, tail: 0, lie: 0, rear: 0, pit: 0 }; this.f = {}; this.steps = 0; this.gy = null; this.lx = 0; this.ly = 0; }
  bark(v = 1) { this.bk = v; }
  ground(x) { if (this.air) return this.y; const g = this.g, y = g && g.groundAt(x, this.y + .5, this.y - .5); return y === null || y === undefined ? this.y : y; }
  update(dt) {
    const r = this.r, p = this.p, k = this.k, S = this.s, M = this.mode; this.t += dt; const t = this.t, n = this.seed;
    this.yw += clamp(wrapPi(this.yaw - this.yw) * (1 - Math.exp(-dt * 9)), -7 * dt, 7 * dt); this.v = damp(this.v, Math.abs(this.vx), 10, dt); const v = this.v / S, turning = Math.abs(wrapPi(this.yaw - this.yw)) > .12;
    const A = { stand: [1, -4, 6, 0, 0, 0], alert: [1.0, -20, 14, 24, 0, 0], low: [.88, 20, -14, -10, 0, 0], sniff: [.95, 44, 22, 6, 0, 0], lie: [1, -6, 6, -8, 1, 0], sleep: [1, 40, 8, -14, 1, 0], strain: [1, -6, 2, 30, 0, 1] }[M] || [1, 0, 0, 0, 0, 0], run = smooth(2.6, 4.4, v), trot = smooth(1.3, 2.3, v);
    k.h = damp(k.h, A[0], 5, dt); k.neck = damp(k.neck, lerp(A[1], 16, run), 5, dt); k.head = damp(k.head, lerp(A[2], -8, run), 5, dt); k.tail = damp(k.tail, lerp(A[3], 14, run), 4, dt); k.lie = damp(k.lie, A[4], 3.2, dt); k.rear = damp(k.rear, A[5], 6, dt);
    const stride = .50 + .33 * v, duty = lerp(lerp(.62, .44, trot), .25, run), off = i => lerp(lerp(OFF[i][0], OFF[i][1], trot), OFF[i][2], run);
    const fw = [Math.sin(this.yw), 0, Math.cos(this.yw)], sd = [Math.cos(this.yw), 0, -Math.sin(this.yw)], at = (x, z) => v3.mad(v3.mad([this.x, 0, this.z], sd, x * S), fw, z * S), dir = Math.sign(this.vx * fw[0]) || 1;
    let far = 0; const home = i => { const s = i[1] === 'L' ? 1 : -1, F = i[0] === 'F'; return at(s * lerp(.085, F ? .10 : .135, k.lie), F ? lerp(.255, .40, k.lie) : lerp(-.335, -.10, k.lie)); };
    for (const i of LEGS) { const f = this.f[i], h = home(i); if (!f || Math.hypot(f.p[0] - h[0], f.p[2] - h[2]) > 1.6 * S) this.f[i] = { p: [h[0], this.ground(h[0]), h[2]], from: null, u: 0 }; else far = Math.max(far, Math.hypot(f.p[0] - h[0], f.p[2] - h[2])); }
    const going = v > .12 || far > .07 * S || turning || this.mid; const fq = v > .12 ? v / stride : 1.9; if (going) this.ph += fq * dt; this.mid = 0;
    for (const i of LEGS) {
      const f = this.f[i], h = home(i), q = fr(this.ph + off(i)); if (going && q >= duty) { const u = (q - duty) / (1 - duty); if (!f.from) f.from = f.p.slice(); const rest = (1 - duty) * (1 - u) / fq, ah = v > .12 ? this.v * dir * (rest + duty / fq * .5) : 0, T = v3.mad(h, fw, ah), w = u * u * (3 - 2 * u); T[1] = this.ground(T[0]); f.p = v3.lerp(f.from, T, w); f.u = u; f.up = lerp(lerp(.055, .10, trot), .17, run) * S * Math.sin(Math.PI * Math.pow(u, .8)) * (1 - k.lie * .7); f.p[1] += f.up; this.mid = 1; }
      else if (f.from) { f.from = null; f.u = 0; f.up = 0; f.p[1] = this.ground(f.p[0]); this.steps++; if (this.onStep) this.onStep(this, i, v); }
    }
    // the trunk rides between the feet
    const gF = this.ground(at(0, .25)[0]), gH = this.ground(at(0, -.3)[0]), sl = Math.atan2(gF - gH, .55 * S); this.gy = this.gy === null ? (gF + gH) / 2 : damp(this.gy, (gF + gH) / 2, 14, dt); k.pit = damp(k.pit, sl, 10, dt);
    const c1 = this.ph * Math.PI * 2, br = Math.sin(t * lerp(2.2, 9, sat(v / 5)) + n) * .5 + .5; this.bk = Math.max(0, this.bk - dt * 5.5); const bk = Math.sin(sat(this.bk) * Math.PI);
    const bob = lerp(Math.sin(c1 * 2 + 1) * .008, Math.sin(c1 * 2 + .6) * .017, trot) * (1 - run) * sat(v) + Math.sin(c1 + 2.2) * .042 * run, gp = Math.sin(c1 + .5) * 6.5 * run;
    const hY = lerp((.585 * k.h - .585), -.425, k.lie) + bob + k.rear * .02, pitch = -k.pit + (gp - k.rear * 38 + bk * -2.5 - k.lie * 5) * D;
    const id = [0, 0, 0, 1]; for (let i = 0; i < r.n; i++) p.q.set(id, i * 4); p.h = [0, hY, 0];
    // where it is looking
    let tx = 0, ty = 0; if (this.look) { const e = v3.sub(this.look, [this.x + fw[0] * .5, this.y + .8, this.z]), a = wrapPi(Math.atan2(e[0], e[2]) - this.yw); tx = clamp(a / D, -75, 75); ty = clamp(Math.atan2(e[1], Math.hypot(e[0], e[2])) / D, -30, 45); } else { tx = noise1(t * .22 + n) * 22 * (1 - run); ty = noise1(t * .17 + n * 2) * 7; } this.lx = damp(this.lx, tx, 5, dt); this.ly = damp(this.ly, ty, 5, dt);
    const q = (b, x, y = 0, z = 0) => r.set(p, b, quat.mul(quat.mul(quat.y(y * D), quat.x(x * D)), quat.z(z * D))), fl = Math.sin(c1 + 1.7) * run, sway = Math.sin(c1) * 2.5 * (1 - run) * sat(v);
    q('spine1', fl * 9 + br * .4, sway); q('spine2', fl * 7 - gp * .3 + k.lie * 4, -sway - bk * 1); const nk = k.neck - this.ly * .5 - fl * 7 - gp * .5 + k.rear * 14 - Math.sin(c1 * 2 + 1) * 2 * sat(v) * (1 - run); q('neck', nk - bk * 9, this.lx * .5); q('head', k.head - this.ly * .5 - gp * .4 + k.rear * 16 - bk * 7 + noise1(t * .8 + n) * 2, this.lx * .5, noise1(t * .3 + n * 3) * 4); this.jaw = damp(this.jaw, M === 'strain' || run > .5 ? 10 + br * 6 : v > 1.5 ? 9 : 0, 6, dt); q('jaw', this.jaw + bk * 20);
    const wag = Math.sin(t * (2 + v)) * (M === 'low' || M === 'alert' ? 2 : 7); for (let i = 0; i < 4; i++) q('tail' + i, -(k.tail * [.8, .5, .3, .1][i]) + noise1(t * .7 + i * 2 + n) * 4 + fl * -6, wag * (.4 + i * .3));
    if (this.pose) this.pose(this, p, q); this.in.keep(p, dt); const root = { p: [this.x, this.gy, this.z], q: quat.mul(quat.y(this.yw), quat.x(pitch)), s: S }; r.fk(p, root); const Y = quat.y(this.yw), rel = (a, b) => (a[0] - b[0]) * fw[0] + (a[2] - b[2]) * fw[2];
    for (const i of LEGS) {
      const f = this.f[i], s = i[1], F = i[0] === 'F', sw = f.from ? Math.sin(Math.PI * Math.pow(f.u, .75)) : 0; let P = f.p.slice(); P[1] += .040 * S;
      if (F) {
        if (k.rear > .01) { const w = Math.sin(t * 9 + (s === 'L' ? 0 : 2.4)), h = v3.mad(v3.mad(r.gp[r.ix['fup' + s]], fw, (.22 + w * .07) * S), [0, 1, 0], (-.27 + w * .06) * S); P = v3.lerp(P, h, smooth(0, .8, k.rear)); }
        const sh = r.gp[r.ix['fup' + s]], e = rel(P, sh) / S; r.setG('scap' + s, quat.mul(root.q, quat.x(clamp(-e, -.4, .4) * 34 * D))); const a = clamp(-.12 - e * 1.1, -.5, .75) * (1 - k.lie) + sw * lerp(.9, 1.5, run) + k.rear * .7 - k.lie * 1.3; const c = v3.add(P, v3.add([0, Math.cos(a) * .126 * S, 0], v3.mul(fw, Math.sin(a) * .126 * S)));
        r.ik('fup' + s, 'flo' + s, 'fpaw' + s, c, v3.add(v3.mul(fw, -1), [0, -.25, 0]), 1, false); r.setG('fpaw' + s, quat.mul(Y, quat.x(a + .12)));
      } else {
        const h = r.gp[r.ix['hup' + s]], e = rel(P, h) / S, a = lerp(clamp(-.2 - (e + .06) * 1.7, -.75, .95) + sw * lerp(.35, .7, run), -1.35, k.lie), c = v3.add(P, v3.add([0, Math.cos(a) * .148 * S, 0], v3.mul(fw, Math.sin(a) * .148 * S)));
        r.ik('hup' + s, 'hlo' + s, 'hme' + s, c, v3.add(fw, [0, .15, 0]), 1, false); r.setG('hme' + s, quat.mul(Y, quat.x(a + .2))); r.setG('hpaw' + s, quat.mul(Y, quat.x(sw * .7 + Math.max(0, a - .35) * .5)));
      }
    }
    this.c = [this.x, this.gy + .45, this.z]; this.mouth = r.gp[r.ix.jaw]; this.nape = r.gp[r.ix.neck]; return r.matrices();
  }
}
