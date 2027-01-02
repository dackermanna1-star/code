// Procedural plants, skinned with scanned leaves and bark. Shapes follow real Amazonian growth forms:
// plank-buttressed canopy trees, slim pole trees, stilted palms, heliconias, lianas, climbing aroids, leaf litter.
// Every builder returns { leaf:[lod0,lod1,lod2], wood:[...] }; either part may be missing.
import { rng, clamp, lerp, smooth, TAU } from './util.js';

const V = {
  add: (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  mix: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
};
const polar = (yaw, pitch) => [Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)];

/** Accumulates triangles. D = (texture layer, flutter flex or moss, occlusion, phase). */
export class Mesh {
  constructor() { this.P = []; this.N = []; this.U = []; this.D = []; this.I = []; }
  get n() { return this.P.length / 3; }
  vert(p, n, u, v, d) { this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.U.push(u, v); this.D.push(d[0], d[1], d[2], d[3]); }
  /** A blade: grid bent along its length. uv = [u0,v0,u1,v1], base at v1. */
  blade(o) {
    const { base, dir, up = [0, 1, 0], len, wid, droop = .5, fold = 0, sl = 3, sw = 2, layer, uv = [0, 0, 1, 1], flex = [.1, 1], ao = [1, 1], phase = 0, twist = 0, taper = 0, rag = 0, r } = o;
    let d = V.norm(dir), side = V.norm(V.cross(d, up)); if (!isFinite(side[0]) || Math.hypot(...V.cross(d, up)) < 1e-3) side = [1, 0, 0];
    let p = base, b0 = this.n; const st = len / sl;
    for (let i = 0; i <= sl; i++) {
      const t = i / sl, nr = V.norm(V.cross(side, d)), c = Math.cos(twist * t), s = Math.sin(twist * t), sd = V.add(V.scale(side, c), nr, s), no = V.norm(V.add(V.scale(nr, c), side, -s));
      const w = wid * .5 * (1 - taper * t);
      for (let j = 0; j <= sw; j++) {
        const q = j / sw * 2 - 1, k = Math.abs(q) * fold * w * 2 + (rag && r && j !== sw / 2 ? (r() - .5) * rag : 0);
        this.vert(V.add(V.add(p, sd, q * w), no, k), V.norm(V.add(no, sd, -Math.sign(q) * fold * .8)), lerp(uv[0], uv[2], j / sw), lerp(uv[3], uv[1], t), [layer, lerp(flex[0], flex[1], t), lerp(ao[0], ao[1], t), phase]);
      }
      if (i < sl) { // bend towards the ground as it reaches outwards
        const a = droop * (.35 + t) / sl, down = [0, -1, 0], k = V.dot(d, down); d = V.norm(V.add(d, V.sub(down, V.scale(d, k)), Math.sin(a))); side = V.norm(V.sub(side, V.scale(d, V.dot(side, d)))); p = V.add(p, d, st);
      }
    }
    const row = sw + 1; for (let i = 0; i < sl; i++) for (let j = 0; j < sw; j++) { const a = b0 + i * row + j; this.I.push(a, a + 1, a + row, a + 1, a + row + 1, a + row); }
    return p;
  }
  /** A tube along a polyline. rad(t,ang) gives the radius, so buttresses are just a radius function. */
  tube(pts, rad, seg, layer, o = {}) {
    const { ao = () => 1, moss = () => 0, vs = 0, cap = false, phase = 0 } = o, b0 = this.n, n = pts.length; let ref = Math.abs(V.norm(V.sub(pts[1], pts[0]))[1]) > .9 ? [1, 0, 0] : [0, 1, 0], L = 0;
    const r0 = rad(.5, 0), ur = Math.max(1, Math.round(TAU * r0 / 1.5)), vk = vs || ur / (TAU * Math.max(r0, .02));
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), d = V.norm(V.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])); const a = V.norm(V.cross(ref, d)), b = V.cross(d, a); ref = b;                      // parallel-transported frame
      if (i) L += Math.hypot(...V.sub(pts[i], pts[i - 1]));
      for (let j = 0; j <= seg; j++) {
        const g = j / seg * TAU, e = .02, r = rad(t, g), dr = (rad(t, g + e) - rad(t, g - e)) / (2 * e), c = Math.cos(g), s = Math.sin(g), dir = V.add(V.scale(a, c), b, s), tan = V.add(V.scale(a, -s), b, c);
        const t2 = Math.min(1, t + .5 / (n - 1)), t1 = Math.max(0, t - .5 / (n - 1)), dz = (rad(t2, g) - rad(t1, g)) / (Math.hypot(...V.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])) * .5 + 1e-4);
        this.vert(V.add(pts[i], dir, r), V.norm(V.add(V.add(dir, tan, -dr / Math.max(r, .01)), d, -dz)), j / seg * ur, L * vk, [layer, moss(t, g), ao(t, g), phase]);
      }
    }
    const row = seg + 1; for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = b0 + i * row + j; this.I.push(a, a + 1, a + row, a + 1, a + row + 1, a + row); }
  }
  data() { return { pos: new Float32Array(this.P), nor: new Float32Array(this.N), uv: new Float32Array(this.U), dat: new Float32Array(this.D), idx: new (this.n < 65536 ? Uint16Array : Uint32Array)(this.I) }; }
}
const path = (a, b, n, bow, r) => { const k = V.norm(V.cross(V.sub(b, a), [.3, 1, .2])), m = V.norm(V.cross(k, V.sub(b, a))), s1 = (r() - .5) * 2 * bow, s2 = (r() - .5) * 2 * bow, w = (r() - .5) * bow * .7; return Array.from({ length: n }, (_, i) => { const t = i / (n - 1), q = Math.sin(t * Math.PI), q2 = Math.sin(t * TAU); return V.add(V.add(V.mix(a, b, t), k, q * s1 + q2 * w), m, q * s2); }); };
const cell = (k) => [(k % 4) / 4, (k >> 2) / 2, (k % 4 + 1) / 4, ((k >> 2) + 1) / 2];       // leaf atlas cells (layers 8, 9)

