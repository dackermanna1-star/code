// Dynamic global illumination: a probe per grid cell gathers radiance by marching rays through the wall lattice.
// Damage changes wall permeability, so light floods through new holes within a few hundred milliseconds.
import { half } from '../engine/math.js';
let nx, ny, nz, ox, oy, oz, cx, cy, cz, N, GN, L, MT, pal, sun = null, sky = null, lamps = [], energy = 0, E0, E1, B, SF, DL, DV, busy = false, pass = 0, pool = [];
const gi = (i, j, k) => i + 53 * (j + 36 * k);
onmessage = e => {
  const m = e.data;
  if (m.t === 'init') { ({ nx, ny, nz, ox, oy, oz, cx, cy, cz } = m.g); N = nx * ny * nz; GN = 53 * 36 * 31; E0 = new Float32Array(N * 3); E1 = new Float32Array(N * 3); B = [0, 1, 2].map(() => new Float32Array(GN * 6)); SF = [0, 1, 2].map(() => new Float32Array(GN * 2)); DL = new Float32Array(N * 3); DV = new Float32Array(N * 3); pal = m.pal; }
  if (m.t === 'grid') { L = m.light; MT = m.mat; sunFaces(); direct(); energy = Math.max(energy, m.hard ? 26 : 12); }
  if (m.t === 'env') { sun = m.sun; sky = m.sky; if (L) { sunFaces(); energy = 26; } }
  if (m.t === 'lamps') { lamps = m.lamps; if (L) { direct(); energy = Math.max(energy, m.soft ? 3 : 12); } }
  if (m.t === 'free') pool.push(m.b);
  if (!busy) { busy = true; setTimeout(loop, 0); }
};
function loop() { if (!L || !sun || energy <= 0) { busy = false; return; } gather(); energy--; post(); setTimeout(loop, energy > 8 ? 0 : 12); }
/** transmittance along a segment given in grid units */
function vis(x, y, z, dx, dy, dz, tmax) {
  let i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); const si = dx > 0 ? 1 : -1, sj = dy > 0 ? 1 : -1, sk = dz > 0 ? 1 : -1, tx = Math.abs(1 / dx), ty = Math.abs(1 / dy), tz = Math.abs(1 / dz); let ax = (dx > 0 ? i + 1 - x : x - i) * tx, ay = (dy > 0 ? j + 1 - y : y - j) * ty, az = (dz > 0 ? k + 1 - z : z - k) * tz, v = 1; if (!(tx < 1e9)) ax = 1e9; if (!(ty < 1e9)) ay = 1e9; if (!(tz < 1e9)) az = 1e9;
  for (let n = 0; n < 120; n++) { if (ax < ay && ax < az) { if (ax > tmax) return v; v *= L[0][gi(si > 0 ? i + 1 : i, j, k)] / 255; i += si; ax += tx; } else if (ay < az) { if (ay > tmax) return v; v *= L[1][gi(i, sj > 0 ? j + 1 : j, k)] / 255; j += sj; ay += ty; } else { if (az > tmax) return v; v *= L[2][gi(i, j, sk > 0 ? k + 1 : k)] / 255; k += sk; az += tz; } if (v < .02) return 0; if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return v; }
  return v;
}
function sunFaces() {
  for (const s of SF) s.fill(0); if (!sun || !sun.on || !L) return; const d = [sun.d[0] / cx, sun.d[1] / cy, sun.d[2] / cz], l = Math.hypot(...d), D = d.map(v => v / l);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const f = gi(i, j, k); for (let a = 0; a < 3; a++) { if (L[a][f] > 250) continue; const c = sun.d[a]; const s = c > 0 ? 1 : 0; let v = 0; for (let q = 0; q < 4; q++) { const u = (q & 1) ? .75 : .25, w = (q >> 1) ? .75 : .25, e = s ? .03 : -.03; const x = i + (a === 0 ? e : u), y = j + (a === 1 ? e : a === 0 ? u : w), z = k + (a === 2 ? e : w); if (x < 0 || y < 0 || z < 0) continue; v += vis(x, y, z, D[0], D[1], D[2], 1e8); } SF[a][f * 2 + s] = v * .25 * Math.abs(c); } }
}
function direct() { // lamps: incoming radiance direction + colour per cell
  DL.fill(0); DV.fill(0); if (XL) { XL.fill(0); XV.fill(0); } has = false;
  for (const m of lamps) { const R = m.R, x = (m.x - ox) / cx, y = (m.y - oy) / cy, z = (m.z - oz) / cz; for (let k = Math.max(0, Math.floor(z - R / cz)); k < Math.min(nz, z + R / cz); k++) for (let j = Math.max(0, Math.floor(y - R / cy)); j < Math.min(ny, y + R / cy); j++) for (let i = Math.max(0, Math.floor(x - R / cx)); i < Math.min(nx, x + R / cx); i++) {
    const px = i + .5, py = j + .5, pz = k + .5, wx = (px - x) * cx, wy = (py - y) * cy, wz = (pz - z) * cz, d2 = wx * wx + wy * wy + wz * wz; if (d2 > R * R) continue; const dx = x - px, dy = y - py, dz = z - pz, l = Math.hypot(dx, dy, dz) || 1e-3; const v = l < .9 ? 1 : vis(px, py, pz, dx / l, dy / l, dz / l, l); if (v < .02) continue; let q = d2 / (R * R); const a = (1 - q * q) ** 2 / (d2 + .25) * v * v, w = Math.sqrt(d2) + 1e-3, c = i + nx * (j + ny * k), lum = (m.r * .3 + m.g * .6 + m.b * .1) * a; DL[c * 3] += m.r * a; DL[c * 3 + 1] += m.g * a; DL[c * 3 + 2] += m.b * a; DV[c * 3] -= wx / w * lum; DV[c * 3 + 1] -= wy / w * lum; DV[c * 3 + 2] -= wz / w * lum; if (!m.px) { c3(c, m, a, wx / w, wy / w, wz / w); } } }
}
let XL = null, XV = null, has = false; // direct light of lamps that are NOT evaluated per pixel
function c3(c, m, a, x, y, z) { XL ||= new Float32Array(N * 3); XV ||= new Float32Array(N * 3); has = true; const k = a * .5; XL[c * 3] += m.r * k; XL[c * 3 + 1] += m.g * k; XL[c * 3 + 2] += m.b * k; const l = (m.r * .3 + m.g * .6 + m.b * .1) * k; XV[c * 3] -= x * l; XV[c * 3 + 1] -= y * l; XV[c * 3 + 2] -= z * l; }
function radiosity() { // outgoing radiance of each side of every solid face
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const f = gi(i, j, k), c = i + nx * (j + ny * k); for (let a = 0; a < 3; a++) { const o = L[a][f]; if (o > 250) continue; const st = a === 0 ? 1 : a === 1 ? nx : nx * ny, lo = (a === 0 ? i : a === 1 ? j : k) > 0 ? c - st : -1;
    for (let s = 0; s < 2; s++) { const q = s ? c : lo, b = B[a], w = f * 6 + s * 3; if (q < 0) { b[w] = b[w + 1] = b[w + 2] = 0; continue; } const p = MT[a][f * 2 + s] * 3, n = s ? 1 : -1, ind = Math.max(.1, 1 + E1[q * 3 + a] * n), S = SF[a][f * 2 + s], lum = DL[q * 3] * .3 + DL[q * 3 + 1] * .6 + DL[q * 3 + 2] * .1, dv = lum > 1e-5 ? Math.max(0, DV[q * 3 + a] * n / lum) : 0; for (let h = 0; h < 3; h++) b[w + h] = pal[p + h] * (E0[q * 3 + h] * ind + sun.c[h] * S * .32 + DL[q * 3 + h] * dv); } } }
}
function gather() {
  radiosity(); pass++; const R = 30, dx = [], dy = [], dz = [], a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  for (let r = 0; r < R; r++) { const y = 1 - (r + .5) * 2 / R, h = Math.sqrt(1 - y * y), t = r * 2.399963; let X = Math.cos(t) * h, Z = Math.sin(t) * h, Y = y; const x1 = X * ca - Z * sa, z1 = X * sa + Z * ca, y2 = Y * cb - z1 * sb, z2 = Y * sb + z1 * cb; dx.push(x1); dy.push(y2); dz.push(z2); }
  const SK = dx.map((_, r) => { const y = Math.max(dy[r], 0), t = y ** .42; return dy[r] > -.02 ? [0, 1, 2].map(h => sky.h[h] + (sky.z[h] - sky.h[h]) * t) : sky.g; }), hy = pass < 3 ? 1 : energy > 8 ? .35 : .18, Bx = B[0], By = B[1], Bz = B[2], Lx = L[0], Ly = L[1], Lz = L[2];
  for (let k = 0, c = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, c++) {
    let r0 = 0, g0 = 0, b0 = 0, vx = 0, vy = 0, vz = 0;
    for (let r = 0; r < R; r++) {
      const ux = dx[r], uy = dy[r], uz = dz[r], X = ux / cx, Y = uy / cy, Z = uz / cz, si = X > 0 ? 1 : -1, sj = Y > 0 ? 1 : -1, sk = Z > 0 ? 1 : -1, tx = Math.abs(1 / X), ty = Math.abs(1 / Y), tz = Math.abs(1 / Z); let ax = tx * .5, ay = ty * .5, az = tz * .5, I = i, J = j, K = k, T = 1, R_ = 0, G_ = 0, B_ = 0;
      for (let n = 0; n < 72; n++) { let f, o, b, w; if (ax < ay && ax < az) { f = gi(si > 0 ? I + 1 : I, J, K); o = Lx[f]; if (o < 250) { b = Bx; w = f * 6 + (si > 0 ? 0 : 3); } I += si; ax += tx; } else if (ay < az) { f = gi(I, sj > 0 ? J + 1 : J, K); o = Ly[f]; if (o < 250) { b = By; w = f * 6 + (sj > 0 ? 0 : 3); } J += sj; ay += ty; } else { f = gi(I, J, sk > 0 ? K + 1 : K); o = Lz[f]; if (o < 250) { b = Bz; w = f * 6 + (sk > 0 ? 0 : 3); } K += sk; az += tz; }
        if (o < 250) { const q = T * (1 - o / 255); R_ += b[w] * q; G_ += b[w + 1] * q; B_ += b[w + 2] * q; T *= o / 255; if (T < .03) break; }
        if (I < 0 || J < 0 || K < 0 || I >= nx || J >= ny || K >= nz) { const s = SK[r]; R_ += s[0] * T; G_ += s[1] * T; B_ += s[2] * T; break; } }
      r0 += R_; g0 += G_; b0 += B_; const l = R_ * .3 + G_ * .6 + B_ * .1; vx += ux * l; vy += uy * l; vz += uz * l;
    }
    const q = c * 3; r0 /= R; g0 /= R; b0 /= R; let l = r0 * .3 + g0 * .6 + b0 * .1; vx /= R; vy /= R; vz /= R; if (l > 1e-6) { vx *= 2 / l; vy *= 2 / l; vz *= 2 / l; } else vx = vy = vz = 0;
    E0[q] += (r0 - E0[q]) * hy; E0[q + 1] += (g0 - E0[q + 1]) * hy; E0[q + 2] += (b0 - E0[q + 2]) * hy; E1[q] += (vx - E1[q]) * hy; E1[q + 1] += (vy - E1[q + 1]) * hy; E1[q + 2] += (vz - E1[q + 2]) * hy;
  }
}
function post() {
  const b = pool.pop() || { a: new Uint16Array(N * 4), b: new Uint16Array(N * 4) }, X = has ? XL : null;
  for (let c = 0; c < N; c++) { const q = c * 3, o = c * 4; let r = E0[q], g = E0[q + 1], u = E0[q + 2], x = E1[q], y = E1[q + 1], z = E1[q + 2]; if (X && X[q] + X[q + 1] > 1e-5) { const l0 = r * .3 + g * .6 + u * .1, l1 = X[q] * .3 + X[q + 1] * .6 + X[q + 2] * .1, s = l0 + l1; r += X[q]; g += X[q + 1]; u += X[q + 2]; x = (x * l0 + XV[q] * 1.6) / s; y = (y * l0 + XV[q + 1] * 1.6) / s; z = (z * l0 + XV[q + 2] * 1.6) / s; } b.a[o] = half(r); b.a[o + 1] = half(g); b.a[o + 2] = half(u); b.a[o + 3] = 0; const l = Math.hypot(x, y, z), m = l > 1.6 ? 1.6 / l : 1; b.b[o] = half2(x * m); b.b[o + 1] = half2(y * m); b.b[o + 2] = half2(z * m); b.b[o + 3] = 0; }
  postMessage({ t: 'gi', b, left: energy }, [b.a.buffer, b.b.buffer]);
}
const half2 = v => half(Math.abs(v)) | (v < 0 ? 0x8000 : 0);
