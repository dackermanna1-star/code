// Quad buffer: every static mesh in the world is a list of quads with one 20-byte vertex layout.
//  i16 x,y,z (cm, cm, 1.25 cm)  i16 flag | i8 nx,ny,nz,ao | i16 u,v (1/256) | u8 layer,r,g,b
import { L as LAY } from './layers.js';
export const ZS = 80, XS = 100;            // units per metre
export class QB {
  constructor(cap = 2048) { this.n = 0; this.cap = cap; this.z0 = 0; this.flag = 0; this.k = 1; this.alloc(new ArrayBuffer(cap * 80)); }
  alloc(b) { this.b = b; this.s = new Int16Array(b); this.c = new Int8Array(b); this.u = new Uint8Array(b); }
  grow() { this.cap *= 2; const b = new ArrayBuffer(this.cap * 80); new Uint8Array(b).set(this.u); this.alloc(b); }
  // one vertex into slot k (0..3) of the current quad
  v(k, x, y, z, nx, ny, nz, ao, u, v, L, r, g, b) {
    const o = this.n * 80 + k * 20, s = o >> 1;
    const K = this.k; this.s[s] = x * K * XS; this.s[s + 1] = y * K * XS; this.s[s + 2] = (z * K - this.z0) * ZS; this.s[s + 3] = this.flag;
    this.c[o + 8] = nx * 127; this.c[o + 9] = ny * 127; this.c[o + 10] = nz * 127; this.c[o + 11] = ao * 127;
    this.s[s + 6] = u * 256; this.s[s + 7] = v * 256; this.u[o + 16] = L; this.u[o + 17] = r; this.u[o + 18] = g; this.u[o + 19] = b;
  }
  end() { if (++this.n >= this.cap) this.grow(); }
  // general quad a,b,c,d (ccw seen from the front) with uv rectangle and per-end ambient occlusion
  quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, L, C, u0 = 0, v0 = 0, u1 = 1, v1 = 1, aoB = 1, aoT = 1) {
    let e1x = bx - ax, e1y = by - ay, e1z = bz - az, e2x = dx - ax, e2y = dy - ay, e2z = dz - az;
    if (e2x * e2x + e2y * e2y + e2z * e2z < 1e-7) { e2x = cx - ax; e2y = cy - ay; e2z = cz - az; }
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.v(0, ax, ay, az, nx, ny, nz, aoB, u0, v0, L, C[0], C[1], C[2]); this.v(1, bx, by, bz, nx, ny, nz, aoB, u1, v0, L, C[0], C[1], C[2]);
    this.v(2, cx, cy, cz, nx, ny, nz, aoT, u1, v1, L, C[0], C[1], C[2]); this.v(3, dx, dy, dz, nx, ny, nz, aoT, u0, v1, L, C[0], C[1], C[2]); this.end();
  }
  // vertical wall panel from (ax,ay) to (bx,by); outward normal is to the right of a->b
  wall(ax, ay, bx, by, z0, z1, L, C, u0, v0, u1, v1, ao0 = 1, ao1 = 1) { this.quad(ax, ay, z0, bx, by, z0, bx, by, z1, ax, ay, z1, L, C, u0, v0, u1, v1, ao0, ao1); }
  tri(ax, ay, az, bx, by, bz, cx, cy, cz, L, C, uv, ao = 1) {
    this.quad(ax, ay, az, bx, by, bz, cx, cy, cz, cx, cy, cz, L, C, 0, 0, 1, 1, ao, ao); const o = (this.n - 1) * 80, s = o >> 1;
    for (let k = 0; k < 4; k++) { const q = Math.min(k, 2); this.s[s + k * 10 + 6] = uv[q * 2] * 256; this.s[s + k * 10 + 7] = uv[q * 2 + 1] * 256; }
  }
  // box in a local frame: origin o, along-axis (ux,uy), outward axis (nx,ny); spans a0..a1 along, d0..d1 outward, z0..z1.  faces: bitmask 1 front 2 left 4 right 8 top 16 bottom 32 back
  box(ox, oy, ux, uy, nx, ny, a0, a1, d0, d1, z0, z1, L, C, faces = 31, s = 1, ao = 1) {
    if (ux * ny - uy * nx > 0) { nx = -nx; ny = -ny; [d0, d1] = [-d1, -d0]; faces = faces & 30 | (faces & 1 ? 32 : 0) | (faces & 32 ? 1 : 0); }   // keep every face turned outward whichever way the frame is handed
    const X = (a, d) => ox + ux * a + nx * d, Y = (a, d) => oy + uy * a + ny * d, w = (a1 - a0) * s, d = (d1 - d0) * s, h = (z1 - z0) * s;
    if (faces & 1) this.quad(X(a0, d1), Y(a0, d1), z0, X(a1, d1), Y(a1, d1), z0, X(a1, d1), Y(a1, d1), z1, X(a0, d1), Y(a0, d1), z1, L, C, 0, 0, w, h, ao, 1);
    if (faces & 2) this.quad(X(a0, d0), Y(a0, d0), z0, X(a0, d1), Y(a0, d1), z0, X(a0, d1), Y(a0, d1), z1, X(a0, d0), Y(a0, d0), z1, L, C, 0, 0, d, h, ao, 1);
    if (faces & 4) this.quad(X(a1, d1), Y(a1, d1), z0, X(a1, d0), Y(a1, d0), z0, X(a1, d0), Y(a1, d0), z1, X(a1, d1), Y(a1, d1), z1, L, C, 0, 0, d, h, ao, 1);
    if (faces & 8) this.quad(X(a0, d1), Y(a0, d1), z1, X(a1, d1), Y(a1, d1), z1, X(a1, d0), Y(a1, d0), z1, X(a0, d0), Y(a0, d0), z1, L, C, 0, 0, w, d);
    if (faces & 16) this.quad(X(a0, d0), Y(a0, d0), z0, X(a1, d0), Y(a1, d0), z0, X(a1, d1), Y(a1, d1), z0, X(a0, d1), Y(a0, d1), z0, L, C, 0, 0, w, d, .55, .55);
    if (faces & 32) this.quad(X(a1, d0), Y(a1, d0), z0, X(a0, d0), Y(a0, d0), z0, X(a0, d0), Y(a0, d0), z1, X(a1, d0), Y(a1, d0), z1, L, C, 0, 0, w, h, ao, 1);
  }
  // square-section bar between two points
  bar(ax, ay, az, bx, by, bz, r, L, C, faces = 15) {
    let dx = bx - ax, dy = by - ay, dz = bz - az; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    let px = -dy, py = dx, pz = 0, m = Math.hypot(px, py); if (m < .01) { px = 1; py = 0; m = 1; } px *= r / m; py *= r / m; const qx = dy * pz - dz * py, qy = dz * px - dx * pz, qz = dx * py - dy * px;
    const c = [[px + qx, py + qy, qz], [-px + qx, -py + qy, qz], [-px - qx, -py - qy, -qz], [px - qx, py - qy, -qz]];
    for (let k = 0; k < 4; k++) if (faces >> k & 1) { const b = c[k], a = c[(k + 1) & 3]; this.quad(ax + b[0], ay + b[1], az + b[2], ax + a[0], ay + a[1], az + a[2], bx + a[0], by + a[1], bz + a[2], bx + b[0], by + b[1], bz + b[2], L, C, 0, 0, r * 2, L === LAY.metal ? .02 : l); }   // brushed metal runs along the bar, not across it
  }
  // extruded prism / cylinder
  cyl(x, y, z0, z1, r0, r1, n, L, C, top = true, us = 1, vs = 1) {
    for (let k = 0; k < n; k++) { const a = k / n * 6.28319, b = (k + 1) / n * 6.28319, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      this.quad(x + ca * r0, y + sa * r0, z0, x + cb * r0, y + sb * r0, z0, x + cb * r1, y + sb * r1, z1, x + ca * r1, y + sa * r1, z1, L, C, k / n * us, 0, (k + 1) / n * us, vs);
      if (top && r1 > .01) this.tri(x, y, z1, x + ca * r1, y + sa * r1, z1, x + cb * r1, y + sb * r1, z1, L, C, [.5, .5, .5 + ca * .5, .5 + sa * .5, .5 + cb * .5, .5 + sb * .5]); }
  }
  // the same without a copy, for a builder that is filled and handed to the GPU on the spot
  view() { return { n: this.n, b: this.u.subarray(0, this.n * 80), z0: this.z0 }; }
  reset(z0 = 0) { this.n = 0; this.z0 = z0; this.flag = 0; this.k = 1; return this; }
  out() { return { n: this.n, b: this.b.slice(0, this.n * 80), z0: this.z0 }; }
}
export const hash = (a, b = 0) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x27d4eb2f); h ^= h >>> 13; return h >>> 0; };
export const rnd = (a, b = 0) => hash(a, b) / 4294967296;
export const mul = (c, k) => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
