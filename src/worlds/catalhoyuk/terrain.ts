/**
 * Ground of the mound and the plain. The core yards keep the levels of site.ts, the mound outline follows the 1993 contour survey
 * (two eminences, foot at z −113 in the north, x +90 east, x −130 west), the plain lies at its lower Neolithic level.
 * River channels, fields, clay pits and damp hollows follow the published environment model but their courses are invented.
 */
import * as THREE from 'three';
import type { Stage } from '../../core/Stage.ts';
import { fbm2, noise2, smoothstep, clamp, distToPolyline, lerp } from '../../kit/noise.ts';
import { houses, openSpaces, skylineDeg, skylineKm } from './site.ts';
import { bbox, sd, type P2, offset } from './geom.ts';

export const PLAIN = -13.5;
/** trodden ways on the ground: lane west of the excavated block, path down the north slope to pen, clay pits and channel */
export const LANE: P2[] = [[13, 28.6], [4, 28.6], [-3.2, 25.2], [-6.6, 22.6], [-8.3, 19], [-12, 16.4], [-12.3, 8], [-10, 3.6], [-10.4, -6], [-11.6, -18], [-9.6, -32], [-12.4, -50], [-11, -72], [-9.6, -92], [-10.5, -112], [-9, -134], [-9.5, -158]];
export const CHANNEL_N: P2[] = [[-430, -120], [-300, -165], [-190, -196], [-110, -178], [-58, -186], [-10, -171], [34, -180], [88, -168], [150, -205], [240, -198], [420, -262]];
export const CHANNEL_W: P2[] = [[-240, 420], [-205, 250], [-214, 130], [-188, 30], [-206, -60], [-190, -150], [-196, -196]];
export const PITS: [number, number, number, number][] = [[-24, -128, 3.1, 1.1], [4.5, -125, 2.3, 0.9], [-19, -139, 2.2, 0.8], [1.5, -143, 3.2, 1.2], [-31, -147, 2.6, 1]];
export const WATER_Y = PLAIN - 0.42;

const ell = (x: number, z: number, cx: number, cz: number, rw: number, re: number, rn: number, rs: number) => { const dx = x - cx, dz = z - cz; return Math.hypot(dx / (dx < 0 ? rw : re), dz / (dz < 0 ? rn : rs)); };
const prof = (t: number) => t >= 1 ? 0 : Math.pow(1 - Math.pow(t, 1.25), 1.1);
/** natural mound surface before houses and yards */
export function mound(x: number, z: number) {
  const t1 = ell(x, z, 0, 30, 130, 90, 143, 155), t2 = ell(x, z, -38, 165, 92, 128, 125, 115); const a = 12.9 * prof(t1), c = 14.1 * prof(t2); let h = Math.cbrt(a * a * a + c * c * c); const t = Math.min(t1, t2);
  if (t < 1.1) { const sl = smoothstep(0.34, 0.6, t) * smoothstep(1.06, 0.9, t); const an = Math.atan2(z - 30, x) * 9; h += sl * (noise2(an, t * 3) * 0.75 + fbm2(x * 0.06, z * 0.06, 3) * 1.1); }
  return PLAIN + h;
}
const HB = houses.map(h => ({ h, b: bbox(h.poly) })), OB = openSpaces.map(o => ({ o, b: bbox(o.poly) }));
export const inCore = (x: number, z: number) => x > -24 && x < 22 && z > -13 && z < 62;
/** distance to the nearest excavated house wall, negative inside */
export function houseDist(x: number, z: number, max = 2) { let d = max; for (const { h, b } of HB) { if (x < b[0] - d || x > b[2] + d || z < b[1] - d || z > b[3] + d) continue; d = Math.min(d, sd(x, z, h.poly)); } return d; }
/** level people walk on outdoors */
export function ground(x: number, z: number) {
  let y = mound(x, z);
  if (inCore(x, z)) {
    let s = y / 50, w = 1 / 50; for (const { o, b } of OB) { if (x < b[0] - 7 || x > b[2] + 7 || z < b[1] - 7 || z > b[3] + 7) continue; const d = Math.max(0, sd(x, z, o.poly)); const k = 1 / (0.15 + d) ** 4; s += o.y * k; w += k; } const e = smoothstep(0, 8, Math.min(x + 24, 22 - x, z + 13, 62 - z)); y = lerp(y, s / w, e);
    y += noise2(x * 0.9, z * 0.9) * 0.05 + noise2(x * 2.3, z * 2.3) * 0.025; const d = houseDist(x, z, 1.2); if (d > 0 && d < 1.2) y += (0.1 + 0.2 * clamp(noise2(x * 0.7 + 5, z * 0.7) + 0.35)) * Math.exp(-d / 0.3);
  } else if (y < PLAIN + 4) {
    const r = Math.hypot(x, z); y += fbm2(x * 0.012, z * 0.012, 3) * 0.35 * smoothstep(PLAIN + 4, PLAIN + 0.5, y); const hollow = smoothstep(0.28, 0.5, noise2(x * 0.018 + 7, z * 0.018)); y -= hollow * 0.3 * smoothstep(120, 200, r);
    if (r < 560) { const dn = distToPolyline(x, z, CHANNEL_N)[0], dw = distToPolyline(x, z, CHANNEL_W)[0], d = Math.min(dn, dw) + noise2(x * 0.11, z * 0.11) * 1.3; if (d < 14) { const bed = PLAIN - 0.95, lip = PLAIN + 0.05; y = lerp(lerp(bed, lip, smoothstep(1.4, 5.4, d)), y, smoothstep(4.5, 14, d)); } }
    if (z < -115 && z > -155) for (const [px, pz, pr, pd] of PITS) { const d = Math.hypot(x - px, z - pz) + noise2(x * 0.8, z * 0.8) * 0.45; if (d < pr + 1.6) y -= pd * smoothstep(pr, pr * 0.55, d) - 0.22 * smoothstep(pr + 1.5, pr + 0.5, d) * smoothstep(pr - 0.2, pr + 0.4, d); }
  }
  return y;
}
/** terrain mesh / physics height: as `ground`, but dropped out of sight below every excavated house so that it cannot show inside */
export function height(x: number, z: number) { if (inCore(x, z) && houseDist(x, z, 0.1) < -0.3) return -18; return ground(x, z); }
export const laneDist = (x: number, z: number) => distToPolyline(x, z, LANE)[0];

