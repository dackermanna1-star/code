// Bones, clips and pose arithmetic for people and for what used to be people. Everything runs on flat
// arrays: a pose is sampled, layered, bent with inverse kinematics and written straight to a texture.
import * as THREE from 'three';
import { assets } from '../core/assets.js';
import { flipUv } from '../render/skin.js';
import { clamp } from '../core/math.js';

export const NB = 81, ROOT = 80;
export const B = {}; // short bone name -> index
let names = null, parent = null, order = null; const subs = new Map();
const short = (n) => n.replace(/^Bip01[ _]?/, '').replace(/ /g, '_') || 'root';

// ---- quaternions and vectors in flat arrays ------------------------------------------------------------
export function qmul(o, oi, a, ai, b, bi) { const ax = a[ai], ay = a[ai + 1], az = a[ai + 2], aw = a[ai + 3], bx = b[bi], by = b[bi + 1], bz = b[bi + 2], bw = b[bi + 3]; o[oi] = aw * bx + ax * bw + ay * bz - az * by; o[oi + 1] = aw * by - ax * bz + ay * bw + az * bx; o[oi + 2] = aw * bz + ax * by - ay * bx + az * bw; o[oi + 3] = aw * bw - ax * bx - ay * by - az * bz; return o; }
export function qinv(o, oi, a, ai) { o[oi] = -a[ai]; o[oi + 1] = -a[ai + 1]; o[oi + 2] = -a[ai + 2]; o[oi + 3] = a[ai + 3]; return o; }
export function qrot(o, oi, q, qi, x, y, z) { const qx = q[qi], qy = q[qi + 1], qz = q[qi + 2], qw = q[qi + 3], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x); o[oi] = x + qw * tx + qy * tz - qz * ty; o[oi + 1] = y + qw * ty + qz * tx - qx * tz; o[oi + 2] = z + qw * tz + qx * ty - qy * tx; return o; }
export function qaxis(o, x, y, z, a) { const s = Math.sin(a / 2); o[0] = x * s; o[1] = y * s; o[2] = z * s; o[3] = Math.cos(a / 2); return o; }
export function qnorm(o, i = 0) { const l = 1 / Math.max(1e-9, Math.hypot(o[i], o[i + 1], o[i + 2], o[i + 3])); o[i] *= l; o[i + 1] *= l; o[i + 2] *= l; o[i + 3] *= l; return o; }
// shortest turn from unit vector a to unit vector b, scaled by k and limited to max radians
export function qfromto(o, ax, ay, az, bx, by, bz, k = 1, max = 9) { let cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx; const s = Math.hypot(cx, cy, cz), c = ax * bx + ay * by + az * bz; if (s < 1e-6) { if (c > 0) { o[0] = o[1] = o[2] = 0; o[3] = 1; return 0; } cx = 0; cy = 1; cz = 0; } else { cx /= s; cy /= s; cz /= s; } const an = Math.min(Math.atan2(s, c) * k, max); qaxis(o, cx, cy, cz, an); return an; }
export function nlerp(o, oi, a, ai, b, bi, t) { const d = a[ai] * b[bi] + a[ai + 1] * b[bi + 1] + a[ai + 2] * b[bi + 2] + a[ai + 3] * b[bi + 3], s = d < 0 ? -t : t, u = 1 - t; const x = a[ai] * u + b[bi] * s, y = a[ai + 1] * u + b[bi + 1] * s, z = a[ai + 2] * u + b[bi + 2] * s, w = a[ai + 3] * u + b[bi + 3] * s, l = 1 / Math.max(1e-9, Math.hypot(x, y, z, w)); o[oi] = x * l; o[oi + 1] = y * l; o[oi + 2] = z * l; o[oi + 3] = w * l; return o; }

