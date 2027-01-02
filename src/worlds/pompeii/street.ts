/** Carriageway, kerbs, pavements, stepping stones, fountains and water tower: Via dell'Abbondanza as measured. */
import type { V3 } from './frame.ts';
import { type Site, frontN, frontS, kerbN, kerbS, road, table, walk } from './frame.ts';
import { noise2, rng } from '../../kit/noise.ts';
import { water } from './rooms.ts';

export const X0 = -112, X1 = 176; // modelled length of the roadway (visitors walk -62 … 125)
/** rut depth along the street: deep between X -27 and 91, shallow to -51 and 112, faint beyond (Poehler's survey classes) */
const rutDepth = table([[-120, 0.012], [-56, 0.014], [-50, 0.035], [-29, 0.04], [-24, 0.085], [88, 0.085], [93, 0.04], [111, 0.035], [116, 0.012], [180, 0.012]]);
/** middle of the wheel track: it passes either side of the central stepping stone */
const track = table([[-112, 0.1], [-40, 0.0], [-24, 0.03], [-10, 0.12], [3.1, 0.2], [20, 0.3], [41.1, 0.42], [60, 0.5], [80, 0.68], [93, 0.7], [120, 1.0], [176, 1.2]]);
const GAUGE = 0.665; // half of c. 1.33 m: fits both the ruts' gauge and the gaps between the stepping stones
const rut = (X: number, Z: number) => { const c = track(X) + noise2(X * 0.11, 3) * 0.05, k = 0.62 + 0.5 * (noise2(X * 0.23, 7) + 1) / 2; let y = 0; for (const s of [-1, 1]) { const d = (Z - c - s * GAUGE) / 0.085; y += Math.exp(-d * d); } for (const s of [-1, 1]) { const d = (Z - c - 0.34 - s * GAUGE) / 0.1; y += 0.3 * Math.exp(-d * d); } return rutDepth(X) * k * y; };
const camber = (X: number, Z: number) => { const a = kerbN(X), b = kerbS(X), t = (Z - (a + b) / 2) / ((b - a) / 2); return -0.065 * t * t; };
/** surface of the roadway */
export const roadY = (X: number, Z: number) => road(X) + camber(X, Z) - rut(X, Z);

type P2 = [number, number];
const clip = (p: P2[], nx: number, nz: number, d: number): P2[] => { const o: P2[] = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; const da = a[0] * nx + a[1] * nz - d, db = b[0] * nx + b[1] * nz - d; if (da <= 0) o.push(a); if ((da < 0) !== (db < 0) && Math.abs(da - db) > 1e-9) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o; };
/** move every side of a convex polygon inwards */
const inset = (p: P2[], k: number): P2[] => { let q = p; const cx = p.reduce((a, v) => a + v[0], 0) / p.length, cz = p.reduce((a, v) => a + v[1], 0) / p.length; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; let nx = b[1] - a[1], nz = a[0] - b[0]; const l = Math.hypot(nx, nz); if (l < 1e-5) continue; nx /= l; nz /= l; if (nx * (cx - a[0]) + nz * (cz - a[1]) > 0) { nx = -nx; nz = -nz; } q = clip(q, nx, nz, nx * a[0] + nz * a[1] - k); } return q; };
const area = (p: P2[]) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };

/**
 * Polygonal paving of worn lava blocks. Each block is a separate stone: Voronoi cells of a jittered grid, tightened by a
 * narrow joint, with rounded arrises and a slightly domed top; blocks under a wheel track are cut along the rut so that it
 * really sinks into the stone.
 */
