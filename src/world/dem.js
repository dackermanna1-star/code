// Bilinear sampler for the polar heightfield written by tools/build_dem.py
export const DEM = { NA: 1024, NR: 288, r0: 150, r1: 60000 };
export const demR = i => DEM.r0 * Math.pow(DEM.r1 / DEM.r0, i / (DEM.NR - 1));
export function demSampler(H) {
  const { NA, NR, r0, r1 } = DEM, k = (NR - 1) / Math.log(r1 / r0);
  return (x, z) => { const r = Math.max(Math.hypot(x, z), r0), a = ((Math.atan2(x, -z) / (2 * Math.PI) + 1) % 1) * NA, q = Math.min(Math.log(r / r0) * k, NR - 1.001), i = Math.floor(q), f = q - i, j = Math.floor(a), g = a - j, j1 = (j + 1) % NA, A = H[i * NA + j % NA], B = H[i * NA + j1], C = H[(i + 1) * NA + j % NA], D = H[(i + 1) * NA + j1]; return ((A + (B - A) * g) * (1 - f) + (C + (D - C) * g) * f) / 10; };
}
