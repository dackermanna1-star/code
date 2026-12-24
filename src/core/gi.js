// Runtime side of the baked light transport: mixes sky patches, sun bounce and every lamp group into two small 3D textures, a slice of work per frame.
import * as THREE from 'three';
import { G } from './glsl.js'; import { VOL, ROOMS } from '../house/plan.js';
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer); const half = x => { if (x < 6.2e-5) return 0; if (x > 60000) x = 60000; f32[0] = x; return (u32[0] >>> 13) - 114688; };
export class GI {
  static async load(base) {
    const g = new GI(); const [m, b] = await Promise.all([fetch(base + 'assets/gi.json').then(r => r.json()), fetch(base + 'assets/gi.bin').then(r => new Response(r.body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())]); g.m = m; const raw = g.raw = new Uint8Array(b); const un = (o, n) => { let p = 0; for (let i = o; i < o + n; i++)raw[i] = p = (raw[i] + p) & 255; }; un(0, m.n); for (const c of m.ch) { const n = (c.r[3] - c.r[0]) * (c.r[4] - c.r[1]) * (c.r[5] - c.r[2]); for (let j = 0; j < 6; j++)un(c.off + j * n, n); }
    const [X, Y, Z] = m.dim, n = g.n = m.n; g.A = new Float32Array(n * 3); g.L = new Float32Array(n * 3); g.ha = new Uint16Array(n * 4); g.hb = new Uint8Array(n * 4); g.sq = new Float32Array(256); for (let i = 0; i < 256; i++)g.sq[i] = (i / 254) ** 2;
    const t3 = (d, f, ty, fl) => { const t = new THREE.Data3DTexture(d, X, Y, Z); t.format = f; t.type = ty; t.minFilter = t.magFilter = fl; t.unpackAlignment = 1; t.needsUpdate = true; return t; }; g.tA = t3(g.ha, THREE.RGBAFormat, THREE.HalfFloatType, THREE.LinearFilter); g.tB = t3(g.hb, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter);
    const R = new Uint8Array(n); let k = 0; for (let z = 0; z < Z; z++)for (let y = 0; y < Y; y++)for (let x = 0; x < X; x++, k++) { const p = [m.min[0] + (x + .5) * m.cell, m.min[1] + (y + .5) * m.cell, m.min[2] + (z + .5) * m.cell]; for (const r of ROOMS) if (r.slot && p[0] > r.min[0] && p[0] < r.max[0] && p[1] >= r.min[1] - .3 && p[1] < r.max[1] + .5 && p[2] > r.min[2] && p[2] < r.max[2]) { R[k] = r.slot + 1; break; } }
    G.uRoomTex.value = t3(R, THREE.RedFormat, THREE.UnsignedByteType, THREE.NearestFilter); G.uVolA.value = g.tA; G.uVolB.value = g.tB; G.uVolMin.value.set(...m.min); G.uVolDim.value.set(X, Y, Z); G.uVolInv.value.set(1 / (X * m.cell), 1 / (Y * m.cell), 1 / (Z * m.cell)); g.lamps = {}; m.ch.forEach((c, i) => { if (c.room) g.lamps[c.room] = { ch: i, k: 0, t: 0, col: new THREE.Vector3(2.1, 1.62, 1.12) }; }); g.job = null; return g;
  }
  // env: Environment. Builds the channel list then processes `budget` probes per call.
  start(env) {
    if (!env.patch) return; const J = [], p = env.patch; J.push([0, p.top], [1, p.hs], [2, p.ho], [3, p.gr]); const T = this.m.sunT; let t = env.c.tod; if (env.isMoon) { const az = Math.atan2(env.keyDir.x, -env.keyDir.z) / Math.PI * 180; t = 6 + ((az + 360) % 360 - 120) / 102 * 12; } t = Math.min(T[7], Math.max(T[0], t)); let i = 0; while (i < 6 && T[i + 1] < t) i++; const f = (t - T[i]) / (T[i + 1] - T[i]), c = env.keyCol; J.push([4 + i, c.clone().multiplyScalar(1 - f)], [5 + i, c.clone().multiplyScalar(f)]);
    for (const k in this.lamps) { const l = this.lamps[k]; if (l.k > .002) J.push([l.ch, l.col.clone().multiplyScalar(l.k)]); } this.job = { J, i: 0 }; this.A.fill(0); this.L.fill(0);
  }
  step(budget = 1.2) { // ms
    const j = this.job; if (!j) return false; const t0 = performance.now(); while (j.i < j.J.length) { this.add(...j.J[j.i++]); if (performance.now() - t0 > budget) return true; } if (!j.out) { j.out = 1; return true; } this.finish(); this.job = null; return true;
  }
  add(k, w) {
    const c = this.m.ch[k], [x0, y0, z0, x1, y1, z1] = c.r, W = x1 - x0, n = W * (y1 - y0) * (z1 - z0), raw = this.raw, A = this.A, L = this.L, sq = this.sq, o = c.off, wr = w.x * c.mx, wg = w.y * c.mx, wb = w.z * c.mx; if (wr + wg + wb < 1e-7) return; const [X, Y] = this.m.dim; let i = 0;
    for (let z = z0; z < z1; z++)for (let y = y0; y < y1; y++) { let q = ((z * Y + y) * X + x0) * 3; for (let x = 0; x < W; x++, i++, q += 3) { const a = sq[raw[o + i]]; const r = a * wr, g = sq[raw[o + n + i]] * wg, b = sq[raw[o + 2 * n + i]] * wb; A[q] += r; A[q + 1] += g; A[q + 2] += b; const l = (r * .2126 + g * .7152 + b * .0722) * .015625; L[q] += l * (raw[o + 3 * n + i] - 128); L[q + 1] += l * (raw[o + 4 * n + i] - 128); L[q + 2] += l * (raw[o + 5 * n + i] - 128); } }
  }
  finish() { const n = this.n, A = this.A, L = this.L, a = this.ha, b = this.hb, v = this.raw; for (let i = 0, q = 0, k = 0; i < n; i++, q += 3, k += 4) { const r = A[q], g = A[q + 1], u = A[q + 2], l = 63.75 / Math.max(1e-6, r * .2126 + g * .7152 + u * .0722); a[k] = half(r); a[k + 1] = half(g); a[k + 2] = half(u); a[k + 3] = half(v[i] / 255); b[k] = L[q] * l + 128; b[k + 1] = L[q + 1] * l + 128; b[k + 2] = L[q + 2] * l + 128; } this.tA.needsUpdate = true; this.tB.needsUpdate = true; }
  now(env) { this.start(env); while (this.step(1e9)); }
  sample(x, y, z) { const m = this.m, i = Math.floor((x - m.min[0]) / m.cell), j = Math.floor((y - m.min[1]) / m.cell), k = Math.floor((z - m.min[2]) / m.cell); if (i < 0 || j < 0 || k < 0 || i >= m.dim[0] || j >= m.dim[1] || k >= m.dim[2]) return 1; return this.raw[(k * m.dim[1] + j) * m.dim[0] + i] / 255; }
}