// ---- bodies ------------------------------------------------------------------------------------------------
export function subtree(b) { let l = subs.get(b); if (!l) { const on = new Uint8Array(NB); on[b] = 1; l = []; for (const i of order) if (i !== b && parent[i] >= 0 && on[parent[i]]) { on[i] = 1; l.push(i); } subs.set(b, l); } return l; }
export const parentOf = (i) => parent[i];
function canon(sk) { // the first body defines the bone numbering
  names = sk.bones.map((b) => short(b.name)); names[ROOT] = 'root'; names.forEach((n, i) => (B[n] = i)); parent = new Int16Array(NB).fill(-1); sk.bones.forEach((b, i) => { const p = b.parent ? short(b.parent.name) : ''; parent[i] = B[p] ?? ROOT; }); parent[ROOT] = -1; order = [ROOT]; const done = new Uint8Array(NB); done[ROOT] = 1; let grew = true; while (grew) { grew = false; for (let i = 0; i < 80; i++) if (!done[i] && done[parent[i]]) { done[i] = 1; order.push(i); grew = true; } }
}
const bodies = new Map();
export function loadBody(id) {
  let p = bodies.get(id); if (p) return p; p = (async () => {
    const g = await assets.glb(`char/${id}.glb`); let m = null, root = null; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isSkinnedMesh) m = o; if (o.name === 'Bip01') root = o; }); const sk = m.skeleton; if (!names) canon(sk); if (!root) root = sk.bones[0].parent;
    const n = sk.bones.length, map = new Int16Array(n), lp = new Float32Array(NB * 3), lq = new Float32Array(NB * 4), ib = new Float32Array(n * 16); sk.bones.forEach((b, i) => { const c = B[short(b.name)]; map[i] = c; lp.set(b.position.toArray(), c * 3); lq.set(b.quaternion.toArray(), c * 4); ib.set(sk.boneInverses[i].elements, i * 16); }); lp.set(root.position.toArray(), ROOT * 3); lq.set(root.quaternion.toArray(), ROOT * 4);
    const geo = m.geometry; flipUv(geo); const body = { id, geo, bindMatrix: m.bindMatrix.clone(), n, map, lp, lq, ib, hip: lp[ROOT * 3 + 1], skeleton: sk }; fixBind(body); return body;
  })(); bodies.set(id, p); return p;
}
// what the halls do to proportions: [bone pattern, stretch of the bone, bulk]
const WARPS = {
  thin: { hip: 1.03, l: [[/UpperArm/, 1.08], [/Forearm/, 1.2], [/Finger/, 1.28], [/Neck/, 1.3], [/Calf/, 1.05]], b: [] },
  spider: { hip: 1.0, l: [[/UpperArm/, 1.22], [/Forearm/, 1.34], [/Finger/, 1.45], [/Neck/, 1.4], [/Thigh/, 1.12], [/Calf/, 1.2]], b: [] },
  brute: { hip: 1.13, l: [[/UpperArm/, 1.05], [/Forearm/, 1.02]], b: [[/^(Pelvis|Spine)$/, 1.14], [/^Spine[12]$/, 1.27], [/Clavicle/, 1.24], [/UpperArm/, 1.34], [/Forearm/, 1.5], [/Hand|Finger/, 1.42], [/Neck/, 1.22], [/Thigh/, 1.2], [/Calf/, 1.14], [/Foot|Toe/, 1.1]] },
  heavy: { hip: 1.04, l: [], b: [[/^(Pelvis|Spine)$/, 1.07], [/^Spine[12]$/, 1.13], [/Clavicle/, 1.1], [/UpperArm/, 1.16], [/Forearm/, 1.14], [/Hand|Finger/, 1.05], [/Neck/, 1.1], [/Thigh/, 1.1], [/Calf/, 1.1], [/Foot|Toe/, 1.06]] },
};
export async function loadVariant(id, kind) {
  const b = await loadBody(id); if (!kind) return b; const key = id + '~' + kind; let v = bodies.get(key); if (v) return v; const w = WARPS[kind], bulk = new Float32Array(NB).fill(1), lp = b.lp.slice(); for (const [r, k] of w.b) names.forEach((n, i) => { if (r.test(n)) bulk[i] = k; });
  for (let i = 0; i < NB; i++) { if (i === ROOT) continue; const p = parent[i]; let k = p >= 0 ? bulk[p] : 1; for (const [r, m] of w.l) if (p >= 0 && r.test(names[p]) && !/Finger/.test(names[p])) k *= m; if (/Finger/.test(names[i]) && /Finger/.test(names[p])) for (const [r, m] of w.l) if (r.test('Finger')) k *= m; for (let j = 0; j < 3; j++) lp[i * 3 + j] *= k; }
  v = { ...b, id: key, lp, bulk: w.b.length ? bulk : null, hip: b.hip * w.hip, hands: null, bp0: b.bp }; v.lp[ROOT * 3 + 1] = v.hip; const P = new Pose(v); P.lq.set(b.lq); P.root[1] = v.hip; P.fk(); v.bp = P.wp.slice(); bodies.set(key, v); return v;
}
// world pose of the bind stance: used for hit shapes, look axes and ragdoll frames
function fixBind(b) { const P = new Pose(b); P.lq.set(b.lq); P.fk(); b.bq = P.wq.slice(); b.bp = P.wp.slice(); b.top = b.bp[B.Head * 3 + 1] + 0.17; const h = b.map.indexOf(B.Spine1), w = new THREE.Matrix4().compose(new THREE.Vector3(...b.bp.subarray(B.Spine1 * 3, B.Spine1 * 3 + 3)), new THREE.Quaternion(...b.bq.subarray(B.Spine1 * 4, B.Spine1 * 4 + 4)), new THREE.Vector3(1, 1, 1)); b.rest = w.multiply(new THREE.Matrix4().fromArray(b.ib, h * 16)); }

