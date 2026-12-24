// Locomotion (step cycles or motion matching), one-shot clips and upper-body layers, joined by inertialized transitions.
// Produces a local pose (22 joints) every frame, and says which feet stand on the floor.
import { NB, NF, LEG, B, fk } from './clips.js';
import { qmul, qnlerp, qnorm, toSAA, fromSAA } from './quat.js';
const q0 = new Float32Array(4),
  q1 = new Float32Array(4),
  v3 = new Float32Array(3);
const UPPER = new Uint8Array(NB);
for (let i = 1; i < 14; i++) UPPER[i] = 1;
const ARMS = new Uint8Array(NB);
for (let i = 6; i < 14; i++) ARMS[i] = 1;
export const MASK = { upper: UPPER, arms: ARMS, full: new Uint8Array(NB).fill(1) };
export class Animator {
  constructor(lib, db, o = {}) {
    this.lib = lib;
    this.db = db;
    this.hl = o.hl || 0.1;
    this.every = o.every || 0.12;
    this.timer = Math.random() * this.every;
    const e = db.entries[o.start || 0];
    this.c = e[0];
    this.f = e[1];
    this.mir = e[2];
    this.idx = o.start || 0;
    this.pos = new Float32Array(3);
    this.rot = new Float32Array(NB * 4);
    this.sp = new Float32Array(3);
    this.sr = new Float32Array(NB * 4);
    this.nr = new Float32Array(NB * 4);
    this.np = new Float32Array(3);
    this.oq = new Float32Array(NB * 3);
    this.ov = new Float32Array(NB * 3);
    this.op = new Float32Array(3);
    this.opv = new Float32Array(3);
    this.lr = new Float32Array(NB * 4);
    this.lp = new Float32Array(3);
    this.ldt = 1 / 60;
    this.act = null;
    this.layers = [];
    this.rm = [0, 0, 0];
    this.raw = new Float32Array(NF);
    this.fkP = new Float32Array(NB * 3);
    this.fkG = new Float32Array(NB * 4);
    this.fkL = null;
    this.rate = 1;
    lib.sample(this.c, this.f, this.mir, this.pos, this.rot);
    this.lr.set(this.rot);
    this.lp.set(this.pos);
    this.contact = [1, 1]; // how surely each foot is planted
    this.transitions = 0;
    this.loco = o.loco || null; // step cycles, used instead of motion matching while cycles is on
    this.cycles = !!o.loco;
    this.onLoco = false;
    this.strideW = 0;
  }
  // jump to another clip/frame while keeping the visible pose and its velocity continuous
  transition(c, f, mir, hl) {
    this.lib.sample(c, f, mir, this.sp, this.sr);
    this.lib.sample(c, f + 1, mir, this.np, this.nr);
    this.join(hl);
    this.c = c;
    this.f = f;
    this.mir = mir;
    this.onLoco = false;
  }
  // blend from the visible pose into a source given by its pose now (sp, sr) and a thirtieth of a second later (np, nr)
  join(hl) {
    const dt = Math.max(this.ldt, 1 / 120);
    for (let i = 0; i < NB; i++) {
      const o = i * 4;
      qmul3(q0, this.rot, o, this.sr, o);
      toSAA(this.oq, i * 3, q0[0], q0[1], q0[2], q0[3]);
      qmul3(q0, this.rot, o, this.lr, o);
      toSAA(v3, 0, q0[0], q0[1], q0[2], q0[3]);
      const a = v3[0] / dt,
        b = v3[1] / dt,
        d = v3[2] / dt;
      qmul3(q1, this.nr, o, this.sr, o);
      toSAA(v3, 0, q1[0], q1[1], q1[2], q1[3]);
      let x = a - v3[0] * 30,
        y = b - v3[1] * 30,
        z = d - v3[2] * 30;
      const m = Math.hypot(x, y, z);
      if (m > 12) {
        x *= 12 / m;
        y *= 12 / m;
        z *= 12 / m;
      }
      this.ov[i * 3] = x;
      this.ov[i * 3 + 1] = y;
      this.ov[i * 3 + 2] = z;
    }
    for (let k = 0; k < 3; k++) {
      this.op[k] = this.pos[k] - this.sp[k];
      this.opv[k] = Math.max(-3, Math.min(3, (this.pos[k] - this.lp[k]) / dt - (this.np[k] - this.sp[k]) * 30));
    }
    this.chl = hl || this.hl;
    this.transitions++;
  }
  updateLoco(dt) {
    const o = this.loco,
      turned = o.advance(dt);
    if (!this.onLoco || turned || this.force) {
      fk(this.lib, this.pos, this.rot, this.fkP, this.fkG);
      if (!this.onLoco || turned) o.match(this.fkP);
      o.sample(this.sp, this.sr);
      o.sample(this.np, this.nr, 1 / 30);
      this.join(Math.max(this.force ? this.chl || 0 : 0, turned ? 0.13 : this.hl));
      this.onLoco = true;
      this.force = false;
      this.idx = -1;
    } else o.sample(this.sp, this.sr);
    this.contact[0] = o.contact[0];
    this.contact[1] = o.contact[1];
  }
  // feet still, nothing asks them to move
  get standing() {
    return this.onLoco && this.loco.move < 0.12;
  }
  // step length relative to the recording, faded in after a one-shot move
  get stride() {
    return this.onLoco ? 1 + (this.loco.stride - 1) * this.loco.move * this.strideW : 1;
  }
  // o: {from,to,rate,mir,hl,onEnd,events:[[frame,fn]]}
  play(name, o = {}) {
    const c = this.lib.by[name];
    const f = o.from ?? 0;
    this.transition(c, f, o.mir || 0, o.hl || 0.12);
    this.act = {
      c,
      to: o.to ?? c.n - 1,
      rate: o.rate ?? 1,
      end: o.onEnd,
      ev: (o.events || []).slice().sort((a, b) => a[0] - b[0]),
      name,
      hold: o.hold,
      move: o.move ?? 1,
      turn: o.turn ?? 1,
    };
    this.idx = -1;
    return this.act;
  }
  stop(hl) {
    if (!this.act) return;
    const e = this.act.end;
    this.act = null;
    this.force = true;
    this.chl = hl || 0.18;
    e?.();
  }
  layer(name, o = {}) {
    const c = this.lib.by[name];
    const l = {
      c,
      f: o.from ?? 0,
      to: o.to ?? c.n - 1,
      rate: o.rate ?? 1,
      mir: o.mir || 0,
      w: 0,
      max: o.w ?? 1,
      in: o.in ?? 0.12,
      out: o.out ?? 0.2,
      mask: MASK[o.mask || 'upper'],
      ev: (o.events || []).slice(),
      end: o.onEnd,
      name,
      hold: o.hold,
    };
    this.layers.push(l);
    return l;
  }
  // traj: 12 numbers (future positions xz ×3, directions sin,cos ×3) in the character frame, or null to just keep playing
  update(dt, traj) {
    const L = this.lib;
    this.rm[0] = this.rm[1] = this.rm[2] = 0;
    this.lr.set(this.rot);
    this.lp.set(this.pos);
    if (this.act) {
      const a = this.act,
        f1 = Math.min(a.to, this.f + dt * 30 * a.rate);
      L.root(this.c, this.f, f1, this.mir, this.rm);
      this.rm[0] *= a.move;
      this.rm[1] *= a.move;
      this.rm[2] *= a.turn;
      this.f = f1;
      while (a.ev.length && f1 >= a.ev[0][0]) a.ev.shift()[1]();
      if (this.act === a && f1 >= a.to - 1e-3 && !a.hold) this.stop();
    } else if (this.cycles) this.updateLoco(dt);
    else {
      this.timer -= dt;
      const f1 = this.f + dt * 30 * this.rate;
      const limit = this.c.n - 32;
      let need = this.force || f1 >= limit || this.timer <= 0;
      if (need && traj) {
        this.timer = this.every * (0.85 + 0.3 * Math.random());
        const raw = this.raw;
        for (let k = 0; k < 12; k++) raw[k] = traj[k];
        let cur = -1;
        if (this.idx >= 0) {
          const g = this.db.find(this.c, this.f, this.mir);
          if (g >= 0) {
            cur = g;
            for (let k = 12; k < NF; k++) raw[k] = this.db.row(g, k);
          } else this.poseFeatures(raw, dt);
        } else this.poseFeatures(raw, dt);
        const b = this.db.search(raw, this.force || f1 >= limit ? -1 : cur);
        this.force = false;
        if (b >= 0 && b !== cur) {
          const e = this.db.entries[b];
          if (!(e[0] === this.c && e[2] === this.mir && Math.abs(e[1] - this.f) < 5)) {
            this.transition(e[0], e[1], e[2], this.chl > this.hl ? this.chl : this.hl);
            this.idx = b;
          }
        }
      }
      const f2 = Math.min(this.c.n - 1, this.f + dt * 30 * this.rate);
      L.root(this.c, this.f, f2, this.mir, this.rm);
      this.f = f2;
    }
    this.strideW = this.onLoco ? Math.min(1, this.strideW + dt / 0.2) : 0;
    if (!this.onLoco) {
      L.sample(this.c, this.f, this.mir, this.sp, this.sr);
      const con = L.contacts(this.c)[Math.round(this.f)];
      this.contact[0] = con & (this.mir ? 2 : 1) ? 1 : 0;
      this.contact[1] = con & (this.mir ? 1 : 2) ? 1 : 0;
    }
    const y = (4 * 0.6931472) / (this.chl || this.hl) / 2,
      e = Math.exp(-y * dt);
    for (let i = 0; i < NB * 3; i++) {
      const j = this.ov[i] + this.oq[i] * y;
      this.oq[i] = e * (this.oq[i] + j * dt);
      this.ov[i] = e * (this.ov[i] - j * y * dt);
    }
    for (let i = 0; i < 3; i++) {
      const j = this.opv[i] + this.op[i] * y;
      this.op[i] = e * (this.op[i] + j * dt);
      this.opv[i] = e * (this.opv[i] - j * y * dt);
      this.pos[i] = this.sp[i] + this.op[i];
    }
    for (let i = 0; i < NB; i++) {
      fromSAA(q0, 0, this.oq[i * 3], this.oq[i * 3 + 1], this.oq[i * 3 + 2]);
      qmul(this.rot, i * 4, q0, 0, this.sr, i * 4);
    }
    for (const l of this.layers) {
      l.f = Math.min(l.to, l.f + dt * 30 * l.rate);
      while (l.ev.length && l.f >= l.ev[0][0]) l.ev.shift()[1]();
      const rem = (l.to - l.f) / (30 * l.rate),
        tgt = l.done || (!l.hold && rem < l.out) ? 0 : l.max;
      l.w += Math.max(-dt / l.out, Math.min(dt / l.in, tgt - l.w));
      if (((l.f >= l.to && !l.hold) || l.done) && l.w <= 0.001) l.dead = 1;
      if (l.w > 0) {
        L.sample(l.c, l.f, l.mir, this.np, this.nr);
        const s = l.w * l.w * (3 - 2 * l.w);
        for (let i = 0; i < NB; i++) if (l.mask[i]) qnlerp(this.rot, i * 4, this.rot, i * 4, this.nr, i * 4, s);
      }
    }
    if (this.layers.some(l => l.dead)) {
      for (const l of this.layers) if (l.dead) l.end?.();
      this.layers = this.layers.filter(l => !l.dead);
    }
    for (let i = 0; i < NB; i++) qnorm(this.rot, i * 4);
    this.ldt = dt;
  }
  poseFeatures(raw, dt) {
    const P = this.fkP;
    const last = (this.fkL ||= new Float32Array(NB * 3));
    fk(this.lib, this.lp, this.lr, last, this.fkG);
    fk(this.lib, this.pos, this.rot, P, this.fkG);
    const d = 1 / Math.max(this.ldt, 1 / 120),
      vx = this.rm[0] * d,
      vz = this.rm[1] * d;
    let k = 12;
    for (const b of [B.lfoot, B.rfoot]) for (let q = 0; q < 3; q++) raw[k++] = P[b * 3 + q];
    for (const b of [B.lfoot, B.rfoot]) for (let q = 0; q < 3; q++) raw[k++] = clampv((P[b * 3 + q] - last[b * 3 + q]) * d + (q === 0 ? vx : q === 2 ? vz : 0));
    for (let q = 0; q < 3; q++) raw[k++] = clampv((this.pos[q] - this.lp[q]) * LEG * d + (q === 0 ? vx : q === 2 ? vz : 0));
  }
}
const clampv = x => Math.max(-6, Math.min(6, x));
// o = a * inverse(b)
function qmul3(o, a, ai, b, bi) {
  const aw = a[ai],
    ax = a[ai + 1],
    ay = a[ai + 2],
    az = a[ai + 3],
    bw = b[bi],
    bx = -b[bi + 1],
    by = -b[bi + 2],
    bz = -b[bi + 3];
  o[0] = aw * bw - ax * bx - ay * by - az * bz;
  o[1] = aw * bx + ax * bw + ay * bz - az * by;
  o[2] = aw * by - ax * bz + ay * bw + az * bx;
  o[3] = aw * bz + ax * by - ay * bx + az * bw;
}
