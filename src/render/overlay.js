// Things drawn on top of finished geometry: decals blended into the G-buffer, and overhead cables.
import { gl, buffer, vao, state, Tex } from '../core/gl.js';
import { Geometry, program } from './layers.js';
import { boxVisible, clamp } from '../core/math.js';
import { MB, octI16, norm3 } from '../world/mb.js';
import * as P from '../world/street.js';

const hs = (v) => clamp((Math.log2(v) + 6) / 10, 0, 1); // half sizes are stored on a log scale, 1/64 m to 16 m
export class DecalLayer {
  constructor(set) { this.set = set; this.parts = [new Map(), new Map()]; this.chunks = [[], []]; }
  part(k, x, z) { const id = Math.floor((x + 600) / 40) * 64 + Math.floor((z + 600) / 40); let b = this.parts[k].get(id); if (!b) { b = new MB(512); this.parts[k].set(id, b); } return b; }
  // drape a w x d rectangle over the ground. ry: local +z in the world. o: {type, uv:[u0,v0,u1,v1], color, a, wear, half, h(x,z), step, lift}
  drape(x, z, ry, w, d, o = {}) {
    const ao = o.type === 3, b = this.part(ao ? 1 : 0, x, z), c = Math.cos(ry), s = Math.sin(ry), st = o.step || 0.8, nx = Math.max(1, Math.ceil(w / st)), nz = Math.max(1, Math.ceil(d / st)), h = o.h || P.heightAt, lift = o.lift ?? 0.007, uv = o.uv, n0 = b.nv, e = 0.12; b.mat(o.layer || 0, { type: o.type || 0, rough: o.rough ?? 0.6 }); b.setColor(o.color || [1, 1, 1], o.a ?? 1); b.wind = [hs(o.half?.[0] ?? w / 2), hs(o.half?.[1] ?? d / 2), clamp(o.wear ?? 0.3, 0, 1), o.rnd ?? 0.5];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx - 0.5, v = j / nz - 0.5, lx = u * w, lz = v * d, X = x + c * lx + s * lz, Z = z - s * lx + c * lz, y = h(X, Z), n = norm3([h(X - e, Z) - h(X + e, Z), 2 * e, h(X, Z - e) - h(X, Z + e)]); b.v(X, y + lift, Z, n[0], n[1], n[2], uv ? uv[0] + (uv[2] - uv[0]) * (u + 0.5) : lx, uv ? uv[1] + (uv[3] - uv[1]) * (v + 0.5) : lz); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = n0 + j * (nx + 1) + i, q = a + nx + 1; b.tri(a, q, q + 1); b.tri(a, q + 1, a + 1); } return this;
  }
  // free quad (kerb faces, walls): four corners counter-clockwise from the lower left
  quad(p, uv, o = {}) { const b = this.part(0, p[0][0], p[0][2]); b.mat(o.layer || 0, { type: o.type || 0, rough: o.rough ?? 0.6 }); b.setColor(o.color || [1, 1, 1], o.a ?? 1); b.wind = [hs(o.half?.[0] ?? 0.2), hs(o.half?.[1] ?? 0.1), clamp(o.wear ?? 0.3, 0, 1), o.rnd ?? 0.5]; b.face(p, uv); return this; }
  // contact shade below something with the footprint 2hx x 2hz
  shade(x, z, ry, hx, hz, k = 0.8, h) { const m = this.part(1, x, z), i0 = m.ni; this.drape(x, z, ry, 2 * hx + 1.4, 2 * hz + 1.4, { type: 3, half: [hx, hz], wear: k, step: 0.9, lift: 0.004, h }); return { b: m, i0, i1: m.ni }; }
  // what stood there has gone, and its shade with it
  hide(r) { const g = r?.b?.geo; if (!g || r.off) return; r.off = true; gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, r.i0 * g.is, new Uint8Array((r.i1 - r.i0) * g.is)); }
  bake() { this.parts.forEach((m, k) => { for (const b of m.values()) { const g = new Geometry(b.done()); this.chunks[k].push(g); b.geo = g; b.buf = b.f = b.s = b.u = b.idx = null; } }); this.parts = null; this.pc = program('decal'); this.pa = program('decal', { AOPASS: 1 }); return this; }
  draw(v) {
    if (v.pass !== 'gbuf') return; [[this.pc, ['SRC_ALPHA', 'ONE_MINUS_SRC_ALPHA', 'ZERO', 'ONE'], 90], [this.pa, ['ZERO', 'ONE', 'ZERO', 'SRC_ALPHA'], 120]].forEach(([p, blend, far], k) => {
      let on = false; for (const g of this.chunks[k]) { const b = g.bb, d = Math.hypot(Math.max(b[0] - v.cam[0], 0, v.cam[0] - b[3]), Math.max(b[2] - v.cam[2], 0, v.cam[2] - b[5])); if (d > far || !boxVisible(v.fr, b)) continue; if (!on) { on = true; p.use(); this.set.bind(p, v); p.tex('tScar', this.scar ? this.scar.tex : (this.none ||= new Tex({ w: 1, h: 1, fmt: 'rgba8', data: new Uint8Array(4) }))).set('uScarS', this.scar ? this.scar.xf : [0, 0, 1, 1]); state({ write: false, blend, cull: null, offset: [-1, -2] }); } gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.n, g.it, 0); v.stats.draws++; v.stats.tris += g.n / 3; }
    }); state({});
  }
}

