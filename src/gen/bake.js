// Radiosity-style light baker. Works on a 2.5D occupancy field (0.2 m cells with solid height intervals)
// that is sphere-traced through its distance transform. Produces:
//   lm   RGBA16F irradiance (rgb = steady lights + bounces, a = failing tubes), lightmap atlas
//   dir  RGBA8   dominant light direction + directionality
//   probes  irradiance probes for objects, smoke and particles
//   sdf  distance to the nearest sight-blocking wall, used by every realtime light for soft shadows
import { core, sectorAt, rasterWall, T, CELL } from './layout.js';
import { clamp } from '../core/rng.js';

const PAD = 20;                         // tiles of context around the sector
const RW = [0.66, 0.57, 0.33], RF = [0.4, 0.33, 0.2], RC = [0.72, 0.67, 0.52]; // bounce albedos
export const lampColor = t => { const k = clamp(t); return [1.0 + k * 0.06, 0.97 - k * 0.03, 0.74 - k * 0.27]; };

// ---- float16
const fb = new Float32Array(1), ib = new Int32Array(fb.buffer);
export function toHalf(v) { fb[0] = v; const x = ib[0], e = ((x >> 23) & 255) - 112; if (e <= 0) return 0; if (e > 30) return 0x7bff; return ((x >> 16) & 0x8000) | (e << 10) | ((x >> 13) & 1023); }

// ---- squared euclidean distance transform
function edt(src, nx, nz, out) {
  const INF = 1e7, n = Math.max(nx, nz), f = new Float32Array(n), d = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1);
  const pass = m => { let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20; for (let q = 1; q < m; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; } k = 0; for (let q = 0; q < m; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = (q - r) * (q - r) + f[r]; } };
  for (let i = 0; i < nx * nz; i++) out[i] = src[i] ? 0 : INF;
  for (let x = 0; x < nx; x++) { for (let y = 0; y < nz; y++) f[y] = out[y * nx + x]; pass(nz); for (let y = 0; y < nz; y++) out[y * nx + x] = d[y]; }
  for (let y = 0; y < nz; y++) { const o = y * nx; for (let x = 0; x < nx; x++) f[x] = out[o + x]; pass(nx); for (let x = 0; x < nx; x++) out[o + x] = Math.sqrt(d[x]) * CELL; }
}

// cosine-weighted directions (z up), fixed set: identical error everywhere reads as smooth
const NG = 36, GD = new Float32Array(NG * 3);
for (let i = 0; i < NG; i++) { const u = (i + 0.5) / NG, r = Math.sqrt(u), a = i * 2.399963; GD[i * 3] = r * Math.cos(a); GD[i * 3 + 1] = r * Math.sin(a); GD[i * 3 + 2] = Math.sqrt(1 - u); }
const NS = 44, SD = new Float32Array(NS * 3);
for (let i = 0; i < NS; i++) { const y = 1 - 2 * (i + 0.5) / NS, r = Math.sqrt(1 - y * y), a = i * 2.399963; SD[i * 3] = r * Math.cos(a); SD[i * 3 + 1] = y; SD[i * 3 + 2] = r * Math.sin(a); }