export function paving(t: Site, inside: { x0: number; x1: number; z0: (x: number) => number; z1: (x: number) => number }, y: (X: number, Z: number) => number, o: { size?: number; seed?: number; cuts?: (x: number) => number[]; lod?: 'all' | 'near'; tint?: string } = {}) {
  const { b } = t, r = rng(o.seed ?? 21), S = o.size ?? 0.66; const pts: P2[][] = []; const zA = Math.min(inside.z0(inside.x0), inside.z0(inside.x1), inside.z0((inside.x0 + inside.x1) / 2)) - S, zB = Math.max(inside.z1(inside.x0), inside.z1(inside.x1), inside.z1((inside.x0 + inside.x1) / 2)) + S; const nz = Math.ceil((zB - zA) / (S * 0.9)), nx = Math.ceil((inside.x1 - inside.x0) / S) + 2;
  for (let i = 0; i < nx; i++) { pts.push([]); for (let j = 0; j < nz; j++) pts[i].push([inside.x0 + (i - 0.5 + (j % 2) * 0.5 + (r() - 0.5) * 0.72) * S, zA + (j + (r() - 0.5) * 0.66) * S * 0.9]); }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const c = pts[i][j]; if (c[0] < inside.x0 - S * 0.5 || c[0] > inside.x1 + S * 0.5) continue; let p: P2[] = [[c[0] - S * 1.5, c[1] - S * 1.5], [c[0] + S * 1.5, c[1] - S * 1.5], [c[0] + S * 1.5, c[1] + S * 1.5], [c[0] - S * 1.5, c[1] + S * 1.5]];
    for (let a = -2; a <= 2; a++) for (let e = -2; e <= 2; e++) { const q = pts[i + a]?.[j + e]; if (!q || q === c) continue; const dx = q[0] - c[0], dz = q[1] - c[1], l = Math.hypot(dx, dz); p = clip(p, dx / l, dz / l, (dx * (c[0] + q[0]) + dz * (c[1] + q[1])) / 2 / l); }
    p = clip(p, -1, 0, -inside.x0); p = clip(p, 1, 0, inside.x1); const zlo = inside.z0(c[0]), zhi = inside.z1(c[0]); p = clip(p, 0, -1, -zlo); p = clip(p, 0, 1, zhi); if (p.length < 3) continue; if (area(p) < 0) p.reverse(); p = p.filter((v, k) => { const w = p[(k + 1) % p.length]; return Math.hypot(v[0] - w[0], v[1] - w[1]) > 0.03; }); if (p.length < 3 || area(p) < 0.03) continue;
    const out = inset(p, 0.006 + r() * 0.01), top = inset(out, 0.03 + r() * 0.016); if (out.length < 3 || top.length < 3) continue; const cx = top.reduce((a, v) => a + v[0], 0) / top.length, cz = top.reduce((a, v) => a + v[1], 0) / top.length; const dy = (r() - 0.45) * 0.014, tx = (r() - 0.5) * 0.018, tz = (r() - 0.5) * 0.018; const Y = (v: P2) => y(v[0], v[1]) + dy + (v[0] - cx) * tx + (v[1] - cz) * tz; const R2 = Math.max(0.05, area(top));
    const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = []; const ou = r() * 5, ov = r() * 5, an = r() * 6.28, ca = Math.cos(an), sa = Math.sin(an); const push = (v: P2, h: number, n?: V3) => { const e = 0.02; let m = n; if (!m) { const gx = (Y([v[0] + e, v[1]]) - Y([v[0] - e, v[1]])) / (2 * e), gz = (Y([v[0], v[1] + e]) - Y([v[0], v[1] - e])) / (2 * e); const k = 0.1 / Math.sqrt(R2); const ax = -gx + (v[0] - cx) * k, az = -gz + (v[1] - cz) * k, l = Math.hypot(ax, 1, az); m = [ax / l, 1 / l, az / l]; } P.push(v[0], h, v[1]); N.push(...m); U.push(ou + v[0] * ca - v[1] * sa, ov + v[0] * sa + v[1] * ca); return P.length / 3 - 1; };
    const cuts = (o.cuts?.(cx) ?? []).filter(z => top.some(v => v[1] < z - 0.02) && top.some(v => v[1] > z + 0.02)).sort((a, e) => a - e); let parts: P2[][] = [top]; for (const z of cuts) parts = parts.flatMap(q => [clip(q, 0, 1, z), clip(q, 0, -1, -z)].filter(w => w.length > 2));
    for (const q of parts) { if (area(q) < 0) q.reverse(); const k0 = push(q[0], Y(q[0])); let prev = push(q[1], Y(q[1])); for (let k = 2; k < q.length; k++) { const n = push(q[k], Y(q[k])); I.push(k0, n, prev); prev = n; } }
    // worn arris and side of the block
    for (let k = 0; k < top.length; k++) { let a = top[k], e = top[(k + 1) % top.length]; const seg: P2[] = [a]; if (cuts.length) for (const z of a[1] < e[1] ? cuts : [...cuts].reverse()) if ((a[1] - z) * (e[1] - z) < -1e-6) { const q = (z - a[1]) / (e[1] - a[1]); seg.push([a[0] + (e[0] - a[0]) * q, z]); } seg.push(e); let nX = e[1] - a[1], nZ = a[0] - e[0]; const l = Math.hypot(nX, nZ) || 1; nX /= l; nZ /= l; const w = 0.036; for (let g = 0; g + 1 < seg.length; g++) { const u = seg[g], v = seg[g + 1]; const A = push(u, Y(u)), B = push(v, Y(v)), u2: P2 = [u[0] + nX * w, u[1] + nZ * w], v2: P2 = [v[0] + nX * w, v[1] + nZ * w]; const C = push(v2, Y(v) - 0.035, [nX * 0.86, 0.5, nZ * 0.86]), D = push(u2, Y(u) - 0.035, [nX * 0.86, 0.5, nZ * 0.86]); I.push(A, B, C, A, C, D); } }
    const tone = 0.84 + r() * 0.3; b.with({ s: 'lava', lod: o.lod ?? 'all', shadow: false, rough: -0.16 + r() * 0.12, collide: false, tint: o.tint ?? '#ffffff' }, () => b.raw(P, N, U, I, { tints: P.map(() => tone), base: 0 }));
  }
}

