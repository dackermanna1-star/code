// Player locomotion: seamless step cycles that share one stride clock. Speed and direction pick the cycles to blend; step length and cadence
// then make up the difference, so the feet travel exactly as fast as the body does.
import * as A from '../core/assets.js';
import { NB, B, fk } from './clips.js';
import { qmul, qmulInvA, qnlerp, qnorm } from './quat.js';
import { clamp, damp, wrap, smooth, spring } from '../core/math.js';

const STRIDE = 94, // int16 values per stored pose, same layout as clips.bin
  RAD = Math.PI / 180;

// assets/anim/loops: per cycle a set (stand, crouch), a mode (F forward, B back, L left), length T, speed v and foot contacts
export class LoopLib {
  async load(lib) {
    const [j, b] = await Promise.all([A.json('anim/loops.json'), A.get('anim/loops.bin')]);
    this.lib = lib;
    this.k = j.k;
    this.d = new Int16Array(b);
    this.sets = { stand: { F: [] }, crouch: { F: [] } };
    const pos = new Float32Array(3),
      rot = new Float32Array(NB * 4),
      P = new Float32Array(NB * 3),
      G = new Float32Array(NB * 4);
    j.loops.forEach((l, i) => {
      l.start = i * (this.k + 1);
      l.feet = new Float32Array(this.k * 6);
      for (let f = 0; f < this.k; f++) {
        this.sample(l, f / this.k, 0, pos, rot);
        fk(lib, pos, rot, P, G);
        for (let c = 0; c < 3; c++) {
          l.feet[f * 6 + c] = P[B.lfoot * 3 + c];
          l.feet[f * 6 + 3 + c] = P[B.rfoot * 3 + c];
        }
      }
      const s = this.sets[l.set];
      if (l.mode === 'F') s.F.push(l);
      else s[l.mode] = l;
    });
    this.sets.stand.idle = lib.by.Neutral_ID;
    this.sets.crouch.idle = lib.by.Crouched_ID;
  }
  // a mirrored cycle also swaps the feet, so it runs half a stride later
  sample(l, ph, mir, pos, rot) {
    ph += mir ? 0.5 : 0;
    const x = (ph - Math.floor(ph)) * this.k,
      i = Math.min(this.k - 1, x | 0),
      a = (l.start + i) * STRIDE;
    this.lib.pose(this.d, a, a + STRIDE, x - i, mir, pos, rot);
  }
  contact(l, ph, mir, foot) {
    ph += mir ? 0.5 : 0;
    return l.contact[mir ? 1 - foot : foot][Math.min(this.k - 1, ((ph - Math.floor(ph)) * this.k) | 0)];
  }
}

const yq = new Float32Array(4),
  g0 = new Float32Array(4),
  g1 = new Float32Array(4),
  g2 = new Float32Array(4);
const yawQ = a => {
  yq[0] = Math.cos(a / 2);
  yq[1] = yq[3] = 0;
  yq[2] = Math.sin(a / 2);
  return yq;
};
// turns hips and legs by a, and the spine back again, so the shoulders keep facing ahead
function twist(rot, a) {
  qmul(g0, 0, yawQ(a), 0, rot, 0);
  rot.set(g0);
  for (let i = 1; i < 4; i++) {
    qmul(g1, 0, g0, 0, rot, i * 4);
    qmul(g2, 0, yawQ(-a / 3), 0, g1, 0);
    qmulInvA(rot, i * 4, g0, 0, g2, 0);
    g0.set(g2);
  }
}

// A set of weights that glide to new values without any sudden start or stop. No dt: at once.
class Shares {
  constructor(n) {
    this.near = new Float32Array(n);
    this.at = new Float32Array(n);
    this.speed = new Float32Array(n);
  }
  to(i, x, hl, dt) {
    if (!dt) {
      this.near[i] = this.at[i] = x;
      this.speed[i] = 0;
      return;
    }
    this.near[i] += (x - this.near[i]) * damp(hl * 0.5, dt);
    const y = (2 * Math.LN2) / hl,
      e = Math.exp(-y * dt),
      a = this.at[i] - this.near[i],
      j = this.speed[i] + a * y;
    this.at[i] = this.near[i] + e * (a + j * dt);
    this.speed[i] = e * (this.speed[i] - j * y * dt);
  }
}

