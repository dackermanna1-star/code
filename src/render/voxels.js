// The voxel scene: a 0.2 m grid with colours and exact Chebyshev distances, traced by GI and reflections.
import * as THREE from 'three';

export const VS = 0.2;
export class Voxels {
  // the grid is shifted by half a voxel so that a 0.2 m wall on a cell edge fills exactly one voxel
  constructor(W, D, H) {
    this.nx = Math.round(W / VS) + 1; this.nz = Math.round(D / VS) + 1; this.ny = Math.max(4, Math.round(H / VS));
    this.ox = -VS / 2; this.oz = -VS / 2; this.oy = 0;
    this.data = new Uint8Array(this.nx * this.ny * this.nz * 4);
    const t = this.tex = new THREE.Data3DTexture(this.data, this.nx, this.ny, this.nz);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.NearestFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.generateMipmaps = false;
    this.dirty = null;
    this.fill = new Uint8Array(this.nx * this.ny * this.nz); // 1 = solid while building
  }
  idx(x, y, z) { return (z * this.ny + y) * this.nx + x; }
  // fills voxels whose centre lies inside the box
  box(x0, y0, z0, x1, y1, z1, col) {
    const e = 1e-4, i0 = Math.max(0, Math.ceil((x0 - this.ox) / VS - 0.5 - e)), i1 = Math.min(this.nx - 1, Math.floor((x1 - this.ox) / VS - 0.5 + e));
    const j0 = Math.max(0, Math.ceil((y0 - this.oy) / VS - 0.5 - e)), j1 = Math.min(this.ny - 1, Math.floor((y1 - this.oy) / VS - 0.5 + e));
    const k0 = Math.max(0, Math.ceil((z0 - this.oz) / VS - 0.5 - e)), k1 = Math.min(this.nz - 1, Math.floor((z1 - this.oz) / VS - 0.5 + e));
    const r = Math.sqrt(col[0]) * 255, g = Math.sqrt(col[1]) * 255, b = Math.sqrt(col[2]) * 255;
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = this.idx(i, j, k); this.fill[q] = 1; this.data[q * 4] = r; this.data[q * 4 + 1] = g; this.data[q * 4 + 2] = b; }
  }
  // a box of a rotated prop: fills every voxel whose centre it contains (slightly grown), remembers them
  obb(p, b, col, list) {
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw), g = 0.045, cx = (b[0] + b[3]) / 2, cz = (b[2] + b[5]) / 2, hx = (b[3] - b[0]) / 2 + g, hz = (b[5] - b[2]) / 2 + g, wx = p.x + cx * c + cz * s, wz = p.z - cx * s + cz * c, R = Math.hypot(hx, hz), f = (v, o) => Math.floor((v - o) / VS);
    for (let k = Math.max(0, f(wz - R, this.oz)); k <= Math.min(this.nz - 1, f(wz + R, this.oz)); k++) for (let i = Math.max(0, f(wx - R, this.ox)); i <= Math.min(this.nx - 1, f(wx + R, this.ox)); i++) { const dx = this.ox + (i + 0.5) * VS - wx, dz = this.oz + (k + 0.5) * VS - wz; if (Math.abs(dx * c - dz * s) > hx || Math.abs(dx * s + dz * c) > hz) continue;
      for (let j = Math.max(0, Math.round((p.y + b[1]) / VS)); j < Math.min(this.ny, Math.round((p.y + b[4]) / VS)); j++) { const q = this.idx(i, j, k); if (this.fill[q]) continue; this.fill[q] = 1; for (let m = 0; m < 3; m++) this.data[q * 4 + m] = Math.sqrt(col[m]) * 255; list.push(q); } }
  }
  touch(z0, z1) { const f = (v) => Math.min(this.nz - 1, Math.max(0, Math.floor((v - this.oz) / VS))), r = this.dirty || (this.dirty = [1e9, 1e9, -1, -1]); r[0] = Math.min(r[0], f(z0)); r[2] = Math.max(r[2], f(z1)); }
  // Two sweeps with the full 26-neighbourhood give the exact Chebyshev distance (all steps cost 1)
  // floor(x, z) and ceil(x, z) give the colours of the two planes
  finish(floor, ceil) {
    const { nx, ny, nz, fill, data } = this; for (const [f, j] of [[floor, 0], [ceil, ny - 1]]) if (f) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const q = this.idx(i, j, k); if (fill[q]) continue; const c = f(i * VS, k * VS); for (let m = 0; m < 3; m++) data[q * 4 + m] = Math.sqrt(c[m]) * 255; }
    const sx = nx, sz = nx * ny, d = new Uint8Array(fill.length); d.fill(255);
    for (let q = 0; q < d.length; q++) if (fill[q]) d[q] = 0;
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { let q = this.idx(0, j, k); for (let i = 0; i < nx; i++, q++) {
      if (d[q] === 0) continue; let m = d[q]; const a = i > 0, b = i < nx - 1;
      if (a && d[q - 1] < m) m = d[q - 1];
      if (j > 0) { const p = q - sx; if (d[p] < m) m = d[p]; if (a && d[p - 1] < m) m = d[p - 1]; if (b && d[p + 1] < m) m = d[p + 1]; }
      if (k > 0) for (let y = -1; y <= 1; y++) { if (j + y < 0 || j + y >= ny) continue; const p = q - sz + y * sx; if (d[p] < m) m = d[p]; if (a && d[p - 1] < m) m = d[p - 1]; if (b && d[p + 1] < m) m = d[p + 1]; }
      if (m < 254) m++; d[q] = m;
    } }
    for (let k = nz - 1; k >= 0; k--) for (let j = ny - 1; j >= 0; j--) { let q = this.idx(nx - 1, j, k); for (let i = nx - 1; i >= 0; i--, q--) {
      if (d[q] === 0) continue; let m = d[q] - 1; const a = i > 0, b = i < nx - 1;
      if (b && d[q + 1] < m) m = d[q + 1];
      if (j < ny - 1) { const p = q + sx; if (d[p] < m) m = d[p]; if (a && d[p - 1] < m) m = d[p - 1]; if (b && d[p + 1] < m) m = d[p + 1]; }
      if (k < nz - 1) for (let y = -1; y <= 1; y++) { if (j + y < 0 || j + y >= ny) continue; const p = q + sz + y * sx; if (d[p] < m) m = d[p]; if (a && d[p - 1] < m) m = d[p - 1]; if (b && d[p + 1] < m) m = d[p + 1]; }
      if (m < 254) m++; if (m < d[q]) d[q] = m;
    } }
    for (let q = 0; q < d.length; q++) data[q * 4 + 3] = d[q];
    this.tex.needsUpdate = true;
  }
  // a door leaf: distances are built with every door shut, so they stay valid lower bounds when it opens
  set(b, on) { const e = 1e-4, r = (v, o, d) => Math.ceil((v - o) / VS - 0.5 - (d ? -1 : 1) * e), i0 = Math.max(0, r(b[0], this.ox)), i1 = Math.min(this.nx - 1, Math.floor((b[3] - this.ox) / VS - 0.5 + e)), j0 = Math.max(0, r(b[1], this.oy)), j1 = Math.min(this.ny - 1, Math.floor((b[4] - this.oy) / VS - 0.5 + e)), k0 = Math.max(0, r(b[2], this.oz)), k1 = Math.min(this.nz - 1, Math.floor((b[5] - this.oz) / VS - 0.5 + e)); for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.data[this.idx(i, j, k) * 4 + 3] = on ? 0 : 1; const d = this.dirty || (this.dirty = [1e9, 1e9, -1, -1]); d[0] = Math.min(d[0], k0); d[2] = Math.max(d[2], k1); }
  // opens voxels at run time; distances stay valid lower bounds
  clear(x0, y0, z0, x1, y1, z1) {
    const f = (v, o) => Math.floor((v - o) / VS), i0 = Math.max(0, f(x0, this.ox)), i1 = Math.min(this.nx - 1, f(x1, this.ox)), j0 = Math.max(0, f(y0, this.oy)), j1 = Math.min(this.ny - 1, f(y1, this.oy)), k0 = Math.max(0, f(z0, this.oz)), k1 = Math.min(this.nz - 1, f(z1, this.oz));
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = this.idx(i, j, k) * 4; if (this.data[q + 3] === 0) this.data[q + 3] = 1; }
    const r = this.dirty || (this.dirty = [1e9, 1e9, -1, -1]); r[0] = Math.min(r[0], k0); r[2] = Math.max(r[2], k1); r[1] = 0;
  }
  // uploads only the touched slices
  flush(renderer) {
    if (!this.dirty) return; const [k0, , k1] = this.dirty; this.dirty = null; if (k1 < k0) return;
    const gl = renderer.getContext(), p = renderer.properties.get(this.tex); if (!p.__webglTexture) return;
    renderer.state.bindTexture(gl.TEXTURE_3D, p.__webglTexture); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const s = this.nx * this.ny * 4; gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, k0, this.nx, this.ny, k1 - k0 + 1, gl.RGBA, gl.UNSIGNED_BYTE, this.data.subarray(k0 * s, (k1 + 1) * s));
  }
  dispose() { this.tex.dispose(); }
}
