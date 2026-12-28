// Buildings. mid(): textured shells and roofs for a whole tile. detail(): real openings, stoops, cornices,
// fire escapes and shopfronts for one 128 m cell. Both read the same surveyed walls and the same storey layout.
import { L } from '../layers.js';
import { QB, rnd, hash, mul, mix } from '../qb.js';
import { shopClutter } from '../kit.js';
import { layout, specOf, era, bayed, bayAt, bayPts } from './spec.js';
import { hbox, hsteps, hflight, hladder } from './hard.js';
import { Atlas, storefronts } from './shop.js';
import { putOut } from './out.js';
import { Decals } from './decal.js';
import { covered, matched, matchedRoof } from './match.js';
import earcut from '../../vendor/earcut.js';
const c565 = c => [(c >> 11) * 8.2, (c >> 5 & 63) * 4.05, (c & 31) * 8.2];
const W3 = [255, 255, 255], IRON = [34, 35, 37], STONE = [206, 197, 180], CONC = [172, 168, 160], WOOD = [118, 90, 64];
const TRIM = [[62, 44, 36], [38, 38, 40], [52, 70, 58], [226, 220, 206], [96, 58, 44], [88, 92, 92], [120, 96, 70], [180, 170, 150]];
const DOORC = [[74, 42, 30], [34, 34, 36], [92, 30, 28], [36, 58, 48], [110, 70, 40], [38, 52, 78], [214, 208, 196]];
const LK = d => d.v_x ? d.v_x.length : 0;

