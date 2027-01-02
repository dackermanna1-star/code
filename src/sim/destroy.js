// Structural damage: walls lose cells from a 0.2 m grid, unsupported sections come down, suspended ceilings drop tiles,
// impacts from the physics solver feed straight back in as damage.
import { clamp, RNG, hash } from '../core/rng.js';
import { T } from '../gen/layout.js';
const C = 0.2, THR = 0.585 * 255;
const basis = (X, Y) => { const Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]], m = [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]], t = m[0] + m[4] + m[8]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s, s / 4]; } else if (m[0] > m[4] && m[0] > m[8]) { const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; q = [s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]; } else if (m[4] > m[8]) { const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; q = [(m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s, (m[2] - m[6]) / s]; } else { const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; q = [(m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4, (m[3] - m[1]) / s]; } return q; };

export class Destroy {
  constructor(g) { this.g = g; this.r = new RNG(5); this.plates = 0; }
  /**
   * @param power 0..2: 0.3 cracks plaster, 0.7 opens the facing, 1+ goes through
   * @param o {dir:[x,y,z] debris velocity, push: outward impulse speed, obj: damage scale for objects, noObj, dust}
   */
  blast(x, y, z, R, power, o = {}) {
    const g = this.g, r = this.r, F = g.fields, dir = o.dir || [0, 0, 0]; let hurt = false; const sd = hash(Math.round(x * 20), Math.round(y * 20), Math.round(z * 20)) % 1000;
    F.stamp(x, y, z, R, (d, px, py, pz, a, i) => { const k = 1 - d / R, n = 0.72 + 0.56 * ((hash(px * 5 | 0, py * 5 | 0, (pz * 5 | 0) + sd) & 1023) / 1023), v = power * 255 * k * (2 - k) * n; if (v > 1) a[i] = Math.min(255, a[i] + v); });
    for (const s of g.world.sec.values()) {
      if (x < s.x0 - R - 0.5 || x > s.x1 + R + 0.5 || z < s.z0 - R - 0.5 || z > s.z1 + R + 0.5) continue;
      for (const w of s.layout.walls) { const fx = w.bx - w.ax, fz = w.bz - w.az, L2 = fx * fx + fz * fz, t = clamp(((x - w.ax) * fx + (z - w.az) * fz) / L2), d = Math.hypot(x - w.ax - fx * t, z - w.az - fz * t); if (d > R + w.th / 2 || y + R < w.y0 || y - R > w.y1) continue; const n = this.refreshWall(s, w, false, { x, y, z, R, dir, power }); if (n) hurt = true; }
      const L = s.layout, a0 = Math.max(L.x0, Math.floor((x - R) / T)), a1 = Math.min(L.x1 - 1, Math.floor((x + R) / T)), b0 = Math.max(L.z0, Math.floor((z - R) / T)), b1 = Math.min(L.z1 - 1, Math.floor((z + R) / T)); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const H = L.H[(b - L.z0 + 1) * (L.W + 2) + a - L.x0 + 1], X = (a + 0.5) * T, Z = (b + 0.5) * T, d = Math.hypot(X - x, H - y, Z - z); if (d > R) continue; const k = power * (1 - d / R); if (k > 0.16 + r.f() * 0.22) this.dropTile(s, a, b, [dir[0] * 0.5 + (X - x) / (d + 0.1) * (o.push || 0) * 0.3, dir[1] * 0.3 - 0.3, dir[2] * 0.5 + (Z - z) / (d + 0.1) * (o.push || 0) * 0.3], k > 0.7); }
    }
    if (!o.noObj) for (const q of g.objs.near(x, z, R + 1)) { const c = g.objs.center(q), rad = g.objs.radius(q), D = Math.hypot(c[0] - x, c[1] - y, c[2] - z), d = Math.max(0, D - rad * 0.6); if (d > R || q === o.skip) continue; const k = 1 - d / R, u = [(c[0] - x) / (D + 0.05), (c[1] - y) / (D + 0.05), (c[2] - z) / (D + 0.05)], V = [dir[0] + u[0] * (o.push || 0) * k, dir[1] + u[1] * (o.push || 0) * k, dir[2] + u[2] * (o.push || 0) * k]; if ((q.m || q.hinge) && power * k > 0.22 && !q.lamp) g.objs.loosen(q); const am = power * k * 46 * (o.obj ?? 1); const p = [x + u[0] * Math.min(D, R * 0.3), y + u[1] * Math.min(D, R * 0.3), z + u[2] * Math.min(D, R * 0.3)]; if (!q.m && !q.fixed && (o.push || o.dir)) { const m = g.objs.massOf(q), b = g.objs.ensure(q, true); if (b) { const s = m / (1 + m / 90); b.applyImpulse({ x: V[0] * s * k, y: V[1] * s * k + s * k * (o.push || 0) * 0.15, z: V[2] * s * k }, true); b.applyTorqueImpulse({ x: r.f(-1, 1) * s * k * 0.3, y: r.f(-1, 1) * s * k * 0.3, z: r.f(-1, 1) * s * k * 0.3 }, true); } } if (am > 0.4) g.objs.damage(q, am, p, V); }
    if (hurt) { g.fx?.dust(x, y, z, R, power * (o.dust ?? 1), dir); } return hurt;
  }

  // ------------------------------------------------------------ walls
  grid(w) { if (w.grid) return w.grid; const f = w.f = this.g.phys.wallFrame(w), nS = w.nS = Math.max(1, Math.round(f.L / C)), nY = w.nY = Math.max(1, Math.round((w.y1 - w.y0) / C)); w.cs = f.L / nS; w.cy = (w.y1 - w.y0) / nY; const G = w.grid = new Uint8Array(nS * nY).fill(1); if (w.arch) for (let i = 0; i < nS; i++) { const m = ((i + 0.5) * w.cs - f.L / 2) / (f.L / 2), y = w.arch.spring + w.arch.rise * Math.sqrt(Math.max(0, 1 - m * m)); for (let j = 0; j < nY; j++) if (w.y0 + (j + 0.5) * w.cy < y) G[j * nS + i] = 0; } return G; }
  refreshWall(s, w, silent, c) {
    const g = this.g, F = g.fields, G = this.grid(w), f = w.f, { nS, nY, cs, cy } = w; let i0 = 0, i1 = nS - 1, j0 = 0, j1 = nY - 1, mx = 0; const open = [];
    if (c) { const m = (c.x - w.ax) * f.ux + (c.z - w.az) * f.uz; i0 = clamp(Math.floor((m - c.R) / cs), 0, nS - 1); i1 = clamp(Math.ceil((m + c.R) / cs), 0, nS - 1); j0 = clamp(Math.floor((c.y - c.R - w.y0) / cy), 0, nY - 1); j1 = clamp(Math.ceil((c.y + c.R - w.y0) / cy), 0, nY - 1); }
    const at = (i, j) => { const S = (i + 0.5) * cs, x = w.ax + f.ux * S, z = w.az + f.uz * S, y = w.y0 + (j + 0.5) * cy; return F.get(x, y, z, 0); };
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = at(i, j); mx = Math.max(mx, v); if (G[j * nS + i] && v >= THR) { G[j * nS + i] = 0; open.push(j * nS + i); } }
    if (mx > 0.38 * 255 && w.top !== 1) { w.hurt = true; s.touched = true; if (!w.ex) g.world.extract(s, w); } if (!open.length) return 0;
    if (!silent) this.unsupported(s, w, open); // collapse what no longer holds
    // greedy rectangles of what stands
    const used = new Uint8Array(nS * nY), rects = []; for (let j = 0; j < nY; j++) for (let i = 0; i < nS; i++) { if (!G[j * nS + i] || used[j * nS + i]) continue; let a = 1; while (i + a < nS && G[j * nS + i + a] && !used[j * nS + i + a]) a++; let b = 1; for (; j + b < nY; b++) { let k = 0; while (k < a && G[(j + b) * nS + i + k] && !used[(j + b) * nS + i + k]) k++; if (k < a) break; } for (let q = 0; q < b; q++) for (let p = 0; p < a; p++) used[(j + q) * nS + i + p] = 1; rects.push([i * cs, w.y0 + j * cy, (i + a) * cs, w.y0 + (j + b) * cy]); }
    g.phys.addWall(s, w, rects); if (!silent) { this.debris(s, w, open, c); this.studs(s, w, open, c); const m = open.reduce((a, q) => [a[0] + (q % nS + 0.5) * cs, a[1] + ((q / nS | 0) + 0.5) * cy], [0, 0]).map(v => v / open.length), A = open.length * cs * cy; w.area = (w.area || 0) + A; if (w.area > 0.12) { w.area = 0; g.world.carve({ x: w.ax + f.ux * m[0], y: w.y0 + m[1], z: w.az + f.uz * m[0], r: clamp(Math.sqrt(A / 3) + 0.1, 0.25, 2.4) }); } } return open.length;
  }
  unsupported(s, w, open) {
    const { nS, nY, grid: G } = w, seen = new Uint8Array(nS * nY), q = []; const plat = w.y0 > 0.1; // headers hang from their sides and top
    for (let n = 0; n < nS * nY; n++) { if (!G[n] || seen[n]) continue; const comp = [n]; seen[n] = 1; let foot = 0, top = 0, side = 0; for (let h = 0; h < comp.length; h++) { const c = comp[h], i = c % nS, j = c / nS | 0; if (j === 0 && !plat) foot++; if (j === nY - 1) top++; if (i === 0 || i === nS - 1) side++; for (const [a, b] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) { if (a < 0 || b < 0 || a >= nS || b >= nY) continue; const t = b * nS + a; if (G[t] && !seen[t]) { seen[t] = 1; comp.push(t); } } }
      const hang = comp.length * w.cs * w.cy, hold = foot * 3 + top * 0.55 + side * 0.8; if (hold >= 1 && hang / hold < 1.5) continue; if (comp.length > nS * nY * 0.72 && foot) continue; for (const c of comp) { G[c] = 0; open.push(c); const S = (c % nS + 0.5) * w.cs, x = w.ax + w.f.ux * S, z = w.az + w.f.uz * S, y = w.y0 + ((c / nS | 0) + 0.5) * w.cy; this.g.fields.stamp(x, y, z, 0.19, (d, X, Y, Z, a, o) => { a[o] = 255; }); } this.fell = comp.length; this.g.audio?.collapse(w, comp.length); }
  }
  debris(s, w, open, c) {
    const g = this.g, r = this.r, { nS, cs, cy, f } = w, blocks = new Map(), N = open.length > 120 ? 5 : open.length > 40 ? 4 : 3; for (const q of open) { const k = Math.floor((q % nS) / N) + ',' + Math.floor((q / nS | 0) / N); let b = blocks.get(k); if (!b) blocks.set(k, b = { n: 0, i0: 1e9, i1: -1, j0: 1e9, j1: -1 }); b.n++; b.i0 = Math.min(b.i0, q % nS); b.i1 = Math.max(b.i1, q % nS); b.j0 = Math.min(b.j0, q / nS | 0); b.j1 = Math.max(b.j1, q / nS | 0); }
    const K = { w: 1, pat: 'block', burn: 0.15, fuel: 4, heat: 0.4, smoke: 1, snd: 'gypsum' }, dir = c?.dir || [0, 0, 0], P = g.pats.drywall, cap = Math.min(1, 26 / (blocks.size * 2)); g.fx?.grit(w.ax + f.ux * (open[0] % nS) * cs, 1, w.az + f.uz * (open[0] % nS) * cs, 1);
    for (const b of blocks.values()) for (const sd of [1, -1]) {
      if (r.f() > Math.max(0.4, cap)) continue; const W = (b.i1 - b.i0 + 1) * cs, H = (b.j1 - b.j0 + 1) * cy, S = (b.i0 + b.i1 + 1) / 2 * cs, Y = w.y0 + (b.j0 + b.j1 + 1) / 2 * cy, n = [-f.uz * sd, 0, f.ux * sd], X = [f.ux, 0, f.uz], q = basis(X, n), Z = [X[1] * n[2] - X[2] * n[1], X[2] * n[0] - X[0] * n[2], X[0] * n[1] - X[1] * n[0]], cx = w.ax + f.ux * S + n[0] * (w.th / 2 - 0.008), cz = w.az + f.uz * S + n[2] * (w.th / 2 - 0.008), list = P[r.i(0, P.length - 1)], dims = [W, 0.014, H], fill = b.n / ((b.i1 - b.i0 + 1) * (b.j1 - b.j0 + 1));
      for (const p of list) { if (r.f() > fill + 0.15) continue; const h = [p.h[0] * W, 0.007, p.h[2] * H], a = p.c[0] * W, e = p.c[2] * H, x = cx + X[0] * a + Z[0] * e, y = Y + Z[1] * e, z = cz + X[2] * a + Z[2] * e; if (y < 0.02) continue; const o = g.objs.fragment({ geo: p.geo, h, dims, hull: null, K, cls: 'gypsum', lay: 11, pat: Math.max(...h) > 0.16 ? 'block' : null, x, y, z, q, tint: [1, 1, 1], aux: w.wp, sec: s }); if (!o?.body) continue; const dn = dir[0] * n[0] + dir[2] * n[2], k = dn > 0 ? 1 : 0.28; o.body.setLinvel({ x: dir[0] * k * r.f(0.4, 1) + n[0] * r.f(0.2, 1.1), y: dir[1] * k + r.f(-0.4, 0.5), z: dir[2] * k * r.f(0.4, 1) + n[2] * r.f(0.2, 1.1) }, true); o.body.setAngvel({ x: r.f(-3, 3), y: r.f(-3, 3), z: r.f(-3, 3) }, true); }
    }
    const top = open.reduce((a, q) => Math.max(a, q / nS | 0), 0), S = (open[open.length >> 1] % nS) * cs; g.fx?.dust(w.ax + f.ux * S, w.y0 + top * cy * 0.6, w.az + f.uz * S, clamp(Math.sqrt(open.length) * 0.16, 0.3, 1.8), clamp(open.length / 40, 0.25, 1.5), dir); g.audio?.wallBreak(w, open.length, w.ax + f.ux * S, w.y0 + 1, w.az + f.uz * S);
  }
  studs(s, w, open, c) {
    if (w.th < 0.11 || w.y1 - w.y0 < 1 || w.arch) return; w.st ||= new Map(); const { nS, cs, f } = w, a = open.reduce((m, q) => Math.min(m, q % nS), 1e9) * cs - 0.1, b = open.reduce((m, q) => Math.max(m, q % nS), 0) * cs + 0.3; for (let j = Math.max(0, Math.floor((a - 0.3) / 0.6)); j * 0.6 + 0.3 < Math.min(b, f.L - 0.05); j++) { if (w.st.has(j)) continue; const S = j * 0.6 + 0.3; if (S < a || S > b) continue; const o = this.g.objs.spawn({ t: 'stud', x: w.ax + f.ux * S, y: w.y0, z: w.az + f.uz * S, r: f.ry + Math.PI / 2, s: j, sx: Math.max(0.4, (w.th - 0.04) / 0.09), sy: w.y1 - w.y0, fixed: 1, dust: 0.4 }, s); w.st.set(j, o); o.touched = true; if (c && c.power > 0.9) { const t = [o.px, c.y, o.pz], k = 1 - Math.hypot(o.px - c.x, o.pz - c.z) / c.R; if (k > 0) this.g.objs.damage(o, c.power * k * 50, t, c.dir); } }
  }
  // ------------------------------------------------------------ ceiling
  dropTile(s, tx, tz, v, hard) {
    const L = s.layout, o = (tz - L.z0) * L.W + tx - L.x0; if (L.tiles[o] !== 0) return false; L.tiles[o] = 1; s.touched = true; s.ceilDirty = true; const H = L.H[(tz - L.z0 + 1) * (L.W + 2) + tx - L.x0 + 1], X = (tx + 0.5) * T, Z = (tz + 0.5) * T, g = this.g, r = this.r; g.fields.setTile(tx, tz, 1, null, null); const p = g.objs.spawn({ t: 'ceilpanel', x: X, y: H - 0.03, z: Z, r: r.i(0, 3) * Math.PI / 2, s: r.i(0, 1e6), dust: 0.2 }, s); p.touched = true; const ch = g.fields.get(X, H - 0.05, Z, 1) / 255; if (ch > 0.1) { p.burn = Math.min(1, ch); g.objs.look(p); } const b = g.objs.ensure(p, true); if (b) { b.setLinvel({ x: v[0], y: v[1], z: v[2] }, true); b.setAngvel({ x: r.f(-2.5, 2.5), y: r.f(-1, 1), z: r.f(-2.5, 2.5) }, true); } g.fx?.dust(X, H - 0.1, Z, 0.35, 0.22, [0, -1, 0]); g.audio?.tile(X, H, Z); if (hard) g.objs.damage(p, 9, [X, H, Z], v); return true;
  }
  /** ceiling tile struck by something from below */
  tileHit(x, z, J, v) { const s = this.g.world.sectorOf(x, z); if (!s) return; const tx = Math.floor(x / T), tz = Math.floor(z / T); if (J > 3.2) this.dropTile(s, tx, tz, [v[0] * 0.3, 0.4, v[2] * 0.3], J > 12); else this.g.fx?.dust(x, this.g.fields.ceilAt(x, z) - 0.05, z, 0.25, 0.1, [0, -1, 0]); }

  // ------------------------------------------------------------ solver feedback
  feed(t) {
    const g = this.g, H = g.phys.hits; if (!H.length) return; H.sort((a, b) => b[2] - a[2]); let n = 0; const seen = new Set();
    for (const [a, b, J, h1, h2] of H) { if (n > 14) break; const A = a.t === 'obj' ? a.o : null, B = b.t === 'obj' ? b.o : null, O = A && !A.dead ? A : B; if (!O || O.dead || (B && B.dead)) continue; const m = g.objs.massOf(O), dv = J / m; if (dv < 0.9 && J < 20) continue; if (seen.has(O) || (O.hitT || 0) > t - 0.07) continue; seen.add(O); O.hitT = t; n++;
      const cp = g.phys.contactPoint(h1, h2), p = cp ? cp.p : g.objs.center(O), other = A && B ? null : (A ? b : a), v = O.body ? O.body.linvel() : { x: 0, y: 0, z: 0 }, soft = other?.t === 'floor' ? 0.55 : 1;
      g.audio?.impact(O, B && A ? B : null, other, J, dv, p); if (dv > 2.2) for (const q of [A, B]) if (q && !q.dead) { const M = g.objs.massOf(q), E = Math.min(0.5 * J * J / M, J * 14); g.objs.damage(q, E * 0.052 * soft, p, [v.x * 0.4, v.y * 0.2, v.z * 0.4], 0.16); }
      if (other?.t === 'wall' && J > 16) { const k = clamp((J - 14) / 170, 0.04, 1.15), nn = cp?.n || [0, 0, 0]; this.blast(p[0], p[1], p[2], clamp(0.14 + J * 0.0016, 0.14, 0.75), k, { noObj: J < 60, obj: 0.25, skip: O, dir: [-nn[0] * (A ? -1 : 1) * 1.2 + v.x * 0.5, 0, -nn[2] * (A ? -1 : 1) * 1.2 + v.z * 0.5], dust: 0.7 }); }
      if (other?.t === 'ceil') this.tileHit(p[0], p[2], J, [v.x, v.y, v.z]); if (other?.t === 'floor' && J > 30) g.fx?.dust(p[0], 0.08, p[2], 0.3, clamp(J / 500, 0.03, 0.4), [0, 0.3, 0]);
    }
  }
}
