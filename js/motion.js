// Motion capture at runtime: motion matching with inertialised transitions, foot locking and limb IK.
// Every clip is stored as rotations from a shared T-pose, so any body can play any clip.
export const NB = 22, FPS = 30;
const { sqrt, sin, cos, atan2, abs, min, max, exp, PI, floor, hypot, acos } = Math;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x, wrap = a => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; }, rnd = (a, b) => a + Math.random() * (b - a), damp = (k, dt) => 1 - exp(-k * dt);
// ---- quaternions in flat arrays, xyzw
export function qmul(o, i, a, j, b, k) { const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3]; o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz; }
export function qcmul(o, i, a, j, b, k) { const ax = -a[j], ay = -a[j + 1], az = -a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3]; o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz; }
export function qrot(o, i, q, j, x, y, z) { const qx = q[j], qy = q[j + 1], qz = q[j + 2], w = q[j + 3], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x); o[i] = x + w * tx + qy * tz - qz * ty; o[i + 1] = y + w * ty + qz * tx - qx * tz; o[i + 2] = z + w * tz + qx * ty - qy * tx; }
export function qft(o, i, ax, ay, az, bx, by, bz) { let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, w = 1 + ax * bx + ay * by + az * bz; if (w < 1e-6) { x = 0; y = az; z = -ay; w = 0; } const l = 1 / sqrt(x * x + y * y + z * z + w * w); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = w * l; }
function nlerp(o, i, a, j, b, k, t) { const d = a[j] * b[k] + a[j + 1] * b[k + 1] + a[j + 2] * b[k + 2] + a[j + 3] * b[k + 3], s = d < 0 ? -t : t, r = 1 - t; let x = a[j] * r + b[k] * s, y = a[j + 1] * r + b[k + 1] * s, z = a[j + 2] * r + b[k + 2] * s, w = a[j + 3] * r + b[k + 3] * s; const l = 1 / sqrt(x * x + y * y + z * z + w * w); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = w * l; }
export { nlerp };
export function basisQ(o, i, X, Y, Z) { const m00 = X[0], m10 = X[1], m20 = X[2], m01 = Y[0], m11 = Y[1], m21 = Y[2], m02 = Z[0], m12 = Z[1], m22 = Z[2], t = m00 + m11 + m22; let x, y, z, w, s; if (t > 0) { s = sqrt(t + 1) * 2; w = s / 4; x = (m21 - m12) / s; y = (m02 - m20) / s; z = (m10 - m01) / s; } else if (m00 > m11 && m00 > m22) { s = sqrt(1 + m00 - m11 - m22) * 2; w = (m21 - m12) / s; x = s / 4; y = (m01 + m10) / s; z = (m02 + m20) / s; } else if (m11 > m22) { s = sqrt(1 + m11 - m00 - m22) * 2; w = (m02 - m20) / s; x = (m01 + m10) / s; y = s / 4; z = (m12 + m21) / s; } else { s = sqrt(1 + m22 - m00 - m11) * 2; w = (m10 - m01) / s; x = (m02 + m20) / s; y = (m12 + m21) / s; z = s / 4; } o[i] = x; o[i + 1] = y; o[i + 2] = z; o[i + 3] = w; }
export const vnorm = v => { const l = 1 / max(1e-9, hypot(v[0], v[1], v[2])); return [v[0] * l, v[1] * l, v[2] * l]; }, vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// critically damped spring on o[k] (speed kept in o[k + '_']): starts from rest, never overshoots, covers half the distance in about hl seconds
export function cd(o, k, g, hl, dt) { const y = 1.3863 / hl, x = (o[k] || 0) - g, v = o[k + '_'] || 0, j = v + x * y, e = exp(-y * dt); o[k + '_'] = e * (v - j * y * dt); return o[k] = g + e * (x + j * dt); }
export const ease = k => { k = clamp(k, 0, 1); return k * k * k * (k * (k * 6 - 15) + 10); };                    // minimum jerk

