// Scene layers: static chunks and instanced models with per-instance culling, dithered LOD cross-fades and shadow proxies.
import { gl, Program, buffer, vao, state } from '../core/gl.js';
import { boxVisible, clamp } from '../core/math.js';
import S from '../shaders/index.js';

const F = () => gl.FLOAT;
export const VATTR = () => [[0, 3, gl.FLOAT, false, 36, 0], [1, 2, gl.SHORT, true, 36, 12], [2, 2, gl.FLOAT, false, 36, 16], [3, 4, gl.UNSIGNED_BYTE, false, 36, 24, 0, true], [4, 4, gl.UNSIGNED_BYTE, true, 36, 28], [5, 4, gl.UNSIGNED_BYTE, true, 36, 32]];
export const ISTRIDE = 68; // 3x4 matrix rows, rgba8 colour, 4 float params
export const IATTR = (o = 0) => [[6, 4, gl.FLOAT, false, ISTRIDE, o, 1], [7, 4, gl.FLOAT, false, ISTRIDE, o + 16, 1], [8, 4, gl.FLOAT, false, ISTRIDE, o + 32, 1], [9, 4, gl.UNSIGNED_BYTE, true, ISTRIDE, o + 48, 1], [10, 4, gl.FLOAT, false, ISTRIDE, o + 52, 1]];
export function identityInstance() { gl.vertexAttrib4f(6, 1, 0, 0, 0); gl.vertexAttrib4f(7, 0, 1, 0, 0); gl.vertexAttrib4f(8, 0, 0, 1, 0); gl.vertexAttrib4f(9, 1, 1, 1, 1); gl.vertexAttrib4f(10, 1, 0, 0, 0.37); }
const progs = {};
export function program(kind, defs = {}) { const k = kind + JSON.stringify(defs); return (progs[k] ||= new Program(kind + Object.keys(defs).map((d) => '+' + d).join(''), S[kind], defs)); }

// sorts the triangles of every marked range by surface class, so that each class can be drawn with its own small program
export function partition(m, of, n) {
  const ib = m.ib, vb = m.vb, out = ib.slice(), marks = m.marks?.length ? m.marks : [['main', 0]], R = {}, cls = (k) => of(vb[ib[k + 2] * 36 + 25]);
  marks.forEach(([name, s], i) => { const e = marks[i + 1]?.[1] ?? m.ni, c = Array(n).fill(0); for (let k = s; k < e; k += 3) c[cls(k)] += 3; let a = s; const st = c.map((x) => ((a += x), a - x)), w = [...st]; for (let k = s; k < e; k += 3) { const j = cls(k); out[w[j]++] = ib[k]; out[w[j]++] = ib[k + 1]; out[w[j]++] = ib[k + 2]; } R[name] = st.map((x, j) => [x, c[j]]); });
  m.ib = out; return R;
}
export class Geometry { // mesh from MB.done(), uploaded once
  constructor(m, inst = false, of = null, n = 1) { if (of) this.cls = partition(m, of, n); this.bb = m.bb; this.n = m.ni; this.nv = m.nv; this.it = m.ib instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; this.is = m.ib.BYTES_PER_ELEMENT; this.vb = buffer(m.vb); this.ib = buffer(m.ib, gl.ELEMENT_ARRAY_BUFFER); this.marks = m.marks || []; const b = m.bb; this.c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2]; this.r = Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2; this.vao = vao([{ buf: this.vb, attrs: VATTR() }], this.ib); }
  range(name) { const i = this.marks.findIndex((m) => m[0] === name); if (i < 0) return [0, this.n]; return [this.marks[i][1], (this.marks[i + 1]?.[1] ?? this.n) - this.marks[i][1]]; }
}

