// Turns an architectural description (boxes, lights, pipes, painted signs) into
// one renderable mesh, one lightmap layout and one collision list per room.
// Pure JavaScript with no DOM or WebGL: the test-suite runs it in Node.
import { U, SH, RNG, hash, clamp, SN, turnPort } from '../core/math.js';
import { MATS, MAT_ID } from './materials.js';
import { glyphUV, GLYPH_W } from './glyphs.js';

export const F_UVFACE = 1, F_VLIT = 2, F_DECAL = 4, F_BOARD = 8;   // vertex flags (bits 4-5: light group)
const STRIDE = 48;

// Rectangle [0..] minus holes, as a small set of rectangles. Vertical strips, merged sideways.
export function rectsMinus(a0, a1, b0, b1, holes) {
  const hs = holes.map(h => [Math.max(h[0], a0), Math.min(h[1], a1), Math.max(h[2], b0), Math.min(h[3], b1)]).filter(h => h[1] - h[0] > 1e-4 && h[3] - h[2] > 1e-4);
  const xs = [...new Set([a0, a1, ...hs.flatMap(h => [h[0], h[1]])].map(v => +v.toFixed(4)))].sort((p, q) => p - q);
  const out = []; let open = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    const x0 = xs[i], x1 = xs[i + 1], m = (x0 + x1) / 2;
    const cut = hs.filter(h => h[0] < m && h[1] > m).sort((p, q) => p[2] - q[2]);
    const spans = []; let y = b0;
    for (const h of cut) { if (h[2] > y + 1e-4) spans.push([y, h[2]]); y = Math.max(y, h[3]); }
    if (y < b1 - 1e-4) spans.push([y, b1]);
    const next = [];
    for (const s of spans) {
      const o = open.find(r => Math.abs(r[2] - s[0]) < 1e-4 && Math.abs(r[3] - s[1]) < 1e-4);
      if (o) { o[1] = x1; next.push(o); } else { const r = [x0, x1, s[0], s[1]]; out.push(r); next.push(r); }
    }
    open = next;
  }
  return out;
}

const rot = (t, c, s, v) =>
  t === 1 ? [c * v[0] + s * v[2], v[1], -s * v[0] + c * v[2]] :
  t === 2 ? [v[0], c * v[1] - s * v[2], s * v[1] + c * v[2]] :
  t === 3 ? [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]] : v;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function insideSolid(q, x, y, z, e = 1e-3) {
  let dx = x - q.cx, dy = y - q.cy, dz = z - q.cz;
  if (q.t === 4) return Math.abs(dy) < q.hy - e && dx * dx + dz * dz < (q.hx - e) * (q.hx - e);
  if (q.t) [dx, dy, dz] = rot(q.t, q.c, -q.s, [dx, dy, dz]);
  return Math.abs(dx) < q.hx - e && Math.abs(dy) < q.hy - e && Math.abs(dz) < q.hz - e;
}

export class Builder {
  constructor(room) {
    this.room = room;
    this.W = room.w * U; this.D = room.d * U; this.H = (room.h - 1) * U;
    this.lo = -(room.below || 0) * U - SH; this.hi = this.H + (room.up || 0) * U + SH;
    this.rng = new RNG(room.seed);
    this.mut = room.mut || {};
    this.solids = []; this.lights = []; this.quads = []; this.meshes = []; this.decals = [];
    this.sounds = []; this.inter = []; this.parts = {}; this._part = ''; this.T = [SH, SH, SH, SH];
    this.target = .8; this.fog = .010; this.age = .35; this.acoustic = null; this.sun = null; this.sky = null;
    this.water = null; this.flick = null; this.rain = null; this.detail = false; this.vents = [];
    this.spawn = null; this.probe = null;
  }

  // ---- primitives ---------------------------------------------------------------
  solid(q, o = {}) {
    const s = Object.assign({ t: 0, c: 1, s: 0, mat: 'cast', col: 1, occ: 1, vis: 1, g: '', part: this._part, det: this.detail ? 1 : 0 }, q, o);
    if (s.hx <= 1e-5 || s.hy <= 1e-5 || s.hz <= 1e-5) return null;
    this.solids.push(s); return s;
  }
  box(x0, y0, z0, x1, y1, z1, mat, o) {
    return this.solid({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, cz: (z0 + z1) / 2, hx: Math.abs(x1 - x0) / 2, hy: Math.abs(y1 - y0) / 2, hz: Math.abs(z1 - z0) / 2, mat }, o);
  }
  rbox(t, ang, cx, cy, cz, hx, hy, hz, mat, o) { return this.solid({ t, c: Math.cos(ang), s: Math.sin(ang), cx, cy, cz, hx, hy, hz, mat }, o); }
  column(cx, cz, r, y0, y1, mat, o) { return this.solid({ t: 4, cx, cy: (y0 + y1) / 2, cz, hx: r, hy: (y1 - y0) / 2, hz: r, mat }, o); }
  part(name, fn, props = {}) { const p = this._part; this._part = name; this.parts[name] = Object.assign({ name }, props); fn(); this._part = p; return this.parts[name]; }
  det(fn) { const d = this.detail; this.detail = true; fn(); this.detail = d; }

