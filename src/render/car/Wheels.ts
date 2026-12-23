import * as THREE from 'three';
import type { VehicleSpec } from '../../vehicle/specs';
import { shapeFor } from './shapes';
import { carMaterial, newCarUniforms, type CarUniforms } from './CarMaterial';
import { MT } from './CarGeo';

class WG { p: number[] = []; n: number[] = []; i: number[] = []; uv: number[] = []; idx: number[] = []; m = 0; ch = 0;
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u = 0, w = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.uv.push(u, w); this.i.push(this.m, 0, this.ch, 1); return this.p.length / 3 - 1; }
  /** Revolve [x, r] profile about X. */
  lathe(pr: [number, number][], seg: number, uvs?: number[]) { const N = pr.length, base = this.p.length / 3; for (let s = 0; s <= seg; s++) { const a = (s / seg) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); for (let k = 0; k < N; k++) { const A = pr[Math.max(0, k - 1)], B = pr[Math.min(N - 1, k + 1)], dx = B[0] - A[0], dr = B[1] - A[1], l = Math.hypot(dx, dr) || 1; this.v(pr[k][0], pr[k][1] * c, pr[k][1] * q, dr / l, (-dx / l) * c, (-dx / l) * q, s / seg, uvs ? uvs[k] : k / (N - 1)); } } for (let s = 0; s < seg; s++) for (let k = 0; k < N - 1; k++) { const a = base + s * N + k, b = a + N; this.idx.push(a, a + 1, b + 1, a, b + 1, b); } }
  /** Tapered bar from radius r0 to r1 at angle a. w = half widths, x = outer face, d = depth. */
  spoke(a: number, r0: number, r1: number, w0: number, w1: number, x0: number, x1: number, d: number, twist = 0) { const P = (r: number, w: number, x: number, t: number) => { const c = Math.cos(a + t), s = Math.sin(a + t); return [x, r * c - w * s, r * s + w * c]; }; const A = [P(r0, -w0, x0, 0), P(r0, w0, x0, 0), P(r1, w1, x1, twist), P(r1, -w1, x1, twist)], B = [P(r0, -w0, x0 - d, 0), P(r0, w0, x0 - d, 0), P(r1, w1, x1 - d, twist), P(r1, -w1, x1 - d, twist)]; const F = (q: number[][]) => { const e = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]], f = [q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2]]; const n = [e[2] * f[1] - e[1] * f[2], e[0] * f[2] - e[2] * f[0], e[1] * f[0] - e[0] * f[1]], l = Math.hypot(...n) || 1; const v = q.map(k => this.v(k[0], k[1], k[2], n[0] / l, n[1] / l, n[2] / l)); this.idx.push(v[0], v[2], v[1], v[0], v[3], v[2]); }; F([A[0], A[1], A[2], A[3]]); F([A[1], B[1], B[2], A[2]]); F([A[0], A[3], B[3], B[0]]); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.i, 4)); g.setAttribute('aUv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.idx); return g; }
}
/** Wheel with its outer face toward +X. */
export function wheelGeometry(sp: VehicleSpec, lod: number, bare = false) {
  const d = sp.dims, s = shapeFor(sp.body, d), g = new WG(), R = d.R, r = d.rim, w = d.tireW / 2, seg = lod === 2 ? 40 : lod ? 20 : 12, st = s.wheel;
  g.m = MT.rubber; const b = (R - r); g.lathe(([[w * 0.78, r - 0.004], [w * 0.98, r + b * 0.2], [w * 1.04, r + b * 0.5], [w * 0.97, r + b * 0.8], [w * 0.8, R - 0.006], [w * 0.4, R], [-w * 0.4, R], [-w * 0.8, R - 0.006], [-w * 0.97, r + b * 0.8], [-w * 1.04, r + b * 0.5], [-w * 0.98, r + b * 0.2], [-w * 0.78, r - 0.004]] as [number, number][]), seg, [0, 0.06, 0.13, 0.2, 0.28, 0.4, 0.6, 0.72, 0.8, 0.87, 0.94, 1]);
  if (bare) return g.build();
  g.m = MT.rim; const f = w * 0.8; g.lathe([[-w * 0.75, r - 0.034], [f - 0.03, r - 0.026], [f, r - 0.016], [f + 0.006, r - 0.004], [f, r + 0.006]], seg); // lip and barrel
  const hub = 0.062, xf = f - 0.016;
  if (lod === 0) { g.lathe([[xf - 0.02, 0.005], [xf - 0.03, r - 0.02]], seg); return g.build(); }
  const N = { five: 5, multi: 10, mesh: 18, truck: 6, turbine: 22, steel: 0, plain: 0 }[st];
  if (st === 'steel' || st === 'plain') { const dish: [number, number][] = [[xf - 0.012, r - 0.02], [xf - 0.05, r * 0.8], [xf - 0.045, r * 0.62], [xf - 0.005, r * 0.42], [xf - 0.01, r * 0.3]]; g.lathe(dish.reverse(), seg); g.m = st === 'steel' ? MT.chrome : MT.rim; g.lathe([[xf + 0.036, 0.002], [xf + 0.034, r * 0.16], [xf + 0.02, r * 0.3], [xf - 0.01, r * 0.36]], Math.min(24, seg)); g.m = MT.dark; for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.2832; g.spoke(a, r * 0.66, r * 0.77, 0.014, 0.018, xf - 0.04, xf - 0.043, 0.004); } }
  else if (st === 'mesh') for (let k = 0; k < N; k++) { const a = (k / N) * 6.2832; g.spoke(a, hub, r - 0.012, 0.007, 0.008, xf - 0.034, xf - 0.006, 0.022, 0.26); g.spoke(a, hub, r - 0.012, 0.007, 0.008, xf - 0.034, xf - 0.006, 0.022, -0.26); }
  else if (st === 'multi') for (let k = 0; k < N / 2; k++) for (const e of [-1, 1]) { const a = (k / (N / 2)) * 6.2832 + e * 0.17; g.spoke(a, hub, r - 0.012, 0.012, 0.0105, xf - 0.04, xf - 0.004, 0.03, e * 0.1); }
  else for (let k = 0; k < N; k++) { const a = (k / N) * 6.2832; const q = st === 'five' ? [0.024, 0.029] : st === 'truck' ? [0.03, 0.036] : [0.0085, 0.016]; g.spoke(a, hub, r - 0.012, q[0], q[1], xf - (st === 'truck' ? 0.02 : 0.045), xf - 0.004, 0.032, st === 'turbine' ? 0.12 : 0); }
  if (st !== 'steel' && st !== 'plain') { g.m = MT.rim; g.lathe([[xf - 0.022, 0.002], [xf - 0.024, hub * 0.55], [xf - 0.03, hub * 0.6], [xf - 0.034, hub + 0.006], [xf - 0.06, hub + 0.012]], 16); g.m = MT.chrome; for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.2832 + 0.3; g.spoke(a, hub * 0.68, hub * 0.95, 0.007, 0.007, xf - 0.022, xf - 0.022, 0.012); } }
  g.m = MT.disc; const dr = r * 0.8, dx = -w * 0.02; g.lathe([[dx, 0.05], [dx, dr], [dx - 0.024, dr], [dx - 0.024, 0.05]], lod === 2 ? 28 : 14); g.m = MT.metal; g.lathe([[dx + 0.05, 0.002], [dx + 0.05, 0.075], [dx, 0.085]], 14);
  if (st !== 'plain') { g.m = MT.dashLights; g.lathe([[xf - 0.022, 0.05], [xf - 0.01, r - 0.02]], seg); } // motion-blurred spokes
  return g.build();
}
export function caliperGeometry(sp: VehicleSpec) { const d = sp.dims, g = new WG(), r = d.rim * 0.8, w = d.tireW / 2; g.m = MT.caliper; const n = 5; for (let k = 0; k < n; k++) { const a = Math.PI / 2 + (k - (n - 1) / 2) * 0.15; g.spoke(a, r * 0.62, r * 1.04, 0.026 * (r / 0.2), 0.03 * (r / 0.2), 0.03 - w * 0.02, 0.03 - w * 0.02, 0.085); } return g.build(); }