// ---- clips ------------------------------------------------------------------------------------------------------
const FPS = 30, sets = new Map();
export function loadSet(name) { // bone numbers come from a body, so one has to be there first
  let p = sets.get(name); if (p) return p; p = Promise.all([assets.glb(`anim/${name}.glb`), names ? 0 : bodies.size ? bodies.values().next().value : loadBody('male_adult_01')]).then(([g]) => {
    const out = {}, meta = ((g.asset && g.asset.extras) || {}).clips || {}; for (const a of g.animations) {
      const key = a.name.replace(/^.*\|/, ''), n = Math.max(2, Math.round(a.duration * FPS) + 1), tr = [], bones = []; let root = null; for (const t of a.tracks) { const m = /^(.*)\.(quaternion|position)$/.exec(t.name); if (!m) continue; const bn = short(m[1]); if (B[bn] === undefined) continue; if (m[2] === 'position') { if (bn === 'root') root = t.createInterpolant(new Float32Array(3)); } else { bones.push(B[bn]); tr.push(t.createInterpolant(new Float32Array(4))); } }
      const nb = bones.length, q = new Float32Array(n * nb * 4), r = root ? new Float32Array(n * 3) : null; for (let f = 0; f < n; f++) { const t = Math.min(a.duration, (f / (n - 1)) * a.duration); for (let j = 0; j < nb; j++) { const v = tr[j].evaluate(t), o = (f * nb + j) * 4; q[o] = v[0]; q[o + 1] = v[1]; q[o + 2] = v[2]; q[o + 3] = v[3]; qnorm(q, o); if (f > 0) { const p = o - nb * 4; if (q[o] * q[p] + q[o + 1] * q[p + 1] + q[o + 2] * q[p + 2] + q[o + 3] * q[p + 3] < 0) { q[o] *= -1; q[o + 1] *= -1; q[o + 2] *= -1; q[o + 3] *= -1; } } } if (r) { const v = root.evaluate(t); r[f * 3] = v[0]; r[f * 3 + 1] = v[1]; r[f * 3 + 2] = v[2]; } }
      const m = meta[key] || {}; out[key] = { key, n, nb, bones: Uint8Array.from(bones), q, root: r, dur: a.duration, speed: m.speed || 0, meta: m };
    } return out;
  }); sets.set(name, p); return p;
}

