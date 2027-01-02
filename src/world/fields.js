// World-anchored GPU maps addressed toroidally: wall distance field, ceiling tile map, irradiance probes, damage volume.
import { wrapTexture, bind, resetUnpack } from '../render/gl.js';

export class Fields {
  constructor(renderer) {
    this.r = renderer; const gl = this.gl = renderer.getContext(); resetUnpack(gl);
    const mk = (tg, kind, fn, filt, clampT) => { const t = gl.createTexture(); gl.bindTexture(tg, t); fn(); gl.texParameteri(tg, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(tg, gl.TEXTURE_MAG_FILTER, filt); gl.texParameteri(tg, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(tg, gl.TEXTURE_WRAP_T, clampT ? gl.CLAMP_TO_EDGE : gl.REPEAT); if (kind === '3d') gl.texParameteri(tg, gl.TEXTURE_WRAP_R, gl.REPEAT); return wrapTexture(renderer, t, kind); };
    const T2 = gl.TEXTURE_2D, T3 = gl.TEXTURE_3D;
    this.sdf = mk(T2, '2d', () => { gl.texStorage2D(T2, 1, gl.R8, 1024, 1024); gl.texSubImage2D(T2, 0, 0, 0, 1024, 1024, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1 << 20).fill(255)); }, gl.LINEAR);
    this.tile = mk(T2, '2d', () => { gl.texStorage2D(T2, 1, gl.RGBA8, 512, 512); gl.texSubImage2D(T2, 0, 0, 0, 512, 512, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(1 << 20)); }, gl.NEAREST);
    this.prA = mk(T3, '3d', () => { gl.texStorage3D(T3, 1, gl.RGBA16F, 160, 4, 160); }, gl.LINEAR, 1);
    this.prB = mk(T3, '3d', () => { gl.texStorage3D(T3, 1, gl.RGBA8_SNORM, 160, 4, 160); }, gl.LINEAR, 1);
    this.dmg = mk(T3, '3d', () => { gl.texStorage3D(T3, 1, gl.RGBA8, 384, 32, 384); }, gl.LINEAR, 1);
    this.sdfCpu = new Uint8Array(1 << 20).fill(255); this.tileCpu = new Uint8Array(1 << 20);
    this.bricks = new Map(); this.slots = new Array(576).fill(null); this.dirty = new Set(); this.zero = new Uint8Array(32768);
    renderer.resetState();
  }
  // toroidal 2D write
  write2(tex, N, x, y, w, h, data, fmt, ch, cpu) {
    const gl = this.gl; bind(this.r, '2d', tex); resetUnpack(gl); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, w);
    for (let j = 0; j < h;) { const ty = (y + j) & (N - 1), hh = Math.min(h - j, N - ty); for (let i = 0; i < w;) { const tx = (x + i) & (N - 1), ww = Math.min(w - i, N - tx); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, i); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, j); gl.texSubImage2D(gl.TEXTURE_2D, 0, tx, ty, ww, hh, fmt, gl.UNSIGNED_BYTE, data); if (cpu) for (let b = 0; b < hh; b++) cpu.set(data.subarray(((j + b) * w + i) * ch, ((j + b) * w + i + ww) * ch), ((ty + b) * N + tx) * ch); i += ww; } j += hh; }
    resetUnpack(gl);
  }
  setSdf(s, data) { this.write2(this.sdf, 1024, s.x0 * 3, s.z0 * 3, (s.x1 - s.x0) * 3, (s.z1 - s.z0) * 3, data, this.gl.RED, 1, this.sdfCpu); }
  setTiles(s, rgba) { this.write2(this.tile, 512, s.x0, s.z0, s.x1 - s.x0, s.z1 - s.z0, rgba, this.gl.RGBA, 4, this.tileCpu); }
  setTile(tx, tz, r, g, a) { const o = ((tz & 511) * 512 + (tx & 511)) * 4, c = this.tileCpu; if (r !== null) c[o] = r; if (g !== null) c[o + 1] = g; if (a != null) c[o + 3] = a; (this.tq ||= new Set()).add(o); }
  tileAt(x, z) { const o = ((Math.floor(z / 0.6) & 511) * 512 + (Math.floor(x / 0.6) & 511)) * 4; return this.tileCpu[o]; }
  ceilAt(x, z) { const o = ((Math.floor(z / 0.6) & 511) * 512 + (Math.floor(x / 0.6) & 511)) * 4; return this.tileCpu[o + 2] / 40; }
  dist(x, z) { const o = (Math.floor(z * 5) & 1023) * 1024 + (Math.floor(x * 5) & 1023); return this.sdfCpu[o] / 40; }
  // straight-line visibility through the distance field, 0/1, plus how much wall was crossed
  occluded(ax, az, bx, bz) { let dx = bx - ax, dz = bz - az; const L = Math.hypot(dx, dz); if (L < 0.3) return 0; dx /= L; dz /= L; let t = 0.1, n = 0, w = 0; while (t < L - 0.1 && n++ < 90) { const d = this.dist(ax + dx * t, az + dz * t); if (d < 0.1) { w += 0.15; t += 0.15; } else t += Math.max(0.12, d); } return w; }
  setProbes(p) {
    const gl = this.gl; for (const [t, d, f, ty] of [[this.prA, p.a, gl.RGBA, gl.HALF_FLOAT], [this.prB, p.b, gl.RGBA, gl.BYTE]]) {
      bind(this.r, '3d', t); resetUnpack(gl); // data is [level][z][x]
      for (let l = 0; l < 4; l++) for (let k = 0; k < p.d; k++) { const tz = ((p.z + k) % 160 + 160) % 160; for (let i = 0; i < p.w;) { const tx = ((p.x + i) % 160 + 160) % 160, ww = Math.min(p.w - i, 160 - tx), o = ((l * p.d + k) * p.w + i) * 4; gl.texSubImage3D(gl.TEXTURE_3D, 0, tx, l, tz, ww, 1, 1, f, ty, d.subarray(o, o + ww * 4)); i += ww; } }
    }
  }
  // ---- damage volume: 0.2 m voxels, channels r structural, g char, b water, a heat
  brick(bx, bz, make) { const k = bx + ',' + bz; let b = this.bricks.get(k); if (!b && make) { b = { k, bx, bz, d: new Uint8Array(32768) }; this.bricks.set(k, b); } return b; }
  get(x, y, z, c) { const i = Math.floor(x * 5), j = Math.floor(y * 5), k = Math.floor(z * 5); if (j < 0 || j > 31) return 0; const b = this.brick(i >> 4, k >> 4); return b ? b.d[((((k & 15) * 32 + j) * 16 + (i & 15)) << 2) + c] : 0; }
  /** fn(d, x, y, z, arr, o) for each voxel inside the sphere; returns touched */
  stamp(x, y, z, r, fn) {
    const i0 = Math.floor((x - r) * 5), i1 = Math.floor((x + r) * 5), j0 = Math.max(0, Math.floor((y - r) * 5)), j1 = Math.min(31, Math.floor((y + r) * 5)), k0 = Math.floor((z - r) * 5), k1 = Math.floor((z + r) * 5);
    let lb = null, lx = 1e9, lz = 1e9;
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { const bx = i >> 4, bz = k >> 4; if (bx !== lx || bz !== lz) { lb = this.brick(bx, bz, true); lx = bx; lz = bz; this.dirty.add(lb); } const px = (i + 0.5) / 5, pz = (k + 0.5) / 5, h = (px - x) ** 2 + (pz - z) ** 2; if (h > r * r) continue; for (let j = j0; j <= j1; j++) { const py = (j + 0.5) / 5, d = Math.sqrt(h + (py - y) ** 2); if (d <= r) fn(d, px, py, pz, lb.d, (((k & 15) * 32 + j) * 16 + (i & 15)) << 2); } }
  }
  upload(bx, bz, d) { const gl = this.gl; gl.texSubImage3D(gl.TEXTURE_3D, 0, ((bx % 24 + 24) % 24) * 16, 0, ((bz % 24 + 24) % 24) * 16, 16, 32, 16, gl.RGBA, gl.UNSIGNED_BYTE, d); }
  flush(px, pz) {
    const gl = this.gl;
    if (this.tq && this.tq.size) { bind(this.r, '2d', this.tile); resetUnpack(gl); for (const o of this.tq) { const i = o >> 2; gl.texSubImage2D(gl.TEXTURE_2D, 0, i & 511, i >> 9, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.tileCpu.subarray(o, o + 4)); } this.tq.clear(); }
    const cx = Math.floor(px / 3.2), cz = Math.floor(pz / 3.2); let bound = false; const on = () => { if (!bound) { bind(this.r, '3d', this.dmg); resetUnpack(gl); bound = true; } };
    if (cx !== this.cx || cz !== this.cz) { this.cx = cx; this.cz = cz; for (let k = cz - 11; k <= cz + 11; k++) for (let i = cx - 11; i <= cx + 11; i++) { const s = ((k % 24 + 24) % 24) * 24 + (i % 24 + 24) % 24, key = i + ',' + k, b = this.bricks.get(key), want = b ? key : ''; if (this.slots[s] === want && (want || this.slots[s] === '')) continue; if (!b && !this.slots[s]) { this.slots[s] = ''; if (this.slots[s] !== null) continue; } on(); this.upload(i, k, b ? b.d : this.zero); this.slots[s] = want; } }
    let n = 0; for (const b of this.dirty) { if (n++ > 24) break; this.dirty.delete(b); if (Math.abs(b.bx - cx) > 11 || Math.abs(b.bz - cz) > 11) continue; on(); this.upload(b.bx, b.bz, b.d); this.slots[((b.bz % 24 + 24) % 24) * 24 + (b.bx % 24 + 24) % 24] = b.k; }
  }
}
