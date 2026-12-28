// The ground of one tile: exact surveyed surfaces draped on lidar terrain, kerbs, sea walls, road paint,
// raised decks (bridges, expressways, elevated lines, the boardwalk) and the poles' overhead wires.
import { L } from '../layers.js';
import { QB, rnd, hash, mul } from '../qb.js';
import { rings, hung } from './tile.js';
import { shed } from '../kit.js';
import earcut from '../../vendor/earcut.js';
import { classes } from './grime.js';
//            layer, metres per repeat, tint, lift, takes the photo tint
const W3 = [255, 255, 255], G = {
  0: [L.asphalt, 7, W3, 0, 0], 1: [L.walk, 3.05, W3, .15, 0], 2: [L.grass, 4, [150, 150, 150], .15, 1], 3: [L.grass, 4, [150, 150, 150], .15, 1], 4: [L.grass, 4, [150, 150, 150], .15, 1], 5: [L.sand, 6, [226, 208, 172], .02, 0], 6: [L.asphalt, 9, W3, .15, 0], 7: [L.pool, 9, [80, 100, 100], .02, 0], 8: [L.pool, 5, W3, .15, 0],
  9: [L.concrete, 6, [150, 150, 150], .15, 1], 10: [L.grass, 5, [150, 150, 150], .15, 1], 11: [L.stucco, 4, [158, 92, 72], .15, 0], 12: [L.grass, 3, [150, 150, 150], .05, 1], 13: [L.gravel, 4, [150, 150, 150], .15, 1], 14: [L.gravel, 3, [150, 142, 134], .15, 0], 15: [L.concrete, 5, [168, 160, 148], .15, 0], 16: [L.concrete, 3, [176, 172, 164], .16, 0], 17: [L.cobble, 2.6, [255, 255, 255], .15, 0], 18: [L.cobble, 2.2, W3, 0, 0],
  32: [L.asphalt, 7, W3, 0, 0], 33: [L.concrete, 3, [178, 174, 166], 0, 0], 34: [L.ties, 3, [110, 98, 88], 0, 0], 35: [L.plank, 1.9, [176, 156, 132], 0, 0]
};
export { G as GROUND };
export const LIFT = c => G[c] ? G[c][3] : 0;
const CELL = 8;
// Sutherland-Hodgman against one axis line; keeps x (or y) on the requested side
function clip(p, ax, v, s) { const o = []; for (let i = 0, n = p.length; i < n; i += 2) { const j = (i + 2) % n, a = (p[i + ax] - v) * s, b = (p[j + ax] - v) * s; if (a >= 0) o.push(p[i], p[i + 1]); if ((a > 0 && b < 0) || (a < 0 && b > 0)) { const t = a / (a - b); let x = p[i] + (p[j] - p[i]) * t, y = p[i + 1] + (p[j + 1] - p[i + 1]) * t; if (ax) y = v; else x = v; o.push(x, y); } } return o; }
function drape(Q, tri, H, g, cell, flat) {
  let x0 = Math.min(tri[0], tri[2], tri[4]), x1 = Math.max(tri[0], tri[2], tri[4]), y0 = Math.min(tri[1], tri[3], tri[5]), y1 = Math.max(tri[1], tri[3], tri[5]); const lay = g[0], s = g[1], c = g[2], e = 1e-4, ca = g[5] === undefined ? 1 : g[5], sa = g[6] || 0;
  for (let a = Math.floor((x0 + e) / cell); a * cell < x1 - e; a++) {
    let col = clip(clip(tri, 0, a * cell, 1), 0, (a + 1) * cell, -1); if (col.length < 6) continue; let ya = 1e9, yb = -1e9; for (let i = 1; i < col.length; i += 2) { ya = Math.min(ya, col[i]); yb = Math.max(yb, col[i]); }
    for (let b = Math.floor((ya + e) / cell); b * cell < yb - e; b++) {
      const p = clip(clip(col, 1, b * cell, 1), 1, (b + 1) * cell, -1), n = p.length / 2; if (n < 3) continue; const V = []; for (let i = 0; i < n; i++) { const x = p[i * 2], y = p[i * 2 + 1]; V.push([x, y, H(x, y)]); }
      for (let i = 1; i < n - 1; i += 2) { const A = V[0], B = V[i], C = V[i + 1], D = V[Math.min(i + 2, n - 1)]; let k = 0; for (const q of [A, B, C, D]) { const [nx, ny, nz] = flat ? [0, 0, 1] : q.n || (q.n = nrm(H, q[0], q[1])); Q.v(k++, q[0] - 128, q[1] - 128, q[2], nx, ny, nz, 1, (q[0] * ca + q[1] * sa) / s % 128, (q[1] * ca - q[0] * sa) / s % 128, lay, c[0], c[1], c[2]); } Q.end(); }
    }
  }
}
// which way the street runs beside this piece of ground: flags and patches are laid square to it
function along(p, g) { const B = new Float32Array(90), [o, n] = p.r[0]; for (let k = 0; k < n; k++) { const a = o + k, b = o + (k + 1) % n, xa = p.x[a], ya = p.y[a], xb = p.x[b], yb = p.y[b]; if ((xa === xb && (xa <= 0 || xa >= 25600)) || (ya === yb && (ya <= 0 || ya >= 25600))) continue; const l = Math.hypot(xb - xa, yb - ya); if (l) B[Math.round(Math.atan2(yb - ya, xb - xa) * 57.2958 + 360) % 90] += l; } let m = 0, v = -1; for (let k = 0; k < 90; k++) { const s = B[k] + .6 * (B[(k + 89) % 90] + B[(k + 1) % 90]); if (s > v) { v = s; m = k; } } let q = m; if (p.c === 0) { let s0 = 0, s1 = 0; for (let k = 0; k < n; k++) { const a = o + k, b = o + (k + 1) % n, l = Math.hypot(p.x[b] - p.x[a], p.y[b] - p.y[a]), t = Math.atan2(p.y[b] - p.y[a], p.x[b] - p.x[a]) - m / 57.2958; s0 += l * Math.abs(Math.cos(t)); s1 += l * Math.abs(Math.sin(t)); } if (s1 > s0) q += 90; } q /= 57.2958; return [...g.slice(0, 5), Math.cos(q), Math.sin(q)]; }
const nrm = (H, x, y) => { const a = H(x - 2, y) - H(x + 2, y), b = H(x, y - 2) - H(x, y + 2), l = Math.hypot(a, b, 4); return [a / l, b / l, 4 / l]; };
// a walk with lawn on both sides and no road beside it is a park path: those are asphalt, not flags
function parkPath(T, p) { const { at } = classes(T), [o, n] = p.r[0]; let g = 0, r = 0, m = 0; for (let k = 0; k < n; k++) { const a = o + k, b = o + (k + 1) % n, x0 = p.x[a] / 100 - 128, y0 = p.y[a] / 100 - 128, x1 = p.x[b] / 100 - 128, y1 = p.y[b] / 100 - 128, l = Math.hypot(x1 - x0, y1 - y0), s = Math.max(1, Math.round(l / 6)); if (l < .5) continue; for (let q = 0; q < s; q++) { const t = (q + .5) / s, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, nx = -(y1 - y0) / l, ny = (x1 - x0) / l; for (const e of [1.2, -1.2, 3.5, -3.5]) { const c = at(x + nx * e, y + ny * e); if (c === 2 || c === 0) continue; m++; if (c >= 3 && c <= 5 || c === 8) g++; else if (c === 1) r++; } } } return m > 6 && g / m > .62 && r / m < .14; }
export function flatEnough(T) { let m = 0; const z = T.z; for (let r = 0; r < 64; r += 2) for (let c = 0; c < 64; c += 2) { const o = r * 65 + c; m = Math.max(m, Math.abs(z[o] + z[o + 2] - 2 * z[o + 1]), Math.abs(z[o] + z[o + 130] - 2 * z[o + 65])); } return m; }
export function ground(T, detailMarks = true) {
  const Q = new QB(9000), M = new QB(1200), C = new QB(600), d = T.d; Q.hd = []; Q.z0 = M.z0 = C.z0 = Math.round(T.h(128, 128)) + 60; const cell = flatEnough(T) < .07 ? 16 : CELL, H0 = (x, y) => T.h(x, y);
  const R = rings(d, 'g_'), road = []; for (const p of R) { let ar = 0, pe = 0; const [o, n] = p.r[0], b = [1e9, 1e9, -1e9, -1e9]; for (let k = 0; k < n; k++) { const a = o + k, e = o + (k + 1) % n; ar += p.x[a] * p.y[e] - p.x[e] * p.y[a]; pe += Math.hypot(p.x[a] - p.x[e], p.y[a] - p.y[e]); b[0] = Math.min(b[0], p.x[a]); b[1] = Math.min(b[1], p.y[a]); b[2] = Math.max(b[2], p.x[a]); b[3] = Math.max(b[3], p.y[a]); } p.b = b; p.sliver = Math.abs(ar) / (pe + 1) < 16; if ((p.c === 0 || p.c === 18) && !p.sliver) road.push(p); }
  for (const p of R) {
    const g = (p.c === 1 || p.c === 0) && T.street ? along(p, p.c === 1 && !p.sliver && parkPath(T, p) ? G[6] : G[p.c]) : G[p.c] || G[2], xy = [], holes = []; for (let q = 0; q < p.r.length; q++) { if (q) holes.push(xy.length / 2); const [o, n] = p.r[q]; for (let k = 0; k < n; k++) xy.push(p.x[o + k] / 100, p.y[o + k] / 100); }
    const t = earcut(xy, holes), lift = g[3], H = (x, y) => T.h(x, y) + lift; Q.flag = g[4] ? 8 : 0;
    for (let k = 0; k < t.length; k += 3) { const a = t[k] * 2, b = t[k + 1] * 2, c = t[k + 2] * 2, s = (xy[b] - xy[a]) * (xy[c + 1] - xy[a + 1]) - (xy[b + 1] - xy[a + 1]) * (xy[c] - xy[a]); if (Math.abs(s) < 1e-4) continue; drape(Q, s > 0 ? [xy[a], xy[a + 1], xy[b], xy[b + 1], xy[c], xy[c + 1]] : [xy[a], xy[a + 1], xy[c], xy[c + 1], xy[b], xy[b + 1]], H, g, cell, false); }
    if ((p.c === 0 || p.c === 18) && !p.sliver) kerbs(Q, T, p, road);
  }
  const own = (q, a) => { for (let k = a * 4; k < q.n * 4; k++) q.s[k * 10 + 3] |= wear; }, wear = T.street ? 768 : 256; own(Q, 0); Q.flag = 0; shore(Q, T); decks(Q, C, T); marks(M, T, cell); const h0 = Q.n; hump(Q, M, T); own(Q, h0); own(M, 0); if (d.sd_p) { const n = d.sd_p.length / 5, s = d.sd_p; for (let k = 0; k < n; k++) shed(Q, C, T, s[k] / 100, s[n + k] / 100, s[2 * n + k] / 100, s[3 * n + k] / 100, s[4 * n + k] / 100); }
  if (d.wr_p) { const n = d.wr_p.length / 4, w = d.wr_p; for (let k = 0; k < n; k++) { const x0 = w[k] / 100, y0 = w[n + k] / 100, x1 = w[2 * n + k] / 100, y1 = w[3 * n + k] / 100, z0 = T.h(x0, y0), z1 = T.h(x1, y1), l = Math.hypot(x1 - x0, y1 - y0); if (l > 90) continue; for (const [h, o] of [[8.4, .5], [8.4, -.5], [7.1, 0], [6.6, .06], [6.2, 0]]) wire(C, x0 - 128, y0 - 128, z0 + h, x1 - 128, y1 - 128, z1 + h, l * .022 + (h < 8 ? .25 : 0), o, h < 8 ? .022 : .011); if (T.street && l > 14 && hash(k, T.i * 9 + T.j) % 19 === 0) shoes(C, x0 - 128, y0 - 128, z0 + 6.2, x1 - 128, y1 - 128, z1 + 6.2, l * .022 + .25, hash(k * 3 + 1, T.i + T.j * 5)); } }
  return [Q, M, C];
}
// a pair of old trainers thrown over the lowest wire, tied by the laces
const SHOE = [[206, 204, 198], [38, 38, 42], [150, 34, 40], [44, 62, 120]];
function shoes(C, x0, y0, z0, x1, y1, z1, sag, h) {
  const t = .22 + (h & 63) / 63 * .5, l = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / l, uy = (y1 - y0) / l, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t - sag * 4 * t * (1 - t), c = SHOE[h >>> 7 & 3], W = [214, 212, 206];
  for (const s of [-1, 1]) { const d = .34 + (s > 0 ? .13 : 0), a = (h >>> 9) * .01 + s * .9, vx = Math.cos(a), vy = Math.sin(a), px = x + ux * s * .03, py = y + uy * s * .03, b = z - d; C.bar(x, y, z + .02, px, py, b, .006, L.plain, W, 5); C.bar(px, py, b + .02, px + vx * .07, py + vy * .07, b - .13, .043, L.plain, c, 63); C.bar(px + vx * .05, py + vy * .05, b - .11, px + vx * .13, py + vy * .13, b - .30, .040, L.plain, c, 63); C.bar(px + vx * .11 - vy * .0, py + vy * .11, b - .10, px + vx * .175, py + vy * .175, b - .31, .018, L.plain, W, 63); }
}
export function wire(C, x0, y0, z0, x1, y1, z1, sag, off, r) { const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * off, ny = (x1 - x0) / l * off; let p = null; for (let k = 0; k <= 5; k++) { const t = k / 5, q = [x0 + (x1 - x0) * t + nx, y0 + (y1 - y0) * t + ny, z0 + (z1 - z0) * t - sag * 4 * t * (1 - t)]; if (p) C.bar(...p, ...q, r, L.rubber, [40, 40, 42], 5); p = q; } }
function kerbs(Q, T, p, road) {
  const c = [186, 182, 174], wet = (x, y) => { for (const r of road) if (x > r.b[0] && x < r.b[2] && y > r.b[1] && y < r.b[3] && inPoly(r, x, y)) return true; return false; }; // no kerb where one stretch of roadway simply meets the next
  for (let q = 0; q < p.r.length; q++) { const [o, n] = p.r[q]; let ar = 0; for (let k = 0; k < n; k++) { const a = o + k, b = o + (k + 1) % n; ar += p.x[a] * p.y[b] - p.x[b] * p.y[a]; } const fl = (ar > 0) === (q === 0); for (let k = 0; k < n; k++) {
    const a = fl ? o + k : o + (k + 1) % n, b = fl ? o + (k + 1) % n : o + k, xa = p.x[a], ya = p.y[a], xb = p.x[b], yb = p.y[b]; if ((xa === xb && (xa <= 0 || xa >= 25600)) || (ya === yb && (ya <= 0 || ya >= 25600))) continue; const x0 = xa / 100, y0 = ya / 100, x1 = xb / 100, y1 = yb / 100, l = Math.hypot(x1 - x0, y1 - y0); if (l < .02) continue; if (wet((xa + xb) / 2 + (yb - ya) / l * .35, (ya + yb) / 2 - (xb - xa) / l * .35)) continue; const n2 = Math.ceil(l / 12), cb = T.street ? classes(T).at((x0 + x1) / 2 - 128 - (y1 - y0) / l * .7 * -1, (y0 + y1) / 2 - 128 + (x1 - x0) / l * .7 * -1) : 0, cb2 = T.street ? classes(T).at((x0 + x1) / 2 - 128 - (y1 - y0) / l * .7, (y0 + y1) / 2 - 128 + (x1 - x0) / l * .7) : 0, lw = c => c >= 3 && c <= 5 || c === 11, up = lw(cb) || lw(cb2) ? .035 : 0;   // a kerb stands a little proud of a lawn
    for (let i = 0; i < n2; i++) { const ax = x1 + (x0 - x1) * i / n2, ay = y1 + (y0 - y1) * i / n2, bx = x1 + (x0 - x1) * (i + 1) / n2, by = y1 + (y0 - y1) * (i + 1) / n2, za = T.h(ax, ay), zb = T.h(bx, by); Q.quad(ax - 128, ay - 128, za - .02, bx - 128, by - 128, zb - .02, bx - 128, by - 128, zb + .155 + up, ax - 128, ay - 128, za + .155 + up, L.concrete, c, 0, 0, l / n2 / 2, .1, .72, 1);
      const w = .17, nx = -(by - ay) / (l / n2) * w, ny = (bx - ax) / (l / n2) * w; Q.quad(ax - 128, ay - 128, za + .157 + up, bx - 128, by - 128, zb + .157 + up, bx - 128 + nx, by - 128 + ny, zb + .16 + up, ax - 128 + nx, ay - 128 + ny, za + .16 + up, L.concrete, c, 0, 0, l / n2 / 2, .1); }
  } }
}
function shore(Q, T) {
  const d = T.d; if (!d.sh_n) return; let o = 0; for (const n of d.sh_n) { for (let k = 0; k < n - 1; k++) { const x0 = d.sh_x[o + k] / 100, y0 = d.sh_y[o + k] / 100, x1 = d.sh_x[o + k + 1] / 100, y1 = d.sh_y[o + k + 1] / 100, l = Math.hypot(x1 - x0, y1 - y0); if (l < .05) continue; const z0 = T.h(x0, y0) + .16, z1 = T.h(x1, y1) + .16, u = l / 4, v = (Math.max(z0, z1) + 4) / 4; Q.quad(x0 - 128, y0 - 128, -4, x1 - 128, y1 - 128, -4, x1 - 128, y1 - 128, z1, x0 - 128, y0 - 128, z0, L.stone, [150, 144, 134], 0, 0, u, v); Q.quad(x1 - 128, y1 - 128, -4, x0 - 128, y0 - 128, -4, x0 - 128, y0 - 128, z0, x1 - 128, y1 - 128, z1, L.stone, [150, 144, 134], 0, 0, u, v); } o += n; }
}
export const inPoly = (p, X, Y) => { let c = false; for (const [o, n] of p.r) for (let i = 0, j = n - 1; i < n; j = i++) { const xi = p.x[o + i], yi = p.y[o + i], xj = p.x[o + j], yj = p.y[o + j]; if ((yi > Y) !== (yj > Y) && X < (xj - xi) * (Y - yi) / (yj - yi) + xi) c = !c; } return c; };
function decks(Q, C, T) {
  if (!T.dz) return; const D = (x, y) => T.h(x, y, T.dz), gp = rings(T.d, 'g_');
  for (const p of rings(T.d, 'd_')) {
    const g = G[p.c], xy = [], holes = []; for (let q = 0; q < p.r.length; q++) { if (q) holes.push(xy.length / 2); const [o, n] = p.r[q]; for (let k = 0; k < n; k++) xy.push(p.x[o + k] / 100, p.y[o + k] / 100); }
    const t = earcut(xy, holes), rail = p.c === 34, B = p.c === 35, th = B ? .3 : rail ? .5 : p.c === 33 ? .35 : 1.25; if (rail) continue;   // open steel structure comes from the rail mesher
    for (let k = 0; k < t.length; k += 3) { const a = t[k] * 2, b = t[k + 1] * 2, c = t[k + 2] * 2, s = (xy[b] - xy[a]) * (xy[c + 1] - xy[a + 1]) - (xy[b + 1] - xy[a + 1]) * (xy[c] - xy[a]); if (Math.abs(s) < 1e-4) continue; const q = s > 0 ? [xy[a], xy[a + 1], xy[b], xy[b + 1], xy[c], xy[c + 1]] : [xy[a], xy[a + 1], xy[c], xy[c + 1], xy[b], xy[b + 1]]; drape(Q, q, D, g, CELL, false); const n0 = Q.n; drape(Q, [q[0], q[1], q[4], q[5], q[2], q[3]], (x, y) => D(x, y) - th, [L.concrete, 5, [128, 124, 118]], 16, true); for (let i = n0; i < Q.n; i++) for (let v = 0; v < 4; v++) Q.c[i * 80 + v * 20 + 10] = -127; }
    for (const [o, n] of p.r) for (let k = 0; k < n; k++) {
      const a = o + k, b = o + (k + 1) % n, xa = p.x[a], ya = p.y[a], xb = p.x[b], yb = p.y[b]; if ((xa === xb && (xa <= 0 || xa >= 25600)) || (ya === yb && (ya <= 0 || ya >= 25600))) continue; const x0 = xa / 100, y0 = ya / 100, x1 = xb / 100, y1 = yb / 100, l = Math.hypot(x1 - x0, y1 - y0); if (l < .05) continue; const n2 = Math.ceil(l / 10), ux = (x1 - x0) / l, uy = (y1 - y0) / l, up = B ? 0 : p.c === 33 ? 0 : .85;
      for (let i = 0; i < n2; i++) {
        const ax = x0 + (x1 - x0) * i / n2, ay = y0 + (y1 - y0) * i / n2, bx = x0 + (x1 - x0) * (i + 1) / n2, by = y0 + (y1 - y0) * (i + 1) / n2, za = D(ax, ay), zb = D(bx, by), ga = T.h(ax, ay), gb = T.h(bx, by), low = za - ga < .5 && zb - gb < .5, col = B ? [140, 122, 100] : [168, 164, 156]; if (low && !B) continue;
        Q.quad(ax - 128, ay - 128, za - th, bx - 128, by - 128, zb - th, bx - 128, by - 128, zb + up, ax - 128, ay - 128, za + up, L.concrete, col, 0, 0, l / n2 / 4, .4); if (up) { const w = .3; Q.quad(bx - 128 - uy * -w, by - 128 + ux * -w * -1, zb, ax - 128 + uy * w, ay - 128 + ux * w, za, ax - 128 + uy * w, ay - 128 + ux * w, za + up, bx - 128 + uy * w, by - 128 + ux * w, zb + up, L.concrete, col, 0, 0, l / n2 / 4, .2); Q.quad(ax - 128, ay - 128, za + up, bx - 128, by - 128, zb + up, bx - 128 - uy * w, by - 128 + ux * w, zb + up, ax - 128 - uy * w, ay - 128 + ux * w, za + up, L.concrete, col, 0, 0, l / n2 / 4, .1); }
        else if (za - ga > .55 || p.c === 33) { C.quad(ax - 128, ay - 128, za, bx - 128, by - 128, zb, bx - 128, by - 128, zb + 1.05, ax - 128, ay - 128, za + 1.05, p.c === 33 ? L.chain : L.bars, p.c === 33 ? [160, 162, 160] : [186, 188, 186], 0, 0, l / n2 / 1.6, 1); C.bar(ax - 128, ay - 128, za + 1.05, bx - 128, by - 128, zb + 1.05, .035, L.plain, [190, 192, 190]); }
      }
    }
    // piers under the deck, kept off the roadway they stand beside
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const [o, n] = p.r[0]; for (let k = o; k < o + n; k++) { x0 = Math.min(x0, p.x[k]); x1 = Math.max(x1, p.x[k]); y0 = Math.min(y0, p.y[k]); y1 = Math.max(y1, p.y[k]); } const st = B ? 600 : p.c === 33 ? 1400 : 1500, r = B ? .16 : p.c === 33 ? .25 : .62;
    for (let y = Math.ceil(y0 / st) * st; y < y1; y += st) for (let x = Math.ceil(x0 / st) * st; x < x1; x += st) { const X = x + (hash(x, y) % 100 - 50) * (B ? 0 : 3), Y = y + (hash(y, x) % 100 - 50) * (B ? 0 : 3); if (!inPoly(p, X, Y)) continue; const xm = X / 100, ym = Y / 100, z = T.h(xm, ym), zt = D(xm, ym) - th; if (zt - z < (B ? .4 : 3) || !B && hung(T.cx + xm - 128, T.cy + ym - 128)) continue; if (!B && gp.some(g => g.c === 0 && inPoly(g, X, Y))) continue; if (B) Q.box(xm - 128, ym - 128, 1, 0, 0, 1, -r, r, -r, r, z - .3, zt, L.concrete, [160, 154, 144], 39, .4); else { Q.cyl(xm - 128, ym - 128, z - .3, zt, r, r, 8, L.concrete, [172, 166, 156], false, 1, (zt - z) / 4); Q.box(xm - 128, ym - 128, 1, 0, 0, 1, -r * 2, r * 2, -r * 2, r * 2, zt - .6, zt, L.concrete, [160, 154, 146], 55, .3); } }
  }
}
// Road paint at the city's official sizes (pipeline/lay.py): every mark is a strip that follows the road surface, on the ground or on a deck.
const YEL = [238, 190, 50], WHT = [240, 240, 234], PER = 12.192, BARS = .9144;
function marks(M, T, cell) {
  const d = T.d; if (!d.mk_t) return; const n = d.mk_t.length, p = d.mk_p, sett = rings(d, 'g_').filter(q => q.c === 18), G0 = (x, y) => T.h(x, y), D0 = T.dz ? (x, y) => T.h(x, y, T.dz) : G0;
  // the drawn surface is flat between grid corners: paint has to clear both it and the true slope
  const on = (F, cl) => (x, y) => { const i = Math.floor(x / cl) * cl, j = Math.floor(y / cl) * cl, u = (x - i) / cl, v = (y - j) / cl; return Math.max(F(x, y), (F(i, j) * (1 - u) + F(i + cl, j) * u) * (1 - v) + (F(i, j + cl) * (1 - u) + F(i + cl, j + cl) * u) * v) + .016; }, hg = on(G0, cell), hd = on(D0, CELL);
  // o: v0 start of the pattern, u0/u1 part of the texture across, ac bars run across the strip, sk their slant, v1 end of the pattern
  const strip = (x0, y0, x1, y1, w, lay, c, vs, H, o = {}) => {
    const l = Math.hypot(x1 - x0, y1 - y0); if (l < .04) return; const ux = (x1 - x0) / l, uy = (y1 - y0) / l, sk = o.sk || 0, cs = Math.cos(sk), sn = Math.sin(sk), nx = -uy * cs + ux * sn, ny = ux * cs + uy * sn, hw = w / 2, u0 = o.u0 ?? 0, u1 = o.u1 ?? 1, v0 = o.v0 || 0, X = (t, s) => x0 + ux * t + nx * s, Y = (t, s) => y0 + uy * t + ny * s, z = t => H(X(t, 0), Y(t, 0));
    const go = (a, b, za, zb) => { if (b - a > 1.2) { const m = (a + b) / 2, zm = z(m), q1 = z(a * .75 + b * .25), q3 = z(a * .25 + b * .75); if (b - a > 40 || Math.abs(zm - (za + zb) / 2) > .008 || Math.abs(q1 - za * .75 - zb * .25) > .008 || Math.abs(q3 - za * .25 - zb * .75) > .008) { go(a, m, za, zm); go(m, b, zm, zb); return; } }
      const e = (v0 + a / vs) % 1, f = e + (b - a) / vs, V = [[a, hw], [a, -hw], [b, -hw], [b, hw]].map(([t, s]) => [X(t, s), Y(t, s)]); M.quad(V[0][0] - 128, V[0][1] - 128, H(...V[0]), V[1][0] - 128, V[1][1] - 128, H(...V[1]), V[2][0] - 128, V[2][1] - 128, H(...V[2]), V[3][0] - 128, V[3][1] - 128, H(...V[3]), lay, c, u0, o.v1 === undefined ? e : v0 + (o.v1 - v0) * a / l, u1, o.v1 === undefined ? f : v0 + (o.v1 - v0) * b / l);
      if (o.ac) { const q = (M.n - 1) * 40, S = M.s; for (const [k, u, v] of [[0, e, 1], [1, e, 0], [2, f, 0], [3, f, 1]]) { S[q + k * 10 + 6] = u * 256; S[q + k * 10 + 7] = v * 256; } } }; go(0, l, z(0), z(l));
  };
  for (let k = 0; k < n; k++) {
    const x0 = p[k] / 100, y0 = p[n + k] / 100, x1 = p[2 * n + k] / 100, y1 = p[3 * n + k] / 100, ty = d.mk_t[k] & 63, H = d.mk_t[k] & 64 ? hd : hg, W = d.mk_w[k], v = d.mk_v ? d.mk_v[k] : 0, r = (k * 37 & 7) / 8; if (sett.length && ty !== 12 && ty !== 13 && sett.some(q => inPoly(q, (x0 + x1) * 50, (y0 + y1) * 50))) continue;
    switch (ty) {
      case 0: strip(x0, y0, x1, y1, W / 100, L.solidpaint, WHT, 4, H, { v0: r, u0: r, u1: r + W * .005 }); break;
      case 1: strip(x0, y0, x1, y1, W / 100, L.dash, WHT, PER, H, { v0: v / 255, u0: r, u1: r + .06 }); break;
      case 2: strip(x0, y0, x1, y1, W / 100, L.dyel, W3, 5, H, { v0: r }); break;
      case 3: strip(x0, y0, x1, y1, W / 10, L.solidpaint, [92, 160, 104], 5, H); break;
      case 4: strip(x0, y0, x1, y1, W / 100, L.solidpaint, WHT, 3, H, { v0: r, u0: r, u1: r + .25 }); break;
      case 5: strip(x0, y0, x1, y1, W / 100, L.pave0 + (v >> 2), WHT, 1, H, { u0: (v & 1) / 2, u1: (v & 1) / 2 + .5, v0: (v >> 1 & 1) / 2, v1: (v >> 1 & 1) / 2 + .5 }); break;
      case 6: strip(x0, y0, x1, y1, W / 100, L.solidpaint, YEL, 4, H, { v0: r, u0: r, u1: r + W * .005 }); break;
      case 10: strip(x0, y0, x1, y1, W / 10, L.zebra, WHT, BARS, H, { ac: 1, sk: (v - 128) / 100 }); break; case 11: strip(x0, y0, x1, y1, W / 10, L.xline, WHT, 3, H); break;
      case 12: strip(x0, y0, x1, y1, W / 10 || 1.2, L.ventgrate, W3, 2, H); break; case 14: strip(x0, y0, x1, y1, W / 10 || 3.2, L.solidpaint, [158, 66, 58], 5, H); break;
    }
  }
}
// speed humps: a real 9 cm rise across the carriageway with shark's teeth on both approaches
function hump(Q, M, T) {
  const d = T.d; if (!d.mk_t) return; const n = d.mk_t.length, p = d.mk_p; for (let k = 0; k < n; k++) { if (d.mk_t[k] !== 13) continue; const x0 = p[k] / 100, y0 = p[n + k] / 100, x1 = p[2 * n + k] / 100, y1 = p[3 * n + k] / 100, l = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / l, uy = (y1 - y0) / l, nx = -uy, ny = ux, m = Math.max(2, Math.round(l / 1.5)), S = 6, W = 1.8, z = (a, s) => { const X = x0 + ux * a + nx * s, Y = y0 + uy * a + ny * s, e = Math.min(1, Math.min(a, l - a) / .4); return [X - 128, Y - 128, T.h(X, Y) + .012 + .09 * e * Math.max(0, Math.cos(s / W * 1.5708))]; };
    for (let i = 0; i < m; i++) for (let j = 0; j < S; j++) { const a = l * i / m, b = l * (i + 1) / m, s = W * (2 * j / S - 1), t = W * (2 * (j + 1) / S - 1); Q.quad(...z(a, s), ...z(b, s), ...z(b, t), ...z(a, t), L.asphalt, [226, 224, 222], a / 7, s / 7 + .5, b / 7, t / 7 + .5); }
    for (const s of [1, -1]) for (let i = 0; i < m; i++) { const a = l * (i + .12) / m, b = l * (i + .88) / m, up = q => { q[2] += .012; return q; }; s > 0 ? M.quad(...up(z(b, 1.7)), ...up(z(a, 1.7)), ...up(z(a, .5)), ...up(z(b, .5)), L.humpmark, [240, 240, 234]) : M.quad(...up(z(a, -1.7)), ...up(z(b, -1.7)), ...up(z(b, -.5)), ...up(z(a, -.5)), L.humpmark, [240, 240, 234]); }
  }
}
