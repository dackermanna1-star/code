// What the camera can see of a level: rays over the floor plan, stopped by standing walls and shut doors.
// Everything drawn by instance (furniture, stock, people, pipework) asks here before it goes to the GPU.
import { WALL } from './level.js';

const TAU = Math.PI * 2;

export class Sight {
  constructor(L) {
    this.L = L; this.v = new Uint32Array(L.nx * L.nz); this.id = 0; this.ver = 0; this.dirty = true; this.off = false; this.k = new Float32Array(16); this.n = new Float32Array(20); this.c = [0, 0, 0];
    this.wx = Uint8Array.from(L.ev, (e) => (e === WALL ? 1 : 0)); this.wz = Uint8Array.from(L.eh, (e) => (e === WALL ? 1 : 0)); for (const r of L.doors) if (r.box && !r.box.dead && !r.open && !r.glass) this.edge(r.alongX, r.x, r.z, r.w, 1);
  }
  // the stretch of wall line centred at (x, z), `len` long: k = 1 blocks the view, 0 lets it through
  edge(alongX, x, z, len, k) {
    const L = this.L, cs = L.cs, m = alongX ? x : z, a = Math.max(0, Math.floor((m - len / 2 + 0.02) / cs)), b = Math.min((alongX ? L.nx : L.nz) - 1, Math.floor((m + len / 2 - 0.02) / cs)), q = Math.round((alongX ? z : x) / cs);
    for (let i = a; i <= b; i++) if (alongX) this.wz[L.hi(i, q)] = k; else this.wx[L.vi(q, i)] = k; this.dirty = true;
  }
  open(s) { if (s.seen) return; s.seen = true; const b = s.box.b; this.edge(s.alongX, (b[0] + b[3]) / 2, (b[2] + b[5]) / 2, s.alongX ? b[3] - b[0] : b[5] - b[2], 0); }

  update(cam) {
    const e = cam.matrixWorld.elements, k = this.k, ty = Math.tan((cam.fov * Math.PI) / 360) * 1.05 + 0.01, tx = ty * cam.aspect; let same = !this.dirty && Math.abs(k[12] - ty) < 1e-4 && Math.abs(k[13] - tx) < 1e-4; for (let i = 0; i < 12 && same; i++) if (Math.abs(k[i] - e[i < 9 ? i + ((i / 3) | 0) : i + 3]) > 2e-5) same = false; if (same) return;
    for (let i = 0; i < 12; i++) k[i] = e[i < 9 ? i + ((i / 3) | 0) : i + 3]; k[12] = ty; k[13] = tx; this.dirty = false; this.ver++;
    // four planes through the eye and one across it
    const R = [k[0], k[1], k[2]], U = [k[3], k[4], k[5]], F = [-k[6], -k[7], -k[8]], C = this.c, n = this.n; C[0] = k[9]; C[1] = k[10]; C[2] = k[11]; const lx = 1 / Math.hypot(1, tx), ly = 1 / Math.hypot(1, ty);
    for (let i = 0; i < 3; i++) { n[i] = F[i]; n[4 + i] = (F[i] * tx + R[i]) * lx; n[8 + i] = (F[i] * tx - R[i]) * lx; n[12 + i] = (F[i] * ty + U[i]) * ly; n[16 + i] = (F[i] * ty - U[i]) * ly; }
    // how wide the view is on the floor plan
    const h = Math.atan2(F[2], F[0]); let w = 0; if (Math.asin(Math.min(1, Math.abs(F[1]))) + Math.atan(ty) > 1.45) w = Math.PI; else for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = F[0] + R[0] * tx * a + U[0] * ty * b, z = F[2] + R[2] * tx * a + U[2] * ty * b; let d = Math.atan2(z, x) - h; d -= Math.round(d / TAU) * TAU; w = Math.max(w, Math.abs(d)); }
    const L = this.L, x = Math.min(Math.max(C[0] / L.cs, 0.001), L.nx - 0.001), z = Math.min(Math.max(C[2] / L.cs, 0.001), L.nz - 0.001), m = Math.max(8, Math.ceil((2 * w) / 0.0055)); this.id++; for (let i = 0; i <= m; i++) { const a = h - w + (2 * w * i) / m; this.ray(x, z, Math.cos(a), Math.sin(a)); }
  }
  ray(x, z, dx, dz) {
    const { nx, nz } = this.L, { v, wx, wz, id } = this; let i = Math.floor(x), j = Math.floor(z); const px = dx > 0, pz = dz > 0, tx = Math.abs(dx) > 1e-9 ? 1 / Math.abs(dx) : 1e9, tz = Math.abs(dz) > 1e-9 ? 1 / Math.abs(dz) : 1e9; let ax = (px ? i + 1 - x : x - i) * tx, az = (pz ? j + 1 - z : z - j) * tz;
    for (;;) { v[j * nx + i] = id; if (ax < az) { if (wx[(px ? i + 1 : i) * nz + j]) return; i += px ? 1 : -1; ax += tx; if (i < 0 || i >= nx) return; } else { if (wz[i * (nz + 1) + (pz ? j + 1 : j)]) return; j += pz ? 1 : -1; az += tz; if (j < 0 || j >= nz) return; } }
  }
  // is anything around (x, z) in a cell the eye reaches? generous by half a cell
  cell(x, z, r) {
    if (this.off) return true; const { nx, nz, cs } = this.L, { v, id } = this, q = r + cs * 0.55, a = Math.max(0, Math.floor((x - q) / cs)), b = Math.min(nx - 1, Math.floor((x + q) / cs)), c = Math.max(0, Math.floor((z - q) / cs)), d = Math.min(nz - 1, Math.floor((z + q) / cs));
    for (let j = c; j <= d; j++) for (let i = a, o = j * nx + a; i <= b; i++, o++) if (v[o] === id) return true; return false;
  }
  ball(x, y, z, r) { const n = this.n, C = this.c, a = x - C[0], b = y - C[1], c = z - C[2]; for (let i = 0; i < 20; i += 4) if (n[i] * a + n[i + 1] * b + n[i + 2] * c < -r) return false; return true; }
  any(cells) { if (this.off) return true; const { v, id } = this; for (let i = 0; i < cells.length; i++) if (v[cells[i]] === id) return true; return false; }
  sees(x, y, z, r) { return this.ball(x, y, z, r) && this.cell(x, z, r); }
}

// the cells a mesh built in world coordinates stands in or next to
export function cellsOf(geo, L) {
  const P = geo.attributes.position, I = geo.index ? geo.index.array : null, s = new Set(), cs = L.cs, put = (x, z) => { for (const u of [-0.25, 0.25]) for (const w of [-0.25, 0.25]) { const a = Math.min(L.nx - 1, Math.max(0, Math.floor((x + u) / cs))), b = Math.min(L.nz - 1, Math.max(0, Math.floor((z + w) / cs))); s.add(b * L.nx + a); } };
  for (let i = 0; i < P.count; i++) put(P.getX(i), P.getZ(i));
  // long edges pass through cells that hold no corner of theirs
  if (I) for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = I[t + e], b = I[t + ((e + 1) % 3)], x = P.getX(a), z = P.getZ(a), dx = P.getX(b) - x, dz = P.getZ(b) - z, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / cs); for (let k = 1; k < n; k++) put(x + (dx * k) / n, z + (dz * k) / n); }
  return Int32Array.from(s);
}
