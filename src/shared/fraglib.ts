import { Rng } from './rng';
import type { Vec3 } from './vec';

/**
 * Library of precomputed fracture patterns. Each pattern splits the cube [-1,1]^3 into
 * convex Voronoi cells; scaled by a block's half extents the cells reassemble it exactly.
 * Physics uses the hull points, rendering the triangles. Same seed, same library, in
 * every thread.
 */
export interface FragCell {
  /** Index in FRAGS. */
  id: number;
  /** Centroid in cube coordinates; cell vertices below are relative to the cube, not to it. */
  c: Vec3;
  /** Volume as a fraction of the cube. */
  vol: number;
  hull: Float32Array;
  /** Triangle soup: position xyz + face normal xyz + inner flag, 7 floats per vertex. */
  tris: Float32Array;
  /** Half extents of the cell's bounding box around its centroid. */
  ext: Vec3;
}
export interface FragPattern {
  kind: 'chunk' | 'rubble' | 'shard';
  cells: FragCell[];
}

interface Poly {
  pts: Vec3[];
  n: Vec3;
  inner: boolean;
}

/** Clip a convex polyhedron with the half space n.x <= d. */
function clip(faces: Poly[], n: Vec3, d: number): Poly[] {
  const out: Poly[] = [],
    cap: Vec3[] = [];
  for (const f of faces) {
    const pts: Vec3[] = [];
    for (let i = 0; i < f.pts.length; i++) {
      const a = f.pts[i]!,
        b = f.pts[(i + 1) % f.pts.length]!;
      const da = n[0] * a[0] + n[1] * a[1] + n[2] * a[2] - d,
        db = n[0] * b[0] + n[1] * b[1] + n[2] * b[2] - d;
      if (da <= 1e-7) pts.push(a);
      if ((da < -1e-7 && db > 1e-7) || (da > 1e-7 && db < -1e-7)) {
        const t = da / (da - db),
          p: Vec3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        pts.push(p);
        cap.push(p);
      } else if (Math.abs(da) <= 1e-7) cap.push(a);
    }
    if (pts.length >= 3) out.push({ ...f, pts });
  }
  if (cap.length >= 3) {
    // Order the cut polygon around its centre.
    const m: Vec3 = [0, 0, 0];
    for (const p of cap) for (let k = 0; k < 3; k++) m[k]! += p[k]! / cap.length;
    const u: Vec3 = Math.abs(n[0]) > 0.6 ? [-n[1], n[0], 0] : [0, -n[2], n[1]],
      ul = Math.hypot(...u);
    u[0] /= ul;
    u[1] /= ul;
    u[2] /= ul;
    const v: Vec3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    const s = cap
      .map((p) => ({
        p,
        a: Math.atan2(
          (p[0] - m[0]) * v[0] + (p[1] - m[1]) * v[1] + (p[2] - m[2]) * v[2],
          (p[0] - m[0]) * u[0] + (p[1] - m[1]) * u[1] + (p[2] - m[2]) * u[2],
        ),
      }))
      .sort((a, b) => a.a - b.a);
    const pts = s
      .map((q) => q.p)
      .filter((p, i, a) => {
        const q = a[(i + 1) % a.length]!;
        return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 1e-5;
      });
    if (pts.length >= 3) out.push({ pts, n, inner: true });
  }
  return out;
}

const CUBE: Poly[] = (
  [
    [0, 1, 2],
    [1, 2, 0],
    [2, 0, 1],
  ] as const
).flatMap(([a, b, c]) =>
  [1, -1].map((s) => {
    const n: Vec3 = [0, 0, 0];
    n[a] = s;
    const pts = (
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const
    ).map(([p, q]) => {
      const v: Vec3 = [0, 0, 0];
      v[a] = s;
      v[b] = p * s;
      v[c] = q;
      return v;
    });
    return { pts, n, inner: false };
  }),
);