// ------------------------------------------------------------------ static world chunks (houses, walls, kerbs)
export class StaticLayer {
  constructor(set, defs = { ARCH: 1 }) { this.set = set; this.defs = defs; this.chunks = []; this.pg = program('mesh', defs); this.pw = null; this.ps = program('mesh', { SHADOW: 1 }); this.vis = []; }
  add(mesh, o = {}) { const g = mesh instanceof Geometry ? mesh : new Geometry(mesh, false, (t) => +(t === 2), 2), R = g.cls, c = { g, bb: g.bb, main: R.main, detail: R.detail || null, dd: o.detailDist || 45, far: o.far || 1e9, near: o.near || 0, shadow: o.shadow !== false, ...o }; if (Object.values(R).some((r) => r[1][1])) this.pw ||= program('mesh', { ...this.defs, WIN: 1 }); this.chunks.push(c); return c; }
  draw(v) {
    if (v.pass === 'glass') return; const sh = v.pass === 'shadow', V = this.vis; V.length = 0;
    if (!sh && !v.probe) { for (const c of this.chunks) c.o = Math.hypot(c.g.c[0] - v.cam[0], c.g.c[2] - v.cam[2]); this.chunks.sort((a, b) => a.o - b.o); }
    for (const c of this.chunks) {
      if (c.off || (sh && !c.shadow)) continue; if (!boxVisible(v.fr, c.bb, v.skipNear)) continue; const b = c.bb, dx = Math.max(b[0] - v.cam[0], 0, v.cam[0] - b[3]), dz = Math.max(b[2] - v.cam[2], 0, v.cam[2] - b[5]), d = Math.hypot(dx, dz); if (d > c.far || d < c.near || (v.probe && d > (v.mirror ? 170 : 80))) continue; if (sh && c.g.r * 2 < (v.cascade === 3 ? 0.8 : 0)) continue; if (v.occ && v.occ.box(b)) continue;
      V.push(c, c.detail && !v.probe && d < c.dd * v.lod && !(sh && v.cascade > 1));
    }
    if (!V.length) return; identityInstance(); if (sh) { this.ps.use().set('uSVP', v.vp).set('uFade', 1); state({ cull: null, offset: [v.cascade === 3 ? 2 : 1.4, 2] }); for (let i = 0; i < V.length; i += 2) { const c = V[i], m = c.main; gl.bindVertexArray(c.g.vao); this.go(c, m[0][0], m[0][1] + m[1][1], v); if (V[i + 1]) this.go(c, c.detail[0][0], c.detail[0][1] + c.detail[1][1], v); } return; }
    state({}); for (let k = 0; k < (this.pw ? 2 : 1); k++) { let on = false; for (let i = 0; i < V.length; i += 2) { const c = V[i], m = c.main[k], t = V[i + 1] ? c.detail[k] : null; if (!m[1] && !t?.[1]) continue; if (!on) { on = true; this.set.bind((k ? this.pw : this.pg).use(), v); } gl.bindVertexArray(c.g.vao); this.go(c, m[0], m[1], v); if (t) this.go(c, t[0], t[1], v); } }
  }
  go(c, s, n, v) { if (!n) return; gl.drawElements(gl.TRIANGLES, n, c.g.it, s * c.g.is); v.stats.draws++; v.stats.tris += n / 3; }
}

// ------------------------------------------------------------------ instanced models
let staging = new ArrayBuffer(1 << 20), sf = new Float32Array(staging), su = new Uint32Array(staging), ring = [], ri = 0;
export function pushInst(o, m, col = 0xffffffff, p = [1, 0, 0, 0]) { o.push(m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14], col, p[0], p[1], p[2], p[3]); }
export const rgba = (r, g, b, a = 1) => ((Math.round(a * 255) << 24) | (Math.round(Math.min(1, Math.max(0, b)) * 255) << 16) | (Math.round(Math.min(1, Math.max(0, g)) * 255) << 8) | Math.round(Math.min(1, Math.max(0, r)) * 255)) >>> 0;
export const tint = (c, k = 1) => rgba(...c.map((x) => Math.sqrt((x * k) / 2)));
export const paint = (c) => rgba(...c.map((x) => Math.sqrt(x)));

