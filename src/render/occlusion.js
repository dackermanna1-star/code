// Occlusion culling. A coarse farthest-depth image of a recent frame is read back asynchronously; anything lying wholly behind it is not submitted.
import { gl, Program, Tex, Target, fullscreen, state } from '../core/gl.js';
import S from '../shaders/index.js';
const W = 120, H = 68, FAR = 640;
export class Occlusion {
  constructor() { this.p = new Program('hiz', S.hiz); this.t = new Tex({ w: W, h: H, fmt: 'rgba8', filter: 'nearest' }); this.fb = new Target([this.t]); this.raw = new Uint8Array(W * H * 4); this.z = new Float32Array(W * H); this.busy = []; this.free = [0, 1, 2].map(() => { return { b: gl.createBuffer(), m: new Float32Array(16) }; }); this.m = null; this.hidden = 0; }
  capture(z, vp, cut = 0) {
    const s = this.free.pop(); if (!s) return; this.fb.bind(); state({ depth: false, write: false, cull: null, blend: null }); this.p.use().tex('tZ', z).set('uTiles', [W, H]).set('uCut', cut); fullscreen();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, s.b); gl.bufferData(gl.PIXEL_PACK_BUFFER, W * H * 4, gl.STREAM_READ); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); s.m.set(vp); s.f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); this.busy.push(s);
  }
  drop() { this.m = null; this.skip = this.busy.length; }
  poll() {
    let s = null; while (this.busy.length && gl.getSyncParameter(this.busy[0].f, gl.SYNC_STATUS) === gl.SIGNALED) { if (s) this.free.push(s); s = this.busy.shift(); gl.deleteSync(s.f); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, s.b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.raw); if (this.skip > 0) { this.skip--; this.free.push(s); s = null; } } gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); if (!s) return;
    const r = this.raw, z = this.z; for (let i = 0; i < W * H; i++) { const d = (r[i * 4] * 256 + r[i * 4 + 1]) * (650 / 65535); z[i] = d > FAR ? 1e9 : d; }
    const m = (this.m ||= new Float32Array(16)); m.set(s.m); this.kx = Math.hypot(m[0], m[4], m[8]); this.ky = Math.hypot(m[1], m[5], m[9]); this.free.push(s);
  }
  rect(x0, x1, y0, y1, d) { // every tile under the padded rectangle must be nearer than d
    if (x0 < -1 || x1 > 1 || y0 < -1 || y1 > 1) return false; const i0 = Math.max(0, Math.floor((x0 * 0.5 + 0.5) * W) - 1), i1 = Math.min(W - 1, Math.floor((x1 * 0.5 + 0.5) * W) + 1), j0 = Math.max(0, Math.floor((y0 * 0.5 + 0.5) * H) - 1), j1 = Math.min(H - 1, Math.floor((y1 * 0.5 + 0.5) * H) + 1);
    if ((i1 - i0) * (j1 - j0) > 1400) return false; for (let j = j0; j <= j1; j++) for (let i = i0, k = j * W + i0; i <= i1; i++, k++) if (this.z[k] > d) return false; this.hidden++; return true;
  }
  sphere(x, y, z, r) { const m = this.m; if (!m) return false; const w = m[3] * x + m[7] * y + m[11] * z + m[15], d = w - r - 0.4; if (d < 3) return false; const cx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, cy = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, rx = (r * this.kx) / d, ry = (r * this.ky) / d; return this.rect(cx - rx, cx + rx, cy - ry, cy + ry, d); }
  box(b) { const m = this.m; if (!m) return false; let x0 = 9, x1 = -9, y0 = 9, y1 = -9, d = 1e9; for (let i = 0; i < 8; i++) { const x = b[i & 1 ? 3 : 0], y = b[i & 2 ? 4 : 1], z = b[i & 4 ? 5 : 2], w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w < 3) return false; const u = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, v = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; if (w < d) d = w; } return this.rect(x0, x1, y0, y1, d - 0.4); }
}
