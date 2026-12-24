// Route finding for people: a cost grid per floor, stairs and turnstiles as links between them, A* inside each floor.
const { abs, min, max, floor, hypot, round } = Math, CELL = .3, RISE = .3048, FX = 21.336;
export const LANES = [1, -1].flatMap(s => Array.from({ length: 7 }, (_, k) => s * (1.95 + .86 * k - .43)));
export class Routes {
  constructor(nav) {
    this.nav = nav; const B = (id, y, x0, x1, z0, z1, edge) => ({ id, y, x0, z0, w: Math.ceil((x1 - x0) / CELL), h: Math.ceil((z1 - z0) / CELL), edge });
    this.L = [B('S', 0, -79.6, 79.6, 3.4, 10.6, z => min(z - 3.4, 10.6 - z)), B('N', 0, -79.6, 79.6, -10.6, -3.4, z => min(-3.4 - z, z + 10.6)), B('M', 4.42, -36.2, 36.2, -10.6, 10.6), B('W', -4.6, -8.5, 5, -30, 30), B('F', -9.1, -4.08, 4.08, -80.4, 80.4, (z, x) => 4.08 - abs(x)), B('A', 8.84, 44.1, 46.1, 5.85, 8.15), B('B', 8.84, 44.1, 46.1, -8.15, -5.85)];
    const q = { x: 0, y: 0, z: 0 }; for (const l of this.L) {
      const n = l.w * l.h, c = l.c = new Float32Array(n), near = nav.B.filter(b => b[3] > l.y + .3 && b[2] < l.y + 1.6); l.blk = near;
      const hit = (x, z, r) => { for (const b of near) { const dx = x - max(b[0], min(x, b[1])), dz = z - max(b[4], min(z, b[5])); if (dx * dx + dz * dz < r * r) return true; } return false; };
      for (let j = 0; j < l.h; j++) for (let i = 0; i < l.w; i++) {
        const x = l.x0 + (i + .5) * CELL, z = l.z0 + (j + .5) * CELL, k = j * l.w + i; let ok = nav.height(x, z, l.y, .1, .1) !== null && !nav.ramp && !hit(x, z, .27); if (ok && l.id === 'M' && abs(x - FX) < .55) ok = false;
        // keep off the brink of every drop, open stairwells included
        if (ok) for (const [a, b] of [[.3, 0], [-.3, 0], [0, .3], [0, -.3]]) if (nav.height(x + a, z + b, l.y, .6, .7) === null) { ok = false; break; }
        let w = 1; if (ok) { if (hit(x, z, .5)) w += .9; if (l.edge) { const e = l.edge(z, x); if (e < .5) ok = false; else if (e < 1.0) w += 2.2; else if (e < 1.35) w += .5; } } c[k] = ok ? w : 0;
      }
      l.g = new Float32Array(n); l.from = new Int32Array(n); l.seen = new Uint32Array(n); l.tick = 0;
    }
    // ---- links
    this.K = []; const seen = new Set(); for (const r of nav.R) {
      if (r.al) { const s = r.z0 >= 0 ? 1 : -1, k = 'F' + s; if (seen.has(k)) continue; seen.add(k); const lo = r.y0 < r.y1 ? r.z0 : r.z1, hi = r.y0 < r.y1 ? r.z1 : r.z0, d = Math.sign(hi - lo); this.link(r, [0, min(r.y0, r.y1), lo], [0, max(r.y0, r.y1), hi], true, d); }
      else { const lo = r.y0 < r.y1 ? r.x0 : r.x1, hi = r.y0 < r.y1 ? r.x1 : r.x0, z = (r.z0 + r.z1) / 2; this.link(r, [lo, min(r.y0, r.y1), z], [hi, max(r.y0, r.y1), z], false, Math.sign(hi - lo)); }
    }
    LANES.forEach((z, i) => this.K.push({ gate: i, a: this.node(23.0, 4.42, z), b: this.node(19.9, 4.42, z), len: 3.2 }));
    this.N = this.K.flatMap((k, i) => [{ k, i, e: 0, n: k.a }, { k, i, e: 1, n: k.b }]);
  }
  zone(x, y, z) { return y > 8 ? (z > 0 ? 'A' : 'B') : y > 3 ? (x > FX ? 'MU' : 'MP') : y > -2.2 ? (z > 0 ? 'S' : 'N') : y > -7 ? 'W' : 'F'; }
  level(zn) { return this.L.find(l => l.id === zn[0]); }
  node(x, y, z) { return { x, y, z, zn: this.zone(x, y, z) }; }
  link(r, lo, hi, al, d) { const off = .55; const a = al ? this.node(lo[0], lo[1], lo[2] - d * off) : this.node(lo[0] - d * off, lo[1], lo[2]), b = al ? this.node(hi[0], hi[1], hi[2] + d * off) : this.node(hi[0] + d * off, hi[1], hi[2]); this.K.push({ r, al, lo, hi, d, a, b, len: hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) * 1.5 }); }
  // height of the tread under a point on a staircase
  tread(x, z, y) { const h = this.nav.height(x, z, y, .75, .8), r = this.nav.ramp; if (!r || h === null) return h ?? y; const s = r.al ? z : x, a = r.al ? r.z0 : r.x0, b = r.al ? r.z1 : r.x1, up = r.y1 > r.y0, len = b - a, d = up ? s - a : b - s, n = round(len / RISE) + 1, lo = min(r.y0, r.y1), rise = (max(r.y0, r.y1) - lo) / n; return lo + min(n, floor(d / RISE) + 1) * rise; }
  free(x, y, z, r = 0) { const l = this.level(this.zone(x, y, z)), i = floor((x - l.x0) / CELL), j = floor((z - l.z0) / CELL); return i >= 0 && j >= 0 && i < l.w && j < l.h && l.c[j * l.w + i] > 0; }
  cost(l, x, z) { const i = floor((x - l.x0) / CELL), j = floor((z - l.z0) / CELL); return i >= 0 && j >= 0 && i < l.w && j < l.h ? l.c[j * l.w + i] : 0; }
  snap(l, x, z) { let i = floor((x - l.x0) / CELL), j = floor((z - l.z0) / CELL); i = max(0, min(l.w - 1, i)); j = max(0, min(l.h - 1, j)); if (l.c[j * l.w + i]) return j * l.w + i; let b = -1, bd = 1e9; for (let r = 1; r < 9 && b < 0; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const a = i + di, c = j + dj; if (a < 0 || c < 0 || a >= l.w || c >= l.h || !l.c[c * l.w + a]) continue; const d = di * di + dj * dj; if (d < bd) { bd = d; b = c * l.w + a; } } return b; }
  astar(l, p, q) {
    const s = this.snap(l, p.x, p.z), t = this.snap(l, q.x, q.z); if (s < 0 || t < 0) return null; const T = ++l.tick, { g, from, seen, w, c } = l, ti = t % w, tj = floor(t / w), H = [], hp = (k, f) => { let i = H.length; H.push([f, k]); while (i) { const u = (i - 1) >> 1; if (H[u][0] <= f) break; H[i] = H[u]; i = u; } H[i] = [f, k]; }, pop = () => { const r = H[0], e = H.pop(); if (H.length) { let i = 0; for (;;) { let a = 2 * i + 1; if (a >= H.length) break; if (a + 1 < H.length && H[a + 1][0] < H[a][0]) a++; if (H[a][0] >= e[0]) break; H[i] = H[a]; i = a; } H[i] = e; } return r; };
    const heur = k => { const a = abs(k % w - ti), b = abs(floor(k / w) - tj); return max(a, b) + .414 * min(a, b); }; g[s] = 0; seen[s] = T; from[s] = -1; hp(s, heur(s)); let ok = false, it = 0;
    while (H.length && it++ < 60000) { const [f, k] = pop(); if (k === t) { ok = true; break; } if (f > g[k] + heur(k) + .01) continue; const i = k % w, j = floor(k / w); for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= w || b >= l.h) continue; const n = b * w + a; if (!c[n] || di && dj && (!c[j * w + a] || !c[b * w + i])) continue; const e = g[k] + (di && dj ? 1.414 : 1) * (c[n] + c[k]) / 2; if (seen[n] !== T || e < g[n] - 1e-4) { g[n] = e; seen[n] = T; from[n] = k; hp(n, e + heur(n)); } } }
    if (!ok) return null; const P = []; for (let k = t; k >= 0; k = from[k]) P.push({ x: l.x0 + (k % w + .5) * CELL, z: l.z0 + (floor(k / w) + .5) * CELL }); P.reverse(); if (l.c[this.snap(l, q.x, q.z)] && this.cost(l, q.x, q.z)) P[P.length - 1] = { x: q.x, z: q.z }; P[0] = { x: p.x, z: p.z };
    // pull the string tight wherever a straight line is no more expensive to walk
    const O = [P[0]]; let i = 0; while (i < P.length - 1) { let j = min(P.length - 1, i + 60); for (; j > i + 1; j--) if (this.clear(l, P[i], P[j])) break; O.push(P[j]); i = j; } return O;
  }
  clear(l, a, b, lim = 1.6) { const d = hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / (CELL * .5)); for (let i = 1; i < n; i++) { const c = this.cost(l, a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n); if (!c || c > lim) return false; } return true; }
  // full path between any two places: [{x, y, z, on?}], where `on` marks points on a staircase or in a turnstile
  route(p, q, rand = Math.random) {
    const A = this.zone(p.x, p.y, p.z), Z = this.zone(q.x, q.y, q.z), out = [{ x: p.x, y: p.y, z: p.z }]; const leg = (zn, a, b) => { const l = this.level(zn), P = this.astar(l, a, b); if (!P) return false; for (const o of P.slice(1)) out.push({ x: o.x, y: l.y, z: o.z }); return true; };
    if (A === Z) return leg(A, p, q) ? out : null;
    const N = this.N, D = N.map(() => 1e9), pr = N.map(() => -1), done = N.map(() => false), h = (a, b) => hypot(a.x - b.x, a.z - b.z); N.forEach((n, i) => { if (n.n.zn === A) D[i] = h(p, n.n); }); let bi = -1, bd = 1e9;
    const jit = this.jit ||= this.K.map(() => 0); this.K.forEach((k, i) => { jit[i] = (k.gate !== undefined ? 2.6 : 6) * rand(); });
    for (;;) { let u = -1, m = 1e9; for (let i = 0; i < N.length; i++) if (!done[i] && D[i] < m) { m = D[i]; u = i; } if (u < 0 || m >= bd) break; done[u] = true; const n = N[u]; if (n.n.zn === Z) { const e = m + h(n.n, q); if (e < bd) { bd = e; bi = u; } } const v = u ^ 1, e1 = m + n.k.len + jit[n.i]; if (e1 < D[v]) { D[v] = e1; pr[v] = u; } if (pr[u] === (u ^ 1) || pr[u] < 0) for (let i = 0; i < N.length; i++) if (!done[i] && i !== v && N[i].n.zn === n.n.zn) { const e = m + h(n.n, N[i].n); if (e < D[i]) { D[i] = e; pr[i] = u; } } }
    if (bi < 0) return null; const S = []; for (let i = bi; i >= 0; i = pr[i]) S.push(i); S.reverse(); let c = { x: p.x, z: p.z };
    for (let i = 0; i < S.length; i++) {
      const n = N[S[i]], nx = N[S[i + 1]]; if (!nx || nx.i !== n.i) continue; const k = n.k, f = n.e === 0, a = f ? k.a : k.b, b = f ? k.b : k.a; let pa, pb;
      if (k.gate !== undefined) { pa = { x: a.x, y: a.y, z: a.z }; pb = { x: b.x, y: b.y, z: b.z }; if (!leg(n.n.zn, c, pa)) return null; out.push({ ...pb, gate: k.gate, on: 1 }); }
      else { const s = f ? k.hi : k.lo, e = f ? k.lo : k.hi, w = rand() * .5 - .25, dir = k.al ? Math.sign(b.z - a.z) : Math.sign(b.x - a.x), off = k.al ? -dir * (1.02 + w * .8) : dir * (.74 + w), at = o => k.al ? { x: off, y: o[1], z: o[2] } : { x: o[0], y: o[1], z: o[2] + off }; pa = k.al ? { x: off, y: a.y, z: a.z } : { x: a.x, y: a.y, z: a.z + off }; pb = k.al ? { x: off, y: b.y, z: b.z } : { x: b.x, y: b.y, z: b.z + off }; if (!leg(n.n.zn, c, pa)) return null; out.push({ ...at(e), on: 1 }, { ...at(s), on: 1 }, { ...pb, on: 1 }); }
      c = pb; 
    }
    return leg(Z, c, q) ? out : null;
  }
}