// --------------------------------------------------------------------------------------------- canopy trees
/** Large tree with plank buttresses, a clear bole and a spreading crown. */
export function giant(seed, { H = 30, R = .5, butt = 5, reach = 1.5, bh = 3, bark = 0, sprig = 11, crown = 7.5, climber = true }) {
  const out = { wood: [], leaf: [] };
  for (let L = 0; L < 3; L++) {
    const r = rng(seed), w = new Mesh(), f = new Mesh(), lean = [r.range(-1, 1), 0, r.range(-1, 1)], fork = H * .62;
    const bp = Array.from({ length: butt }, (_, i) => ({ a: (i + r.range(-.25, .25)) / butt * TAU, k: r.range(.65, 1.2), h: r.range(.7, 1.15) }));
    const seg = [40, 20, 9][L], rows = [0, .25, .6, 1, 1.5, 2.1, 2.9, 4, 6, 9, 13, fork].filter((_, i) => L < 2 ? (L < 1 || i % 2 === 0 || i > 9) : [0, 3, 6, 9, 11].includes(i));
    const bole = rows.map(y => V.add([0, y - .35, 0], lean, (y / fork) ** 2 * .9 + .12 * Math.sin(y * .5)));
    const at = t => rows[0] + (() => { const k = t * (rows.length - 1), i = Math.min(rows.length - 2, Math.floor(k)); return lerp(rows[i], rows[i + 1], k - i); })();
    const taper = y => R * (1.06 - .42 * y / fork);
    const rad = (t, g) => { const y = at(t); let e = 0; for (const b of bp) { const h = bh * b.h; if (y >= h) continue; let d = Math.abs(((g - b.a + Math.PI) % TAU + TAU) % TAU - Math.PI); const q = 1 - y / h, wd = .15 + .1 * (1 - q); e += reach * b.k * q * q * (.55 + .45 * q) * Math.exp(-((d / wd) ** 2)); } return taper(y) * (1 + .05 * Math.sin(g * 3 + y) + .22 * Math.exp(-y * 1.1)) + e; };
    const mossy = (t, g) => clamp(.75 - at(t) * .06 + .25 * Math.sin(g + 1)) * .9;
    w.tube(bole, rad, seg, bark, { moss: mossy, ao: (t, g) => { const y = at(t); return .35 + .65 * smooth(0, 1.1, y + (rad(t, g) - taper(y)) * .5); } });
    if (L < 2) for (const b of bp) for (let k = 0; k < (L ? 1 : 2); k++) {        // surface roots snaking off the buttresses
      const a = b.a + r.range(-.3, .3), l = reach * b.k * r.range(1.7, 3.2) + R, s = R + reach * b.k * .55, e = [Math.cos(a + r.range(-.5, .5)) * l, -.16, Math.sin(a) * l];
      const rr = r.range(.05, .09); w.tube(path([Math.cos(b.a) * s, .07, Math.sin(b.a) * s], e, L ? 5 : 9, .28, r), t => rr * (1.1 - .75 * t), L ? 4 : 7, bark, { moss: () => .55, ao: () => .6 });
    }
    const top = bole[bole.length - 1], limbs = r.int(3) + 5; let card = 0;
    for (let i = 0; i < limbs; i++) {
      const a = i / limbs * TAU + r.range(-.35, .35), up = r.range(.45, 1), rr = crown * r.range(.55, .95), end = V.add(top, [Math.cos(a) * rr, (H - fork) * up, Math.sin(a) * rr]), P = path(V.add(top, [0, -r.range(.3, 2.5), 0]), end, L ? 5 : 7, 1, r), r0 = R * r.range(.3, .46);
      w.tube(P, t => lerp(r0, r0 * .2, t), [8, 5, 3][L], bark, { moss: () => .5, ao: () => .8 });
      const subs = 4;
      for (let s = 0; s < subs; s++) {
        const q = P[Math.round(lerp(.42, 1, s / (subs - 1)) * (P.length - 1))], a2 = a + (s === subs - 1 ? 0 : (s % 2 ? 1 : -1) * r.range(.5, 1.3)), e2 = V.add(q, polar(a2, r.range(-.05, .5)), r.range(1.6, 3.2));
        if (L < 2) w.tube([q, V.add(V.mix(q, e2, .5), [0, .2, 0]), e2], t => lerp(r0 * .36, .018, t), L ? 3 : 4, bark, { ao: () => .8 });
        const nc = 9; for (let c = 0; c < nc; c++) {
          const yaw = a2 + (c / nc - .5) * 5 + r.range(-.4, .4), pit = r.range(-.65, .75), sz = r.range(1.5, 2.5), lay = r() < .8 ? sprig : 12, ph = r(), o = [r.range(-1.4, 1.4), 1.1, r.range(-1.4, 1.4)];
          card++;  if (L === 2 && card % 2) continue;
          f.blade({ base: V.add(V.mix(q, e2, r.range(.35, 1)), [r.range(-.4, .4), r.range(-.3, .5), r.range(-.4, .4)]), dir: polar(yaw, pit), up: o, len: sz * (L === 2 ? 1.45 : 1), wid: sz * (L === 2 ? 1.45 : 1), droop: r.range(.3, 1.3), fold: r.range(0, .3), sl: L ? (L === 2 ? 1 : 2) : 3, sw: L ? 1 : 2, layer: lay, flex: [.05, 1], ao: [.7, 1], phase: ph });
        }
      }
    }
    if (climber) { // aroid leaves shingling up the bole
      const a0 = r() * TAU, n = L === 2 ? 2 : 4; for (let k = 0; k < n; k++) {
        const y0 = .9 + k * (L === 2 ? 3.4 : 1.7), a = a0 + k * .22, hh = L === 2 ? 3.6 : 2.3, arc = 1.5, sg = L ? 3 : 6, b0 = f.n;
        for (let y = 0; y <= (L ? 1 : 3); y++) for (let j = 0; j <= sg; j++) { const g = a + (j / sg - .5) * arc, yy = y0 + y / (L ? 1 : 3) * hh, t = (() => { let i = 0; while (i < rows.length - 2 && rows[i + 1] < yy) i++; return (i + (yy - rows[i]) / (rows[i + 1] - rows[i])) / (rows.length - 1); })(), rd = Math.max(rad(t, g), taper(yy)) + .07 + .05 * Math.sin(j * 2.1 + y * 1.7), c = bole[0], lx = lean[0] * (yy / fork) ** 2 * .9, lz = lean[2] * (yy / fork) ** 2 * .9; f.vert([Math.cos(tubeAng(g)) * rd + lx, yy - .35, Math.sin(tubeAng(g)) * rd + lz], [Math.cos(tubeAng(g)), .35, Math.sin(tubeAng(g))], j / sg, 1 - y / (L ? 1 : 3), [14, .25, .8, k * .2]); }
        const row = sg + 1; for (let y = 0; y < (L ? 1 : 3); y++) for (let j = 0; j < sg; j++) { const q = b0 + y * row + j; f.I.push(q, q + 1, q + row, q + 1, q + row + 1, q + row); }
      }
    }
    out.wood.push(w.data()); out.leaf.push(f.data());
  }
  out.radius = R + .15; out.H = H; return out;
}
// The tube frame starts from ref = +x for vertical stems: angle g on the tube is this compass angle in the xz plane.
const tubeAng = g => { const ref = [1, 0, 0], d = [0, 1, 0], a = V.norm(V.cross(ref, d)), b = V.cross(d, a), p = V.add(V.scale(a, Math.cos(g)), b, Math.sin(g)); return Math.atan2(p[2], p[0]); };