  // box addressed relative to a wall: a along it, t inward from the outer plane
  bx(side, a0, a1, y0, y1, t0, t1, mat, o) {
    const { W, D } = this;
    return side === 0 ? this.box(a0, y0, t0, a1, y1, t1, mat, o) : side === 2 ? this.box(a0, y0, D - t1, a1, y1, D - t0, mat, o)
      : side === 1 ? this.box(W - t1, y0, a0, W - t0, y1, a1, mat, o) : this.box(t0, y0, a0, t1, y1, a1, mat, o);
  }
  at(side, a, y, t) { const { W, D } = this; return side === 0 ? [a, y, t] : side === 2 ? [a, y, D - t] : side === 1 ? [W - t, y, a] : [t, y, a]; }
  len(side) { return side & 1 ? this.D : this.W; }

  // ---- shell --------------------------------------------------------------------
  ports(side) { return this.room.ports.filter(p => p.side === side); }
  // true if [a0,a1]x[y0,y1] on a wall is clear of doors and windows
  free(side, a0, a1, y0 = 0, y1 = 2, m = .25) {
    return !this.ports(side).some(p => a1 > p.c - p.w / 2 - m && a0 < p.c + p.w / 2 + m && y1 > p.sill - m && y0 < p.sill + p.h + m);
  }
  wall(side, o = {}) {
    const { mat = 'cast', y0 = this.lo, y1 = this.H + SH, t = SH, niches = [], holes = [] } = o;
    this.T[side] = t;
    const L = this.len(side), a0 = side & 1 ? this.T[0] : 0, a1 = side & 1 ? L - this.T[2] : L, g = o.g || 'w' + side;
    const ph = this.ports(side).map(p => [p.c - p.w / 2, p.c + p.w / 2, p.sill, p.sill + p.h]).concat(holes);
    const ok = niches.filter(n => this.free(side, n[0], n[1], n[2], n[3], .2));
    const skin = ok.length ? (o.skin || .12) : 0;
    if (skin) for (const r of rectsMinus(a0, a1, y0, y1, ph)) this.bx(side, r[0], r[1], r[2], r[3], 0, skin, o.back || mat, { g: g + 's' });
    for (const r of rectsMinus(a0, a1, y0, y1, ph.concat(ok))) this.bx(side, r[0], r[1], r[2], r[3], skin, t, mat, { g });
    for (const p of this.ports(side)) this.opening(p, t, mat);
    return ok;
  }
  // doors, sealed doorways, bars and glazing that live in a wall opening
  opening(p, t, mat) {
    const a0 = p.c - p.w / 2, a1 = p.c + p.w / 2, y0 = p.sill, y1 = p.sill + p.h, s = p.side;
    if (p.kind === 'sealed') {
      const style = p.style || 0;
      if (style === 0) this.bx(s, a0, a1, y0, y1, 0, t - .16, mat, { g: 'seal' + p.i });
      else if (style === 1) { this.bx(s, a0, a1, y0, y1, 0, t - .2, 'paintgry', { g: 'seal' + p.i }); this.bx(s, p.c - .009, p.c + .009, y0, y1, t - .2, t - .188, 'black', { occ: 0, col: 0 }); }
      else { const n = Math.round(p.h / .3); for (let i = 0; i < n; i++) this.bx(s, a0, a1, y0 + i * .3 + .006, y0 + (i + 1) * .3 - .006, 0, t - .12 - (hash(this.room.seed, p.i, i) % 3) * .008, 'hammered'); this.bx(s, a0, a1, y0, y1, 0, .05, 'black'); }
      return;
    }
    if (p.kind === 'door') {
      const f = .05, m = 'dull';
      // steel lining
      this.bx(s, a0 - f, a0, y0, y1 + f, 0, t + .025, m, { col: 0 }); this.bx(s, a1, a1 + f, y0, y1 + f, 0, t + .025, m, { col: 0 });
      this.bx(s, a0, a1, y1, y1 + f, 0, t + .025, m, { col: 0 });
      this.bx(s, a0, a1, y0 - .02, y0 + .004, 0, .12, 'steel', { col: 0, occ: 0 });
      // the leaf: each room owns its half. It slides into the wall; always the same way.
      const lm = p.leaf || 'paintgry', dir = [1, -1, -1, 1][s] * (p.flip ? -1 : 1), face = .045;
      this.part('door' + p.i, () => {
        this.bx(s, a0 + .002, a1 - .002, y0 + .01, y1 - .004, 0, face, lm, { col: 0, door: 1, g: 'leaf' });
        const ha = dir > 0 ? a0 + .12 : a1 - .12;
        this.bx(s, ha - .022, ha + .022, y0 + .85, y0 + 1.65, face, face + .028, 'steel', { col: 0, occ: 0 });
        this.bx(s, a0 + .002, a1 - .002, y0 + .01, y0 + .30, face, face + .004, 'steel', { col: 0, occ: 0 });
        if (p.w > 1.5) for (const k of [.33, .66]) this.bx(s, a0 + p.w * k - .006, a0 + p.w * k + .006, y0 + .3, y1, face, face + .006, 'black', { col: 0, occ: 0 });
      }, { type: 'door', port: p, axis: s & 1 ? [0, 0, dir * (p.w - .1)] : [dir * (p.w - .1), 0, 0] });
      const q0 = this.at(s, a0, y0, -.1), q1 = this.at(s, a1, y1, .2);
      this.inter.push({ type: 'door', port: p, a: q0.map((v, i) => Math.min(v, q1[i])), b: q0.map((v, i) => Math.max(v, q1[i])) });
    }
    if (p.kind === 'bars') {
      const n = Math.round(p.w / .15);
      for (let i = 1; i < n; i++) { const q = this.at(s, a0 + i * p.w / n, 0, .06); this.pipe([q[0], y0, q[2]], [q[0], y1, q[2]], .013, 'dull', { seg: 6 }); }
      this.bx(s, a0, a1, y0, y1, 0, .03, 'dull', { vis: 0, occ: 0 });
    }
    if (p.kind === 'window') {
      const f = .035;
      this.bx(s, a0, a0 + f, y0, y1, 0, .08, 'dull', { occ: 0 }); this.bx(s, a1 - f, a1, y0, y1, 0, .08, 'dull', { occ: 0 });
      this.bx(s, a0, a1, y0, y0 + f, 0, .08, 'dull', { occ: 0 }); this.bx(s, a0, a1, y1 - f, y1, 0, .08, 'dull', { occ: 0 });
      this.bx(s, a0, a1, y0, y1, 0, .02, 'glass', { vis: 0, occ: 0 });
    }
  }
  walls(o = {}) { [0, 2, 1, 3].forEach(s => this.wall(s, Object.assign({}, o, o[s] || {}))); }
  floor(o = {}) {
    const { mat = 'floor', y = 0, t = SH, holes = [] } = o;
    for (const r of rectsMinus(0, this.W, 0, this.D, holes)) this.box(r[0], y - t, r[2], r[1], y, r[3], mat, { g: 'f' + y });
  }
  ceil(o = {}) {
    const { mat = 'cast', y = this.H, t = SH, holes = [] } = o;
    for (const r of rectsMinus(0, this.W, 0, this.D, holes)) this.box(r[0], y, r[2], r[1], y + t, r[3], mat, { g: 'c' + y });
  }
  // thresholds: portals above the floor need a slab to stand on inside the jamb (walls provide it)