// ------------------------------------------------------------------ database
const NF = 27, FW = [.9, .9, .9, .9, .9, .9, .55, .55, .55, .55, .55, .55, 1, 1, 1, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3], AH = [10, 20, 30];
export class Library {
  constructor(buf) {
    const n = new DataView(buf).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); this.par = J.par; this.clips = J.clips; let T = 0; for (const c of J.clips) { c.a = T; T += c.f; c.b = T - 1; } this.T = T;
    const Q = this.Q = new Float32Array(T * 88), H = this.H = new Float32Array(T * 3), R = this.R = new Float32Array(T * 3), C = this.C = new Uint8Array(T), CO = this.co = new Uint16Array(T); let o = 4 + n; const u = new Uint8Array(buf);
    J.clips.forEach((c, ci) => {
      const N = c.f; for (let ch = 0; ch < 72; ch++) { let v = 0; for (let f = 0; f < N; f++) { const z = u[o + ch * N + f] | u[o + (72 + ch) * N + f] << 8; v = (v + ((z >>> 1) ^ -(z & 1))) << 16 >> 16; const g = c.a + f; if (ch < 66) Q[g * 88 + (ch / 3 | 0) * 4 + ch % 3] = v / 8191; else if (ch < 69) H[g * 3 + ch - 66] = v / 8000; else if (ch < 71) R[g * 3 + ch - 69] = v / 6000; else R[g * 3 + 2] = v / 10000; } }
      for (let f = 0; f < N; f++) { const g = c.a + f; C[g] = u[o + 144 * N + f]; CO[g] = ci; for (let b = 0; b < 22; b++) { const i = g * 88 + b * 4; Q[i + 3] = sqrt(max(0, 1 - Q[i] ** 2 - Q[i + 1] ** 2 - Q[i + 2] ** 2)); } if (f) R[g * 3 + 2] = R[g * 3 - 1] + wrap(R[g * 3 + 2] - R[g * 3 - 1]); } o += 145 * N;
    });
    // everyone was captured with slightly different marker placement: bring each clip's usual trunk, neck and head pitch (degrees forward) inside what people do, and leave the movement about it alone
    const RANGE = { cold: [0, 20, 4, 18, 0, 10], tired: [4, 13, 6, 17, 2, 10], down: [-10, 28, 0, 24, 0, 14], up: [-10, 22, 0, 20, -4, 10], sit: [-14, 38, -4, 22, 0, 13], floor: [0, 30, 0, 20, 0, 12], palm: [0, 8, 6, 18, 10, 20], pocket: [1, 9, 4, 13, 0, 7] }, t = new Float32Array(8), V = new Float32Array(3), pr = new Float32Array(4), nx = new Float32Array(4), bend = (g, b, a) => { t[0] = -sin(a / 2); t[1] = t[2] = 0; t[3] = cos(a / 2); qmul(t, 4, t, 0, Q, g * 88 + b * 4); Q.set(t.subarray(4, 8), g * 88 + b * 4); };
    for (const c of J.clips) { const P = [[], [], []]; for (let g = c.a; g <= c.b; g += 2) { pr.set(Q.subarray(g * 88, g * 88 + 4)); for (let b = 1; b < 6; b++) { qmul(nx, 0, pr, 0, Q, g * 88 + b * 4); pr.set(nx); if (b > 2) { qrot(V, 0, pr, 0, 0, 1, 0); P[b - 3].push(atan2(V[2], V[1]) * 180 / PI); } } }
      const r = RANGE[c.s] || RANGE[c.t] || [-1, 8, 2, 11, -1, 6], [ch, nk, hd] = P.map(a => a.sort((x, y) => x - y)[a.length >> 1]), a = ch - clamp(ch, r[0], r[1]), b = nk - a - clamp(nk - a, r[2], r[3]), d = hd - a - b - clamp(hd - a - b, r[4], r[5]), R_ = PI / 180; for (let g = c.a; g <= c.b; g++) { if (a) for (const k of [1, 2, 3]) bend(g, k, a * R_ / 3); if (b) bend(g, 4, b * R_); if (d) bend(g, 5, d * R_); } }
    // foot positions on a canonical skeleton, then matching features
    const FP = this.FP = new Float32Array(T * 6), q = new Float32Array(16), v = new Float32Array(6);
    for (let g = 0; g < T; g++) for (let s = 0; s < 2; s++) { const b = g * 88, l = 14 + s * 4; let x, y, z; qrot(v, 0, Q, b, s ? -.12 : .12, -.02, 0); x = H[g * 3] + v[0]; y = H[g * 3 + 1] + v[1]; z = H[g * 3 + 2] + v[2]; qmul(q, 0, Q, b, Q, b + l * 4); qrot(v, 0, q, 0, 0, -.503, 0); x += v[0]; y += v[1]; z += v[2]; qmul(q, 4, q, 0, Q, b + l * 4 + 4); qrot(v, 0, q, 4, 0, -.497, 0); const i = g * 6 + s * 3; FP[i] = x + v[0]; FP[i + 1] = y + v[1]; FP[i + 2] = z + v[2]; }
    this.A0 = new Float32Array(J.clips.length * 2); J.clips.forEach((c, ci) => { for (let s = 0; s < 2; s++) { const y = []; for (let g = c.a; g <= c.b; g++) if (C[g] >> s & 1) y.push(FP[g * 6 + s * 3 + 1]); if (y.length < 5) for (let g = c.a; g <= c.b; g++) y.push(FP[g * 6 + s * 3 + 1]); y.sort((a, b) => a - b); this.A0[ci * 2 + s] = y[y.length * .4 | 0]; } });
    const X = this.X = new Float32Array(T * NF); for (const c of J.clips) for (let g = c.a; g <= c.b; g++) {
      const e = min(g + 1, c.b), p = max(g - 1, c.a), k = FPS / max(1, e - p), i = g * NF; for (let j = 0; j < 6; j++) { X[i + j] = FP[g * 6 + j]; X[i + 6 + j] = (FP[e * 6 + j] - FP[p * 6 + j]) * k; } for (let j = 0; j < 3; j++) X[i + 12 + j] = (H[e * 3 + j] - H[p * 3 + j]) * k;
      const yaw = R[g * 3 + 2], cy = cos(yaw), sy = sin(yaw), vx = (R[e * 3] - R[p * 3]) * k, vz = (R[e * 3 + 1] - R[p * 3 + 1]) * k; X[i + 12] += vx * cy - vz * sy; X[i + 14] += vx * sy + vz * cy;
      AH.forEach((h, t) => { const f = min(g + h, c.b), ex = (g + h - f) / FPS * (c.t === 'walk' ? 1 : 0); const dx = R[f * 3] - R[g * 3] + vx * ex, dz = R[f * 3 + 1] - R[g * 3 + 1] + vz * ex, dy = R[f * 3 + 2] - yaw; X[i + 15 + t * 2] = dx * cy - dz * sy; X[i + 16 + t * 2] = dx * sy + dz * cy; X[i + 21 + t * 2] = sin(dy); X[i + 22 + t * 2] = cos(dy); });
    }
    const S = this.S = new Float32Array(NF), w = []; for (const c of J.clips) if (c.t === 'walk') w.push(c); for (let j = 0; j < NF; j++) { let m = 0, d = 0, k = 0; for (const c of w) for (let g = c.a; g <= c.b; g += 3) { m += X[g * NF + j]; k++; } m /= k; for (const c of w) for (let g = c.a; g <= c.b; g += 3) d += (X[g * NF + j] - m) ** 2; S[j] = FW[j] / max(sqrt(d / k), .02); } for (const G of [[15, 21], [21, 27]]) { let s = 0; for (let j = G[0]; j < G[1]; j++) s += 1 / S[j]; s = (G[1] - G[0]) / s * .85; for (let j = G[0]; j < G[1]; j++) S[j] = s; }
    for (let g = 0; g < T; g++) for (let j = 0; j < NF; j++) X[g * NF + j] *= S[j];
    // natural straight-line pace per style
    this.pace = {}; for (const c of w) { const v = []; for (let g = c.a + 5; g < c.b - 5; g += 3) if (abs(R[(g + 5) * 3 + 2] - R[(g - 5) * 3 + 2]) < .1) v.push(hypot(R[(g + 5) * 3] - R[(g - 5) * 3], R[(g + 5) * 3 + 1] - R[(g - 5) * 3 + 1]) * 3); (this.pace[c.s] ||= []).push(...v.filter(x => x > .5)); } for (const k in this.pace) { const v = this.pace[k].sort((a, b) => a - b); this.pace[k] = v[v.length >> 1] || .8; }
    this.sets = new Map();
  }
  // clips with any of the given tags, optionally of one style
  set(tags, sty) { const k = tags + '|' + sty; let s = this.sets.get(k); if (!s) { const T = tags.split(','); s = this.clips.map((c, i) => i).filter(i => T.includes(this.clips[i].t) && (!sty || this.clips[i].s === sty)); this.sets.set(k, s); } return s; }
  // the clips a walk may use: its own, and the everyday starts and stops for those captured without any
  gait(sty) { const k = 'g|' + sty; let s = this.sets.get(k); if (!s) { s = this.set('walk,start,stop', sty); if (!s.length) s = this.set('walk,start,stop', 'neutral'); if (!s.some(i => this.clips[i].t === 'stop')) s = s.concat(this.set('start,stop', 'neutral')); this.sets.set(k, s); } return s; }
  // nearest frame: q = scaled query. keep = current frame, which wins unless something else is clearly better
  search(q, set, keep, tail = 12, from = 0, ok = 1.6) {
    const X = this.X; let best = 1e9, bi = -1; if (keep >= 0) { let d = 0; for (let j = 0, i = keep * NF; j < NF; j++) { const e = X[i + j] - q[j]; d += e * e; } this.now = d; if (d < ok) { this.cost = d; return keep; } best = d * .55 - .4; bi = keep; }
    for (const ci of set) { const c = this.clips[ci], e = c.b - min(tail, c.f >> 1); for (let g = c.a + from; g <= e; g++) { if (abs(g - keep) < 12) continue; const i = g * NF; let d = 0, j = 15; for (; j < NF; j++) { const z = X[i + j] - q[j]; d += z * z; } if (d >= best) continue; for (j = 0; j < 15; j++) { const z = X[i + j] - q[j]; d += z * z; } if (d < best) { best = d; bi = g; } } }
    this.cost = best; return bi;
  }
}
export { NF, AH };