/* ---------------------------------------------------------------- fields */
export type Crop = 'barley' | 'wheat' | 'pulse' | 'fallow' | '';
/** irregular hand-tilled plots on the higher, dry ground of the plain */
export function crop(x: number, z: number): [Crop, number] {
  const near = x > 16 && x < 66 && z < -112 && z > -152; const r = Math.hypot(x, z - 40); if (!near) { if (r < 165 || r > 1500) return ['', 0]; const f = noise2(x * 0.0046 + 2.7, z * 0.0046 - 1.1); if (f < 0.16) return ['', 0]; if (r < 560 && Math.min(distToPolyline(x, z, CHANNEL_N)[0], distToPolyline(x, z, CHANNEL_W)[0]) < 24) return ['', 0]; }
  const u = x * 0.94 + z * 0.34 + noise2(z * 0.05, 3) * 3, v = z * 0.94 - x * 0.34 + noise2(x * 0.05, 9) * 3; const W = 19, D = 13; const j = Math.floor(v / D), us = u + (j % 2 ? 7 : 0), i = Math.floor(us / W); const fu = us / W - i, fv = v / D - j; const edge = Math.min(fu * W, (1 - fu) * W, fv * D, (1 - fv) * D); if (edge < 0.8) return ['', 0]; const k = (noise2(i * 3.7 + 0.5, j * 5.1 + 0.5) + 1) / 2; if (!near && k > 0.82) return ['', 0]; return [k < 0.34 ? 'barley' : k < 0.6 ? 'wheat' : k < 0.72 ? 'pulse' : 'fallow', edge];
}

