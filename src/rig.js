// Skeleton, clip sampling, inertial blending and analytic IK.
import { v3, quat, clamp, sat } from './math.js';
const b64 = s => { const b = typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
export function decodeChar(j) { return { n: j.n, bones: j.bones, pos: new Float32Array(b64(j.pos)), nrm: new Int8Array(b64(j.nrm)), uv: new Float32Array(b64(j.uv)), si: new Uint8Array(b64(j.si)), sw: new Uint8Array(b64(j.sw)), ex: new Uint8Array(b64(j.ex)), idx: new Uint32Array(b64(j.idx)) }; }
export function decodeClips(j) { const o = {}; for (const k in j.clips) { const c = j.clips[k]; o[k] = { t: c.t, n: c.n, speed: c.speed, q: new Int16Array(b64(c.q)), h: new Float32Array(b64(c.h)) }; } return { bones: j.bones, clips: o }; }

export class Pose { constructor(n) { this.q = new Float32Array(n * 4); for (let i = 0; i < n; i++) this.q[i * 4 + 3] = 1; this.h = [0, 0, 0]; this.n = n; } copy(p) { this.q.set(p.q); this.h = p.h.slice(); return this; } }

export class Rig {
  constructor(bones, clips) {
    this.b = bones; this.n = bones.length; this.ix = Object.fromEntries(bones.map((b, i) => [b.n, i])); this.off = bones.map(b => b.p < 0 ? b.h : v3.sub(b.h, bones[b.p].h)); this.clips = clips;
    this.gq = bones.map(() => [0, 0, 0, 1]); this.gp = bones.map(() => [0, 0, 0]); this.kids = bones.map((_, i) => bones.map((c, j) => c.p === i ? j : -1).filter(j => j >= 0));
    this.skin = new Float32Array(this.n * 24); this.first = true; this.root = { p: [0, 0, 0], q: [0, 0, 0, 1], s: 1 };
    // clips may come from a rig with a different bone list (the crowd reuses the hero's clips)
    if (clips) this.map = bones.map(b => clips.bones.indexOf(b.n));
  }
  pose() { return new Pose(this.n); }
  // sample clip at time t (seconds, looped) into pose, weight w: 1 overwrites, <1 blends over what is there
  sample(name, t, out, w = 1, mask, k = 1) {
    const c = this.clips.clips[name], N = this.clips.bones.length; let u = c.t > 0 ? t / c.t : 0; u = u - Math.floor(u); const f = u * (c.n - 1), i = Math.min(c.n - 2, Math.floor(f)), a = f - i, Q = out.q, S = 1 / 32767;
    for (let b = 0; b < this.n; b++) { const m = this.map[b]; if (m < 0) continue; let ww = w; if (mask) { ww *= mask[b]; if (ww <= 0) continue; } const p = (i * N + m) * 4, q = p + N * 4; let x = (c.q[p] * (1 - a) + c.q[q] * a) * S, y = (c.q[p + 1] * (1 - a) + c.q[q + 1] * a) * S, z = (c.q[p + 2] * (1 - a) + c.q[q + 2] * a) * S, v = (c.q[p + 3] * (1 - a) + c.q[q + 3] * a) * S; const o = b * 4; if (ww < 1) { const s = Q[o] * x + Q[o + 1] * y + Q[o + 2] * z + Q[o + 3] * v < 0 ? -1 : 1; x = Q[o] * (1 - ww) + x * ww * s; y = Q[o + 1] * (1 - ww) + y * ww * s; z = Q[o + 2] * (1 - ww) + z * ww * s; v = Q[o + 3] * (1 - ww) + v * ww * s; } const l = 1 / Math.hypot(x, y, z, v); Q[o] = x * l; Q[o + 1] = y * l; Q[o + 2] = z * l; Q[o + 3] = v * l; }
    for (let j = 0; j < 3; j++) { const h = (c.h[i * 3 + j] * (1 - a) + c.h[(i + 1) * 3 + j] * a) * k; out.h[j] = w < 1 ? out.h[j] * (1 - w) + h * w : h; } return out;
  }
  get(p, b) { const o = this.ix[b] * 4; return [p.q[o], p.q[o + 1], p.q[o + 2], p.q[o + 3]]; }
  set(p, b, q) { const o = this.ix[b] * 4; p.q[o] = q[0]; p.q[o + 1] = q[1]; p.q[o + 2] = q[2]; p.q[o + 3] = q[3]; }
  // rotate bone in its parent's frame (pre) or its own frame (post)
  pre(p, b, q) { this.set(p, b, quat.norm(quat.mul(q, this.get(p, b)))); } post(p, b, q) { this.set(p, b, quat.norm(quat.mul(this.get(p, b), q))); }
  fk(pose, root) { this.root = root; const s = root.s || 1; for (let i = 0; i < this.n; i++) { const o = i * 4, q = [pose.q[o], pose.q[o + 1], pose.q[o + 2], pose.q[o + 3]], p = this.b[i].p; if (p < 0) { this.gq[i] = quat.mul(root.q, q); this.gp[i] = v3.add(root.p, v3.mul(quat.rot(root.q, v3.add(this.off[i], pose.h)), s)); } else { this.gq[i] = quat.mul(this.gq[p], q); this.gp[i] = v3.add(this.gp[p], v3.mul(quat.rot(this.gq[p], this.off[i]), s)); } } this.lq = pose.q; }
  sub(i) { const s = this.root.s || 1; for (const k of this.kids[i]) { const o = k * 4; this.gq[k] = quat.mul(this.gq[i], [this.lq[o], this.lq[o + 1], this.lq[o + 2], this.lq[o + 3]]); this.gp[k] = v3.add(this.gp[i], v3.mul(quat.rot(this.gq[i], this.off[k]), s)); this.sub(k); } }
  // local rotation of every bone as it stands after IK
  bake(out, base) { for (let i = 0; i < this.n; i++) { const p = this.b[i].p, q = p < 0 ? quat.mul(quat.inv(this.root.q), this.gq[i]) : quat.mul(quat.inv(this.gq[p]), this.gq[i]); out.q.set(q, i * 4); } out.h = v3.sub(quat.rot(quat.inv(this.root.q), v3.sub(this.gp[0], base)), this.off[0]); return out; }
  setG(b, q) { const i = this.ix[b]; this.gq[i] = q; this.sub(i); }
  // two-bone IK in world space; keeps the clip's twist. w blends the target in
  ik(a, b, c, T, pole, w = 1, keepEnd = true) {
    const A = this.ix[a], B = this.ix[b], C = this.ix[c], s = this.root.s || 1; if (w <= 0) return; const pa = this.gp[A], pc = this.gp[C], end = this.gq[C]; T = w < 1 ? v3.lerp(pc, T, w) : T; const l1 = v3.len(this.off[B]) * s, l2 = v3.len(this.off[C]) * s; let d = v3.sub(T, pa), L = v3.len(d); d = v3.mul(d, 1 / (L || 1)); { const m = (l1 + l2) * .9985, k = m * .978; if (L > k) L = k + (m - k) * (1 - Math.exp(-(L - k) / (m - k))); L = Math.max(L, Math.abs(l1 - l2) + .01); } // eases into a straight limb instead of snapping
    const cp = v3.sub(this.gp[B], pa); let P = pole || cp; if (pole && w < 1) P = v3.lerp(v3.norm(cp), v3.norm(pole), w); P = v3.sub(P, v3.mul(d, v3.dot(P, d))); P = v3.norm(P); const ca = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), sa = Math.sqrt(1 - ca * ca), n1 = v3.add(v3.mul(d, ca), v3.mul(P, sa));
    this.gq[A] = quat.norm(quat.mul(quat.between(v3.norm(cp), n1), this.gq[A])); this.sub(A); const e = this.gp[B], cd = v3.norm(v3.sub(this.gp[C], e)), nd = v3.norm(v3.sub(v3.mad(pa, d, L), e)); this.gq[B] = quat.norm(quat.mul(quat.between(cd, nd), this.gq[B])); this.sub(B); if (keepEnd) { this.gq[C] = end; this.sub(C); }
  }
  // writes 3x4 rows: current pose then previous pose, for motion vectors
  matrices() { const S = this.skin, half = this.n * 12, s = this.root.s || 1; if (!this.first) S.copyWithin(half, 0, half); for (let i = 0; i < this.n; i++) { const [x, y, z, w] = this.gq[i], h = this.b[i].h, p = this.gp[i], o = i * 12; const m = [(1 - 2 * (y * y + z * z)) * s, 2 * (x * y - z * w) * s, 2 * (x * z + y * w) * s, 2 * (x * y + z * w) * s, (1 - 2 * (x * x + z * z)) * s, 2 * (y * z - x * w) * s, 2 * (x * z - y * w) * s, 2 * (y * z + x * w) * s, (1 - 2 * (x * x + y * y)) * s]; for (let r = 0; r < 3; r++) { S[o + r * 4] = m[r * 3]; S[o + r * 4 + 1] = m[r * 3 + 1]; S[o + r * 4 + 2] = m[r * 3 + 2]; S[o + r * 4 + 3] = p[r] - (m[r * 3] * h[0] + m[r * 3 + 1] * h[1] + m[r * 3 + 2] * h[2]); } } if (this.first) { S.copyWithin(half, 0, half); this.first = false; } return S; }
}
// Inertialisation: on a state change keep the visual offset and its speed, and let both die away on a critically damped curve,
// so a new motion always grows out of the old one. `last` is the pose that was really shown, IK included.
const rv = q => { if (q[3] < 0) q = q.map(x => -x); const s = Math.hypot(q[0], q[1], q[2]); if (s < 1e-5) return [q[0] * 2, q[1] * 2, q[2] * 2]; const a = 2 * Math.atan2(s, q[3]) / s; return [q[0] * a, q[1] * a, q[2] * a]; };
const rq = (x, y, z) => { const a = Math.hypot(x, y, z); if (a < 1e-6) return [x / 2, y / 2, z / 2, 1]; const s = Math.sin(a / 2) / a; return [x * s, y * s, z * s, Math.cos(a / 2)]; };
export class Inertia {
  constructor(n) { this.n = n; this.o = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.h = [0, 0, 0]; this.hv = [0, 0, 0]; this.w = 0; this.t = 9; this.last = new Pose(n); this.prev = new Pose(n); this.has = 0; this.ldt = 1 / 60; }
  start(target, d = .22) {
    if (this.has < 2) return; const { o, v, last, prev } = this, w = this.w = 5.2 / d, g = (p, k) => [p.q[k], p.q[k + 1], p.q[k + 2], p.q[k + 3]];
    for (let i = 0; i < this.n; i++) { const k = i * 4, a = g(target, k), b = g(last, k), e = rv(quat.mul(quat.inv(a), b)), u = rv(quat.mul(quat.inv(g(prev, k)), b)); for (let j = 0; j < 3; j++) { o[i * 3 + j] = e[j]; v[i * 3 + j] = clamp(u[j] / this.ldt, -9, 9); } }
    this.h = v3.sub(last.h, target.h); this.hv = v3.mul(v3.sub(last.h, prev.h), 1 / this.ldt).map(x => clamp(x, -1.5, 1.5)); this.t = 0;
  }
  apply(p, dt) {
    if (this.w * this.t < 11) { this.t += dt; const { o, v, w, t } = this, e = Math.exp(-w * t); for (let i = 0; i < this.n; i++) { const k = i * 4, j = i * 3, q = rq((o[j] + (v[j] + w * o[j]) * t) * e, (o[j + 1] + (v[j + 1] + w * o[j + 1]) * t) * e, (o[j + 2] + (v[j + 2] + w * o[j + 2]) * t) * e), r = quat.norm(quat.mul([p.q[k], p.q[k + 1], p.q[k + 2], p.q[k + 3]], q)); p.q[k] = r[0]; p.q[k + 1] = r[1]; p.q[k + 2] = r[2]; p.q[k + 3] = r[3]; } for (let j = 0; j < 3; j++) p.h[j] += (this.h[j] + (this.hv[j] + w * this.h[j]) * t) * e; } return p;
  }
  // remember what was shown
  keep(p, dt) { const t = this.prev; this.prev = this.last; this.last = t.copy(p); this.ldt = Math.max(dt, 1e-3); this.has++; }
}
