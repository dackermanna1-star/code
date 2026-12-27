// The street network around the viewer, built from the loaded tiles: segments, junctions, lanes, signals, sidewalks.
import { rings } from './geom/tile.js';
import { inPoly } from './geom/ground.js';
export const DRIVE = t => t === 1 || t === 2 || t === 3 || t === 9 || t === 13;
export class Net {
  constructor(W) { this.W = W; this.segs = []; this.nodes = new Map(); this.id = 1; this.blocks = []; }
  streets(t) {                                         // street centrelines of one tile in world metres
    if (t.sts) return t.sts; const d = t.d, o = t.sts = []; if (!d.st_k) return o; const n = d.st_k.length, a = (r, k) => d.st_a[r * n + k]; let v = 0;
    for (let k = 0; k < n; k++) { const m = d.st_k[k], p = []; let L = 0; for (let i = 0; i < m; i++, v++) { const x = d.st_x[v] / 50 + t.x, y = d.st_y[v] / 50 + t.y; if (i) L += Math.hypot(x - p[p.length - 1][0], y - p[p.length - 1][1]); p.push([x, y, L]); } if (L < 6) continue; const s = { id: this.id++, p, L, name: d.st_n[k], ty: a(0, k), dir: a(1, k), w: a(2, k) / 10 || 9, tl: a(3, k), pk: a(4, k), l0: a(5, k), l1: a(6, k), n: [null, null], sw: [undefined, undefined] }; s.up = s.l0 > 13 || s.l1 > 13; s.flat = s.l0 === 13 && s.l1 === 13; s.drive = DRIVE(s.ty) && s.dir !== 3 && L > 12 && s.l0 >= 13 && s.l1 >= 13; const U = Math.max(1.5, s.w / 2 - (s.ty === 1 && s.pk ? 2.35 : .3)); if (s.dir === 0) { s.nl = Math.max(1, Math.min(4, Math.round(s.tl / 2 || 1), Math.floor(U / 2.6) || 1)); s.lw = Math.min(3.6, U / s.nl); } else { s.nl = Math.max(1, Math.min(5, s.tl || 1, Math.floor(2 * U / 2.6) || 1)); s.lw = Math.min(3.8, 2 * U / s.nl); } o.push(s); }
    return o;
  }
  // lane centre, metres to the right of the centreline seen in the travel direction
  off(s, l) { return s.dir === 0 ? (l + .5) * s.lw : (l - (s.nl - 1) / 2) * s.lw; }
  at(s, q) { const p = s.p; let k = 1; while (k < p.length - 1 && p[k][2] < q) k++; const a = p[k - 1], b = p[k], l = b[2] - a[2] || 1, t = (q - a[2]) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
  // position and heading for a traveller going d (+1/-1) at distance q from their entry end, o metres to the right
  pos(s, d, q, o) { const a = this.at(s, d > 0 ? q : s.L - q), hx = a[2] * d, hy = a[3] * d; return [a[0] + hy * o, a[1] - hx * o, hx, hy]; }
  z(x, y, up, was) { const t = this.W.tileAt(x, y); if (!t) return null; const lx = x - t.x + 128, ly = y - t.y + 128, g = t.h(lx, ly); if (!up || !t.dz) return g; const k = t.h(lx, ly, t.dz); return was === undefined || k - g < 1.2 ? Math.max(g, k) : Math.abs(k - was) < Math.abs(g - was) ? k : g; }
  cls(x, y) { const t = this.W.tileAt(x, y); if (!t) return -1; const X = (x - t.x + 128) * 100, Y = (y - t.y + 128) * 100; t.gp = t.gp || rings(t.d, 'g_'); for (const p of t.gp) { if (!p.bb) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; const [o, n] = p.r[0]; for (let i = o; i < o + n; i++) { a = Math.min(a, p.x[i]); c = Math.max(c, p.x[i]); b = Math.min(b, p.y[i]); d = Math.max(d, p.y[i]); } p.bb = [a, b, c, d]; } if (X < p.bb[0] || Y < p.bb[1] || X > p.bb[2] || Y > p.bb[3]) continue; if (inPoly(p, X, Y)) return p.c; } return -1; }
  // usable sidewalk on one side of a street: [inner, outer] offsets from the centreline, or null. side 0 = left of the digitised direction
  walk(s, side) {
    if (s.sw[side] !== undefined) return s.sw[side]; const sg = side ? 1 : -1; let best = null, lo = 1e9, hi = -1e9, n = 0; for (const f of [.3, .5, .7]) { const a = this.at(s, s.L * f); if (!this.W.tileAt(a[0], a[1])) return null; let i0 = 0, i1 = 0; for (let o = s.w / 2 - 1.2; o < s.w / 2 + 8; o += .4) { const X = a[0] + a[3] * o * sg, Y = a[1] - a[2] * o * sg, c = this.cls(X, Y), ok = (c === 1 || c === 17) && !(this.solid && this.solid(X, Y)); if (ok) { if (!i0) i0 = o; i1 = o; } else if (i0) break; } if (i0 && i1 - i0 > .9) { n++; lo = Math.min(lo, i1); hi = Math.max(hi, i0); } } if (n > 1 && lo - hi > .8) best = [hi + .7, Math.max(hi + .75, lo - .55)]; return s.sw[side] = best;
  }
  refresh(cx, cy, r) {
    const S = [], N = new Map(), key = p => Math.round(p[0] / 2) + ',' + Math.round(p[1] / 2); this.rad = r;
    for (const t of this.W.mid.values()) if (Math.abs(t.x - cx) < r + 128 && Math.abs(t.y - cy) < r + 128) for (const s of this.streets(t)) { if (s.ty === 8 || s.ty === 14) continue; S.push(s); }
    const find = (p, l) => { const x = Math.round(p[0] / 2), y = Math.round(p[1] / 2); for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const n = N.get((x + i) + ',' + (y + j) + ',' + l); if (n) return n; } const n = { x: p[0], y: p[1], l, arms: [], occ: 0 }; N.set(x + ',' + y + ',' + l, n); return n; };
    for (const s of S) for (const e of [0, 1]) { const p = s.p[e ? s.p.length - 1 : 0], n = find(p, e ? s.l1 : s.l0), q = this.at(s, e ? s.L - Math.min(8, s.L * .4) : Math.min(8, s.L * .4)), dx = q[0] - p[0], dy = q[1] - p[1], m = Math.hypot(dx, dy) || 1; s.n[e] = n; n.arms.push({ s, e, ux: dx / m, uy: dy / m, w: s.ty === 1 ? s.w : s.ty === 5 || s.ty === 6 ? 2 : s.w, a: Math.atan2(dy, dx), car: s.drive }); }
    for (const n of N.values()) { n.arms.sort((a, b) => a.a - b.a); const old = this.nodes.get(key([n.x, n.y])); n.sig = old ? old.sig : undefined; n.stop = old ? old.stop : undefined; n.ped = []; for (const a of n.arms) { let m = 0; for (const b of n.arms) if (b !== a && Math.abs(a.ux * b.ux + a.uy * b.uy) < .75) m = Math.max(m, b.w); a.c = m ? m / 2 + 4.6 : n.arms.length > 2 ? 5 : .5; } }
    this.segs = S; this.nodes = N; this.drive = S.filter(s => s.drive); return S;
  }
  control(n) {                                         // is there a signal or a stop sign at this junction? read from the placed furniture
    if (n.sig !== undefined) return n.sig; const t = this.W.tileAt(n.x, n.y); if (!t || !t.d.pr_t) return false; let sig = 0, st = 0; for (const u of this.W.mid.values()) { if (Math.abs(u.x - n.x) > 165 || Math.abs(u.y - n.y) > 165 || !u.d.pr_t) continue; const d = u.d, X = u.x - 128, Y = u.y - 128; if (!u.ctl) { u.ctl = []; for (let k = 0; k < d.pr_t.length; k++) if (d.pr_t[k] === 12 || d.pr_t[k] === 13) u.ctl.push(X + d.pr_x[k] / 200, Y + d.pr_y[k] / 200, d.pr_t[k]); } for (let k = 0; k < u.ctl.length; k += 3) if (Math.hypot(u.ctl[k] - n.x, u.ctl[k + 1] - n.y) < 24) u.ctl[k + 2] === 12 ? sig++ : st++; }
    n.sig = sig > 0 && n.arms.length > 2 && n.l === 13; n.stop = st > 0 && !n.sig; return n.sig;
  }
  // signal seen by traffic heading (hx,hy): 0 green 1 yellow 2 red, and seconds until it changes
  light(hx, hy) { const ax = Math.floor(Math.atan2(hy, hx) / 1.5708 + 1.5) & 1, f = (this.W.t / 44 + ax * .5) % 1; return f < .42 ? [0, (.42 - f) * 44] : f < .48 ? [1, (.48 - f) * 44] : [2, (1 - f) * 44]; }
  // where the sidewalks of arm i (its left side) and arm i+1 (its right side) meet
  corner(n, i) { const k = n.arms.length || 1, c = (i % k + k) % k, C = n.cn || (n.cn = []); if (C[c]) return C[c]; let b = null; for (const o of [1.7, 2.3, 3, 3.8, 1.1, 5]) { const p = this.meet(n, c, o), g = this.cls(p[0], p[1]); b ||= p; if ((g === 1 || g === 17) && !(this.solid && this.solid(p[0], p[1]))) return C[c] = p; if (g < 0) return p; } return C[c] = b; }
  meet(n, i, o) { const k = n.arms.length, A = n.arms[(i % k + k) % k], B = n.arms[((i + 1) % k + k) % k], wa = A.w / 2 + o, wb = B.w / 2 + o, ax = n.x - A.uy * wa, ay = n.y + A.ux * wa, bx = n.x + B.uy * wb, by = n.y - B.ux * wb, c = A.ux * B.uy - A.uy * B.ux; if (k < 2) return [ax, ay]; if (Math.abs(c) < .3) return [(ax + bx) / 2, (ay + by) / 2]; const t = ((bx - ax) * B.uy - (by - ay) * B.ux) / c; if (t > 26 || t < -14) return [(ax + bx) / 2, (ay + by) / 2]; return [ax + A.ux * t, ay + A.uy * t]; }
  blocked(x, y, r = 3) { for (const b of this.blocks) if (Math.hypot(b[0] - x, b[1] - y) < b[2] + r) return true; return false; }
}