/* ---------------------------------------------------------------- mesh + paint */
export function buildTerrain(s: Stage) {
  const lin = (h: string) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }; const rel = (h: string, base: string): [number, number, number] => { const a = lin(h), b = lin(base); return [clamp(a[0] / b[0], 0, 1.95), clamp(a[1] / b[1], 0, 1.95), clamp(a[2] / b[2], 0, 1.95)]; };
  const ST = '#b3a271'; const CROP: Record<string, [number, number, number]> = { barley: rel('#c6a95f', ST), wheat: rel('#9f9a52', ST), pulse: rel('#76803f', ST), fallow: rel('#a08a66', ST) }, damp = rel('#7f8048', ST);
  const T = s.setTerrain({
    height: ground, center: [0, 20], rings: [[40, 0.6], [216, 2.4], [1152, 18], [4608, 144]], layers: ['midden', 'soil', 'steppe', 'clay'], evidence: 'C',
    paint: (x, z, y, sl) => {
      const n = noise2(x * 0.13, z * 0.13), m = noise2(x * 0.5, z * 0.5); const up = smoothstep(PLAIN + 1.5, PLAIN + 5, y); const lane = smoothstep(2.6, 0.7, laneDist(x, z) + m * 0.5); const core = inCore(x, z) ? smoothstep(0, 6, Math.min(x + 24, 22 - x, z + 13, 62 - z)) : 0;
      let mid = up * (0.55 + n * 0.8) * (1 - lane * 0.6) + core * 0.5, soil = up * (0.5 - n * 0.5) + lane * 1.3, st = (1 - up) + up * (1 - core) * smoothstep(-0.1, 0.5, fbm2(x * 0.05 + 9, z * 0.05, 3)) * 1.2, clay = smoothstep(0.1, 0.3, sl) * (up > 0.5 ? 0.15 : 1.2);
      if (y < PLAIN + 1.5) { const dw = PLAIN - 0.02 - y; clay += smoothstep(0, 0.4, dw) * 3; st *= 1 - smoothstep(0, 0.35, dw); const [c] = crop(x, z); if (c === 'fallow') { soil += 2; st *= 0.3; } else if (c === '') soil += 0.35 + n * 0.5; for (const [px, pz, pr] of PITS) if (Math.hypot(x - px, z - pz) < pr + 2.5) { clay += 2; st *= 0.2; } }
      return [Math.max(0, mid), Math.max(0, soil), Math.max(0, st), Math.max(0, clay)];
    },
    tint: (x, z, y) => {
      if (y < PLAIN + 1.5) { const [c, e] = crop(x, z); if (c) { const q = CROP[c], k = smoothstep(0.8, 1.6, e), v = 0.92 + noise2(x * 0.3, z * 0.3) * 0.1; return [lerp(1, q[0], k) * v, lerp(1, q[1], k) * v, lerp(1, q[2], k) * v]; } const h = smoothstep(0.2, 0.5, noise2(x * 0.018 + 7, z * 0.018)) * smoothstep(110, 190, Math.hypot(x, z)); const g = Math.hypot(x, z) < 560 ? smoothstep(26, 8, Math.min(distToPolyline(x, z, CHANNEL_N)[0], distToPolyline(x, z, CHANNEL_W)[0])) : 0; const k = clamp(Math.max(h, g * 0.9)); const v = 1 + fbm2(x * 0.006, z * 0.006, 3) * 0.22; return [lerp(1, damp[0], k) * v, lerp(1, damp[1], k) * v, lerp(1, damp[2], k) * v]; }
      // ashy lenses, scorched and pale patches in the midden; B.131 plot: red and grey packed rubble
      const a = noise2(x * 0.42 + 11, z * 0.42), l = laneDist(x, z); let r = 1 + a * 0.28, g = 1 + a * 0.27, b = 1 + a * 0.25; if (a > 0.45) { r *= 1.25; g *= 1.27; b *= 1.3; }
      if (x > -7.6 && x < 3.9 && z > 0.5 && z < 8 && sd(x, z, openSpaces[1].poly) < 0.1) { const q = noise2(x * 0.8, z * 0.8 + 4); const red = smoothstep(-0.25, 0.35, q); r *= lerp(1.12, 1.5, red); g *= lerp(1.1, 1.05, red); b *= lerp(1.06, 0.82, red); }
      const wear = smoothstep(1.6, 0.4, l) * 0.16; return [r + wear, g + wear, b + wear * 0.9];
    },
  });
  for (const m of T.group.children as THREE.Mesh[]) if (m.userData.ring === 0) carve(m.geometry);
  T.def.height = height; s.phys.height = height;
}
/** Cut the ground mesh out of the houses: points just inside a wall move into the wall, everything further in is dropped, so soil ends inside the brickwork. */
function carve(g: THREE.BufferGeometry) {
  const P = g.getAttribute('position') as THREE.BufferAttribute, I = Array.from(g.index.array), n = P.count, ins = new Uint8Array(n); const mid = houses.map(h => offset(h.poly, -0.13));
  for (let i = 0; i < n; i++) { const x = P.getX(i), z = P.getZ(i); if (!inCore(x, z)) continue; HB.forEach(({ h, b }, k) => { if (ins[i] || x < b[0] || x > b[2] || z < b[1] || z > b[3] || sd(x, z, h.poly) > -0.02) return; ins[i] = 1; let bx = x, bz = z, bd = 1.1; const q = mid[k]; for (let j = 0; j < q.length; j++) { const a = q[j], c = q[(j + 1) % q.length], ex = c[0] - a[0], ez = c[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez), 0, 1), px = a[0] + ex * t, pz = a[1] + ez * t, d = Math.hypot(x - px, z - pz); if (d < bd) { bd = d; bx = px; bz = pz; } } for (const a of q) if (Math.hypot(x - a[0], z - a[1]) < 0.62) { bx = a[0]; bz = a[1]; } if (bx !== x || bz !== z) P.setXYZ(i, bx, Math.min(P.getY(i), ground(bx, bz)), bz); }); }
  const J: number[] = []; for (let i = 0; i < I.length; i += 3) if (!(ins[I[i]] && ins[I[i + 1]] && ins[I[i + 2]])) J.push(I[i], I[i + 1], I[i + 2]); g.setIndex(J); P.needsUpdate = true;
}

