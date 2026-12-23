// Tiling multi-octave noise, four independent channels, used for grime, puddles and glass.
import * as THREE from 'three';
export function noiseTexture(n = 256, seed = 7) {
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const lat = Float32Array.from({ length: 65536 * 4 }, rnd),
    data = new Uint8Array(n * n * 4),
    sum = new Float32Array(n * n);
  for (let c = 0; c < 4; c++) {
    sum.fill(0);
    let amp = 1,
      total = 0;
    for (let f = 4; f <= 128; f *= 2, amp *= 0.55) {
      const at = (p, q) => lat[((q % f) * f + (p % f)) * 4 + c + f * 17];
      total += amp;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const u = (x / n) * f,
            v = (y / n) * f,
            i = Math.floor(u),
            j = Math.floor(v),
            a = u - i,
            b = v - j,
            e = a * a * (3 - 2 * a),
            t = b * b * (3 - 2 * b);
          sum[y * n + x] += amp * ((at(i, j) * (1 - e) + at(i + 1, j) * e) * (1 - t) + (at(i, j + 1) * (1 - e) + at(i + 1, j + 1) * e) * t);
        }
    }
    for (let i = 0; i < n * n; i++) data[i * 4 + c] = (sum[i] / total) * 255;
  }
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
