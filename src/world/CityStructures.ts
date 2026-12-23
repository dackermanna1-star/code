import * as THREE from 'three';
import { CityPlan, XS, ZS, NX, NZ, HWX, HWZ, TUNNEL, RIV0, RIV1, WATER_Y, CURB, STYLE, type Ribbon } from './CityPlan';
import { Geo, LAY, type Mat } from '../render/meshkit';
import { ATLAS } from '../render/textures';
import { pierLayout } from '../sim/PhysicsWorld';
import { RNG, lerp } from '../core/math';
import type { StaticLight } from '../render/shared';

const CON: Mat = { l: LAY.concreteStain, r: 1, c: 0xb4afa4 };

/** Expressway, bridges, tunnel, parking garages and the far skyline. */
export function buildStructures(plan: CityPlan, mat: THREE.Material, parent: THREE.Object3D): StaticLight[] {
  const lights: StaticLight[] = [];
  const add = (g: Geo, name: string, cast = true) => { if (g.empty) return; const m = new THREE.Mesh(g.build(), mat); m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = name; parent.add(m); };
  for (const r of plan.ribbons) {
    if (r.kind === 'highway' || r.kind === 'ramp') deck(plan, r, add, lights);
    else if (r.kind === 'bridge') bridge(r, add, lights);
    else if (r.kind === 'plank') { const g = new Geo(); g.use({ l: LAY.wood, c: 0xc8b090 }); const a = r.pts[0], b = r.pts[r.pts.length - 1]; for (const s of [-1, 1]) g.beam([a[0], a[1] - 0.12, a[2] + s * r.hw * 0.9], [b[0], b[1] - 0.12, b[2] + s * r.hw * 0.9], 0.14, 0.2); for (const t of [0.35, 0.7, 0.97]) { const x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t); for (const s of [-1, 0, 1]) g.beam([x, a[1] - 0.3, a[2] + s * r.hw * 0.85], [x, y - 0.1, a[2] + s * r.hw * 0.85], 0.16); } add(g, 'plank'); }
  }
  // piers
  const g = new Geo();
  for (const q of pierLayout(plan)) {
    g.xf(q.x, q.y, q.z, q.yaw); g.use(CON); g.box(-q.hx, q.hx, -1, q.h, -q.hz, q.hz, 15);
    const w = q.hx < 1 ? 3.6 : 9.6; g.box(-w, w, q.h - 0.1, q.h + 0.55, -q.hz, q.hz, 63); // cap beam
    g.quad([-w, q.h - 0.1, q.hz], [-q.hx, q.h - 1.8, q.hz], [q.hx, q.h - 1.8, q.hz], [w, q.h - 0.1, q.hz], [0, 0, 1], 0, 0, w * 2, 1.7); g.quad([w, q.h - 0.1, -q.hz], [q.hx, q.h - 1.8, -q.hz], [-q.hx, q.h - 1.8, -q.hz], [-w, q.h - 0.1, -q.hz], [0, 0, -1], 0, 0, w * 2, 1.7);
    for (const s of [-1, 1]) { const A = [s * q.hx, q.h - 1.8], B = [s * w, q.h - 0.1], n = [s * 0.2, -0.98, 0]; s > 0 ? g.quad([A[0], A[1], q.hz], [A[0], A[1], -q.hz], [B[0], B[1], -q.hz], [B[0], B[1], q.hz], n, 0, 0, 1.5, 3) : g.quad([A[0], A[1], -q.hz], [A[0], A[1], q.hz], [B[0], B[1], q.hz], [B[0], B[1], -q.hz], n, 0, 0, 1.5, 3); }
    if (Math.sin(q.x * 7.3) > 0.2) { g.sign(0, 1, 1); const u = ATLAS.graffiti(Math.floor(Math.abs(q.z + q.x)) % 8); g.quad([-1.6, 0.4, q.hz + 0.02], [1.6, 0.4, q.hz + 0.02], [1.6, 2.6, q.hz + 0.02], [-1.6, 2.6, q.hz + 0.02], [0, 0, 1], ...u); }
    if (q.hx > 1 && q.h > 4) lights.push({ x: q.x + 3 * Math.cos(q.yaw), y: q.y + q.h - 0.6, z: q.z - 3 * Math.sin(q.yaw), type: 0, power: 20 });
    g.xf();
  }
  add(g, 'piers');
  tunnel(plan, add, lights); for (const q of plan.garages) garage(q, add, lights); skyline(add);
  return lights;
}

