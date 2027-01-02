/** Small plan-geometry helpers: house plans are irregular polygons in (x, z), corners run clockwise seen from above. */
import * as THREE from 'three';
import type { Builder } from '../../kit/Builder.ts';
import { noise2 } from '../../kit/noise.ts';
import { smoothNormals } from '../../kit/Builder.ts';

export type P2 = [number, number];
export type V3 = [number, number, number];
export type F2 = (x: number, z: number) => number;

/** Signed distance to a polygon in metres, negative inside. */
export function sd(x: number, z: number, p: P2[]) {
  let d = 1e18, s = 1;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const ex = p[j][0] - p[i][0], ez = p[j][1] - p[i][1], wx = x - p[i][0], wz = z - p[i][1];
    const t = Math.max(0, Math.min(1, (wx * ex + wz * ez) / (ex * ex + ez * ez))); const bx = wx - ex * t, bz = wz - ez * t; d = Math.min(d, bx * bx + bz * bz);
    const a = z >= p[i][1], b = z < p[j][1], c = ex * wz > ez * wx; if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * Math.sqrt(d);
}
export const inside = (x: number, z: number, p: P2[]) => sd(x, z, p) < 0;
export function bbox(p: P2[]) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } return [a, b, c, d] as const; }
export function centroid(p: P2[]): P2 { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; }
/** Move every edge outward by d (inward when negative). Plans are clockwise from above, so outward is to the left of travel. */
export function offset(p: P2[], d: number): P2[] {
  const n = p.length, out: P2[] = []; const L = (i: number) => { const a = p[i], b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; return { x: a[0] + uz * d, z: a[1] - ux * d, ux, uz }; };
  for (let i = 0; i < n; i++) { const A = L((i + n - 1) % n), B = L(i); const k = A.ux * B.uz - A.uz * B.ux; if (Math.abs(k) < 1e-3) { out.push([B.x, B.z]); continue; } const t = ((B.x - A.x) * B.uz - (B.z - A.z) * B.ux) / k; out.push([A.x + A.ux * t, A.z + A.uz * t]); }
  return out;
}
/** Rectangle polygon, rotated clockwise (seen from above) by rot degrees. */
export function rect(cx: number, cz: number, w: number, d: number, rot = 0): P2[] { const a = rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as P2[]).map(([i, j]) => { const x = i * w / 2, z = j * d / 2; return [cx + x * c - z * s, cz + x * s + z * c]; }); }

type Poly = P2[];
const clipAxis = (p: Poly, ax: 0 | 1, v: number, keepLess: boolean): Poly => { const o: Poly = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; const da = keepLess ? v - a[ax] : a[ax] - v, db = keepLess ? v - b[ax] : b[ax] - v; if (da >= -1e-9) o.push(a); if ((da > 1e-9 && db < -1e-9) || (da < -1e-9 && db > 1e-9)) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o; };

export interface SheetOpts { step?: number; holes?: P2[][]; /** brightness multiplier per place */ tone?: F2; /** faces down (ceilings) */ down?: boolean; collide?: boolean; /** rotate texture 90° */ rot?: boolean; /** texture offset */ uv?: P2 }
/** A continuous, gently uneven surface over a polygon with holes: trodden roofs, plastered floors, ceilings, yards. */
export function sheet(b: Builder, poly: P2[], y: number | F2, o: SheetOpts = {}) {
  const Y: F2 = typeof y === 'number' ? () => y : y, st = o.step ?? 0.5; const C = poly.map(p => new THREE.Vector2(p[0], p[1])); if (THREE.ShapeUtils.isClockWise(C)) C.reverse(); const H = (o.holes ?? []).map(h => { const q = h.map(p => new THREE.Vector2(p[0], p[1])); if (!THREE.ShapeUtils.isClockWise(q)) q.reverse(); return q; }); const all = [...C, ...H.flat()]; const F = THREE.ShapeUtils.triangulateShape(C, H);
  const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [], T: number[] = []; const key = new Map<string, number>(); const sg = o.down ? -1 : 1, [u0, v0] = o.uv ?? [0, 0];
  const vert = (x: number, z: number) => { const k = Math.round(x * 2000) + ',' + Math.round(z * 2000); let i = key.get(k); if (i !== undefined) return i; i = P.length / 3; key.set(k, i); const h = Y(x, z), e = 0.08; const gx = (Y(x + e, z) - Y(x - e, z)) / (2 * e), gz = (Y(x, z + e) - Y(x, z - e)) / (2 * e), l = Math.hypot(gx, gz, 1); P.push(x, h, z); N.push(-gx / l * sg, sg / l, -gz / l * sg); o.rot ? U.push(z + v0, x + u0) : U.push(x + u0, z + v0); T.push(o.tone ? o.tone(x, z) : 1); return i; };
  for (const f of F) { const t: Poly = f.map(i => [all[i].x, all[i].y]); const [x0, z0, x1, z1] = bbox(t); for (let i = Math.floor(x0 / st); i * st < x1; i++) { const a = clipAxis(clipAxis(t, 0, i * st, false), 0, (i + 1) * st, true); if (a.length < 3) continue; for (let j = Math.floor(z0 / st); j * st < z1; j++) { const q = clipAxis(clipAxis(a, 1, j * st, false), 1, (j + 1) * st, true); if (q.length < 3) continue; const v = q.map(p => vert(p[0], p[1])); for (let k = 1; k + 1 < v.length; k++) { const A = v[0], B = v[k], D = v[k + 1]; if (A === B || B === D || A === D) continue; const up = (P[B * 3] - P[A * 3]) * (P[D * 3 + 2] - P[A * 3 + 2]) - (P[B * 3 + 2] - P[A * 3 + 2]) * (P[D * 3] - P[A * 3]); if (Math.abs(up) < 1e-9) continue; (up < 0) === (sg > 0) ? I.push(A, B, D) : I.push(A, D, B); } } } }
  b.raw(P, N, U, I, { collide: o.collide ?? b.st.collide, tints: T });
}
/** Vertical strip along a polyline at fixed heights, e.g. the riser of a raised floor. */
export const edges = (p: P2[]) => p.map((a, i) => [a, p[(i + 1) % p.length]] as [P2, P2]);
export const bump: F2 = (x, z) => noise2(x * 0.62 + 3.1, z * 0.62) * 0.6 + noise2(x * 1.7, z * 1.7 + 8.3) * 0.4;