export class Model { // lods: [{geo|mesh, dist}], dist = distance at which this LOD ends for a 1 m radius object scale
  constructor(name, lods, o = {}) { this.name = name; this.lods = lods.map((l) => ({ ...l, g: l.g || new Geometry(l.mesh) })); this.kind = o.kind || 'mesh'; this.set = o.set; this.defs = o.defs || {}; this.shadow = o.shadow ?? true; this.shadowLod = o.shadowLod ?? 0; this.shadowDist = o.shadowDist ?? 1e9; this.glass = o.glass || null; this.c = o.c || this.lods[0].g.c; this.r = o.r || this.lods[0].g.r; this.cull = o.cull === undefined ? 'BACK' : o.cull; this.data = []; this.n = 0; this.minCascadeSize = o.minCascadeSize ?? 0.0; this.probe = o.probe !== false; }
  add(m, col, par) { pushInst(this.data, m, col, par); this.n++; return this; }
  bake() { const n = this.n, a = (this.f = new Float32Array(n * 17)), u = new Uint32Array(a.buffer), d = this.data; for (let i = 0; i < n * 17; i++) if (i % 17 === 12) u[i] = d[i]; else a[i] = d[i]; this.u = u; this.sph = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const o = i * 17, c = this.c, sc = Math.max(Math.hypot(a[o], a[o + 4], a[o + 8]), Math.hypot(a[o + 1], a[o + 5], a[o + 9]), Math.hypot(a[o + 2], a[o + 6], a[o + 10])); for (let k = 0; k < 3; k++) this.sph[i * 4 + k] = a[o + k * 4] * c[0] + a[o + k * 4 + 1] * c[1] + a[o + k * 4 + 2] * c[2] + a[o + k * 4 + 3]; this.sph[i * 4 + 3] = this.r * sc; } this.data = null; this.vis = []; return this; }
  hide(i) { this.sph[i * 4 + 3] = -1e9; } // taken out of every pass: a sphere of negative size is never in view
}
export class InstLayer {
  constructor() { this.models = []; this.batches = []; }
  add(m) { this.models.push(m); for (const l of m.lods) { l.prog = program(m.kind, l.defs || m.defs); if (m.kind === 'mesh') l.progF = program('mesh', { ...(l.defs || m.defs), FADE: 1 }); l.progS = program(m.kind, { ...((l.defs || m.defs).CUTOUT ? { CUTOUT: 1 } : {}), SHADOW: 1 }); } if (m.glass) m.glass.prog = program('glass'); if (!m.f) m.bake(); return m; }
  draw(v) {
    const fr = v.fr, cx = v.cam[0], cy = v.cam[1], cz = v.cam[2], sh = v.pass === 'shadow', gp = v.pass === 'glass', occ = v.occ, B = this.batches; B.length = 0; let w = 0;
    for (const m of this.models) {
      if (sh && !m.shadow) continue; if (gp && !m.glass) continue; if (v.probe && !m.probe) continue; const L = m.lods.length, lists = (m._l ||= [...Array(L * 2 + 1)].map(() => [])); for (const l of lists) l.length = 0; const S = m.sph, maxD = (m.lods[L - 1].dist || 1e9) * v.lod; const live = v.step !== undefined; if (live && (!m.cl || m.cl.length < m.n)) { m.cl = new Int8Array(m.n); m.pl = new Int8Array(m.n); m.ft = new Float32Array(m.n); m.fs = new Int32Array(m.n).fill(-9); }
      for (let i = 0; i < m.n; i++) {
        const x = S[i * 4], y = S[i * 4 + 1], z = S[i * 4 + 2], r = S[i * 4 + 3]; let out = false; for (let k = 0; k < 24; k += 4) { if (sh && k === 16) continue; if (fr[k] * x + fr[k + 1] * y + fr[k + 2] * z + fr[k + 3] < -r) { out = true; break; } } if (out) continue; if (occ && occ.sphere(x, y, z, r)) continue;
        const d = Math.max(0, Math.hypot(x - cx, y - cy, z - cz) - r * 0.5);
        if (live) { /* one level of detail at a time; a change dithers over in under half a second instead of depending on distance */
          let t = 0, c = m.cl[i]; while (t < L && d >= (m.lods[t].dist || 1e9) * v.lod) t++; if (m.fs[i] !== v.frame - 1 || v.snap) { c = m.cl[i] = t; m.ft[i] = 0; } else if (t !== c && !(m.ft[i] > 0)) { const e = (m.lods[Math.min(t, c)].dist || 1e9) * v.lod; if (Math.abs(d - e) > Math.min(1.2, e * 0.03)) { m.pl[i] = c; c = m.cl[i] = t; m.ft[i] = 1; } } m.fs[i] = v.frame;
          if (m.ft[i] > 0) { const f = (m.ft[i] = Math.max(0, m.ft[i] - v.step)), k = Math.max(0.004, 1 - f); if (f > 0) { if (c < L) lists[c * 2 + 1].push(i, k); if (m.pl[i] < L) lists[m.pl[i] * 2 + 1].push(i, -k); continue; } } if (c < L) lists[c * 2].push(i, 1); continue;
        }
        if (d > maxD) continue; if (sh) { if (d > m.shadowDist || r < m.minCascadeSize * v.cascade) continue; let l = Math.min(L - 1, m.shadowLod + (m.kind === 'foliage' && !v.r.fullShadow ? Math.min(2, v.cascade) : v.cascade > 1 ? 1 : 0)); while (l < L - 1 && d > m.lods[l].dist * v.lod * 1.2) l++; lists[l * 2].push(i, 1); continue; }
        if (gp) { if (d < (m.glass.dist || 1e9) * v.lod) lists[L * 2].push(i, 1); continue; }
        for (let l = 0; l < L; l++) if (d < (m.lods[l].dist || 1e9) * v.lod) { lists[l * 2].push(i, 1); break; }
      }
      for (let k = 0; k < lists.length; k++) { const q = lists[k]; if (!q.length) continue; const n = q.length / 2, need = (w + n * 17) * 4; if (need > staging.byteLength) { const nb = new ArrayBuffer(Math.max(need, staging.byteLength * 2)); new Uint8Array(nb).set(new Uint8Array(staging)); staging = nb; sf = new Float32Array(nb); su = new Uint32Array(nb); } const o0 = w; for (let j = 0; j < n; j++) { const i = q[j * 2] * 17; for (let e = 0; e < 17; e++) su[w + e] = m.u[i + e]; sf[w + 13] = q[j * 2 + 1]; w += 17; } B.push([m, k, o0 * 4, n]); }
    }
    if (!w) return; if (!ring.length) for (let i = 0; i < 24; i++) ring.push({ b: gl.createBuffer(), s: 0 }); const rb = ring[(ri = (ri + 1) % ring.length)]; gl.bindBuffer(gl.ARRAY_BUFFER, rb.b); if (rb.s < w * 4) { rb.s = w * 4 + 65536; gl.bufferData(gl.ARRAY_BUFFER, rb.s, gl.DYNAMIC_DRAW); } gl.bufferSubData(gl.ARRAY_BUFFER, 0, sf, 0, w);
    B.sort((a, b) => key(a) + (a[1] >> 1) * 1e3 - key(b) - (b[1] >> 1) * 1e3); /* near levels of detail first */ let last = null, lset = null;
    for (const [m, k, off, n] of B) {
      const lod = gp ? m.glass : m.lods[k >> 1], fade = k & 1, p = gp ? lod.prog : sh ? lod.progS : fade && lod.progF ? lod.progF : lod.prog; if (p !== last || lset !== m.set) { p.use(); if (sh) { p.set('uSVP', v.vp).set('uFade', 1); m.set.bind(p, v); } else m.set.bind(p, v); if (gp) v.r.bindReflect(p); last = p; lset = m.set; } const cull = lod.cull !== undefined ? lod.cull : m.cull; state(sh ? { cull: null, offset: [v.cascade === 3 ? 2 : 1.4, 2] } : gp ? { write: false, blend: ['ONE', 'SRC_ALPHA'], cull: null } : { cull });
      gl.bindVertexArray(lod.g.vao); gl.bindBuffer(gl.ARRAY_BUFFER, rb.b); for (const [l, c, t, nm, st, of, dv] of IATTR(off)) { if (!lod.g.inst) { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); } gl.vertexAttribPointer(l, c, t, nm, st, of); } lod.g.inst = true; gl.drawElementsInstanced(gl.TRIANGLES, lod.g.n, lod.g.it, 0, n); v.stats.draws++; v.stats.tris += (lod.g.n / 3) * n;
    }
    if (gp) state({});
  }
}
let kid = 0; const key = (b) => ((b[0]._k ||= ++kid) + (b[0].kind === 'foliage' ? 1e4 : 0) + (b[0].defs.CUTOUT ? 5e3 : 0));

// ------------------------------------------------------------------ material sets: texture arrays plus per-layer parameters
export class MatSet { constructor(tA, tB, params, name = 'uMatP', inv = null) { this.tA = tA; this.tB = tB; this.params = params; this.name = name; this.inv = inv; } bind(p, v) { p.tex('tA', this.tA); if (p.unit.tB) p.tex('tB', this.tB); p.once(this.name, this.params).set('uBias', v.bias || 0).set('uFade', 1); if (this.inv) p.once('uMatI', this.inv); return p; } }
