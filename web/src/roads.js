// The loaded tiles' street models joined into one network in world metres: lanes and turns for vehicles, pavements, corners and crossings for people.
import { clamp } from './math.js';
import { laneOff, along, light, walkLight, turn } from './net.js';
export { light, walkLight, turn };
const near2 = (m, x, z) => { let b = null, d = 1.3; const i = Math.round(x), j = Math.round(z); for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (const q of m.get((i + a) * 100003 + j + c) || []) { const e = Math.hypot(q.x - x, q.z - z); if (e < d) { d = e; b = q; } } return b; };
const SPEED = [21, 15, 13.2, 12, 10, 8, 5.4, 4.2]; // metres a second by road class

export class Roads {
  constructor(world) { this.w = world; this.sides = []; this.feet = []; this.stops = []; this.footN = new Map(); this.T = new Map(); this.edges = []; this.J = []; this.X = []; this.nodes = new Map(); this.ver = 0; this.key = ''; this.t = 0; this.gone = []; }
  sync() { // follow the streaming; true when the network changed
    const L = [...this.w.tiles.values()].filter(t => t.near && t.near.net), k = L.map(t => t.k).sort().join(); if (k === this.key) return false; this.key = k; this.ver++; const live = new Set(L);
    for (const [q, G] of this.T) if (!live.has(G.t)) { this.T.delete(q); G.dead = true; for (const e of G.E) e.dead = true; for (const s of G.S) s.dead = true; } for (const t of L) if (!this.T.has(t.k)) this.T.set(t.k, this.tile(t));
    this.edges = []; this.J = []; this.X = []; this.sides = []; this.feet = []; this.stops = []; this.nodes = new Map(); this.footN = new Map(); for (const G of this.T.values()) { for (const e of G.E) { this.edges.push(e); e.next = null; } this.J.push(...G.J); this.X.push(...G.X); this.sides.push(...G.S); this.feet.push(...G.F); this.stops.push(...G.stops); }
    for (const e of this.edges) if (!e.J0) { const p = this.end(e, 0), i = Math.round(p.x) * 100003 + Math.round(p.z); (this.nodes.get(i) || this.nodes.set(i, []).get(i)).push({ x: p.x, z: p.z, e }); }
    for (const f of this.feet) for (const e of [0, 1]) { const x = f.P[e ? f.n * 2 - 2 : 0], z = f.P[e ? f.n * 2 - 1 : 1], i = Math.round(x) * 100003 + Math.round(z); (this.footN.get(i) || this.footN.set(i, []).get(i)).push({ x, z, f, e }); } return true;
  }
  tile(t) {
    const N = t.near.net, G = { t, L: [], J: [], X: [], E: [], S: [], F: [], stops: [] };
    G.J = N.J.map((j, i) => ({ id: t.k + 'j' + i, x: t.X + j.x, z: t.Z + j.z, c: j.c, sig: j.sig, sc: j.sc, off: j.off, drop: j.drop, thru: j.thru, el: j.el, arms: j.arms, G, cars: [], con: new Map(), hit: new Map() }));
    G.X = N.X.map((x, i) => ({ ...x, id: t.k + 'x' + i, x: t.X + x.x, z: t.Z + x.z, nx: -x.tz, nz: x.tx, J: x.j < 0 ? null : G.J[x.j], g: x.g, off: x.off, sc: x.sc || 0, on: [], want: 0 }));
    G.L = N.links.map((l, i) => { const w = N.ways[l.w], a = e => { const j = l['j' + e]; return j < 0 ? null : G.J[j].arms.find(q => q.l === i && q.e === e) || null; }; return { id: t.k + 'l' + i, i, t, G, w, s0: l.s0, s1: l.s1, len: l.s1 - l.s0, m0: l.m0, m1: l.m1, J0: l.j0 < 0 ? null : G.J[l.j0], J1: l.j1 < 0 ? null : G.J[l.j1], A0: a(0), A1: a(1), in: l.in, X: l.X.map(q => G.X[q]) }; });
    for (const X of G.X) X.L = G.L[X.l];
    for (const l of G.L) { const w = l.w; if (l.in || w.c > 7) continue; l.E = {};
      for (const d of [1, -1]) { const n = d > 0 ? w.F : w.B; if (!n) continue; const A = d > 0 ? l.A1 : l.A0, B = d > 0 ? l.A0 : l.A1; let st = A ? A.stop : 0; if (A && w.el) for (const b of (d > 0 ? l.J1 : l.J0).arms) { const k = Math.abs(A.ux * b.uz - A.uz * b.ux); if (b !== A && b.In && A.ux * b.ux + A.uz * b.uz > .7) st = Math.max(st, Math.min(l.len * .6, 3.3 / Math.max(k, .05))); } const sm = clamp(d > 0 ? l.m0 : l.m1, 0, Math.max(0, l.len - st - .4)); const e = { id: l.id + (d > 0 ? 'f' : 'b'), t, l, w, d, n, c: w.c, sm, L: Math.max(.4, l.len - st - sm), A, J: d > 0 ? l.J1 : l.J0, J0: d > 0 ? l.J0 : l.J1, B, off: Array.from({ length: n }, (_, k) => laneOff(w, d, k)), v0: SPEED[w.c], cars: [], el: w.el, edge: 1, X: [], stops: [], block: null };
        if (w.c >= 5 && w.half < 2.2 && !w.one) e.v0 *= .8; for (const X of l.X) e.X.push({ X, u: d > 0 ? X.s - l.s0 - sm : l.s1 - sm - X.s }); e.X = e.X.filter(q => q.u > -1 && q.u < e.L + 1); l.E[d] = e; G.E.push(e); }
      if (w.c >= 2 && !(w.el && !(w.pl[0] > 1))) for (const sd of [1, -1]) { const p = sd > 0 ? w.pr : w.pl, m = Math.min(w.n - 1, Math.max(0, [...w.acc].findIndex(a => a > (l.s0 + l.s1) / 2))), pv = p[m] > .9 ? p[m] : 0; if (!pv && w.c < 4 && !w.el) { /* measured without a pavement: people keep to the very edge */ } l['S' + sd] = { l, sd, pv, a: l.s0 + Math.min(l.m0, l.len * .45), b: l.s1 - Math.min(l.m1, l.len * .45), side: 1 }; G.S.push(l['S' + sd]); } }
    for (const s of N.stops) { const l = G.L[s.l], e = l.E && l.E[s.dir]; if (e) { const q = { u: s.dir > 0 ? s.s - l.s0 - e.sm : l.s1 - e.sm - s.s, x: t.X + s.x, z: t.Z + s.z, e }; if (q.u > 14 && q.u < e.L - 4) { e.stops.push(q); G.stops.push(q); } } }
    G.F = t.near.ways.filter(w => w.c >= 9 && w.c <= 12 && w.n > 1).map(w => { const P = new Float64Array(w.n * 2), acc = new Float32Array(w.n); for (let i = 0; i < w.n; i++) { P[i * 2] = t.X + w.p[i * 2]; P[i * 2 + 1] = t.Z + w.p[i * 2 + 1]; if (i) acc[i] = acc[i - 1] + Math.hypot(P[i * 2] - P[i * 2 - 2], P[i * 2 + 1] - P[i * 2 - 1]); } return { w, P, acc, n: w.n, len: acc[w.n - 1], y: w.y, h: w.c === 9 ? Math.max(1.6, w.h ? w.h[0] : 2) : 1, foot: 1, t }; });
    return G;
  }
  end(e, k) { return this.pos(e, k ? e.L : 0, 0); }
  // place on an edge: u metres from its beginning, o metres to the right of the way's own direction
  pos(e, u, o) { const l = e.l, s = e.d > 0 ? l.s0 + e.sm + u : l.s1 - e.sm - u, q = along(e.w, s); return { x: e.t.X + q.x + q.nx * o, z: e.t.Z + q.z + q.nz * o, tx: q.tx * e.d, tz: q.tz * e.d, y: q.y, h: q.h }; }
  at(l, s, o) { const q = along(l.w, s); return { x: l.t.X + q.x + q.nx * o, z: l.t.Z + q.z + q.nz * o, tx: q.tx, tz: q.tz, y: q.y, h: q.h, i: q.i }; }
  // the ways on from the end of an edge: [{ e, a: angle, bit: 1 left 2 straight 4 right }]
  onward(e) {
    if (e.next) return e.next; const R = []; if (e.J && e.A) { for (const [k, a] of e.A.T) { const b = e.J.arms[k], l = e.J.G.L[b.l], o = l.E && l.E[b.e ? -1 : 1]; if (o && o !== e && o.l !== e.l) R.push({ e: o, a, bit: a < -.6 ? 1 : a > .6 ? 4 : 2 }); } }
    else if (!e.J) { const p = this.end(e, 1), i = Math.round(p.x), j = Math.round(p.z); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of this.nodes.get((i + a) * 100003 + j + b) || []) if (q.e.l !== e.l && Math.hypot(q.x - p.x, q.z - p.z) < 1.4) { const s = this.end(q.e, 0), t = turn(p.tx, p.tz, s.tx, s.tz); if (Math.abs(t) < 2) R.push({ e: q.e, a: t, bit: 2 }); } } return e.next = R;
  }
  // the curve driven between two lanes across a junction
  link(e, o, k0, k1) {
    const J = e.J || (o.join || (o.join = { con: new Map(), hit: new Map(), cars: [], arms: [], sig: 0 })), id = e.id + k0 + '>' + o.id + k1; let c = J.con.get(id); if (c) return c;
    const p = this.pos(e, e.L, e.off[k0]), q = this.pos(o, 0, o.off[k1]), D = Math.hypot(q.x - p.x, q.z - p.z), a = turn(p.tx, p.tz, q.tx, q.tz), f = D * (.33 + .1 * Math.min(1.6, Math.abs(a))), n = D < 1 ? 1 : 10, P = new Float64Array((n + 1) * 2), acc = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t, b0 = s * s * s, b1 = 3 * s * s * t, b2 = 3 * s * t * t, b3 = t * t * t; P[i * 2] = b0 * p.x + b1 * (p.x + p.tx * f) + b2 * (q.x - q.tx * f) + b3 * q.x; P[i * 2 + 1] = b0 * p.z + b1 * (p.z + p.tz * f) + b2 * (q.z - q.tz * f) + b3 * q.z; if (i) acc[i] = acc[i - 1] + Math.hypot(P[i * 2] - P[i * 2 - 2], P[i * 2 + 1] - P[i * 2 - 1]); }
    const jog = !e.J && D < 6; if (jog) acc.fill(0); const L = jog ? 0 : acc[n], r = Math.abs(a) > .2 ? L / Math.abs(a) : 1e3; c = { id, con: 1, J: e.J, join: e.J ? null : J, e0: e, e1: o, k0, k1, P, acc, n, L, a, cars: [], X: [], y0: p.y, y1: q.y, t0: [p.tx, p.tz], t1: [q.tx, q.tz], v0: clamp(Math.sqrt(2.1 * r), 2.6, 25), g: e.A ? e.A.g : 0, jog: jog ? (p.x - q.x) * -q.tz + (p.z - q.z) * q.tx : 0 };
    if (e.A && e.A.xi !== undefined && e.J) { const X = e.J.G.X[e.A.xi]; c.X.push({ X, u: Math.max(0, e.A.stop - (e.A.e ? e.l.s1 - X.s : X.s - e.l.s0)) }); } J.con.set(id, c); return c;
  }
  spot(c, u) { const { P, acc, n } = c; if (c.L < .02) return { x: P[0], z: P[1], tx: c.t0[0], tz: c.t0[1], y: c.y0 }; let i = 1; while (i < n && acc[i] < u) i++; const l = acc[i] - acc[i - 1] || 1, t = clamp((u - acc[i - 1]) / l, 0, 1), dx = P[i * 2] - P[i * 2 - 2], dz = P[i * 2 + 1] - P[i * 2 - 1], m = Math.hypot(dx, dz) || 1, k = u / c.L; return { x: P[i * 2 - 2] + dx * t, z: P[i * 2 - 1] + dz * t, tx: dx / m, tz: dz / m, y: c.y0 === null && c.y1 === null ? null : c.y0 === null ? (k > .5 ? c.y1 : null) : c.y1 === null ? (k < .5 ? c.y0 : null) : c.y0 + (c.y1 - c.y0) * k }; }
  // where two curves over one junction get too close: [from, to] on each, or 0
  meet(a, b) {
    const H = (a.J || a.join).hit, f = a.id < b.id, id = f ? a.id + '|' + b.id : b.id + '|' + a.id; let r = H.get(id); if (r === undefined) { const [p, q] = f ? [a, b] : [b, a], n = 14; let p0 = 1e9, p1 = -1, q0 = 1e9, q1 = -1; const Q = []; for (let i = 0; i <= n; i++) Q.push(this.spot(q, q.L * i / n)); for (let i = 0; i <= n; i++) { const u = p.L * i / n, A = this.spot(p, u); for (let j = 0; j <= n; j++) if (Math.hypot(A.x - Q[j].x, A.z - Q[j].z) < 2.35) { p0 = Math.min(p0, u); p1 = Math.max(p1, u); q0 = Math.min(q0, q.L * j / n); q1 = Math.max(q1, q.L * j / n); } } H.set(id, r = p1 < 0 ? 0 : [p0, p1, q0, q1]); }
    return r && (f ? r : [r[2], r[3], r[0], r[1]]);
  }
  go(e) { const J = e.J; if (!J || !J.sig || !e.A) return 2; return light(this.t, e.A.g, J.off, J.sc); }
  walk(X) { return X.sig ? walkLight(this.t, X.J ? 1 - X.g : 1, X.off, X.sc) : 2; }
  // every street with a drive to a place, found by working backwards from it: edge -> [metres to go, next edge]
  toward(x, z, reach = 520) {
    const IN = new Map(), D = new Map(), Q = []; for (const e of this.edges) { if (e.dead) continue; const m = this.pos(e, e.L / 2, 0); if (Math.hypot(m.x - x, m.z - z) > reach + e.L) continue; for (const o of this.onward(e)) (IN.get(o.e) || IN.set(o.e, []).get(o.e)).push([e, Math.abs(o.a) * 6]);
      const n = Math.max(1, Math.ceil(e.L / 6)); let b = 1e9, bu = 0; for (let k = 0; k <= n; k++) { const u = e.L * k / n; if (e.block !== null && u > e.block - 6) break; const p = this.pos(e, u, 0), d = Math.hypot(p.x - x, p.z - z); if (d < b) { b = d; bu = u; } } if (b < 60) { const c = b * 5 + bu; D.set(e, [c, null]); Q.push([c, e]); } }
    for (let n = 0; Q.length && n < 1500; n++) { let m = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[m][0]) m = i; const [d, e] = Q[m]; Q[m] = Q[Q.length - 1]; Q.pop(); if (d > D.get(e)[0] || d > reach * 2) continue; for (const [f, t] of IN.get(e) || []) { if (f.block !== null) continue; const q = d + f.L + 8 + t; if (q < (D.get(f) || [1e9])[0]) { D.set(f, [q, e]); Q.push([q, f]); } } }
    return D;
  }
  // the shortest drive to a place, as a list of edges; for emergency vehicles
  route(from, x, z, reach = 1500) {
    const D = new Map([[from, 0]]), up = new Map(), Q = [[0, from]], end = e => { let b = 1e9; const n = Math.min(12, Math.ceil(e.L / 12)); for (let i = 1; i <= n; i++) { const q = this.pos(e, e.L * i / n, 0); b = Math.min(b, Math.hypot(q.x - x, q.z - z)); } return b; }; let best = from, bd = end(from); for (let n = 0; Q.length && n < 900; n++) { let m = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[m][0]) m = i; const [d, e] = Q[m]; Q[m] = Q[Q.length - 1]; Q.pop(); if (d > D.get(e)) continue; const h = end(e); if (h < bd) { bd = h; best = e; } if (h < 18 || d > reach) break; for (const o of this.onward(e)) { if (o.e.block !== null) continue; const q = d + o.e.L + 12 + Math.abs(o.a) * 6; if (q < (D.get(o.e) ?? 1e9)) { D.set(o.e, q); up.set(o.e, e); Q.push([q, o.e]); } } }
    const R = []; for (let e = best; e && e !== from; e = up.get(e)) R.push(e); return { path: R.reverse(), left: bd, len: D.get(best) || 0 };
  }
}