/** Slim mid-storey tree: most stems in the forest look like this. */
export function pole(seed, { H = 13, R = .07, bark = 1, sprig = 12, crown = 2.1, cards = 32 }) {
  const out = { wood: [], leaf: [] };
  for (let L = 0; L < 3; L++) {
    const r = rng(seed), w = new Mesh(), f = new Mesh(), top = [r.range(-.9, .9), H, r.range(-.9, .9)], P = path([0, -.25, 0], top, [11, 6, 3][L], .35, r), at = y => P[Math.min(P.length - 1, Math.max(0, Math.round(y / H * (P.length - 1))))];
    w.tube(P, t => R * (1.12 - .85 * t) * (1 + .5 * Math.exp(-t * 55)), [9, 6, 3][L], bark, { moss: t => .55 * (1 - t * 2), ao: t => .5 + .5 * smooth(0, .05, t) });
    for (let c = 0; c < cards; c++) {
      const t = c / cards, y = H * lerp(.5, 1, t ** .8), yaw = c * 2.4 + r.range(-.4, .4), q = V.add(at(y), [0, y - at(y)[1], 0]), reach = crown * (1 - .6 * t) * r.range(.5, 1), d = polar(yaw, r.range(-.25, .65)), e = V.add(q, d, reach), sz = r.range(.95, 1.6), ph = r();
      const up = [r.range(-1.3, 1.3), 1.1, r.range(-1.3, 1.3)], dr = r.range(.4, 1.5);
      if (L < 2 && (!L || c % 2)) w.tube([q, e], k => lerp(.020, .006, k), L ? 3 : 4, bark, { ao: () => .8 });
      if (L === 2 && c % 2) continue;
      f.blade({ base: V.mix(q, e, .7), dir: d, up, len: sz * (L === 2 ? 1.4 : 1), wid: sz * (L === 2 ? 1.4 : 1), droop: dr, fold: .2, sl: L ? (L === 2 ? 1 : 2) : 3, sw: L ? 1 : 2, layer: sprig, flex: [.05, 1], ao: [.7, 1], phase: ph });
    }
    out.wood.push(w.data()); out.leaf.push(f.data());
  }
  out.radius = R + .1; out.H = H; return out;
}

