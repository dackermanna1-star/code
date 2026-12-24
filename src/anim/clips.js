// Motion library: decoding, mirrored sampling, and motion-matching feature databases per movement style.
import * as A from '../core/assets.js';
import { qnlerp, qrot, qmul } from './quat.js';
export const NB = 22,
  B = {
    hips: 0,
    spine: 1,
    spine1: 2,
    chest: 3,
    neck: 4,
    head: 5,
    lclav: 6,
    larm: 7,
    lfore: 8,
    lhand: 9,
    rclav: 10,
    rarm: 11,
    rfore: 12,
    rhand: 13,
    lthigh: 14,
    lcalf: 15,
    lfoot: 16,
    ltoe: 17,
    rthigh: 18,
    rcalf: 19,
    rfoot: 20,
    rtoe: 21,
  };
const MIR = [0, 1, 2, 3, 4, 5, 10, 11, 12, 13, 6, 7, 8, 9, 18, 19, 20, 21, 14, 15, 16, 17];
export const LEG = 0.88;
export const SOLE = { ankle: 0.1016, toe: 0.0024 }; // joint heights when the reference body stands flat
const S = 94; // int16 values per frame
export class ClipLib {
  async load() {
    const [j, b] = await Promise.all([A.json('anim/clips.json'), A.get('anim/clips.bin')]);
    this.d = new Int16Array(b);
    this.fps = j.fps;
    this.parents = j.parents;
    this.off = j.refOffsets;
    this.clips = j.clips.map(([name, group, start, n], i) => ({ i, name, group, start, n }));
    this.by = Object.fromEntries(this.clips.map(c => [c.name, c]));
    this.groups = {};
    for (const c of this.clips) (this.groups[c.group] ||= []).push(c);
  }
  // Pose at fractional frame f of clip c. pos: hips xyz in leg units; rot: 22 local quats.
  sample(c, f, mir, pos, rot) {
    const m = c.n - 1;
    f = f < 0 ? 0 : f > m ? m : f;
    const i = Math.min(m - 1, f | 0),
      a = (c.start + i) * S;
    this.curve(this.d, i ? a - S : a, a, a + S, i < m - 1 ? a + 2 * S : a + S, f - i, mir, pos, rot);
  }
  // Pose between frames b and c of four frames in a row. The recordings run at 30 frames a second, the game at 60 or more: straight lines
  // between frames would show as a faint judder, a curve does not.
  curve(d, a, b, c, e, t, mir, pos, rot) {
    const u = 1 - t,
      wa = (u * u * u) / 6,
      wb = (3 * t * t * t - 6 * t * t + 4) / 6,
      we = (t * t * t) / 6,
      wc = 1 - wa - wb - we,
      sum = i => d[a + i] * wa + d[b + i] * wb + d[c + i] * wc + d[e + i] * we;
    pos[0] = ((mir ? -1 : 1) * sum(0)) / 16000;
    pos[1] = sum(1) / 16000;
    pos[2] = sum(2) / 16000;
    for (let k = 0; k < NB; k++) {
      const s = (mir ? MIR[k] : k) * 4 + 6,
        o = k * 4,
        i = b + s,
        near = j => (d[i] * d[j] + d[i + 1] * d[j + 1] + d[i + 2] * d[j + 2] + d[i + 3] * d[j + 3] < 0 ? -1 : 1),
        qa = wa * near(a + s),
        qc = wc * near(c + s),
        qe = we * near(e + s);
      let l = 0;
      for (let n = 0; n < 4; n++) {
        const v = d[a + s + n] * qa + d[i + n] * wb + d[c + s + n] * qc + d[e + s + n] * qe;
        rot[o + n] = mir && n > 1 ? -v : v;
        l += v * v;
      }
      l = 1 / Math.sqrt(l);
      for (let n = 0; n < 4; n++) rot[o + n] *= l;
    }
  }
  // blend of two stored poses at offsets a and b of d
  pose(d, a, b, t, mir, pos, rot) {
    const u = 1 - t;
    pos[0] = (d[a] * u + d[b] * t) / 16000;
    pos[1] = (d[a + 1] * u + d[b + 1] * t) / 16000;
    pos[2] = (d[a + 2] * u + d[b + 2] * t) / 16000;
    if (mir) pos[0] = -pos[0];
    for (let k = 0; k < NB; k++) {
      const s = (mir ? MIR[k] : k) * 4 + 6,
        o = k * 4;
      qnlerp(rot, o, d, a + s, d, b + s, t);
      if (mir) {
        rot[o + 2] = -rot[o + 2];
        rot[o + 3] = -rot[o + 3];
      }
    }
  }
  // When each foot stands on the floor: bit 1 left, bit 2 right, per frame. Worked out once per clip from how high and how fast heel and toe move.
  contacts(c) {
    if (c.con) return c.con;
    const n = c.n,
      con = (c.con = new Uint8Array(n)),
      pos = new Float32Array(3),
      rot = new Float32Array(NB * 4),
      P = new Float32Array(NB * 3),
      G = new Float32Array(NB * 4),
      W = new Float32Array(n * 12), // left ankle, left toe, right ankle, right toe in the clip's own space
      r = [0, 0, 0];
    let x = 0,
      z = 0,
      y = 0,
      way = 0;
    for (let f = 0; f < n; f++) {
      if (f) {
        this.root(c, f - 1, f, 0, r);
        x += r[0] * Math.cos(y) + r[1] * Math.sin(y);
        z += r[1] * Math.cos(y) - r[0] * Math.sin(y);
        y += r[2];
        way += Math.hypot(r[0], r[1]);
      }
      this.sample(c, f, 0, pos, rot);
      fk(this, pos, rot, P, G);
      const cy = Math.cos(y),
        sy = Math.sin(y);
      [B.lfoot, B.ltoe, B.rfoot, B.rtoe].forEach((b, i) => {
        const a = P[b * 3],
          d = P[b * 3 + 2],
          o = f * 12 + i * 3;
        W[o] = x + a * cy + d * sy;
        W[o + 1] = P[b * 3 + 1] - (i & 1 ? SOLE.toe : SOLE.ankle);
        W[o + 2] = z - a * sy + d * cy;
      });
    }
    const lim = 0.3 + 0.24 * ((way / n) * 30);
    for (let q = 0; q < 2; q++) {
      const on = new Uint8Array(n);
      for (let f = 0; f < n; f++) {
        const a = Math.max(0, f - 1),
          b = Math.min(n - 1, f + 1);
        for (const i of [q * 6, q * 6 + 3]) {
          const v = (Math.hypot(W[b * 12 + i] - W[a * 12 + i], W[b * 12 + i + 2] - W[a * 12 + i + 2]) * 30) / (b - a);
          if (W[f * 12 + i + 1] < 0.045 && v < lim) on[f] = 1;
        }
      }
      for (let f = 1; f < n - 1; f++) if (on[f - 1] && on[f + 1]) on[f] = 1;
      for (let f = 1; f < n - 1; f++) if (!on[f - 1] && !on[f + 1]) on[f] = 0;
      for (let f = 0; f < n; f++) if (on[f]) con[f] |= 1 << q;
    }
    return con;
  }
  // Root motion between two fractional frames, in metres and radians, expressed in the starting root frame.
  root(c, f0, f1, mir, out) {
    let x = 0,
      z = 0,
      y = 0;
    const d = this.d,
      m = c.n - 1;
    f0 = Math.max(0, Math.min(m, f0));
    f1 = Math.max(0, Math.min(m, f1));
    let f = f0;
    while (f < f1 - 1e-6) {
      const i = Math.floor(f),
        e = Math.min(f1, i + 1),
        w = e - f,
        a = (c.start + Math.min(m, i + 1)) * S;
      const dx = (d[a + 3] / 100000) * LEG * w,
        dz = (d[a + 4] / 100000) * LEG * w,
        cy = Math.cos(y),
        sy = Math.sin(y);
      x += dx * cy + dz * sy;
      z += -dx * sy + dz * cy;
      y += (d[a + 5] / 50000) * w;
      f = e;
    }
    out[0] = mir ? -x : x;
    out[1] = z;
    out[2] = mir ? -y : y;
    return out;
  }
}
const TR = [10, 20, 30];
export const NF = 27;
export class MotionDB {
  // features for a list of clips, both as recorded and mirrored
  constructor(lib, clips, o = {}) {
    this.lib = lib;
    this.entries = [];
    const pos = new Float32Array(3),
      rot = new Float32Array(NB * 4),
      P = new Float32Array(NB * 3),
      G = new Float32Array(NB * 4);
    const rows = [];
    this.clipOf = [];
    this.speeds = [];
    const step = o.step || 1;
    for (const c of clips)
      for (const mir of o.nomirror ? [0] : [0, 1]) {
        lib.contacts(c);
        const n = c.n,
          foot = new Float32Array(n * 6),
          hip = new Float32Array(n * 3);
        for (let f = 0; f < n; f++) {
          lib.sample(c, f, mir, pos, rot);
          fk(lib, pos, rot, P, G);
          foot.set(P.subarray(B.lfoot * 3, B.lfoot * 3 + 3), f * 6);
          foot.set(P.subarray(B.rfoot * 3, B.rfoot * 3 + 3), f * 6 + 3);
          hip[f * 3] = pos[0] * LEG;
          hip[f * 3 + 1] = pos[1] * LEG;
          hip[f * 3 + 2] = pos[2] * LEG;
        }
        // accumulated root path
        const px = new Float32Array(n),
          pz = new Float32Array(n),
          py = new Float32Array(n),
          r = [0, 0, 0];
        for (let f = 1; f < n; f++) {
          lib.root(c, f - 1, f, mir, r);
          const cy = Math.cos(py[f - 1]),
            sy = Math.sin(py[f - 1]);
          px[f] = px[f - 1] + r[0] * cy + r[1] * sy;
          pz[f] = pz[f - 1] - r[0] * sy + r[1] * cy;
          py[f] = py[f - 1] + r[2];
        }
        c['path' + mir] = null;
        for (let f = 1; f < n - TR[2] - 1; f += step) {
          const v = new Float32Array(NF),
            cy = Math.cos(py[f]),
            sy = Math.sin(py[f]);
          let k = 0;
          for (const t of TR) {
            const dx = px[f + t] - px[f],
              dz = pz[f + t] - pz[f];
            v[k++] = dx * cy - dz * sy;
            v[k++] = dx * sy + dz * cy;
          }
          for (const t of TR) {
            const a = py[f + t] - py[f];
            v[k++] = Math.sin(a);
            v[k++] = Math.cos(a);
          }
          for (let q = 0; q < 6; q++) v[k++] = foot[f * 6 + q];
          const w = (px[f] - px[f - 1]) * 30,
            wz = (pz[f] - pz[f - 1]) * 30,
            c0 = Math.cos(py[f - 1]),
            s0 = Math.sin(py[f - 1]),
            rx = w * c0 - wz * s0,
            rz = w * s0 + wz * c0;
          for (let q = 0; q < 6; q++) v[k++] = (foot[f * 6 + q] - foot[(f - 1) * 6 + q]) * 30 + (q % 3 === 0 ? rx : q % 3 === 2 ? rz : 0);
          v[k++] = (hip[f * 3] - hip[f * 3 - 3]) * 30 + rx;
          v[k++] = (hip[f * 3 + 1] - hip[f * 3 - 2]) * 30;
          v[k++] = (hip[f * 3 + 2] - hip[f * 3 - 1]) * 30 + rz;
          rows.push(v);
          this.entries.push([c, f, mir]);
        }
      }
    const N = (this.N = rows.length),
      F = (this.F = new Float32Array(N * NF)),
      mean = (this.mean = new Float32Array(NF)),
      inv = (this.inv = new Float32Array(NF));
    for (const v of rows) for (let k = 0; k < NF; k++) mean[k] += v[k] / N;
    const sd = new Float32Array(NF);
    for (const v of rows) for (let k = 0; k < NF; k++) sd[k] += (v[k] - mean[k]) ** 2 / N;
    const G2 = [
      [0, 6, o.wp ?? 1],
      [6, 12, o.wd ?? 1.4],
      [12, 15, 0.75],
      [15, 18, 0.75],
      [18, 21, 0.9],
      [21, 24, 0.9],
      [24, 27, 1],
    ];
    for (const [a, b, w] of G2) {
      let s = 0;
      for (let k = a; k < b; k++) s += Math.sqrt(sd[k]);
      s /= b - a;
      for (let k = a; k < b; k++) inv[k] = w / Math.max(s, 0.02);
    }
    rows.forEach((v, i) => {
      for (let k = 0; k < NF; k++) F[i * NF + k] = (v[k] - mean[k]) * inv[k];
    });
    const nb = Math.ceil(N / 16);
    this.lo = new Float32Array(nb * NF).fill(1e9);
    this.hi = new Float32Array(nb * NF).fill(-1e9);
    for (let i = 0; i < N; i++) {
      const b = (i >> 4) * NF;
      for (let k = 0; k < NF; k++) {
        const x = F[i * NF + k];
        if (x < this.lo[b + k]) this.lo[b + k] = x;
        if (x > this.hi[b + k]) this.hi[b + k] = x;
      }
    }
    this.nb = nb;
    this.q = new Float32Array(NF);
    this.index = new Map();
    this.entries.forEach((e, i) => this.index.set(e[0].i * 65536 * 2 + e[1] * 2 + e[2], i));
  }
  find(c, f, mir) {
    return this.index.get(c.i * 131072 + Math.round(f) * 2 + mir) ?? -1;
  }
  row(i, k) {
    return this.F[i * NF + k] / this.inv[k] + this.mean[k];
  }
  // raw query (27) -> best entry; cur = currently playing entry (gets a small continuation bonus)
  search(raw, cur = -1) {
    const q = this.q,
      F = this.F;
    for (let k = 0; k < NF; k++) q[k] = (raw[k] - this.mean[k]) * this.inv[k];
    let best = 1e18,
      bi = -1;
    if (cur >= 0) {
      let s = 0;
      for (let k = 0, o = cur * NF; k < NF; k++) {
        const d = F[o + k] - q[k];
        s += d * d;
      }
      best = s - 0.35;
      bi = cur;
    }
    for (let b = 0; b < this.nb; b++) {
      let s = 0;
      const bo = b * NF;
      for (let k = 0; k < NF && s < best; k++) {
        const x = q[k],
          l = this.lo[bo + k],
          h = this.hi[bo + k];
        if (x < l) s += (l - x) * (l - x);
        else if (x > h) s += (x - h) * (x - h);
      }
      if (s >= best) continue;
      const e = Math.min(this.N, b * 16 + 16);
      for (let i = b * 16; i < e; i++) {
        let s2 = 0;
        const o = i * NF;
        for (let k = 0; k < NF && s2 < best; k++) {
          const d = F[o + k] - q[k];
          s2 += d * d;
        }
        if (s2 < best) {
          best = s2;
          bi = i;
        }
      }
    }
    this.cost = best;
    return bi;
  }
}
// reference-skeleton forward kinematics relative to the character root
export function fk(lib, pos, rot, P, G) {
  const O = lib.off,
    t = [0, 0, 0];
  for (let i = 0; i < NB; i++) {
    const p = lib.parents[i];
    if (p < 0) {
      for (let k = 0; k < 4; k++) G[k] = rot[k];
      const mx = (O[14][0] + O[18][0]) / 2,
        my = (O[14][1] + O[18][1]) / 2,
        mz = (O[14][2] + O[18][2]) / 2;
      qrot(t, 0, G, 0, mx, my, mz);
      P[0] = pos[0] * LEG - t[0];
      P[1] = pos[1] * LEG - t[1];
      P[2] = pos[2] * LEG - t[2];
    } else {
      qmul(G, i * 4, G, p * 4, rot, i * 4);
      qrot(t, 0, G, p * 4, O[i][0], O[i][1], O[i][2]);
      P[i * 3] = P[p * 3] + t[0];
      P[i * 3 + 1] = P[p * 3 + 1] + t[1];
      P[i * 3 + 2] = P[p * 3 + 2] + t[2];
    }
  }
}