type Add = (g: Geo, name: string, cast?: boolean) => void;
/** Sweep a closed [lateral, height] outline along a ribbon. lateral + = left of travel. */
function sweep(g: Geo, r: Ribbon, k0: number, k1: number, prof: [number, number][], closed = true, skip?: (s: number) => boolean, s0 = 0) {
  let s = s0; const N = prof.length, segs = closed ? N : N - 1;
  for (let k = k0; k < k1; k++) {
    const a = r.pts[k], b = r.pts[k + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]); const mid = s + L / 2;
    if (!(skip && skip(mid))) {
      const lat = (i: number) => { const p = r.pts[Math.max(0, i - 1)], q = r.pts[Math.min(r.pts.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1; return [(q[2] - p[2]) / l, -(q[0] - p[0]) / l]; };
      const la = lat(k), lb = lat(k + 1); let v = 0;
      for (let j = 0; j < segs; j++) {
        const p = prof[j], q = prof[(j + 1) % N], dl = q[0] - p[0], dh = q[1] - p[1], w = Math.hypot(dl, dh); if (w < 1e-4) continue; const nl = dh / w, nh = -dl / w;
        const A = [a[0] + la[0] * p[0], a[1] + p[1], a[2] + la[1] * p[0]], B = [b[0] + lb[0] * p[0], b[1] + p[1], b[2] + lb[1] * p[0]], C = [b[0] + lb[0] * q[0], b[1] + q[1], b[2] + lb[1] * q[0]], D = [a[0] + la[0] * q[0], a[1] + q[1], a[2] + la[1] * q[0]];
        g.quad(B, A, D, C, [la[0] * nl, nh, la[1] * nl], s, v, s + L, v + w); v += w;
      }
    }
    s += L;
  }
  return s;
}
const JERSEY = (x: number, s: number): [number, number][] => [[x + 0.3 * s, 0], [x + 0.3 * s, 0.08], [x + 0.13 * s, 0.33], [x + 0.08 * s, 0.84], [x - 0.08 * s, 0.84], [x - 0.13 * s, 0.33], [x - 0.3 * s, 0.08], [x - 0.3 * s, 0]].map(q => q as [number, number]);
const orient = (p: [number, number][]) => { let a = 0; p.forEach((q, i) => { const n = p[(i + 1) % p.length]; a += q[0] * n[1] - n[0] * q[1]; }); return a > 0 ? p : [...p].reverse() as [number, number][]; };

function deck(plan: CityPlan, r: Ribbon, add: Add, lights: StaticLight[]) {
  const CH = 40, hw = r.hw; let s = 0;
  for (let k0 = 0; k0 < r.pts.length - 1; k0 += CH) {
    const k1 = Math.min(r.pts.length - 1, k0 + CH), g = new Geo(); g.use(CON);
    // girder: slab with haunches
    const e0 = s, inGap = (gap: [number, number][] | undefined) => (m: number) => !!gap?.some(q => m > q[0] && m < q[1]);
    sweep(g, r, k0, k1, orient([[hw + 0.35, 0.02], [hw + 0.35, -0.45], [hw * 0.72, -0.95], [-hw * 0.72, -0.95], [-hw - 0.35, -0.45], [-hw - 0.35, 0.02]]), false, undefined, e0);
    sweep(g, r, k0, k1, orient([[hw + 0.35, 0.02], [hw - 0.1, 0.02]]), false, undefined, e0);
    g.use({ l: LAY.concreteStain, r: 1, c: 0xc4c0b6 });
    sweep(g, r, k0, k1, orient(JERSEY(hw, 1)), true, inGap(r.gapL), e0); sweep(g, r, k0, k1, orient(JERSEY(-hw, 1)), true, inGap(r.gapR), e0); if (r.median) sweep(g, r, k0, k1, orient(JERSEY(0, 1)), true, undefined, e0);
    for (let k = k0; k < k1; k++) { // embankment sides
      const a = r.pts[k], b = r.pts[k + 1], ha = a[1] - plan.baseHeight(a[0], a[2]), hb = b[1] - plan.baseHeight(b[0], b[2]); s += Math.hypot(b[0] - a[0], b[2] - a[2]); if (Math.min(ha, hb) > 4.2) continue;
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = (b[2] - a[2]) / l, nz = -(b[0] - a[0]) / l; g.use({ l: LAY.brickPaint, r: 1, c: 0xa8a49a });
      for (const q of [1, -1]) { const o = (hw + 0.2) * q, A = [a[0] + nx * o, a[1] - ha - 0.5, a[2] + nz * o], B = [b[0] + nx * o, b[1] - hb - 0.5, b[2] + nz * o], C = [B[0], b[1], B[2]], D = [A[0], a[1], A[2]]; q > 0 ? g.quad(B, A, D, C, [nx, 0, nz], 0, 0, l, ha) : g.quad(A, B, C, D, [-nx, 0, -nz], 0, 0, l, ha); }
    }
    add(g, 'deck');
  }
  // lights, sign gantries
  let acc = 0, sg = 0, n = 0; const f = new Geo();
  for (let k = 1; k < r.pts.length - 1; k++) {
    const a = r.pts[k - 1], b = r.pts[k], L = Math.hypot(b[0] - a[0], b[2] - a[2]); acc += L; sg += L; const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
    if (r.kind === 'ramp') { if (acc > 26 && b[1] > 2) { acc = 0; f.xf(b[0], b[1], b[2], yaw); f.use({ l: LAY.corrugated, r: 0.6, m: 0.6, c: 0x8c9092 }); f.beam([hw + 0.3, 0, 0], [hw + 0.3, 7, 0], 0.16); f.beam([hw + 0.3, 7, 0], [hw - 1.6, 7.4, 0], 0.1); f.use({ l: LAY.concrete, c: 0xffa250, e: 11 }); f.cbox(hw - 1.8, 7.3, 0, 0.8, 0.1, 0.34); f.xf(); lights.push({ x: b[0] + Math.cos(yaw) * (hw - 1.8), y: b[1] + 7.2, z: b[2] - Math.sin(yaw) * (hw - 1.8), type: 0, power: 40 }); } continue; }
    if (acc > 38) {
      acc = 0; f.xf(b[0], b[1], b[2], yaw); f.use({ l: LAY.corrugated, r: 0.6, m: 0.6, c: 0x8c9092 }); f.beam([0, 0.8, 0], [0, 10, 0], 0.2); for (const q of [-1, 1]) { f.beam([0, 9.9, 0], [q * 3, 10.5, 0], 0.11); f.use({ l: LAY.concrete, c: 0xffa250, e: 11 }); f.cbox(q * 3.4, 10.4, 0, 0.9, 0.12, 0.36); f.use({ l: LAY.corrugated, r: 0.6, m: 0.6, c: 0x8c9092 }); lights.push({ x: b[0] + Math.cos(yaw) * q * 4.4, y: b[1] + 10.2, z: b[2] - Math.sin(yaw) * q * 4.4, type: 0, power: 56 }); } f.xf();
    }
    if (sg > 230) {
      sg = 0; n++; f.xf(b[0], b[1], b[2], yaw); f.use({ l: LAY.corrugated, r: 0.6, m: 0.65, c: 0x9a9ea0 }); for (const q of [-1, 1]) f.beam([q * (hw + 0.3), -0.3, 0], [q * (hw + 0.3), 8.4, 0], 0.34);
      for (const [y, z] of [[7, -0.4], [7, 0.4], [8.2, -0.4], [8.2, 0.4]]) f.beam([-hw - 0.3, y, z], [hw + 0.3, y, z], 0.12); for (let q = -hw; q < hw; q += 1.6) { f.beam([q, 7, 0.4], [q + 0.8, 8.2, 0.4], 0.06); f.beam([q + 0.8, 8.2, 0.4], [q + 1.6, 7, 0.4], 0.06); f.beam([q, 7, -0.4], [q + 0.8, 8.2, -0.4], 0.06); }
      // each carriageway reads its own face
      const u = ATLAS.highway(n), u2 = ATLAS.highway(n + 1), w = 6.4, h = 2.75; f.sign(0.32);
      f.quad([-2 - 0, 6.4, -0.55], [-2 - w, 6.4, -0.55], [-2 - w, 6.4 + h, -0.55], [-2, 6.4 + h, -0.55], [0, 0, -1], ...u); f.quad([2, 6.4, 0.55], [2 + w, 6.4, 0.55], [2 + w, 6.4 + h, 0.55], [2, 6.4 + h, 0.55], [0, 0, 1], ...u2);
      f.use({ l: LAY.corrugated, r: 0.7, m: 0.5, c: 0x888c8e }); f.quad([-2 - w, 6.4, -0.5], [-2, 6.4, -0.5], [-2, 6.4 + h, -0.5], [-2 - w, 6.4 + h, -0.5], [0, 0, 1], 0, 0, w, h); f.quad([2 + w, 6.4, 0.5], [2, 6.4, 0.5], [2, 6.4 + h, 0.5], [2 + w, 6.4 + h, 0.5], [0, 0, -1], 0, 0, w, h); f.xf();
    }
  }
  add(f, 'highwayFurniture');
}

function bridge(r: Ribbon, add: Add, lights: StaticLight[]) {
  const g = new Geo(), x = r.pts[0][0], z0 = r.pts[0][2], z1 = r.pts[r.pts.length - 1][2], hw = r.hw, id = r.id, mid = (z0 + z1) / 2, H = (z: number) => { const t = Math.max(0, Math.min(0.9999, (z - z0) / (z1 - z0))) * (r.pts.length - 1), i = Math.floor(t); return lerp(r.pts[i][1], r.pts[i + 1][1], t - i); };
  const steel: Mat = id === 'bridge2' ? { l: LAY.rust, r: 0.7, m: 0.45, c: 0x5c7c74 } : id === 'bridge8' ? { l: LAY.rust, r: 0.6, m: 0.4, c: 0x4a6a8c } : { l: LAY.concreteStain, r: 1, c: 0xb8b0a0 };
  g.use(id === 'bridge2' ? steel : CON); sweep(g, r, 0, r.pts.length - 1, orient([[hw + 0.4, 0.02], [hw + 0.4, -0.7], [hw * 0.8, -1.5], [-hw * 0.8, -1.5], [-hw - 0.4, -0.7], [-hw - 0.4, 0.02]]), false);
  // raised walkways
  g.use({ l: LAY.sidewalk, r: 1, c: 0xffffff }); for (const s of [1, -1]) sweep(g, r, 0, r.pts.length - 1, orient([[s * (hw - 1.3), 0], [s * (hw - 1.3), 0.02], [s * (hw + 0.4), 0.02], [s * (hw + 0.4), 0]]), true);
  const a = RIV0 + 1, b = RIV1 - 1, L = b - a;
  if (id === 'bridge2') { // Pratt truss
    const n = 10, st = L / n, T = 7.4; g.use(steel);
    for (const s of [-1, 1]) { const X = x + s * (hw + 0.1); for (let k = 0; k <= n; k++) { const z = a + k * st, y = H(z); if (k > 0 && k < n) g.beam([X, y, z], [X, y + T, z], 0.34); if (k < n) { const z2 = z + st, y2 = H(z2); g.beam([X, y + 0.2, z], [X, y2 + 0.2, z2], 0.4, 0.5); const lt = k === 0 ? 0.2 : T, rt = k === n - 1 ? 0.2 : T; g.beam([X, y + lt, z], [X, y2 + rt, z2], 0.42, 0.42); if (k > 0 && k < n - 1) k < n / 2 ? g.beam([X, y + T, z], [X, y2 + 0.2, z2], 0.2) : g.beam([X, y + 0.2, z], [X, y2 + T, z2], 0.2); g.beam([X - s * 0.2, y + 1.05, z], [X - s * 0.2, y2 + 1.05, z2], 0.12); g.beam([X - s * 0.2, y + 0.6, z], [X - s * 0.2, y2 + 0.6, z2], 0.1); } } }
    for (let k = 1; k < n; k++) { const z = a + k * st, y = H(z) + T; g.beam([x - hw - 0.1, y, z], [x + hw + 0.1, y, z], 0.3, 0.45); if (k < n - 1) { g.beam([x - hw, y, z], [x + hw, H(z + st) + T, z + st], 0.14); g.beam([x + hw, y, z], [x - hw, H(z + st) + T, z + st], 0.14); } lights.push({ x, y: y - 0.4, z, type: 0, power: 38 }); g.use({ l: LAY.concrete, c: 0xffa250, e: 9 }); g.cbox(x, y - 0.35, z, 0.5, 0.12, 0.3); g.use(steel); }
  } else { // parapets with rails
    g.use({ l: LAY.concreteStain, r: 1, c: 0xc0baad }); for (const s of [1, -1]) sweep(g, r, 0, r.pts.length - 1, orient([[s * (hw + 0.24), 0], [s * (hw + 0.24), 0.62], [s * (hw - 0.2), 0.62], [s * (hw - 0.2), 0]]), true);
    g.use({ l: LAY.rust, r: 0.6, m: 0.5, c: 0x2c3a3a }); for (const s of [1, -1]) for (let k = 0; k < r.pts.length - 1; k++) { const p = r.pts[k], q = r.pts[k + 1], X = x + s * hw; g.beam([X, p[1] + 1.1, p[2]], [X, q[1] + 1.1, q[2]], 0.09); g.beam([X, p[1] + 0.6, p[2]], [X, p[1] + 1.1, p[2]], 0.08); }
  }
  if (id === 'bridge6') { // deck arch
    for (const s of [-0.85, 0, 0.85]) { const X = x + s * hw; let pz = 0, py = 0; for (let k = 0; k <= 20; k++) { const t = k / 20, z = a + L * t, y = -6 + 5.6 * (1 - (2 * t - 1) ** 2) + H(mid) * 0; if (k) { g.use({ l: LAY.concreteStain, c: 0xb0a896 }); g.beam([X, py, pz], [X, y, z], 1.1, 1.3); } if (k % 2 === 0) g.beam([X, y, z], [X, H(z) - 1, z], 0.6); pz = z; py = y; } }
    for (let z = a + 6; z < b; z += 20) for (const s of [-1, 1]) { const X = x + s * hw, y = H(z); g.use({ l: LAY.rust, r: 0.6, m: 0.5, c: 0x2c3a3a }); g.beam([X, y + 0.6, z], [X, y + 4.4, z], 0.14); g.use({ l: LAY.concrete, c: 0xffe2b8, e: 8 }); g.lathe(X, y + 4.3, z, [[0.12, 0], [0.26, 0.2], [0.22, 0.45], [0.04, 0.6]], 8); lights.push({ x: X - s * 0.5, y: y + 4.4, z, type: 1, power: 26 }); }
  }
  if (id === 'bridge8') { // suspension
    const t0 = a + L * 0.2, t1 = a + L * 0.8, top = 27; for (const z of [t0, t1]) { const y = H(z); g.use(steel); for (const s of [-1, 1]) { g.cbox(x + s * (hw + 1), WATER_Y - 3, z, 1.6, top + 7, 2, 31); } for (const q of [9, 18, 26]) g.box(x - hw - 1, x + hw + 1, y + q - 1, y + q + 0.4, z - 0.6, z + 0.6, 63); for (const s of [-1, 1]) for (const q of [9, 18]) g.beam([x - s * (hw + 0.6), y + q, z], [x + s * (hw + 0.6), y + q + 8, z], 0.4); g.use({ l: LAY.concreteStain, c: 0xa8a498 }); g.cbox(x, -10, z, hw * 2 + 6, 7, 5, 31); g.use({ l: LAY.concrete, c: 0xff2414, e: -9 }); for (const s of [-1, 1]) g.cbox(x + s * (hw + 1), H(z) + top - 1.6, z, 0.5, 0.5, 0.5); }
    g.use({ l: LAY.rust, r: 0.6, m: 0.5, c: 0x506e8c }); const cable = (z: number) => { if (z < t0) return lerp(H(a) + 1, H(t0) + top - 2.5, (z - a) / (t0 - a)); if (z > t1) return lerp(H(t1) + top - 2.5, H(b) + 1, (z - t1) / (b - t1)); const u = (z - (t0 + t1) / 2) / ((t1 - t0) / 2); return H(mid) + 3 + (top - 5.5 - H(mid) + H(t0)) * u * u; };
    for (const s of [-1, 1]) { const X = x + s * (hw + 0.7); for (let k = 0; k < 40; k++) { const z = a + (L * k) / 40, q = a + (L * (k + 1)) / 40; g.beam([X, cable(z), z], [X, cable(q), q], 0.32); if (k % 2 === 1) g.beam([X, H(z), z], [X, cable(z), z], 0.07); if (k % 8 === 4) { g.use({ l: LAY.concrete, c: 0xf4fbff, e: 9 }); g.cbox(X, cable(z) - 0.1, z, 0.3, 0.3, 0.3); lights.push({ x: x + s * (hw - 1), y: H(z) + 7, z, type: 2, power: 34 }); g.use({ l: LAY.rust, r: 0.6, m: 0.5, c: 0x506e8c }); } } }
  }
  add(g, id);
}

function tunnel(plan: CityPlan, add: Add, lights: StaticLight[]) {
  const T = TUNNEL, g = new Geo(), n = 24, X = T.x, h = T.half; 
  const road = (z: number) => plan.baseHeight(X, z);
  for (let k = 0; k < n; k++) {
    const za = lerp(T.z0, T.z1, k / n), zb = lerp(T.z0, T.z1, (k + 1) / n), ya = road(za), yb = road(zb), H = 6.1;
    g.use({ l: LAY.tile, r: 1, c: 0xf0ecdc }); g.quad([X - h, ya - 0.2, zb], [X - h, ya - 0.2, za], [X - h, ya + H, za], [X - h, yb + H, zb], [1, 0, 0], za, 0, zb, H + 0.2); g.quad([X + h, ya - 0.2, za], [X + h, yb - 0.2, zb], [X + h, yb + H, zb], [X + h, ya + H, za], [-1, 0, 0], za, 0, zb, H + 0.2);
    g.use({ l: LAY.concreteDirty, r: 1, c: 0x8a867e }); g.quad([X - h, ya + H, za], [X + h, ya + H, za], [X + h, yb + H, zb], [X - h, yb + H, zb], [0, -1, 0], 0, za, 2 * h, zb);
    const zm = (za + zb) / 2, ym = (ya + yb) / 2 + H - 0.12; g.use({ l: LAY.concrete, c: 0xf2fff6, e: -9 }); for (const s of [-1, 1]) g.box(X + s * 4 - 0.16, X + s * 4 + 0.16, ym - 0.1, ym, zm - 1.4, zm + 1.4, 47);
    if (k % 2 === 0) lights.push({ x: X, y: ym - 0.3, z: zm, type: 6, power: 58 });
    g.use({ l: LAY.concrete, c: 0xb58a12, r: 0.8 }); for (const s of [-1, 1]) g.box(X + s * (h - 0.03) - 0.03, X + s * (h - 0.03) + 0.03, ym - H + 0.9, ym - H + 1.05, za, zb, 15 + 48);
  }
  for (const [z, s] of [[T.z0, -1], [T.z1, 1]] as const) { // portals
    const yy = road(z), top = yy + 9.4; g.use({ l: LAY.cobble, r: 1, c: 0xb8b0a0 }); const zz0 = Math.min(z, z + s * 0.9), zz1 = Math.max(z, z + s * 0.9); g.box(X - h - 4.5, X - h, yy - 1, top, zz0, zz1, 63); g.box(X + h, X + h + 4.5, yy - 1, top, zz0, zz1, 63); g.box(X - h, X + h, yy + 5.6, top, zz0, zz1, 63); g.use({ l: LAY.concrete, c: 0xc0b8a6 }); g.box(X - h - 4.9, X + h + 4.9, top, top + 0.5, zz0 - 0.2, zz1 + 0.2, 63);
    g.xf(X, yy + 7.4, z + s * 0.95, s > 0 ? 0 : Math.PI); g.sign(0.3); g.quad([-3.1, -0.65, 0], [3.1, -0.65, 0], [3.1, 0.65, 0], [-3.1, 0.65, 0], [0, 0, 1], ...ATLAS.street(3)); g.xf();
  }
  g.use({ l: LAY.cobble, r: 1, c: 0xb0a898 }); // side retaining faces between road trench and hill
  for (const s of [-1, 1]) for (let k = 0; k < n; k++) { const za = lerp(T.z0, T.z1, k / n), zb = lerp(T.z0, T.z1, (k + 1) / n), xx = X + s * (h + 0.7), ya = road(za) - 0.5, yb = road(zb) - 0.5, ta = Math.max(ya, plan.baseHeight(X + s * (h + 1.5), za) + 0.3), tb = Math.max(yb, plan.baseHeight(X + s * (h + 1.5), zb) + 0.3); s > 0 ? g.quad([xx, ya, zb], [xx, ya, za], [xx, ta, za], [xx, tb, zb], [1, 0, 0], za, 0, zb, 6) : g.quad([xx, ya, za], [xx, yb, zb], [xx, tb, zb], [xx, ta, za], [-1, 0, 0], za, 0, zb, 6); }
  add(g, 'tunnel', false);
}

function garage(q: { x0: number; z0: number; w: number; d: number; y: number; H: number }, add: Add, lights: StaticLight[]) {
  const g = new Geo(), x0 = q.x0, x1 = q.x0 + q.w, z0 = q.z0, z1 = q.z0 + q.d;
  g.use({ l: LAY.concreteStain, r: 1, c: 0xaaa69c }); for (let x = x0 + 0.4; x <= x1; x += (q.w - 0.8) / 6) for (const z of [z0 + 0.4, z0 + 12, z1 - 8.4, z1 - 0.4]) g.cbox(x, q.y - 1, z, 0.6, q.H * 2 + 1.4, 0.6, 15);
  for (let l = 1; l <= 2; l++) {
    const y = q.y + q.H * l, xs = x0 + 14, za = z0, zb = l === 1 ? z1 - 8.4 : z1; g.use({ l: LAY.concreteFloor, r: 1, c: 0xc0bcb2 }); g.top(xs, x1, za, zb, y + 0.015); g.use({ l: LAY.concreteStain, r: 1, c: 0x9a968c }); g.bottom(xs, x1, za, zb, y - 0.28); g.box(xs, x1, y - 0.28, y + 0.01, za, zb, 15); for (let z = z0 + 6; z < zb; z += 6) g.box(xs, x1, y - 0.75, y - 0.28, z - 0.2, z + 0.2, 15 + 32);
    g.use({ l: LAY.concrete, r: 1, c: 0xc4bfb4 }); g.box(xs, x1, y, y + 0.92, z0, z0 + 0.3, 31); g.box(x1 - 0.15, x1 + 0.15, y, y + 0.92, z0, zb, 31); if (l === 2) g.box(x0, x1, y, y + 0.92, z1 - 0.3, z1, 31); g.box(xs - 0.15, xs + 0.15, y, y + 0.92, z0, z1 - 8.4, 31);
    g.use({ l: LAY.concrete, c: 0xf0f0ea, r: 0.9 }); for (let x = xs + 4; x < x1 - 1; x += 2.8) for (const [a, b] of [[z0 + 0.5, z0 + 5.4], [z0 + 17, z0 + 22]]) g.top(x - 0.05, x + 0.05, a, b, y + 0.02);
  }
  for (let l = 0; l < 2; l++) for (let x = x0 + 9; x < x1; x += 14) for (const z of [z0 + 9, z1 - 12]) { const y = q.y + q.H * (l + 1) - 0.85; g.use({ l: LAY.concrete, c: 0xf2fff6, e: 6 }); g.cbox(x, y, z, 1.6, 0.08, 0.2); lights.push({ x, y: y - 0.15, z, type: 6, power: 20 }); }
  // ramp
  const rz0 = z1 - 7.7 - 0.3, rz1 = z1 - 0.3, rx0 = x0 + 1, rx1 = x0 + 43; g.use({ l: LAY.concreteStain, r: 1, c: 0xb0aca2 }); g.quad([rx0, q.y, rz1], [rx1, q.y + q.H - 0.3, rz1], [rx1, q.y + q.H, rz1], [rx0, q.y + 0.02, rz1], [0, 0, 1], 0, 0, 42, 0.3); g.quad([rx1, q.y + q.H - 0.3, rz0], [rx0, q.y, rz0], [rx0, q.y + 0.02, rz0], [rx1, q.y + q.H, rz0], [0, 0, -1], 0, 0, 42, 0.3); g.quad([rx0, q.y - 0.02, rz0], [rx1, q.y + q.H - 0.32, rz0], [rx1, q.y + q.H - 0.32, rz1], [rx0, q.y - 0.02, rz1], [0, -1, 0], 0, 0, 42, 7); g.use({ l: LAY.concreteFloor, r: 1, c: 0xb8b4aa }); g.quad([rx0, q.y + 0.03, rz1], [rx1, q.y + q.H + 0.02, rz1], [rx1, q.y + q.H + 0.02, rz0], [rx0, q.y + 0.03, rz0], [-0.08, 0.99, 0], 0, 0, 42, 7.4); g.top(rx1, x1, rz0, z1, q.y + q.H + 0.02); g.bottom(rx1, x1, rz0, z1, q.y + q.H - 0.28);
  g.xf(x0 + 7, q.y + q.H * 2 + 0.4, z1 + 0.05); g.use({ l: LAY.concrete, r: 0.5, c: 0x1a3a7a, e: 0.5 }); g.box(-1.1, 1.1, 0, 2.2, 0, 0.3, 63); g.use({ l: LAY.concrete, r: 0.5, c: 0xffffff, e: 3 }); g.box(-0.45, -0.15, 0.35, 1.85, 0.3, 0.33, 63); g.box(-0.45, 0.5, 1.6, 1.85, 0.3, 0.33, 63); g.box(-0.45, 0.5, 0.95, 1.2, 0.3, 0.33, 63); g.box(0.25, 0.5, 0.95, 1.85, 0.3, 0.33, 63); g.xf();
  add(g, 'garage');
}

/** Low-detail towers and hills past the playable edge so no street ends in empty sky. */
function skyline(add: Add) {
  const R = new RNG(77), g = new Geo(), st = [STYLE.brickApt, STYLE.concreteGrid, STYLE.ribbon, STYLE.brickTan, STYLE.warehouse, STYLE.limestone]; const x0 = XS[0] - HWX[0], x1 = XS[NX - 1] + HWX[NX - 1], z0 = ZS[0] - HWZ[0], z1 = ZS[NZ - 1] + HWZ[NZ - 1];
  const put = (x: number, z: number, near: number) => { if (z > RIV0 - 30 && z < RIV1 + 30) return; const w = R.range(16, 38), d = R.range(16, 38), h = R.range(8, 20) + (R.chance(0.12) ? R.range(15, 70) : 0) * (near < 0.6 ? 1 : 0.4), c = R.range(0.35, 0.8), s = R.pick(st); for (let f = 0; f < 4; f++) { g.facade(s, R.next(), f % 2 ? d : w, h, [c, c * 0.96, c * 0.9]); g.wall(f, x - w / 2, x + w / 2, z - d / 2, z + d / 2, -2, h, -2); } g.use({ l: LAY.roofTar, c: 0x777777 }); g.top(x - w / 2, x + w / 2, z - d / 2, z + d / 2, h); };
  for (let ring = 0; ring < 5; ring++) { const o = 48 + ring * 52, near = ring / 5; for (let x = x0 - o; x < x1 + o; x += R.range(34, 60)) { put(x, z0 - o, near); put(x, z1 + o, near); } for (let z = z0 - o; z < z1 + o; z += R.range(34, 60)) { put(x0 - o, z, near); put(x1 + o, z, near); } }
  // river banks beyond the map
  g.use({ l: LAY.grass, c: 0x889078 }); void CURB; add(g, 'skyline', false);
}
