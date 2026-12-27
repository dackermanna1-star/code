// Solid shapes near the player: what the builders noted in geom/hard.js, plus parked cars, street furniture and buildings, asked for by point.
import { HN } from './geom/hard.js';
import { DIM } from './cars.js';
const hyp = Math.hypot;
export class Solid {
  constructor(W) { this.W = W; this.o = []; }
  hash(c) { const m = c.hm = new Map(), h = c.hd; for (let i = 0; i < h.length; i += HN) { const s = Math.abs(h[i + 3]), q = Math.abs(h[i + 4]), rx = s * h[i + 5] + q * h[i + 6] + .5, ry = q * h[i + 5] + s * h[i + 6] + .5; for (let a = Math.floor((h[i + 1] - rx) / 4); a <= Math.floor((h[i + 1] + rx) / 4); a++) for (let b = Math.floor((h[i + 2] - ry) / 4); b <= Math.floor((h[i + 2] + ry) / 4); b++) { const k = a * 1024 + b, l = m.get(k); l ? l.push(i) : m.set(k, [i]); } } return m; }
  // shapes whose 4 m cell holds this point: f(kind, along, across, record, offset, chunk, tile)
  each(x, y, f) {
    const W = this.W, t = W.tileAt(x, y); for (const c of [t, ...this.near(x, y)]) { if (!c || !c.hd || !c.hd.length) continue; const ox = c.ox ?? c.x, oy = c.oy ?? c.y, X = x - ox, Y = y - oy, l = (c.hm || this.hash(c)).get(Math.floor(X / 4) * 1024 + Math.floor(Y / 4)); if (!l) continue; const h = c.hd; for (const i of l) { const dx = X - h[i + 1], dy = Y - h[i + 2]; if (h[i + 9] >= 0 && this.gone(c, h, i)) continue; f(h[i], dx * h[i + 3] + dy * h[i + 4], dy * h[i + 3] - dx * h[i + 4], h, i, c); } }
  }
  near(x, y) { const o = this.o; o.length = 0; for (const c of this.W.det.values()) if (Math.abs(x - c.x) < 74 && Math.abs(y - c.y) < 74) o.push(c); return o; }
  // the building behind it has been knocked down or opened up here
  gone(c, h, i) { const D = this.W.D; if (!D || !D.on) return false; const T = c.tk ? this.W.mid.get(c.tk) : c; if (!T) return true; const s = D.map.get(T.k + ':' + h[i + 9]); if (!s || !s.solid && s.kind >= -1 && !D.zones.length) return false; const ox = c.ox ?? c.x, oy = c.oy ?? c.y, x = h[i + 1] + ox, y = h[i + 2] + oy, z = (h[i + 7] + h[i + 8]) / 2; if (!s.solid) return s.kind < -1 || D.top0(x, y) < z - 1; for (let r = 0; r < 3.4; r += .45) for (let q = 0; q < 8; q++) if (D.wallAt(x + Math.cos(q * .7854) * r, y + Math.sin(q * .7854) * r, z)) return false; return true; }
  static rise(h, i, u) { return h[i + 7] + (h[i + 8] - h[i + 7]) * Math.max(0, Math.min(1, (u / h[i + 5] + 1) / 2)); }
  // highest thing to stand on at or just above zr
  top(x, y, zr, g = -1e9, cars = true) {
    let z = g; this.each(x, y, (k, u, v, h, i) => { if (k === 3 || Math.abs(u) > h[i + 5] + .02 || Math.abs(v) > h[i + 6] + .02) return; const q = k === 1 ? Solid.rise(h, i, u) : h[i + 8]; if (q <= zr + .55 && q > z) z = q; });
    const c = cars && this.car(x, y, 0); if (c && c.z <= zr + .55 && c.z > z) { z = c.z; this.on = c; } return z;
  }
  // roof, hood or trunk under a point; moving traffic too, so it can carry you
  prof(kind, u, h) { return h > 2.1 ? h * .97 : u > .42 ? h * .66 : u < -.74 && !/suv|van|hatch|taxi|police/.test(kind) ? h * .7 : h * .96; }
  car(x, y, r) {
    const D = this.W.D; if (!D) return null; let b = null; const t = this.W.tileAt(x, y); if (t && t.d.pr_t) { const X = x - t.x + 128, Y = y - t.y + 128, l = D.solids(t).get((X >> 2) * 64 + (Y >> 2)); if (l) for (const e of l) { if (e.ty !== 23 || t.hid && t.hid.has(e.k)) continue; const a = X - e.X, c = Y - e.Y, u = a * e.c + c * e.s, v = c * e.c - a * e.s; if (Math.abs(u) < e.l + r && Math.abs(v) < e.w + r) b = { z: e.z + .15 + this.prof(this.W.parked(t, e.k).kind, u / e.l, e.h), h: e.h, c: e.c, s: e.s, l: e.l, w: e.w }; } }
    for (const c of D.L.traffic.cars) if (!c.dead && Math.abs(c.x - x) < 7 && Math.abs(c.y - y) < 7) { const a = x - c.x, e = y - c.y, u = a * c.hx + e * c.hy, v = e * c.hx - a * c.hy; if (Math.abs(u) < c.len / 2 + r && Math.abs(v) < c.D[1] / 2 + r) b = { z: (c.z || 0) + this.prof(c.kind || '', u / c.len * 2, c.D[6]), h: c.D[6], car: c, c: c.hx, s: c.hy, l: c.len / 2, w: c.D[1] / 2 }; } return b;
  }
  // keep a body (radius r, feet zf, height ht) out of the boxes and off the sides of steps
  push(x, y, zf, ht, r = .3) {
    for (let n = 0; n < 2; n++) { let any = false; this.each(x, y, (k, u, v, h, i) => { if (k > 1) return; const L = h[i + 5] + r, V = h[i + 6] + r, au = Math.abs(u), av = Math.abs(v); if (au >= L || av >= V || h[i + 7] > zf + ht) return; const top = k ? Solid.rise(h, i, u) : h[i + 8]; if (top <= zf + .55) return; const eu = L - au, ev = V - av; if (k && u < 0 && eu < ev) return; let q, w; if (eu < ev) { q = eu * (u < 0 ? -1 : 1); x += h[i + 3] * q; y += h[i + 4] * q; } else { w = ev * (v < 0 ? -1 : 1); x -= h[i + 4] * w; y += h[i + 3] * w; } any = true; }); if (!any) break; } return [x, y];
  }
  // the thing standing at a point that would stop a body with feet at zf: { z: its top, k: what, thin } or null
  column(x, y, zf, air = false) {
    const W = this.W, D = W.D, P = this.P, t = W.tileAt(x, y); let z = -1e9, k = ''; const put = (q, n) => { if (q > z) { z = q; k = n; } };
    if (t && t.d.b_np) { const s = D && D.on ? D.at(x, y) : null; if (s && s.solid) { let a = 0; for (let h = .4; h < 1.5; h += .22) if (D.wallAt(x, y, zf + h)) { a = h; break; } if (a) { let h = a; while (h < 5.6 && D.wallAt(x, y, zf + h)) h += .22; put(zf + h, 'wall'); } } else { const r = P.roof(t, x - t.x, y - t.y, 1e9); if (r > zf + .45) put(r, 'wall'); } }
    if (D && D.on && D.pieces.length && (D.pieceAt(x, y, zf + .6) || D.pieceAt(x, y, zf + 1.1))) { let h = .5; while (h < 4 && (D.pieceAt(x, y, zf + h) || h < .9)) h += .25; put(zf + h, 'wall'); }
    this.each(x, y, (n, u, v, h, i) => { if (n === 3 || Math.abs(u) > h[i + 5] + .06 || Math.abs(v) > h[i + 6] + .06) return; const q = n === 1 ? Solid.rise(h, i, u) : h[i + 8]; if (n === 2 ? air && q > zf + .8 && q < zf + 2.6 : h[i + 7] < zf + 1.3 && q > zf + .45) put(q, n === 2 ? 'deck' : 'box'); });
    const c = this.car(x, y, 0); if (c && c.z > zf + .45 && c.z < zf + 5) put(c.z, 'car'); if (D) { const e = D.obst(x, y, zf + .6, .06); if (e && e.ty !== 23) { const q = e.b ? e.b.z + e.b.hz : e.z + e.h; put(q, q > zf + 2.3 ? 'post' : 'thing'); } }
    return z > zf + .45 ? { z, k } : null;
  }
  // first thing in the way along a direction, how high, how thick, and whether there is room on top
  ledge(x, y, zf, dx, dy, reach, air) {
    for (let s = .15; s <= reach; s += .1) { const c = this.column(x + dx * s, y + dy * s, zf, air); if (!c) continue; if (c.k === 'post') return null; let q = .1, over = c.z; for (; q < 3.3; q += .15) { const e = this.column(x + dx * (s + q), y + dy * (s + q), zf, air); if (!e || e.z < c.z - .5) break; if (e.z > over && q < .5) over = e.z; if (e.z > over + .6 && q >= .5) return { s, z: over, k: c.k, thick: 9, room: q > .8 }; } const up = this.column(x + dx * (s + .35), y + dy * (s + .35), over - .3); return { s, z: over, k: c.k, thick: q, room: !(up && up.z > over + .5) }; } return null;
  }
  // which way a surface faces near a point
  normal(x, y, zf, dx, dy) {
    const t = this.W.tileAt(x, y), D = this.W.D; let b = null, bd = 1.1; if (t && t.w) { const w = t.w, px = x - t.x, py = y - t.y; for (let i = 0; i < w.length; i += 6) { const ax = w[i], ay = w[i + 1], ex = w[i + 2] - ax, ey = w[i + 3] - ay; if (w[i + 4] < zf + 1 || Math.min(ax, w[i + 2]) > px + 1.2 || Math.max(ax, w[i + 2]) < px - 1.2 || Math.min(ay, w[i + 3]) > py + 1.2 || Math.max(ay, w[i + 3]) < py - 1.2) continue; if (D && D.on && D.open(t, w[i + 5], x, y, zf)) continue; const l = ex * ex + ey * ey || 1, u = Math.max(0, Math.min(1, ((px - ax) * ex + (py - ay) * ey) / l)), d = hyp(ax + ex * u - px, ay + ey * u - py); if (d < bd) { const L = Math.sqrt(l); let nx = ey / L, ny = -ex / L; if (nx * dx + ny * dy > 0) { nx = -nx; ny = -ny; } bd = d; b = [nx, ny, d]; } } } if (b) return b;
    let nx = 0, ny = 0; for (let q = 0; q < 16; q++) { const c = Math.cos(q * .3927), s = Math.sin(q * .3927); for (const r of [.4, .7]) if (this.column(x + c * r, y + s * r, zf)) { nx -= c; ny -= s; } } const l = hyp(nx, ny); return l > .5 ? [nx / l, ny / l, .5] : null;
  }
  ladder(x, y, z, r = .75) { let b = null; this.each(x, y, (k, u, v, h, i, c) => { if (k !== 3 || Math.abs(u) > r || Math.abs(v) > r || z < h[i + 7] - 2.7 || z > h[i + 8] + .2) return; const d = hyp(u, v); if (!b || d < b.d) b = { d, x: h[i + 1] + (c.ox ?? c.x), y: h[i + 2] + (c.oy ?? c.y), nx: h[i + 3], ny: h[i + 4], z0: h[i + 7], z1: h[i + 8] }; }); return b; }
}