  // a shaft of light: opening in the ceiling, deep sides, luminous top
  skylight(x0, x1, z0, z1, h, o = {}) {
    const y = o.y ?? this.H, t = .25, m = o.mat || 'smooth', top = y + SH + h;
    this.box(x0 - t, y + SH, z0 - t, x0, top, z1 + t, m, { col: 0 }); this.box(x1, y + SH, z0 - t, x1 + t, top, z1 + t, m, { col: 0 });
    this.box(x0, y + SH, z0 - t, x1, top, z0, m, { col: 0 }); this.box(x0, y + SH, z1, x1, top, z1 + t, m, { col: 0 });
    if (o.bars) { const n = Math.max(1, Math.round((z1 - z0) / o.bars)); for (let i = 1; i < n; i++) { const z = z0 + (z1 - z0) * i / n; this.box(x0, y + SH * .5, z - .05, x1, y + SH + .25, z + .05, m, { col: 0 }); } }
    if (!o.open) { this.light((x0 + x1) / 2, top - .02, (z0 + z1) / 2, 'down', (x1 - x0) / 2, (z1 - z0) / 2, { color: o.color || [.90, .97, 1.06], k: o.k || 1, grp: o.grp, show: o.show ?? 1.0 }); this.box(x0 - t, top, z0 - t, x1 + t, top + .1, z1 + t, 'black', { col: 0 }); }
    return [x0, x1, z0, z1];
  }

