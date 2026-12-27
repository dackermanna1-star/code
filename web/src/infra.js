// Elevated roads, bridges, viaducts, tracks, platforms, revetments and power lines. Runs in the workers.
import { Mesh } from './mesh.js';
import { L } from './layers.js';
const LY = L;
import { inSpan } from './special.js';
import { ground } from './tile.js';
import { TS, CX } from './build.js';
import { net, Segs } from './net.js';
import { raster, at } from './build.js';

const DECK = { 0: 1.5, 1: 1.3, 2: 1.2, 3: 1.1, 4: 1, 5: .9, 6: .8, 7: .7, 8: .7, 9: .6, 10: .5, 11: .5, 12: .4, 13: .5 };
export const halfWidth = w => w.dk ? w.dk : w.c >= 9 ? (w.c === 9 ? 2.5 : 1.4) : Math.max(1.8, (w.lanes || 1) * 1.72 + (w.c <= 1 ? 1 : .5));

// unit normals (to the right of travel) with mitre scale at every vertex
export function normals(p, n) {
  const N = new Float32Array(n * 2), d = (i, j) => { const x = p[j * 2] - p[i * 2], z = p[j * 2 + 1] - p[i * 2 + 1], l = Math.hypot(x, z) || 1; return [-z / l, x / l]; };
  for (let i = 0; i < n; i++) {
    const a = i ? d(i - 1, i) : d(i, i + 1), b = i < n - 1 ? d(i, i + 1) : a;
    let x = a[0] + b[0], z = a[1] + b[1]; const l = Math.hypot(x, z) || 1; x /= l; z /= l;
    const k = Math.min(1.6, 1 / Math.max(.4, x * a[0] + z * a[1])); N[i * 2] = x * k; N[i * 2 + 1] = z * k;
  }
  return N;
}
// insert vertices so that no segment exceeds `step`; elevation interpolated
export function resample(w, step) {
  const X = [], Z = [], Y = []; for (let i = 0; i < w.n; i++) {
    if (i) { const x = w.p[i * 2 - 2], z = w.p[i * 2 - 1], l = Math.hypot(w.p[i * 2] - x, w.p[i * 2 + 1] - z), k = Math.ceil(l / step); for (let j = 1; j < k; j++) { const t = j / k; X.push(x + (w.p[i * 2] - x) * t); Z.push(z + (w.p[i * 2 + 1] - z) * t); if (w.y) Y.push(w.y[i - 1] + (w.y[i] - w.y[i - 1]) * t); } }
    X.push(w.p[i * 2]); Z.push(w.p[i * 2 + 1]); if (w.y) Y.push(w.y[i]);
  }
  const n = X.length, p = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p[i * 2] = X[i]; p[i * 2 + 1] = Z[i]; } return { ...w, n, p, y: w.y ? Float32Array.from(Y) : null };
}
class Near { // coarse hash of elevated ribbons, used to leave parapets out where decks merge
  constructor() { this.m = new Map(); }
  add(w, hw, id) { for (let i = 1; i < w.n; i++) { const x0 = w.p[i * 2 - 2], z0 = w.p[i * 2 - 1], x1 = w.p[i * 2], z1 = w.p[i * 2 + 1], s = [x0, z0, x1, z1, w.y[i - 1], w.y[i], hw, id]; for (let x = Math.floor((Math.min(x0, x1) - hw) / 20); x <= Math.floor((Math.max(x0, x1) + hw) / 20); x++) for (let z = Math.floor((Math.min(z0, z1) - hw) / 20); z <= Math.floor((Math.max(z0, z1) + hw) / 20); z++) { const k = x * 4096 + z; let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push(s); } } }
  hit(x, z, y, id, pad) { const a = this.m.get(Math.floor(x / 20) * 4096 + Math.floor(z / 20)); if (!a) return false; for (const s of a) { if (s[7] === id) continue; const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.min(1, Math.max(0, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t) < s[6] + pad && Math.abs(s[4] + (s[5] - s[4]) * t - y) < 1.6) return true; } return false; }
}
export function infra(T) {
  net(T); raster(T); const below = new Segs(); for (const w of T.rail) if (!w.el && w.n > 1) below.add(w, 0); const busy = (x, z) => { const b = at(T, x, z); if (b & 4 || (b & 3) === 1) return true; for (const s of below.near(x, z, 3)) { const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.min(1, Math.max(0, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t) < 2.6) return true; } return false; };
  const M = new Mesh(TS, 128, 4096), y0 = T.y0, H = T.H; M.ox = CX; M.oz = -CX; M.oy = y0;
  const roads = new Near(), rails = new Near(); const el = [];
  for (const w of T.ways) if (w.el && w.n > 1) { const r = resample(w, 14); r.src = w; r.hw = halfWidth(w); r.at = new Uint16Array(r.n); for (let i = 0, k = 0; i < r.n; i++) { while (k < w.n - 1 && r.p[i * 2] === w.p[k * 2 + 2] && r.p[i * 2 + 1] === w.p[k * 2 + 3]) k++; r.at[i] = k; } roads.add(r, r.hw, el.length); el.push(r); }
  el.forEach((w, id) => deck(w, id));
  const tr = T.rail.filter(w => w.el && w.n > 1).map(w => resample(w, 12)); tr.forEach((w, i) => rails.add(w, 1.9, i)); tr.forEach((w, i) => track(w, i));
  for (const w of T.rail) if (!w.el && w.n > 1) flat(w);
  for (const p of T.plat) platform(p); if (T.water) for (const P of T.water) for (const r of P) quay(r); for (const l of T.lines) if (l.k === 11) power(l);
  return M.n ? M.out() : null;

  function strip(w, N, a, b, ya, yb, layer, col, us, u0, u1) { // ribbon between lateral offsets a and b (b right of a when seen along travel, facing up/out)
    M.layer = layer; M.c = col; let d = 0, p0, p1; for (let i = 0; i < w.n; i++) { if (i) d += Math.hypot(w.p[i * 2] - w.p[i * 2 - 2], w.p[i * 2 + 1] - w.p[i * 2 - 1]); }
    d = 0; for (let i = 1; i < w.n; i++) { const l = Math.hypot(w.p[i * 2] - w.p[i * 2 - 2], w.p[i * 2 + 1] - w.p[i * 2 - 1]), P = (j, q, y) => { const o = typeof q === 'number' ? q : q[j]; return [w.p[j * 2] + N[j * 2] * o, w.y[j] + y, w.p[j * 2 + 1] + N[j * 2 + 1] * o]; }; M.face(P(i - 1, b, yb), P(i, b, yb), P(i, a, ya), P(i - 1, a, ya), 0, 0, 1, 1); const k = (M.n - 4) * 12; const uv = [[d * us, u1], [(d + l) * us, u1], [(d + l) * us, u0], [d * us, u0]]; for (let q = 0; q < 4; q++) { M.i16[k + q * 12 + 6] = uv[q][0] * 128; M.i16[k + q * 12 + 7] = uv[q][1] * 128; } d = (d + l) % 64; }
  }
  function deck(w, id) {
    const N = normals(w.p, w.n), th = DECK[w.c] ?? .6, foot = w.c >= 9, mw = w.c <= 1, wide = k => { const a = new Float32Array(w.n), src = k < 0 ? w.src.dl : w.src.dr; for (let i = 0; i < w.n; i++) a[i] = k * (src ? Math.min(src[w.at[i]], src[Math.min(src.length - 1, w.at[i] + 1)]) : w.hw); return a; }, L = wide(-1), R = wide(1), pv = !foot && w.src.pv > 1, kb = pv ? w.src.h[0] : 0; M.p = [255, 0, 0, 0]; M.seed = 0;
    if (w.c === 12) { strip(w, N, L, R, .02, .02, LY.p_stairs, [205, 205, 200], .5, 0, w.hw); }
    else if (pv) { const kl = L.map(v => Math.max(v, -kb)), kr = R.map(v => Math.min(v, kb)); strip(w, N, kl, kr, 0, 0, LY.s_asphalt, [255, 255, 255], .25, 0, kb / 2); strip(w, N, L, kl, .14, .14, LY.s_paver, [220, 216, 208], .25, 0, .6); strip(w, N, kr, R, .14, .14, LY.s_paver, [220, 216, 208], .25, 0, .6); strip(w, N, kl, kl, .14, 0, LY.p_concrete, [206, 204, 196], .2, 0, .1); strip(w, N, kr, kr, 0, .14, LY.p_concrete, [206, 204, 196], .2, 0, .1); }
    else strip(w, N, L, R, 0, 0, foot ? LY.s_paver : LY.s_asphalt, foot ? [220, 214, 206] : [255, 255, 255], .25, 0, w.hw / 2);
    strip(w, N, R, L, -th, -th, LY.p_concrete, [150, 150, 146], .2, 0, 1); const wall = mw ? 1.05 : foot ? 1.1 : pv ? 1.15 : .9, col = foot ? [196, 208, 204] : mw ? [214, 214, 208] : [205, 203, 196];
    for (const s of [-1, 1]) for (let i = 1; i < w.n; i++) { // parapets and fascia, segment by segment
      const E = s < 0 ? L : R, e = (E[i] + E[i - 1]) / 2, mx = (w.p[i * 2] + w.p[i * 2 - 2]) / 2 + (N[i * 2] + N[i * 2 - 2]) / 2 * e, mz = (w.p[i * 2 + 1] + w.p[i * 2 - 1]) / 2 + (N[i * 2 + 1] + N[i * 2 - 1]) / 2 * e, my = (w.y[i] + w.y[i - 1]) / 2; if (roads.hit(mx, mz, my, id, -.35)) continue;
      const one = { ...w, n: 2, p: w.p.subarray(i * 2 - 2, i * 2 + 2), y: w.y.subarray(i - 1, i + 1) }, NN = N.subarray(i * 2 - 2, i * 2 + 2), o = [E[i - 1], E[i]], q = [E[i - 1] - .22 * s, E[i] - .22 * s];
      if (s > 0) { strip(one, NN, o, o, wall, -th, LY.p_concrete, col, .2, 0, .4); strip(one, NN, q, q, 0, wall, LY.p_concrete, col, .2, 0, .2); strip(one, NN, q, o, wall, wall, LY.p_concrete, col, .2, 0, .1); } else { strip(one, NN, o, o, -th, wall, LY.p_concrete, col, .2, 0, .4); strip(one, NN, q, q, wall, 0, LY.p_concrete, col, .2, 0, .2); strip(one, NN, o, q, wall, wall, LY.p_concrete, col, .2, 0, .1); }
    }
    piers(w, N, foot ? 18 : 30, th, foot ? .35 : 1.1, foot ? .35 : .9, w.hw * .86, id, roads, foot);
  }
  function piers(w, N, gap, th, a, b, arm, id, near, slim) {
    let d = gap * .5; M.c = [176, 175, 168]; for (let i = 1; i < w.n; i++) {
      const dx = w.p[i * 2] - w.p[i * 2 - 2], dz = w.p[i * 2 + 1] - w.p[i * 2 - 1], l = Math.hypot(dx, dz) || 1; d += l; if (d < gap) continue; d = 0; const x = w.p[i * 2], z = w.p[i * 2 + 1], g = ground(H, x, z), top = w.y[i] - th, h = top - g; if (h < 2.5 || h > 40 && inSpan(T.tx * 1000 + x, T.ty * 1000 - z)) continue; if (near.hit(x, z, g, -1, 0) && !slim) continue; // do not stand on a lower deck
      let low = g; if (near.m.size) { const A = near.m.get(Math.floor(x / 20) * 4096 + Math.floor(z / 20)); if (A) for (const s of A) if (s[7] !== id) { const y = (s[4] + s[5]) / 2; if (y < top - 2 && y > low && Math.hypot((s[0] + s[2]) / 2 - x, (s[1] + s[3]) / 2 - z) < s[6] + 4) low = y; } } if (low > g) continue;
      const tx = dx / l, tz = dz / l, clear = (X, Z) => ![[0, 0], [a, b], [a, -b], [-a, b], [-a, -b]].some(([u, v]) => busy(X + tx * u - tz * v, Z + tz * u + tx * v)), column = (X, Z, k = 1) => { const G = ground(H, X, Z); M.box(X, G - 2, Z, a * k, b * k, top - G + 2 - (slim ? 0 : 1.1), tx, tz, 1, 1, 2); }; M.layer = L.p_concrete;
      let done = false; for (const m of [0, 3, -3, 6, -6, 9, -9]) { const X = x + tx * m, Z = z + tz * m; if (Math.abs(m) > gap * .35 || !clear(X, Z)) continue; column(X, Z); if (!slim) M.box(X, top - 1.3, Z, .9, arm, 1.3, tx, tz, 5, 1, .4); done = true; break; } if (done || slim && h < 3.5) continue;
      const foot = s => { for (let o = .8; o < arm + 11; o += .7) { const X = x - tz * o * s, Z = z + tx * o * s; if (clear(X, Z)) return o; } return 0; }, u = foot(-1), v = foot(1); if (!u && !v) { d = gap * .6; continue; } // the road below fills the space: legs stand beside it and a beam carries the deck
      const lo = u ? -u : -arm, hi = v ? v : arm; if (u) column(x + tz * u, z - tx * u, .9); if (v) column(x - tz * v, z + tx * v, .9); const c0 = (lo + hi) / 2; M.box(x - tz * c0, top - 1.6, z + tx * c0, a * .9, (hi - lo) / 2 + b, 1.6, tx, tz, 7, 1, .4);
    }
  }
  function track(w, id) {
    const N = normals(w.p, w.n); M.p = [255, 0, 0, 0]; if (w.c === 23) { strip(w, N, -.42, .42, 0, 0, L.p_concrete, [205, 204, 198], .2, 0, .2); strip(w, N, .42, -.42, -1.5, -1.5, L.p_concrete, [140, 140, 136], .2, 0, .2); strip(w, N, .42, .42, 0, -1.5, L.p_concrete, [205, 204, 198], .2, 0, .4); strip(w, N, -.42, -.42, -1.5, 0, L.p_concrete, [205, 204, 198], .2, 0, .4); piers(w, N, 24, 1.5, .8, .8, 2.4, id, rails, false); return; }
    strip(w, N, -1.95, 1.95, 0, 0, L.s_track, [255, 255, 255], .2, 0, 1); strip(w, N, 1.95, -1.95, -1.4, -1.4, L.p_concrete, [140, 140, 136], .2, 0, .8);
    for (const s of [-1, 1]) for (let i = 1; i < w.n; i++) { const nx = (N[i * 2] + N[i * 2 - 2]) / 2, nz = (N[i * 2 + 1] + N[i * 2 - 1]) / 2, mx = (w.p[i * 2] + w.p[i * 2 - 2]) / 2 + nx * 2.9 * s, mz = (w.p[i * 2 + 1] + w.p[i * 2 - 1]) / 2 + nz * 2.9 * s; if (rails.hit(mx, mz, (w.y[i] + w.y[i - 1]) / 2, id, .3)) continue; const one = { ...w, n: 2, p: w.p.subarray(i * 2 - 2, i * 2 + 2), y: w.y.subarray(i - 1, i + 1) }, NN = N.subarray(i * 2 - 2, i * 2 + 2), o = 3 * s, q = 2.8 * s, C = [206, 204, 196]; if (s > 0) { strip(one, NN, 1.95, q, -.1, -.1, L.p_concrete, C, .2, 0, .2); strip(one, NN, o, o, 1.2, -1.4, L.p_concrete, C, .2, 0, .5); strip(one, NN, q, q, -.1, 1.2, L.p_concrete, C, .2, 0, .3); strip(one, NN, q, o, 1.2, 1.2, L.p_concrete, C, .2, 0, .1); strip(one, NN, o, 1.95, -1.4, -1.4, L.p_concrete, [140, 140, 136], .2, 0, .2); } else { strip(one, NN, q, -1.95, -.1, -.1, L.p_concrete, C, .2, 0, .2); strip(one, NN, o, o, -1.4, 1.2, L.p_concrete, C, .2, 0, .5); strip(one, NN, q, q, 1.2, -.1, L.p_concrete, C, .2, 0, .3); strip(one, NN, o, q, 1.2, 1.2, L.p_concrete, C, .2, 0, .1); strip(one, NN, -1.95, o, -1.4, -1.4, L.p_concrete, [140, 140, 136], .2, 0, .2); } }
    piers(w, N, 11, 1.4, .55, .55, 2, id, rails, false);
  }
  function flat(w) { const r = resample(w, 8), N = normals(r.p, r.n); r.y = new Float32Array(r.n); for (let i = 0; i < r.n; i++) r.y[i] = Math.max(ground(H, r.p[i * 2] - N[i * 2] * 1.7, r.p[i * 2 + 1] - N[i * 2 + 1] * 1.7), ground(H, r.p[i * 2] + N[i * 2] * 1.7, r.p[i * 2 + 1] + N[i * 2 + 1] * 1.7), ground(H, r.p[i * 2], r.p[i * 2 + 1])) + (w.c === 24 ? .04 : .22); M.p = [255, 0, 0, 0]; strip(r, N, -1.7, 1.7, 0, 0, L.s_track, w.c === 24 ? [150, 150, 150] : [255, 255, 255], .2, 0, 1); if (w.c !== 24) { strip(r, N, 1.7, 2.3, 0, -.5, L.s_ballast, [235, 235, 235], .4, 0, .3); strip(r, N, -2.3, -1.7, -.5, 0, L.s_ballast, [235, 235, 235], .4, 0, .3); } }
  function platform(p) { const r = p.L[0]; if (r.length < 6) return; let y = p.y; if (y === null) { y = -1e9; for (let i = 0; i < r.length; i += 2) y = Math.max(y, ground(H, r[i], r[i + 1])); y += 1.15; } else y += 1.05; T.platY = T.platY || []; M.p = [255, 0, 0, 0]; M.layer = L.s_plaza; M.c = [226, 224, 218]; try { M.cap(p.L, y, .25); } catch { return; } for (const q of p.L) { const n = q.length / 2; let A = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; A += q[i * 2] * q[j * 2 + 1] - q[j * 2] * q[i * 2 + 1]; } for (let i = 0; i < n; i++) { let a = i, b = (i + 1) % n; if ((A > 0) !== (q === p.L[0])) { const t = a; a = b; b = t; } M.layer = L.p_concrete; M.c = [180, 178, 170]; M.face([q[b * 2], y - 1.3, q[b * 2 + 1]], [q[a * 2], y - 1.3, q[a * 2 + 1]], [q[a * 2], y, q[a * 2 + 1]], [q[b * 2], y, q[b * 2 + 1]], 0, 0, 1, .3); } } }
  function quay(r) { // vertical bank from the land surface to below the water
    const n = r.length / 2, wl = (x, z) => { const i = Math.min(9, Math.max(0, x / 100 | 0)), j = Math.min(9, Math.max(0, -z / 100 | 0)); return T.WL[j * 11 + i]; }; M.p = [255, 0, 0, 0]; M.layer = L.p_stone;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, x = r[i * 2], z = r[i * 2 + 1], X = r[j * 2], Z = r[j * 2 + 1], l = Math.hypot(X - x, Z - z); if (l < .3 || (x === X && (x <= .05 || x >= 999.9)) || (z === Z && (z >= -.05 || z <= -999.9))) continue; const k = Math.max(1, Math.ceil(l / 12)); for (let q = 0; q < k; q++) { const a = q / k, b = (q + 1) / k, xa = x + (X - x) * a, za = z + (Z - z) * a, xb = x + (X - x) * b, zb = z + (Z - z) * b, ga = ground(H, xa, za) + .12, gb = ground(H, xb, zb) + .12, w = wl((xa + xb) / 2, (za + zb) / 2) - 2; if (ga - w > 40) continue; M.c = [176, 174, 164]; const h = (ga - w) / 5, s = M.n; M.face([xa, w, za], [xb, w, zb], [xb, gb, zb], [xa, ga, za], 0, 0, l / k / 5, h); M.face([xb, w, zb], [xa, w, za], [xa, ga, za], [xb, gb, zb], 0, 0, l / k / 5, h); } }
  }
  function power(l) { const g0 = ground(H, l.x0, l.z0), g1 = ground(H, l.x1, l.z1), h = l.h || 32, L2 = Math.hypot(l.x1 - l.x0, l.z1 - l.z0) || 1, nx = -(l.z1 - l.z0) / L2, nz = (l.x1 - l.x0) / L2; if (L2 < 20) return; M.layer = L.p_metal; M.c = [70, 72, 74]; M.p = [255, 0, 0, 0]; for (const [o, f] of [[-5, .96], [5, .96], [-6, .82], [6, .82], [-5, .68], [5, .68]]) { let P = null; for (let i = 0; i <= 6; i++) { const t = i / 6, s = 4 * t * (1 - t) * Math.min(8, L2 * .025), q = [l.x0 + (l.x1 - l.x0) * t + nx * o, g0 + (g1 - g0) * t + h * f - s, l.z0 + (l.z1 - l.z0) * t + nz * o]; if (P) M.tube(P, q, .05, 2); P = q; } } }
}
export function water(T) { // level surface per tile, drawn only where the ground mask is open
  if (!T.WL) return null; const a = new Float32Array(121 * 3); for (let j = 0; j < 11; j++) for (let i = 0; i < 11; i++) a.set([i * 100, T.WL[j * 11 + i] - T.y0, -j * 100], (j * 11 + i) * 3); return a.buffer;
}
// transmission towers, lattice drawn as four legs with cross bracing
export function pylon(M, x, y, z, h, a) { M.layer = L.p_metal; M.c = [168, 172, 174]; M.p = [255, 0, 0, 0]; const c = Math.cos(a), s = Math.sin(a), P = (u, v, t) => { const w = 3.6 * (1 - t) + .6; return [x + (u * c - v * s) * w, y + h * t, z + (u * s + v * c) * w]; }; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) M.tube(P(u, v, 0), P(u, v, 1), .14, 3); for (let k = 0; k < 6; k++) { const t = 1 - Math.pow(1 - k / 6, 1), T1 = (k + 1) / 6; const Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < 4; i++) { const [a0, b0] = Q[i], [a1, b1] = Q[(i + 1) % 4]; M.tube(P(a0, b0, t), P(a1, b1, T1), .08, 2); M.tube(P(a1, b1, t), P(a0, b0, T1), .08, 2); } } for (const [t, w] of [[.96, 5], [.82, 6], [.68, 5]]) M.tube([x - s * w, y + h * t, z + c * w], [x + s * w, y + h * t, z - c * w], .16, 3); }