interface Pool { u: CarUniforms; mesh: THREE.InstancedMesh; attr: THREE.InstancedBufferAttribute; n: number; cap: number }
/** Every wheel in the scene, batched by vehicle type. Refilled each frame. */
export class WheelPool {
  private pools = new Map<string, Pool>(); private rims = new Map<string, string | number>(); private scene: THREE.Object3D;
  constructor(scene: THREE.Object3D) { this.scene = scene; }
  private get(sp: VehicleSpec, lod: number, kind: 'w' | 'c') { const k = `${sp.id}|${lod}|${kind}`; let p = this.pools.get(k); if (!p) { const s = shapeFor(sp.body, sp.dims), u = newCarUniforms(); u.uCols.value[0].set(this.rims.get(sp.id) ?? (sp.police ? 0x1a1b1d : s.rimColor)); u.uCols.value[1].set(s.caliper); const g = kind === 'w' ? wheelGeometry(sp, lod) : caliperGeometry(sp), cap = lod === 2 ? 40 : 120, attr = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); attr.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aWheel', attr); const mesh = new THREE.InstancedMesh(g, carMaterial(u, 'wheel'), cap); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = kind === 'w'; mesh.receiveShadow = true; this.scene.add(mesh); p = { mesh, attr, n: 0, cap, u }; this.pools.set(k, p); } return p; }
  begin() { for (const p of this.pools.values()) p.n = 0; }
  add(sp: VehicleSpec, lod: number, m: THREE.Matrix4, spin: number, caliper: THREE.Matrix4 | null) { const p = this.get(sp, lod, 'w'); if (p.n < p.cap) { m.toArray(p.mesh.instanceMatrix.array, p.n * 16); p.attr.setXYZW(p.n, Math.min(1, Math.max(0, (Math.abs(spin) - 14) / 30)), Math.random() * 40, 0, 0); p.n++; } if (caliper) { const c = this.get(sp, 2, 'c'); if (c.n < c.cap) { caliper.toArray(c.mesh.instanceMatrix.array, c.n * 16); c.attr.setXYZW(c.n, 0, 0, 0, 0); c.n++; } } }
  end() { for (const p of this.pools.values()) { p.mesh.count = p.n; p.mesh.visible = p.n > 0; if (p.n) { p.mesh.instanceMatrix.needsUpdate = true; p.attr.needsUpdate = true; } } }
  rimColor(sp: VehicleSpec, hex: string) { const c = hex || shapeFor(sp.body, sp.dims).rimColor; this.rims.set(sp.id, c); for (const [k, p] of this.pools) if (k.startsWith(sp.id + '|')) p.u.uCols.value[0].set(c); }
}