// ---- a pose ----------------------------------------------------------------------------------------------------------
const qa = new Float32Array(4), qb = new Float32Array(4), qc = new Float32Array(4), va = new Float32Array(3), vb = new Float32Array(3);
export class Pose {
  constructor(body) { this.body = body; this.lq = new Float32Array(NB * 4); this.wq = new Float32Array(NB * 4); this.wp = new Float32Array(NB * 3); this.aw = new Float32Array(NB); this.root = new Float32Array(3); this.rw = 0; this.q = new Float32Array([0, 0, 0, 1]); this.p = new Float32Array(3); this.s = 1; this.root[1] = body.hip; }
  begin() { this.lq.fill(0); this.aw.fill(0); this.root.fill(0); this.rw = 0; }
  // adds a clip at normalised time u with weight w
  add(c, u, w, loop = true) {
    if (w <= 0) return; const f = (loop ? u - Math.floor(u) : clamp(u)) * (c.n - 1), i = Math.min(c.n - 2, Math.floor(f)), k = f - i, nb = c.nb, q = c.q, L = this.lq; for (let j = 0; j < nb; j++) { const b = c.bones[j], a = (i * nb + j) * 4, d = a + nb * 4, o = b * 4; let x = q[a] + (q[d] - q[a]) * k, y = q[a + 1] + (q[d + 1] - q[a + 1]) * k, z = q[a + 2] + (q[d + 2] - q[a + 2]) * k, v = q[a + 3] + (q[d + 3] - q[a + 3]) * k; const s = this.aw[b] > 0 && x * L[o] + y * L[o + 1] + z * L[o + 2] + v * L[o + 3] < 0 ? -w : w; L[o] += x * s; L[o + 1] += y * s; L[o + 2] += z * s; L[o + 3] += v * s; this.aw[b] += w; }
    if (c.root) { const a = i * 3, r = c.root, h = this.body.hip / REFHIP; for (let j = 0; j < 3; j++) this.root[j] += (r[a + j] + (r[a + 3 + j] - r[a + j]) * k) * w * h; this.rw += w; }
  }
  end() { const L = this.lq, R = this.body.lq; for (let b = 0; b < NB; b++) { const o = b * 4; if (this.aw[b] > 1e-5) qnorm(L, o); else { L[o] = R[o]; L[o + 1] = R[o + 1]; L[o + 2] = R[o + 2]; L[o + 3] = R[o + 3]; } } if (this.rw > 1e-5) for (let j = 0; j < 3; j++) this.root[j] /= this.rw; else { this.root[0] = 0; this.root[1] = this.body.hip; this.root[2] = 0; } }
  // replaces the bones the clip knows about
  over(c, u, w, loop = true) { if (w <= 0.001) return; const f = (loop ? u - Math.floor(u) : clamp(u)) * (c.n - 1), i = Math.min(c.n - 2, Math.floor(f)), k = f - i, nb = c.nb; for (let j = 0; j < nb; j++) { const a = (i * nb + j) * 4; nlerp(qa, 0, c.q, a, c.q, a + nb * 4, k); const o = c.bones[j] * 4; nlerp(this.lq, o, this.lq, o, qa, 0, w); } }
  fk() {
    const { lq, wq, wp, s } = this, lp = this.body.lp; qmul(wq, ROOT * 4, this.q, 0, lq, ROOT * 4); qrot(wp, ROOT * 3, this.q, 0, this.root[0] * s, this.root[1] * s, this.root[2] * s); for (let j = 0; j < 3; j++) wp[ROOT * 3 + j] += this.p[j];
    for (let n = 1; n < order.length; n++) { const i = order[n], p = parent[i]; qmul(wq, i * 4, wq, p * 4, lq, i * 4); qrot(wp, i * 3, wq, p * 4, lp[i * 3] * s, lp[i * 3 + 1] * s, lp[i * 3 + 2] * s); wp[i * 3] += wp[p * 3]; wp[i * 3 + 1] += wp[p * 3 + 1]; wp[i * 3 + 2] += wp[p * 3 + 2]; }
  }
  // children of b after b's world rotation changed
  down(b) { const { lq, wq, wp, s } = this, lp = this.body.lp; for (const i of subtree(b)) { const p = parent[i]; qmul(wq, i * 4, wq, p * 4, lq, i * 4); qrot(wp, i * 3, wq, p * 4, lp[i * 3] * s, lp[i * 3 + 1] * s, lp[i * 3 + 2] * s); wp[i * 3] += wp[p * 3]; wp[i * 3 + 1] += wp[p * 3 + 1]; wp[i * 3 + 2] += wp[p * 3 + 2]; } }
  // the local rotation that produces the current world rotation of b
  local(b) { qinv(qb, 0, this.wq, parent[b] * 4); qmul(this.lq, b * 4, qb, 0, this.wq, b * 4); qnorm(this.lq, b * 4); }
  // turns bone b by world-space quaternion q (array), children follow
  turn(b, q) { qmul(qc, 0, q, 0, this.wq, b * 4); this.wq[b * 4] = qc[0]; this.wq[b * 4 + 1] = qc[1]; this.wq[b * 4 + 2] = qc[2]; this.wq[b * 4 + 3] = qc[3]; this.local(b); this.down(b); }
  set(b, q, i = 0) { this.wq[b * 4] = q[i]; this.wq[b * 4 + 1] = q[i + 1]; this.wq[b * 4 + 2] = q[i + 2]; this.wq[b * 4 + 3] = q[i + 3]; this.local(b); this.down(b); }
  // two-bone reach: joint u, joint m, tip e goes to (x,y,z). bias pushes the middle joint towards a direction
  reach(u, m, e, x, y, z, bx = 0, by = 0, bz = 0, w = 1) {
    const P = this.wp, ux = P[u * 3], uy = P[u * 3 + 1], uz = P[u * 3 + 2]; let mx = P[m * 3] - ux, my = P[m * 3 + 1] - uy, mz = P[m * 3 + 2] - uz; const ex = P[e * 3], ey = P[e * 3 + 1], ez = P[e * 3 + 2], a = Math.hypot(mx, my, mz), b = Math.hypot(ex - P[m * 3], ey - P[m * 3 + 1], ez - P[m * 3 + 2]); if (w < 1) { x = ex + (x - ex) * w; y = ey + (y - ey) * w; z = ez + (z - ez) * w; }
    let dx = x - ux, dy = y - uy, dz = z - uz; const D = Math.hypot(dx, dy, dz) || 1e-6, d = clamp(D, Math.abs(a - b) + 0.004, (a + b) * 0.998); dx /= D; dy /= D; dz /= D; const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sa = Math.sqrt(1 - ca * ca); let px = mx / a + bx, py = my / a + by, pz = mz / a + bz; const k = px * dx + py * dy + pz * dz; px -= dx * k; py -= dy * k; pz -= dz * k; let l = Math.hypot(px, py, pz); if (l < 1e-4) { px = -dz; py = 0; pz = dx; l = Math.hypot(px, pz) || 1; } px /= l; py /= l; pz /= l;
    const nx = dx * ca + px * sa, ny = dy * ca + py * sa, nz = dz * ca + pz * sa; qfromto(qa, mx / a, my / a, mz / a, nx, ny, nz); this.turn(u, qa); mx = P[m * 3]; my = P[m * 3 + 1]; mz = P[m * 3 + 2]; const tx = ux + dx * d - mx, ty = uy + dy * d - my, tz = uz + dz * d - mz, tl = Math.hypot(tx, ty, tz) || 1, cx = P[e * 3] - mx, cy = P[e * 3 + 1] - my, cz = P[e * 3 + 2] - mz, cl = Math.hypot(cx, cy, cz) || 1; qfromto(qa, cx / cl, cy / cl, cz / cl, tx / tl, ty / tl, tz / tl); this.turn(m, qa);
  }
  copy(o) { this.lq.set(o.lq); this.root.set(o.root); }
  // blend towards another pose's local rotations (get-ups, settling)
  mix(lq, root, w) { for (let b = 0; b < NB; b++) nlerp(this.lq, b * 4, this.lq, b * 4, lq, b * 4, w); if (root) for (let j = 0; j < 3; j++) this.root[j] += (root[j] - this.root[j]) * w; }
  at(b, o) { o.x = this.wp[b * 3]; o.y = this.wp[b * 3 + 1]; o.z = this.wp[b * 3 + 2]; return o; }
}
const REFHIP = 0.8961110091325827;

