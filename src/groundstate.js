// What the weather has done to the ground: rain-soaked and hail-covered cells, and the tornado's
// scour track. Persistent for the whole session; sampled by the ground shader, tyres and grass.
import { T } from './gl.js';
import { clamp, smooth } from './util.js';
const SPAN = 20480, N = 2048, M = 128;
export class GroundState {
  constructor(r, W, cx, cz) {
    this.r = r; this.cx = cx; this.cz = cz; W.uWorldMap.value.set(cx, cz, 1 / SPAN, 1 / SPAN); this.data = new Uint8Array(N * N * 2); const t = this.track = new T.DataTexture(new Uint8Array(N * N * 2), N, N, T.RGFormat); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; W.tTrack.value = t;
    this.wet = new Float32Array(M * M); this.hail = new Float32Array(M * M); this.wd = new Uint8Array(M * M * 4); const w = this.wt = new T.DataTexture(this.wd, M, M, T.RGBAFormat); w.minFilter = w.magFilter = T.LinearFilter; w.needsUpdate = true; W.tWet.value = w; this.row = 0; this.acc = 0;
  }
  sample(arr, x, z) { const u = clamp((x - this.cx) / SPAN + .5, 0, .9999) * M - .5, v = clamp((z - this.cz) / SPAN + .5, 0, .9999) * M - .5, i = Math.max(0, Math.floor(u)), j = Math.max(0, Math.floor(v)), f = u - i, g = v - j, a = j * M + i, b = Math.min(M * M - 1, a + M); return (arr[a] * (1 - f) + arr[Math.min(a + 1, M * M - 1)] * f) * (1 - g) + (arr[b] * (1 - f) + arr[Math.min(b + 1, M * M - 1)] * f) * g; }
  wetAt(x, z) { return this.sample(this.wet, x, z); }
  hailAt(x, z) { return this.sample(this.hail, x, z); }
  trackAt(x, z) { const i = ((x - this.cx) / SPAN + .5) * N | 0, j = ((z - this.cz) / SPAN + .5) * N | 0; return i < 0 || j < 0 || i >= N || j >= N ? 0 : this.data[(j * N + i) * 2] / 255; }
  /** settle the ground under the storm's history before play starts */
  prime(storm, secs) { for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const x = ((i + .5) / M - .5) * SPAN + this.cx, z = ((j + .5) / M - .5) * SPAN + this.cz; let w = 0, h = 0; for (let k = 0; k < 5; k++) { const b = k * secs / 5; w += storm.rainAt(x + storm.speed * b * .96, z - storm.speed * b * .27); h += storm.hailAt(x + storm.speed * b * .96, z - storm.speed * b * .27); } this.wet[j * M + i] = clamp(w * .8); this.hail[j * M + i] = clamp(h * .3); } this.push(); }
  push() { for (let i = 0; i < M * M; i++) { this.wd[i * 4] = this.wet[i] * 255; this.wd[i * 4 + 1] = this.hail[i] * 255; } this.wt.needsUpdate = true; }
  update(dt, storm) {
    this.acc += dt; for (let k = 0; k < 3; k++) { const j = this.row; this.row = (this.row + 1) % M; const step = dt * M / 3; for (let i = 0; i < M; i++) { const x = ((i + .5) / M - .5) * SPAN + this.cx, z = ((j + .5) / M - .5) * SPAN + this.cz, r = storm.rainAt(x, z), h = storm.hailAt(x, z), a = j * M + i; this.wet[a] = clamp(this.wet[a] + (r > .03 ? r * step / 28 : -step / 420)); this.hail[a] = clamp(this.hail[a] + h * step / 75 - step / 600); } if (this.row === 0) this.push(); }
    if (this.acc > .35) { this.acc = 0; this.stamp(storm); }
  }
  stamp(s) {
    const X = s.tor; if (X.phase === 'none' || X.V < 28) return; const px = SPAN / N, R = Math.min(900, X.rm * 2.6 + 12), ci = ((X.gx - this.cx) / SPAN + .5) * N, cj = ((X.gz - this.cz) / SPAN + .5) * N, rr = Math.ceil(R / px); const i0 = Math.floor(ci - rr), j0 = Math.floor(cj - rr), n = rr * 2 + 1; if (i0 < 0 || j0 < 0 || i0 + n >= N || j0 + n >= N) return;
    const out = new Uint8Array(n * n * 2), sc = smooth(38, 95, X.V) * 255, li = smooth(30, 60, X.V) * 190; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = Math.hypot(i0 + i + .5 - ci, j0 + j + .5 - cj) * px, a = ((j0 + j) * N + i0 + i) * 2; const u = d / X.rm, s1 = sc * (1 - smooth(.75, 1.35, u)), l1 = li * (1 - smooth(.8, 2.5, u)); this.data[a] = Math.max(this.data[a], s1); this.data[a + 1] = Math.max(this.data[a + 1], l1); out[(j * n + i) * 2] = this.data[a]; out[(j * n + i) * 2 + 1] = this.data[a + 1]; }
    const gl = this.r.getContext(), p = this.r.properties.get(this.track); if (!p.__webglTexture) return; this.r.state.bindTexture(gl.TEXTURE_2D, p.__webglTexture); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, i0, j0, n, n, gl.RG, gl.UNSIGNED_BYTE, out); this.r.state.unbindTexture();
  }
}