/** st: {lights: Map("x,z" cm -> state), carves: [{x,y,z,r}]} */
export function bake(s, mesh, st) {
  const rx = s.x0 - PAD, rz = s.z0 - PAD, tw = s.W + PAD * 2, td = s.D + PAD * 2, nx = tw * 3, nz = td * 3, ox = rx * T, oz = rz * T, N = nx * nz;
  // ---------------------------------------------------------------- field
  const full = new Uint8Array(N), part = new Uint8Array(N), any = new Uint8Array(N), lo = new Float32Array(N), hi = new Float32Array(N), hlo = new Float32Array(N).fill(9), hhi = new Float32Array(N).fill(-9), H = new Float32Array(tw * td).fill(2.7);
  const secs = new Map(); for (let z = rz; z <= rz + td; z += 12) for (let x = rx; x <= rx + tw; x += 12) { const [i, k] = sectorAt(Math.min(x, rx + tw - 1), Math.min(z, rz + td - 1)); secs.set(i + ',' + k, [i, k]); }
  const Ls = [];
  for (const [i, k] of secs.values()) {
    const c = core(i, k);
    for (let z = Math.max(c.z0, rz); z < Math.min(c.z1, rz + td); z++) for (let x = Math.max(c.x0, rx); x < Math.min(c.x1, rx + tw); x++) H[(z - rz) * tw + x - rx] = c.H[(z - c.z0 + 1) * (c.W + 2) + x - c.x0 + 1];
    for (const l of c.lights) { const q = st.lights.get(Math.round(l.x * 100) + ',' + Math.round(l.z * 100)); const state = q === undefined ? l.st : q; if (state) { const e = lampColor(l.tint), x = l.x - ox, z = l.z - oz; if (x > 0 && z > 0 && x < tw * T && z < td * T) Ls.push({ x: l.x, y: l.y - 0.03, z: l.z, r: e[0] * l.p, g: e[1] * l.p, b: e[2] * l.p, fl: state === 2, R: 8 + Math.max(0, l.y - 2.7) * 2.2, rot: l.rot, half: l.kind === 1 ? 0.3 : 0.6 }); } }
  }
  for (const [i, k] of secs.values()) for (const w of core(i, k).walls) rasterWall(w, ox, oz, nx, nz, (a, b, sArc) => {
    const c = b * nx + a, h = H[((b / 3) | 0) * tw + ((a / 3) | 0)]; let y0 = w.y0; if (w.arch) { const L = Math.hypot(w.bx - w.ax, w.bz - w.az), q = (sArc - L / 2) / (L / 2); y0 = w.arch.spring + w.arch.rise * Math.sqrt(Math.max(0, 1 - q * q)); }
    if (y0 <= 0.02 && w.y1 > h - 0.1) full[c] = 1; else if (part[c]) { lo[c] = Math.min(lo[c], y0); hi[c] = Math.max(hi[c], w.y1); } else { part[c] = 1; lo[c] = y0; hi[c] = w.y1; }
    any[c] = 1;
  });
  for (const v of st.carves) { const a0 = Math.max(0, Math.floor((v.x - v.r - ox) / CELL)), a1 = Math.min(nx - 1, Math.floor((v.x + v.r - ox) / CELL)), b0 = Math.max(0, Math.floor((v.z - v.r - oz) / CELL)), b1 = Math.min(nz - 1, Math.floor((v.z + v.r - oz) / CELL));
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const c = b * nx + a; if (!any[c]) continue; const dx = ox + (a + 0.5) * CELL - v.x, dz = oz + (b + 0.5) * CELL - v.z, q = v.r * v.r - dx * dx - dz * dz; if (q <= 0) continue; const e = Math.sqrt(q); if (full[c]) { full[c] = 0; part[c] = 1; lo[c] = 0; hi[c] = 9; } hlo[c] = Math.min(hlo[c], v.y - e); hhi[c] = Math.max(hhi[c], v.y + e); } }
  const dA = new Float32Array(N), dF = new Float32Array(N); edt(any, nx, nz, dA); edt(full, nx, nz, dF);

  // ---------------------------------------------------------------- lights bucketed per 2.4 m block
  const bw = Math.ceil(tw / 4), bd = Math.ceil(td / 4), bk = new Array(bw * bd), near = (x, z) => { const a = Math.min(bw - 1, Math.max(0, Math.floor((x - ox) / 2.4))), b = Math.min(bd - 1, Math.max(0, Math.floor((z - oz) / 2.4))), i = b * bw + a; let r = bk[i]; if (!r) { r = bk[i] = []; const cx = ox + (a + 0.5) * 2.4, cz = oz + (b + 0.5) * 2.4; for (const l of Ls) if (Math.hypot(l.x - cx, l.z - cz) < l.R + 1.7) r.push(l); } return r; };

  // visibility towards a lamp, 0..1 with penumbra from the lamp's size
  const vis = (px, py, pz, l) => {
    let dx = l.x - px, dz = l.z - pz; const hl = Math.hypot(dx, dz); if (hl < 0.25) return 1; dx /= hl; dz /= hl; const sl = (l.y - py) / hl; let h = 0.02, res = 1;
    for (let n = 0; n < 60 && h < hl - 0.15; n++) {
      const a = ((px + dx * h - ox) / CELL) | 0, b = ((pz + dz * h - oz) / CELL) | 0; if (a < 0 || b < 0 || a >= nx || b >= nz) break; const c = b * nx + a;
      if (any[c]) { if (full[c]) { if (h < 0.24) { h += 0.06; continue; } return 0; } const y = py + sl * h; if (y > lo[c] && y < hi[c] && !(y > hlo[c] && y < hhi[c]) && h > 0.16) return 0; h += 0.1; continue; }
      const f = dF[c] - 0.06, q = f / (0.34 * h / hl + 0.0001); if (h > 0.3 && q < res) res = q;
      h += Math.max(0.1, dA[c] - 0.12);
    }
    return res >= 1 ? 1 : res * res * (3 - 2 * res);
  };

  // ---------------------------------------------------------------- coarse one-tile radiosity
  const cF = new Float32Array(tw * td * 3), cW = new Float32Array(tw * td * 12), cC = new Float32Array(tw * td * 3);
  for (let z = 0; z < td; z++) for (let x = 0; x < tw; x++) {
    const px = ox + (x + 0.5) * T, pz = oz + (z + 0.5) * T, cc = (z * 3 + 1) * nx + x * 3 + 1, t = z * tw + x; if (full[cc]) continue;
    for (const l of near(px, pz)) { if (l.fl) continue; const dx = l.x - px, dz = l.z - pz, h2 = dx * dx + dz * dz; if (h2 > l.R * l.R) continue; const v = vis(px, 1.1, pz, l); if (v <= 0) continue;
      const w = (1 - h2 / (l.R * l.R)), win = w * w * v; { const r2 = h2 + l.y * l.y, e = l.y * l.y / (r2 * r2) * win * 0.72; cF[t * 3] += e * l.r; cF[t * 3 + 1] += e * l.g; cF[t * 3 + 2] += e * l.b; }
      const ly = l.y - 1.2, r2 = h2 + ly * ly + 0.1, e = ly / (r2 * r2) * win * 0.72; if (dx > 0) { const q = e * dx; cW[t * 12] += q * l.r; cW[t * 12 + 1] += q * l.g; cW[t * 12 + 2] += q * l.b; } else { const q = -e * dx; cW[t * 12 + 3] += q * l.r; cW[t * 12 + 4] += q * l.g; cW[t * 12 + 5] += q * l.b; }
      if (dz > 0) { const q = e * dz; cW[t * 12 + 6] += q * l.r; cW[t * 12 + 7] += q * l.g; cW[t * 12 + 8] += q * l.b; } else { const q = -e * dz; cW[t * 12 + 9] += q * l.r; cW[t * 12 + 10] += q * l.g; cW[t * 12 + 11] += q * l.b; } }
  }
  const G = new Float32Array(3); // radiosity carried back by one ray
  const hit = (px, py, pz, dx, dy, dz) => {
    const hs = Math.hypot(dx, dz); G[0] = G[1] = G[2] = 0;
    if (hs < 0.02) { const t = Math.min(td - 1, Math.max(0, ((pz - oz) / T) | 0)) * tw + Math.min(tw - 1, Math.max(0, ((px - ox) / T) | 0)); const S = dy < 0 ? cF : cC, R = dy < 0 ? RF : RC; G[0] = S[t * 3] * R[0]; G[1] = S[t * 3 + 1] * R[1]; G[2] = S[t * 3 + 2] * R[2]; return; }
    const ux = dx / hs, uz = dz / hs, sl = dy / hs; let h = 0.05, pc = -1;
    for (let n = 0; n < 64 && h < 15; n++) {
      const X = px + ux * h, Z = pz + uz * h, a = ((X - ox) / CELL) | 0, b = ((Z - oz) / CELL) | 0; if (a < 0 || b < 0 || a >= nx || b >= nz) break; const c = b * nx + a, t = ((b / 3) | 0) * tw + ((a / 3) | 0), y = py + sl * h;
      if (y <= 0) { const q = -py / sl, tx = ((px + ux * q - ox) / T) | 0, tz = ((pz + uz * q - oz) / T) | 0, k = (tz * tw + tx) * 3; G[0] = cF[k] * RF[0]; G[1] = cF[k + 1] * RF[1]; G[2] = cF[k + 2] * RF[2]; return; }
      if (!any[c] && y >= H[t]) { G[0] = cC[t * 3] * RC[0]; G[1] = cC[t * 3 + 1] * RC[1]; G[2] = cC[t * 3 + 2] * RC[2]; return; }
      if (any[c]) {
        if (h > 0.22 && (full[c] || (y > lo[c] && y < hi[c] && !(y > hlo[c] && y < hhi[c])))) {
          if (pc < 0) return; const pa = pc % nx, pb = (pc / nx) | 0, tt = ((pb / 3) | 0) * tw + ((pa / 3) | 0), mx = a - pa, mz = b - pb, side = (Math.abs(mx) >= Math.abs(mz) ? (mx > 0 ? 1 : 0) : (mz > 0 ? 3 : 2)), k = tt * 12 + side * 3; G[0] = cW[k] * RW[0]; G[1] = cW[k + 1] * RW[1]; G[2] = cW[k + 2] * RW[2]; return;
        }
        h += 0.1; continue;
      }
      pc = c; h += Math.max(0.1, Math.min(dA[c] - 0.1, sl < 0 ? Math.max(0.1, -y / sl) : sl > 0 ? Math.max(0.1, (H[t] - y) / sl) : 9));
    }
  };
  // first bounce onto the ceiling (it sees no lamps directly), and a little back to floor and walls
  for (let z = 1; z < td - 1; z++) for (let x = 1; x < tw - 1; x++) { const t = z * tw + x, cc = (z * 3 + 1) * nx + x * 3 + 1; if (full[cc]) continue; const px = ox + (x + 0.5) * T, pz = oz + (z + 0.5) * T; let r = 0, g = 0, b = 0; for (let i = 0; i < NG; i += 3) { hit(px, H[t] - 0.02, pz, GD[i * 3], -GD[i * 3 + 2], GD[i * 3 + 1]); r += G[0]; g += G[1]; b += G[2]; } const n = NG / 3; cC[t * 3] = r / n * 1.12; cC[t * 3 + 1] = g / n * 1.1; cC[t * 3 + 2] = b / n * 1.05; }

  const acc = new Float32Array(7); // rgb flicker dir
  const direct = (px, py, pz, ax, ay, az) => {
    acc.fill(0);
    for (const l of near(px, pz)) {
      const dx = l.x - px, dy = l.y - py, dz = l.z - pz, h2 = dx * dx + dz * dz; if (h2 > l.R * l.R || dy < 0.02) continue;
      const r2 = h2 + dy * dy, r = Math.sqrt(r2), cs = (dx * ax + dy * ay + dz * az) / r; if (cs <= 0) continue;
      const w = 1 - h2 / (l.R * l.R); let e = cs * (dy / r * 0.9 + 0.1 * Math.min(1, dy * 4)) / (r2 + 0.12) * w * w * 0.72; if (e < 2e-4) continue;
      e *= vis(px, py, pz, l); if (e <= 0) continue;
      if (l.fl) { acc[3] += e * l.g; } else { acc[0] += e * l.r; acc[1] += e * l.g; acc[2] += e * l.b; } const q = e / r; acc[4] += dx * q; acc[5] += dy * q; acc[6] += dz * q;
    }
  };
  const gather = (px, py, pz, ax, ay, az, step) => { // adds to acc
    let tx, ty, tz, bx, by, bz; if (Math.abs(ay) < 0.9) { const q = Math.hypot(ax, az); tx = az / q; ty = 0; tz = -ax / q; } else { tx = 1; ty = 0; tz = 0; } bx = ay * tz - az * ty; by = az * tx - ax * tz; bz = ax * ty - ay * tx;
    let r = 0, g = 0, b = 0, X = 0, Y = 0, Z = 0, n = 0;
    for (let i = 0; i < NG; i += step) { const u = GD[i * 3], v = GD[i * 3 + 1], w = GD[i * 3 + 2], dx = tx * u + bx * v + ax * w, dy = ty * u + by * v + ay * w, dz = tz * u + bz * v + az * w; hit(px, py, pz, dx, dy, dz); r += G[0]; g += G[1]; b += G[2]; X += dx * G[1]; Y += dy * G[1]; Z += dz * G[1]; n++; }
    const k = 1.22 / n; ind[0] = r * k; ind[1] = g * k; ind[2] = b * k; ind[3] = X * k; ind[4] = Y * k; ind[5] = Z * k;
  };
  const ind = new Float32Array(6);

  // ---------------------------------------------------------------- faces
  const W = mesh.lmW, HH = mesh.lmH, E = new Float32Array(W * HH * 4), D = new Float32Array(W * HH * 3), ok = new Uint8Array(W * HH), P = new Float32Array(6);
  const point = (f, i, j) => { // world position and normal of a texel
    const a = (i + 0.5) / f.nu, b = (j + 0.5) / f.nv;
    if (f.t === 1) { P[0] = s.x0 * T + (i + 0.5) * CELL; P[1] = 0; P[2] = s.z0 * T + (j + 0.5) * CELL; P[3] = 0; P[4] = 1; P[5] = 0; }
    else if (f.t === 2) { P[0] = s.x0 * T + (i + 0.5) * T / 2; P[2] = s.z0 * T + (j + 0.5) * T / 2; P[1] = H[(((j / 2) | 0) + PAD) * tw + ((i / 2) | 0) + PAD] - 0.01; P[3] = 0; P[4] = -1; P[5] = 0; }
    else if (f.t === 0) { P[0] = f.ox + f.ux * f.L * a; P[1] = f.oy + f.H * b; P[2] = f.oz + f.uz * f.L * a; P[3] = f.nx; P[4] = 0; P[5] = f.nz; }
    else if (f.t === 3) { const th = Math.PI * a, lx = -Math.cos(th) * f.a, y = Math.sin(th) * f.rise, e = (b * 2 - 1) * f.th / 2; let n0 = -lx / (f.a * f.a), n1 = -y / (f.rise * f.rise); const q = Math.hypot(n0, n1); n0 /= q; n1 /= q; P[0] = f.ax + f.ux * (f.a + lx) - f.uz * e; P[1] = f.spring + y; P[2] = f.az + f.uz * (f.a + lx) + f.ux * e; P[3] = f.ux * n0; P[4] = n1; P[5] = f.uz * n0; }
    else { const e = (b * 2 - 1) * f.th / 2; P[0] = f.ax + f.ux * f.L * a - f.uz * e; P[1] = f.y; P[2] = f.az + f.uz * f.L * a + f.ux * e; P[3] = 0; P[4] = f.ny; P[5] = 0; }
  };
  const solidAt = (x, y, z) => { const a = ((x - ox) / CELL) | 0, b = ((z - oz) / CELL) | 0; if (a < 0 || b < 0 || a >= nx || b >= nz) return 1; const c = b * nx + a; return full[c] || (part[c] && y > lo[c] && y < hi[c] && !(y > hlo[c] && y < hhi[c])) ? 1 : 0; };
  for (const f of mesh.faces) {
    const grd = f.t === 1 ? 3 : f.t === 2 ? 2 : 3, gu = Math.max(1, Math.ceil(f.nu / grd)) + 1, gv = Math.max(1, Math.ceil(f.nv / grd)) + 1, I = new Float32Array(gu * gv * 7);
    // indirect on a coarser grid of the same face
    for (let j = 0; j < gv; j++) for (let i = 0; i < gu; i++) {
      const ti = Math.min(f.nu - 1, i * grd), tj = Math.min(f.nv - 1, j * grd); point(f, ti, tj); let x = P[0], y = P[1], z = P[2]; const q = (j * gu + i) * 7;
      if (f.t === 1 || f.t === 2) { if (solidAt(x, f.t === 1 ? 0.03 : y - 0.03, z)) continue; } else { let n = 0; x += P[3] * 0.02; z += P[5] * 0.02; while (solidAt(x, y + P[4] * 0.05, z) && n++ < 6) { x += P[3] * 0.06; z += P[5] * 0.06; } if (n > 6) continue; }
      if (y > 0 && f.t === 0 && y > H[Math.min(td - 1, Math.max(0, ((z - oz) / T) | 0)) * tw + Math.min(tw - 1, Math.max(0, ((x - ox) / T) | 0))]) continue;
      gather(x, y + P[4] * 0.02, z, P[3], P[4], P[5], f.t === 0 ? 2 : 1); I[q] = ind[0]; I[q + 1] = ind[1]; I[q + 2] = ind[2]; I[q + 3] = ind[3]; I[q + 4] = ind[4]; I[q + 5] = ind[5]; I[q + 6] = 1;
    }
    for (let j = 0; j < f.nv; j++) for (let i = 0; i < f.nu; i++) {
      point(f, i, j); let x = P[0], y = P[1], z = P[2]; const o = (f.y + j) * W + f.x + i;
      if (f.t === 1) { if (solidAt(x, 0.03, z)) continue; acc.fill(0); direct(x, 0.005, z, 0, 1, 0); }
      else if (f.t === 2) { if (solidAt(x, y - 0.03, z)) continue; acc.fill(0); }
      else { x += P[3] * 0.02; z += P[5] * 0.02; let n = 0; while (solidAt(x, y + P[4] * 0.05, z) && n++ < 6) { x += P[3] * 0.06; z += P[5] * 0.06; } if (n > 6) continue; if (P[4] < -0.5) acc.fill(0); else direct(x, y, z, P[3], P[4], P[5]); }
      // bilinear with validity weights
      const gi = i / grd, gj = j / grd, i0 = gi | 0, j0 = gj | 0, fx = gi - i0, fy = gj - j0; let ws = 0, a0 = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0, a5 = 0;
      for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const ii = i0 + a, jj = j0 + b; if (ii >= gu || jj >= gv) continue; const q = (jj * gu + ii) * 7; if (!I[q + 6]) continue; let w = (a ? fx : 1 - fx) * (b ? fy : 1 - fy) + 1e-4; if (f.t <= 2 && f.t > 0) { const mx = Math.min(f.nu - 1, ii * grd), mz = Math.min(f.nv - 1, jj * grd); if (blocked(f.t, i, j, mx, mz, x, y, z)) w *= 1e-3; } ws += w; a0 += I[q] * w; a1 += I[q + 1] * w; a2 += I[q + 2] * w; a3 += I[q + 3] * w; a4 += I[q + 4] * w; a5 += I[q + 5] * w; }
      if (ws > 0) { a0 /= ws; a1 /= ws; a2 /= ws; a3 /= ws; a4 /= ws; a5 /= ws; }
      E[o * 4] = acc[0] + a0; E[o * 4 + 1] = acc[1] + a1; E[o * 4 + 2] = acc[2] + a2; E[o * 4 + 3] = acc[3] * 1.15; D[o * 3] = acc[4] + a3 * 0.6; D[o * 3 + 1] = acc[5] + a4 * 0.6; D[o * 3 + 2] = acc[6] + a5 * 0.6; ok[o] = 1;
    }
  }
  function blocked(t, i, j, mi, mj, x, y, z) { const q = t === 1 ? CELL : T / 2, X = s.x0 * T + (mi + 0.5) * q, Z = s.z0 * T + (mj + 0.5) * q, yy = t === 1 ? 0.3 : y - 0.05; for (let n = 1; n < 5; n++) if (solidAt(x + (X - x) * n / 5, yy, z + (Z - z) * n / 5)) return true; return false; }

  // dilate into invalid texels and face padding
  for (let pass = 0; pass < 3; pass++) for (const f of mesh.faces) { const add = []; for (let j = -1; j <= f.nv; j++) for (let i = -1; i <= f.nu; i++) { const o = (f.y + j) * W + f.x + i; if (ok[o]) continue; let n = 0, v = [0, 0, 0, 0, 0, 0, 0]; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ii = i + a, jj = j + b; if (ii < -1 || jj < -1 || ii > f.nu || jj > f.nv) continue; const q = o + b * W + a; if (!ok[q]) continue; const w = a && b ? 0.5 : 1; n += w; for (let c = 0; c < 4; c++) v[c] += E[q * 4 + c] * w; for (let c = 0; c < 3; c++) v[4 + c] += D[q * 3 + c] * w; } if (n) add.push(o, n, v); } for (let q = 0; q < add.length; q += 3) { const o = add[q], n = add[q + 1], v = add[q + 2]; ok[o] = 1; for (let c = 0; c < 4; c++) E[o * 4 + c] = v[c] / n; for (let c = 0; c < 3; c++) D[o * 3 + c] = v[4 + c] / n; } }
  const lm = new Uint16Array(W * HH * 4), dir = new Uint8Array(W * HH * 4);
  for (let o = 0; o < W * HH; o++) { if (!ok[o]) continue; for (let c = 0; c < 4; c++) lm[o * 4 + c] = toHalf(E[o * 4 + c]); const x = D[o * 3], y = D[o * 3 + 1], z = D[o * 3 + 2], l = Math.hypot(x, y, z) + 1e-6, tot = E[o * 4 + 1] + E[o * 4 + 3] + 1e-5; dir[o * 4] = (x / l * 0.5 + 0.5) * 255; dir[o * 4 + 1] = (y / l * 0.5 + 0.5) * 255; dir[o * 4 + 2] = (z / l * 0.5 + 0.5) * 255; dir[o * 4 + 3] = clamp(l / tot) * 255; }

  // ---------------------------------------------------------------- probes, 1.2 m, four levels; [Argb*.25, flicker] + [L1 vector]
  const gx0 = Math.ceil(s.x0 / 2), gx1 = Math.ceil(s.x1 / 2), gz0 = Math.ceil(s.z0 / 2), gz1 = Math.ceil(s.z1 / 2), pw = gx1 - gx0, pd = gz1 - gz0, pr = new Uint16Array(pw * pd * 4 * 4), pv = new Int8Array(pw * pd * 4 * 4);
  for (let k = 0; k < pd; k++) for (let i = 0; i < pw; i++) {
    let x = (gx0 + i) * 2 * T + T / 2, z = (gz0 + k) * 2 * T + T / 2, t = ((gz0 + k) * 2 - rz) * tw + (gx0 + i) * 2 - rx;
    for (let q = 0; q < 9; q++) { const X = x + [0, 1, -1, 0, 0, 1, 1, -1, -1][q] * 0.4, Z = z + [0, 0, 0, 1, -1, 1, -1, 1, -1][q] * 0.4; if (!solidAt(X, 1.2, Z)) { x = X; z = Z; break; } }
    const hh = H[t]; let last = null;
    for (let l = 0; l < 4; l++) {
      const y = 0.4 + l * 1.2; let v; if (y > hh - 0.15 && last) v = last; else {
        let r = 0, g = 0, b = 0, fl = 0, X = 0, Y = 0, Z = 0;
        for (const q of near(x, z)) { const dx = q.x - x, dy = q.y - y, dz = q.z - z, h2 = dx * dx + dz * dz; if (h2 > q.R * q.R || dy < 0.02) continue; const r2 = h2 + dy * dy, rr = Math.sqrt(r2), w = 1 - h2 / (q.R * q.R); let e = (dy / rr * 0.9 + 0.1 * Math.min(1, dy * 4)) / (r2 + 0.15) * w * w * 0.72; if (e < 5e-4) continue; e *= vis(x, y, z, q); if (q.fl) fl += e * q.g; else { r += e * q.r; g += e * q.g; b += e * q.b; } X += dx / rr * e; Y += dy / rr * e; Z += dz / rr * e; }
        const K = 4 / NS * 1.22; for (let n = 0; n < NS; n++) { const dx = SD[n * 3], dy = SD[n * 3 + 1], dz = SD[n * 3 + 2]; hit(x, y, z, dx, dy, dz); r += G[0] * K; g += G[1] * K; b += G[2] * K; X += dx * G[1] * K; Y += dy * G[1] * K; Z += dz * G[1] * K; }
        v = [r * 0.25, g * 0.25, b * 0.25, fl * 0.25, X * 0.5, Y * 0.5, Z * 0.5];
      }
      last = v; const o = ((l * pd + k) * pw + i) * 4, m = v[1] + v[3] + 1e-5; for (let c = 0; c < 4; c++) pr[o + c] = toHalf(v[c]); for (let c = 0; c < 3; c++) pv[o + c] = clamp(v[4 + c] / m / 2, -1, 1) * 127; pv[o + 3] = 127;
    }
  }

  // ---------------------------------------------------------------- realtime-shadow distance field for this sector (sight-blocking walls only)
  const bl = new Uint8Array(N); for (let c = 0; c < N; c++) bl[c] = full[c] || (part[c] && lo[c] < 0.35 && hi[c] > 1.9 && hhi[c] - hlo[c] < 0.9) ? 1 : 0;
  const ds = new Float32Array(N); edt(bl, nx, nz, ds); const sw = s.W * 3, sd = s.D * 3, sdf = new Uint8Array(sw * sd);
  for (let b = 0; b < sd; b++) for (let a = 0; a < sw; a++) sdf[b * sw + a] = Math.min(255, ds[(b + PAD * 3) * nx + a + PAD * 3] * 40);
  return { lm, dir, lmW: W, lmH: HH, probes: { x: gx0, z: gz0, w: pw, d: pd, a: pr, b: pv }, sdf };
}