// Surveyed bow fronts come as a dozen 40 cm slivers, too narrow for a window each. Redraw such a run as a few faces about 1.4 m wide.
function bow(P) {
  if (P.slo || P.n < 6) return; const n = P.n, L = k => { const m = (k + 1) % n; return Math.hypot(P.x[m] - P.x[k], P.y[m] - P.y[k]); }, S = P.c.map((c, k) => (c === 6 || c === 2) && L(k) < 1.3); let s0 = S.findIndex((s, k) => !s && S[(k + 1) % n]); if (s0 < 0) return; const drop = new Set();
  for (let q = 1; q <= n;) { const k = (s0 + q) % n; if (!S[k]) { q++; continue; } let r = 0, t = 0; while (r < n && S[(k + r) % n]) t += L((k + r++) % n); if (r >= 3 && t > 1.9) { const g = Math.min(6, Math.max(2, Math.floor(t / 1.38))); let a = 0, nxt = 1; for (let i = 1; i < r; i++) { a += L((k + i - 1) % n); const rest = L((k + i) % n) / 2; if (nxt < g && a + rest >= nxt * t / g) nxt++; else drop.add((k + i) % n); } } q += r; }
  if (!drop.size || n - drop.size < 3) return; P.vi = []; const N = { x: [], y: [], c: [], b: [], zt: [] }; for (let k = 0; k < n; k++) if (!drop.has(k)) { P.vi.push(P.v0 + k); for (const f in N) N[f].push(P[f][k]); } Object.assign(P, N); P.n = N.x.length;
}
export function walls(T) {                            // expand the column store into per-building records (cached on the tile)
  if (T.B) return T.B; const d = T.d, nB = d.b_np ? d.b_np.length : 0, B = []; let p = 0, v = 0, vb = 0, vz = 0;
  for (let b = 0; b < nB; b++) {
    const o = { id: b, a: d.b_a[b], f: d.b_f[b], g: d.b_g[b], c: [d.b_c[b], d.b_c[nB + b], d.b_c[2 * nB + b]], y: d.b_y[b] / 10, s: d.b_s[b], z: d.b_z[b] / 50, st: d.b_st[b], yr: d.b_yr[b] + 1800, v: 0, P: [], cx: 0, cy: 0, top: 0 }; let n = 0;
    for (let q = 0; q < d.b_np[b]; q++, p++) {
      const g = d.p_g[p], P = { slo: g & 1, main: g & 2, z: d.p_z[p] / 50, col: c565(d.p_c[p]), n: d.p_n[p], v0: v, x: [], y: [], c: [], b: [], zt: [] };
      for (let k = 0; k < P.n; k++, v++) { const c = d.v_c[v]; P.x.push(d.v_x[v] / 100); P.y.push(d.v_y[v] / 100); P.c.push(c); P.b.push(c === 1 || c === 5 ? d.v_b[vb++] / 50 : 0); P.zt.push(g & 1 ? d.v_z[vz++] / 50 : P.z); o.cx += P.x[k]; o.cy += P.y[k]; n++; }
      bow(P); o.P.push(P); o.top = Math.max(o.top, P.z);
    }
    if (o.P.length > 1) seams(o); o.cx /= n; o.cy /= n; o.v = era(o); o.m = T.match && d.b_bin && T.match[d.b_bin[b]] || null; if (o.m && o.m.c) o.c = o.m.c; const sb = T.street && T.street.bld && d.b_bin && T.street.bld[d.b_bin[b]]; if (sb) { o.u = sb; if (sb.c) o.c = sb.c; if (sb.g !== undefined) o.g = sb.g ? o.g | sb.g : o.g & ~9; if (sb.f) o.f = sb.f; } B.push(o);
  }
  return T.B = B;
}
export const quadOf = b => (b.cx < 0 ? 0 : 1) | (b.cy < 0 ? 0 : 2);
const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.n - 1; i < P.n; j = i++) if ((P.y[i] > y) !== (P.y[j] > y) && x < (P.x[j] - P.x[i]) * (y - P.y[i]) / (P.y[j] - P.y[i]) + P.x[i]) c = !c; return c; };
// two halves of one roof meet along a ridge: the wall between them is inside the attic, so it is not built
function seams(o) {
  const m = new Map(); o.P.forEach(P => { for (let k = 0; k < P.n; k++) if (P.c[k] === 5) { const j = (k + 1) % P.n; m.set(`${P.x[k]},${P.y[k]},${P.x[j]},${P.y[j]}`, [P, k, j]); } });
  for (const [P, k, j] of m.values()) { const q = m.get(`${P.x[j]},${P.y[j]},${P.x[k]},${P.y[k]}`); if (q && q[0] !== P && P.zt[k] - q[0].zt[q[2]] < .06 && P.zt[j] - q[0].zt[q[1]] < .06) P.gone = (P.gone || new Set()).add(k); }
  for (const P of o.P) if (P.gone) for (const k of P.gone) P.c[k] = 0;
}
export function edge(T, b, P, k) {                           // geometry of the wall leaving vertex k, or null if buried
  const c = P.c[k]; if (c === 0) return null; const m = (k + 1) % P.n, ax = P.x[k], ay = P.y[k], bx = P.x[m], by = P.y[m], l = Math.hypot(bx - ax, by - ay); if (l < .08) return null;
  const ux = (bx - ax) / l, uy = (by - ay) / l, nx = uy, ny = -ux, H = (x, y) => T.h(x + 128, y + 128);
  let gz, lo; if (c === 1 || c === 5) { gz = lo = b.z + P.b[k]; } else { const f = c === 6 || c === 2; gz = H((ax + bx) / 2 + nx * 1.2, (ay + by) / 2 + ny * 1.2) + .15; lo = Math.min(H(ax, ay), H(bx, by), gz) - .25; if (!f) gz = Math.max(gz, b.z); }
  return { c, ax, ay, bx, by, ux, uy, nx, ny, l, gz, lo, za: b.z + P.zt[k], zb: b.z + P.zt[m], v: P.vi ? P.vi[k] : P.v0 + k };
}
const wallMat = (b, c, sp) => b.u && b.u.m && (c === 6 || c === 2) ? [L[b.u.m], b.u.m === 'stone' ? 2.6 : b.u.m === 'stucco' ? 4 : b.u.m === 'plain' ? 3 : 1.63, b.c] : b.a === 3 && (c === 1 || c === 4) ? [L.stucco, 4, mix(b.c, [198, 194, 184], .55)] : c === 1 || c === 4 || (c === 3 && b.a <= 4 && b.a !== 3) ? [L.brick2, 1.63, mix(b.a === 0 || b.a === 2 ? [142, 92, 74] : b.c, [150, 132, 118], .3)] : c === 5 && b.a <= 5 ? [L.brick2, 1.63, mix(b.c, [140, 126, 116], .35)] : [sp.m, sp.mm, b.c];
const plain = (Q, e, z0, z1, m, ao = 1, ao1 = 1) => { if (z1 - z0 < .02) return; const u = e.l / m[1], v = z0 / m[1] % 1; Q.wall(e.ax, e.ay, e.bx, e.by, z0, z1, m[0], m[2], 0, v, u, v + (z1 - z0) / m[1], ao, ao1); };
function slopeCap(Q, e, zt, m) {                      // wall above the last full storey under a pitched roof
  const hi = Math.max(e.za, e.zb); if (hi - zt < .05) return; const u = e.l / m[1], k = m[1];
  Q.quad(e.ax, e.ay, zt, e.bx, e.by, zt, e.bx, e.by, Math.max(e.zb, zt), e.ax, e.ay, Math.max(e.za, zt), m[0], m[2], 0, 0, u, (hi - zt) / k); const o = (Q.n - 1) * 40; Q.s[o + 27] = (Math.max(e.zb, zt) - zt) / k * 256; Q.s[o + 37] = (Math.max(e.za, zt) - zt) / k * 256;
}
export function mid(T, only = -1) {
  const Q = new QB(6000), C = new QB(256), B = walls(T), ext = []; Q.hd = []; Q.z0 = C.z0 = Math.round(T.h(128, 128)) + 60;
  for (const b of B) {
    if (only >= 0 && b.id !== only) continue; Q.bid = b.id; const qd = quadOf(b), sp = specOf(b), store = b.g & 1; let fd = 0;
    for (const P of b.P) {
      if (b.m && b.m.k && b.m.k.includes(b.P.indexOf(P))) continue; Q.flag = qd | 4;
      for (let k = 0; k < P.n; k++) {
        const e = edge(T, b, P, k); if (!e || b.m && covered(T, b.m, e)) continue; const m = wallMat(b, e.c, sp), top = Math.min(e.za, e.zb), H = top - e.gz, f = e.c === 6 || e.c === 2;
        if (H < 2 || e.l < (f ? .95 : 1.3) || e.c === 1 || e.c === 5 && H < 3) { plain(Q, e, e.lo, top, m, .8); slopeCap(Q, e, top, m); continue; }
        const y = layout(b.a, H, b.f, store && f, b.y, sp), nb = Math.max(1, Math.round(e.l / sp.b)), bay = e.c === 6 && !fd && e.l > 3.2 && bayed(b) ? bayAt(b, e.l, nb) : null; if (e.c === 6 && e.l > 3.2) fd = 1; if (e.gz > e.lo + .02) plain(Q, e, e.lo, e.gz, m, .7);
        const cell = f ? sp.c : e.c === 4 ? (b.f > 2 && b.a !== 12 && b.a !== 3 ? sp.sc : L.f_blank) : sp.sc, gc = store && (e.c === 6 || b.g & 8) && f ? L.f_store : f ? sp.g : cell, z1 = e.gz + y.g, z2 = z1 + y.n * y.fh, col = f || e.c === 3 && b.a > 4 ? b.c : m[2];
        if (bay) { for (const E of faces(e, bay)) { Q.wall(E.ax, E.ay, E.bx, E.by, e.gz, z1, gc, col, 0, 0, E.n, 1, .8, 1); if (y.n) Q.wall(E.ax, E.ay, E.bx, E.by, z1, z2, cell, col, 0, 0, E.n, y.n); plain(Q, E, z2, top, m); if (E.b) plain(Q, E, e.lo, e.gz, m, .7); if (sp.k && !P.slo) cornice(Q, E, top, b, Math.min(2, sp.k), 0); } bayCap(Q, e, bay, top, b); continue; }
        Q.wall(e.ax, e.ay, e.bx, e.by, e.gz, z1, gc, gc === L.f_store ? mix(b.c, [150, 60 + (b.s & 63), 50 + (b.s >>> 6 & 63)], .6) : col, 0, 0, gc === L.f_store ? Math.max(1, Math.round(e.l / 5)) : nb, 1, .8, 1);
        if (y.n) Q.wall(e.ax, e.ay, e.bx, e.by, z1, z2, cell, col, 0, 0, nb, y.n);
        plain(Q, e, z2, top, m); slopeCap(Q, e, top, m);
        if (e.c === 6 && !P.slo) { if (brickTop(b)) parapet(Q, e, top, b, 0); else if (sp.k && sp.k < 3) cornice(Q, wrap(e), top, b, sp.k, 0); }
      }
      Q.flag = qd; if (b.m && b.m.r) continue; roof(Q, P, b); if (P.main && !P.slo) rooftop(Q, C, T, b, P, qd);
    }
    if (b.m) { matched(Q, C, T, b, 0, qd); Q.flag = qd; if (b.m.r) matchedRoof(Q, b); }
  }
  return [Q, C];
}
function roof(Q, P, b) {
  const n = P.n, slo = P.slo, lay = slo ? L.shingle : L.tar, s = slo ? 2.6 : 9, col = slo ? mix(P.col, [120, 116, 112], .35) : mul(P.col, 1.12), Z = k => b.z + P.zt[k];
  const uv = k => [P.x[k] / s, P.y[k] / s], q = (a, c, e, d) => { Q.quad(P.x[a], P.y[a], Z(a), P.x[c], P.y[c], Z(c), P.x[e], P.y[e], Z(e), P.x[d], P.y[d], Z(d), lay, col); const o = (Q.n - 1) * 40;[a, c, e, d].forEach((k, i) => { const t = uv(k); Q.s[o + i * 10 + 6] = t[0] * 256; Q.s[o + i * 10 + 7] = t[1] * 256; }); };
  if (n === 4) { const X = (a, b_, c) => (P.x[b_] - P.x[a]) * (P.y[c] - P.y[a]) - (P.y[b_] - P.y[a]) * (P.x[c] - P.x[a]); if (X(0, 1, 2) > 0 && X(1, 2, 3) > 0 && X(2, 3, 0) > 0 && X(3, 0, 1) > 0) return q(0, 1, 2, 3); }
  const f = []; for (let k = 0; k < n; k++) f.push(P.x[k], P.y[k]); const t = earcut(f); for (let k = 0; k < t.length; k += 3) { let [a, c, e] = [t[k], t[k + 1], t[k + 2]]; if ((P.x[c] - P.x[a]) * (P.y[e] - P.y[a]) - (P.y[c] - P.y[a]) * (P.x[e] - P.x[a]) < 0) [c, e] = [e, c]; q(a, c, e, e); }
}
function rooftop(Q, C, T, b, P, qd) {                 // the clutter every Brooklyn roof carries
  const r = k => rnd(b.s + k * 101, b.st), z = b.z + P.z; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let k = 0; k < P.n; k++) { x0 = Math.min(x0, P.x[k]); x1 = Math.max(x1, P.x[k]); y0 = Math.min(y0, P.y[k]); y1 = Math.max(y1, P.y[k]); }
  let e = 0, L0 = 0; for (let k = 0; k < P.n; k++) { const m = (k + 1) % P.n, l = Math.hypot(P.x[m] - P.x[k], P.y[m] - P.y[k]); if (l > L0) { L0 = l; e = k; } } const m = (e + 1) % P.n, ux = (P.x[m] - P.x[e]) / L0, uy = (P.y[m] - P.y[e]) / L0, area = (x1 - x0) * (y1 - y0);
  const at = (i, w, d) => { for (let t = 0; t < 6; t++) { const x = x0 + (x1 - x0) * (.18 + .64 * r(i * 9 + t)), y = y0 + (y1 - y0) * (.18 + .64 * r(i * 9 + t + 50)); if ([[0, 0], [w, d], [-w, d], [w, -d], [-w, -d]].every(([a, c]) => inside(P, x + ux * a - uy * c, y + uy * a + ux * c))) return [x, y]; } return null; };
  const bx = (p, w, d, h, lay, col, sc = .6) => { Q.box(p[0], p[1], ux, uy, -uy, ux, -w, w, -d, d, z, z + h, lay, col, 47, sc); hbox(Q, 0, [p[0], p[1], ux, uy, -uy, ux], -w, w, -d, d, z, z + h); };
  if (area > 28 && b.P.length === 1 && b.f > 1 && b.a !== 8 && b.a !== 16 && b.a !== 11) { const p = at(1, 1.2, 1.5); if (p) { bx(p, 1.0, 1.4, 2.3, L.brick2, mix(b.c, [130, 116, 106], .4)); } }
  if (b.a <= 6 || b.a === 9 || b.a === 10) { const n = 1 + (r(3) * 2 | 0); for (let k = 0; k < n; k++) { const p = at(2 + k, .4, .3); if (p) bx(p, .35, .28, 1.1 + r(k + 5) * .7, L.brick2, [146, 92, 74]); } }
  if (area > 130 && b.a !== 8) { const n = Math.min(9, area / 260 | 0) + 1; for (let k = 0; k < n; k++) { const p = at(12 + k, 1.4, 1.1); if (p) bx(p, .7 + r(k + 60) * .9, .6 + r(k + 70) * .6, .9 + r(k + 80) * .9, L.ac, [196, 196, 192], .5); } }
  if (area > 700 && (b.a === 14 || b.a === 15 || b.a === 17)) for (let k = 0; k < 4; k++) { const p = at(30 + k, 2.6, 1.6); if (p) bx(p, 2.4, 1.2, .8, L.win_loft, W3, .5); }
  if (b.f >= 6 && area > 150 && [4, 5, 14, 15, 19, 17].includes(b.a) && r(40) < (b.a === 14 ? .75 : .5)) { const p = at(41, 2.4, 2.4); if (p) waterTower(Q, C, p[0], p[1], z, 1.75 + r(42) * .5, 3.4 + r(43) * .9, 2.6 + r(44) * 2.4); }
}
export function waterTower(Q, C, x, y, z, r, h, s) {
  for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) Q.bar(x + a * r * .8, y + b * r * .8, z, x + a * r * .72, y + b * r * .72, z + s, .09, L.plain, IRON);
  for (const [a, b, c, d] of [[1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1], [1, -1, 1, 1]]) Q.bar(x + a * r * .8, y + b * r * .8, z + .2, x + c * r * .74, y + d * r * .74, z + s - .2, .04, L.plain, IRON, 5);
  Q.box(x, y, 1, 0, 0, 1, -r, r, -r, r, z + s - .2, z + s, L.plank, [90, 80, 70], 63); Q.cyl(x, y, z + s, z + s + h, r, r * .96, 12, L.plank, [128, 100, 76], false, 1.5, h / 2); for (const t of [.15, .4, .65, .9]) Q.cyl(x, y, z + s + h * t, z + s + h * t + .06, r * 1.012, r * 1.01, 12, L.plain, [60, 56, 54], false); Q.cyl(x, y, z + s + h, z + s + h + r * .62, r * 1.08, .02, 12, L.shingle, [120, 112, 104], false, 4, 1);
}
// a wall cut into the flat parts and the three faces of its projecting bay; n = windows across each face
function part(e, ax, ay, bx, by, n, b) { const l = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l; return { ...e, ax, ay, bx, by, ux, uy, nx: uy, ny: -ux, l, O: [ax, ay, ux, uy, uy, -ux], n, b }; }
function faces(e, bay) {
  const [i0, i1, u0, u1, nb] = bay, D = bayPts(u0, u1).map(([u, d]) => P2(e, u, d)), F = [], A = [e.ax, e.ay], Z = [e.bx, e.by];
  if (u0 > .05) F.push(part(e, ...A, ...D[0], i0, 0)); for (let k = 0; k < 3; k++) F.push(part(e, ...D[k], ...D[k + 1], 1, k + 1)); if (e.l - u1 > .05) F.push(part(e, ...D[3], ...Z, nb - i1, 0)); return F;
}
const wrap = e => e.l < 2.2 ? part(e, ...P2(e, -.16, 0), ...P2(e, e.l + .16, 0), 1, 0) : e;             // cornices of narrow faces run on past the corner so the pieces meet
function bayCap(Q, e, bay, top, b) { const [a, c, d, f] = bayPts(bay[2], bay[3]).map(([u, q]) => P2(e, u, q)), z = top - .02; Q.quad(...a, z, ...c, z, ...d, z, ...f, z, L.tar, [150, 146, 140]); }
// brick fronts of the 1920s and 30s end in a parapet, stepped up over the middle or the ends, with cast-stone coping and inserts
const brickTop = b => b.v === 1 || b.v === 2 || b.a === 5 && b.yr >= 1916 && b.s % 10 < 8, CAST = [208, 201, 186];
function dia(Q, e, u, z, r, c, sq) { const p = (a, h) => [...P2(e, u + a, .022), z + h]; sq ? Q.quad(...p(-r, -r), ...p(r, -r), ...p(r, r), ...p(-r, r), L.plain, c, 0, 0, .3, .3) : Q.quad(...p(0, -r), ...p(r, 0), ...p(0, r), ...p(-r, 0), L.plain, c, 0, 0, .3, .3); }
// steep pointed gables with stone edges and strips of tile between them, along the parapet of the Tudor-style corner blocks
function gables(Q, e, top, b, m) {
  const O = e.O, l = e.l, n = Math.max(1, Math.round((l - 3) / (b.u.gab === 1 ? 6.4 : 8.6))), w = 1.3, h = 1.85, T_ = [92, 108, 100]; if (l < 3.2) return; const F = (u, d, z) => [e.ax + e.ux * u + e.nx * d, e.ay + e.uy * u + e.ny * d, z], X = []; if (b.u.gab === 3) { if (l > 14) X.push(l / 2); } else for (let k = 0; k <= n; k++) if (n < 3 || e.c === 6 || k === 0 || k === n) X.push(1.6 + (l - 3.2) * k / n);
  for (const u of X) { const a = F(u - w, .03, top), c = F(u + w, .03, top), p = F(u, .03, top + h), a2 = F(u - w, -.27, top), c2 = F(u + w, -.27, top), p2 = F(u, -.27, top + h), r = 1.6; Q.tri(...a, ...c, ...p, m[0], b.c, [0, 0, 2 * w / r, 0, w / r, h / r]); Q.tri(...c2, ...a2, ...p2, m[0], mul(b.c, .8), [0, 0, 2 * w / r, 0, w / r, h / r]); for (const [f, g, f2, g2] of [[a, p, a2, p2], [p, c, p2, c2]]) { Q.quad(...f, ...g, ...g2, ...f2, L.plain, CAST); Q.bar(f[0], f[1], f[2], g[0], g[1], g[2], .06, L.plain, CAST); } Q.box(...O, u - .12, u + .12, -.24, .10, top + h - .06, top + h + .22, L.plain, CAST, 63, .5); }
  for (let k = 0; k < X.length - 1; k++) { const u0 = X[k] + w, u1 = X[k + 1] - w; if (u1 - u0 < .4) continue; Q.quad(...F(u0, .16, top - .1), ...F(u1, .16, top - .1), ...F(u1, -.22, top + .62), ...F(u0, -.22, top + .62), L.shingle, T_, 0, 0, (u1 - u0) / 2, .4); Q.quad(...F(u1, -.24, top - .1), ...F(u0, -.24, top - .1), ...F(u0, -.22, top + .62), ...F(u1, -.22, top + .62), L.plain, mul(T_, .6)); }
}
function parapet(Q, e, top, b, det) {
  const O = e.O || [e.ax, e.ay, e.ux, e.uy, e.nx, e.ny], l = e.l, t = b.s % 4, lay = b.a === 5 ? L.brick : L.brick3, reps = Math.max(1, Math.round(l / 9)), w = l / reps, pc = []; if (l < 2.6) { Q.box(...O, 0, l, -.3, .05, top, top + .1, L.plain, CAST, det ? 47 : 9, .5); return; }
  for (let k = 0; k < reps; k++) { const a = k * w; if (t === 0) pc.push([a, a + w * .3, 0], [a + w * .3, a + w * .7, .5], [a + w * .7, a + w, 0]); else if (t === 1) pc.push([a, a + .62, .42], [a + .62, a + w * .36, 0], [a + w * .36, a + w * .64, .42], [a + w * .64, a + w - .62, 0], [a + w - .62, a + w, .42]); else if (t === 2) pc.push([a, a + w * .22, 0], [a + w * .22, a + w * .34, .28], [a + w * .34, a + w * .66, .62], [a + w * .66, a + w * .78, .28], [a + w * .78, a + w, 0]); else pc.push([a, a + .5, .3], [a + .5, a + w - .5, 0], [a + w - .5, a + w, .3]); }
  for (const [a, c, h] of pc) { if (c - a < .05) continue; if (h) Q.box(...O, a, c, -.3, 0, top, top + h, lay, b.c, det ? 39 : 1, .61); Q.box(...O, a, c, -.33, .05, top + h, top + h + .1, L.plain, CAST, det ? 47 : 9, .5); }
  if (!det) return; const dk = mul(b.c, .7), y0 = top - .74, y1 = top - .24; for (let k = 0; k < reps; k++) {                                 // recessed panels, diamonds and squares set in the brick above the top windows
    const a = k * w; if (b.s >>> 4 & 1) { for (const [p, q] of [[.08, .3], [.36, .64], [.7, .92]]) { const u0 = a + w * p, u1 = a + w * q; for (const [s, f, g, h] of [[u0, u1, y0, y0 + .07], [u0, u1, y1 - .07, y1], [u0, u0 + .07, y0, y1], [u1 - .07, u1, y0, y1]]) Q.box(...O, s, f, 0, .018, g, h, L.plain, dk, 1, .5); dia(Q, e, (u0 + u1) / 2, (y0 + y1) / 2, .15, CAST, 0); } }
    else for (const p of [.14, .5, .86]) { dia(Q, e, a + w * p, (y0 + y1) / 2, p === .5 ? .24 : .15, CAST, b.s >>> 5 & 1 && p !== .5); }
    if (t === 0 || t === 2) dia(Q, e, a + w / 2, top + .22, .15, CAST, b.s >>> 6 & 1); }
}
function cornice(Q, e, top, b, k, det) {
  const c = b.a === 3 ? (b.s & 3 ? mul(mix(b.c, [236, 233, 224], .35), 1.02) : TRIM[(b.s >>> 3) % 8]) : b.a === 0 ? (b.s % 5 < 3 ? mul(b.c, .8) : TRIM[b.s % 8]) : TRIM[(b.s >>> 3) % 8], O = [e.ax, e.ay, e.ux, e.uy, e.nx, e.ny], big = k === 1, h = big ? .95 : .5, o = big ? .55 : .3;
  Q.box(...O, 0, e.l, 0, o, top - .22, top + .06, L.plain, c, det ? 31 : 9, .5); Q.box(...O, 0, e.l, 0, o * .6, top - .4, top - .22, L.plain, mul(c, .92), det ? 23 : 17, .5);
  if (!det) { Q.box(...O, 0, e.l, 0, .1, top - h, top - .4, L.plain, mul(c, .82), 1, .5); return; }
  Q.box(...O, 0, e.l, 0, .08, top - h, top - .4, L.plain, mul(c, .86), 23, .5); Q.box(...O, 0, e.l, 0, .16, top - h - .1, top - h, L.plain, c, 31, .5);
  if (big) { const n = Math.max(2, Math.round(e.l / (b.s & 1 ? .62 : .95))); for (let i = 0; i <= n; i++) { const u = .12 + (e.l - .24) * i / n; Q.box(...O, u - .09, u + .09, .08, .44, top - .78, top - .4, L.plain, mul(c, .96), 7, .5); Q.box(...O, u - .07, u + .07, .08, .24, top - .95, top - .78, L.plain, mul(c, .9), 23, .5); } }
  if (b.a === 4 && b.s % 3 === 0 && e.l > 5) { const u = e.l / 2; Q.box(...O, u - 1.2, u + 1.2, 0, .3, top + .06, top + .9, L.plain, c, 47, .5); Q.quad(e.ax + e.ux * (u - 1.3) + e.nx * .3, e.ay + e.uy * (u - 1.3) + e.ny * .3, top + .9, e.ax + e.ux * (u + 1.3) + e.nx * .3, e.ay + e.uy * (u + 1.3) + e.ny * .3, top + .9, e.ax + e.ux * u + e.nx * .3, e.ay + e.uy * u + e.ny * .3, top + 1.5, e.ax + e.ux * u + e.nx * .3, e.ay + e.uy * u + e.ny * .3, top + 1.5, L.plain, c); }
}