export class WireLayer {
  constructor() { this.v = []; this.i = []; this.n = 0; this.log = []; this.bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; }
  // cable from a to b hanging by sag metres; r = radius
  span(a, b, sag, r = 0.012, col = [0.02, 0.02, 0.021], seed = 0.3) {
    this.log.push({ a, b, sag, r, col, seed, i: [this.i.length, 0] }); const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(3, Math.ceil(L / 2.2)), at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; for (let i = 0; i <= n; i++) { const t = i / n, p = at(t), e = 0.01, q = at(t + e), o = at(t - e), T = norm3([q[0] - o[0], q[1] - o[1], q[2] - o[2]]); for (const s of [-1, 1]) this.v.push(p, T, s, r, col, 4 * t * (1 - t) * Math.min(1, sag), seed); for (let k = 0; k < 3; k++) { this.bb[k] = Math.min(this.bb[k], p[k]); this.bb[k + 3] = Math.max(this.bb[k + 3], p[k]); } if (i < n) { const j = this.n; this.i.push(j, j + 1, j + 3, j, j + 3, j + 2); } this.n += 2; } this.log[this.log.length - 1].i[1] = this.i.length; return this;
  }
  bake() { if (!this.n) return this; const b = new ArrayBuffer(this.n * 36), f = new Float32Array(b), s = new Int16Array(b), u = new Uint8Array(b), V = this.v, tone = (c) => Math.round(Math.sqrt(c / 2) * 255); for (let i = 0; i < this.n; i++) { const [p, T, sd, r, c, sw, seed] = V.slice(i * 7, i * 7 + 7), o = octI16(...T), k = i * 9, B = i * 36; f[k] = p[0]; f[k + 1] = p[1]; f[k + 2] = p[2]; s[i * 18 + 6] = o[0]; s[i * 18 + 7] = o[1]; f[k + 4] = sd; f[k + 5] = r; u[B + 28] = tone(c[0]); u[B + 29] = tone(c[1]); u[B + 30] = tone(c[2]); u[B + 32] = sw * 255; u[B + 35] = seed * 255; } const ib = new Uint32Array(this.i); this.ni = ib.length; this.vb = buffer(new Uint8Array(b)); const eb = (this.ib = buffer(ib, gl.ELEMENT_ARRAY_BUFFER)); this.vao = vao([{ buf: this.vb, attrs: [[0, 3, gl.FLOAT, false, 36, 0], [1, 2, gl.SHORT, true, 36, 12], [2, 2, gl.FLOAT, false, 36, 16], [4, 4, gl.UNSIGNED_BYTE, true, 36, 28], [5, 4, gl.UNSIGNED_BYTE, true, 36, 32]] }], eb); this.p = program('wire'); this.v = this.i = null; return this; }
  draw(v) { if (v.pass !== 'glass' || !this.ni) return; this.p.use(); state({ write: false, blend: ['ONE', 'SRC_ALPHA'], cull: null }); gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, this.ni, gl.UNSIGNED_INT, 0); v.stats.draws++; v.stats.tris += this.ni / 3; }
}
