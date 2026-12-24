// Overhead cables. As long as their poles stand they belong to the scenery; when one goes, its spans turn into chains of points that swing, tear off, arc and come to rest on the street.
import { gl, buffer, vao, state } from '../core/gl.js';
import { program } from '../render/layers.js';
import { octI16 } from '../world/mb.js';
import { GR } from './phys.js';
const len = Math.hypot, tone = (c) => Math.round(Math.sqrt(c / 2) * 255);
export class Ropes {
  constructor(D, WL) { this.D = D; this.WL = WL; this.R = []; this.noRain = this.noBeam = true; this.cap = 0; this.n = 0; this.p = program('wire'); this.dirty = false; }
  loosen(e) { // everything that hangs on this pole
    for (const s of this.WL.log) { if (!s.own || !s.own.includes(e)) continue; const k = s.own.indexOf(e); if (!s.rope) this.free(s); if (s.rope) this.hold(s.rope, k, e); }
  }
  // cables near an explosion are cut outright
  blast(at, r) { for (const s of this.WL.log) { let hit = -1; for (let i = 1; i < 12; i++) { const t = i / 12, p = this.on(s, t); if (len(p[0] - at[0], p[1] - at[1], p[2] - at[2]) < r) { hit = t; break; } } if (hit < 0) continue; if (!s.rope) this.free(s); const o = s.rope; if (o) { const j = Math.max(1, Math.min(o.n - 2, Math.round(hit * (o.n - 1)))); o.cut = j; this.zap(o, j); this.wake(o); } } }
  on(s, t) { return [s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t - s.sag * 4 * t * (1 - t), s.a[2] + (s.b[2] - s.a[2]) * t]; }
  free(s) {
    if (this.R.length > 70) return; const L = len(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]), n = Math.max(6, Math.min(24, Math.ceil(L / 1.35) + 1)), P = new Float64Array(n * 3), Q = new Float64Array(n * 3), rest = []; for (let i = 0; i < n; i++) { const p = this.on(s, i / (n - 1)); for (let k = 0; k < 3; k++) P[i * 3 + k] = Q[i * 3 + k] = p[k]; if (i) rest.push(len(P[i * 3] - P[i * 3 - 3], P[i * 3 + 1] - P[i * 3 - 2], P[i * 3 + 2] - P[i * 3 - 1])); }
    s.rope = { s, n, P, Q, rest, pin: [{ w: s.a }, { w: s.b }], h: new Float64Array(n).fill(-1e9), cut: -1, t: 0, still: 0, fr: 0 }; this.R.push(s.rope); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.WL.ib); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, s.i[0] * 4, new Uint8Array((s.i[1] - s.i[0]) * 4)); this.dirty = true; this.D.E.idle = false;
  }
  hold(o, k, e) { const pin = o.pin[k]; if (!pin || pin.p || !e.st) return; const w = pin.w, p = e.hang([0, w[1] - e.y, 0]); if (!p) return; pin.p = p; pin.l = this.D.E.un(p, w); this.wake(o); }
  wake(o) { o.still = 0; o.asleep = false; this.D.E.idle = false; }
  zap(o, i) { if (!o.s.hot || o.dead) return; o.dead = true; const j = i * 3; this.D.zap?.([o.P[j], o.P[j + 1], o.P[j + 2]], 0.6); }
  step(dt) {
    const E = this.D.E, W = E.R?.env; void W; let any = false; const h = Math.min(dt, 1 / 30) / 2, g = 9.81 * h * h; for (const o of this.R) {
      if (o.asleep) { if (o.pin.some((q) => q?.p && !q.p.on) || o.pin.some((q) => q?.p?.body && !q.p.body.lite && q.p.body.sp > 0.3)) this.wake(o); else continue; } any = true; o.t += dt; o.fr++; const { n, P, Q } = o, N = n * 3, ends = [null, null]; for (const k of [0, 1]) { const q = o.pin[k]; if (!q) continue; if (q.p && !q.p.on) { o.pin[k] = null; this.zap(o, k ? n - 1 : 0); continue; } ends[k] = q.p ? E.at(q.p, q.l) : q.w; }
      if (o.fr % 6 === 1) for (let i = (o.fr / 6 | 0) % 3; i < n; i += 3) { const x = P[i * 3], z = P[i * 3 + 2], y = P[i * 3 + 1], gy = E.height(x, z); o.h[i] = gy; if (y > gy + 0.3) { const c = E.phys.cast([x, y + 0.3, z], [0, -1, 0], 1.6, GR.ray, true); if (c && c.p[1] > gy) o.h[i] = c.p[1]; } }
      let mv = 0; for (let sub = 0; sub < 2; sub++) {
        for (let i = 0; i < N; i += 3) { const y0 = Math.max(o.h[i / 3], -1e8) + o.s.r; for (let k = 0; k < 3; k++) { const p = P[i + k], v = (p - Q[i + k]) * 0.994; Q[i + k] = p; P[i + k] = p + v - (k === 1 ? g : 0); } if (o.h[i / 3] < -1e8) o.h[i / 3] = E.height(P[i], P[i + 2]); if (P[i + 1] < y0) { P[i + 1] = y0; Q[i] += (P[i] - Q[i]) * 0.5; Q[i + 2] += (P[i + 2] - Q[i + 2]) * 0.5; Q[i + 1] = y0; } }
        let st = 0; for (let it = 0; it < 14; it++) { if (ends[0]) for (let k = 0; k < 3; k++) P[k] = ends[0][k]; if (ends[1]) for (let k = 0; k < 3; k++) P[N - 3 + k] = ends[1][k]; for (let s = 0; s < n - 1; s++) { const i = it & 1 ? n - 2 - s : s; if (i === o.cut) continue; const a = i * 3, b = a + 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, r = o.rest[i]; if (d <= r) continue; const w0 = i === 0 && ends[0] ? 0 : 1, w1 = i === n - 2 && ends[1] ? 0 : 1, w = w0 + w1; if (!w) continue; const f = (d - r) / d / w; P[a] += dx * f * w0; P[a + 1] += dy * f * w0; P[a + 2] += dz * f * w0; P[b] -= dx * f * w1; P[b + 1] -= dy * f * w1; P[b + 2] -= dz * f * w1; if (it === 13) st = Math.max(st, d / r); } }
        if (st > 1.035 && o.t > 0.05) { const k = ends[0] && ends[1] ? (o.pin[0].p ? 0 : 1) : ends[0] ? 0 : 1; this.zap(o, k ? n - 1 : 0); o.pin[k] = null; ends[k] = null; }
      } for (let i = 0; i < N; i++) mv = Math.max(mv, Math.abs(P[i] - Q[i])); if (mv < 0.0014 * (h / 0.008)) { if (++o.still > 45) o.asleep = true; } else o.still = 0; if (o.t > 25 && mv < 0.01) o.asleep = true;
    } if (any) this.dirty = true; this.busy = any;
  }
  build() { // same vertex layout as the resting cables
    let nv = 0, ni = 0; for (const o of this.R) { nv += (o.n + (o.cut >= 0 ? 1 : 0)) * 2; ni += (o.n - 1) * 6; } if (!nv) return; if (nv > this.cap) { this.cap = nv * 2; this.f = new Float32Array(this.cap * 9); this.s16 = new Int16Array(this.f.buffer); this.u = new Uint8Array(this.f.buffer); this.vb = buffer(this.cap * 36, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); this.eb = buffer(this.cap * 12, gl.ELEMENT_ARRAY_BUFFER, gl.DYNAMIC_DRAW); this.vao = vao([{ buf: this.vb, attrs: [[0, 3, gl.FLOAT, false, 36, 0], [1, 2, gl.SHORT, true, 36, 12], [2, 2, gl.FLOAT, false, 36, 16], [4, 4, gl.UNSIGNED_BYTE, true, 36, 28], [5, 4, gl.UNSIGNED_BYTE, true, 36, 32]] }], this.eb); this.ix = new Uint32Array(this.cap * 3); }
    let v = 0, q = 0; const { f, s16, u, ix } = this; for (const o of this.R) { const P = o.P, c = o.s.col.map(tone); for (let i = 0; i < o.n; i++) { const a = i === o.cut + 1 && o.cut >= 0 ? i : Math.max(0, i - 1), b = i === o.cut ? i : Math.min(o.n - 1, i + 1), T = [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]], l = len(...T) || 1, t = octI16(T[0] / l, T[1] / l, T[2] / l); for (const sd of [-1, 1]) { const k = v * 9, B = v * 36; f[k] = P[i * 3]; f[k + 1] = P[i * 3 + 1]; f[k + 2] = P[i * 3 + 2]; s16[v * 18 + 6] = t[0]; s16[v * 18 + 7] = t[1]; f[k + 4] = sd; f[k + 5] = o.s.r; u[B + 28] = c[0]; u[B + 29] = c[1]; u[B + 30] = c[2]; u[B + 32] = 0; u[B + 35] = 0; v++; } if (i < o.n - 1 && i !== o.cut) { const j = v - 2; ix[q++] = j; ix[q++] = j + 1; ix[q++] = j + 3; ix[q++] = j; ix[q++] = j + 3; ix[q++] = j + 2; } } }
    this.ni = q; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, f, 0, v * 9); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.eb); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, ix, 0, q);
  }
  draw(v) { if (v.pass !== 'glass' || !this.R.length) return; if (this.dirty) { this.dirty = false; this.build(); } if (!this.ni) return; this.p.use(); state({ write: false, blend: ['ONE', 'SRC_ALPHA'], cull: null }); gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, this.ni, gl.UNSIGNED_INT, 0); v.stats.draws++; v.stats.tris += this.ni / 3; }
}