/* ---------------------------------------------------------------- skyline */
/** Real horizon (site.ts, SRTM) as layered relief, scaled to 3–4.4 km so that every summit keeps its true bearing and angular height. */
export function buildSkyline(s: Stage) {
  const H = (az: number) => { const i = Math.floor(az), f = az - i; const a = skylineDeg[(i + 360) % 360], b = skylineDeg[(i + 361) % 360]; const k = f * f * (3 - 2 * f); return a + (b - a) * k; }; const K = (az: number) => skylineKm[((Math.round(az) % 360) + 360) % 360];
  // Hasan Dağ: two tops, 128 km, finer than the 1° table (peaks 66.1° / +0.51° and 67.1° / +0.38°)
  const HD: [number, number][] = [[63.6, -0.06], [64.3, 0.0], [64.8, 0.1], [65.3, 0.25], [65.7, 0.41], [65.95, 0.5], [66.1, 0.515], [66.3, 0.47], [66.6, 0.385], [66.85, 0.37], [67.1, 0.385], [67.35, 0.31], [67.8, 0.19], [68.4, 0.1], [69.3, 0.04], [70.5, -0.05]]; const hasan = (az: number) => { for (let i = 0; i + 1 < HD.length; i++) if (az >= HD[i][0] && az < HD[i + 1][0]) { const t = (az - HD[i][0]) / (HD[i + 1][0] - HD[i][0]); return HD[i][1] + (HD[i + 1][1] - HD[i][1]) * t; } return null; };
  const P: number[] = [], C: number[] = [], I: number[] = []; const layers: [number, number, number, string, string][] = [[0, 46, 3050, '#8a8467', '#77775c'], [46, 90, 3750, '#8b8a78', '#7f806f'], [90, 1e9, 4350, '#a3a19a', '#8f9091']]; const eye = 1.66, step = 0.25, rows = 7;
  for (const [k0, k1, R, c0, c1] of layers) { const far = k0 >= 90; const a = new THREE.Color(c0), b = new THREE.Color(c1), base = P.length / 3; const n = Math.round(360 / step);
    for (let i = 0; i <= n; i++) { const az = i * step; const mine = (q: number) => { const k = K(q); return k >= k0 && k < k1 ? 1 : 0; }; let w = 0, t = 0; for (let d = -1.5; d <= 1.5; d += 0.5) { const g = Math.exp(-d * d * 0.8); w += mine(az + d) * g; t += g; } w = smoothstep(0.1, 0.75, w / t); let e = H(az) * w - 0.25 * (1 - w); const hd = hasan(az); if (hd !== null) e = far ? hd : -0.25; else if (!far && w > 0.5) e += (noise2(az * 2.1, k0) * 0.5 + noise2(az * 5.3, k0 + 5) * 0.28) * 0.07 * clamp(e);
      const th = az * Math.PI / 180, top = eye + R * Math.tan(e * Math.PI / 180), rise = top - PLAIN; for (let j = 0; j < rows; j++) { const f = j / (rows - 1); const rr = R - (1 - f) * Math.max(80, rise * 7) * (1 + 0.35 * noise2(az * 1.3 + k0, f * 2.2)); const pr = Math.pow(f, hd !== null ? 1.5 : 1.15); const y = PLAIN - 1.5 + (rise + 1.5) * clamp(pr + (f > 0 && f < 1 ? noise2(az * (hd !== null ? 3 : 1.9) + k0, f * 3.1) * 0.16 : 0)); P.push(Math.sin(th) * rr, y, -Math.cos(th) * rr); const c = a.clone().lerp(b, clamp(0.5 + noise2(az * 0.9, f * 4 + k0) * 0.6)); if (hd !== null && f > 0.8 && hd > 0.34 && noise2(az * 9, f * 9) > 0.1) c.lerp(new THREE.Color('#e9edf0'), 0.55); C.push(c.r, c.g, c.b); if (i && j) { const q = base + i * rows + j; I.push(q - rows - 1, q - 1, q, q - rows - 1, q, q - rows); } } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }); m.userData.evidence = 'A'; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.name = 'skyline'; s.add(o);
}
export { skylineKm };