  // ---- light -------------------------------------------------------------------
  light(x, y, z, dir, a, b, o = {}) {
    const ax = { down: [[1, 0, 0], [0, 0, 1], [0, -1, 0]], up: [[1, 0, 0], [0, 0, 1], [0, 1, 0]], '+x': [[0, 0, 1], [0, 1, 0], [1, 0, 0]], '-x': [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], '+z': [[1, 0, 0], [0, 1, 0], [0, 0, 1]], '-z': [[1, 0, 0], [0, 1, 0], [0, 0, -1]] }[dir];
    const n = ax[2], L = { p: [x + n[0] * .004, y + n[1] * .004, z + n[2] * .004], u: ax[0].map(v => v * a), v: ax[1].map(v => v * b), n, color: o.color || this.white, k: o.k ?? 1, grp: o.grp || 0, show: o.show ?? 1, det: o.det };
    if (o.off) L.k = 0;
    if (L.k > 0) this.lights.push(L);
    if (o.vis !== 0) {
      // visible luminous face
      let T = ax[0]; if (cross(T, ax[1]).some((v, i) => Math.abs(v - n[i]) > .1)) T = T.map(v => -v);
      const c = [x, y, z], O = c.map((v, i) => v - T[i] * a - ax[1][i] * b + n[i] * .002);
      this.quads.push({ o: O, T, B: ax[1], N: n, w: a * 2, h: b * 2, mat: 'light', light: L });
    }
    return L;
  }
  get white() { return this.room.white || [1, .985, .94]; }