export class Loco {
  constructor(loops, size) {
    this.L = loops;
    this.size = size; // leg length relative to the reference body
    this.vx = this.vz = 0; // velocity in the body's own frame, +x is left
    this.crouch = 0;
    this.phase = 0;
    this.move = this.moveV = 0; // 0 standing, 1 moving
    this.gait = new Shares(4); // walk, brisk walk, jog, run
    this.way = new Shares(4); // forward, back, left, right
    this.run = false;
    this.down = [1, 1]; // feet on the floor as the character sees it
    this.dir = 0;
    this.stride = 1;
    this.rate = 0;
    this.trail = 0; // which foot is further back along the way to go: 1 left, -1 right
    this.idleT = Math.random() * 6;
    this.pool = Array.from({ length: 12 }, () => ({ l: null, w: 0, mir: 0, warp: 0 }));
    this.n = 0;
    this.pick(0);
    this.contact = [1, 1];
    this.p = new Float32Array(3);
    this.r = new Float32Array(NB * 4);
    this.p2 = new Float32Array(3);
    this.r2 = new Float32Array(NB * 4);
  }
  put(l, w, mir, warp) {
    w *= 1 - smooth(1.7, 2.6, Math.abs(warp)); // fading out and by now facing the wrong way
    if (w <= 0.0005) return;
    const e = this.pool[this.n++];
    e.l = l;
    e.w = w;
    e.mir = mir;
    e.warp = clamp(warp, -1.7, 1.7);
  }
  // Which cycles suit this speed and direction. Eased, so that arms and spine never jerk into a new gait; no dt: at once.
  pick(v, dt) {
    const { stand, crouch } = this.L.sets,
      F = stand.F,
      t = i => clamp((v / this.size - F[i].v) / (F[i + 1].v - F[i].v), 0, 1),
      a = Math.abs(this.dir) / RAD,
      left = this.dir >= 0;
    this.run = v > (this.run ? 2.05 : 2.3);
    const k = t(this.run ? 2 : 0);
    for (let i = 0; i < 4; i++) this.gait.to(i, i >> 1 === +this.run ? (i & 1 ? k : 1 - k) : 0, 0.1, dt);
    // sideways is half a walk with the hips turned into it, half a sidestep, so the feet cross instead of lunging
    const wF = (1 - 0.5 * smooth(20, 88, a)) * (1 - smooth(94, 132, a)),
      wB = smooth(96, 140, a),
      wS = Math.max(0, 1 - wF - wB);
    [wF, wB, left ? wS : 0, left ? 0 : wS].forEach((w, i) => this.way.to(i, w, 0.06, dt));
    const [f, b, l, r] = this.way.at;
    this.n = 0;
    for (const [s, w] of [
      [stand, 1 - this.crouch],
      [crouch, this.crouch],
    ]) {
      for (let i = 0; i < s.F.length; i++) this.put(s.F[i], w * f * (s.F.length > 1 ? this.gait.at[i] : 1), 0, this.dir);
      this.put(s.L, w * l, 0, wrap(this.dir - Math.PI / 2));
      this.put(s.L, w * r, 1, wrap(this.dir + Math.PI / 2));
      this.put(s.B, w * b, 0, wrap(this.dir - Math.PI));
    }
  }
  // Returns true when travel has reversed: the caller then matches a new step and blends over.
  advance(dt) {
    const v = Math.hypot(this.vx, this.vz),
      was = this.move;
    let turned = false;
    if (v > 0.12) {
      const want = Math.atan2(this.vx, this.vz),
        d = wrap(want - this.dir);
      if (was < 0.05) this.dir = want;
      else if (Math.abs(d) > 1.9) {
        this.dir = want;
        turned = true;
      } else this.dir = wrap(this.dir + d * (1 - Math.pow(2, -dt / 0.055)));
    }
    const go = smooth(0.1, 0.6, v);
    spring(this, 'move', 'moveV', go, go > this.move ? 0.07 : 0.1, dt);
    if (was < 0.02 && this.move > was && v > 0.12) this.phase = this.firstFoot() > 0 ? 0.58 : 0.08; // that foot is about to lift
    this.pick(v, was < 0.05 ? 0 : dt); // from a standstill there is nothing to ease
    let T = 0,
      S = 0,
      side = 0,
      W = 0;
    for (let i = 0; i < this.n; i++) {
      const e = this.pool[i];
      T += e.l.T * e.w;
      S += e.l.T * e.l.v * this.size * e.w;
      if (e.l.mode === 'L') side += e.w;
      W += e.w;
    }
    T /= W;
    S /= W; // recorded distance covered per cycle
    // share a speed difference between longer steps and quicker steps
    const q = (Math.max(v, 0.02) * T) / S;
    this.stride = clamp(Math.pow(q, 0.5 - (0.12 * side) / W), 0.42, 1.4);
    this.rate = q / this.stride / T;
    this.phase = (this.phase + dt * this.rate) % 1;
    this.idleT += dt;
    for (let f = 0; f < 2; f++) {
      let c = 0;
      for (let i = 0; i < this.n; i++) c += (this.pool[i].w / W) * this.L.contact(this.pool[i].l, this.phase, this.pool[i].mir, f);
      this.contact[f] = this.move < 0.12 ? 1 : c;
    }
    return turned;
  }
  firstFoot() {
    const a = Math.abs(this.dir);
    return a > 0.7 && a < 2.44 ? Math.sign(this.dir) : this.trail || -1;
  }
  // find the point of the stride that fits where the feet are now (after a swing, a vault, a change of direction)
  match(P) {
    const v = Math.hypot(this.vx, this.vz);
    this.move = smooth(0.1, 0.6, v);
    this.moveV = 0;
    if (this.move < 0.1) return;
    this.dir = Math.atan2(this.vx, this.vz);
    this.pick(v);
    let e = this.pool[0],
      best = 1e9;
    for (let i = 1; i < this.n; i++) if (this.pool[i].w > e.w) e = this.pool[i];
    const n = this.L.k,
      F = e.l.feet,
      c = Math.cos(e.warp),
      s = Math.sin(e.warp);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let q = 0; q < 2; q++) {
        const o = (e.mir ? (i + n / 2) % n : i) * 6 + (e.mir ? 1 - q : q) * 3,
          x = e.mir ? -F[o] : F[o],
          z = F[o + 2],
          b = (q ? B.rfoot : B.lfoot) * 3;
        if (this.L.contact(e.l, i / n, e.mir, q) !== +this.down[q]) sum += 0.03;
        sum += (x * c + z * s - P[b]) ** 2 + 2 * (F[o + 1] - P[b + 1]) ** 2 + (z * c - x * s - P[b + 2]) ** 2;
      }
      if (sum < best) {
        best = sum;
        this.phase = i / n;
      }
    }
  }
  // standing still: one long take, crossfaded where it repeats
  idle(c, ahead, pos, rot) {
    const n = c.n - 1,
      X = 36, // frames of overlap
      f = ((this.idleT + ahead) * 30) % (n - X),
      lib = this.L.lib;
    lib.sample(c, f + X, 0, pos, rot);
    const g = f - (n - 2 * X);
    if (g <= 0) return;
    lib.sample(c, g, 0, this.p2, this.r2);
    mix(pos, rot, this.p2, this.r2, smooth(0, X, g));
  }
  // ahead: seconds into the future, used to match speeds when another clip hands over
  sample(pos, rot, ahead = 0) {
    const { p, r, L } = this,
      ph = this.phase + this.rate * ahead;
    let W = 0;
    const add = w => {
      W += w;
      mix(pos, rot, p, r, w / W);
    };
    if (this.move < 0.999)
      for (const [s, w] of [
        [L.sets.stand, 1 - this.crouch],
        [L.sets.crouch, this.crouch],
      ])
        if (w > 0.002) {
          this.idle(s.idle, ahead, p, r);
          add(w * (1 - this.move));
        }
    if (this.move > 0.001)
      for (let i = 0; i < this.n; i++) {
        const e = this.pool[i];
        L.sample(e.l, ph, e.mir, p, r);
        if (Math.abs(e.warp) > 0.002) {
          const c = Math.cos(e.warp),
            s = Math.sin(e.warp),
            x = p[0];
          p[0] = x * c + p[2] * s;
          p[2] = p[2] * c - x * s;
          twist(r, e.warp);
        }
        add(e.w * this.move);
      }
    for (let i = 0; i < NB; i++) qnorm(rot, i * 4);
  }
}
function mix(pos, rot, p, r, t) {
  if (t > 0.9999) {
    pos.set(p);
    rot.set(r);
    return;
  }
  for (let k = 0; k < 3; k++) pos[k] += (p[k] - pos[k]) * t;
  for (let i = 0; i < NB; i++) qnlerp(rot, i * 4, rot, i * 4, r, i * 4, t);
}
