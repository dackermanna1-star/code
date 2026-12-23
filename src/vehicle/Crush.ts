import type { Dims } from './specs';
import { clamp, saturate } from '../core/math';

/**
 * Plastic crush zones.
 *
 * Every vehicle carries ~56 nodes around its shell. A node is pushed inwards when something occupies its
 * rest position; up to its yield force it is a stiff spring, beyond that it crushes permanently. The sum of node
 * forces is what decelerates the car, so a frontal hit takes 60-100 ms and crumples progressively, a pole leaves
 * a V, and an offset hit spins the car. The body mesh follows the same nodes (see CarDamage).
 */
export type Region = 'front' | 'rear' | 'left' | 'right' | 'roof';
export interface CrushNode {
  region: Region;
  /** rest position on the shell */
  x: number; y: number; z: number;
  /** inward unit direction */
  dx: number; dy: number; dz: number;
  /** permanent crush along the inward direction */
  c: number; max: number;
  /** elastic part this step */
  e: number;
  k: number; f0: number;
  /** index along the perimeter ring, or -1 */
  ring: number;
  /** -1..1 position across the face (lateral for front/rear, longitudinal for sides) */
  u: number; row: number;
}

export class CrushBody {
  nodes: CrushNode[] = [];
  /** Closed loop of node indices at bumper height, counter-clockwise seen from above. */
  ring: number[] = [];
  /** Bumped whenever any node moves permanently. */
  version = 0;
  /** Bounding radius for broad phase. */
  radius: number;
  readonly zf: number; readonly zr: number; readonly hw: number;
  constructor(public d: Dims, public stiff: number, mass: number) {
    this.zf = d.WB / 2 + d.FO; this.zr = this.zf - d.L; this.hw = d.W / 2;
    this.radius = Math.hypot(d.L / 2 + 0.3, d.W / 2 + 0.2);
    const m = (mass / 1600) * stiff, y0 = d.clear + 0.24, y1 = Math.min(d.hood - 0.1, y0 + 0.36);
    const add = (n: Partial<CrushNode>) => this.nodes.push({ region: 'front', x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, c: 0, max: 0.5, e: 0, k: 9e5, f0: 14000, ring: -1, u: 0, row: 0, ...n } as CrushNode);
    // plan-view corner rounding pulls the outer nodes back
    const bow = (u: number) => 0.34 * Math.pow(Math.abs(u), 3.2);
    const NF = 9;
    for (const [row, y] of [[0, y0], [1, y1]] as const) {
      for (let i = 0; i < NF; i++) {
        const u = (i / (NF - 1)) * 2 - 1, x = u * (this.hw - 0.05);
        add({ region: 'front', x, y, z: this.zf - bow(u) - row * 0.05, dz: -1, max: Math.min(0.78, d.FO + 0.12), k: 1.0e6 * m, f0: 14500 * m * (row ? 0.75 : 1.1), u, row });
      }
      for (let i = 0; i < NF; i++) {
        const u = (i / (NF - 1)) * 2 - 1, x = u * (this.hw - 0.05);
        add({ region: 'rear', x, y: y + 0.03, z: this.zr + bow(u) * 0.8 + row * 0.03, dz: 1, max: Math.min(0.72, d.L - d.WB - d.FO + 0.08), k: 9e5 * m, f0: 12500 * m * (row ? 0.8 : 1.05), u, row });
      }
      const NS = 7, za = this.zf - 0.55, zb = this.zr + 0.5;
      for (const s of [1, -1]) for (let i = 0; i < NS; i++) {
        const t = i / (NS - 1), z = za + (zb - za) * t;
        const wheel = Math.min(Math.abs(z - d.WB / 2), Math.abs(z + d.WB / 2)) < 0.42 ? 1.9 : 1;
        add({ region: s > 0 ? 'left' : 'right', x: s * this.hw, y: y + 0.05, z, dx: -s, max: 0.4, k: 7e5 * m, f0: 9500 * m * wheel * (row ? 0.8 : 1), u: 1 - 2 * t, row });
      }
    }
    for (const z of [d.WB * 0.12, -d.WB * 0.12, -d.WB * 0.34]) for (const s of [1, -1])
      add({ region: 'roof', x: s * (this.hw - 0.32), y: d.H - 0.02, z, dy: -1, max: 0.42, k: 4.5e5 * m, f0: 16000 * m, u: s, row: 0 });
    // ring: front left->right (x + to -), right side front->rear, rear right->left, left side rear->front
    const find = (r: Region, i: number) => this.nodes.findIndex(n => n.region === r && n.row === 0) + i;
    for (let i = NF - 1; i >= 0; i--) this.ring.push(find('front', i));
    for (let i = 0; i < 7; i++) this.ring.push(find('right', i));
    for (let i = 0; i < NF; i++) this.ring.push(find('rear', i));
    for (let i = 6; i >= 0; i--) this.ring.push(find('left', i));
    this.ring.forEach((n, i) => (this.nodes[n].ring = i));
  }
  /** Force plateau rises as the structure stacks up. */
  yieldForce(n: CrushNode) { const t = n.c / n.max; return n.f0 * (1 + 2.6 * t + 1.6 * t * t * t + (t > 0.85 ? (t - 0.85) * 40 : 0)); }

  /** Push node i in by dc and drag its neighbours so sheet metal stays continuous. */
  crush(i: number, dc: number) {
    const n = this.nodes[i];
    const nc = clamp(n.c + dc, 0, n.max);
    if (nc - n.c < 1e-5) return;
    n.c = nc; this.version++;
    for (const m of this.nodes) {
      if (m === n) continue;
      if (m.region === n.region) {
        const dist = Math.hypot(m.x - n.x, (m.y - n.y) * 0.6, m.z - n.z);
        const pull = nc * 0.93 - dist * (n.region === 'left' || n.region === 'right' ? 0.42 : 0.72);
        if (pull > m.c) m.c = Math.min(pull, m.max);
      }
    }
  }
  /** Average crush over a region, optionally limited to a lateral band. */
  avg(r: Region, u0 = -1.01, u1 = 1.01) {
    let s = 0, k = 0;
    for (const n of this.nodes) if (n.region === r && n.u >= u0 && n.u <= u1) { s += n.c; k++; }
    return k ? s / k : 0;
  }
  max(r: Region, u0 = -1.01, u1 = 1.01) {
    let s = 0;
    for (const n of this.nodes) if (n.region === r && n.u >= u0 && n.u <= u1) s = Math.max(s, n.c);
    return s;
  }
  total() { let s = 0; for (const n of this.nodes) s += saturate(n.c / n.max); return s / this.nodes.length; }
  snapshot() { return Float32Array.from(this.nodes, n => n.c); }
  restore(a: ArrayLike<number>) { this.nodes.forEach((n, i) => (n.c = a[i])); this.version++; }
  reset() { for (const n of this.nodes) n.c = n.e = 0; this.version++; }
}
