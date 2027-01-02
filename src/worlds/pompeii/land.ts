/** Ground outside the houses, the mountain, the plain, and the roofscape of the rest of the town. */
import type { TerrainDef } from '../../kit/Terrain.ts';
import type { Site, V3 } from './frame.ts';
import { road, toStreet } from './frame.ts';
import { liteRoof } from './fronts.ts';
import { clamp, fbm2, noise2, ridge2, rng, smoothstep } from '../../kit/noise.ts';

/**
 * Distant relief is modelled at 0.368 of its true distance and height (9.5 km → 3.5 km), which leaves every angle as seen
 * from the street unchanged. Vesuvius before the eruption: a broad mountain with a flat, barren, broken top and a higher
 * crest behind (Strabo 5.4.8; volcanologists' reconstructions); no cone, no smoke.
 */
const K = 0.368, VA = 326 * Math.PI / 180, VX = Math.sin(VA) * 9500 * K, VZ = -Math.cos(VA) * 9500 * K;
export function height(x: number, z: number) {
  const [X, Z] = toStreet(x, z); const u = Math.max(Math.abs(X + 20) - 560, 0), v = Math.max(Math.abs(Z - 10) - 300, 0), out = Math.hypot(u, v); let y = road(clamp(X, -420, 520)) - 1.0;
  if (out > 0) { const nth = smoothstep(150, -500, z); y += (-13 + 15 * nth) * smoothstep(0, 260, out) + 3 * fbm2(x * 0.004, z * 0.004, 3) * smoothstep(0, 300, out); }
  const dx = x - VX, dz = z - VZ, p = Math.hypot(dx, dz); if (p < 2700) {
    const a = Math.atan2(dx, -dz); // azimuth from the centre
    const back = 0.5 + 0.5 * Math.cos(a - 0.5); // 1 on the Somma side (north-north-east)
    const rim = (775 + 335 * smoothstep(0.45, 1, back) - 95 * Math.exp(-(((a - 2.75) / 0.16) ** 2)) + 40 * noise2(a * 5, 2) + 22 * noise2(a * 17, 5)) * K; const R = 640 + 60 * noise2(a * 3, 9); const t = clamp((p - R) / (2500 - R)); let h = rim * (1 - t) ** 1.75; if (p < R) { const q = p / R; h = rim - (1 - q ** 3) * 34 * (0.4 + back); }
    const g = ridge2(a * 9, p * 0.0011, 4) - 0.55; h += g * 26 * smoothstep(1, 0.75, t) * smoothstep(0, 0.12, t) * (1 - t) ** 0.6; y += Math.max(0, h); }
  // Lattari mountains to the south, Sarno and Nocera hills to the east
  const sm = smoothstep(2350, 3500, z + 260 * noise2(x * 0.0012, 4)); if (sm > 0) y += sm * (300 + 170 * ridge2(x * 0.0011 + 4, z * 0.0009, 5) - 90 * smoothstep(-1200, -3600, x)) * (0.75 + 0.45 * fbm2(x * 0.0016, 7, 3));
  const em = smoothstep(2500, 3700, x * 0.94 - z * 0.34 + 200 * noise2(z * 0.0013, 8)); if (em > 0) y += em * (150 + 130 * ridge2(z * 0.0014 + 9, x * 0.0012, 5));
  return y;
}
export const terrain: TerrainDef = {
  height, layers: ['earth', 'grass', 'soil', 'rock'], evidence: 'C', rings: [[96, 8], [288, 24], [1200, 75], [4200, 35]],
  paint: (x, z, y, sl) => { const d = Math.hypot(x, z); const far = smoothstep(300, 620, d); const f = noise2(Math.floor(x / 90) * 3.1, Math.floor(z / 70) * 2.7); return [(1 - far) + far * (f > 0.25 ? 0.6 : 0.1), far * (f > 0.25 ? 0.5 : 1), 0.02, smoothstep(0.1, 0.28, sl) * 1.6 + smoothstep(230, 300, y) * 2]; },
  tint: (x, z, y) => { const d = Math.hypot(x, z); if (d < 400) return [0.8, 0.76, 0.7]; const f = noise2(Math.floor(x / 90) * 1.7 + 5, Math.floor(z / 70) * 2.3), w = smoothstep(75, 150, y + 30 * noise2(x * 0.004, z * 0.004)), ash = smoothstep(215, 285, y + 26 * noise2(x * 0.006, z * 0.006)) * (z < 0 ? 1 : 0.15); let c: V3 = [0.8 + 0.2 * f, 0.86 + 0.12 * f, 0.55 + 0.1 * f]; const wood: V3 = [0.4, 0.5, 0.32], grey: V3 = [1.2, 1.12, 1.08]; c = c.map((v, i) => v + (wood[i] - v) * w) as V3; return c.map((v, i) => v + (grey[i] - v) * ash) as V3; },
};

