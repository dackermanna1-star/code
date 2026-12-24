// Daylight in broken houses. To the light tracer a sleeping house is a solid block. Once it has been taken apart its real walls, floors and roof take the block's place,
// and whenever some of them have gone the rooms and the yard around are lit anew.
import { gl } from '../core/gl.js';
import { MT } from './mats.js';
const SOLID = new Set(['skin', 'dry', 'roof', 'ceil', 'floor', 'floor2', 'found', 'deck', 'leaf', 'chim', 'arcade', 'gdoor', 'wain', 'step', 'pier', 'tcap', 'sheath', 'slab']), WHITE = [0.68, 0.67, 0.65];
export class Relight {
  constructor(D) { this.D = D; this.VX = D.X.VX; this.L = []; this.t = 0; }
  add(H, st) { if (this.VX && this.D.R.world?.gi && this.D.R.q.gi) this.L.push({ H, st, n: -1, at: -9, busy: false, log: null }); }
  count(st) { let n = 0; for (const p of st.P) if (p.on && !p.body && SOLID.has(p.el)) n++; return n; }
  update(dt) {
    this.t += dt; if ((this.k = (this.k || 0) + 1) % 20) return; for (const h of this.L) { if (h.busy || this.t - h.at < 1.1) continue; const n = this.count(h.st); if (n === h.n) continue; h.n = n; h.busy = true; h.at = this.t; const g = this.redo(h); g.light = true; this.D.E.jobs.push(g); return; }
  }
  *redo(h) {
    const V = this.VX, { H, st } = h, E = this.D.E, F = this.D.fx, O = st.O; let k = 0; if (!h.log) { V.rub = true; V.house(H); V.rub = false; h.log = []; const b = st.bb; h.box = [b[0] + O[0] - 0.8, b[1] + O[1] - 0.8, b[2] + O[2] - 0.8, b[3] + O[0] + 0.8, b[4] + O[1] + 0.8, b[5] + O[2] + 0.8]; } else { const L = h.log; for (let i = L.length - 3; i >= 0; i -= 3) { V.v32[L[i]] = L[i + 1]; V.n32[L[i]] = L[i + 2]; } h.log = []; } yield;
    for (const p of st.P) { const fur = p.fur && p.size > 0.55; if (!p.on || p.body || p.mt === 'glass' || !(SOLID.has(p.el) || fur) || (p.area || 1) < 0.1) continue; const m = Array.from(p.F); m[12] += O[0]; m[13] += O[1]; m[14] += O[2]; const [a, b] = p.box, c = p.el === 'dry' || p.el === 'ceil' ? WHITE : F.tint(p).map((v) => Math.min(0.7, 0.03 + v * (MT[p.mt]?.k === 'roof' ? 0.5 : 0.72))), q = 1 - 0.85 * (p.ch || 0); V.log = h.log; V.box(m, a[0], b[0], a[1], b[1], a[2], b[2], c.map((v) => v * q), fur ? 0.7 : 1); V.log = null; if (++k % 24 === 0) yield; }
    this.send(h.box); this.D.R.giTouch(h.box[0] - 2, h.box[2] - 2, h.box[3] + 2, h.box[5] + 2); const R = this.D.R; if (R.wx?.wet > 0 || R.wx?.rain > 0) R.recast = true; /* reflections in the street show the damage too */ const P = R.world.probes, x = (h.box[0] + h.box[3]) / 2, z = (h.box[2] + h.box[5]) / 2; let bi = -1, bd = 45; P.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[2] - z); if (d < bd) { bd = d; bi = i; } }); if (bi >= 0) { R.probePend[bi] = Math.max(R.probePend[bi], 1); R.probeDirty = true; } h.busy = false; void E;
  }
  send(b) { // the changed part of the voxel textures
    const V = this.VX, N = V.N, h = V.h, m = V.min, I = [0, 1, 2].map((k) => Math.max(0, Math.floor((b[k] - m[k]) / h) - 1)), J = [0, 1, 2].map((k) => Math.min(N[k] - 1, Math.ceil((b[k + 3] - m[k]) / h) + 1)), w = J[0] - I[0] + 1, d = J[2] - I[2] + 1, y = J[1] - I[1] + 1, T = this.D.R.t; if (w <= 0 || d <= 0 || y <= 0) return;
    for (const [t, a] of [[T.vox, V.vox], [T.voxN, V.voxN]]) { t.bind(); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, N[0]); gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT, N[2]); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, I[0]); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, I[2]); gl.pixelStorei(gl.UNPACK_SKIP_IMAGES, I[1]); gl.texSubImage3D(gl.TEXTURE_3D, 0, I[0], I[2], I[1], w, d, y, gl.RGBA, gl.UNSIGNED_BYTE, a); }
    for (const k of ['UNPACK_ROW_LENGTH', 'UNPACK_IMAGE_HEIGHT', 'UNPACK_SKIP_PIXELS', 'UNPACK_SKIP_ROWS', 'UNPACK_SKIP_IMAGES']) gl.pixelStorei(gl[k], 0);
  }
}