// ---------------------------------------------------------------- close-up
const GENERIC = [['DELI GROCERY', 1], ['NAILS & SPA', 6], ['LAUNDROMAT', 5], ['BARBER SHOP', 6], ['99¢ & UP', 7], ['PIZZA', 15], ['PHARMACY', 3], ['WINE & LIQUOR', 9], ['CLEANERS', 5], ['HARDWARE', 12], ['COFFEE', 10], ['UNISEX SALON', 6], ['TAX SERVICE', 4], ['REAL ESTATE', 4], ['BAKERY', 10], ['CELL PHONES', 8], ['FISH MARKET', 2], ['FOR RENT', 0], ['FOR RENT', 0], ['GROCERY', 2]];
const SIGNC = [[[40, 42, 46], [236, 234, 228]], [[206, 44, 36], [255, 230, 90]], [[24, 110, 60], [255, 255, 255]], [[30, 84, 160], [255, 255, 255]], [[24, 52, 96], [240, 240, 236]], [[236, 236, 230], [30, 90, 170]], [[196, 60, 120], [255, 255, 255]], [[60, 40, 60], [240, 220, 190]], [[240, 200, 40], [180, 24, 24]], [[110, 24, 36], [246, 236, 210]], [[58, 40, 30], [240, 224, 196]], [[26, 28, 30], [214, 180, 90]], [[214, 80, 28], [255, 255, 255]], [[36, 60, 110], [250, 210, 60]], [[238, 240, 240], [20, 110, 130]], [[190, 36, 30], [255, 255, 255]], [[160, 24, 28], [250, 214, 80]], [[20, 120, 84], [250, 226, 90]], [[46, 32, 30], [236, 214, 170]]];
const up = t => t.replace(/\s+/g, ' ').trim().toUpperCase();

