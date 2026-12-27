// Every building in the city as a prism, always loaded. Walls are one 20-byte instance each, roofs a small mesh.
//  wall: i16 x0,y0,x1,y1 (1/20 m) | i16 z(dm) u16 h(dm) u16 rgb565 u16 rise | u8 tile, arch, floors, seed
//  roof: i16 x,y,z,  u16 rgb565, u8 tile, shade, seed, -
import earcut from '../../vendor/earcut.js';
const TH = [600, 300, 200, 150, 120, 100, 80, 60, 40, 0];
export function far(d) {
  const N = d.n.length, wb = new ArrayBuffer(d.x.length * 40), wi = new Int16Array(wb), wu = new Uint16Array(wb), wc = new Uint8Array(wb), rv = [], ri = []; let v = 0, w = 0, mz = 0, ctx = 0;
  const X = d.x, Y = d.y; let cap = d.x.length * 2, rb = new ArrayBuffer(cap * 12), r16 = new Int16Array(rb), r8 = new Uint8Array(rb), nv = 0;
  const pv = (x, y, z, c, t, s, k) => { if (nv >= cap) { cap *= 2; const b = new ArrayBuffer(cap * 12); new Uint8Array(b).set(r8); rb = b; r16 = new Int16Array(b); r8 = new Uint8Array(b); } const o = nv * 6; r16[o] = x; r16[o + 1] = y; r16[o + 2] = z; r16[o + 3] = c; const q = nv * 12; r8[q + 8] = t; r8[q + 9] = s; r8[q + 10] = k; r8[q + 11] = ctx; return nv++; };
  // which 512 m block each building stands in, so whole blocks out of sight or drawn in full detail can be left out
  const bk = new Uint8Array(N), vo = new Uint32Array(N), sp = new Uint32Array(N * 4), blk = []; for (let b = 0, q = 0; b < N; b++) { vo[b] = q; const c = v => Math.max(0, Math.min(3, Math.floor((v / 20 + 1024) / 512))); bk[b] = c(X[q]) + c(Y[q]) * 4; q += d.n[b]; }
  for (let g = 0; g < 16; g++) { const cut = [], rcut = [], w0 = w, r0 = ri.length; let th = 0, bz = -1e9, bl = 1e9; for (let b = 0; b < N; b++) { if (bk[b] !== g) continue; v = vo[b];
    const n = d.n[b], h = d.h[b], z = d.z[b], t = d.t[b], a = d.s[b], pit = a & 64, sd = (b * 37 + (X[v] & 255)) & 255; ctx = a >> 7; while (th < TH.length && h < TH[th]) { cut.push(w - w0); rcut.push(ri.length - r0); th++; } if (z + h > mz) mz = z + h; if (z + h > bz) bz = z + h; if (z < bl) bl = z;
    sp[b * 4] = w; sp[b * 4 + 2] = ri.length; for (let k = 0; k < n; k++) { if (d.q[v + k]) continue; const m = v + (k + 1) % n, o = w * 10; wi[o] = X[v + k]; wi[o + 1] = Y[v + k]; wi[o + 2] = X[m]; wi[o + 3] = Y[m]; wi[o + 4] = z; wu[o + 5] = h; wu[o + 6] = d.w[b]; wu[o + 7] = 0; const c = w * 20; wc[c + 16] = t; wc[c + 17] = a & 191; wc[c + 18] = d.f[b]; wc[c + 19] = sd; w++; }
    const zt = z + h, rc = d.r[b];
    if (pit && n === 4) {                              // gable: ridge along the long axis
      const zr = zt + d.rd[b], mx = (a, c) => (X[v + a] + X[v + c]) / 2, my = (a, c) => (Y[v + a] + Y[v + c]) / 2, A = [mx(0, 3), my(0, 3)], B = [mx(1, 2), my(1, 2)], tri = (p, q, r, s, c) => { const i0 = pv(p[0], p[1], p[2], c, t, s, sd), i1 = pv(q[0], q[1], q[2], c, t, s, sd), i2 = pv(r[0], r[1], r[2], c, t, s, sd); ri.push(i0, i1, i2); }, V = k => [X[v + k], Y[v + k], zt], R0 = [...A, zr], R1 = [...B, zr];
      tri(V(0), V(1), R1, 1, rc); tri(V(0), R1, R0, 1, rc); tri(V(2), V(3), R0, 2, rc); tri(V(2), R0, R1, 2, rc); tri(V(1), V(2), R1, 3, d.w[b]); tri(V(3), V(0), R0, 3, d.w[b]);
    } else { const i0 = nv; for (let k = 0; k < n; k++) pv(X[v + k], Y[v + k], zt, rc, t, 0, sd); if (n === 4) ri.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); else if (n === 3) ri.push(i0, i0 + 1, i0 + 2); else { const f = []; for (let k = 0; k < n; k++) f.push(X[v + k], Y[v + k]); for (const q of earcut(f)) ri.push(i0 + q); } }
    sp[b * 4 + 1] = w; sp[b * 4 + 3] = ri.length; }
    while (th <= TH.length) { cut.push(w - w0); rcut.push(ri.length - r0); th++; } if (w > w0 || ri.length > r0) blk.push({ g, w0, r0, cut, rcut, top: bz / 10, low: bl / 10 }); }
  // from kilometres off only the tall ones matter: those once more, all in one run
  const tall = { g: 16, w0: w, r0: ri.length, cut: [], rcut: [] }; { let th = 0; for (let b = 0; b < N && d.h[b] >= 120; b++) { while (th < TH.length && d.h[b] < TH[th]) { tall.cut.push(w - tall.w0); tall.rcut.push(ri.length - tall.r0); th++; } const o = b * 4; wc.copyWithin(w * 20, sp[o] * 20, sp[o + 1] * 20); w += sp[o + 1] - sp[o]; for (let k = sp[o + 2]; k < sp[o + 3]; k++) ri.push(ri[k]); } while (th <= TH.length) { tall.cut.push(w - tall.w0); tall.rcut.push(ri.length - tall.r0); th++; } }
  let trees = null, nt = 0, to = null; if (d.tx) { nt = d.tx.length; trees = new ArrayBuffer(nt * 12); const a = new Int16Array(trees), u = new Uint8Array(trees); to = new Uint32Array(65); for (let k = 0; k < nt; k++) to[(d.tt[k] & 63) + 1]++; for (let k = 0; k < 64; k++) to[k + 1] += to[k]; const at = to.slice(); for (let k = 0; k < nt; k++) { const s = at[d.tt[k] & 63]++; a[s * 6] = d.tx[k]; a[s * 6 + 1] = d.ty[k]; a[s * 6 + 2] = d.tz[k]; const q = s * 12; u[q + 8] = d.tt[k]; u[q + 9] = d.tk[k]; u[q + 10] = d.th[k]; u[q + 11] = d.tr[k]; } }
  const wall = wb.slice(0, w * 20), roof = rb.slice(0, nv * 12), idx = new Uint32Array(ri).buffer; return [{ wall, roof, idx, nw: w, ni: ri.length, blk, tall, N, top: mz / 10, trees, nt, to }, trees ? [wall, roof, idx, trees] : [wall, roof, idx]];
}
export { TH };