/**
 * Hand-rolled edge of a clay surface: a profile of [outward offset, height] swept around a polygon and smoothed.
 * base = level of the surface, gain = local height factor (0…1) of the roll.
 */
export function rolled(b: Builder, poly: P2[], prof: [number, number][], base: F2, gain: F2, o: { step?: number; tone?: F2; uv?: P2 } = {}) {
  const st = o.step ?? 0.45, rows = prof.map(([d]) => offset(poly, d)), n = poly.map((a, i) => { const q = poly[(i + 1) % poly.length]; return Math.max(1, Math.round(Math.hypot(q[0] - a[0], q[1] - a[1]) / st)); }); const P: number[] = [], U: number[] = [], I: number[] = [], T: number[] = []; const K = prof.length, M = n.reduce((a, c) => a + c, 0); let acc = 0; const off: number[] = []; for (let k = 0; k < K; k++) { if (k) acc += Math.hypot(prof[k][0] - prof[k - 1][0], prof[k][1] - prof[k - 1][1]); off.push(acc); }
  let run = 0; poly.forEach((_, i) => { const L = Math.hypot(poly[(i + 1) % poly.length][0] - poly[i][0], poly[(i + 1) % poly.length][1] - poly[i][1]); for (let j = 0; j < n[i]; j++) { const f = j / n[i]; for (let k = 0; k < K; k++) { const a = rows[k][i], q = rows[k][(i + 1) % poly.length], x = a[0] + (q[0] - a[0]) * f, z = a[1] + (q[1] - a[1]) * f; const g = gain(x, z); const y = base(x, z) + (prof[k][1] > 0 ? prof[k][1] * g * (1 + 0.35 * noise2(x * 1.3, z * 1.3 + k * 0.05)) : prof[k][1]); P.push(x + noise2(x * 1.9, z * 1.9) * 0.018, y, z + noise2(x * 1.9 + 7, z * 1.9) * 0.018); U.push(run + L * f + (o.uv?.[0] ?? 0), off[k] + (o.uv?.[1] ?? 0)); T.push(o.tone ? o.tone(x, z) : 1); } } run += L; });
  for (let m = 0; m < M; m++) { const a = m * K, c = ((m + 1) % M) * K; for (let k = 0; k + 1 < K; k++) I.push(a + k, a + k + 1, c + k + 1, a + k, c + k + 1, c + k); }
  const N = new Array(P.length).fill(0); smoothNormals(P, N, I); let up = 0; for (let i = 0; i < K; i++) up += N[i * 3 + 1]; if (up < 0) { for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; for (let i = 0; i < N.length; i++) N[i] = -N[i]; } b.raw(P, N, U, I, { collide: false, tints: T });
}
/** Round climbing timber with cut steps on its −x side, foot at the origin, L long. */
export function log(b: Builder, L: number, R = 0.105, pitch = 0.28) {
  const S = 12, ringAt = (y: number, c: number, r: number): V3[] => Array.from({ length: S + 1 }, (_, i) => { const a = i / S * Math.PI * 2; return [Math.max(Math.cos(a) * r, -c), y, -Math.sin(a) * r] as V3; }); const strip = (A: V3[], B: V3[], flatUp = false) => { const P: number[] = [], U: number[] = [], I: number[] = []; for (const q of [A, B]) q.forEach((v, i) => { P.push(...v); U.push(i / S * R * 6.28, v[1] + (flatUp ? v[0] : 0)); }); for (let i = 0; i < S; i++) I.push(i, i + 1, S + 2 + i, i, S + 2 + i, S + 1 + i); const N = new Array(P.length).fill(0); smoothNormals(P, N, I); if (flatUp) { for (let i = 0; i < N.length; i += 3) { N[i] = 0; N[i + 1] = 1; N[i + 2] = 0; } } else for (let i = 0; i < N.length; i += 3 * (S + 1)) for (let k = 0; k < 3; k++) { const m = (N[i + k] + N[i + S * 3 + k]) / 2; N[i + k] = N[i + S * 3 + k] = m; } b.raw(P, N, U, I, { along: 'v', collide: false }); };
  const rad = (y: number) => R * (1.08 - 0.22 * y / L) * (1 + 0.04 * Math.sin(y * 5)); const n = Math.floor((L - 0.2) / pitch); let y = -0.12, c = R * 1.1; for (let k = 1; k <= n; k++) { const Y = k * pitch; strip(ringAt(y, c, rad(y)), ringAt(Y, R * 1.06, rad(Y))); strip(ringAt(Y, R * 1.06, rad(Y)), ringAt(Y, 0.025, rad(Y)), true); y = Y; c = 0.025; } strip(ringAt(y, c, rad(y)), ringAt(L, R, rad(L))); strip(ringAt(L, R, rad(L)), ringAt(L + 0.01, 0.001, 0.002), true);
}
