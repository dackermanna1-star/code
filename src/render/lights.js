// All lamps of the level: rows for the shaders, polar wall-shadow maps, per-cell lists, flicker.
import * as THREE from 'three';
import { clamp, noise1, hash1, TAU } from '../core/math.js';

export const LIST = 10, POLAR = 512, MAXD = 4;
const half = THREE.DataUtils.toHalfFloat;
const PTS = [[0.5, 0.5], [0.03, 0.03], [0.97, 0.03], [0.03, 0.97], [0.97, 0.97], [0.5, 0.03], [0.5, 0.97], [0.03, 0.5], [0.97, 0.5]];
// black-body-ish tints for lamps, linear
export const TINT = { neutral: [1, 0.95, 0.84], warm: [1, 0.78, 0.5], cool: [0.86, 0.95, 1], sodium: [1, 0.62, 0.26], red: [1, 0.12, 0.05], pool: [0.8, 0.95, 1], sick: [0.92, 1, 0.72] };

export class Lights {
  constructor(level, fixtures) {
    this.level = level; this.list = []; this.power = 1; this.blackout = 0; this.time = 0;
    for (const f of fixtures) this.list.push(this.make(f));
    const n = this.n = this.list.length; this.rows = n + MAXD;
    this.T = new Float32Array(4 * 4 * this.rows); this.C = new Float32Array(4 * this.rows);
    this.polarF = new Float32Array(POLAR * this.rows * 3); this.polarH = new Uint16Array(POLAR * this.rows * 4);
    const near = (t, wrapS) => { t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; if (wrapS) t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
    this.texT = near(new THREE.DataTexture(this.T, 4, this.rows, THREE.RGBAFormat, THREE.FloatType));
    this.texC = near(new THREE.DataTexture(this.C, 1, this.rows, THREE.RGBAFormat, THREE.FloatType));
    this.texP = near(new THREE.DataTexture(this.polarH, POLAR, this.rows, THREE.RGBAFormat, THREE.HalfFloatType), true); this.texP.minFilter = this.texP.magFilter = THREE.LinearFilter;
    this.G = new Uint16Array(level.nx * LIST * level.nz); this.texG = near(new THREE.DataTexture(this.G, level.nx * LIST, level.nz, THREE.RedIntegerFormat, THREE.UnsignedShortType)); this.texG.unpackAlignment = 1; this.texG.internalFormat = 'R16UI';
    this.lampMap = new Uint16Array(Math.ceil(level.W / 0.2) * Math.ceil(level.D / 0.2)); this.mapW = Math.ceil(level.W / 0.2); this.mapH = Math.ceil(level.D / 0.2);
    this.texM = near(new THREE.DataTexture(this.lampMap, this.mapW, this.mapH, THREE.RedIntegerFormat, THREE.UnsignedShortType)); this.texM.unpackAlignment = 1; this.texM.internalFormat = 'R16UI';
    this.dyn = Array.from({ length: MAXD }, () => ({ x: 0, y: -100, z: 0, range: 0, r: 0, g: 0, b: 0, on: false, row: -1 }));
    this.uP = Array.from({ length: MAXD }, () => new THREE.Vector4()); this.uC = Array.from({ length: MAXD }, () => new THREE.Vector4());
    for (let i = 0; i < n; i++) this.writeRow(i);
    this.gn = new THREE.Vector4(level.nx, level.nz, level.cs, LIST);
  }
  make(f) {
    const tint = f.tint || TINT.neutral, w = f.warm || 0; const type = f.type === 'panel' ? 0 : f.type === 'cone' ? 2 : 1;
    return { ...f, kind: type, ax: f.ax || [0, -1, 0], hx: f.shade ? 1 : f.hx || 0.05, hz: f.hz || 0.05, yaw: f.yaw || 0, r: f.r || Math.min(0.42, Math.sqrt((f.hx || 0.1) * (f.hz || 0.1)) * 0.95),
      range: f.range || 7.6, power: f.power || 9, tint: [tint[0] * (1 + w * 0.03), tint[1], tint[2] * (1 - w * 0.06)], state: f.state || 'on', level: f.level || 1, seed: hash1((f.x * 13.7 + f.z * 71.3) % 977) * 100, cur: 0, tileA: -1, tileB: -1, tan: f.tan || Math.tan(70 * Math.PI / 180), hum: 1 };
  }
  writeRow(i) {
    const l = this.list[i], o = i * 16, T = this.T; T[o] = l.x; T[o + 1] = l.y - (l.kind === 0 && l.ax[1] < -0.9 ? 0.03 : 0); T[o + 2] = l.z; T[o + 3] = l.range; T[o + 4] = l.ax[0]; T[o + 5] = l.ax[1]; T[o + 6] = l.ax[2]; T[o + 7] = l.kind;
    T[o + 8] = l.hx; T[o + 9] = l.hz; T[o + 10] = l.yaw; T[o + 11] = l.r; T[o + 12] = l.tileA; T[o + 13] = l.tileB; T[o + 14] = l.tan; T[o + 15] = l.cut || 0; this.texT.needsUpdate = true;
  }
  // 2D ray casts around a lamp: distance to the first full-height wall, and the first door header before it
  bakePolar(row, x, y, z, max, step = 1) {
    const L = this.level, o = [0, 0, 0], F = this.polarF, H = this.polarH;
    for (let a = 0; a < POLAR; a += step) {
      const t = ((a + 0.5 + (step - 1) / 2) / POLAR) * TAU; L.polar(x, z, Math.cos(t), Math.sin(t), max + 2, y, o);
      for (let k = 0; k < step; k++) {
        const q = (row * POLAR + a + k), w = o[0] >= max + 1.99 ? 0 : 1 / Math.max(0.03, o[0]), l = o[1] > 0 ? 1 / Math.max(0.03, o[1]) : 0;
        F[q * 3] = w; F[q * 3 + 1] = l; F[q * 3 + 2] = o[2]; H[q * 4] = half(w); H[q * 4 + 1] = half(l); H[q * 4 + 2] = half(o[2]); H[q * 4 + 3] = 0;
      }
    }
  }
  // builds everything that depends on walls; a generator so that the loading screen can breathe
  *bake() {
    for (let i = 0; i < this.n; i++) { const l = this.list[i]; this.bakePolar(i, l.x, l.y, l.z, l.range); if ((i & 15) === 15) yield i / this.n; }
    this.lists(); this.map(); this.texP.needsUpdate = true;
  }
  sees(i, x, z, slack) {
    const l = this.list[i], dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz); if (d < 0.1) return 2; let a = Math.atan2(dz, dx) / TAU; if (a < 0) a += 1; const c = Math.floor(a * POLAR), inv = 1 / Math.max(0.05, d - 0.02), F = this.polarF;
    const s = slack ? Math.min(40, Math.ceil((l.r / d) * 0.5 / TAU * POLAR)) : 0; let r = 0;
    for (let k = -1; k <= 1; k++) { const q = (i * POLAR + ((c + k * s + POLAR) % POLAR)) * 3; if (F[q] <= inv) { r = Math.max(r, F[q + 1] > inv ? 1 : 2); if (r === 2) break; } if (!s) break; }
    return r; // 0 hidden, 1 seen through a doorway, 2 fully seen
  }
  // cells a lamp reaches: [cell, weight, lamp index | 1024 when parts of the cell are hidden from it]
  reach(i) {
    const L = this.level, cs = L.cs, l = this.list[i], out = (l.cells = []), pts = PTS; if (l.state === 'dead') return; const r = l.range, i0 = Math.max(0, Math.floor((l.x - r) / cs)), i1 = Math.min(L.nx - 1, Math.floor((l.x + r) / cs)), j0 = Math.max(0, Math.floor((l.z - r) / cs)), j1 = Math.min(L.nz - 1, Math.floor((l.z + r) / cs));
    for (let a = i0; a <= i1; a++) for (let b = j0; b <= j1; b++) {
      const cx = clamp(l.x, a * cs, (a + 1) * cs), cz = clamp(l.z, b * cs, (b + 1) * cs), dn = Math.hypot(cx - l.x, cz - l.z); if (dn > r) continue;
      let any = 0, all = 1; for (const p of pts) { const s = this.sees(i, (a + p[0]) * cs, (b + p[1]) * cs, true); if (s) any = 1; if (s < 2 || !this.sees(i, (a + p[0]) * cs, (b + p[1]) * cs, false)) all = 0; if (any && !all) break; }
      if (!any) continue; const d2 = Math.hypot((a + 0.5) * cs - l.x, (b + 0.5) * cs - l.z) ** 2 + 4; out.push(b * L.nx + a, l.power * l.level / (d2 * d2), i | (all ? 0 : 1024));
    }
  }
  lists(only = null) {
    const L = this.level, tmp = Array.from({ length: L.nx * L.nz }, () => []); for (const i of only || this.list.keys()) this.reach(i);
    for (const l of this.list) for (let k = 0; k < l.cells.length; k += 3) tmp[l.cells[k]].push([l.cells[k + 1], l.cells[k + 2]]);
    this.G.fill(65535); let mx = 0; tmp.forEach((q, c) => { mx = Math.max(mx, q.length); q.sort((a, b) => b[0] - a[0]); const x = c % L.nx, y = (c / L.nx) | 0; for (let k = 0; k < Math.min(LIST, q.length); k++) this.G[(y * L.nx + x) * LIST + k] = q[k][1]; });
    this.maxList = mx; this.texG.needsUpdate = true;
  }
  // which lamp covers a spot of the ceiling (for rays that look straight at a lamp)
  map() {
    this.lampMap.fill(0); for (let i = 0; i < this.n; i++) { const l = this.list[i]; if (l.kind !== 0 || l.ax[1] > -0.9 || l.state === 'dead') continue; const c = Math.abs(Math.cos(l.yaw)), s = Math.abs(Math.sin(l.yaw)), ex = l.hx * c + l.hz * s, ez = l.hx * s + l.hz * c;
      for (let x = Math.floor((l.x - ex) / 0.2); x <= Math.floor((l.x + ex - 1e-3) / 0.2); x++) for (let z = Math.floor((l.z - ez) / 0.2); z <= Math.floor((l.z + ez - 1e-3) / 0.2); z++) if (x >= 0 && z >= 0 && x < this.mapW && z < this.mapH) this.lampMap[z * this.mapW + x] = i + 1; }
    this.texM.needsUpdate = true;
  }
  // a wall opened at (x, z): refresh the lamps that can see it
  rebake(x, z, r = 1) { const n = []; for (let i = 0; i < this.n; i++) { const l = this.list[i]; if (Math.hypot(l.x - x, l.z - z) < l.range + r) { this.bakePolar(i, l.x, l.y, l.z, l.range, 2); n.push(i); } } if (n.length) { this.lists(n); this.texP.needsUpdate = true; } return n.length; }
  // the same, a few lamps per frame, for doors
  soon(x, z, r = 1) { const Q = this.queue || (this.queue = new Set()); for (let i = 0; i < this.n; i++) { const l = this.list[i]; if (l.state !== 'dead' && Math.hypot(l.x - x, l.z - z) < l.range + r) Q.add(i); } }
  pump(n = 5) { const Q = this.queue; if (!Q || !Q.size) return; const D = this.done || (this.done = []); for (const i of Q) { if (n-- <= 0) return; Q.delete(i); const l = this.list[i]; this.bakePolar(i, l.x, l.y, l.z, l.range, 2); D.push(i); } if (!Q.size) { this.lists(D); this.texP.needsUpdate = true; D.length = 0; } }
  kill(i) { const l = this.list[i]; if (l.state === 'dead') return false; l.state = 'dead'; l.cur = 0; this.lists([i]); this.map(); return true; }
  // brightness of one lamp now
  flicker(l, t) {
    if (l.state === 'dead' || l.state === 'off') return 0; let v = l.level;
    if (l.state === 'flicker') { // failing starter: runs, stutters, tries again
      const s = t * 0.35 + l.seed, ph = noise1(s, 3) + 0.35 * noise1(s * 3.1, 5); if (ph < -0.12) { const k = hash1(Math.floor(t * 22) + l.seed * 7); v *= k > 0.72 ? 0.75 + k * 0.3 : k > 0.55 ? 0.22 : 0.03; } else v *= 0.93 + 0.07 * noise1(t * 9 + l.seed, 1);
    } else if (l.state === 'fire') v *= 0.72 + 0.20 * noise1(t * 5.1 + l.seed, 3) + 0.16 * noise1(t * 11.7 + l.seed, 5) + 0.07 * noise1(t * 23 + l.seed, 7);
    else if (l.state === 'pulse') v *= 0.55 + 0.45 * Math.sin(t * 3.2 + l.seed);
    else v *= 0.985 + 0.015 * noise1(t * 6 + l.seed, 2);
    return v;
  }
  update(dt) {
    const t = (this.time += dt), C = this.C;
    for (let i = 0; i < this.n; i++) {
      const l = this.list[i]; let v = this.flicker(l, t) * this.power;
      if (this.blackout > 0 && !l.emergency && !l.own) v *= Math.max(0, 1 - this.blackout * 1.15 - (this.blackout < 1 ? hash1(Math.floor(t * 18) + i) * this.blackout : 0));
      l.cur = v > l.cur ? l.cur + (v - l.cur) * Math.min(1, dt * 40) : l.cur + (v - l.cur) * Math.min(1, dt * 26); const p = l.cur * l.power, o = i * 4;
      C[o] = p * l.tint[0]; C[o + 1] = p * l.tint[1]; C[o + 2] = p * l.tint[2]; C[o + 3] = l.cur > 0.004 ? 1 : 0;
    }
    for (let k = 0; k < MAXD; k++) { const d = this.dyn[k]; this.uP[k].set(d.x, d.y, d.z, d.on ? d.range : 0); this.uC[k].set(d.r, d.g, d.b, d.row); }
    this.texC.needsUpdate = true;
  }
  // short-lived lights (muzzle flash, blast). Reuses the slot with the least left to give.
  flash(slot, x, y, z, r, g, b, range, walls = true) { const d = this.dyn[slot]; d.x = x; d.y = y; d.z = z; d.r = r; d.g = g; d.b = b; d.range = range; d.on = true; if (walls) { d.row = this.n + slot; this.bakePolar(d.row, x, y, z, range, 4); this.dynDirty = true; } else d.row = -1; }
  flushDyn(renderer) {
    if (!this.dynDirty) return; this.dynDirty = false; const p = renderer.properties.get(this.texP); if (!p.__webglTexture) { this.texP.needsUpdate = true; return; } const gl = renderer.getContext();
    renderer.state.bindTexture(gl.TEXTURE_2D, p.__webglTexture); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, this.n, POLAR, MAXD, gl.RGBA, gl.HALF_FLOAT, this.polarH.subarray(this.n * POLAR * 4, (this.n + MAXD) * POLAR * 4));
  }
  // direct light level at a point (0..~1): used by the AI (who sees whom), the Smilers and the audio
  levelAt(x, y, z) {
    const c = this.level.cellOf(x, z); if (c < 0) return 0; let s = 0;
    for (let k = 0; k < LIST; k++) { const e = this.G[c * LIST + k]; if (e === 65535) break; const i = e & 1023, l = this.list[i]; if (l.cur < 0.01) continue; const d = Math.hypot(x - l.x, z - l.z); if (d > l.range || !this.sees(i, x, z, false)) continue; const h = Math.max(0.3, l.y - y), dd = d * d + h * h; s += l.cur * l.power * (l.kind === 0 ? l.hx * l.hz * 4 : 1) * h * h / (dd * dd) * 0.32; }
    return s;
  }
  dispose() { for (const t of [this.texT, this.texC, this.texP, this.texG, this.texM]) t.dispose(); }
}