let HM = null;                                        // front doors of the tile being built, for geom/home.js
export function detail(T, qd, names, only = -1) {
  const Q = new QB(16000), C = new QB(4000), G = new QB(256), A = T.street ? new Atlas(2048, 1792) : new Atlas(), d = T.d; Q.hd = []; Q.z0 = C.z0 = G.z0 = Math.round(T.h(128, 128)) + 60; const D = Q.D = new Decals(Q.z0); Q.S = []; HM = T.street ? [] : null;
  const st = new Map(); if (d.s_b) { const nm = new TextDecoder().decode(d.s_n).split('\n'); for (let k = 0; k < d.s_b.length; k++) { const v = d.s_v[k]; if (!st.has(v)) st.set(v, []); st.get(v).push([d.s_t[k] / 100, d.s_k[k], nm[k]]); } }
  for (const b of walls(T)) { if (only >= 0 ? b.id !== only : quadOf(b) !== qd) continue; building(Q, C, G, A, T, b, st, names); }
  const H = HM; HM = null; return { Q, C, G, A, D, S: Q.S, qd, H };
}
function building(Q, C, G, A, T, b, st, names) {
  Q.bid = b.id; const sp = specOf(b), store = b.g & 1, r = k => rnd(b.s * 7 + k, b.id + b.s), side = hash(b.st, 5) & 1; let fdone = 0;
  for (const P of b.P) for (let k = 0; k < P.n; k++) {
    if (b.m && b.m.k && b.m.k.includes(b.P.indexOf(P))) break; const e = edge(T, b, P, k); if (!e || b.m && covered(T, b.m, e)) continue; const m = [...wallMat(b, e.c, sp), b.yr < 1950 && b.a !== 3 && b.a !== 8 ? .35 + (b.s >>> 9 & 3) * .1 : 0], top = Math.min(e.za, e.zb), H = top - e.gz, f = e.c === 6 || e.c === 2; e.O = [e.ax, e.ay, e.ux, e.uy, e.nx, e.ny];
    if (H < 2 || e.l < (f ? .95 : 1.3) || e.c === 1 || e.c === 5 && H < 3) { plain(Q, e, e.lo, top, m, .75); slopeCap(Q, e, top, m); if (!P.slo && H > .8 && e.c !== 5) coping(Q, e, top, b); continue; }
    const front = e.c === 6, y = layout(b.a, H, b.f, store && f, b.y, sp), main = front && !fdone && e.l > 3.2, bay = main && bayed(b) ? bayAt(b, e.l, Math.max(1, Math.round(e.l / sp.b))) : null; plain(Q, e, e.lo, e.gz, m, .7);
    if (f || b.a > 4 && !(e.c === 4 && b.a === 12) && b.a !== 9 && b.a !== 10 && b.a !== 15 && b.a !== 20) facade(Q, C, G, A, T, b, sp, e, y, m, front, main, r, side, st, store, bay); else rear(Q, C, b, sp, e, y, m, r);
    if (front && e.l > 3.2) fdone = 1; slopeCap(Q, e, top, m);
    if (b.u && b.u.gab && f && !P.slo) gables(Q, e, top, b, m);
    if (b.u && b.u.gab && f && !P.slo) coping(Q, e, top, b); else if (front && !P.slo && brickTop(b)) parapet(Q, e, top, b, 1); else if (front && sp.k && sp.k < 3 && !P.slo) { if (bay) { bayCap(Q, e, bay, top, b); for (const E of faces(e, bay)) cornice(Q, E.b ? part(E, ...P2(E, E.b === 1 ? 0 : -.2, 0), ...P2(E, E.l + (E.b === 3 ? 0 : .2), 0), 1, 1) : E, top, b, sp.k, 1); } else cornice(Q, wrap(e), top, b, sp.k, 1); } else if (!P.slo) coping(Q, e, top, b); else if (e.c > 1) Q.box(...e.O, -.1, e.l + .1, 0, .34, top - .16, top + .04, L.plain, [226, 224, 218], 31, .5);
  }
  if (b.m) matched(Q, C, T, b, 1);
}
const coping = (Q, e, top, b) => Q.box(...e.O, -.04, e.l + .04, -.28, .06, top - .02, top + .1, L.concrete, b.a === 0 ? mul(b.c, 1.05) : CONC, 47, .5);
function rear(Q, C, b, sp, e, y, m, r) {              // yards and alleys: flush windows, rear fire escapes
  const top = Math.min(e.za, e.zb); plain(Q, e, e.gz, top, m, .7); if (e.c === 4 && (b.f < 3 || (b.s & 3) === 0)) return; const nb = Math.max(1, Math.round(e.l / (sp.b * (e.c === 4 ? 2 : 1.25)))), bw = e.l / nb, X = u => e.ax + e.ux * u + e.nx * .03, Y = u => e.ay + e.uy * u + e.ny * .03, k0 = hash(b.s, e.v);
  for (let f = 0; f <= y.n; f++) { const z0 = f ? e.gz + y.g + (f - 1) * y.fh : e.gz, h = Math.min(1.5, (f ? y.fh : y.g) * .55), s = z0 + (f ? y.fh : y.g) * .28; for (let i = 0; i < nb; i++) { const u = (i + .5) * bw, w = Math.min(.48, bw * .32); if (f === 0 && i === 0 && y.g > 2.2 && e.c !== 4) { Q.wall(X(u - .45), Y(u - .45), X(u + .45), Y(u + .45), z0, z0 + 2.05, L.door, DOORC[k0 % 7], 0, 0, 1, 1); continue; } Q.wall(X(u - w), Y(u - w), X(u + w), Y(u + w), s, s + h, sp.win[(k0 + i * 3 + f * 5) % sp.win.length], W3, k0 + i * 5 & 31, k0 + f * 7 + i & 31, (k0 + i * 5 & 31) + 1, (k0 + f * 7 + i & 31) + 1); Q.box(...e.O, u - w - .08, u + w + .08, 0, .09, s - .1, s, L.plain, CONC, 9, .5); if (hash(k0, i * 31 + f) % 100 < sp.ac * 60) acUnit(Q, e, u, s); } }
  if ((b.a === 4 || b.a === 5 || b.a === 3) && y.n >= 2 && e.c === 3 && e.l > 4) escape(Q, C, e, y, e.l * .5, 1.35, y.n);
}
const acUnit = (Q, e, u, z) => Q.box(...e.O, u - .31, u + .31, 0, .34, z, z + .4, L.ac, [204, 202, 194], 31, 1.6);
function lintel(Q, e, b, t, u0, u1, zh) {
  const c = b.a === 0 ? mul(b.c, .9) : STONE, O = e.O;
  if (t === 1) Q.box(...O, u0 - .12, u1 + .12, 0, .05, zh, zh + .24, L.plain, b.a === 14 ? mul(b.c, .9) : c, 25, .5);
  else if (t === 7) {                                 // a course of bricks on end, corner blocks, sometimes a keystone
    const a = u0 - .17, d = u1 + .17, h = .23, k = b.s >>> 3 & 3; Q.wall(...P2(e, a, .014), ...P2(e, d, .014), zh, zh + h, L.soldier, mul(b.c, k & 1 ? .84 : 1.04), 0, 0, (d - a) / 1.63, 1);
    if (k !== 3) for (const s of [a, d - .17]) Q.box(...O, s, s + .17, 0, .028, zh + .02, zh + h - .02, L.plain, CAST, 7, .5); if (k & 2) Q.box(...O, (u0 + u1) / 2 - .085, (u0 + u1) / 2 + .085, 0, .034, zh - .01, zh + h + .07, L.plain, CAST, 7, .5); }
  else if (t === 2) { const n = 5, w = (u1 - u0 + .24) / n, tc = b.s & 4 ? STONE : mul(b.c, .78); for (let i = 0; i < n; i++) { const a = -(1 - Math.abs((i + .5) / n * 2 - 1)) * -.14; Q.box(...O, u0 - .12 + i * w, u0 - .12 + (i + 1) * w, 0, i === 2 ? .1 : .055, zh + a - .02, zh + a + .28, L.plain, tc, i === 2 ? 31 : 25, .5); } }
  else if (t === 3) { Q.box(...O, u0 - .2, u1 + .2, 0, .2, zh + .2, zh + .32, L.plain, c, 31, .5); Q.box(...O, u0 - .12, u1 + .12, 0, .09, zh, zh + .2, L.plain, mul(c, .94), 7, .5); Q.box(...O, u0 - .13, u0, 0, .06, zh - 1.9, zh, L.plain, mul(c, .97), 7, .5); Q.box(...O, u1, u1 + .13, 0, .06, zh - 1.9, zh, L.plain, mul(c, .97), 7, .5); }
  else if (t === 4) { const w = mul(b.c, 1.06); Q.box(...O, u0 - .16, u1 + .16, 0, .1, zh, zh + .26, L.plain, w, 31, .5); Q.box(...O, u0 - .14, u0, 0, .06, zh - 1.8, zh, L.plain, w, 7, .5); Q.box(...O, u1, u1 + .14, 0, .06, zh - 1.8, zh, L.plain, w, 7, .5); }
  else if (t === 5) { const w = [240, 238, 230]; Q.box(...O, u0 - .1, u1 + .1, 0, .06, zh, zh + .14, L.plain, w, 25, .5); Q.box(...O, u0 - .1, u0, 0, .05, zh - 1.5, zh, L.plain, w, 7, .5); Q.box(...O, u1, u1 + .1, 0, .05, zh - 1.5, zh, L.plain, w, 7, .5); if (b.s % 3 === 0) for (const s of [u0 - .48, u1 + .1]) Q.box(...O, s, s + .38, 0, .05, zh - 1.5, zh, L.clap, TRIM[b.s % 6], 7, 2); }
  else if (t === 6) { const n = 6; for (let i = 0; i < n; i++) { const a = i / n * Math.PI, c2 = (i + 1) / n * Math.PI, R = (u1 - u0) / 2, m = (u0 + u1) / 2; Q.box(...O, Math.min(m - Math.cos(a) * R, m - Math.cos(c2) * R), Math.max(m - Math.cos(a) * R, m - Math.cos(c2) * R), 0, .1, zh + Math.min(Math.sin(a), Math.sin(c2)) * R * 1.1, zh + Math.max(Math.sin(a), Math.sin(c2)) * R * 1.1 + .2, L.plain, STONE, 25, .5); } }
}
// a storey: bands of wall around a row of openings [{u0,u1,z0,z1,pane,d,col,kind}]
function storey(Q, e, m, z0, z1, ops, ao = 1) {
  if (!ops.length) return void strip(Q, e, m, 0, e.l, z0, z1, ao); const lo = Math.min(...ops.map(o => o.z0)), hi = Math.max(...ops.map(o => o.z1)); let u = 0;
  // rain carries soot off the sills: on old brick the wall under each window is darker
  if (m[3] && lo - z0 > .5) { const zs = Math.max(z0 + .12, lo - 1), a1 = ao + (1 - ao) * (zs - z0) / (lo - z0); strip(Q, e, m, 0, e.l, z0, zs, ao, a1); for (const o of ops) { if (o.z0 - lo > .3) continue; const a = Math.max(u, o.u0 - .12), d = Math.min(e.l, o.u1 + .12); strip(Q, e, m, u, a, zs, lo, a1); strip(Q, e, m, a, d, zs, lo, a1, m[3]); u = d; } strip(Q, e, m, u, e.l, zs, lo, a1); u = 0; } else strip(Q, e, m, 0, e.l, z0, lo, ao);
  strip(Q, e, m, 0, e.l, hi, z1);
  for (const o of ops) {
    strip(Q, e, m, u, o.u0, lo, hi); strip(Q, e, m, o.u0, o.u1, lo, o.z0); strip(Q, e, m, o.u0, o.u1, o.z1, hi); u = o.u1; const D = o.d ?? .16, X = (a, q) => e.ax + e.ux * a - e.nx * q, Y = (a, q) => e.ay + e.uy * a - e.ny * q, rc = mul(m[2], .82);
    Q.quad(X(o.u0, 0), Y(o.u0, 0), o.z0, X(o.u0, D), Y(o.u0, D), o.z0, X(o.u0, D), Y(o.u0, D), o.z1, X(o.u0, 0), Y(o.u0, 0), o.z1, L.plain, rc, 0, 0, 1, 1, .7, .6); Q.quad(X(o.u1, D), Y(o.u1, D), o.z0, X(o.u1, 0), Y(o.u1, 0), o.z0, X(o.u1, 0), Y(o.u1, 0), o.z1, X(o.u1, D), Y(o.u1, D), o.z1, L.plain, rc, 0, 0, 1, 1, .7, .6);
    Q.quad(X(o.u0, 0), Y(o.u0, 0), o.z0, X(o.u1, 0), Y(o.u1, 0), o.z0, X(o.u1, D), Y(o.u1, D), o.z0, X(o.u0, D), Y(o.u0, D), o.z0, L.plain, rc); Q.quad(X(o.u0, D), Y(o.u0, D), o.z1, X(o.u1, D), Y(o.u1, D), o.z1, X(o.u1, 0), Y(o.u1, 0), o.z1, X(o.u0, 0), Y(o.u0, 0), o.z1, L.plain, rc, 0, 0, 1, 1, .5, .5);
    if (o.pane != null) { const wn = o.pane >= L.win_dh && o.pane <= L.win_small, h = wn ? hash(Math.round((e.ax + o.u0) * 31), Math.round((e.ay + o.z0) * 37)) : 0, U = (o.uu || 0) + (h & 31), V = h >>> 5 & 31; Q.wall(X(o.u0, D), Y(o.u0, D), X(o.u1, D), Y(o.u1, D), o.z0, o.z1, o.pane, o.col || W3, U, V, wn ? U + (o.uw || 1) : o.uw || 1, V + 1, .95, .8); }   // whole numbers added to the picture's place tell the shader which window this is
  }
  strip(Q, e, m, u, e.l, lo, hi);
}
export function strip(Q, e, m, a, b, z0, z1, ao = 1, ao1 = 1) { if (b - a < .015 || z1 - z0 < .015) return; if (!m[4]) z1 += .015; const k = m[1], v = z0 / k % 1;       // pieces overlap by a hair: corners are rounded to the centimetre
  Q.wall(e.ax + e.ux * a, e.ay + e.uy * a, e.ax + e.ux * b, e.ay + e.uy * b, z0, z1, m[0], m[2], a / k, v, b / k, v + (z1 - z0) / k, ao, ao1); }

