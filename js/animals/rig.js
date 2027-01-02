// Skeletons. Every joint turns in the animal's own axes (x left, y up, z forward) about its rest position, so poses read like
// anatomy and the same code drives museum scans, sculpted models and sampled animation.
export class Rig {
  constructor(meta, bin) {
    const J = meta.joints, n = this.n = J.length; this.names = {}; this.par = new Int16Array(n); this.j = new Float32Array(n * 3); J.forEach(([name, p, x, y, z], i) => { this.names[name] = i; this.par[i] = p; this.j.set([x, y, z], i * 3); });
    this.q = new Float32Array(n * 4); this.t = new Float32Array(3); this.Q = new Float32Array(n * 4); this.T = new Float32Array(n * 3); this.clips = {};
    for (const [k, c] of Object.entries(meta.clips || {})) this.clips[k] = { frames: c.frames, dur: c.dur, q: new Int16Array(bin, c.q, c.frames * n * 4), t: new Float32Array(bin, c.tr, c.frames * 3) }; this.reset();
  }
  has(name) { return name in this.names; }
  reset() { const q = this.q; q.fill(0); for (let i = 3; i < q.length; i += 4) q[i] = 1; this.t.fill(0); return this; }
  /** Blends in a sampled clip at time s (loops). w: weight against what is already there. only: list of joint names to touch. */
  clip(name, s, w = 1, only) {
    const c = this.clips[name]; if (!c) return this; const F = c.frames - 1, f = ((s / c.dur % 1) + 1) % 1 * F, a = Math.floor(f), k = f - a, A = a * this.n * 4, B = Math.min(a + 1, F) * this.n * 4, q = this.q, C = c.q;
    const one = i => { const o = i * 4; let x = (C[A + o] + (C[B + o] - C[A + o]) * k), y = (C[A + o + 1] + (C[B + o + 1] - C[A + o + 1]) * k), z = (C[A + o + 2] + (C[B + o + 2] - C[A + o + 2]) * k), v = (C[A + o + 3] + (C[B + o + 3] - C[A + o + 3]) * k); let l = 1 / Math.hypot(x, y, z, v); if (x * q[o] + y * q[o + 1] + z * q[o + 2] + v * q[o + 3] < 0) l = -l; x = q[o] + (x * l - q[o]) * w; y = q[o + 1] + (y * l - q[o + 1]) * w; z = q[o + 2] + (z * l - q[o + 2]) * w; v = q[o + 3] + (v * l - q[o + 3]) * w; l = 1 / Math.hypot(x, y, z, v); q[o] = x * l; q[o + 1] = y * l; q[o + 2] = z * l; q[o + 3] = v * l; };
    if (only) for (const m of only) { const i = this.names[m]; if (i !== undefined) one(i); } else { for (let i = 0; i < this.n; i++) one(i); for (let i = 0; i < 3; i++) this.t[i] += ((c.t[a * 3 + i] + (c.t[Math.min(a + 1, F) * 3 + i] - c.t[a * 3 + i]) * k) - this.t[i]) * w; } return this;
  }
  /** Turns a joint by pitch (x, nose down positive), yaw (y, to the animal's left positive) and roll (z), after what it already does. */
  turn(name, x, y = 0, z = 0) { const i = typeof name === 'number' ? name : this.names[name]; if (i === undefined) return this; const a = x * .5, b = y * .5, c = z * .5, sx = Math.sin(a), cx = Math.cos(a), sy = Math.sin(b), cy = Math.cos(b), sz = Math.sin(c), cz = Math.cos(c); /* Ry * Rx * Rz */ const px = cy * sx * cz + sy * cx * sz, py = sy * cx * cz - cy * sx * sz, pz = cy * cx * sz - sy * sx * cz, pw = cy * cx * cz + sy * sx * sz, o = i * 4, q = this.q, x0 = q[o], y0 = q[o + 1], z0 = q[o + 2], w0 = q[o + 3]; q[o] = pw * x0 + px * w0 + py * z0 - pz * y0; q[o + 1] = pw * y0 - px * z0 + py * w0 + pz * x0; q[o + 2] = pw * z0 + px * y0 - py * x0 + pz * w0; q[o + 3] = pw * w0 - px * x0 - py * y0 - pz * z0; return this; }
  /** Composes joints into model-space rotations and translations. */
  solve() {
    const { n, par, j, q, Q, T, t } = this; for (let i = 0; i < n; i++) { const o = i * 4, k = i * 3, p = par[i], ax = q[o], ay = q[o + 1], az = q[o + 2], aw = q[o + 3], jx = j[k], jy = j[k + 1], jz = j[k + 2]; let bx, by, bz; if (p < 0) { Q[o] = ax; Q[o + 1] = ay; Q[o + 2] = az; Q[o + 3] = aw; bx = jx + t[0]; by = jy + t[1]; bz = jz + t[2]; } else { const P = p * 4, x = Q[P], y = Q[P + 1], z = Q[P + 2], w = Q[P + 3]; Q[o] = w * ax + x * aw + y * az - z * ay; Q[o + 1] = w * ay - x * az + y * aw + z * ax; Q[o + 2] = w * az + x * ay - y * ax + z * aw; Q[o + 3] = w * aw - x * ax - y * ay - z * az; const cx = 2 * (y * jz - z * jy), cy = 2 * (z * jx - x * jz), cz = 2 * (x * jy - y * jx); bx = jx + w * cx + y * cz - z * cy + T[p * 3]; by = jy + w * cy + z * cx - x * cz + T[p * 3 + 1]; bz = jz + w * cz + x * cy - y * cx + T[p * 3 + 2]; }
      const x = Q[o], y = Q[o + 1], z = Q[o + 2], w = Q[o + 3], cx = 2 * (y * jz - z * jy), cy = 2 * (z * jx - x * jz), cz = 2 * (x * jy - y * jx); T[k] = bx - (jx + w * cx + y * cz - z * cy); T[k + 1] = by - (jy + w * cy + z * cx - x * cz); T[k + 2] = bz - (jz + w * cz + x * cy - y * cx); } return this;
  }
  /** Writes 3x4 rows for the GPU. Returns the number of floats written. */
  write(out, off) { const { n, Q, T } = this; for (let i = 0; i < n; i++) { const o = i * 4, k = i * 3, x = Q[o], y = Q[o + 1], z = Q[o + 2], w = Q[o + 3], f = off + i * 12; out[f] = 1 - 2 * (y * y + z * z); out[f + 1] = 2 * (x * y - w * z); out[f + 2] = 2 * (x * z + w * y); out[f + 3] = T[k]; out[f + 4] = 2 * (x * y + w * z); out[f + 5] = 1 - 2 * (x * x + z * z); out[f + 6] = 2 * (y * z - w * x); out[f + 7] = T[k + 1]; out[f + 8] = 2 * (x * z - w * y); out[f + 9] = 2 * (y * z + w * x); out[f + 10] = 1 - 2 * (x * x + y * y); out[f + 11] = T[k + 2]; } return n * 12; }
  /** Where a rest-space point has gone, following one joint. */
  point(name, x, y, z, o = [0, 0, 0]) { const i = typeof name === 'number' ? name : this.names[name], a = i * 4, k = i * 3, qx = this.Q[a], qy = this.Q[a + 1], qz = this.Q[a + 2], w = this.Q[a + 3], cx = 2 * (qy * z - qz * y), cy = 2 * (qz * x - qx * z), cz = 2 * (qx * y - qy * x); o[0] = x + w * cx + qy * cz - qz * cy + this.T[k]; o[1] = y + w * cy + qz * cx - qx * cz + this.T[k + 1]; o[2] = z + w * cz + qx * cy - qy * cx + this.T[k + 2]; return o; }
}
/** Opens one animal from the pack: typed views ready for the GPU plus its rig. */
export function unpackAnimal(meta, bin) {
  const { lo, hi } = meta, lods = meta.lods.map(l => { const n = l.verts, P = new Int16Array(bin, l.pos, n * 4), pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) pos[i * 3 + c] = lo[c] + (P[i * 4 + c] / 32767 * .5 + .5) * (hi[c] - lo[c]); return { n, tris: l.tris, pos, nor: new Int8Array(bin, l.nor, n * 4), uv: new Uint16Array(bin, l.uv, n * 2), bi: new Uint8Array(bin, l.bi, n * 4), bw: new Uint8Array(bin, l.bw, n * 4), dat: new Uint8Array(bin, l.dat, n * 4), idx: new Uint16Array(bin, l.idx, l.tris * 3) }; }); return { lods, rig: new Rig(meta, bin), lo, hi, meta };
}
