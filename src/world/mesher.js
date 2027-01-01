// Naive surface nets with a coarse cull pass; welded, smooth, organic. Normals come from the field itself.
export function surfaceNets(f, bounds, h, { matFn = null, normalEps = .02, relax = 1 } = {}) {
  const [x0, y0, z0] = bounds.min, nx = Math.ceil((bounds.max[0] - x0) / h) + 1, ny = Math.ceil((bounds.max[1] - y0) / h) + 1, nz = Math.ceil((bounds.max[2] - z0) / h) + 1;
  const D = new Float32Array(nx * ny * nz).fill(1), B = 4, id = (i, j, k) => i + nx * (j + ny * k), live = [];
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(x0 + (i + B / 2) * h, y0 + (j + B / 2) * h, z0 + (k + B / 2) * h); const far = Math.abs(c) > h * B * 1.35 + .06; if (!far) live.push(i, j, k);
    for (let c2 = k; c2 < Math.min(k + B, nz); c2++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++) D[id(a, b, c2)] = far ? Math.sign(c) * 9 : f(x0 + a * h, y0 + b * h, z0 + c2 * h);
  }
  const V = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = id(i, j, k); let m = 0, n = 0, sx = 0, sy = 0, sz = 0; const d = [D[o], D[o + 1], D[o + nx], D[o + nx + 1], D[o + nx * ny], D[o + nx * ny + 1], D[o + nx * ny + nx], D[o + nx * ny + nx + 1]];
    for (let c = 0; c < 8; c++) if (d[c] < 0) m |= 1 << c; if (m === 0 || m === 255) continue;
    for (let c = 0; c < 8; c++) for (let ax = 0; ax < 3; ax++) { const e = c | 1 << ax; if (e === c) continue; if ((d[c] < 0) === (d[e] < 0)) continue; const t = Math.min(Math.max(d[c] / (d[c] - d[e]), .02), .98); sx += (c & 1) + (ax === 0 ? t : 0); sy += (c >> 1 & 1) + (ax === 1 ? t : 0); sz += (c >> 2 & 1) + (ax === 2 ? t : 0); n++; }
    V[o] = P.length / 3; P.push(x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h);
  }
  const q = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); }, sxy = nx * ny;
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = id(i, j, k), s = D[o] < 0;
    if (s !== D[o + 1] < 0) q(V[o - nx - sxy], V[o - sxy], V[o], V[o - nx], !s);
    if (s !== D[o + nx] < 0) q(V[o - 1 - sxy], V[o - 1], V[o], V[o - sxy], !s);
    if (s !== D[o + sxy] < 0) q(V[o - 1 - nx], V[o - nx], V[o], V[o - 1], !s);
  }
  const n = P.length / 3, pos = new Float32Array(P), nor = new Float32Array(n * 3), mat = matFn ? new Uint8Array(n * 4) : null, e = normalEps;
  for (let v = 0; v < n; v++) {
    let x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], gx, gy, gz, l;
    for (let it = 0; it <= relax; it++) {
      gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); l = Math.hypot(gx, gy, gz) || 1;
      if (it < relax) { const d = f(x, y, z), k = Math.min(Math.max(d, -h * .5), h * .5) * .8 / l; x -= gx * k; y -= gy * k; z -= gz * k; }
    }
    pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; nor[v * 3] = gx / l; nor[v * 3 + 1] = gy / l; nor[v * 3 + 2] = gz / l;
    if (mat) { const m = matFn(x, y, z, gy / l); for (let c = 0; c < 4; c++) mat[v * 4 + c] = Math.round(Math.min(Math.max(m[c], 0), 1) * 255); }
  }
  return { pos, nor, mat, idx: n < 65536 ? new Uint16Array(I) : new Uint32Array(I), tris: I.length / 3 };
}
