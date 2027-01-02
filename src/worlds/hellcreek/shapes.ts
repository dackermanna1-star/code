/** Two building blocks for natural things: a lumpy tube with an oval section (logs, bones, bodies) and a painted sheet that follows the ground. */
import * as THREE from 'three';
import type { Stage } from '../../core/Stage.ts';
import type { Builder } from '../../kit/Builder.ts';
import type { Evidence } from '../../data/types.ts';
import { height } from './site.ts';

export type V3 = [number, number, number];
export interface Sweep { pts: V3[]; /** half width across `up`, and half height along it, per point */ w: number[]; h?: number[]; seg?: number; sub?: number; up?: V3; /** relief: t 0–1 along, a = angle from the side towards `up` */ f?: (t: number, a: number) => number; shade?: (t: number, a: number) => number; cap?: number; collide?: boolean; /** grid jitter */ rough?: number }
const cr = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
export function sweep(b: Builder, o: Sweep) {
  const n = o.pts.length, sub = o.sub ?? 3, seg = o.seg ?? 9, H = o.h ?? o.w; const C: THREE.Vector3[] = [], W: number[] = [], K: number[] = []; const g = (A: number[], i: number) => A[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < sub || (i === n - 2 && k === sub); k++) { const t = k / sub; const q = [0, 1, 2].map(c => { const A = o.pts.map(p => p[c]); return cr(g(A, i - 1), A[i], A[i + 1], g(A, i + 2), t); }); C.push(new THREE.Vector3(...q)); W.push(Math.max(0.001, cr(g(o.w, i - 1), o.w[i], o.w[i + 1], g(o.w, i + 2), t))); K.push(Math.max(0.001, cr(g(H, i - 1), H[i], H[i + 1], g(H, i + 2), t))); }
  const M = C.length, P: number[] = [], U: number[] = [], I: number[] = [], T: number[] = []; const up = new THREE.Vector3(...(o.up ?? [0, 1, 0])); let acc = 0; const mean = W.reduce((a, c) => a + c, 0) / M; const row = seg + 1;
  for (let i = 0; i < M; i++) { const t = i / (M - 1); const d = C[Math.min(i + 1, M - 1)].clone().sub(C[Math.max(i - 1, 0)]).normalize(); const s = new THREE.Vector3().crossVectors(d, up).normalize(); const v = new THREE.Vector3().crossVectors(s, d); if (i) acc += C[i].distanceTo(C[i - 1]); for (let j = 0; j <= seg; j++) { const a = (j % seg) / seg * Math.PI * 2, f = o.f ? o.f(t, a) : 1; const c = Math.cos(a) * W[i] * f, e = Math.sin(a) * K[i] * f; P.push(C[i].x + s.x * c + v.x * e, C[i].y + s.y * c + v.y * e, C[i].z + s.z * c + v.z * e); U.push(j / seg * mean * 6.283, acc); T.push(o.shade ? o.shade(t, a) : 1); } }
  for (let i = 0; i + 1 < M; i++) for (let j = 0; j < seg; j++) { const a = i * row + j; I.push(a, a + row, a + 1, a + 1, a + row, a + row + 1); }
  for (const e of [0, M - 1]) { const d = C[e].clone().sub(C[e ? e - 1 : 1]).normalize(); const k = P.length / 3; const q = C[e].clone().addScaledVector(d, (o.cap ?? 0.15) * W[e]); P.push(q.x, q.y, q.z); U.push(0, acc); T.push(o.shade ? o.shade(e ? 1 : 0, 0) * 0.9 : 0.9); for (let j = 0; j < seg; j++) { const a = e * row + j; e ? I.push(a, k, a + 1) : I.push(a, a + 1, k); } }
  // smooth normals, welded along the seam
  const N = new Float32Array(P.length); const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Vector3(); for (let i = 0; i < I.length; i += 3) { const [x, y, z] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3]; A.set(P[y] - P[x], P[y + 1] - P[x + 1], P[y + 2] - P[x + 2]); B.set(P[z] - P[x], P[z + 1] - P[x + 1], P[z + 2] - P[x + 2]); Q.crossVectors(A, B); for (const k of [x, y, z]) { N[k] += Q.x; N[k + 1] += Q.y; N[k + 2] += Q.z; } }
  for (let i = 0; i < M; i++) { const a = i * row * 3, c = a + seg * 3; for (let k = 0; k < 3; k++) N[a + k] = N[c + k] = N[a + k] + N[c + k]; } for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  b.raw(P, N, U, I, { along: 'v', tints: T, collide: o.collide ?? false });
}

/** A painted sheet laid over the ground: w along local x, d along local z (front edge towards +z before turning by ry). */
export function drape(s: Stage, o: { x: number; z: number; ry?: number; w: number; d: number; nx?: number; nz?: number; px: number; lift?: number; rough?: number; relief?: number; ev: Evidence; paint: (c: CanvasRenderingContext2D, W: number, H: number) => void }) {
  const cv = document.createElement('canvas'); cv.width = Math.round(o.w * o.px); cv.height = Math.round(o.d * o.px); o.paint(cv.getContext('2d'), cv.width, cv.height); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const nx = o.nx ?? 12, nz = o.nz ?? 12, c = Math.cos(o.ry ?? 0), q = Math.sin(o.ry ?? 0); const P: number[] = [], U: number[] = [], I: number[] = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const a = (i / nx - 0.5) * o.w, b = (j / nz - 0.5) * o.d, x = o.x + a * c + b * q, z = o.z - a * q + b * c; P.push(x, height(x, z) + (o.lift ?? 0.012), z); U.push(i / nx, 1 - j / nz); if (i && j) { const k = j * (nx + 1) + i; I.push(k - nx - 2, k - 1, k - nx - 1, k - nx - 1, k - 1, k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: o.rough ?? 0.9, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, bumpMap: o.relief ? t : null, bumpScale: o.relief ?? 1 }); m.userData.evidence = o.ev; const k = new THREE.Mesh(g, m); k.receiveShadow = true; k.renderOrder = 2; k.matrixAutoUpdate = false; s.add(k, () => { g.dispose(); m.dispose(); t.dispose(); }); return k;
}