function facade(Q, C, G, A, T, b, sp, e, y, m, front, main, r, side, st, store, bay) {
  const O = e.O, front0 = e, nb = Math.max(1, Math.round(e.l / sp.b)), bw = e.l / nb, w = Math.min(sp.w, bw * .74), k0 = hash(b.s, e.v), top = Math.min(e.za, e.zb), ww = b.v === 1 && r(14) < .45 ? [L.win_dark, L.win_dark, L.win_curtain] : sp.win, twin = [4, 10].includes(b.a) && nb >= 6;
  let doorBay = -1, z = e.gz; const trim = b.a === 0 ? mul(b.c, .92) : b.a === 2 ? mul(b.c, 1.05) : STONE, shop = store && (front || b.g & 8) || !!(T.street && T.street.shops && T.street.shops[e.v]);
  if (main) doorBay = b.v === 1 && nb > 2 && e.l < 9.5 ? (r(12) < .5 ? 0 : nb - 1) : b.a <= 3 ? (side ? nb - 1 : 0) : b.a === 8 ? (nb > 1 ? (side ? nb - 1 : 0) : 0) : nb >> 1; const yd = b.y;
  // every window belongs to one plane of the front: the wall itself, or a face of the projecting bay
  const FS = bay ? faces(e, bay) : [e], slots = [], put = (E, fn) => FS.forEach((F, q) => fn(F, E[q])), band = (d, z0, z1, c = trim) => { for (const F of FS) Q.box(...(F.O || O), 0, F.l, 0, d, z0, z1, L.plain, c, 25, .5); };
  if (bay) { let q = 0, u0 = 0; for (const F of FS) { if (F.b) slots.push({ i: 90 + F.b, q, u: F.l / 2, w: Math.min(F.b === 2 ? w * 1.2 : w * .8, F.l * .66) }); else { for (let k = 0; k < F.n; k++) { const i = q ? bay[1] + k : k, g = Math.min(Math.max((i + .5) * bw - u0, w / 2 + .1), F.l - w / 2 - .1); slots.push({ i, q, u: g, w, g: g + u0 }); } } q++; if (q === 1 && !F.b) u0 = 0; if (F.b === 3) u0 = bay[3]; } }
  else for (let i = 0; i < nb; i++) slots.push({ i, q: 0, u: (i + .5) * bw, w: twin && i % 3 === 1 ? w * .7 : w, g: (i + .5) * bw });
  if (bay) for (const F of FS) if (F.b) plain(Q, F, e.lo, e.gz, m, .7);
  // --- street level
  if (shop) { T.street ? storefronts({ Q, C, G, A, D: Q.D, S: Q.S }, b, e, y, m, st.get(e.v) || [], r, front, T, putOut) : shops(Q, C, G, A, b, e, y, m, st.get(e.v) || [], r, front, T); }
  else if (y.stoop) {                                 // garden level, parlour floor raised over it
    const base = [m[0], m[1], mul(m[2], .97)], ops = FS.map(() => []); for (const { i, q, u, w } of slots) { if (i === doorBay) ops[q].push({ u0: u - .45, u1: u + .45, z0: z - .1, z1: z + 1.7, pane: L.door, col: IRON, d: .5 }); else { const e = FS[q]; ops[q].push({ u0: u - w / 2, u1: u + w / 2, z0: z + .45, z1: z + 1.55, pane: ww[(k0 + i) % ww.length], d: .18 }); C.wall(...P2(e, u - w / 2, .02), ...P2(e, u + w / 2, .02), z + .45, z + 1.55, L.bars, IRON, 0, 0, 1, 1); } }
    put(ops, (F, o) => storey(Q, F, base, z, z + y.g, o, .7)); band(.08, z + y.g - .16, z + y.g);
  } else if (b.a === 20 || b.a === 15 && main) {      // garages, warehouses: roll gates
    const gw = b.a === 20 ? 2.7 : 3.6, n = Math.max(1, Math.floor(e.l / (gw + 1.6))), ops = [], s = e.l / n; for (let i = 0; i < n; i++) { const u = (i + .5) * s, open = (k0 >>> i & 7) === 1; ops.push({ u0: u - gw / 2, u1: u + gw / 2, z0: z, z1: z + Math.min(y.g - .5, 3.3), pane: open ? L.win_dark : L.gate, col: open ? [90, 90, 90] : mix([190, 190, 186], TRIM[k0 >>> i & 7], .35), d: .22, uw: 1.4, uu: (k0 >>> i & 3) * .3 }); } storey(Q, e, m, z, z + y.g, ops, .75);
  } else if (b.a === 22) { storey(Q, e, m, z, z + y.g, [{ u0: e.l * .3, u1: Math.min(e.l - .4, e.l * .3 + 6), z0: z, z1: z + 3, pane: null, d: 1.4 }], .75); }
  else {
    const ops = FS.map(() => []), dr = main && ![21].includes(b.a), low = b.a <= 4 || b.a >= 8 && b.a <= 10, up2 = sp.st === 2 || sp.st === 4 || sp.st === 3 ? Math.min(.95, y.g * .22) : sp.st === 6 ? .34 : .12; let dz = z + (sp.st ? up2 : .02);
    for (const { i, q, u, w, g } of slots) {
      const e = FS[q], O = e.O; if (dr && i === doorBay) { const wd = low ? .5 : Math.min(1.15, bw * .42); ops[q].push({ u0: u - wd, u1: u + wd, z0: dz, z1: dz + (low ? 2.25 : 2.5), pane: low ? L.door : L.doorglass, col: low ? DOORC[k0 % 7] : W3, d: .3 }); entry(Q, C, b, front0, sp, g, wd, dz, z, trim, r, yd); continue; }
      const h = Math.min(sp.h, y.g * .55), s = z + Math.max(sp.s, y.g * .24); ops[q].push({ u0: u - w / 2, u1: u + w / 2, z0: s, z1: s + h, pane: ww[(k0 + i * 3) % ww.length] }); lintel(Q, e, b, sp.l === 3 ? 3 : sp.l, u - w / 2, u + w / 2, s + h); Q.box(...O, u - w / 2 - .07, u + w / 2 + .07, 0, .1, s - .1, s, L.plain, trim, 25, .5);
      if ((b.a === 4 || b.a === 5) && (k0 & 3)) C.wall(...P2(e, u - w / 2, .05), ...P2(e, u + w / 2, .05), s, s + h, L.bars, k0 & 4 ? IRON : [214, 212, 206], 0, 0, w, 1);
    }
    const gm = b.a === 5 && k0 % 3 ? [L.stone, 3.2, [204, 194, 176], 0, 1] : m; put(ops, (F, o) => storey(Q, F, gm, z, z + y.g, o, .75)); if (b.v !== 1 && (b.a === 5 || b.a === 4 || b.a === 14)) band(.1, z + y.g - .2, z + y.g); else if (b.v === 1 || b.v === 2) { if (b.s >>> 7 & 1) band(.045, z + y.g - .16, z + y.g - .02, CAST); if (b.v === 1 && !(doorBay < 0)) for (const [a, d] of [[0, (doorBay + .5) * bw - .75], [(doorBay + .5) * bw + .75, e.l]]) if (d - a > .1) Q.box(...O, a, d, 0, .05, z + .3, z + .44, L.plain, CAST, 31, .5); }
  }
  // --- upper storeys
  const fe = !bay && y.n >= 2 && front && (b.u ? b.u.fe : r(9) < sp.fe * (T.street && b.f < 4 ? .3 : 1)) && e.l > 4.6, feN = fe ? Math.max(1, Math.round(e.l / 13)) : 0, balc = (b.a === 12 && r(8) < (b.v === 3 ? .55 : .5)) || (b.a === 6 && r(8) < .35) || (b.a === 10 && r(8) < .3);
  for (let f = 0; f < y.n; f++) {
    const z0 = z + y.g + f * y.fh, par = y.stoop && f === 0, h = Math.min(par ? sp.h * 1.18 : sp.h, y.fh * .72), s = z0 + Math.min(sp.s, y.fh - h - .3) * (par ? .75 : 1), ops = FS.map(() => []);
    for (const { i, q, u, w: wv, g } of slots) {
      const e = FS[q], O = e.O, hh = hash(k0, f * 64 + i);
      if (par && i === doorBay) { ops[q].push({ u0: u - .62, u1: u + .62, z0: z0, z1: z0 + 2.75, pane: L.door, col: DOORC[k0 % 7], d: .42 }); if (HM && !b.m) HM.push({ b, e: front0, u: g, wd: .62, dz: z0, z, st: 1, up: 1 }); hood(Q, front0, b, g, z0, trim); stoop(Q, C, b, front0, g, z0, z, yd, mul(b.c, .93), k0); continue; }
      ops[q].push({ u0: u - wv / 2, u1: u + wv / 2, z0: s, z1: s + h, pane: ww[hh % ww.length], d: b.a === 11 ? .04 : .16, col: b.a === 12 ? [255, 255, 255] : W3 });
      if (sp.l) lintel(Q, e, b, sp.l, u - wv / 2, u + wv / 2, s + h); if (b.v === 3) Q.box(...O, u - .5, u + .5, 0, .03, s - .52, s - .12, L.ac, [176, 172, 164], 31, 1.1); if (b.a !== 11 && b.a !== 12) Q.box(...O, u - wv / 2 - .07, u + wv / 2 + .07, 0, sp.l === 3 ? .16 : .1, s - .11, s, L.plain, trim, 25, .5);
      if (hh % 100 < sp.ac * 100) acUnit(Q, e, u + (hh >>> 8 & 1 ? wv * .2 : -wv * .2) * (wv > 1.2 ? 1 : 0), s);
      if (balc && (b.v === 3 ? nb < 4 ? i === nb >> 1 : i % 4 === (k0 & 1) + 1 : i % (b.a === 6 ? 3 : 2) === (k0 & 1))) { const a = Math.min(bw * .48, 1.7), D = 1.25; Q.box(...O, u - a, u + a, 0, D, z0 - .16, z0, L.concrete, CONC, 31, .5); const gl = b.a === 12 && k0 & 2; if (gl) Q.wall(...P2(e, u - a, D), ...P2(e, u + a, D), z0, z0 + 1.05, L.carglass, W3, 0, 0, 1, 1); else { C.wall(...P2(e, u - a, D), ...P2(e, u + a, D), z0, z0 + 1.05, L.bars, IRON, 0, 0, a, 1); C.wall(...P2(e, u - a, 0), ...P2(e, u - a, D), z0, z0 + 1.05, L.bars, IRON, 0, 0, .7, 1); C.wall(...P2(e, u + a, D), ...P2(e, u + a, 0), z0, z0 + 1.05, L.bars, IRON, 0, 0, .7, 1); } }
    }
    put(ops, (F, o) => storey(Q, F, m, z0, z0 + y.fh, o)); if (par || (b.a === 5 || b.a === 18) && (f === 0 || f === y.n - 1)) band(.115, z0 + y.fh - .14, z0 + y.fh + .02);
  }
  for (const F of FS) plain(Q, F, z + y.g + y.n * y.fh, top, m, 1, b.a < 8 ? .5 : .8);      // soot settles under the parapet
  for (let k = 0; k < feN; k++) escape(Q, C, e, y, e.l * (k + .5) / feN, Math.min(bw * .92, 2.1), y.n, IRONS[r(15) * (b.v === 1 ? 11 : 8) | 0]);
  if (b.a === 5 && k0 & 1 && e.l > 8 && front && !brickTop(b)) for (let k = 0; k <= e.l / 4; k++) Q.box(...O, k * e.l / (e.l / 4 | 0) - .5, k * e.l / (e.l / 4 | 0) + .5, -.25, .02, top, top + .55, L.brick, b.c, 47, .6);
  if (front && !shop && yd > 1.4 && b.a < 12 && b.a !== 11 && e.l > 2.5) frontyard(Q, C, T, b, e, yd, doorBay >= 0 ? (doorBay + .5) * bw : -9, k0, r, y.stoop);
}
const P2 = (e, u, d) => [e.ax + e.ux * u + e.nx * d, e.ay + e.uy * u + e.ny * d];
function hood(Q, e, b, u, z, c) { const O = e.O; Q.box(...O, u - 1.0, u - .66, 0, .14, z, z + 2.8, L.plain, c, 7, .5); Q.box(...O, u + .66, u + 1.0, 0, .14, z, z + 2.8, L.plain, c, 7, .5); Q.box(...O, u - 1.08, u + 1.08, 0, .2, z + 2.8, z + 3.05, L.plain, c, 23, .5); Q.box(...O, u - 1.2, u + 1.2, 0, .42, z + 3.05, z + 3.2, L.plain, mul(c, 1.05), 31, .5); if (b.s & 2) { const [ax, ay] = P2(e, u - 1.2, .36), [bx, by] = P2(e, u + 1.2, .36), [cx, cy] = P2(e, u, .36); Q.tri(ax, ay, z + 3.2, bx, by, z + 3.2, cx, cy, z + 3.72, L.plain, c, [0, 0, 1, 0, .5, .5]); } for (const s of [-.94, .74]) Q.box(...O, u + s, u + s + .2, .14, .36, z + 2.72, z + 3.05, L.plain, mul(c, .92), 23, .5); }
function stoop(Q, C, b, e, u, zt, zb, yd, c, k0) {     // the flight every brownstone block is remembered by
  const n = Math.max(3, Math.round((zt - zb) / .185)), run = Math.min(yd + .25, n * .29 + .9), land = Math.min(.95, run * .28), tr = (run - land) / n, rs = (zt - zb) / n, hw = .72, O = e.O; Q.box(...O, u - hw, u + hw, 0, land, zb - .3, zt, L.concrete, c, 9, .5); hbox(Q, 0, O, u - hw - .26, u + hw + .26, 0, land, zb - .3, zt); hsteps(Q, O, u - hw, u + hw, land, run, zb, zt); for (const s of [-1, 1]) { const m = u + s * (hw + .13); hsteps(Q, O, m - .13, m + .13, land, run, zb + .28, zt + .1); hbox(Q, 0, O, m - .16, m + .16, run - .1, run + .22, zb - .3, zb + .95); }
  for (let i = 0; i < n; i++) Q.box(...O, u - hw, u + hw, land, land + tr * (i + 1), i === n - 1 ? zb - .3 : zt - rs * (i + 2), zt - rs * (i + 1), L.concrete, i & 1 ? c : mul(c, 1.04), 9, .5);
  for (const s of [-1, 1]) { const u0 = s < 0 ? u - hw - .26 : u + hw, u1 = u0 + .26, d1 = run; Q.box(...O, u0, u1, 0, land, zb - .3, zt + .1, L.stone, c, 15, .4); const f = (u_, d, z) => [...P2(e, u_, d), z], zq = zb + .28; Q.quad(...f(u0, d1, zq), ...f(u1, d1, zq), ...f(u1, land, zt + .1), ...f(u0, land, zt + .1), L.stone, mul(c, 1.05), 0, 0, .1, 1); Q.quad(...f(u1, d1, zb - .3), ...f(u1, land, zb - .3), ...f(u1, land, zt + .1), ...f(u1, d1, zq), L.stone, c, 0, 0, 1, 1); Q.quad(...f(u0, land, zb - .3), ...f(u0, d1, zb - .3), ...f(u0, d1, zq), ...f(u0, land, zt + .1), L.stone, c, 0, 0, 1, 1); Q.box(...O, u0 - .03, u1 + .03, d1 - .1, d1 + .22, zb - .3, zb + .95, L.stone, c, 15, .4);
    const um = (u0 + u1) / 2, a = P2(e, um, land), g = P2(e, um, d1); if (k0 & 1) { C.quad(...g, zb + .5, ...a, zt + .1, ...a, zt + .95, ...g, zb + 1.35, L.bars, IRON, 0, 0, 2, 1); } Q.bar(...a, zt + .95, ...g, zb + 1.35, .035, L.plain, IRON); if (land > .3) { const w = P2(e, um, .02); Q.bar(...w, zt + .95, ...a, zt + .95, .035, L.plain, IRON); if (k0 & 1) C.wall(...w, ...a, zt + .1, zt + .95, L.bars, IRON, 0, 0, .5, 1); } }
}
function entry(Q, C, b, e, sp, u, wd, dz, z, trim, r, yd) {
  if (HM && !b.m) HM.push({ b, e, u, wd, dz, z, st: sp.st }); const O = e.O, k0 = b.s; if (sp.st === 6) {                                          // two steps, cast-stone surround, iron gate, a lamp
    hbox(Q, 0, O, u - .8, u + .8, 0, .7, z - .2, dz);
    for (let i = 0; i < 2; i++) Q.box(...O, u - .8, u + .8, 0, .55 + i * .32, z - .2, dz - i * .17, L.concrete, i ? CONC : mul(CONC, 1.05), 15, .5); const t = dz + 2.25, c = CAST, cut = b.s >>> 3 & 3; if (cut === 3) { for (const s of [-1, 1]) Q.box(...O, s < 0 ? u - .78 : u + .5, s < 0 ? u - .5 : u + .78, 0, .07, dz - .1, t, L.plain, c, 7, .5); Q.box(...O, u - .86, u + .86, 0, .11, t, t + .36, L.plain, c, 31, .5); }
    else { lintel(Q, e, b, 7, u - .5, u + .5, t); for (const s of [-.6, .52]) Q.box(...O, u + s, u + s + .08, 0, .03, dz, t, L.plain, mul(b.c, .72), 7, .5); } Q.box(...O, u - .15, u + .15, .0, .125, t + .26, t + .42, L.plain, [44, 52, 74], 1, .5);
    if (cut === 3 && k0 >>> 5 & 1) { Q.box(...O, u - .94, u + .94, 0, .22, t + .36, t + .46, L.plain, c, 31, .5); Q.tri(...P2(e, u - .9, .12), t + .46, ...P2(e, u + .9, .12), t + .46, ...P2(e, u, .12), t + .82, L.plain, c, [0, 0, 1, 0, .5, .5]); }
    if (k0 >>> 6 & 3) C.wall(...P2(e, u - .5, -.02), ...P2(e, u + .5, -.02), dz, t, L.bars, IRON, 0, 0, 1, 1); for (const s of [-1.02, 1.02]) { Q.box(...O, u + s - .05, u + s + .05, 0, .16, dz + 1.75, dz + 1.98, L.plain, [30, 30, 32], 31, .5); Q.box(...O, u + s - .035, u + s + .035, .05, .13, dz + 1.98, dz + 2.1, L.plain, [240, 226, 190], 31, .5); }
    if (r(21) < .14) awning(Q, e, u - .95, u + .95, t + .62, t + .2, .9, TRIM[k0 >>> 4 & 7], 0); }
  else if (sp.st === 2 || sp.st === 4) { const n = Math.max(1, Math.round((dz - z) / .18)), D = Math.min(yd + .2, .9 + n * .28), t = (D - .9) / n, c = sp.st === 4 ? [160, 92, 74] : CONC; hbox(Q, 0, O, u - .75, u + .75, 0, .9, z - .2, dz); if (D > 1) hsteps(Q, O, u - .75, u + .75, .9, D, z, dz); if (dz - z > .45) for (const s of [-.72, .72]) hbox(Q, 0, O, u + s - .04, u + s + .04, 0, .9, dz, dz + .9); Q.box(...O, u - .75, u + .75, 0, .9, z - .2, dz, sp.st === 4 ? L.brick : L.concrete, c, 15, .6); for (let i = 1; i < n; i++) Q.box(...O, u - .75, u + .75, .9, .9 + t * i, z - .2, dz - i * .18, sp.st === 4 ? L.brick : L.concrete, c, 15, .6); const rc = sp.st === 4 && k0 & 1 ? [232, 232, 228] : IRON; for (const s of [-.72, .72]) { const a = P2(e, u + s, .85), g = P2(e, u + s, D), w = P2(e, u + s, .02); C.wall(...w, ...a, dz, dz + .9, L.bars, rc, 0, 0, .5, 1); C.quad(...a, dz, ...g, z, ...g, z + .9, ...a, dz + .9, L.bars, rc, 0, 0, .7, 1); } const [ax, ay] = [u - 1.0, u + 1.0]; if (r(21) < (sp.st === 4 ? .5 : .2)) awning(Q, e, u - 1, u + 1, dz + 2.75, dz + 2.35, 1.1, TRIM[k0 >>> 4 & 7], sp.st === 4 && k0 & 3); else Q.box(...O, u - .8, u + .8, 0, .5, dz + 2.4, dz + 2.52, L.plain, trim, 31, .5); }
  else if (sp.st === 3) {                              // front porch
    const D = Math.min(2.3, Math.max(1.2, yd * .5)), L0 = .1, L1 = e.l - .1, c = [236, 234, 226], n = Math.max(2, Math.round((L1 - L0) / 2.6)); hbox(Q, 0, O, L0, L1, 0, D, z - .3, dz); { const q = Math.max(2, Math.round((dz - z) / .18)) * .28; hsteps(Q, O, u - .7, u + .7, D, D + q, z, dz); for (const [a, c_] of [[L0, u - .75], [u + .75, L1]]) if (c_ - a > .4) hbox(Q, 0, O, a, c_, D - .14, D - .04, dz, dz + .85); } Q.box(...O, L0, L1, 0, D, dz - .14, dz, L.plank, [150, 144, 136], 31, .5); Q.box(...O, L0, L1, .1, D - .1, z - .3, dz - .14, L.plain, mul(b.c, .7), 7, .5); const q = P2(e, L0 - .2, D + .25), q2 = P2(e, L1 + .2, D + .25), w = P2(e, L0 - .2, 0), w2 = P2(e, L1 + .2, 0); Q.quad(...q, dz + 2.62, ...q2, dz + 2.62, ...w2, dz + 3.1, ...w, dz + 3.1, L.shingle, [120, 114, 108], 0, 0, e.l / 2.6, 1); Q.quad(...w, dz + 2.5, ...w2, dz + 2.5, ...q2, dz + 2.5, ...q, dz + 2.5, L.plain, c, 0, 0, 1, 1, .6, .6); Q.box(...O, L0 - .2, L1 + .2, D + .1, D + .25, dz + 2.42, dz + 2.64, L.plain, c, 31, .5);
    for (let i = 0; i <= n; i++) { const x = L0 + .1 + (L1 - L0 - .2) * i / n; Q.box(...O, x - .09, x + .09, D - .22, D - .04, dz, dz + 2.45, L.plain, c, 15, .5); } for (let i = 0; i < n; i++) { const x = L0 + .1 + (L1 - L0 - .2) * i / n, x2 = L0 + .1 + (L1 - L0 - .2) * (i + 1) / n; if (u > x && u < x2) continue; C.wall(...P2(e, x, D - .1), ...P2(e, x2, D - .1), dz, dz + .85, L.picket, c, 0, 0, (x2 - x) / 1.2, 1); } const ns = Math.max(2, Math.round((dz - z) / .18)); for (let i = 1; i < ns; i++) Q.box(...O, u - .7, u + .7, D, D + .28 * i, z - .2, dz - i * .18, L.concrete, CONC, 15, .5); }
  else if (sp.st === 5) { const n = Math.max(2, Math.round((dz - z) / .16) + 2); hsteps(Q, O, u - wd - .9, u + wd + .9, .4, .5 + n * .32, z, z + .12 * n); for (let i = 0; i < n; i++) Q.box(...O, u - wd - 1 + i * .02, u + wd + 1, 0, .5 + i * .32, z - .2, z + .12 * (n - i), L.concrete, STONE, 15, .5); Q.box(...O, u - wd - .5, u - wd, 0, .3, z, dz + 3, L.stone, STONE, 7, .4); Q.box(...O, u + wd, u + wd + .5, 0, .3, z, dz + 3, L.stone, STONE, 7, .4); Q.box(...O, u - wd - .7, u + wd + .7, 0, .5, dz + 3, dz + 3.4, L.stone, STONE, 31, .4); }
  else if (b.a === 5 || b.a === 6 || b.a === 12) { Q.box(...O, u - wd - .5, u - wd, 0, .2, z, dz + 2.9, L.stone, STONE, 7, .4); Q.box(...O, u + wd, u + wd + .5, 0, .2, z, dz + 2.9, L.stone, STONE, 7, .4); Q.box(...O, u - wd - .6, u + wd + .6, 0, .32, dz + 2.7, dz + 3.15, L.stone, STONE, 31, .4); if (r(22) < .45) { const D = Math.min(3.2, yd + 1), c = [[24, 70, 50], [110, 26, 32], [28, 40, 76]][k0 % 3]; Q.box(...O, u - wd - .2, u + wd + .2, .2, D, dz + 2.45, dz + 2.75, L.plain, c, 31, .5); for (const s of [-wd - .1, wd + .1]) Q.bar(...P2(e, u + s, D - .1), z, ...P2(e, u + s, D - .1), dz + 2.45, .03, L.plain, [196, 170, 90]); } }
}
function awning(Q, e, u0, u1, zh, zl, D, c, stripes) { const a = P2(e, u0, D), b = P2(e, u1, D), d = P2(e, u0, .02), f = P2(e, u1, .02); if (stripes) { const n = Math.max(3, Math.round((u1 - u0) / .3)); for (let i = 0; i < n; i++) { const p = u0 + (u1 - u0) * i / n, q = u0 + (u1 - u0) * (i + 1) / n; Q.quad(...P2(e, p, D), zl, ...P2(e, q, D), zl, ...P2(e, q, .02), zh, ...P2(e, p, .02), zh, L.plain, i & 1 ? c : [236, 234, 226]); } } else Q.quad(...a, zl, ...b, zl, ...f, zh, ...d, zh, L.plain, c, 0, 0, 2, 1); Q.quad(...d, zh - .02, ...f, zh - .02, ...b, zl - .02, ...a, zl - .02, L.plain, mul(c, .5), 0, 0, 1, 1, .5, .5); Q.wall(...a, ...b, zl - .22, zl, L.plain, stripes ? [236, 234, 226] : mul(c, .92), 0, 0, 1, 1); Q.tri(...d, zh, ...d, zl - .1, ...a, zl, L.plain, mul(c, .8), [0, 0, 0, 1, 1, 0]); Q.tri(...f, zl - .1, ...f, zh, ...b, zl, L.plain, mul(c, .8), [0, 0, 0, 1, 1, 0]); }
// ironwork is repainted every few decades: mostly black, some grey or green, the odd rust-red primer or cream
const IRONS = [[42, 42, 44], [38, 38, 40], [46, 46, 46], [58, 60, 62], [50, 62, 54], [42, 42, 44], [104, 98, 90], [126, 68, 42], [42, 42, 44], [150, 142, 124], [112, 58, 40]];
export function escape(Q, C, e, y, u, hw, n, c = [42, 42, 44]) {                // balconies, railings and the zig-zag of ladders
  const O = e.O, D = 1.05, u0 = Math.max(.1, u - hw), u1 = Math.min(e.l - .1, u + hw); if (u1 - u0 < 1.6) return; if (Q.S) Q.S.push({ k: 'esc', e, u0, u1, z0: e.gz + y.g }); let prev = null;
  for (let f = 0; f < n; f++) {
    const z = e.gz + y.g + f * y.fh + .12; C.quad(...P2(e, u0, .04), z, ...P2(e, u0, D), z, ...P2(e, u1, D), z, ...P2(e, u1, .04), z, L.grating, c, 0, 0, 1.4, (u1 - u0) / 1.2, .8, .8); Q.box(...O, u0, u1, D - .05, D, z - .09, z + .02, L.plain, c, 63, 1); for (const s of [u0, u1 - .05]) Q.box(...O, s, s + .05, 0, D, z - .09, z + .02, L.plain, c, 22, 1);
    C.wall(...P2(e, u0, D), ...P2(e, u1, D), z + .02, z + .95, L.bars, c, 0, 0, (u1 - u0) / .9, 1); C.wall(...P2(e, u0, .02), ...P2(e, u0, D), z + .02, z + .95, L.bars, c, 0, 0, 1.1, 1); C.wall(...P2(e, u1, D), ...P2(e, u1, .02), z + .02, z + .95, L.bars, c, 0, 0, 1.1, 1);
    for (const s of [u0 + .1, u1 - .1]) Q.bar(...P2(e, s, .02), z - .75, ...P2(e, s, D - .1), z - .05, .022, L.plain, c, 5);
    hbox(Q, 2, O, u0, u1, 0, D, z - .09, z + .02); hbox(Q, 0, O, u0, u1, D - .03, D + .03, z, z + .95); for (const s of [u0, u1]) hbox(Q, 0, O, s - .03, s + .03, .02, D, z, z + .95);
    if (f) { const zp = z - y.fh, a = f & 1 ? u0 + .25 : u1 - .25, b = f & 1 ? u1 - .45 : u0 + .45, d0 = .42, d1 = .95; hflight(Q, O, a, b, d0 - .1, d1, zp, z); C.quad(...P2(e, a, d0), zp, ...P2(e, a, d1), zp, ...P2(e, b, d1), z, ...P2(e, b, d0), z, L.grating, c, 0, 0, .5, 3); for (const d of [d0, d1]) { Q.bar(...P2(e, a, d), zp + .04, ...P2(e, b, d), z + .04, .028, L.plain, c, 5); Q.bar(...P2(e, a, d), zp + .85, ...P2(e, b, d), z + .85, .016, L.plain, c, 5); } }
    else { const a = u1 - .5; hladder(Q, O, a - .2, D + .04, z - 2.3, z + .9); for (const s of [0, .4]) Q.bar(...P2(e, a - s, D + .04), z - 2.3, ...P2(e, a - s, D + .04), z + .9, .02, L.plain, c, 15); for (let k = 0; k < 8; k++) Q.bar(...P2(e, a - .4, D + .04), z - 2.1 + k * .32, ...P2(e, a, D + .04), z - 2.1 + k * .32, .013, L.plain, c, 5); }
  }
  const zt = e.gz + y.g + (n - 1) * y.fh, a = u0 + .5; hladder(Q, O, a + .2, .3, zt, zt + y.fh + y.pt + .7); for (const s of [0, .4]) Q.bar(...P2(e, a + s, .3), zt, ...P2(e, a + s, .3), zt + y.fh + y.pt + .7, .018, L.plain, c, 15);
}
function frontyard(Q, C, T, b, e, yd, du, k0, r, high) {
  const O = e.O, D = Math.min(yd - .15, 9), z = e.gz, H = u => { const [x, y] = P2(e, u, D); return T.h(x + 128, y + 128) + .15; }, iron = b.a <= 7 || k0 & 1, c = iron ? IRON : k0 & 2 ? [236, 234, 228] : [160, 162, 160], gate = du > -5, seg = (a, q) => { if (q - a < .2) return; const za = H(a), zq = H(q), p = P2(e, a, D), s = P2(e, q, D), h = 1.0, lay = iron ? L.bars : k0 & 2 ? L.picket : L.chain; hbox(Q, 0, O, a, q, D - .04, D + .04, Math.min(za, zq) - .2, (za + zq) / 2 + h); C.quad(...p, za, ...s, zq, ...s, zq + h, ...p, za + h, lay, c, 0, 0, (q - a) / (iron ? 1 : 1.2), 1); if (iron) { Q.bar(...p, za + h, ...s, zq + h, .02, L.plain, c); } else if (lay === L.chain) Q.bar(...p, za + h, ...s, zq + h, .025, L.plain, [180, 182, 182]); };
  if (b.a === 8 && k0 % 3 === 0) { const h = P2(e, .3, D - .4); Q.box(...O, .2, e.l - .2, D - .7, D, z - .3, z + .8, L.hedge, [78, 104, 56], 47, .8); hbox(Q, 0, O, .2, e.l - .2, D - .7, D, z - .3, z + .8); return; }
  const g = high ? 1.05 : .7; if (gate) { seg(0, du - g); seg(du + g, e.l); } else seg(0, e.l);
  for (const s of [0, e.l]) if (k0 >>> 2 & 1) { const p = P2(e, s, .1), q = P2(e, s, D); C.wall(...p, ...q, z, z + 1, iron ? L.bars : L.chain, c, 0, 0, D, 1); hbox(Q, 0, O, s - .04, s + .04, .1, D, z, z + 1); }
  if (b.a <= 4 || b.a === 9 || b.a === 10) { const u = du > e.l / 2 ? .7 : e.l - .7; if (r(31) < .75 && !T.street) for (let k = 0; k < 2 + (k0 & 1); k++) { const [x, y] = P2(e, u + (du > e.l / 2 ? k * .62 : -k * .62), D - .45), zz = H(u); hbox(Q, 0, [x, y, 1, 0, 0, 1], -.24, .24, -.24, .24, zz - .1, zz + .9); Q.cyl(x, y, zz - .1, zz + .82, .22, .27, 7, L.plain, [[52, 56, 60], [40, 70, 50], [90, 92, 94]][(k0 >>> k) % 3]); Q.cyl(x, y, zz + .82, zz + .9, .29, .24, 7, L.plain, [40, 42, 44]); }
    if (r(32) < .55 && D > 1.2) { const a = du > e.l / 2 ? 1.9 : .3, w = Math.max(1, e.l - 3.2), h = .5 + r(33) * .6; hbox(Q, 0, O, a, a + w, D - .8, D - .15, z - .2, z + h); Q.box(...O, a, a + w, D - .8, D - .15, z - .2, z + h, L.hedge, mix([72, 98, 54], [120, 124, 70], r(34)), 47, .8); } }
}
function shops(Q, C, G, A, b, e, y, m, list, r, front, T) {
  const O = e.O, z = e.gz, n = Math.max(1, Math.round(e.l / 5.6), Math.min(list.length, Math.floor(e.l / 2.8))), uw = e.l / n, k0 = hash(b.s, e.v), zt = z + y.g, sh = Math.min(.95, y.g * .24), units = Array(n).fill(null);
  for (const s of list) { let i = Math.min(n - 1, Math.max(0, s[0] / uw | 0)); for (let t = 0; t < n && units[i]; t++) i = (i + 1) % n; if (!units[i]) units[i] = s; }
  for (let i = 0; i < n; i++) {
    const h = hash(k0, i), u0 = i * uw + .14, u1 = (i + 1) * uw - .14, s = units[i], g = GENERIC[h % GENERIC.length], real = !!s, cat = real ? s[1] : g[1], name = up(real ? s[2] : g[0]), sc = SIGNC[cat] || SIGNC[0], bg = (h >>> 5) % 3 ? sc[0] : SIGNC[h % 19][0], fg = (h >>> 5) % 3 ? sc[1] : SIGNC[h % 19][1], zs = zt - sh - .12, shut = !real && (h >>> 9) % 100 < 26, glz = [10, 11, 15, 18].includes(cat) || (cat === 16 || cat === 17) && h & 64 ? L.store2 : [1, 2, 3, 9, 12, 16, 17].includes(cat) ? L.storeglass : L.store3, dw = .55, du = uw < 3.4 ? u1 - .75 : h & 1 ? u0 + .8 : h & 2 ? u1 - .8 : (u0 + u1) / 2;
    strip(Q, e, m, i * uw, u0, z, zs, .8); strip(Q, e, m, u1, (i + 1) * uw, z, zs, .8); strip(Q, e, m, i * uw, (i + 1) * uw, zs, zt);
    const X = (a, d) => P2(e, a, -d), bk = .12, dark = [70, 72, 74], fr = [[58, 60, 62], [176, 178, 178], [92, 66, 46], [40, 44, 48]][h >>> 11 & 3];
    const pane = (a, c, d) => { if (c - a < .1) return; Q.box(...O, a, c, -d - .05, -d, z - .2, z + .45, L.plain, mix(fr, b.c, .4), 9, .5); Q.wall(...X(a, d), ...X(c, d), z + .45, zs, glz, W3, (h >>> 3 & 1) * .5, 0, (h >>> 3 & 1) * .5 + Math.max(.5, Math.round((c - a) / 1.4) * .5), 1, .9, .7); Q.box(...O, a - .03, a + .04, -d, -d + .05, z + .4, zs, L.plain, fr, 7, .5); Q.box(...O, c - .04, c + .03, -d, -d + .05, z + .4, zs, L.plain, fr, 7, .5); Q.box(...O, a, c, -d, -d + .05, zs - .7, zs - .62, L.plain, fr, 25, .5); };
    for (const [a, q] of [[u0, 1], [u1, -1]]) { const p = X(a, 0), w = X(a, bk); q > 0 ? Q.wall(...p, ...w, z, zs, L.plain, mul(b.c, .7), 0, 0, 1, 1) : Q.wall(...w, ...p, z, zs, L.plain, mul(b.c, .7), 0, 0, 1, 1); }
    if (shut) { Q.wall(...X(u0, .1), ...X(u1, .1), z - .1, zs, L.gate, mix([196, 196, 192], TRIM[h & 7], .3), (h >>> 4 & 3) * .25, 0, (h >>> 4 & 3) * .25 + uw / 3, 1, .8, .9); }
    else { pane(u0, du - dw, bk); pane(du + dw, u1, bk); const dd = .8; Q.wall(...X(du - dw, bk), ...X(du - dw, dd), z, zs, glz, W3, 0, 0, .3, 1, .7, .7); Q.wall(...X(du + dw, dd), ...X(du + dw, bk), z, zs, glz, W3, 0, 0, .3, 1, .7, .7); Q.wall(...X(du - dw, dd), ...X(du + dw, dd), z + .02, z + 2.3, L.doorglass, W3, 0, 0, 1, 1, .8, .6); Q.wall(...X(du - dw, dd), ...X(du + dw, dd), z + 2.3, zs, glz, W3, .02, .5, .3, .7, .6, .5); Q.quad(...X(du - dw, bk), z + .02, ...X(du + dw, bk), z + .02, ...X(du + dw, dd), z + .02, ...X(du - dw, dd), z + .02, L.concrete, CONC); Q.quad(...X(u0, bk), zs, ...X(u0, 0), zs, ...X(u1, 0), zs, ...X(u1, bk), zs, L.plain, dark, 0, 0, 1, 1, .5, .5); }
    if (!shut && name !== 'FOR RENT') shopClutter(Q, C, T, e, du - dw - u0 > u1 - du - dw ? u0 : du + dw, du - dw - u0 > u1 - du - dw ? du - dw : u1, cat, h >>> 3);
    // roll-gate housing, sign and awning
    Q.box(...O, u0, u1, 0, .16, zs - .02, zs + .2, L.metal, [150, 150, 146], 31, .5); const aw = (h >>> 14) % 100 < 46, wide = Math.max(1, Math.min(2, Math.round(uw / 4)));
    if (aw && name !== 'FOR RENT') { const t = A.put(name, bg, fg, h % 5, 1), D = 1.0, zl = zs - .1, zh = zt - .05; Q.quad(...P2(e, u0, D), zl + .28, ...P2(e, u1, D), zl + .28, ...P2(e, u1, .02), zh, ...P2(e, u0, .02), zh, L.plain, bg); if (t) { const a = P2(e, u0, D), c = P2(e, u1, D); G.wall(...a, ...c, zl, zl + .3, 0, W3, t[0], t[1], t[2], t[3]); const mw = Math.min(uw * .8, 3.6) / 2, mu = (u0 + u1) / 2, q = f => zl + .28 + (zh - zl - .28) * f, dd = f => D - (D - .02) * f + .02; G.quad(...P2(e, mu - mw, dd(.18)), q(.18) + .02, ...P2(e, mu + mw, dd(.18)), q(.18) + .02, ...P2(e, mu + mw, dd(.85)), q(.85) + .02, ...P2(e, mu - mw, dd(.85)), q(.85) + .02, 0, W3, t[0], t[1], t[2], t[3]); } else Q.wall(...P2(e, u0, D), ...P2(e, u1, D), zl, zl + .3, L.plain, bg, 0, 0, 1, 1); Q.quad(...P2(e, u0, .02), zh - .03, ...P2(e, u1, .02), zh - .03, ...P2(e, u1, D), zl + .26, ...P2(e, u0, D), zl + .26, L.plain, mul(bg, .4), 0, 0, 1, 1, .4, .5); for (const [a, q] of [[u0, 0], [u1, 1]]) { const w = P2(e, a, .02), o = P2(e, a, D); q ? Q.tri(...o, zl + .28, ...w, zl, ...w, zh, L.plain, mul(bg, .8), [0, 0, 1, 0, 1, 1]) : Q.tri(...w, zl, ...o, zl + .28, ...w, zh, L.plain, mul(bg, .8), [0, 0, 1, 0, 1, 1]); } }
    else { const D = .2, t = A.put(name, bg, fg, h % 5 | (h >>> 7 & 1) << 3, wide); Q.box(...O, u0 - .06, u1 + .06, 0, D, zs + .16, zt - .04, L.plain, bg, 31, .5); if (t) { const H = zt - zs - .3, w = Math.min(u1 - u0, H * 8 * .8) / 2, mu = (u0 + u1) / 2, hh = Math.min(H, w * 2 / 6.2) / 2, zm = (zs + .16 + zt - .04) / 2; G.wall(...P2(e, mu - w, D + .012), ...P2(e, mu + w, D + .012), zm - hh, zm + hh, 0, W3, t[0], t[1], t[2], t[3]); } if (real && (h >>> 16 & 3) === 0) { const t2 = A.put(name, bg, fg, h % 5, 1); if (t2) { const p = P2(e, u1 - .2, .22), q = P2(e, u1 - .2, 1.25); G.wall(...p, ...q, zt + .15, zt + .6, 0, W3, t2[0], t2[1], t2[2], t2[3]); G.wall(...q, ...p, zt + .15, zt + .6, 0, W3, t2[0], t2[1], t2[2], t2[3]); } } }
  }
  Q.box(...O, 0, e.l, 0, .1, zt - .05, zt + .12, L.plain, b.a === 0 ? mul(b.c, .85) : STONE, 25, .5);
}