// ------------------------------------------------------------------ one body's animation state
const tq = new Float32Array(16), tv = new Float32Array(12), HL = .14, rq = new Float32Array(12);
function logq(o, i, x, y, z, w) { if (w < 0) { x = -x; y = -y; z = -z; w = -w; } const s = sqrt(x * x + y * y + z * z), k = s > 1e-6 ? 2 * atan2(s, w) / s : 2; o[i] = x * k; o[i + 1] = y * k; o[i + 2] = z * k; }
export class Anim {
  constructor(lib) { this.lib = lib; this.f = 0; this.rate = 1; this.q = new Float32Array(88); this.s = new Float32Array(88); this.s1 = new Float32Array(88); this.h = new Float32Array(3); this.hs = new Float32Array(3); this.h1 = new Float32Array(3); this.x = new Float32Array(66); this.v = new Float32Array(66); this.hx = new Float32Array(3); this.hv = new Float32Array(3); this.vel = new Float32Array(3); this.rv = new Float32Array(3); this.fresh = true; this.live = false; this.hl = HL; this.jumps = 0; }
  get clip() { return this.lib.clips[this.lib.co[floor(this.f)]]; }
  // ground speed and turning rate of a clip at frame g, per second at rate 1, in its own frame
  flow(g, o) { const L = this.lib, R = L.R, c = L.clips[L.co[g]], e = min(g + 1, c.b), p = max(g - 1, c.a), k = FPS / max(1, e - p), y = R[g * 3 + 2], cy = cos(y), sy = sin(y), dx = (R[e * 3] - R[p * 3]) * k, dz = (R[e * 3 + 1] - R[p * 3 + 1]) * k; o[0] = dx * cy - dz * sy; o[1] = dx * sy + dz * cy; o[2] = (R[e * 3 + 2] - R[p * 3 + 2]) * k; return o; }
  // jump the playhead. What is left over between the two poses, and between the two ways of moving over the ground, dies away as a critically damped spring.
  // sh = [x, z, yaw]: the body's origin was just moved by this much (leg lengths, in its new frame); the figure itself must not notice
  go(f, hl = HL, sh, gain = 1) {
    const L = this.lib, g = clamp(floor(f), 0, L.T - 1); this.hl = hl; this.jumps++; if (this.fresh) { this.f = f; this.fresh = false; this.x.fill(0); this.v.fill(0); this.hx.fill(0); this.hv.fill(0); this.sample(); this.s.set(this.q); this.s1.set(this.q); this.hs.set(this.h); this.h1.set(this.h); this.rv.fill(0); return; }
    if (sh) { const a = -sh[2] / 2, c = cos(-sh[2]), n = sin(-sh[2]); rq[1] = sin(a); rq[3] = cos(a); rq[0] = rq[2] = 0; for (const q of [this.s, this.s1]) { qmul(rq, 4, rq, 0, q, 0); q.set(rq.subarray(4, 8), 0); } for (const h of [this.hs, this.h1]) { const x = h[0], z = h[2]; h[0] = x * c + z * n - sh[0]; h[2] = -x * n + z * c - sh[1]; } const x = this.rv[0], z = this.rv[1]; this.rv[0] = x * c + z * n; this.rv[1] = -x * n + z * c; }
    const c = L.clips[L.co[g]], n = min(g + 1, c.b), dt = this.dt || 1 / 60, dr = FPS * this.rate, fl = this.flow(g, tv); const f0 = (this.rv[0] - fl[0] * this.rate * gain), f1 = (this.rv[1] - fl[1] * this.rate * gain), f2 = this.rv[2] - fl[2] * this.rate;
    for (let b = 0; b < NB; b++) {
      const i = b * 4, j = g * 88 + i, k = n * 88 + i, o = b * 3; qinvR(tq, 0, this.s, i, L.Q, j); logq(tv, 0, tq[0], tq[1], tq[2], tq[3]); qinvR(tq, 0, this.s, i, this.s1, i); logq(tv, 3, tq[0], tq[1], tq[2], tq[3]); qinvR(tq, 0, L.Q, k, L.Q, j); logq(tv, 6, tq[0], tq[1], tq[2], tq[3]);
      for (let a = 0; a < 3; a++) { this.x[o + a] = tv[a]; this.v[o + a] = clamp(tv[3 + a] / dt - tv[6 + a] * dr, -6, 6); }
    } this.v[1] += clamp(f2, -3, 3); for (let a = 0; a < 3; a++) { this.hx[a] = this.hs[a] - L.H[g * 3 + a]; this.hv[a] = clamp((this.hs[a] - this.h1[a]) / dt - (L.H[n * 3 + a] - L.H[g * 3 + a]) * dr + (a === 0 ? f0 : a === 2 ? f1 : 0), -1.6, 1.6); } this.f = f;
  }
  // captured frames are 1/30 s apart: read between them with a cubic, so slow playback stays smooth
  sample() {
    const L = this.lib, Q = L.Q, g = floor(this.f), t = this.f - g, c = L.clips[L.co[g]], n = min(g + 1, c.b), m = max(g - 1, c.a), e = min(g + 2, c.b), t2 = t * t, t3 = t2 * t, wa = (-t3 + 2 * t2 - t) / 2, wb = (3 * t3 - 5 * t2 + 2) / 2, wc = (-3 * t3 + 4 * t2 + t) / 2, wd = (t3 - t2) / 2, q = this.q;
    for (let i = 0; i < 88; i += 4) { const a = m * 88 + i, b = g * 88 + i, d = n * 88 + i, k = e * 88 + i, bx = Q[b], by = Q[b + 1], bz = Q[b + 2], bw = Q[b + 3], sa = Q[a] * bx + Q[a + 1] * by + Q[a + 2] * bz + Q[a + 3] * bw < 0 ? -wa : wa, sc = Q[d] * bx + Q[d + 1] * by + Q[d + 2] * bz + Q[d + 3] * bw < 0 ? -wc : wc, sd = Q[k] * bx + Q[k + 1] * by + Q[k + 2] * bz + Q[k + 3] * bw < 0 ? -wd : wd, x = sa * Q[a] + wb * bx + sc * Q[d] + sd * Q[k], y = sa * Q[a + 1] + wb * by + sc * Q[d + 1] + sd * Q[k + 1], z = sa * Q[a + 2] + wb * bz + sc * Q[d + 2] + sd * Q[k + 2], w = sa * Q[a + 3] + wb * bw + sc * Q[d + 3] + sd * Q[k + 3], l = 1 / sqrt(x * x + y * y + z * z + w * w); q[i] = x * l; q[i + 1] = y * l; q[i + 2] = z * l; q[i + 3] = w * l; }
    for (let a = 0; a < 3; a++) this.h[a] = wa * L.H[m * 3 + a] + wb * L.H[g * 3 + a] + wc * L.H[n * 3 + a] + wd * L.H[e * 3 + a];
  }
  at(f, k) { const L = this.lib, R = L.R, g = floor(f), c = L.clips[L.co[g]], t = f - g, m = max(g - 1, c.a), n = min(g + 1, c.b), e = min(g + 2, c.b), t2 = t * t, t3 = t2 * t; return ((-t3 + 2 * t2 - t) * R[m * 3 + k] + (3 * t3 - 5 * t2 + 2) * R[g * 3 + k] + (-3 * t3 + 4 * t2 + t) * R[n * 3 + k] + (t3 - t2) * R[e * 3 + k]) / 2; }
  // advance; returns false when the clip has run out. this.vel = root motion this step in leg lengths and radians, in the body's own frame
  tick(dt) {
    const L = this.lib, c = L.clips[L.co[floor(this.f)]], f1 = clamp(this.f + dt * FPS * this.rate, c.a, c.b), y = this.at(this.f, 2), dx = this.at(f1, 0) - this.at(this.f, 0), dz = this.at(f1, 1) - this.at(this.f, 1); this.vel[0] = dx * cos(y) - dz * sin(y); this.vel[1] = dx * sin(y) + dz * cos(y); this.vel[2] = this.at(f1, 2) - y; this.f = f1; this.dt = dt; this.sample();
    // inertialise
    const Y = 1.3863 / this.hl, e = exp(-Y * dt), X = this.x, V = this.v; this.s1.set(this.s); this.h1.set(this.hs);
    for (let i = 0; i < 66; i++) { const j = V[i] + X[i] * Y; X[i] = e * (X[i] + j * dt); V[i] = e * (V[i] - j * Y * dt); } for (let i = 0; i < 3; i++) { const j = this.hv[i] + this.hx[i] * Y; this.hx[i] = e * (this.hx[i] + j * dt); this.hv[i] = e * (this.hv[i] - j * Y * dt); this.hs[i] = this.h[i] + this.hx[i]; }
    for (let b = 0; b < NB; b++) { const i = b * 3, x = X[i], y = X[i + 1], z = X[i + 2], a = sqrt(x * x + y * y + z * z); if (a < 1e-5) { this.s.set(this.q.subarray(b * 4, b * 4 + 4), b * 4); continue; } const s = sin(a / 2) / a; tq[0] = x * s; tq[1] = y * s; tq[2] = z * s; tq[3] = cos(a / 2); qmul(this.s, b * 4, tq, 0, this.q, b * 4); }
    return this.rate >= 0 ? f1 < c.b - .01 : f1 > c.a + .01;
  }
  contact(s) { return this.lib.C[floor(this.f)] >> s & 1; }
}
function qinvR(o, i, a, j, b, k) { const bx = -b[k], by = -b[k + 1], bz = -b[k + 2], bw = b[k + 3], ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3]; o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz; }
