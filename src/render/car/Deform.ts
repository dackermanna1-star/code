import type { CrushBody } from '../../vehicle/Crush';
import type { Dims } from '../../vehicle/specs';
import type { BodyMesh } from './CarGeo';
import { clamp, noise3, smoothstep } from '../../core/math';

/**
 * Moves the sheet metal with the crush nodes. Weights are worked out once per mesh; applying a new crush
 * state is then a weighted sum per vertex plus folds where the metal is being compressed.
 */
export class Deformer {
  private wi: Int16Array; private ww: Float32Array; private n: number; private tmp: Float32Array; private cl: Float32Array; private nse: Float32Array;
  constructor(private m: BodyMesh, c: CrushBody, private d: Dims) {
    const n = (this.n = m.pos.length / 3); this.wi = new Int16Array(n * 16).fill(-1); this.ww = new Float32Array(n * 16); this.tmp = new Float32Array(n); this.cl = new Float32Array(m.nCluster * 3); this.nse = new Float32Array(n * 3);
    const by = { front: [] as number[], rear: [] as number[], left: [] as number[], right: [] as number[], roof: [] as number[] }; c.nodes.forEach((q, i) => by[q.region].push(i));
    const N = c.nodes, tmp: [number, number][] = [];
    const pick = (ids: number[], slot: number, i: number, du: (k: number) => number, wide: number) => { tmp.length = 0; let s = 0; for (const k of ids) { const a = du(k); if (a < wide) { const w = (1 - a / wide) ** 2; tmp.push([k, w]); s += w; } } tmp.sort((a, b) => b[1] - a[1]); const L = Math.min(4, tmp.length); s = 0; for (let k = 0; k < L; k++) s += tmp[k][1]; for (let k = 0; k < L; k++) { this.wi[i * 16 + slot * 4 + k] = tmp[k][0]; this.ww[i * 16 + slot * 4 + k] = tmp[k][1] / (s || 1); } };
    for (let i = 0; i < n; i++) {
      const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2]; const nx = clamp(x, -c.hw + 0.05, c.hw - 0.05), ny = clamp(y, d.clear + 0.24, d.hood - 0.08);
      if (z > 0) pick(by.front, 0, i, k => Math.hypot(N[k].x - nx, (N[k].y - ny) * 0.45), 0.34); else pick(by.rear, 1, i, k => Math.hypot(N[k].x - nx, (N[k].y - ny) * 0.45), 0.34);
      pick(x >= 0 ? by.left : by.right, 2, i, k => Math.hypot((N[k].z - clamp(z, c.zr + 0.5, c.zf - 0.55)) * 0.55, (N[k].y - ny) * 0.4), 0.42);
      if (y > d.belt - 0.1) pick(by.roof, 3, i, k => Math.hypot(N[k].x - clamp(x, -0.6, 0.6), N[k].z - clamp(z, -d.WB * 0.34, d.WB * 0.12)), 1.1);
      this.nse[i * 3] = noise3(x * 5.2, y * 5.2, z * 5.2); this.nse[i * 3 + 1] = noise3(x * 5.2 + 40, y * 5.2, z * 5.2); this.nse[i * 3 + 2] = noise3(x * 11 + 9, y * 11, z * 11);
    }
  }
  /** Displacement of an arbitrary rest point, for lamps, wheels and cameras. */
  static point(c: CrushBody, x: number, y: number, z: number, out: { x: number; y: number; z: number }) {
    let f = 0; const lat = z > 0 ? 'front' : 'rear'; let s = 0; for (const n of c.nodes) if (n.region === lat) { const w = Math.max(0, 1 - Math.abs(n.x - x) / 0.35); f += w * n.c; s += w; } f = s ? f / s : 0; const q = z > 0 ? c.zf - z : z - c.zr, L = f * 1.75 + 0.3, k = Math.max(0, 1 - q / L); out.x = x; out.y = y; out.z = z - Math.sign(z) * f * k; return out;
  }
  apply(c: CrushBody, pos: Float32Array, nrm: Float32Array, dmg: Float32Array) {
    const { m, d, wi, ww, n, nse } = this, R = m.pos, N = c.nodes, get = (i: number, s: number) => { let a = 0; const o = i * 16 + s * 4; for (let k = 0; k < 4; k++) { const id = wi[o + k]; if (id < 0) break; a += N[id].c * ww[o + k]; } return a; };
    let any = false; for (const q of N) if (q.c > 0.002) { any = true; break; }
    if (!any) { pos.set(m.pos); nrm.set(m.nrm); dmg.fill(0); return; }
    const zf = c.zf, zr = c.zr, fA = c.avg('front'), rA = c.avg('rear');
    for (let i = 0; i < n; i++) {
      let x = R[i * 3], y = R[i * 3 + 1], z = R[i * 3 + 2]; const x0 = x, y0 = y, z0 = z; let D = 0; const top = smoothstep(d.hood - 0.32, d.hood - 0.08, y0), cabin = y0 > d.belt + 0.04 ? 0.4 : 1;
      if (z0 > 0) { const cf = get(i, 0) * cabin; if (cf > 0.002) { const q = zf - z0, L = cf * 1.75 + 0.3, k = 1 - q / L; if (k > 0) { z -= cf * k; const comp = Math.min(1, cf / L * 1.6), fold = Math.sin(Math.min(1, q / L) * Math.PI); const cen = 1 - Math.min(1, Math.abs(x0) / c.hw) ** 2; y += top * fold * cf * (0.42 * cen + 0.12) * (z0 < zf - 0.18 ? 1 : 0.4); x += Math.sign(x0) * fold * cf * 0.2 * smoothstep(c.hw * 0.7, c.hw, Math.abs(x0)); D = Math.max(D, comp * (0.35 + 0.65 * k) * Math.min(1, cf * 4)); y -= (1 - top) * k * cf * 0.12; } } if (fA > 0.2 && z0 > zf - 2 && y0 > d.hood - 0.2) y += 0; }
      else { const cr = get(i, 1) * cabin; if (cr > 0.002) { const q = z0 - zr, L = cr * 1.75 + 0.28, k = 1 - q / L; if (k > 0) { z += cr * k; const comp = Math.min(1, cr / L * 1.6), fold = Math.sin(Math.min(1, q / L) * Math.PI); y += top * fold * cr * 0.32; x += Math.sign(x0) * fold * cr * 0.18 * smoothstep(c.hw * 0.7, c.hw, Math.abs(x0)); D = Math.max(D, comp * (0.35 + 0.65 * k) * Math.min(1, cr * 4)); } } }
      const cs = get(i, 2); if (cs > 0.002) { const q = c.hw - Math.abs(x0), L = cs * 1.6 + 0.32, k = 1 - q / L; if (k > 0) { const h = y0 > d.belt ? 1 - 0.62 * Math.min(1, (y0 - d.belt) / (d.H - d.belt)) : 1; x -= Math.sign(x0) * cs * k * h; D = Math.max(D, Math.min(1, cs * 3.4) * k * h); } }
      if (y0 > d.belt - 0.1) { const co = get(i, 3); if (co > 0.002) { const k = Math.min(1, (y0 - d.belt + 0.1) / (d.H - d.belt)); y -= co * k; x += Math.sign(x0) * co * 0.18 * Math.sin(k * Math.PI); D = Math.max(D, Math.min(1, co * 3) * k); } }
      if (D > 0) { const a = Math.min(D, 1) * 0.055, b = Math.min(D, 1) * 0.02; x += nse[i * 3] * a + nse[i * 3 + 2] * b; y += nse[i * 3 + 1] * a * 0.8; z += nse[i * 3 + 2] * b - nse[i * 3] * a * 0.5; }
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; dmg[i] = D;
    }
    void rA; this.normals(pos, nrm);
  }
  private normals(pos: Float32Array, nrm: Float32Array) {
    const I = this.m.idx, C = this.m.cluster, A = this.cl; A.fill(0);
    for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [I[t], I[t + 1], I[t + 2]]) { const q = C[k] * 3; A[q] += x; A[q + 1] += y; A[q + 2] += z; } }
    for (let i = 0; i < this.n; i++) { const q = C[i] * 3, l = Math.hypot(A[q], A[q + 1], A[q + 2]) || 1; nrm[i * 3] = A[q] / l; nrm[i * 3 + 1] = A[q + 1] / l; nrm[i * 3 + 2] = A[q + 2] / l; }
  }
}