function cell(seeds: Vec3[], k: number, id: number, weight: Vec3): FragCell {
  let faces = CUBE;
  const s = seeds[k]!;
  seeds.forEach((q, j) => {
    if (j === k) return;
    // Bisector in weighted space so elongated blocks still break into compact chunks.
    const n: Vec3 = [(q[0] - s[0]) * weight[0], (q[1] - s[1]) * weight[1], (q[2] - s[2]) * weight[2]],
      l = Math.hypot(...n);
    n[0] /= l;
    n[1] /= l;
    n[2] /= l;
    faces = clip(faces, n, (n[0] * (q[0] + s[0]) + n[1] * (q[1] + s[1]) + n[2] * (q[2] + s[2])) / 2);
  });
  let vol = 0;
  const c: Vec3 = [0, 0, 0],
    tri: number[] = [];
  const pts = new Map<string, Vec3>();
  for (const f of faces) {
    for (const p of f.pts) pts.set(p.map((x) => x.toFixed(4)).join(), p);
    for (let i = 1; i + 1 < f.pts.length; i++) {
      const [a, b, d] = [f.pts[0]!, f.pts[i]!, f.pts[i + 1]!];
      const v =
        (a[0] * (b[1] * d[2] - b[2] * d[1]) + a[1] * (b[2] * d[0] - b[0] * d[2]) + a[2] * (b[0] * d[1] - b[1] * d[0])) /
        6;
      vol += v;
      for (let m = 0; m < 3; m++) c[m]! += (v * (a[m]! + b[m]! + d[m]!)) / 4;
      for (const p of [a, b, d]) tri.push(...p, ...f.n, f.inner ? 1 : 0);
    }
  }
  for (let m = 0; m < 3; m++) c[m]! /= vol;
  const ext: Vec3 = [0, 0, 0];
  for (const p of pts.values()) for (let m = 0; m < 3; m++) ext[m] = Math.max(ext[m]!, Math.abs(p[m]! - c[m]!));
  return { id, c, vol: vol / 8, hull: new Float32Array([...pts.values()].flat()), tris: new Float32Array(tri), ext };
}

function build(): FragPattern[] {
  const rng = new Rng(77),
    out: FragPattern[] = [];
  let id = 0;
  const add = (kind: FragPattern['kind'], n: number, flat: boolean, weight: Vec3): void => {
    // Best-candidate sampling keeps the pieces from degenerating into slivers.
    const seeds: Vec3[] = [];
    for (let i = 0; i < n; i++) {
      let best: Vec3 = [0, 0, 0],
        score = -1;
      for (let k = 0; k < 9; k++) {
        const p: Vec3 = [rng.jitter(0.93), rng.jitter(0.9), flat ? 0 : rng.jitter(0.85)];
        const d = seeds.reduce(
          (m, q) =>
            Math.min(m, Math.hypot((p[0] - q[0]) * weight[0], (p[1] - q[1]) * weight[1], (p[2] - q[2]) * weight[2])),
          9,
        );
        if (d > score) {
          score = d;
          best = p;
        }
      }
      seeds.push(best);
    }
    out.push({ kind, cells: seeds.map((_, k) => cell(seeds, k, id++, weight)) });
  };
  for (let i = 0; i < 5; i++) add('chunk', 5 + (i % 3), false, [1.5, 0.9, 1]);
  for (let i = 0; i < 4; i++) add('rubble', 10 + i, false, [1.5, 0.9, 1]);
  for (let i = 0; i < 4; i++) add('shard', 9 + i, true, [1, 1.2, 0]);
  return out;
}

export const FRAG_PATTERNS: readonly FragPattern[] = build();
export const FRAGS: readonly FragCell[] = FRAG_PATTERNS.flatMap((p) => p.cells);
export const patternsOf = (kind: FragPattern['kind']): FragPattern[] => FRAG_PATTERNS.filter((p) => p.kind === kind);