/** the two fountains stand in the kerb line: side, from, to, back edge */
const FOUNT = [[-1, -2.25, -0.25, -3.1], [1, 83.45, 85.35, 3.45]];
export function buildStreet(t: Site) {
  const { b, s } = t, r = rng(5);
  const cuts = (x: number) => { const c = track(x) + noise2(x * 0.11, 3) * 0.05, d = rutDepth(x); return d < 0.02 ? [] : [-1, 1].flatMap(q => (d > 0.05 ? [-0.17, -0.085, -0.035, 0.035, 0.085, 0.17] : [-0.12, 0, 0.12]).map(e => c + q * GAUGE + e)); };
  b.set({ ev: 'A' }); paving(t, { x0: X0, x1: X1, z0: kerbN, z1: kerbS }, roadY, { cuts });
  // earth and grit in the joints, and the surface visitors stand on
  for (let X = X0; X < X1; X += 2) { const xs = [X, X + 2]; const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = []; const mid = X + 1, c = cuts(mid); const zs = [kerbN(mid) - 0.2, ...(c.length > 6 ? c : []), kerbS(mid) + 0.2, 0, ...(c.length > 6 ? [] : [1])].sort((a, e) => a - e); for (const x of xs) for (const z of zs) { P.push(x, roadY(x, z) - 0.026, z); N.push(0, 1, 0); U.push(x, z); } const n = zs.length; for (let j = 0; j + 1 < n; j++) I.push(j, j + 1, n + j, j + 1, n + j + 1, n + j); b.with({ s: 'earth', tint: '#8f877b', collide: false }, () => b.raw(P, N, U, I)); const a = kerbN(mid) - 0.3, e = kerbS(mid) + 0.3, m = (a + e) / 2; b.collider([X, road(X) - 0.06, a, X + 2, road(X + 2) - 0.06, a, X + 2, road(X + 2), m, X, road(X), m, X, road(X) - 0.06, e, X + 2, road(X + 2) - 0.06, e], [0, 2, 1, 0, 3, 2, 3, 5, 2, 3, 4, 5]); }
  s.footing('stone', () => true);

  // ---- kerbs: long blocks of grey tuff, lava at crossings and corners
  const gapN = [[-5, -2.5], [42.4, 46.1], [118.2, 121]], gapS = [[43, 46], [80.5, 83], [117, 121]]; // open alley mouths
  const inGap = (g: number[][], x: number) => g.some(([a, c]) => x > a && x < c);
  for (const side of [-1, 1]) for (let x = X0; x < X1;) { let L = 0.75 + r() * 0.6; for (const f of FOUNT) if (f[0] === side && x < f[1] && x + L > f[1]) L = Math.max(0.3, f[1] - x); const xm = x + L / 2; const z = (side < 0 ? kerbN : kerbS)(xm) + side * 0.2; if (FOUNT.some(f => f[0] === side && xm > f[1] - 0.1 && xm < f[2] + 0.1)) { x += L * 0.5; continue; } const gap = inGap(side < 0 ? gapN : gapS, xm); const ramp = side < 0 ? xm > 42.4 && xm < 46 : xm > 43.6 && xm < 46.6; const corner = [-5, -2.5, 0, 3, 42.5, 46, 81, 84, 118, 121].some(q => Math.abs(q - xm) < 1.3) || r() < 0.2; const h = gap ? (ramp ? 0.12 : 0.1) : 0.35; const top = road(xm) + h + (r() - 0.5) * 0.02;
    b.with({ s: corner ? 'lava' : 'tuff', tint: corner ? '#b9b6b2' : ['#a9a396', '#b6ae9c', '#9c978c', '#aca28e'][Math.floor(r() * 4)], bevel: 0.035, wobble: 0.012, seg: 0.5, rough: -0.06 }, () => b.box(L - 0.012, 0.7, 0.4 + r() * 0.05, { x: xm, y: top - 0.7, z: z + (r() - 0.5) * 0.03, ry: (r() - 0.5) * 0.012, rz: -0.0125, rnd: true, skip: 'y-' })); x += L; }

  // ---- pavements: every owner laid his own, so the surface changes at each property line
  const strips: [number, number, string, string][][] = [[], []];
  const lotsN = [-112, -65, -54.4, -43.8, -40.2, -25.2, -18.3, -12.8, -5, -2.5, 7.5, 13.5, 19.5, 29, 35.6, 42.5, 46, 53.1, 63.5, 72.2, 81, 84.5, 102, 118, 121, 140, 158, 176], lotsS = [-112, -84, -58, -52.5, -48.5, -36.3, -29.4, -24.5, -14.5, -7.6, 0, 3, 12, 19.1, 26, 36, 43, 46, 59, 72.6, 80.5, 83, 93.8, 105.6, 117, 121, 138, 157, 176]; const kinds: [string, string][] = [['earth', '#ffffff'], ['cocci', '#ffffff'], ['cocci', '#c9b6a6'], ['lavapesta', '#ffffff'], ['earth', '#d8cbb8'], ['slabs', '#ffffff']];
  for (const [k, L] of [lotsN, lotsS].entries()) for (let i = 0; i + 1 < L.length; i++) { const q = kinds[Math.floor(r() * (L[i + 1] - L[i] < 4 ? 1 : kinds.length))]; strips[k].push([L[i], L[i + 1], ...q] as any); }
  const lime = b.proto(() => b.quad([-0.011, 0, 0.01], [0.011, 0, 0.008], [0.009, 0, -0.01], [-0.01, 0, -0.008]));
  for (const k of [0, 1]) for (const [x0, x1, kind, tint] of strips[k]) { const ed = [...FOUNT.filter(f => f[0] === (k ? 1 : -1) && f[1] > x0 && f[2] < x1 + 0.3).flatMap(f => [f[1], f[2]])]; const cutsX: number[] = []; { const q = [x0, ...ed, x1]; for (let i = 0; i + 1 < q.length; i++) { const m = Math.max(1, Math.round((q[i + 1] - q[i]) / 1.6)); for (let e = 0; e < m; e++) cutsX.push(q[i] + (q[i + 1] - q[i]) * e / m); } cutsX.push(x1); } const n = cutsX.length - 1; const kz = (x: number) => { const f = FOUNT.find(f => f[0] === (k ? 1 : -1) && x > f[1] - 1e-3 && x < f[2] + 1e-3); return f ? f[3] - (k ? 1 : -1) * 0.38 : (k ? kerbS : kerbN)(x); }; const fz = k ? frontS : frontN, sg = k ? 1 : -1; const gap = (x1 - x0 < 4.2) && inGap(k ? gapS : gapN, (x0 + x1) / 2); if (gap) continue;
    for (let i = 0; i < n; i++) { const a = cutsX[i], c = cutsX[i + 1]; if (c - a < 0.02) continue; const mk = kz((a + c) / 2) !== (k ? kerbS : kerbN)((a + c) / 2); const za = (mk ? kz((a + c) / 2) : (k ? kerbS : kerbN)(a)) + sg * 0.38, zc = (mk ? kz((a + c) / 2) : (k ? kerbS : kerbN)(c)) + sg * 0.38, fa = fz(a + 1e-4) + sg * 0.3, fc = fz(c - 1e-4) + sg * 0.3; const A: V3 = [a, walk(a) - 0.005, za], B: V3 = [c, walk(c) - 0.005, zc], C: V3 = [c, walk(c) + 0.03, fc], D: V3 = [a, walk(a) + 0.03, fa];
      b.with({ s: kind === 'slabs' ? 'earth' : kind, tint: kind === 'slabs' ? '#9a8f80' : tint, wobble: 0.014, seg: 0.7 }, () => k ? b.quad(D, C, B, A) : b.quad(A, B, C, D)); if (kind === 'slabs') { const w = (c - a), m = Math.max(1, Math.round(Math.abs(fa - za) / 0.75)); for (let e = 0; e < m; e++) { const zz = (za + zc) / 2 + ((fa + fc) / 2 - (za + zc) / 2) * (e + 0.5) / m; for (const h of [0, 1]) b.with({ s: 'tuff', tint: ['#b0a895', '#a39c8d', '#bdb29b'][Math.floor(r() * 3)], bevel: 0.02, collide: false }, () => b.box(w / 2 - 0.02, 0.08, Math.abs(fa - za) / m - 0.02, { x: a + w * (0.25 + h * 0.5), y: walk((a + c) / 2) - 0.045 + r() * 0.008, z: zz, rz: -0.0125, rnd: true })); } }
      if (kind === 'cocci' || kind === 'lavapesta') b.with({ lod: 'near', s: 'marble', collide: false, bevel: 0, shadow: false }, () => { const m = Math.round((c - a) * Math.abs(fa - za) * 7); for (let e = 0; e < m; e++) { const u = r(), v = r(), x = a + (c - a) * u; b.stamp(lime, { x, y: walk(x) + 0.03 * v + 0.004, z: za + (fa - za) * v, ry: r() * 3 }); } }); } }

  // ---- stepping stones (tops level with the pavement) and guard stones
  const step = (X: number, Z: number, lx = 1.42, lz = 0.86) => b.with({ s: 'lava', tint: '#a7a5a4', bevel: 0.07, wobble: 0.03, seg: 0.3, rough: -0.2 }, () => b.box(lx, 0.62, lz, { x: X, y: road(X) + 0.31 - 0.62 + r() * 0.02, z: Z, ry: (r() - 0.5) * 0.05, rz: -0.012, taper: 0.97, rnd: true }));
  for (const [X, ...Z] of [[-24, -1.2, 0, 1.3], [3.1, -1, 0.2, 1.4], [41.1, -0.8, 0.4, 1.7], [93, -0.5, 0.7, 1.9]]) Z.forEach(z => step(X, z)); step(-4.35, -2.75, 0.62, 0.9); step(-3.3, -2.8, 0.62, 0.85); step(82, 3.35, 0.9, 0.6); step(119.8, -1.5, 0.9, 0.6);
  for (const [X, Z, d] of [[-1.9, -1.2, 0.42], [-0.45, -1.12, 0.36], [83.9, 1.45, 0.4], [84.9, 1.5, 0.34], [-17.4, 1.85, 0.46]]) b.with({ s: 'lava', bevel: d * 0.3, wobble: 0.05, seg: 0.15, tint: '#9d9b99' }, () => b.box(d, d * 1.05, d * 0.85, { x: X, y: road(X) - 0.08, z: Z, ry: r() * 3, taper: 0.7 }));

  fountain(t, -1.25, -2.28, 1, true); fountain(t, 84.4, 2.62, -1, false); waterTower(t, -0.72, 4.52);
}

