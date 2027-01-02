// Turns a layout into one interleaved vertex buffer, index groups for culling, and a list of lightmap faces to bake.
import { T, CELL } from './layout.js';

// surface texture-array layers
export const L = { WALL0: 0, CARPET: 6, CARPET2: 7, VINYL: 8, CEIL: 9, CEIL2: 10, GYPSUM: 11, CONCRETE: 12, WOODTRIM: 13, TRIM: 14, DECK: 12 };
export const KIND = { WALL: 0, FLOOR: 1, CEIL: 2, TRIM: 3, DECK: 4 };
export const STRIDE = 18;
const LMW = 512, GS = 21 * T, LT = 0.25;

export function buildMesh(s) {
  const ox = s.x0 * T, oz = s.z0 * T, wx = s.W * T, wz = s.D * T;
  const gx = Math.max(1, Math.round(wx / GS)), gz = Math.max(1, Math.round(wz / GS)), sx = wx / gx, sz = wz / gz;
  const V = []; let nv = 0;
  const groups = []; for (let n = 0; n < gx * gz * 2; n++) groups.push([]);
  const faces = [], ranges = new Int32Array(s.walls.length * 3);
  // ---------------- lightmap packing (shelves)
  let top = 0; const shelves = [];
  const alloc = (w, h) => { let b = null; for (const q of shelves) if (q.h >= h && q.h <= h * 1.35 + 1 && q.x + w <= LMW && (!b || q.h < b.h)) b = q; if (!b) { b = { x: 0, y: top, h }; shelves.push(b); top += h; } const r = [b.x, b.y]; b.x += w; return r; };
  const face = (nu, nvv, o) => { nu = Math.max(1, nu); nvv = Math.max(1, nvv); const [x, y] = alloc(nu + 2, nvv + 2); const f = { x: x + 1, y: y + 1, nu, nv: nvv, ...o }; faces.push(f); return f; };
  const floorF = face(s.W * 3, s.D * 3, { t: 1 }), ceilF = face(s.W * 2, s.D * 2, { t: 2 });
  const vert = (x, y, z, nx, ny, nz, u, v, lu, lv, mat, kind, dec, damp, hth, H, id, ex) => { V.push(x - ox, y, z - oz, nx, ny, nz, u, v, lu, lv, mat, kind, dec, damp, hth, H, id, ex); return nv++; };
  let out = null;
  const quad = (a, b, c, d) => out.push(a, b, c, a, c, d);
  const groupOf = (x, z, ceil) => (Math.min(gz - 1, Math.max(0, Math.floor((z - oz) / sz))) * gx + Math.min(gx - 1, Math.max(0, Math.floor((x - ox) / sx)))) * 2 + (ceil ? 1 : 0);

  // ---------------- floor & ceiling, split per area and culling group
  for (const a of s.areas) for (let k = 0; k < gz; k++) for (let i = 0; i < gx; i++) {
    const x0 = Math.max(a.x0 * T, ox + i * sx), x1 = Math.min(a.x1 * T, ox + (i + 1) * sx), z0 = Math.max(a.z0 * T, oz + k * sz), z1 = Math.min(a.z1 * T, oz + (k + 1) * sz);
    if (x1 - x0 < 0.001 || z1 - z0 < 0.001) continue;
    const g = groupOf((x0 + x1) / 2, (z0 + z1) / 2, 0), fl = a.floor === 2 ? L.VINYL : a.floor === 1 ? L.CARPET2 : L.CARPET, cl = a.ceil ? L.CEIL2 : L.CEIL;
    const fu = x => floorF.x + (x - ox) / CELL, fv = z => floorF.y + (z - oz) / CELL, cu = x => ceilF.x + (x - ox) / (T / 2), cv = z => ceilF.y + (z - oz) / (T / 2);
    out = groups[g];
    const P = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
    quad(...P.map(([x, z]) => vert(x, 0, z, 0, 1, 0, x, z, fu(x), fv(z), fl, KIND.FLOOR, a.decay, a.damp, 0, a.H, -1, a.wp)));
    out = groups[g + 1];
    quad(...[P[0], P[3], P[2], P[1]].map(([x, z]) => vert(x, a.H, z, 0, -1, 0, x, z, cu(x), cv(z), cl, KIND.CEIL, a.decay, a.damp, 0, a.H, -2, a.wp)));
    out = groups[g]; // structural deck above the suspended ceiling
    quad(...[P[0], P[3], P[2], P[1]].map(([x, z]) => vert(x, a.H + 0.72, z, 0, -1, 0, x, z, cu(x), cv(z), L.CONCRETE, KIND.DECK, a.decay, a.damp, 0, a.H, -3, 0)));
  }

  // ---------------- walls
  const Hat = (x, z) => { const i = Math.floor(x / T) - s.x0 + 1, k = Math.floor(z / T) - s.z0 + 1; return i < 0 || k < 0 || i >= s.W + 2 || k >= s.D + 2 ? 2.7 : s.H[k * (s.W + 2) + i]; };
  s.walls.forEach((w, id) => {
    const len = Math.hypot(w.bx - w.ax, w.bz - w.az), ux = (w.bx - w.ax) / len, uz = (w.bz - w.az) / len, ht = w.th / 2, mx = (w.ax + w.bx) / 2, mz = (w.az + w.bz) / 2;
    const gi = groupOf(mx, mz, 0); out = groups[gi]; const start = out.length;
    const plat = w.top === 1, mat = plat ? L.CARPET : w.wp, H = Hat(mx - uz * (ht + 0.1), mz + ux * (ht + 0.1)), cap = w.y1 < H - 0.04, K = KIND.WALL;
    const u0 = w.ax * ux + w.az * uz;
    // long faces: n = +-(−uz, ux)
    const sides = [[-uz, ux, w.ax, w.az, ux, uz], [uz, -ux, w.bx, w.bz, -ux, -uz]];
    for (const [nx, nz, sx0, sz0, dx, dz] of sides) {
      const hh = w.y1 - w.y0, fn = Math.ceil(len / LT), fm = Math.ceil(hh / LT);
      const o = { t: 0, ox: sx0 + nx * ht, oy: w.y0, oz: sz0 + nz * ht, ux: dx, uz: dz, L: len, H: hh, nx, ny: 0, nz };
      const f = face(fn, fm, o), P = (s, y, mt = mat, kd = K, off = 0, ny = 0) => vert(sx0 + dx * s + nx * (ht + off), y, sz0 + dz * s + nz * (ht + off), ny ? 0 : nx, ny, ny ? 0 : nz, (dx * ux + dz * uz > 0 ? u0 + s : -(u0 + len - s)), y, f.x + s / len * f.nu, f.y + (Math.max(w.y0, Math.min(w.y1, y)) - w.y0) / hh * f.nv, mt, kd, w.decay, w.damp, ht + off, H, id, w.y1);
      if (w.arch) {
        const n = 22, a = len / 2; let pb = P(0, w.arch.spring), pt = P(0, w.y1);
        for (let q = 1; q <= n; q++) { const s = len * (0.5 - 0.5 * Math.cos(Math.PI * q / n)), y = w.arch.spring + w.arch.rise * Math.sqrt(Math.max(0, 1 - ((s - a) / a) ** 2)); const b = P(s, y), t = P(s, w.y1); quad(pb, b, t, pt); pb = b; pt = t; }
      } else {
        quad(P(0, w.y0), P(len, w.y0), P(len, w.y1), P(0, w.y1));
        if (w.base && w.y0 < 0.01 && w.y1 > 0.5) { // baseboard: a real strip of geometry
          const bh = [0, 0.1, 0.085, 0.14][w.base], bm = w.base === 2 ? L.WOODTRIM : L.TRIM, off = w.base === 3 ? 0.016 : 0.01;
          quad(P(-off, 0, bm, KIND.TRIM, off), P(len + off, 0, bm, KIND.TRIM, off), P(len + off, bh, bm, KIND.TRIM, off), P(-off, bh, bm, KIND.TRIM, off));
          quad(P(-off, bh, bm, KIND.TRIM, off, 1), P(len + off, bh, bm, KIND.TRIM, off, 1), P(len, bh, bm, KIND.TRIM, -0.001, 1), P(0, bh, bm, KIND.TRIM, -0.001, 1));
        }
      }
    }
    if (w.arch) { // curved soffit
      const n = 22, a = len / 2, arc = Math.PI * (a + w.arch.rise) / 2, f = face(Math.ceil(arc / LT), Math.ceil(w.th / LT), { t: 3, ax: w.ax, az: w.az, ux, uz, a, rise: w.arch.rise, spring: w.arch.spring, th: w.th });
      let p = null; for (let q = 0; q <= n; q++) {
        const th = Math.PI * q / n, lx = -Math.cos(th) * a, y = Math.sin(th) * w.arch.rise; let nn = [-lx / (a * a), -y / (w.arch.rise * w.arch.rise)]; const nl = Math.hypot(...nn); nn = [nn[0] / nl, nn[1] / nl];
        const mk = e => vert(w.ax + ux * (a + lx) - uz * ht * e, w.arch.spring + y, w.az + uz * (a + lx) + ux * ht * e, ux * nn[0], nn[1], uz * nn[0], arc * q / n, ht * e, f.x + q / n * f.nu, f.y + (e * 0.5 + 0.5) * f.nv, mat, K, w.decay, w.damp, ht, H, id, w.y1);
        const c = [mk(-1), mk(1)]; if (p) quad(p[0], c[0], c[1], p[1]); p = c;
      }
    } else {
      // end caps
      for (const [nx, nz, cx, cz, dx, dz] of [[-ux, -uz, w.ax, w.az, uz, -ux], [ux, uz, w.bx, w.bz, -uz, ux]]) {
        const hh = w.y1 - w.y0, f = face(Math.ceil(w.th / LT), Math.ceil(hh / LT), { t: 0, ox: cx + dx * ht, oy: w.y0, oz: cz + dz * ht, ux: -dx, uz: -dz, L: w.th, H: hh, nx, ny: 0, nz });
        const c0 = [cx + dx * ht, cz + dz * ht], P = (s, y, mt = mat, kd = K, off = 0) => vert(c0[0] - dx * s + nx * off, y, c0[1] - dz * s + nz * off, nx, 0, nz, (c0[0] - dx * s) * -dx + (c0[1] - dz * s) * -dz, y, f.x + s / w.th * f.nu, f.y + (y - w.y0) / hh * f.nv, mt, kd, w.decay, w.damp, 0.1, H, id, w.y1);
        quad(P(0, w.y0), P(w.th, w.y0), P(w.th, w.y1), P(0, w.y1));
        if (w.base && w.y0 < 0.01 && w.y1 > 0.5) { const bh = [0, 0.1, 0.085, 0.14][w.base], bm = w.base === 2 ? L.WOODTRIM : L.TRIM, off = w.base === 3 ? 0.016 : 0.01; quad(P(-off, 0, bm, KIND.TRIM, off), P(w.th + off, 0, bm, KIND.TRIM, off), P(w.th + off, bh, bm, KIND.TRIM, off), P(-off, bh, bm, KIND.TRIM, off)); }
      }
      // horizontal faces
      const flat = (y, up, mt, kd, ov = 0) => {
        const f = face(Math.ceil(len / LT), Math.ceil(w.th / LT), { t: 4, ax: w.ax, az: w.az, ux, uz, L: len, th: w.th, y, ny: up });
        const P = (s, e) => vert(w.ax + ux * s - uz * (ht + ov) * e, y, w.az + uz * s + ux * (ht + ov) * e, 0, up, 0, plat ? w.ax + ux * s - uz * ht * e : s, plat ? w.az + uz * s + ux * ht * e : ht * e, f.x + Math.min(1, Math.max(0, s / len)) * f.nu, f.y + (e * 0.5 + 0.5) * f.nv, mt, kd, w.decay, w.damp, 0.1, H, id, w.y1);
        const q = [P(-ov, -1), P(len + ov, -1), P(len + ov, 1), P(-ov, 1)]; up > 0 ? quad(q[0], q[3], q[2], q[1]) : quad(...q); return f;
      };
      if (cap) {
        if (w.top === 2) { // timber capping on half walls
          const f = flat(w.y1 + 0.022, 1, L.WOODTRIM, KIND.TRIM, 0.016);
          for (const e of [-1, 1]) { const P = (s, y) => vert(w.ax + ux * s - uz * (ht + 0.016) * e, y, w.az + uz * s + ux * (ht + 0.016) * e, -uz * e, 0, ux * e, s, y, f.x + Math.min(1, Math.max(0, s / len)) * f.nu, f.y + f.nv * (e * 0.5 + 0.5), L.WOODTRIM, KIND.TRIM, w.decay, w.damp, 0.1, H, id, w.y1); const q = [P(-0.016, w.y1 - 0.004), P(len + 0.016, w.y1 - 0.004), P(len + 0.016, w.y1 + 0.022), P(-0.016, w.y1 + 0.022)]; e > 0 ? quad(...q) : quad(q[1], q[0], q[3], q[2]); }
        } else flat(w.y1, 1, plat ? L.CARPET : w.y1 < 1.2 ? L.TRIM : mat, plat ? KIND.FLOOR : KIND.TRIM);
      }
      if (w.y0 > 0.05) flat(w.y0, -1, w.wp, K);
    }
    ranges[id * 3] = gi; ranges[id * 3 + 1] = start; ranges[id * 3 + 2] = out.length - start;
  });
  const lmH = Math.ceil(top / 32) * 32, verts = new Float32Array(V);
  for (let n = 0; n < nv; n++) { verts[n * STRIDE + 8] /= LMW; verts[n * STRIDE + 9] /= lmH; }
  const gr = groups.map((g, n) => {
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const q of g) for (let c = 0; c < 3; c++) { const v = verts[q * STRIDE + c]; if (v < b[c]) b[c] = v; if (v > b[c + 3]) b[c + 3] = v; }
    return { idx: new Uint32Array(g), ceil: n & 1, box: b };
  });
  return { verts, groups: gr, ranges, faces, lmW: LMW, lmH };
}