/** Understorey treelet carrying individually modelled leathery leaves. */
export function sapling(seed, { H = 2.6, leaf = .26, n = 60, set = [0, 2, 4, 5], spread = .8, bark = 4 }) {
  const out = { wood: [], leaf: [] };
  for (let L = 0; L < 3; L++) {
    const r = rng(seed), w = new Mesh(), f = new Mesh(), top = [r.range(-.3, .3), H, r.range(-.3, .3)], P = path([0, -.1, 0], top, [7, 4, 2][L], .14, r), br = 5 + r.int(3);
    w.tube(P, t => lerp(.017, .005, t) * (H / 2.6), [5, 3, 3][L], bark, { ao: () => .8 });
    const tips = [[top, [0, 1, 0]]];
    for (let b = 0; b < br; b++) { const t = lerp(.35, .95, b / br), q = V.mix(P[0], top, t), d = polar(b * 2.4 + r(), r.range(.15, .7)), e = V.add(q, d, spread * (1.15 - t) * r.range(.8, 1.3)); if (L < 2) w.tube([q, V.add(V.mix(q, e, .5), [0, .04, 0]), e], k => lerp(.008, .003, k), 3, bark, {}); tips.push([e, d, q]); }
    for (let k = 0; k < n; k++) {
      const [e, d, q] = tips[k % tips.length], s = q ? r.range(.35, 1.05) : r.range(.7, 1.02), base = q ? V.mix(q, e, s) : V.mix(P[0], e, s), yaw = k * 2.4 + r.range(-.3, .3), dir = V.norm(V.add(V.scale(d, .7), polar(yaw, r.range(-.1, .5)))), ln = leaf * r.range(.65, 1.25), c = r() < .06 ? r.pick([1, 3]) : r.pick(set), ph = r(), dr = r.range(.3, 1.3), up = [r.range(-.5, .5), 1, r.range(-.5, .5)];
      if (L === 1 && k % 3 === 2) continue; if (L === 2 && k % 3) continue; const m = [1, 1.16, 1.75][L];
      f.blade({ base, dir, up, len: ln * m, wid: ln * .5 * m, droop: dr, fold: .14, sl: L ? (L === 2 ? 1 : 2) : 3, sw: L ? 1 : 2, layer: 8, uv: cell(c), flex: [.35, 1], ao: [.65, 1], phase: ph });
    }
    out.wood.push(w.data()); out.leaf.push(f.data());
  }
  out.H = H; return out;
}