/** Public fountain: four upright lava slabs held by iron clamps, spout stone on the pavement side. `out` +1 = road lies towards +Z. */
function fountain(t: Site, X: number, Z: number, out: number, runs: boolean) {
  const { b } = t; const g = road(X) + 0.02, top = g + 0.82; b.at({ x: X, y: g, z: Z, ry: out > 0 ? 0 : Math.PI }, () => b.with({ s: 'lava', ev: 'A', bevel: 0.035, wobble: 0.012, seg: 0.35, tint: '#a19f9e', rough: -0.1 }, () => {
    b.box(1.86, 0.8, 0.2, { z: 0.66, y: -0.05, rnd: true }); b.box(1.86, 0.8, 0.2, { z: -0.66, y: -0.05, rnd: true }); b.box(0.2, 0.8, 1.12, { x: 0.83, y: -0.05, rnd: true }); b.box(0.2, 0.8, 1.12, { x: -0.83, y: -0.05, rnd: true }); b.box(1.5, 0.1, 1.15, { y: 0 });
    b.box(0.5, 1.2, 0.3, { z: -0.72, y: 0, taper: 0.92, rnd: true }); // spout stone
    b.with({ bevel: 0.02, wobble: 0.006 }, () => { b.cyl(0.15, 0.13, 0.05, 20, { z: -0.56, y: 0.94, rx: Math.PI / 2 }); });
    b.with({ s: 'iron', bevel: 0.004, wobble: 0, collide: false, lod: 'near' }, () => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.box(0.2, 0.014, 0.05, { x: sx * 0.84, y: 0.744, z: sz * 0.52, ry: Math.PI / 2 }); } });
    // the carved face (Mercury's head and staff at IX.11.1 is much rubbed by hands)
    b.with({ bevel: 0.01, wobble: 0.004, seg: 0.05, lod: 'near', collide: false }, () => { b.sphere(0.1, { z: -0.545, y: 0.94, sz: 0.5, seg: 8 }); for (const q of [-1, 1]) b.sphere(0.016, { x: q * 0.035, y: 0.965, z: -0.494, seg: 5 }); b.box(0.024, 0.055, 0.03, { y: 0.925, z: -0.49 }); });
    if (runs) b.with({ s: 'pipe', collide: false, lod: 'near' }, () => b.tube([[0, 0.9, -0.56], [0, 0.895, -0.46]], 0.018, 8));
  }));
  if (runs) {
    water(t, X - 0.73, X + 0.73, Z - 0.56, Z + 0.56, top - 0.2, 0.5, { color: '#3c4a44', clarity: 0.5, wave: 0.5 });
    b.at({ x: X, y: g, z: Z }, () => b.with({ s: 'jet', collide: false, shadow: false, ev: 'C' }, () => { const pts: V3[] = []; for (let i = 0; i <= 9; i++) { const u = i / 9; pts.push([0.004 * Math.sin(u * 9), 0.895 - 0.31 * u * u - 0.02 * u, -0.45 + 0.19 * u]); } b.tube(pts, [0.009, 0.0085, 0.008, 0.008, 0.0075, 0.007, 0.007, 0.0065, 0.006, 0.008], 6, { caps: false }); }));
    // damp stone below the overflow
    b.at({ x: X, y: g, z: Z }, () => b.with({ s: 'lava', tint: '#54594c', rough: -0.4, collide: false, lod: 'near' }, () => { b.quad([0.25, 0.02, 0.762], [0.62, 0.02, 0.762], [0.5, 0.74, 0.766], [0.36, 0.74, 0.766]); b.quad([-0.2, -0.02, 1.2], [1.2, -0.03, 1.25], [0.66, -0.005, 0.78], [0.2, -0.005, 0.78]); }));
  } else b.at({ x: X, y: g, z: Z }, () => b.with({ s: 'earth', collide: false, lod: 'near' }, () => { b.box(1.46, 0.06, 1.12, { y: 0.09 }); }));
}
/** Masonry pillar c. 6 m high with a lead tank on top; pressure pipes run up a groove in the side (limestone scale shows where they leaked). */
function waterTower(t: Site, X: number, Z: number) {
  const { b } = t, g = road(X) - 0.3; b.at({ x: X, y: g, z: Z }, () => b.with({ ev: 'A' }, () => {
    b.with({ s: 'brick', bevel: 0.02, wobble: 0.01 }, () => { b.box(1.3, 6.2, 1.3, { taper: 0.985 }); }); b.with({ s: 'tuff', bevel: 0.03, tint: '#a59d8c' }, () => { for (let i = 0; i < 5; i++) b.box(1.34, 0.24, 1.34, { y: 0.9 + i * 1.15 }); b.box(1.5, 0.16, 1.5, { y: 6.2 }); });
    b.with({ s: 'pipe', bevel: 0.03, ev: 'B' }, () => { b.box(0.95, 0.62, 0.95, { y: 6.36 }); b.box(1.02, 0.05, 1.02, { y: 6.96 }); });
    b.with({ s: 'pipe', ev: 'B', collide: false }, () => { for (const [i, x] of [-0.28, -0.12, 0.05].entries()) b.tube([[x, 0.1, -0.69], [x + 0.01, 3, -0.685], [x, 6.3, -0.7], [x, 6.55, -0.5]], 0.036 - i * 0.006, 7); b.tube([[0.69, 0.1, 0.2], [0.69, 6.3, 0.2], [0.5, 6.55, 0.2]], 0.04, 7); });
    b.with({ s: 'wall', tint: '#cfc6b0', collide: false, lod: 'near', wobble: 0.012, seg: 0.15, bevel: 0.03 }, () => { b.box(0.34, 2.3, 0.05, { x: 0.28, y: 1.2, z: -0.66 }); });
  }));
}