// ---- bone textures: this frame's and last frame's matrices trade places -------------------------------------------------
export class PoseTex {
  constructor(body) {
    this.body = body; const n = body.n, size = Math.max(4, Math.ceil(Math.sqrt(n * 4) / 4) * 4), mk = () => { const d = new Float32Array(size * size * 4), t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return { d, t }; }; this.a = mk(); this.b = mk(); this.fresh = true; this.gone = null;
    // a skeleton that only carries the texture, so that three's own skinning and the shadow twin find it
    const sk = (this.sk = new THREE.Skeleton(Array.from({ length: n }, () => FAKE), Array.from({ length: n }, () => IDM))); sk.update = () => {}; sk.boneMatrices = this.a.d; sk.boneTexture = this.a.t;
  }
  // gone: Uint8Array(NB) of bones that have been shot off
  write(P, wq = P.wq, wp = P.wp, s = P.s) {
    const p = this.a; this.a = this.b; this.b = p; const o = this.a.d, { map, ib, n } = this.body, G = this.gone, K = this.body.bulk; for (let i = 0; i < n; i++) {
      let b = map[i], k = K ? s * K[b] : s; if (G && G[b]) { b = G[b] - 1; k = 1e-5; } const q = b * 4, x = wq[q], y = wq[q + 1], z = wq[q + 2], w = wq[q + 3]; const r0 = (1 - 2 * (y * y + z * z)) * k, r1 = 2 * (x * y + z * w) * k, r2 = 2 * (x * z - y * w) * k, r4 = 2 * (x * y - z * w) * k, r5 = (1 - 2 * (x * x + z * z)) * k, r6 = 2 * (y * z + x * w) * k, r8 = 2 * (x * z + y * w) * k, r9 = 2 * (y * z - x * w) * k, r10 = (1 - 2 * (x * x + y * y)) * k, tx = wp[b * 3], ty = wp[b * 3 + 1], tz = wp[b * 3 + 2], I = i * 16;
      for (let c = 0; c < 4; c++) { const a0 = ib[I + c * 4], a1 = ib[I + c * 4 + 1], a2 = ib[I + c * 4 + 2], a3 = ib[I + c * 4 + 3]; o[I + c * 4] = r0 * a0 + r4 * a1 + r8 * a2 + tx * a3; o[I + c * 4 + 1] = r1 * a0 + r5 * a1 + r9 * a2 + ty * a3; o[I + c * 4 + 2] = r2 * a0 + r6 * a1 + r10 * a2 + tz * a3; o[I + c * 4 + 3] = a3; }
    }
    this.a.t.needsUpdate = true; if (this.fresh) { this.b.d.set(o); this.b.t.needsUpdate = true; this.fresh = false; } this.sk.boneMatrices = o; this.sk.boneTexture = this.a.t;
  }
  // nothing moved: last frame's matrices must catch up once, then no more uploads
  still() { if (this.same === this.a) return; this.same = this.a; this.b.d.set(this.a.d); this.b.t.needsUpdate = true; }
  get prev() { return this.b.t; }
  dispose() { this.a.t.dispose(); this.b.t.dispose(); }
}
const FAKE = new THREE.Bone(), IDM = new THREE.Matrix4();
export { va, vb };