// --------------------------------------------------------------------------------------------- palms & giant herbs
function frond(f, base, dir, len, r, { pairs = 24, leafl = .42, lw = .034, droop = 1.1, hang = .35, L = 0, ph = 0, stalk = .18, ao = .8 }) {
  const n = [pairs, Math.round(pairs * .55), Math.round(pairs * .3)][L], wide = [1, 1.75, 3][L], N = [9, 6, 4][L]; let d = V.norm(dir), p = base; const pts = [p], dirs = [d];
  for (let i = 1; i < N; i++) { const a = droop * (.25 + i / N) / N * 1.5, k = -d[1]; d = V.norm(V.add(d, V.sub([0, -1, 0], V.scale(d, k)), Math.sin(a))); p = V.add(p, d, len / (N - 1)); pts.push(p); dirs.push(d); }
  const at = t => { const k = clamp(t) * (N - 1), i = Math.min(N - 2, Math.floor(k)); return [V.mix(pts[i], pts[i + 1], k - i), V.norm(V.mix(dirs[i], dirs[i + 1], k - i))]; };
  // rachis as a thin two-sided blade
  for (let i = 0; i < N - 1; i++) { const w = lerp(.016, .004, i / N), s = V.norm(V.cross(dirs[i], [0, 1, 0])), b = f.n; for (const [q, u] of [[pts[i], 0], [pts[i + 1], 1]]) for (const e of [-1, 1]) f.vert(V.add(q, s, e * w), V.norm(V.cross(s, dirs[i])), .06 + .002 * e, .5, [10, .2 + .6 * (i + u) / N, ao, ph]); f.I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  for (let k = 0; k < n; k++) for (const s of [-1, 1]) {
    const t = lerp(stalk, .995, (k + (s > 0 ? .5 : 0)) / n), [q, fd] = at(t), side = V.norm(V.cross(fd, [0, 1, 0])), up = V.norm(V.cross(side, fd)), sweep = lerp(.35, 1.25, t), prof = Math.sin(clamp(.22 + t * .84) * Math.PI) ** .6;
    const ld = V.norm(V.add(V.add(V.scale(side, s), fd, sweep), up, lerp(.35, .1, t) + r.range(-.12, .12))), c = (k * 3 + (s > 0 ? 1 : 0)) % 8;
    f.blade({ base: q, dir: ld, up, len: leafl * prof * r.range(.9, 1.1), wid: lw * wide * (L === 2 ? 1.2 : 1), droop: hang * r.range(.7, 1.5), fold: L ? 0 : .3, sl: L ? 1 : 2, sw: L ? 1 : 2, layer: 10, uv: [c / 8 + .006, 0, (c + 1) / 8 - .006, 1], flex: [.25 + .5 * t, .45 + .55 * t], ao: [ao, 1], phase: ph + k * .01 });
  }
}
/** Stemless or short understorey palm (Attalea / Geonoma habit). */
export function palm(seed, { fronds = 9, len = 2.4, stem = 0, leafl = .5, rise = 1.05, pairs = 22 }) {
  const out = { leaf: [], wood: [] };
  for (let L = 0; L < 3; L++) { const r = rng(seed), f = new Mesh(), w = new Mesh();
    w.tube([[0, -.15, 0], [0, stem * .5 + .1, 0], [0, stem + .16, 0]], t => lerp(.07, .045, t), [8, 5, 3][L], 5, { ao: () => .5, moss: () => .5 });
    for (let i = 0; i < fronds; i++) { const a = i * 2.39996 + r.range(-.25, .25), k = i / fronds; frond(f, [Math.cos(a) * .03, stem + .08, Math.sin(a) * .03], polar(a, lerp(1.35, .5, k) * rise * r.range(.9, 1.05)), len * lerp(.75, 1.08, k) * r.range(.85, 1.1), r, { pairs, leafl, lw: leafl * .088, droop: lerp(.8, 1.5, k), L, ph: r(), stalk: .24, ao: .55 }); }
    out.leaf.push(f.data()); out.wood.push(w.data()); }
  out.H = len; return out;
}
/** Tall slender palm (açaí / Euterpe habit). */
export function tallPalm(seed, { H = 13, len = 2.9, fronds = 9, stilts = false }) {
  const out = { leaf: [], wood: [] };
  for (let L = 0; L < 3; L++) { const r = rng(seed), f = new Mesh(), w = new Mesh(), top = [r.range(-.7, .7), H, r.range(-.7, .7)], P = path([0, stilts ? 1.1 : -.2, 0], top, [9, 5, 3][L], .3, r), rr = .065;
    w.tube(P, t => rr * (1.1 - .3 * t) * (1 + (stilts ? 0 : .7) * Math.exp(-t * 40)), [9, 6, 4][L], 5, { moss: t => .45 * (1 - t * 1.5), ao: t => .5 + .5 * smooth(0, .05, t) });
    w.tube([top, V.add(top, [0, .9, 0])], t => lerp(.062, .035, t), [7, 5, 3][L], 4, {});
    if (stilts) for (let i = 0; i < [11, 8, 5][L]; i++) { const a = i * 2.4, l = r.range(.45, .75), h = r.range(1, 1.9); w.tube(path([0, h, 0], [Math.cos(a) * l, -.15, Math.sin(a) * l], L ? 3 : 5, .05, r), t => lerp(.022, .03, t), L ? 3 : 5, 5, { moss: () => .5, ao: t => 1 - .4 * t }); }
    for (let i = 0; i < fronds; i++) { const a = i * 2.39996 + r.range(-.2, .2), k = i / fronds; frond(f, V.add(top, [0, .85, 0]), polar(a, lerp(1.1, -.05, k)), len * r.range(.85, 1.1), r, { pairs: 26, leafl: .62, lw: .04, droop: 1.3, hang: .9, L: Math.min(2, L + 1), ph: r(), stalk: .12, ao: .8 }); }
    out.leaf.push(f.data()); out.wood.push(w.data()); }
  out.radius = .16; out.H = H; return out;
}
/** Heliconia / Phenakospermum: upright paddles, torn blades, some with lobster-claw bracts. */
export function heliconia(seed, { n = 8, stalk = 1.1, blade = 1.1, flower = false }) {
  const out = { leaf: [] };
  for (let L = 0; L < 3; L++) { const r = rng(seed), f = new Mesh();
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + r.range(-.4, .4), k = i / n, pit = lerp(1.5, 1.02, k), st = stalk * r.range(.6, 1.15), b0 = [Math.cos(a) * .07 * k, -.05, Math.sin(a) * .07 * k], e = f.blade({ base: b0, dir: polar(a, pit), up: [Math.cos(a) * -1, .2, Math.sin(a) * -1], len: st, wid: .03, droop: .12, sl: L ? 1 : 3, sw: 1, layer: 15, uv: [.02, .1, .1, .5], flex: [0, .35], ao: [.4, .9], phase: i * .1 });
      const bl = blade * r.range(.7, 1.15), c = r() < .1 ? 1 : r.pick([0, 2, 4, 5]), dr = lerp(.7, 1.5, k) * r.range(.8, 1.2);
      f.blade({ base: V.add(e, [0, -.02, 0]), dir: polar(a + r.range(-.2, .2), pit - .12), up: [Math.cos(a) * -1, .5, Math.sin(a) * -1], len: bl, wid: bl * .31, droop: dr, fold: .2, sl: [8, 4, 2][L], sw: L === 2 ? 1 : (L ? 2 : 4), layer: 8, uv: cell(c), flex: [.35, 1], ao: [.8, 1], phase: i * .1, twist: r.range(-.4, .4), rag: L ? 0 : .012, r });
    }
    if (flower && L < 2) { const a = r() * TAU, h = stalk * .95, top = [Math.cos(a) * .12, h, Math.sin(a) * .12]; out.flower = [top[0], h + .2, top[2], a + Math.PI / 2]; f.blade({ base: [0, 0, 0], dir: V.norm(top), up: [1, 0, 0], len: h, wid: .018, droop: .05, sl: 1, sw: 1, layer: 15, uv: [.02, .1, .1, .5], flex: [0, .3], phase: .3 });
      for (let b = 0; b < 7; b++) { const s = b % 2 ? 1 : -1, q = V.add(top, [0, b * .055, 0]), l = lerp(.17, .05, b / 7); for (const fl of [1, -1]) f.blade({ base: q, dir: [s * Math.cos(a + 1.57), .55, s * Math.sin(a + 1.57)], up: [Math.cos(a) * fl, .1, Math.sin(a) * fl], len: l, wid: .055, droop: -.35, fold: -.5, taper: .96, sl: L ? 1 : 3, sw: 2, layer: 100, flex: [.3, .35], phase: .3 }); } }
    out.leaf.push(f.data()); }
  out.H = stalk + blade; return out;
}