  // ---- small things ------------------------------------------------------------
  pipe(p, q, r, mat, o = {}) {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d), N = o.seg || 10; if (L < 1e-3) return;
    const w = d.map(v => v / L), h = Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    let u = cross(h, w); const ul = Math.hypot(...u); u = u.map(x => x / ul); const v = cross(w, u), R = Math.max(1, Math.ceil(L / 1.5));
    const m = { pos: [], nor: [], uv: [], tan: [], idx: [], mat, part: this._part, det: this.detail ? 1 : 0 };
    for (let i = 0; i <= R; i++) for (let j = 0; j <= N; j++) {
      const a = j / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), n = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s], t = i / R;
      m.pos.push([p[0] + d[0] * t + n[0] * r, p[1] + d[1] * t + n[1] * r, p[2] + d[2] * t + n[2] * r]); m.nor.push(n); m.uv.push([a * r, t * L]); m.tan.push([-u[0] * s + v[0] * c, -u[1] * s + v[1] * c, -u[2] * s + v[2] * c]);
      if (i < R && j < N) { const k = i * (N + 1) + j, e = k + N + 1; m.idx.push(k, e + 1, e, k, k + 1, e + 1); }
    }
    if (o.caps) for (const [e, sg] of [[p, -1], [q, 1]]) {
      const k = m.pos.length; m.pos.push(e); m.nor.push(w.map(x => x * sg)); m.uv.push([0, 0]); m.tan.push(u);
      for (let j = 0; j <= N; j++) { const a = j / N * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r; m.pos.push([e[0] + u[0] * c + v[0] * s, e[1] + u[1] * c + v[1] * s, e[2] + u[2] * c + v[2] * s]); m.nor.push(w.map(x => x * sg)); m.uv.push([c, s]); m.tan.push(u); if (j < N) m.idx.push(k, sg > 0 ? k + 1 + j : k + 2 + j, sg > 0 ? k + 2 + j : k + 1 + j); }
    }
    this.meshes.push(m);
    if (r > .09 && o.occ !== 0) { // large pipes cast light-bake shadows and can be bumped into
      const e = r * .8, ax = w.map(Math.abs), i = ax.indexOf(Math.max(...ax)); if (ax[i] > .99) { const half = [e, e, e]; half[i] = L / 2; this.solid({ cx: (p[0] + q[0]) / 2, cy: (p[1] + q[1]) / 2, cz: (p[2] + q[2]) / 2, hx: half[0], hy: half[1], hz: half[2], mat }, { vis: 0, col: o.col ?? 1 }); }
    }
  }
  // painted text on a wall, centred on a, baseline y
  text(side, a, y, str, size, o = {}) {
    const adv = size * (o.adv || .64); let x = a - (o.left ? 0 : str.length * adv / 2);
    for (const ch of str) { if (ch !== ' ') this.stamp(side, x, x + size * GLYPH_W, y, y + size, glyphUV(ch), o); x += adv; }
  }
  stamp(side, a0, a1, y0, y1, uv, o = {}) {
    // a0/a1 run to the viewer's right as they face the wall
    const t = (o.t ?? this.T[side]) + .003, P = (a, y) => this.at(side, this.seen(side, a), y, t), n = SN[side];
    this.decals.push({ q: [P(a0, y0), P(a1, y0), P(a1, y1), P(a0, y1)], n: [-n[0], 0, -n[1]], uv, mat: o.mat || 'ink', board: o.board });
  }
  // wall coordinate <-> distance along the wall towards the viewer's right (its own inverse)
  seen(side, a) { return side >= 2 ? this.len(side) - a : a; }
  label(side, a, y, str, size, o) { this.text(side, this.seen(side, a), y, str, size, o); }

  // The facility signs each opening with a miniature plan of what lies behind it,
  // turned so that the way in is at the bottom.
  plan(side, a, y, size, r, entry = 2, o = {}) {
    let w = r.w, d = r.d, ports = (o.ports || r.ports).filter(p => p.kind !== 'sealed' && p.kind !== 'window').map(p => ({ side: p.side, c: p.c / U, w: p.w / U }));
    for (let k = (6 - entry) % 4; k > 0; k--) { ports = ports.map(p => Object.assign(turnPort(p.side, p.c, w, d), { w: p.w })); [w, d] = [d, w]; }
    const k = size / Math.max(w, d), e = Math.max(.006, size * .035), full = glyphUV('#'), x0 = this.seen(side, a) - w * k / 2; w *= k; d *= k;
    const seg = (s, p0, p1) => {
      if (p1 - p0 < .002) return;
      if (s === 0) this.stamp(side, x0 + p0, x0 + p1, y + d - e, y + d, full, o); else if (s === 2) this.stamp(side, x0 + p0, x0 + p1, y, y + e, full, o);
      else if (s === 1) this.stamp(side, x0 + w - e, x0 + w, y + d - p1, y + d - p0, full, o); else this.stamp(side, x0, x0 + e, y + d - p1, y + d - p0, full, o);
    };
    for (let s = 0; s < 4; s++) {
      let p0 = 0; const L = s & 1 ? d : w;
      for (const p of ports.filter(p => p.side === s).sort((m, n) => m.c - n.c)) { seg(s, p0, clamp((p.c - p.w / 2) * k, 0, L)); p0 = clamp((p.c + p.w / 2) * k, 0, L); }
      seg(s, p0, L);
    }
    return d;
  }

  sound(type, p, gain = 1, o = {}) { this.sounds.push(Object.assign({ type, p, gain }, o)); }

  // Scale every fixture so the room's mean illumination lands on `target`,
  // whatever its size. Keeps procedural rooms exposed like deliberate photographs.
  normalise() {
    let S = 0, R = 0;
    for (const q of this.solids) if (q.vis && !q.part) { const a = 8 * (q.hx * q.hy + q.hy * q.hz + q.hx * q.hz) * .5, m = MATS[q.mat].tint; S += a; R += a * (m[0] + m[1] + m[2]) / 3; }
    const { W, D } = this, V = this.hi - this.lo, shell = 2 * (W * D + W * V + D * V); const rho = clamp(R / Math.max(S, 1), .1, .7);
    let F = 0; for (const l of this.lights) F += l.k * 4 * Math.hypot(...l.u) * Math.hypot(...l.v);
    const s = F > 0 ? this.target * shell * (1 - rho * .9) / F : 0;
    for (const l of this.lights) l.L = l.color.map(c => c * l.k * s);
    this.ambient = this.target * .5;
  }

  // ---- mesh --------------------------------------------------------------------
  finish(quality = 1) {
    const faces = [], occ = this.solids.filter(q => q.vis && !q.part);
    const bb = new Map(); const aabb = q => { let b = bb.get(q); if (!b) { let hx = q.hx, hy = q.hy, hz = q.hz; const c = Math.abs(q.c), s = Math.abs(q.s); if (q.t === 1) [hx, hz] = [c * hx + s * hz, s * hx + c * hz]; else if (q.t === 2) [hy, hz] = [c * hy + s * hz, s * hy + c * hz]; else if (q.t === 3) [hx, hy] = [c * hx + s * hy, s * hx + c * hy]; b = [q.cx - hx, q.cy - hy, q.cz - hz, q.cx + hx, q.cy + hy, q.cz + hz]; bb.set(q, b); } return b; };
    const W = this.W, D = this.D, lo = this.lo, hi = this.hi, e1 = .012;
    const out = (x, y, z) => x < .001 || z < .001 || x > W - .001 || z > D - .001 || y < lo || y > hi;
    for (const q of this.solids) {
      if (!q.vis || q.t === 4) continue;
      const peers = q.part ? this.solids.filter(p => p.part === q.part && p.vis) : occ, bq = aabb(q);
      const near = peers.filter(p => { if (p === q) return false; const b = aabb(p); return b[0] < bq[3] + .05 && b[3] > bq[0] - .05 && b[1] < bq[4] + .05 && b[4] > bq[1] - .05 && b[2] < bq[5] + .05 && b[5] > bq[2] - .05; });
      const inn = (x, y, z) => { for (const p of near) if (insideSolid(p, x, y, z)) return true; return false; };
      for (let f = 0; f < 6; f++) {
        const ax = f >> 1, sg = f & 1 ? 1 : -1, h = [q.hx, q.hy, q.hz];
        let N = [0, 0, 0]; N[ax] = sg;
        let T = ax === 1 ? [1, 0, 0] : cross([0, 1, 0], N), B = cross(N, T);
        const hw = Math.abs(T[0]) * h[0] + Math.abs(T[2]) * h[2], hh = Math.abs(B[1]) * h[1] + Math.abs(B[2]) * h[2];
        let O = [0, 1, 2].map(i => N[i] * h[i] - T[i] * hw - B[i] * hh);
        if (q.t) { N = rot(q.t, q.c, q.s, N); T = rot(q.t, q.c, q.s, T); B = rot(q.t, q.c, q.s, B); O = rot(q.t, q.c, q.s, O); }
        O = [O[0] + q.cx, O[1] + q.cy, O[2] + q.cz]; const w = hw * 2, hgt = hh * 2;
        const at = (a, b, n) => [O[0] + T[0] * a + B[0] * b + N[0] * n, O[1] + T[1] * a + B[1] * b + N[1] * n, O[2] + T[2] * a + B[2] * b + N[2] * n];
        // visible anywhere?
        const nx = clamp(Math.ceil(w / .5), 1, 24), ny = clamp(Math.ceil(hgt / .5), 1, 24); let vis = !!q.part;
        for (let i = 0; i < nx && !vis; i++) for (let j = 0; j < ny && !vis; j++) { const p = at((i + .5) / nx * w, (j + .5) / ny * hgt, e1); if (!out(...p) && !inn(...p)) vis = true; }
        if (!vis) continue;
        // classify edges: convex ones get worn arrises, concave ones collect dust
        let edge = 0;
        const E = [[0, -1], [0, 1], [1, -1], [1, 1]]; // a-, a+, b-, b+
        E.forEach(([d, s], k) => {
          let cv = 0, cc = 0;
          for (const t of [.2, .5, .8]) {
            const a = d ? t * w : s < 0 ? -e1 : w + e1, b = d ? (s < 0 ? -e1 : hgt + e1) : t * hgt, up = at(a, b, e1), dn = at(a, b, -e1);
            if (inn(...up)) cc++; else if (out(...up) || out(...dn) || inn(...dn)) continue; else cv++;
          }
          if (cc >= 2) edge |= 16 << k; else if (cv >= 2) edge |= 1 << k;
        });
        faces.push({ o: O, T, B, N, w, h: hgt, mat: q.mat, edge, part: q.part, det: q.det, g: q.g ? q.g + q.part : '', flags: q.t ? F_UVFACE : 0, seed: (q.g ? hash(q.g, f) : hash(q.cx * 50, q.cy * 50, q.cz * 50, f)) & 255 });
      }
    }
    if (this.water) { const [x0, x1, z0, z1] = this.water.rect; faces.push({ o: [x0, this.water.y, z1], T: [1, 0, 0], B: [0, 0, -1], N: [0, 1, 0], w: x1 - x0, h: z1 - z0, mat: 'water', edge: 0, part: '', g: '', flags: 0, seed: 1 }); }
    return this.pack(faces, quality);
  }

  pack(faces, quality) {
    // charts: coplanar faces of one wall share one, so light runs across it without seams
    const charts = [], byKey = new Map(), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (const f of faces) {
      const a = dot(f.o, f.T), b = dot(f.o, f.B), key = f.g && f.flags === 0 ? `${f.g}|${f.N}|${dot(f.o, f.N).toFixed(3)}` : null;
      let c = key && byKey.get(key);
      if (!c) { c = { a0: a, b0: b, a1: a + f.w, b1: b + f.h, f }; charts.push(c); if (key) byKey.set(key, c); }
      else { c.a0 = Math.min(c.a0, a); c.b0 = Math.min(c.b0, b); c.a1 = Math.max(c.a1, a + f.w); c.b1 = Math.max(c.b1, b + f.h); }
      f.c = c; f.a = a; f.b = b;
    }
    const cyl = this.solids.filter(q => q.vis && q.t === 4);
    for (const q of cyl) charts.push({ cyl: q, a0: 0, b0: 0, a1: q.hx * 2 * Math.PI, b1: q.hy * 2 });
    let area = 0; for (const c of charts) area += (c.a1 - c.a0) * (c.b1 - c.b0);
    let vcount = this.decals.length * 4; for (const m of this.meshes) vcount += m.pos.length;
    const cap = 150000 * quality; let s = Math.max(.15 / Math.sqrt(quality), Math.sqrt(area / cap)), AW, AH;
    for (;;) {
      let tot = 0, mw = 0;
      for (const c of charts) { c.tw = clamp(Math.round((c.a1 - c.a0) / s) + 1, 2, 500); c.th = clamp(Math.round((c.b1 - c.b0) / s) + 1, 2, 500); tot += c.tw * c.th; mw = Math.max(mw, c.tw); }
      AW = mw > 250 || tot > 50000 ? 512 : mw > 120 || tot > 12000 ? 256 : 128;
      charts.sort((p, q) => q.th - p.th || q.tw - p.tw);
      let x = 0, y = 0, rh = 0;
      for (const c of charts) { if (x + c.tw > AW) { y += rh; x = 0; rh = 0; } c.x = x; c.y = y; x += c.tw; rh = Math.max(rh, c.th); }
      y += rh; this.vrow = y; y += Math.ceil(vcount / AW);
      AH = Math.ceil(y / 4) * 4; this.used = (tot + vcount) / (AW * AH);
      if (AH <= 768) break; s *= 1.12;
    }

    const nq = faces.length + this.quads.length + this.decals.length + cyl.length * 32; let nv = nq * 4; for (const m of this.meshes) nv += m.pos.length;
    const buf = new ArrayBuffer(nv * STRIDE), f32 = new Float32Array(buf), i8 = new Int8Array(buf), u8 = new Uint8Array(buf); let v = 0;
    const put = (p, N, T, mat, edge, flags, seed, lx, ly, a, b, w, h, nw = 0) => {
      const o = v * 12, k = v * STRIDE; f32[o] = p[0]; f32[o + 1] = p[1]; f32[o + 2] = p[2];
      for (let i = 0; i < 3; i++) { i8[k + 12 + i] = Math.round(clamp(N[i], -1, 1) * 127); i8[k + 16 + i] = Math.round(clamp(T[i], -1, 1) * 127); }
      i8[k + 15] = Math.round(clamp(nw, 0, 1) * 127);
      u8[k + 20] = mat; u8[k + 21] = edge; u8[k + 22] = flags; u8[k + 23] = seed;
      f32[o + 6] = lx / AW; f32[o + 7] = ly / AH; f32[o + 8] = a; f32[o + 9] = b; f32[o + 10] = w; f32[o + 11] = h; return v++;
    };
    const bins = new Map(), bin = k => { let b = bins.get(k); if (!b) bins.set(k, b = []); return b; };
    const X = .0008; // overlap coplanar neighbours by less than a millimetre: no cracks
    for (const f of faces) {
      const c = f.c, sx = (c.tw - 1) / (c.a1 - c.a0), sy = (c.th - 1) / (c.b1 - c.b0), id = MAT_ID[f.mat], ix = bin(f.part || (f.det ? '~detail' : '')), k = v;
      for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const a = i ? f.w + X : -X, b = j ? f.h + X : -X;
        put([0, 1, 2].map(n => f.o[n] + f.T[n] * a + f.B[n] * b), f.N, f.T, id, f.edge, f.flags, f.seed, c.x + .5 + (f.a + i * f.w - c.a0) * sx, c.y + .5 + (f.b + j * f.h - c.b0) * sy, a, b, f.w, f.h);
      }
      ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    const SEG = 32;
    const bake = []; // pos N T ab size lm = 15 floats
    const bput = (p, N, T, a, b, w, h, lx, ly) => bake.push(p[0], p[1], p[2], N[0], N[1], N[2], T[0], T[1], T[2], a, b, w, h, lx / AW * 2 - 1, ly / AH * 2 - 1);
    const bquad = a => { for (const i of [0, 1, 2, 0, 2, 3]) bput(...a[i]); };
    const bounds = [];
    for (const c of charts) {
      const w = c.a1 - c.a0, h = c.b1 - c.b0, hx = .5 * w / (c.tw - 1), hy = .5 * h / (c.th - 1); bounds.push(c);
      if (c.cyl) {
        const q = c.cyl, ix = bin(q.part || ''), id = MAT_ID[q.mat], r = q.hx, y0 = q.cy - q.hy;
        for (let i = 0; i < SEG; i++) {
          const k = v, P = [];
          for (const [u, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const t = (i + u) / SEG, a = -t * Math.PI * 2, N = [Math.cos(a), 0, Math.sin(a)], T = [Math.sin(a), 0, -Math.cos(a)], p = [q.cx + N[0] * r, y0 + j * h, q.cz + N[2] * r];
            put(p, N, T, id, 0, F_UVFACE, hash(q.cx * 9, q.cz * 9) & 255, c.x + .5 + t * (c.tw - 1), c.y + .5 + j * (c.th - 1), t * w, j * h, w, h);
            const ey = j ? hy : -hy, ex = i === 0 && !u ? -.5 : i === SEG - 1 && u ? .5 : 0; P.push([[p[0], p[1] + ey, p[2]], N, T, t * w, j * h + ey, w, h, c.x + .5 + t * (c.tw - 1) + ex, c.y + j * c.th]); }
          ix.push(k, k + 1, k + 2, k, k + 2, k + 3); bquad(P);
        }
        continue;
      }
      const f = c.f, N = f.N, T = f.T, B = f.B, base = [0, 1, 2].map(n => f.o[n] + T[n] * (c.a0 - f.a) + B[n] * (c.b0 - f.b));
      bquad([[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => { const a = i ? w + hx : -hx, b = j ? h + hy : -hy; return [[0, 1, 2].map(n => base[n] + T[n] * a + B[n] * b), N, T, a, b, w, h, c.x + i * c.tw, c.y + j * c.th]; }));
    }
    let vt = 0; const vtex = (p, n) => { const x = vt % AW, y = this.vrow + Math.floor(vt / AW); vt++; bquad([[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => [p, n, [1, 0, 0], 0, 0, 0, 0, x + i, y + j])); return [x + .5, y + .5]; };
    for (const m of this.meshes) {
      const k = v, ix = bin(m.part || (m.det ? '~detail' : '')), id = MAT_ID[m.mat];
      m.pos.forEach((p, i) => { const [lx, ly] = vtex(p, m.nor[i]); put(p, m.nor[i], m.tan[i], id, 0, F_UVFACE | F_VLIT, 7, lx, ly, m.uv[i][0], m.uv[i][1], 9, 9); });
      for (const i of m.idx) ix.push(k + i);
    }
    for (const q of this.quads) {
      const k = v, ix = bin(''), L = q.light, col = L.color, mx = Math.max(...col);
      for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) put([0, 1, 2].map(n => q.o[n] + q.T[n] * i * q.w + q.B[n] * j * q.h), q.N, col.map(x => x / mx), MAT_ID.light, 0, L.grp << 4, 0, .5, .5, i * q.w, j * q.h, q.w, q.h, L.show / 4);
      ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    for (const d of this.decals) {
      const k = v, ix = bin('~decal'), [u0, v0, u1, v1] = d.uv, uv = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]], t = [d.q[1][0] - d.q[0][0], 0, d.q[1][2] - d.q[0][2]], tl = Math.hypot(...t) || 1;
      d.q.forEach((p, i) => { const [lx, ly] = vtex(p, d.n); put(p, d.n, t.map(x => x / tl), MAT_ID[d.mat], 0, F_UVFACE | F_VLIT | F_DECAL | (d.board ? F_BOARD : 0), 0, lx, ly, uv[i][0], uv[i][1], 1, 1); });
      ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    let ni = 0; for (const b of bins.values()) ni += b.length;
    const index = new Uint32Array(ni), ranges = {}; let p = 0;
    for (const [k, b] of bins) { index.set(b, p); ranges[k] = [p, b.length]; p += b.length; }
    return {
      verts: new Uint8Array(buf, 0, v * STRIDE), index, ranges, bake: new Float32Array(bake), aw: AW, ah: AH, used: this.used, texel: s,
      bounds: bounds.map(c => [c.x, c.y, c.tw, c.th]), tris: ni / 3, faces: faces.length, charts: charts.length,
    };
  }
}
