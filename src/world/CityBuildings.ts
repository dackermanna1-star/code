import * as THREE from 'three';
import { CityPlan, STYLE, CURB, type Building } from './CityPlan';
import { Geo, LAY } from '../render/meshkit';
import { ATLAS } from '../render/textures';
import { RNG, hash2 } from '../core/math';
import type { StaticLight } from '../render/shared';

const TINTS: Record<number, number[]> = {
  [STYLE.brickOld]: [0xffffff, 0xf0e2d8, 0xd8c4b8], [STYLE.brickApt]: [0xffffff, 0xe8d8c8], [STYLE.brickTan]: [0xfff4e0, 0xe0d8cc], [STYLE.brownstone]: [0x7a5546, 0x6d5348, 0x8a6a55],
  [STYLE.paintedBrick]: [0xb9b2a4, 0x8c9ba0, 0xa8604e, 0x66756a, 0xc7bfa9, 0x54606e], [STYLE.stucco]: [0xc9bfa8, 0xb9a98c, 0xbab6ae, 0xa7988a], [STYLE.glassTower]: [0x8f9498, 0x7f8a90], [STYLE.glassDark]: [0x3c4146, 0x4a4540],
  [STYLE.concreteGrid]: [0xa8a49b, 0x8f8b82, 0xb7ae9e], [STYLE.limestone]: [0xb9ae97, 0xa89d88, 0xc4bda9], [STYLE.ribbon]: [0xa39a8c, 0x8d9296, 0x6d5f55], [STYLE.warehouse]: [0xc8b8a8, 0xffffff], [STYLE.metalShed]: [0x8a9aa0, 0xb5b0a4, 0x7d5a48, 0x64756c],
  [STYLE.siding]: [0xc9cbc4, 0x9fb0b6, 0xb8b093, 0xd9d5c8, 0x7d8d7a, 0xa89a8c], [STYLE.abandoned]: [0xc8bcb0, 0x9a8f86], [STYLE.blank]: [0xb0aaa0, 0x9aa0a2, 0xb39a80],
};
const lin = (h: number): [number, number, number] => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

/** All buildings. Returns the static lights they contribute. */
export function buildBuildings(plan: CityPlan, mat: THREE.Material, parent: THREE.Object3D): { lights: StaticLight[]; detail: THREE.Mesh[] } {
  const lights: StaticLight[] = [], detail: THREE.Mesh[] = [];
  const byBlock = new Map<number, Building[]>();
  for (const b of plan.buildings) { const l = byBlock.get(b.block); if (l) l.push(b); else byBlock.set(b.block, [b]); }
  for (const [, list] of byBlock) {
    const g = new Geo(), d = new Geo();
    for (const b of list) one(plan, b, g, d, lights);
    for (const [q, det] of [[g, false], [d, true]] as const) if (!q.empty) {
      const m = new THREE.Mesh(q.build(), mat); m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = det ? 'detail' : 'building'; parent.add(m); if (det) detail.push(m);
    }
  }
  return { lights, detail };
}

