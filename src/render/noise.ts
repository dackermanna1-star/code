import * as THREE from 'three';
import { data3D } from './gfx';

/** 64^3 tiling noise used for weathering, soot breakup and smoke detail. */
export function noiseVolume(): THREE.Data3DTexture {
  const N = 64,
    d = new Uint8Array(N * N * N * 4);
  const lat = (period: number, seed: number): Float32Array => {
    const a = new Float32Array(period ** 3);
    let s = seed;
    for (let i = 0; i < a.length; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      a[i] = s / 4294967296;
    }
    return a;
  };
  const value = (l: Float32Array, p: number, x: number, y: number, z: number): number => {
    const X = (x / N) * p,
      Y = (y / N) * p,
      Z = (z / N) * p,
      i = Math.floor(X),
      j = Math.floor(Y),
      k = Math.floor(Z),
      f = (t: number) => t * t * (3 - 2 * t),
      u = f(X - i),
      v = f(Y - j),
      w = f(Z - k);
    const g = (a: number, b: number, c: number): number => l[(a % p) + p * ((b % p) + p * (c % p))]!;
    const m = (a: number, b: number, t: number): number => a + (b - a) * t;
    return m(
      m(m(g(i, j, k), g(i + 1, j, k), u), m(g(i, j + 1, k), g(i + 1, j + 1, k), u), v),
      m(m(g(i, j, k + 1), g(i + 1, j, k + 1), u), m(g(i, j + 1, k + 1), g(i + 1, j + 1, k + 1), u), v),
      w,
    );
  };
  const L = [4, 8, 16, 32].map((p, i) => ({ p, l: lat(p, 91 + i * 77) })),
    C = 7,
    cx = lat(C, 5),
    cy = lat(C, 6),
    cz = lat(C, 7);
  let o = 0;
  for (let z = 0; z < N; z++)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const [a, b, c, e] = L.map((q) => value(q.l, q.p, x, y, z)) as [number, number, number, number];
        d[o++] = Math.min(255, (a * 0.55 + b * 0.3 + c * 0.15) * 255);
        d[o++] = Math.min(255, (b * 0.5 + c * 0.32 + e * 0.18) * 255);
        d[o++] = Math.min(255, (c * 0.6 + e * 0.4) * 255);
        // Cellular edge distance (F2 - F1).
        const X = (x / N) * C,
          Y = (y / N) * C,
          Z = (z / N) * C,
          i = Math.floor(X),
          j = Math.floor(Y),
          k = Math.floor(Z);
        let f1 = 9,
          f2 = 9;
        for (let q = -1; q < 2; q++)
          for (let r = -1; r < 2; r++)
            for (let s = -1; s < 2; s++) {
              const n = ((i + s + C) % C) + C * (((j + r + C) % C) + C * ((k + q + C) % C)),
                dx = i + s + cx[n]! - X,
                dy = j + r + cy[n]! - Y,
                dz = k + q + cz[n]! - Z,
                h = Math.sqrt(dx * dx + dy * dy + dz * dz);
              if (h < f1) {
                f2 = f1;
                f1 = h;
              } else if (h < f2) f2 = h;
            }
        d[o++] = Math.min(255, (f2 - f1) * 300);
      }
  const t = data3D(d, N, N, N, 'rgba8');
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  return t;
}