// --------------------------------------------------------------------------------------------- perches
/** A tree that fell half over, kept growing, and now carries a mossy, near-level limb: where animals sit and travel. */
export function bough(seed, { H = 3.6, span = 6.5, R = .085, bark = 1, sprig = 12 }) {
  const out = { wood: [], leaf: [], perch: [] }, q0 = rng(seed), wob = [q0.range(0, 6), q0.range(0, 6)], at = t => [span * (.25 * t + .75 * t ** 1.5), -.25 + (H + .25) * (1 - (1 - t) ** 2.7) + .14 * Math.sin(t * 9 + wob[0]) * t + .5 * Math.max(0, t - .8), .32 * Math.sin(t * 5.2 + wob[1]) * t], rad = t => R * (1.25 - .85 * t) * (1 + .7 * Math.exp(-t * 26));
  for (let L = 0; L < 3; L++) {
    const r = rng(seed + 1), w = new Mesh(), f = new Mesh(), n = [30, 18, 11][L]; w.tube(Array.from({ length: n }, (_, i) => at(i / (n - 1))), (t, g) => rad(t) * (1 + .1 * Math.sin(g * 2 + t * 30)), [9, 6, 4][L], bark, { moss: t => .62 + .3 * Math.sin(t * 17), ao: t => .5 + .5 * smooth(0, .06, t) });
    for (let k = 0; k < 9; k++) { const t = r.range(.62, 1), b = at(t), d = polar(r() * TAU, r.range(-.1, 1)), e = V.add(b, d, r.range(.5, 1.5) * (1.3 - t * .5)); if (L < 2) w.tube([b, V.add(V.mix(b, e, .5), [0, .06, 0]), e], h => lerp(.017, .005, h), L ? 3 : 4, bark, { ao: () => .8, moss: () => .3 }); for (let c = 0; c < 2; c++) { const sz = r.range(.55, 1), up = [r.range(-1.2, 1.2), 1.1, r.range(-1.2, 1.2)], dr = r.range(.4, 1.3), ph = r(); f.blade({ base: V.mix(b, e, .55 + c * .4), dir: d, up, len: sz * (L === 2 ? 1.3 : 1), wid: sz * (L === 2 ? 1.3 : 1), droop: dr, fold: .2, sl: L ? 1 : 3, sw: L ? 1 : 2, layer: sprig, flex: [.05, 1], ao: [.7, 1], phase: ph }); } }
    for (let k = 0; k < 12; k++) { const t = r.range(.3, .9), b = at(t), a = r() * TAU, l = r.range(.25, .8); if (L < 2) w.tube([V.add(b, [0, -rad(t) * .8, 0]), V.add(b, [.03 * Math.cos(a), -l, .03 * Math.sin(a)])], h => lerp(.004, .0015, h), 3, bark, { moss: () => .9 }); }       // hanging roots and moss
    out.wood.push(w.data()); out.leaf.push(f.data());
  }
  for (let i = 0; i < 9; i++) { const t = lerp(.46, .9, i / 8), a = at(t), b = at(t + .02); out.perch.push([a[0], a[1], a[2], b[0] - a[0], b[2] - a[2], rad(t) * .95, (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[2] - a[2])]); }
  out.H = H + 1; return out;
}
/** A drowned or lightning-killed tree by the water: bare arms against the sky. */
export function snag(seed, { H = 12, R = .17, bark = 0 }) {
  const out = { wood: [], perch: [] }, q = rng(seed), arms = Array.from({ length: 7 }, (_, i) => { const y = H * lerp(.42, .97, i / 6), a = i * 2.3 + q.range(-.4, .4), l = lerp(2.3, .9, i / 6) * q.range(.8, 1.2), d = polar(a, q.range(.12, .4)); return { y, d, l }; }), lean = q.range(-.5, .5), ax = y => [lean * (y / H) ** 2 * 1.2, y, .3 * Math.sin(y * .4)];
  for (let L = 0; L < 3; L++) { const w = new Mesh(), n = [16, 9, 5][L]; w.tube(Array.from({ length: n }, (_, i) => ax(lerp(-.3, H, i / (n - 1)))), t => R * (1.1 - .72 * t) * (1 + .8 * Math.exp(-t * 30)), [9, 6, 4][L], bark, { moss: t => .35 * (1 - t * 2.5), ao: t => .5 + .5 * smooth(0, .05, t) });
    for (const { y, d, l } of arms) { const b = ax(y), m = V.add(b, d, l * .5), e = V.add(V.add(b, d, l), [0, l * .12, 0]); w.tube([b, m, e], t => lerp(.05, .018, t), [6, 4, 3][L], bark, { moss: () => .12 }); if (L < 2) { const s = V.norm(V.add(d, [d[2] * .8, .5, -d[0] * .8])); w.tube([m, V.add(m, s, l * .45)], t => lerp(.022, .007, t), L ? 3 : 4, bark, {}); } } out.wood.push(w.data()); }
  for (const { y, d, l } of arms) { const b = ax(y); for (const k of [.45, .85]) out.perch.push([b[0] + d[0] * l * k, b[1] + d[1] * l * k + Math.max(0, k - .5) * l * .24, b[2] + d[2] * l * k, d[0], d[2], lerp(.05, .018, k), d[1]]); } out.top = ax(H); out.H = H; return out;
}