function one(plan: CityPlan, b: Building, g: Geo, d: Geo, lights: StaticLight[]) {
  const R = new RNG(Math.floor(b.seed * 1e9)), x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2, y = b.y, H = b.h;
  const tl = TINTS[b.style] ?? [0xb0b0b0], tint = lin(tl[Math.floor(b.tint * tl.length) % tl.length]);
  const len = (s: number) => (s % 2 ? b.d : b.w), has = (s: number) => (b.front >> s) & 1;
  const walls = (X0: number, X1: number, Z0: number, Z1: number, Y0: number, h: number, st: number, seed: number, store: number, skip = 0) => {
    for (let s = 0; s < 4; s++) { if ((skip >> s) & 1) continue; const w = s % 2 ? Z1 - Z0 : X1 - X0; g.facade(st, seed + s * 0.137, w, h, tint, !!((store >> s) & 1)); g.wall(s, X0, X1, Z0, Z1, Y0 - 3, Y0 + h, -3); }
  };
  const roof = (X0: number, X1: number, Z0: number, Z1: number, Y: number, par = 0.7, capL: number = LAY.concrete) => {
    g.use({ l: LAY.roofTar, r: 1, c: 0x8a8a8a }); g.top(X0, X1, Z0, Z1, Y - par);
    const t = 0.28; g.use({ l: capL, r: 0.9, c: tint.map(q => q * 0.8 + 0.08) as [number, number, number] });
    g.box(X0, X1, Y - par, Y + 0.12, Z0, Z0 + t, 4 + 16); g.box(X0, X1, Y - par, Y + 0.12, Z1 - t, Z1, 1 + 16); g.box(X0, X0 + t, Y - par, Y + 0.12, Z0, Z1, 2 + 16); g.box(X1 - t, X1, Y - par, Y + 0.12, Z0, Z1, 8 + 16);
    for (let s = 0; s < 4; s++) g.wall(s, X0 - 0.04, X1 + 0.04, Z0 - 0.04, Z1 + 0.04, Y - 0.12, Y + 0.12);
  };
  const cornice = (X0: number, X1: number, Z0: number, Z1: number, Y: number, out: number, h: number, sides: number, c = 0x9a9080) => {
    g.use({ l: LAY.concrete, r: 0.9, c });
    for (let s = 0; s < 4; s++) if ((sides >> s) & 1) {
      if (s === 0) g.box(X0 - out, X1 + out, Y - h, Y, Z0 - out, Z0 + 0.05, 63 - 4); if (s === 2) g.box(X0 - out, X1 + out, Y - h, Y, Z1 - 0.05, Z1 + out, 63 - 1); if (s === 1) g.box(X1 - 0.05, X1 + out, Y - h, Y, Z0 - out, Z1 + out, 63 - 8); if (s === 3) g.box(X0 - out, X0 + 0.05, Y - h, Y, Z0 - out, Z1 + out, 63 - 2);
    }
  };
  const hvac = (X0: number, X1: number, Z0: number, Z1: number, Y: number, n: number) => {
    for (let k = 0; k < n; k++) {
      const w = R.range(1.4, 3.2), dd = R.range(1.2, 2.4), h = R.range(0.9, 1.7), x = R.range(X0 + 1.6, X1 - 1.6 - w), z = R.range(Z0 + 1.6, Z1 - 1.6 - dd); if (X1 - X0 < w + 3.4 || Z1 - Z0 < dd + 3.4) continue;
      d.use({ l: LAY.corrugated, r: 0.7, m: 0.55, c: 0x9a9d9c }); d.box(x, x + w, Y + 0.2, Y + 0.2 + h, z, z + dd, 31); d.use({ l: LAY.concrete, c: 0x1b1c1d, r: 0.8 }); d.cyl(x + w * 0.5, Y + 0.2 + h, Y + 0.32 + h, z + dd * 0.5, Math.min(w, dd) * 0.38, Math.min(w, dd) * 0.38, 12);
      if (R.chance(0.6)) { d.use({ l: LAY.corrugated, r: 0.6, m: 0.6, c: 0x8c8f90 }); d.beam([x + w, Y + 0.6, z + dd / 2], [Math.min(x + w + R.range(1, 4), X1 - 0.6), Y + 0.6, z + dd / 2], 0.4, 0.4); }
    }
    for (let k = 0; k < n; k++) { d.use({ l: LAY.rust, r: 0.8, m: 0.4, c: 0x8d8d8a }); const x = R.range(X0 + 1, X1 - 1), z = R.range(Z0 + 1, Z1 - 1); d.cyl(x, Y, Y + R.range(0.6, 1.4), z, 0.12, 0.12, 8); }
  };
  /** Point on a face: s metres along it (left to right from outside), projecting `out`, as [x, z]. */
  const fp = (side: number, s: number, out: number): [number, number] => side === 0 ? [x1 - s, z0 - out] : side === 2 ? [x0 + s, z1 + out] : side === 1 ? [x1 + out, z1 - s] : [x0 - out, z0 + s];
  const yawOf = [Math.PI, Math.PI / 2, 0, -Math.PI / 2];
  /** Local frame on a face: +x right, +z out, origin at s along the wall. */
  const at = (q: Geo, side: number, s: number, Y = 0) => { const [px, pz] = fp(side, s, 0); q.xf(px, Y, pz, yawOf[side]); return q; };
  const fireEscape = (side: number, s: number, floors: number, gH: number, fh: number) => {
    at(d, side, s, y); d.use({ l: LAY.rust, r: 0.75, m: 0.5, c: 0x2c2f30 });
    for (let f = 1; f < floors; f++) {
      const Y = gH + f * fh - 0.25; d.cbox(0, Y, 0.62, 3.0, 0.06, 1.15, 63);
      for (const q of [0.5, 1.0]) { d.beam([-1.5, Y + q, 1.18], [1.5, Y + q, 1.18], 0.035); d.beam([-1.5, Y + q, 0.05], [-1.5, Y + q, 1.18], 0.035); d.beam([1.5, Y + q, 0.05], [1.5, Y + q, 1.18], 0.035); }
      for (let k = -1.5; k <= 1.5; k += 0.5) d.beam([k, Y, 1.18], [k, Y + 1.0, 1.18], 0.025);
      if (f < floors - 1) { const sgn = f % 2 ? 1 : -1; for (const zz of [0.45, 0.95]) d.beam([-1.2 * sgn, Y, zz], [1.1 * sgn, Y + fh, zz], 0.05, 0.12); for (let k = 0; k < 9; k++) { const t = (k + 0.5) / 9; d.cbox((-1.2 + 2.3 * t) * sgn, Y + fh * t, 0.7, 0.24, 0.03, 0.5, 48); } }
    }
    d.beam([0.9, gH - 1.6, 1.1], [0.9, gH + fh, 1.1], 0.04); d.beam([1.3, gH - 1.6, 1.1], [1.3, gH + fh, 1.1], 0.04); for (let k = 0; k < 9; k++) d.beam([0.9, gH - 1.5 + k * 0.36, 1.1], [1.3, gH - 1.5 + k * 0.36, 1.1], 0.025);
    d.xf();
  };
  const awning = (side: number, s: number, w: number, c: number) => { at(d, side, s, y); d.use({ l: LAY.carpet, r: 0.95, c }); const a = 3.42, e = 2.72, o = 1.35; d.quad([-w / 2, e, o], [w / 2, e, o], [w / 2, a, 0.02], [-w / 2, a, 0.02], [0, 0.88, 0.47], 0, 0, w, 1.4); d.quad([w / 2, e, o], [-w / 2, e, o], [-w / 2, a, 0.02], [w / 2, a, 0.02], [0, -0.88, -0.47], 0, 0, w, 1.4); d.quad([-w / 2, e - 0.24, o], [w / 2, e - 0.24, o], [w / 2, e, o], [-w / 2, e, o], [0, 0, 1], 0, 0, w, 0.24); d.xf(); };
  const sign = (side: number, s: number, Y: number, w: number, h: number, idx: number, em: number, out = 0.1) => {
    at(g, side, s, Y); g.use({ l: LAY.concrete, r: 0.6, c: 0x202224 }); g.box(-w / 2 - 0.05, w / 2 + 0.05, -h / 2 - 0.05, h / 2 + 0.05, 0, out - 0.01, 63 - 1); g.sign(em); const [a, b2, c, e] = ATLAS.sign(idx); g.quad([-w / 2, -h / 2, out], [w / 2, -h / 2, out], [w / 2, h / 2, out], [-w / 2, h / 2, out], [0, 0, 1], a, b2, c, e); g.xf();
    if (em > 0.2) { const [lx, lz] = fp(side, s, 2.0); lights.push({ x: lx, y: Y, z: lz, type: 3 + (idx % 11 === 5 ? 1 : idx % 11 === 6 ? 2 : 0), power: idx % 11 === 5 || idx % 11 === 6 ? 6 : 9 + w }); }
  };
  const decal = (side: number, s: number, Y: number, w: number, h: number, r: [number, number, number, number]) => { at(d, side, s, Y); d.sign(0, 1, 1); d.quad([-w / 2, -h / 2, 0.02], [w / 2, -h / 2, 0.02], [w / 2, h / 2, 0.02], [-w / 2, h / 2, 0.02], [0, 0, 1], ...r); d.xf(); };
  /** Set-back shopfront with a display area you can drive into. */
  const shopfront = (side: number, top = 3.7) => {
    const L = len(side), dep = 1.7, l0 = 0.35, l1 = L - 0.35, idx = Math.floor(R.next() * 31), sb = R.next();
    at(g, side, 0, y);
    // local x runs 0..L left to right
    const back = R.pick([0x9c8a70, 0x8b9498, 0xa99a86, 0x6f7a72]);
    g.use({ l: LAY.plaster, c: back, e: 0.55 }); g.quad([l0, 0, -dep], [l1, 0, -dep], [l1, top, -dep], [l0, top, -dep], [0, 0, 1], 0, 0, L, top);
    g.use({ l: LAY.concreteFloor, c: 0x9a8f80, e: 0.3 }); g.quad([l0, 0.02, 0], [l1, 0.02, 0], [l1, 0.02, -dep], [l0, 0.02, -dep], [0, 1, 0], 0, 0, L, dep); g.use({ l: LAY.plaster, c: 0xd8d4c8, e: 1.3 }); g.quad([l0, top, -dep], [l1, top, -dep], [l1, top, 0], [l0, top, 0], [0, -1, 0], 0, 0, L, dep);
    g.use({ l: LAY.plaster, c: back, e: 0.45 }); g.quad([l0, 0, 0], [l0, 0, -dep], [l0, top, -dep], [l0, top, 0], [1, 0, 0], 0, 0, dep, top); g.quad([l1, 0, -dep], [l1, 0, 0], [l1, top, 0], [l1, top, -dep], [-1, 0, 0], 0, 0, dep, top);
    const n = Math.max(1, Math.round((L - 0.9) / 4.6)); for (let k = 0; k < n; k++) { const a = l0 + 0.2 + ((l1 - l0 - 0.4) * k) / n, c = l0 + 0.2 + ((l1 - l0 - 0.4) * (k + 0.92)) / n; const u = ATLAS.shopfront(Math.floor(R.next() * 3)); g.sign(0.9); g.quad([a, 0.35, -dep + 0.04], [c, 0.35, -dep + 0.04], [c, 3.0, -dep + 0.04], [a, 3.0, -dep + 0.04], [0, 0, 1], ...u); g.use({ l: LAY.wood, c: 0x9a7a58, e: 0.4 }); if (R.chance(0.7)) g.cbox((a + c) / 2, 0, -dep * 0.55, (c - a) * 0.5, 0.75, 0.6, 31); }
    // bulkhead, posts, transom
    const fc = R.pick([0x23262a, 0x3a2a20, 0x2c3a34, 0x5b5a55]); g.use({ l: LAY.concrete, r: 0.6, c: fc }); g.box(0, L, 0, 0.42, -0.24, 0.02, 1 + 4 + 16); g.box(0, L, top - 0.18, top, -0.26, 0.02, 1 + 4 + 32); g.box(0, l0, 0, top, -0.26, 0.02, 15); g.box(l1, L, 0, top, -0.26, 0.02, 15);
    const m = Math.max(1, Math.round((L - 0.9) / 2.3)); for (let k = 0; k <= m; k++) { const q = 0.45 + ((L - 0.9) * k) / m; g.box(q - 0.045, q + 0.045, 0.42, top - 0.18, -0.2, -0.04, 15); }
    g.xf();
    sign(side, L / 2, y + top + 0.42, Math.min(L * 0.7, 6.6), Math.min(L * 0.7, 6.6) / 4.6, idx, sb < 0.75 ? 1.5 : 0.12);
    lights.push({ x: fp(side, L / 2, 0.6)[0], y: y + 3, z: fp(side, L / 2, 0.6)[1], type: 3, power: 8 + Math.min(L, 14) * 0.6 });
    if (R.chance(0.5)) awning(side, L * 0.5, L * 0.86, R.pick([0x5e1512, 0x14352a, 0x1b2a44, 0x5a4a20, 0x2a2a2a]));
    if (R.chance(0.3)) { const [px, pz] = fp(side, 1.2, 0.75); void px; void pz; at(g, side, 1.0, y + top + 1.9); g.sign(1.6); const r = ATLAS.sign(idx + 9); for (const s of [1, -1]) g.quad([0.06 * s, -0.3, s > 0 ? 1.5 : 0.1], [0.06 * s, -0.3, s > 0 ? 0.1 : 1.5], [0.06 * s, 0.3, s > 0 ? 0.1 : 1.5], [0.06 * s, 0.3, s > 0 ? 1.5 : 0.1], [s, 0, 0], ...r); g.xf(); }
  };
  const door = (side: number, s: number, Y: number, c: number, w = 1.0, h = 2.1) => { at(d, side, s, Y); d.use({ l: LAY.concrete, r: 0.8, c: 0xc9c4b8 }); d.box(-w / 2 - 0.13, -w / 2, 0, h + 0.5, 0, 0.09, 14 + 16); d.box(w / 2, w / 2 + 0.13, 0, h + 0.5, 0, 0.09, 14 + 16); d.box(-w / 2 - 0.2, w / 2 + 0.2, h + 0.5, h + 0.68, 0, 0.18, 63 - 1); d.use({ l: LAY.wood, r: 0.45, c }); d.box(-w / 2, w / 2, 0, h, 0, 0.03, 4); d.use({ l: LAY.concrete, r: 0.1, c: 0x20262a, e: 1.6 }); d.box(-w / 2, w / 2, h + 0.05, h + 0.45, 0, 0.035, 4); d.use({ l: LAY.concrete, r: 0.3, m: 0.9, c: 0xb08a3a }); d.cbox(w * 0.36, 1.0, 0.05, 0.05, 0.05, 0.05, 63); d.xf(); };
  const pipe = (side: number, s: number, h: number) => { const [px, pz] = fp(side, s, 0.09); d.use({ l: LAY.rust, r: 0.7, m: 0.4, c: 0x6a6c6a }); d.cyl(px, y, y + h, pz, 0.055, 0.055, 6, 0); };
  const acUnits = (side: number, gH: number, bay: number, fh: number, p: number) => { const L = len(side), nb = Math.max(1, Math.floor(L / bay)), bw = L / nb, nf = Math.max(1, Math.floor((H - gH - 0.6) / fh)), f2 = (H - gH - 0.6) / nf; for (let f = 0; f < nf; f++) for (let k = 0; k < nb; k++) if (R.chance(p)) { at(d, side, (k + 0.5) * bw, y + gH + f * f2 + 0.8); d.use({ l: LAY.corrugated, r: 0.7, m: 0.2, c: 0xb9b6ac }); d.box(-0.31, 0.31, 0, 0.4, -0.05, 0.42, 63 - 1); d.xf(); } };

  switch (b.kind) {
    case 'tower': {
      const pod = R.range(7, 14), inset = R.range(1.5, 4.5), tall = H > 45;
      if (tall) {
        walls(x0, x1, z0, z1, y, pod, STYLE.limestone, b.seed, b.store ? b.front : 0); roof(x0, x1, z0, z1, y + pod, 0.9); cornice(x0, x1, z0, z1, y + pod, 0.35, 0.5, 15, 0x8d8676);
        const X0 = x0 + inset, X1 = x1 - inset, Z0 = z0 + inset, Z1 = z1 - inset, set = R.chance(0.45) ? R.range(0.55, 0.8) : 1, h1 = H * set;
        walls(X0, X1, Z0, Z1, y + pod - 0.5, h1 - pod, b.style, b.seed + 0.31, 0); roof(X0, X1, Z0, Z1, y + h1 - 0.5, 1.1);
        let tx0 = X0, tx1 = X1, tz0 = Z0, tz1 = Z1, ty = y + h1 - 0.5;
        if (set < 1) { const q = (X1 - X0) * 0.14; tx0 += q; tx1 -= q; tz0 += q; tz1 -= q; walls(tx0, tx1, tz0, tz1, ty - 1, H - h1, b.style, b.seed + 0.57, 0); ty = y + H - 1.5; roof(tx0, tx1, tz0, tz1, ty, 1.1); }
        // mechanical penthouse, louvres, mast with aircraft warning light
        const mx = (tx0 + tx1) / 2, mz = (tz0 + tz1) / 2, mw = (tx1 - tx0) * 0.5, md = (tz1 - tz0) * 0.5; g.use({ l: LAY.corrugated, r: 0.8, m: 0.3, c: 0x6d7174 }); g.box(mx - mw / 2, mx + mw / 2, ty - 1.1, ty + 3.6, mz - md / 2, mz + md / 2, 31);
        g.use({ l: LAY.rust, r: 0.6, m: 0.6, c: 0x8c8f92 }); g.cyl(mx, ty + 3.6, ty + 3.6 + H * 0.14, mz, 0.24, 0.07, 6); g.use({ l: LAY.concrete, c: 0xff2414, e: -9 }); g.cbox(mx, ty + 3.6 + H * 0.14, mz, 0.5, 0.5, 0.5);
        hvac(tx0, tx1, tz0, tz1, ty - 1.1, 5);
        if (b.style === STYLE.ribbon || b.style === STYLE.concreteGrid) for (let s = 0; s < 4; s++) { g.use({ l: LAY.concrete, r: 0.9, c: tint }); }
      } else { walls(x0, x1, z0, z1, y, H, b.style, b.seed, b.store ? b.front : 0); roof(x0, x1, z0, z1, y + H); hvac(x0, x1, z0, z1, y + H - 0.7, 6); cornice(x0, x1, z0, z1, y + 4.5, 0.22, 0.35, b.front); }
      for (let s = 0; s < 4; s++) if (has(s) && b.store) { const L = len(s); for (let k = 0; k < Math.floor(L / 16); k++) lights.push({ x: fp(s, 8 + k * 16, 1)[0], y: y + 3.2, z: fp(s, 8 + k * 16, 1)[1], type: 3, power: 15 }); if (R.chance(0.7)) sign(s, L * R.range(0.25, 0.75), y + 3.75, 5.4, 1.1, Math.floor(R.next() * 31), 1.4); }
      break;
    }
    case 'mid': case 'abandoned': case 'row': {
      const ab = b.kind === 'abandoned', row = b.kind === 'row', store = b.store ? b.front : 0;
      // the shopfront sides start above the opening
      for (let s = 0; s < 4; s++) { const w = len(s), sh = (store >> s) & 1; g.facade(b.style, b.seed + s * 0.137, w, H, tint, false); if (sh) { g.mat[3] = H - 3.7; g.wall(s, x0, x1, z0, z1, y + 3.7, y + H, 0); shopfront(s); } else g.wall(s, x0, x1, z0, z1, y - 3, y + H, -3); }
      roof(x0, x1, z0, z1, y + H, 0.7, b.style === STYLE.brickTan ? LAY.brickTan : LAY.concrete);
      const cc = row ? R.pick([0x5a4a3c, 0x2f3b35, 0x8d8676, 0x3a3a3c]) : 0x8d8676; if (R.chance(row ? 0.9 : 0.75) && !ab) { cornice(x0, x1, z0, z1, y + H + 0.1, row ? 0.36 : 0.45, 0.42, b.front, cc); cornice(x0, x1, z0, z1, y + H - 0.32, row ? 0.18 : 0.22, 0.24, b.front, cc); for (let s = 0; s < 4; s++) if (has(s)) for (let q = 0.4; q < len(s) - 0.2; q += row ? 0.7 : 1.1) { at(d, s, q, y + H - 0.85); d.use({ l: LAY.concrete, r: 0.9, c: cc }); d.box(-0.07, 0.07, 0, 0.3, 0, 0.22, 63 - 1); d.xf(); } }
      if (row) for (let s = 0; s < 4; s++) if (has(s)) {
        const L = len(s), ds = R.chance(0.5) ? 1.15 : L - 1.15; door(s, ds, y + 0.75, R.pick([0x5e1512, 0x14352a, 0x1b2a44, 0x2a2320, 0x6a5a20, 0x3c3f42]));
        at(d, s, ds, y); d.use({ l: LAY.concrete, r: 0.9, c: 0xa8a294 }); for (let k = 0; k < 4; k++) d.box(-0.75, 0.75, -0.6, 0.75 - k * 0.19, 0, 0.38 + k * 0.3, 63 - 1); d.use({ l: LAY.rust, r: 0.6, m: 0.5, c: 0x22262a }); for (const q of [-0.72, 0.72]) { d.beam([q, 1.65, 0.1], [q, 1.0, 1.25], 0.04); d.beam([q, 0, 1.25], [q, 1.0, 1.25], 0.05); d.beam([q, 0.7, 0.1], [q, 1.65, 0.1], 0.04); } d.xf(); break;
      }
      if (!row && !store) for (let s = 0; s < 4; s++) if (has(s)) { door(s, len(s) / 2, y + 0.05, ab ? 0x6a5a48 : 0x20262a, 1.7, 2.2); if (!ab) awning(s, len(s) / 2, 2.6, 0x23282c); }
      const brick = b.style <= STYLE.brownstone || ab;
      if (!row && brick && H > 10) for (let s = 0; s < 4; s++) if ((!has(s) || R.chance(0.3)) && len(s) > 7) { const nf = Math.floor((H - 4.8) / 3.2); fireEscape(s, len(s) * R.range(0.3, 0.7), nf + 1, 4.4, 3.2); break; }
      for (let s = 0; s < 4; s++) { if (R.chance(0.7)) pipe(s, 0.25, H); if (!ab && b.style !== STYLE.ribbon && (brick || b.style === STYLE.paintedBrick)) acUnits(s, store & (1 << s) ? 4.6 : 0.9, row ? 2.7 : 2.9, 3.15, has(s) ? 0.13 : 0.2); if (R.chance(ab ? 0.85 : has(s) ? 0.1 : 0.45) && len(s) > 5) decal(s, len(s) * R.range(0.3, 0.7), y + 1.5, 3.2, 2.5, ATLAS.graffiti(R.int(0, 7))); if (R.chance(0.3)) for (let k = 0; k < 3; k++) decal(s, len(s) * 0.15 + k * 0.72, y + 1.5, 0.62, 0.85, ATLAS.poster(R.int(0, 9))); }
      hvac(x0, x1, z0, z1, y + H - 0.7, row ? 1 : 4);
      if (!row && H > 13 && R.chance(0.35)) { // rooftop water tank
        const tx = b.x + R.range(-2, 2), tz = b.z + R.range(-2, 2), ty = y + H - 0.7; d.use({ l: LAY.rust, r: 0.8, m: 0.4, c: 0x55514c }); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) d.beam([tx + a * 1.1, ty, tz + c * 1.1], [tx + a * 0.9, ty + 2.6, tz + c * 0.9], 0.14); d.use({ l: LAY.wood, r: 1, c: 0x9a7a5a }); d.cyl(tx, ty + 2.6, ty + 5.4, tz, 1.45, 1.4, 14); d.use({ l: LAY.roofTar, c: 0x5a5a5a }); d.cyl(tx, ty + 5.4, ty + 6.5, tz, 1.6, 0.05, 14, 0);
      }
      if (row && R.chance(0.6)) { g.use({ l: LAY.brickRed, c: 0xe0d0c0 }); g.cbox(x0 + 0.6, y + H - 0.7, b.z, 0.6, 1.9, 0.9, 31); }
      break;
    }
    case 'house': {
      const EH = H, rh = 2.6; walls(x0, x1, z0, z1, y, EH + 0.6, b.style, b.seed, 0);
      // gable roof, ridge along x
      const o = 0.5, ye = y + EH + 0.35, yr = ye + rh, c = R.pick([0x5a5652, 0x4a4238, 0x3e4448, 0x6a5040]); g.use({ l: LAY.shingle, r: 1, c });
      const sl = Math.hypot(b.d / 2 + o, rh), nyy = (b.d / 2 + o) / sl, nzz = rh / sl;
      g.quad([x0 - o, ye - 0.2, z1 + o], [x1 + o, ye - 0.2, z1 + o], [x1 + o, yr, b.z], [x0 - o, yr, b.z], [0, nyy, nzz], 0, 0, b.w + 1, sl); g.quad([x1 + o, ye - 0.2, z0 - o], [x0 - o, ye - 0.2, z0 - o], [x0 - o, yr, b.z], [x1 + o, yr, b.z], [0, nyy, -nzz], 0, 0, b.w + 1, sl);
      g.use({ l: LAY.siding, c: tint }); for (const s of [1, -1]) { const X = s > 0 ? x1 : x0, a = g.vert(X, ye - 0.2, s > 0 ? z1 : z0, s, 0, 0, 0, 0), e = g.vert(X, ye - 0.2, s > 0 ? z0 : z1, s, 0, 0, b.d, 0), f = g.vert(X, yr - 0.1, b.z, s, 0, 0, b.d / 2, rh); g.idx.push(a, e, f); }
      g.use({ l: LAY.concrete, c: 0xd0ccc2 }); g.box(x0 - o, x1 + o, ye - 0.42, ye - 0.2, z1 + o - 0.05, z1 + o + 0.06, 63); g.box(x0 - o, x1 + o, ye - 0.42, ye - 0.2, z0 - o - 0.06, z0 - o + 0.05, 63);
      if (R.chance(0.7)) { g.use({ l: LAY.brickRed, c: 0xffffff }); g.cbox(x0 + 1.2, y + EH, b.z + 1.6, 0.8, 4.0, 0.8, 31); }
      const f = b.front === 1 ? 0 : 2, L = b.w; door(f, L * 0.32, y + 0.35, R.pick([0x5e1512, 0x14352a, 0x1b2a44, 0x2a2320]));
      // porch
      at(g, f, L * 0.32, y); g.use({ l: LAY.wood, c: 0xb8b0a4 }); g.box(-1.9, 1.9, -0.8, 0.33, 0, 1.9, 63 - 1); g.box(-0.8, 0.8, -0.8, 0.16, 1.9, 2.3, 63 - 1); g.use({ l: LAY.concrete, c: 0xdedad0 }); for (const q of [-1.75, 1.75]) g.box(q - 0.08, q + 0.08, 0.33, 2.65, 1.65, 1.81, 15); g.use({ l: LAY.shingle, c }); g.quad([-2.1, 2.62, 2.1], [2.1, 2.62, 2.1], [2.1, 3.15, 0], [-2.1, 3.15, 0], [0, 0.97, 0.24], 0, 0, 4, 2); g.quad([2.1, 2.62, 2.1], [-2.1, 2.62, 2.1], [-2.1, 3.15, 0], [2.1, 3.15, 0], [0, -0.97, -0.24], 0, 0, 4, 2); g.xf();
      at(d, f, L * 0.78, y); d.use({ l: LAY.shutter, r: 0.7, c: 0xd8d4c8 }); d.box(-1.45, 1.45, 0, 2.25, 0, 0.05, 4); d.use({ l: LAY.concrete, c: 0xd0ccc2 }); d.box(-1.6, 1.6, 2.25, 2.42, 0, 0.1, 63 - 1); d.xf();
      if (hash2(b.x, b.z) > 0.45) lights.push({ x: fp(f, L * 0.32, 1.2)[0], y: y + 2.4, z: fp(f, L * 0.32, 1.2)[1], type: 1, power: 6 });
      break;
    }
    case 'warehouse': case 'shed': {
      walls(x0, x1, z0, z1, y, H, b.style, b.seed, 0); roof(x0, x1, z0, z1, y + H, 0.5, LAY.corrugated); hvac(x0, x1, z0, z1, y + H - 0.5, 5);
      for (const s of [0, 2]) { const L = b.w; for (let k = 5; k < L - 4; k += 7) { at(d, s, k, y); d.use({ l: LAY.concrete, r: 0.8, c: 0xb58a12 }); d.box(-1.95, -1.72, 0, 3.5, 0, 0.14, 63 - 1); d.box(1.72, 1.95, 0, 3.5, 0, 0.14, 63 - 1); d.box(-1.95, 1.95, 3.45, 3.7, 0, 0.2, 63 - 1); d.use({ l: LAY.roofTar, c: 0x202020 }); d.box(-1.7, 1.7, 0, 3.45, 0, 0.01, 4); d.box(-1.6, -1.2, 0.2, 0.9, 0, 0.24, 63 - 1); d.box(1.2, 1.6, 0.2, 0.9, 0, 0.24, 63 - 1); d.xf(); if (k % 14 < 7) { const [lx, lz] = fp(s, k, 1.2); lights.push({ x: lx, y: y + 5.2, z: lz, type: 0, power: 16 }); at(d, s, k, y + 5.2); d.use({ l: LAY.concrete, c: 0xffb060, e: 5 }); d.box(-0.2, 0.2, 0, 0.14, 0.1, 0.5, 63); d.xf(); } } }
      sign(2, b.w / 2, y + H - 1.7, 9, 1.9, Math.floor(R.next() * 31), 0.2); if (R.chance(0.8)) decal(1, b.d * 0.4, y + 1.7, 3.8, 3, ATLAS.graffiti(R.int(0, 7))); decal(3, b.d * 0.6, y + 1.7, 3.8, 3, ATLAS.graffiti(R.int(0, 7)));
      break;
    }
    case 'strip': case 'shop': {
      for (let s = 0; s < 4; s++) { const sh = (b.front >> s) & 1; g.facade(STYLE.blank, b.seed + s, len(s), H, tint); if (sh) { g.wall(s, x0, x1, z0, z1, y + 3.7, y + H, 3.7); shopfront(s); } else g.wall(s, x0, x1, z0, z1, y - 3, y + H, -3); }
      roof(x0, x1, z0, z1, y + H, 0.6); hvac(x0, x1, z0, z1, y + H - 0.6, 3); cornice(x0, x1, z0, z1, y + H + 0.12, 0.14, 0.3, 15, 0x6a6660);
      break;
    }
    case 'canopy': {
      const t = 0.9; g.use({ l: LAY.concrete, r: 0.5, c: 0xe8e8e4, e: 0.25 }); g.box(x0, x1, y + H - t, y + H, z0, z1, 15 + 16); g.use({ l: LAY.concrete, r: 0.5, c: 0xb01c1c, e: 0.8 }); g.box(x0 - 0.02, x1 + 0.02, y + H - t + 0.28, y + H - t + 0.56, z0 - 0.02, z1 + 0.02, 15); g.use({ l: LAY.corrugated, r: 0.7, c: 0xd8d8d4, e: 0.3 }); g.bottom(x0, x1, z0, z1, y + H - t);
      for (const px of [-7, 7]) for (const pz of [-3, 3]) { g.use({ l: LAY.concrete, r: 0.6, c: 0xc9c9c4 }); g.cbox(b.x + px, y - 1, b.z + pz + (pz > 0 ? 1.4 : -1.4), 0.4, H + 0.3, 0.4, 15); g.use({ l: LAY.concrete, c: 0xf4fbff, e: 6 }); g.box(b.x + px - 0.6, b.x + px + 0.6, y + H - t - 0.06, y + H - t, b.z + pz - 0.6, b.z + pz + 0.6, 47); lights.push({ x: b.x + px, y: y + H - t - 0.3, z: b.z + pz, type: 2, power: 30 }); g.use({ l: LAY.concrete, c: 0xa8a49a }); g.cbox(b.x + px, y, b.z + pz, 3, 0.16, 1.1, 31); }
      break;
    }
    case 'boxcar': {
      const c = R.pick([0x5e2a1c, 0x6e3a22, 0x2c4a5e, 0x7a6a3a, 0x3c4a3c, 0x54585a]); g.use({ l: LAY.container, r: 1, m: 0.25, c }); g.box(x0, x1, y + 1.15, y + H - 0.25, z0, z1, 15 + 32); g.use({ l: LAY.corrugated, r: 1, m: 0.4, c: 0x77797a }); g.box(x0, x1, y + H - 0.25, y + H, z0 + 0.2, z1 - 0.2, 31); g.use({ l: LAY.rust, r: 0.9, m: 0.4, c: 0x3a3632 }); g.box(x0 + 0.2, x1 - 0.2, y + 0.75, y + 1.15, z0 + 0.4, z1 - 0.4, 15 + 32);
      for (const s of [0, 2]) { at(d, s, b.w / 2, y); d.use({ l: LAY.container, r: 0.9, m: 0.3, c: new THREE.Color(c).multiplyScalar(0.8).getHex() }); d.box(-1.6, 1.6, 1.2, H - 0.4, 0, 0.09, 63 - 1); d.xf(); if (R.chance(0.7)) decal(s, b.w * R.range(0.2, 0.35), y + 2.4, 4.2, 2.6, ATLAS.graffiti(R.int(0, 7))); }
      d.use({ l: LAY.rust, r: 0.6, m: 0.7, c: 0x5a5652 }); for (const wx of [-5.6, -3.8, 3.8, 5.6]) for (const wz of [-0.74, 0.74]) { d.xf(b.x + wx, y + 0.45, b.z + wz); d.beam([0, -0.32, 0], [0, 0.32, 0], 0.7, 0.12); d.beam([-0.32, 0, 0], [0.32, 0, 0], 0.12, 0.7); d.xf(); }
      // track
      g.use({ l: LAY.rust, r: 0.5, m: 0.8, c: 0x8a7a6c }); for (const wz of [-0.74, 0.74]) g.box(x0 - 2.5, x1 + 2.5, y - CURB, y + 0.1, b.z + wz - 0.04, b.z + wz + 0.04, 15 + 16); g.use({ l: LAY.wood, c: 0x5a4a3a }); for (let q = x0 - 2; q < x1 + 2; q += 0.8) g.box(q, q + 0.24, y - CURB, y - 0.02, b.z - 1.25, b.z + 1.25, 31);
      break;
    }
    case 'container': {
      const lv = Math.round(H / 2.6); for (let k = 0; k < lv; k++) { const c = R.pick([0x8a2a1c, 0x1c4a7a, 0x2c6a4a, 0xb06a1c, 0x8c8f90, 0x5a1c2a, 0x2c3a44, 0xb8b0a0]); g.use({ l: LAY.container, r: 1, m: 0.25, c }); g.box(x0, x1, y + k * 2.6, y + k * 2.6 + 2.55, z0, z1, 31); }
      if (R.chance(0.3)) decal(0, 4, y + 1.3, 3, 2.2, ATLAS.graffiti(R.int(0, 7)));
      break;
    }
    case 'hall': {
      walls(x0, x1, z0, z1, y, H, STYLE.limestone, b.seed, 0); roof(x0, x1, z0, z1, y + H, 0.9); cornice(x0, x1, z0, z1, y + H + 0.2, 0.7, 0.8, 15, 0xb9ae97);
      const c = 0xc4bda9; g.use({ l: LAY.concrete, r: 0.9, c }); for (let k = 0; k < 8; k++) g.box(b.x - 14 - k * 0.4, b.x + 14 + k * 0.4, y - 2, y + 1.6 - k * 0.2, z1, z1 + 5.2 + k * 0.4, 31);
      for (let k = 0; k < 8; k++) { const px = b.x - 12 + (k * 24) / 7; g.cyl(px, y + 1.6, y + 12.2, z1 + 4, 0.68, 0.56, 16, 0); g.cbox(px, y + 1.6, z1 + 4, 1.7, 0.4, 1.7, 31); g.cbox(px, y + 12, z1 + 4, 1.6, 0.4, 1.6, 63); }
      g.box(b.x - 13.6, b.x + 13.6, y + 12.4, y + 14, z1 - 0.2, z1 + 5, 63); const yy = y + 14, pz = z1 + 5; const a = g.vert(b.x - 13.6, yy, pz, 0, 0, 1, 0, 0), e = g.vert(b.x + 13.6, yy, pz, 0, 0, 1, 27, 0), f = g.vert(b.x, yy + 4, pz, 0, 0, 1, 13, 4); g.idx.push(a, e, f);
      for (const s of [1, -1]) g.quad(s > 0 ? [b.x + 13.6, yy, pz] : [b.x, yy + 4, pz], s > 0 ? [b.x + 13.6, yy, z1] : [b.x, yy + 4, z1], s > 0 ? [b.x, yy + 4, z1] : [b.x - 13.6, yy, z1], s > 0 ? [b.x, yy + 4, pz] : [b.x - 13.6, yy, pz], [s * 0.28, 0.96, 0], 0, 0, 5, 14);
      g.cyl(b.x, y + H - 1, y + H + 5, b.z, 8, 8, 28, 0); for (let k = 0; k < 14; k++) { const q = (k / 14) * 6.283; g.cyl(b.x + Math.sin(q) * 8.5, y + H, y + H + 4.6, b.z + Math.cos(q) * 8.5, 0.35, 0.3, 8, 0); } g.use({ l: LAY.corrugated, r: 0.6, m: 0.35, c: 0x5a8a78 }); g.lathe(b.x, y + H + 5, b.z, [[9.2, -0.3], [9.2, 0.2], [8.2, 0.3], [7.7, 2.6], [6.2, 5], [3.8, 6.8], [1.4, 7.6], [1.3, 9.6], [0.7, 10], [0.1, 13]], 28);
      for (let k = 0; k < 5; k++) lights.push({ x: b.x - 16 + k * 8, y: y + 4, z: z1 + 7, type: 1, power: 26 });
      break;
    }
    case 'monument': {
      g.use({ l: LAY.concrete, c: 0x9a948a }); g.cbox(b.x, y - 0.5, b.z, 9, 0.8, 9, 31); g.cbox(b.x, y + 0.3, b.z, 7, 0.35, 7, 31); g.cbox(b.x, y + 0.65, b.z, 3, 3.1, 3, 31); g.use({ l: LAY.rust, r: 0.55, m: 0.7, c: 0x4a7a68 }); g.lathe(b.x, y + 3.75, b.z, [[0.9, 0], [0.8, 0.3], [0.45, 0.9], [0.55, 1.8], [0.62, 2.6], [0.5, 3.1], [0.2, 3.3], [0.27, 3.55], [0.26, 3.85], [0.05, 4.05]], 14); g.beam([b.x + 0.4, y + 6.4, b.z], [b.x + 1.5, y + 7.8, b.z + 0.3], 0.26);
      lights.push({ x: b.x, y: y + 5, z: b.z + 5, type: 1, power: 24 });
      break;
    }
    case 'frame': {
      g.use({ l: LAY.concreteStain, r: 1, c: 0xa8a49a }); const n = 7, fh = H / n; for (let i = 0; i <= 4; i++) for (let k = 0; k <= 4; k++) g.cbox(x0 + (i * b.w) / 4, y - 1, z0 + (k * b.d) / 4, 0.7, H + 1, 0.7, 15);
      for (let f = 1; f <= n; f++) { g.use({ l: LAY.concreteStain, r: 1, c: 0xb0aca2 }); g.box(x0 - 0.8, x1 + 0.8, y + f * fh - 0.32, y + f * fh, z0 - 0.8, z1 + 0.8, 63); if (f < 5) { d.use({ l: LAY.container, r: 1, c: 0x2c5a8a }); for (let k = 0; k < 4; k++) if (R.chance(0.35)) d.wall(R.pick([0, 2]), x0 + (k * b.w) / 4, x0 + ((k + 1) * b.w) / 4, z0 - 0.7, z1 + 0.7, y + f * fh, y + (f + 1) * fh - 0.32); } }
      d.use({ l: LAY.rust, r: 0.8, m: 0.5, c: 0x7a4a2c }); for (let i = 0; i <= 4; i++) for (let k = 0; k <= 4; k++) for (const [a, c] of [[-1, -1], [1, 1], [1, -1]]) d.beam([x0 + (i * b.w) / 4 + a * 0.22, y + H, z0 + (k * b.d) / 4 + c * 0.22], [x0 + (i * b.w) / 4 + a * 0.24, y + H + 1.3, z0 + (k * b.d) / 4 + c * 0.2], 0.05);
      for (let k = 0; k < 6; k++) { const lx = x0 + 5 + (k % 3) * 13, lz = z0 + 6 + Math.floor(k / 3) * 18; d.use({ l: LAY.concrete, c: 0xffd8a0, e: 7 }); d.cbox(lx, y + fh - 0.7, lz, 0.3, 0.3, 0.3); lights.push({ x: lx, y: y + fh - 0.8, z: lz, type: 1, power: 20 }); }
      break;
    }
    case 'crane': {
      const c = 0xd89a14, X = b.x, Z = b.z; g.use({ l: LAY.rust, r: 0.6, m: 0.3, c }); const T = (a: number[], e: number[], w: number, n: number) => { const L = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]), v = Math.abs(e[1] - a[1]) > L * 0.5; const P = (t: number, i: number, j: number) => v ? [a[0] + i * w, a[1] + (e[1] - a[1]) * t, a[2] + j * w] : [a[0] + (e[0] - a[0]) * t, a[1] + (i + 1) * w, a[2] + j * w * (i > 0 ? 0.05 : 1)]; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.beam(P(0, i, j), P(1, i, j), 0.16); for (let k = 0; k < n; k++) { const q = k / n, r = (k + 1) / n; g.beam(P(q, -1, -1), P(r, 1, -1), 0.08); g.beam(P(q, -1, 1), P(r, 1, 1), 0.08); g.beam(P(q, -1, -1), P(r, -1, 1), 0.08); g.beam(P(q, 1, -1), P(r, 1, 1), 0.08); } };
      T([X, y, Z], [X, y + H, Z], 0.9, 24); T([X - 14, y + H, Z], [X + 40, y + H, Z], 0.8, 26); g.beam([X, y + H + 8, Z], [X, y + H, Z], 0.5); g.beam([X, y + H + 8, Z], [X + 30, y + H + 1.6, Z], 0.07); g.beam([X, y + H + 8, Z], [X - 13, y + H + 1.6, Z], 0.07); g.use({ l: LAY.concrete, c: 0x8a867c }); g.cbox(X - 12, y + H - 2.4, Z, 3, 2.4, 1.8); g.use({ l: LAY.concrete, r: 0.2, c: 0xd8d8d0 }); g.cbox(X + 1.6, y + H - 2, Z + 1.2, 1.6, 2, 1.6); g.use({ l: LAY.rust, c: 0x303030 }); g.beam([X + 26, y + H, Z], [X + 26, y + H - 26, Z], 0.05); g.cbox(X + 26, y + H - 27, Z, 0.7, 1, 0.7);
      g.use({ l: LAY.concrete, c: 0xff2414, e: -9 }); g.cbox(X, y + H + 8, Z, 0.5, 0.5, 0.5); g.cbox(X + 40, y + H + 1, Z, 0.4, 0.4, 0.4); g.use({ l: LAY.concrete, c: 0x9a968c }); g.cbox(X, y - 0.5, Z, 5, 1.1, 5, 31);
      break;
    }
  }
}
