// Railways: riveted elevated structure with arched brackets, open tie decks that let the light through,
// rails and third rail, platforms, windscreens and canopies.
import { hbox } from './hard.js';
import { L } from '../layers.js';
import { QB, hash, mul } from '../qb.js';
import { hung } from './tile.js';
const RUST = [104, 78, 62], RAIL = [176, 170, 164], TIE = [116, 100, 86];
export const elColor = (y, seed) => y < 3500 ? [122, 154, 146] : y > 9000 ? [158, 156, 132] : hash(seed, 3) & 1 ? [134, 150, 128] : [150, 156, 146];   // peeling sea-green in the south, buff over Broadway
export function rail(T, wy) {
  const Q = new QB(3000), C = new QB(800), d = T.d; Q.z0 = C.z0 = Math.round(T.h(128, 128)) + 60; const col = elColor(wy, 7);
  if (d.tk_k) {
    let o = 0; const N = d.tk_p.length / 3, X = k => d.tk_p[k] / 100 - 128, Y = k => d.tk_p[N + k] / 100 - 128, Z = k => d.tk_p[2 * N + k] / 100;
    for (let t = 0; t < d.tk_k.length; t++) {
      const n = d.tk_n[t], el = d.tk_k[t]; let run = 0; const nr = k => { const a = Math.max(o, k - 1), b = Math.min(o + n - 1, k + 1), dx = X(b) - X(a), dy = Y(b) - Y(a), l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; };
      for (let k = o; k < o + n - 1; k++) {
        const [ax, ay] = nr(k), [bx, by] = nr(k + 1), x0 = X(k), y0 = Y(k), x1 = X(k + 1), y1 = Y(k + 1), z0 = Z(k), z1 = Z(k + 1), l = Math.hypot(x1 - x0, y1 - y0), P = (e, s, h) => e ? [x1 + bx * s, y1 + by * s, z1 + h] : [x0 + ax * s, y0 + ay * s, z0 + h];
        const w = 1.32, v0 = run / 3.4 % 32, v1 = v0 + l / 3.4; C.quad(...P(0, w, .02), ...P(0, -w, .02), ...P(1, -w, .02), ...P(1, w, .02), L.ties, TIE, 0, v0, 1, v1); if (el) C.quad(...P(0, -w, -.16), ...P(0, w, -.16), ...P(1, w, -.16), ...P(1, -w, -.16), L.ties, mul(TIE, .7), 0, v0, 1, v1, .7, .7);
        for (const s of [-.7175, .7175]) { Q.quad(...P(0, s + .035, .19), ...P(0, s - .035, .19), ...P(1, s - .035, .19), ...P(1, s + .035, .19), L.plain, RAIL); Q.quad(...P(0, s - .035, .02), ...P(1, s - .035, .02), ...P(1, s - .035, .19), ...P(0, s - .035, .19), L.plain, RUST); Q.quad(...P(1, s + .035, .02), ...P(0, s + .035, .02), ...P(0, s + .035, .19), ...P(1, s + .035, .19), L.plain, RUST); }
        const s = 1.32; Q.quad(...P(0, s + .13, .42), ...P(0, s - .1, .42), ...P(1, s - .1, .42), ...P(1, s + .13, .42), L.plain, [150, 142, 120]); Q.quad(...P(0, s - .1, .2), ...P(1, s - .1, .2), ...P(1, s - .1, .42), ...P(0, s - .1, .42), L.plain, [120, 112, 96]); run += l;
      }
      o += n;
    }
  }
  if (d.po_n) { let o = 0; const p = d.po_p; for (let k = 0; k < d.po_n.length; k++) { portal(Q, C, T, p.subarray(k * 6, k * 6 + 6), d.po_t.subarray(o, o + d.po_n[k])); o += d.po_n[k]; } }
  if (d.bn) for (let k = 0; k < d.bn.length / 15; k++) { const b = d.bn.subarray(k * 15, k * 15 + 15); bent(Q, C, b, col, hung(T.cx + b[0] - 128, T.cy + b[1] - 128)); }
  if (d.sa_n) { let o = 0; const nm = new TextDecoder().decode(d.sa_s).split('\n'), ns = d.sa_n.length; for (let k = 0; k < ns; k++) { const n = d.sa_n[k], p = []; for (let i = 0; i < n; i++) p.push([d.sa_x[o + i] / 100 - 128, d.sa_y[o + i] / 100 - 128]); o += n; station(Q, C, T, p, d.sa_z[k] / 100, d.sa_z[ns + k] / 100, d.sa_k[k], col); } }
  return [Q, C];
}
// the face of a street bridge over an open cut: concrete abutments, a dark opening for every track, the deck edge and its fence
function portal(Q, C, T, p, tr) {
  const [px, py, ux, uy, zf, zs] = p, x = px - 128, y = py - 128, lx = -uy, ly = ux, O = [x, y, lx, ly, -ux, -uy], a = tr[0] - 3, b = tr[tr.length - 1] + 3, c = [158, 152, 142], top = zs + .2, z0 = zf - .6, hd = Math.min(4.7, top - .75 - zf), S = [];
  let s = a; for (const t of tr) { S.push([s, t - 2]); s = t + 2; } S.push([s, b]); for (const [m, n] of S) if (n - m > .1) hbox(Q, 0, O, m, n, -.5, .02, z0, top), Q.box(...O, m, n, -.5, .02, z0, top, L.concrete, c, 1 | 2 | 4, .4);
  for (const t of tr) { Q.box(...O, t - 2, t + 2, -.5, .02, zf + hd, top, L.concrete, c, 1 | 16, .4); Q.box(...O, t - 2.02, t + 2.02, -.52, -.5, z0, zf + hd, L.plain, [13, 13, 15], 1, .4); }
  Q.box(...O, a - .1, b + .1, -.5, .16, top - .55, top + .12, L.concrete, [172, 166, 156], 31, .4);
  // the strip between this face and the street, level with the pavement, and the parapet with its chain-link fence
  const D = 9; Q.box(...O, a, b, -D, .1, top - .3, top - .02, L.concrete, [168, 163, 154], 8 | 2 | 4, .4); hbox(Q, 2, O, a, b, -D, .1, top - .3, top); hbox(Q, 0, O, a, b, -.12, .14, top, top + 2.6);
  const A = [x + lx * a, y + ly * a], B = [x + lx * b, y + ly * b]; Q.box(...O, a, b, -.12, .14, top - .02, top + .75, L.concrete, [176, 171, 162], 63, .4); C.wall(...A, ...B, top + .75, top + 2.6, L.chain, [150, 154, 152], 0, 0, (b - a) / 1.2, 1.55); const n = Math.max(2, Math.round((b - a) / 2.4)); for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n; Q.bar(x + lx * t, y + ly * t, top + .7, x + lx * t, y + ly * t, top + 2.65, .03, L.metal, [140, 144, 142]); } Q.bar(...A, top + 2.62, ...B, top + 2.62, .025, L.metal, [140, 144, 142]);
}
function bent(Q, C, b, col, hg) {
  const [x0, y0, z, ang, l, r, gl, gr, via, x1, y1, z1, l1, r1, a1] = b, x = x0 - 128, y = y0 - 128, u = [Math.cos(ang), Math.sin(ang)], n = [-u[1], u[0]], has = x1 < 1e5, w = l - r, O = [x, y, n[0], n[1], u[0], u[1]], X = x1 - 128, Y = y1 - 128, n1 = has ? [-Math.sin(a1), Math.cos(a1)] : null, A = (s, h) => [x + n[0] * s, y + n[1] * s, z + h], B = (s, h) => [X + n1[0] * s, Y + n1[1] * s, z1 + h], mid = s => (s - r) / w * (l1 - r1) + r1, sag = -.32;
  if (via) {                                           // concrete viaduct
    const c = [176, 170, 158]; if (!hg) for (const s of [l - 1.1, r + 1.1]) Q.box(...O, s - .9, s + .9, -.6, .6, Math.min(gl, gr) - .5, z - .9, L.concrete, c, 47, .3); Q.box(...O, r, l, -.7, .7, z - 2, z - .7, L.concrete, c, 63, .3);
    if (has) { const q = (sa, sb, ha, hb, sc, hc) => Q.quad(...A(sa, ha), ...B(mid(sa), ha), ...B(mid(sb), hb), ...A(sb, hb), L.concrete, c, 0, 0, 4, 1); q(l, l, -.9, .9); Q.quad(...B(r1, -.9), ...A(r, -.9), ...A(r, .9), ...B(r1, .9), L.concrete, c, 0, 0, 4, .5); Q.quad(...A(r, -.1), ...B(r1, -.1), ...B(l1, -.1), ...A(l, -.1), L.gravel, [140, 134, 126], 0, 0, 5, w / 3); Q.quad(...A(l, -.75), ...B(l1, -.75), ...B(r1, -.75), ...A(r, -.75), L.concrete, mul(c, .7), 0, 0, 4, 2); } return;
  }
  const dep = 1.15, top = z + sag, bot = top - dep, cs = w > 6 ? [l - .55, r + .55] : [(l + r) / 2]; if (w > 17) cs.push((l + r) / 2); const g = s => (gl * (s - r) + gr * (l - s)) / w;
  if (!hg) for (const s of cs) {                                // riveted built-up columns on concrete feet
    const zg = g(s), h = bot - zg, k = .21; hbox(Q, 0, O, s - .3, s + .3, -.27, .27, zg - .2, bot); hbox(Q, 0, O, s - .46, s + .46, -.46, .46, zg - .4, zg + .6); Q.box(...O, s - k, s + k, -k, k, zg - .2, bot, L.steel, col, 15, .9); for (const f of [-1, 1]) Q.box(...O, s - .3, s + .3, f > 0 ? k : -k - .04, f > 0 ? k + .04 : -k, zg, bot, L.steel, mul(col, 1.03), 39, .85); Q.box(...O, s - .46, s + .46, -.46, .46, zg - .4, zg + .28, L.concrete, [164, 158, 148], 15, .6); Q.box(...O, s - .34, s + .34, -.34, .34, zg + .28, zg + .62, L.steel, mul(col, .86), 15, .8);
    const R = Math.min(1.7, h * .34); for (const f of [-1, 1]) { const lim = f > 0 ? l - s : s - r; if (lim > .8 || cs.length > 1) arc(Q, x + n[0] * s, y + n[1] * s, n[0] * f, n[1] * f, bot, R, u, col); if (has || f < 0) arc(Q, x + n[0] * s, y + n[1] * s, u[0] * f, u[1] * f, bot - .02, R, n, col); }
  }
  Q.box(...O, r + .1, l - .1, -.2, .2, bot, top - .1, L.steel, col, 55, .8); Q.box(...O, r + .05, l - .05, -.3, .3, bot - .04, bot + .03, L.steel, mul(col, .95), 63, .8); Q.box(...O, r + .05, l - .05, -.3, .3, top - .13, top - .06, L.steel, mul(col, .95), 55, .8);
  if (!has) return; const ns = Math.max(2, Math.round((w - 1.1) / 2.1) + 1);
  for (let i = 0; i < ns; i++) {                       // longitudinal girders
    const s = l - .55 - (w - 1.1) * i / (ns - 1), m = mid(s), out = i === 0 || i === ns - 1, h0 = out ? bot - .02 : top - .8, len = Math.hypot(X - x, Y - y); for (const q of [-.13, .13]) { const a = A(s + q, 0), c = B(m + q, 0); q < 0 ? Q.quad(a[0], a[1], h0, c[0], c[1], h0 + z1 - z, c[0], c[1], top + z1 - z, a[0], a[1], top, L.steel, col, 0, 0, len / 1.2, .9) : Q.quad(c[0], c[1], h0 + z1 - z, a[0], a[1], h0, a[0], a[1], top, c[0], c[1], top + z1 - z, L.steel, col, 0, 0, len / 1.2, .9); } const a = A(s + .22, 0), c = B(m + .22, 0), e = B(m - .22, 0), f = A(s - .22, 0); Q.quad(a[0], a[1], h0, c[0], c[1], h0 + z1 - z, e[0], e[1], h0 + z1 - z, f[0], f[1], h0, L.steel, mul(col, .9), 0, 0, len / 1.2, .35, .75, .75);
  }
  for (const [s, m, f] of [[l, l1, 1], [r, r1, -1]]) { // outer walkway and pipe railing
    const a = A(s, .1), b2 = B(m, .1), c = B(m - f * .75, .1), e = A(s - f * .75, .1); f > 0 ? C.quad(...e, ...c, ...b2, ...a, L.grating, [120, 112, 104], 0, 0, .7, 12) : C.quad(...a, ...b2, ...c, ...e, L.grating, [120, 112, 104], 0, 0, .7, 12); for (const h of [.6, 1.15]) Q.bar(...A(s, h), ...B(m, h), .025, L.plain, mul(col, .9), 5); const len = Math.hypot(X - x, Y - y), k = Math.max(1, Math.round(len / 2.6)); for (let i = 0; i < k; i++) { const t = i / k, p = [a[0] + (b2[0] - a[0]) * t, a[1] + (b2[1] - a[1]) * t, a[2] + (b2[2] - a[2]) * t]; Q.bar(...p, p[0], p[1], p[2] + 1.1, .03, L.plain, mul(col, .9), 5); }
  }
}
function arc(Q, x, y, dx, dy, top, R, n, col) { const N = 5; let p = null; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI / 2, q = [R * (1 - Math.cos(a)) + .2, -R * (1 - Math.sin(a))]; if (p) { const P = (e, s, z) => [x + dx * e + n[0] * s, y + dy * e + n[1] * s, top + z]; Q.quad(...P(p[0], .1, p[1]), ...P(q[0], .1, q[1]), ...P(q[0], -.1, q[1]), ...P(p[0], -.1, p[1]), L.steel, col, 0, 0, .3, .3); for (const s of [-.03, .03]) { const v = [P(p[0], s, p[1]), P(q[0], s, q[1]), P(q[0], s, 0), P(p[0], s, 0)]; s > 0 ? Q.quad(...v[0], ...v[1], ...v[2], ...v[3], L.plain, mul(col, .92)) : Q.quad(...v[3], ...v[2], ...v[1], ...v[0], L.plain, mul(col, .92)); } } p = q; } }
function station(Q, C, T, p, z, g, k, col) {
  const n = p.length, roof = k & 1, up = z - g > 2.5, t = roof ? .28 : .5; let cx = 0, cy = 0, sA = 0; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; cx += a[0] / n; cy += a[1] / n; sA += a[0] * b[1] - b[0] * a[1]; } const P = sA < 0 ? p.slice().reverse() : p; if (!up && !roof) z = Math.max(z, g + .15);
  const f = P.flat(), tr = ear(f); for (let i = 0; i < tr.length; i += 3) { const a = P[tr[i]], b = P[tr[i + 1]], c = P[tr[i + 2]], s = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), [B, D] = s > 0 ? [b, c] : [c, b]; Q.tri(...a, z, ...B, z, ...D, z, roof ? L.tar : L.concrete, roof ? [150, 146, 140] : [182, 178, 168], [a[0] / 4, a[1] / 4, B[0] / 4, B[1] / 4, D[0] / 4, D[1] / 4]); if (up || roof) Q.tri(...a, z - t, ...D, z - t, ...B, z - t, L.plank, roof ? [150, 146, 128] : [120, 112, 100], [a[0] / 3, a[1] / 3, D[0] / 3, D[1] / 3, B[0] / 3, B[1] / 3], .7); }
  let lmax = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); lmax = Math.max(lmax, l); Q.wall(...a, ...b, z - t, z, L.steel, roof ? mul(col, .9) : [214, 184, 70], 0, 0, l / 2, .3); }
  if (!up && !roof) return;
  if (roof) { const zb = z - (up ? 3.4 : 3); for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 3) continue; const m = Math.max(1, Math.round(l / 6)); for (let q = 0; q < m; q++) { const u = (q + .5) / m, px = a[0] + (b[0] - a[0]) * u, py = a[1] + (b[1] - a[1]) * u, dx = (cx - px) * .06, dy = (cy - py) * .06; Q.bar(px + dx, py + dy, zb, px + dx, py + dy, z - t, .08, L.steel, col); } } return; }
  // platform: windscreen along the long edge that faces away from the tracks (the outer one)
  const e = []; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; e.push([Math.hypot(b[0] - a[0], b[1] - a[1]), a, b]); } e.sort((a, b) => b[0] - a[0]); if (e[0][0] < 40) return; const D = q => Math.hypot((q[1][0] + q[2][0]) / 2, (q[1][1] + q[2][1]) / 2);
  const q = [e[0], e[1]].sort((a, b) => T.edgeOut(b) - T.edgeOut(a))[0], [l, a, b] = q, m = Math.round(l / 3); for (let i = 0; i < m; i++) { const u = i / m, v = (i + 1) / m, x0 = a[0] + (b[0] - a[0]) * u, y0 = a[1] + (b[1] - a[1]) * u, x1 = a[0] + (b[0] - a[0]) * v, y1 = a[1] + (b[1] - a[1]) * v; Q.wall(x0, y0, x1, y1, z, z + 1.1, L.metal, col, 0, 0, 1, .4); Q.wall(x1, y1, x0, y0, z, z + 1.1, L.metal, col, 0, 0, 1, .4); if (i % 4) { Q.wall(x0, y0, x1, y1, z + 1.1, z + 2.4, L.metal, mul(col, .9), 0, 0, 1, .5); Q.wall(x1, y1, x0, y0, z + 1.1, z + 2.4, L.metal, mul(col, .9), 0, 0, 1, .5); } if (i % 3 === 0) Q.bar(x0, y0, z, x0, y0, z + 3.1, .06, L.plain, mul(col, .8)); }
}
import earcut from '../../vendor/earcut.js';
const ear = f => earcut(f);