/** The rest of the town: closed, simple houses, just enough for views over the roofs and up the alleys. */
export function town(t: Site, keep: [number, number, number, number][]) {
  const { b } = t, r = rng(44); const cell = b.cell; b.cell = 170; // far fewer, larger chunks; "no shadow, double-sided" keeps them apart from the detailed ones
  const xs = [-400, -350, -345, -300, -296, -240, -236, -180, -176, -117, -113, -69, -65, -5, -2.5, 42.5, 46.5, 81, 84.5, 118, 121, 176, 180, 235, 239, 300, 304, 360, 364, 430, 434, 505];
  const rowsN: [number, number][] = [[-4, -62], [-66, -118], [-122, -175], [-179, -240]], rowsS: [number, number][] = [[4, 62], [66, 120], [124, 176], [180, 250]];
  const T = ['#f6dcc8', '#e8c6ae', '#dcb698', '#ffe6d0', '#cfab90'], Wc = ['#d8cbb2', '#cbb89a', '#e1d8c6', '#b99f84', '#d2b98a'];
  b.with({ shadow: false, ds: true, collide: false, bevel: 0, wobble: 0, ev: 'C' }, () => {
    for (const [side, rows] of [[-1, rowsN], [1, rowsS]] as const) for (const [q, [a, c]] of rows.entries()) for (let i = 0; i + 1 < xs.length; i += 2) {
      const bx0 = xs[i], bx1 = xs[i + 1]; if (q > 1 && (bx0 > 200 || bx0 < -250)) continue; let x = bx0; while (x < bx1 - 3) { const w = Math.min(bx1 - x, 9 + r() * 8); const W = bx1 - x - w < 4 ? bx1 - x : w; let z = a; const end = c; while (side * (end - z) > 3) { const dd = Math.min(Math.abs(end - z), 9 + r() * 7), D = Math.abs(end - z) - dd < 4 ? Math.abs(end - z) : dd; const X = x + W / 2, Z = z + side * D / 2; const front = q === 0 && z === a; z += side * D;
        if (X > -113 && X < 177 && front && X > -400) continue; // detailed fronts stand here
        if (keep.some(k => X + W / 2 > k[0] && X - W / 2 < k[1] && Z + D / 2 > k[2] && Z - D / 2 < k[3])) continue;
        if (r() < 0.1 && q > 0) continue; const g = road(Math.max(-420, Math.min(520, X))) - 0.9, h = (r() < 0.4 ? 7.4 : 5.2) + r() * 0.9 + (X < -120 ? 0 : 0); const tint = T[Math.floor(r() * T.length)];
        b.with({ s: 'wall', tint: Wc[Math.floor(r() * 5)] }, () => b.box(W - 0.1, h, D - 0.1, { x: X, y: g, z: Z, skip: 'y- y+' })); const k = r();
        const y = g + h, hx = W / 2 + 0.25, hz = D / 2 + 0.25; const P = (px: number, py: number, pz: number): V3 => [X + px, y + py, Z + pz];
        if (k < 0.45) { const ri = hz * 0.4; liteRoof(t, P(-hx, 0, hz), P(hx, 0, hz), P(hx, ri, 0), P(-hx, ri, 0), tint, q === 0); liteRoof(t, P(hx, 0, -hz), P(-hx, 0, -hz), P(-hx, ri, 0), P(hx, ri, 0), tint, q === 0); b.with({ s: 'wall', tint: '#cbb89a' }, () => { for (const e of [-1, 1]) b.prism([[-hz + 0.25, 0], [hz - 0.25, 0], [0, ri]], 0.1, { x: X + e * (hx - 0.3), y, z: Z, ry: Math.PI / 2 }); }); }
        else if (k < 0.65) { const ri = hx * 0.4; liteRoof(t, P(hx, 0, hz), P(hx, 0, -hz), P(0, ri, -hz), P(0, ri, hz), tint, q === 0); liteRoof(t, P(-hx, 0, -hz), P(-hx, 0, hz), P(0, ri, hz), P(0, ri, -hz), tint, q === 0); b.with({ s: 'wall', tint: '#cbb89a' }, () => { for (const e of [-1, 1]) b.prism([[-hx + 0.25, 0], [hx - 0.25, 0], [0, ri]], 0.1, { x: X, y, z: Z + e * (hz - 0.3) }); }); }
        else if (k < 0.85 && W > 8 && D > 8) { const ix = 1.5, iz = 1.9, ri = 1.1; const o = (px: number, pz: number) => P(px, ri, pz), n = (px: number, pz: number) => P(px, 0.1, pz); liteRoof(t, n(-ix, iz), n(ix, iz), o(hx, hz), o(-hx, hz), tint, false); liteRoof(t, n(ix, -iz), n(-ix, -iz), o(-hx, -hz), o(hx, -hz), tint, false); liteRoof(t, n(ix, iz), n(ix, -iz), o(hx, -hz), o(hx, hz), tint, false); liteRoof(t, n(-ix, -iz), n(-ix, iz), o(-hx, hz), o(-hx, -hz), tint, false); b.with({ s: 'wall', tint: '#cbb89a' }, () => b.box(W - 0.1, ri, D - 0.1, { x: X, y, z: Z, skip: 'y- y+' })); }
        else { const ri = D * 0.32; liteRoof(t, P(-hx, 0, side < 0 ? hz : -hz), P(hx, 0, side < 0 ? hz : -hz), P(hx, ri, side < 0 ? -hz : hz), P(-hx, ri, side < 0 ? -hz : hz), tint, q === 0); b.with({ s: 'wall', tint: '#d2b98a' }, () => { b.box(W - 0.1, ri, 0.2, { x: X, y, z: Z + (side < 0 ? -hz : hz) * 0.97 }); for (const e of [-1, 1]) b.prism([[-hz + 0.25, 0], [hz - 0.25, 0], [(side < 0 ? 1 : -1) * (hz - 0.25), ri]], 0.1, { x: X + e * (hx - 0.3), y, z: Z, ry: Math.PI / 2 }); }); }
      } x += W; } }
    // the street beyond the modelled part, out to the Sarno gate (X 510) and west towards the Stabian crossing
    for (const [a, e] of [[176, 505], [-330, -112]]) for (const side of [-1, 1]) for (let x = a; x < e - 6;) { const w = 9 + r() * 7, h = (r() < 0.5 ? 7 : 5.1) + r() * 0.6, g = road(x + w / 2) - 0.6, z0 = side < 0 ? -3.5 : 5.1; if ([234, 300, 362, 431, -296, -238, -178, -115].some(q => Math.abs(q - x - w / 2) < w / 2 + 2.2)) { x += 3; continue; } const Z = z0 + side * 4; b.with({ s: 'wall', tint: Wc[Math.floor(r() * 5)] }, () => b.box(w - 0.05, h + 0.6, 8, { x: x + w / 2, y: g, z: Z, skip: 'y-' })); b.with({ s: 'wall', tint: r() < 0.6 ? '#8f3326' : '#9f8a76' }, () => b.box(w - 0.05, 2.1, 0.06, { x: x + w / 2, y: g, z: z0 - side * 0.02 })); b.with({ s: 'matte', tint: '#2c2622' }, () => { for (let d = x + 2; d < x + w - 2; d += 3.6) b.box(1.5 + r(), 3.3, 0.05, { x: d, y: g, z: z0 - side * 0.05 }); }); const y = g + h + 0.6, k: V3[] = [[x - 0.05, y - 0.2, z0 - side * 0.5], [x + w, y - 0.2, z0 - side * 0.5], [x + w, y + 1.6, Z], [x - 0.05, y + 1.6, Z]]; const tint = T[Math.floor(r() * 5)]; liteRoof(t, k[0], k[1], k[2], k[3], tint, x < 260); liteRoof(t, [x + w, y - 0.2, Z + side * 4.3], [x, y - 0.2, Z + side * 4.3], [x, y + 1.6, Z], [x + w, y + 1.6, Z], tint, false); x += w; }
    for (const [a, e] of [[176, 505], [-330, -112]]) for (let x = a; x < e; x += 24) b.with({ s: 'lava', tint: '#9a9794' }, () => b.quad([x, road(x) - 0.02, 3.1], [x + 24, road(x + 24) - 0.02, 3.1], [x + 24, road(x + 24) - 0.02, -1.2], [x, road(x) - 0.02, -1.2])); for (const [a, e] of [[176, 505], [-330, -112]]) for (const [z0, z1] of [[-1.2, -4], [5.5, 3.1]]) for (let x = a; x < e; x += 24) b.with({ s: 'earth' }, () => b.quad([x, road(x) + 0.3, z0], [x + 24, road(x + 24) + 0.3, z0], [x + 24, road(x + 24) + 0.3, z1], [x, road(x) + 0.3, z1]));
    // Porta Sarno, a low vaulted gate in the town wall
    b.at({ x: 510, y: road(510) - 0.5, z: 1 }, () => b.with({ s: 'tuff', tint: '#b3a993' }, () => { b.box(5, 7.5, 9, { z: -7 }); b.box(5, 7.5, 9, { z: 7 }); b.box(5, 3.2, 5, { y: 4.6 }); b.box(3, 6.5, 120, { z: -71 }); b.box(3, 6.5, 120, { z: 71 }); }));
  });
  b.cell = cell;
}