// --------------------------------------------------------------------------------------------- lianas, litter
/** Woody lianas: climbing, or slung between crowns in long loops. */
export function liana(seed, { kind = 'climb', H = 17, R = .03, bark = 2 }) {
  const out = { wood: [] };
  for (let L = 0; L < 3; L++) { const r = rng(seed), w = new Mesh(); const n = [26, 13, 6][L], seg = [7, 4, 3][L];
    if (kind === 'loop') { const sp = r.range(4, 7), sag = H - r.range(1.2, 3.5), pts = Array.from({ length: n }, (_, i) => { const t = i / (n - 1), q = t * 2 - 1; return [q * sp * .5 + .25 * Math.sin(t * 9), H - sag * (1 - Math.abs(q) ** 2.4), .35 * Math.sin(t * 7 + seed)]; }); w.tube(pts, t => R * (1 + .12 * Math.sin(t * 40)), seg, bark, { moss: () => .45 }); }
    else if (kind === 'hang') for (let k = 0; k < [7, 5, 3][L]; k++) { const x = r.range(-.5, .5), z = r.range(-.5, .5), y0 = r.range(.4, 5), m = [9, 5, 2][L]; w.tube(Array.from({ length: m }, (_, i) => { const t = i / (m - 1); return [x + .06 * Math.sin(t * 8 + k * 2), lerp(y0, H, t), z + .06 * Math.cos(t * 7 + k)]; }), t => R * .28 * (1 - .3 * (1 - t)), 3, bark, {}); }
    else { const tw = r.range(.1, .32), pts = Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [tw * Math.sin(t * 15) + t * r.range(-.01, .01) + 1.2 * (1 - t) ** 3, lerp(-.15, H, t ** 1.15), tw * Math.cos(t * 13)]; }); w.tube(pts, t => R * (1.1 - .3 * t) * (1 + .1 * Math.sin(t * 70)), seg, bark, { moss: t => .6 * (1 - t) }); if (L < 2) w.tube(pts.map((p, i) => V.add(p, [.07 * Math.sin(i * .9), 0, .07 * Math.cos(i * .9)])), () => R * .6, L ? 3 : 5, bark, { moss: () => .4 }); }
    out.wood.push(w.data()); }
  out.H = H; return out;
}
/** A handful of fallen leaves, curled as they dried. Scattered by the thousand. */
export function litter(seed, n = 14, rad = .42) {
  const out = { leaf: [] };
  for (let L = 0; L < 3; L++) { const r = rng(seed), f = new Mesh();
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * rad, yaw = r() * TAU, ln = r.range(.07, .17), c = r() < .1 ? r.pick([1, 3]) : r.pick([4, 4, 5, 6, 7]), layer = c < 4 ? 8 : 9, y = r.range(.004, .022), dr = r.range(-1.3, .5), up = [r.range(-.35, .35), r() < .5 ? 1 : -1, r.range(-.35, .35)], tip = r.range(.02, .4), fo = r.range(-.35, .35);
      if (L === 1 && i % 3 === 2) continue; if (L === 2 && i % 2) continue;
      f.blade({ base: [Math.cos(a) * d, y, Math.sin(a) * d], dir: polar(yaw, tip), up, len: ln * (L === 2 ? 1.3 : 1), wid: ln * .5 * (L === 2 ? 1.3 : 1), droop: L === 2 ? 0 : dr, fold: fo, sl: L ? 1 : 3, sw: L ? 1 : 2, layer, uv: cell(c), flex: [0, .1], ao: [.55, 1], phase: r() });
    }
    out.leaf.push(f.data()); }
  out.H = .1; return out;
}
export const tris = g => g.idx.length / 3;
