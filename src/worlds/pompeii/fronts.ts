/** Street fronts: every opening sits at its measured place and width; heights and upper storeys are reconstructed (grade C except IX.12). */
import type { Site, V3 } from './frame.ts';
import { frontN, frontS, road, walk } from './frame.ts';
import type { Opening } from '../../kit/Builder.ts';
import { roofPlane } from '../../kit/arch.ts';
import { rng } from '../../kit/noise.ts';

export const RED = '#6f3528', CREAM = '#e3dac6', PINK = '#a87b69', BLACK = '#35312e', WHITE = '#ebe4d6', OCHRE = '#d9b46a';
export interface Op { x: number; w: number; h?: number; k: 'shop' | 'door' | 'shut' | 'open' | 'blocked'; sill?: number }
export interface Lot {
  side: 'N' | 'S'; x0: number; x1: number; ops: Op[];
  /** floor level; default = pavement at the middle + a low step */ F?: number;
  /** height of the eaves above the floor */ h: number;
  /** upper floor level above the ground floor (two-storey fronts) */ up?: number;
  /** painted dado: height and colour */ dado?: [number, string]; wall?: string;
  /** upper windows: centre, width, height, sill above the floor; shutter kind */ win?: [number, number, number, number][];
  /** tiled pent roof over the shops: from, to, height above floor, projection */ pent?: [number, number, number, number];
  /** balcony: from, to, floor height, projection, front */ bal?: [number, number, number, number, 'lattice' | 'plaster' | 'boards'];
  /** depth of the roofed front range */ depth?: number; /** depth of the shop rooms */ shop?: number;
  brick?: boolean; /** house modules build their own party walls, rooms and roof */ own?: boolean; lite?: boolean; /** bare masonry patches (share of 1) */ bare?: number; seed?: number; top?: string; tile?: string;
}
export const T = 0.4; // front wall thickness
export const line = (side: 'N' | 'S') => side === 'S' ? frontS : frontN;
export const floorOf = (l: Lot) => l.F ?? walk((l.x0 + l.x1) / 2) + 0.06;
const TILES = ['#ffffff', '#efe0d2', '#e6c9b4', '#f4e4d4', '#dcbfa8', '#ffe9d6'];

/** Simple tiled slope without modelled pans: for slopes nobody gets close to. */
export function liteRoof(t: Site, e0: V3, e1: V3, r1: V3, r0: V3, tint = '#ffffff', ridges = true) {
  const { b } = t; const n = norm(e0, e1, r0); b.with({ s: 'tile', tint, bevel: 0, collide: false, wobble: 0 }, () => { roofPlane(b, { e0, e1, r1, r0, kind: 'mud', s: 'tile', deck: 0.08 }); if (!ridges) return; const W = Math.hypot(e1[0] - e0[0], e1[2] - e0[2]), k = Math.max(1, Math.round(W / 0.5)); const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = []; const ux = (e1[0] - e0[0]) / W, uz = (e1[2] - e0[2]) / W; for (let i = 0; i <= k; i++) { const s = i / k; for (const [q, h] of [[-0.085, 0.004], [0, 0.085], [0.085, 0.004]]) for (const top of [0, 1]) { const p = [0, 1, 2].map(a => top ? r0[a] + (r1[a] - r0[a]) * s : e0[a] + (e1[a] - e0[a]) * s); P.push(p[0] + ux * q + n[0] * h, p[1] + n[1] * h, p[2] + uz * q + n[2] * h); const f = q * 9; N.push(n[0] * 0.75 + ux * f, n[1] * 0.75, n[2] * 0.75 + uz * f); U.push(s * W + q, top * 4); } const o = i * 6; I.push(o, o + 2, o + 3, o, o + 3, o + 1, o + 2, o + 4, o + 5, o + 2, o + 5, o + 3); } fixWinding(P, N, I); b.raw(P, N, U, I); });
}
const norm = (a: V3, c: V3, d: V3): V3 => { const u = [0, 1, 2].map(i => c[i] - a[i]), v = [0, 1, 2].map(i => d[i] - a[i]); let n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(x => x / l) as V3; return n[1] < 0 ? n.map(x => -x) as V3 : n; };
function fixWinding(P: number[], N: number[], I: number[]) { for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3]; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; if ((uy * vz - uz * vy) * N[a] + (uz * vx - ux * vz) * N[a + 1] + (ux * vy - uy * vx) * N[a + 2] < 0) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; } }

/** Tiled pent roof on projecting beams between two points of a wall face; `o` = outward sign along Z. */
export function pentRoof(t: Site, x0: number, x1: number, z: (x: number) => number, y: number, out: number, o: number, tint = '#ffffff', seed = 3) {
  const { b } = t; const d = out * 0.42; const A: V3 = [x0, y, z(x0) + o * out], B: V3 = [x1, y, z(x1) + o * out], C: V3 = [x1, y + d, z(x1)], D: V3 = [x0, y + d, z(x0)];
  b.with({ tint, s: 'tile' }, () => roofPlane(b, { e0: o > 0 ? A : B, e1: o > 0 ? B : A, r1: o > 0 ? C : D, r0: o > 0 ? D : C, kind: 'roman', s: 'tile', deckS: 'planks', deck: 0.05, seed }));
  const n = Math.max(2, Math.round((x1 - x0) / 0.85)); b.with({ s: 'timber', tint: '#8d7660', collide: false, bevel: 0.01 }, () => { for (let i = 0; i <= n; i++) { const x = x0 + 0.08 + (x1 - x0 - 0.16) * i / n; b.beam([x, y - 0.11, z(x) + o * (out - 0.06)], [x, y + d - 0.12, z(x) - o * 0.1], 0.09, 0.11); } b.beam([x0, y - 0.03, z(x0) + o * (out - 0.16)], [x1, y - 0.03, z(x1) + o * (out - 0.16)], 0.1, 0.08); });
}

/** Front wall with painted dado, upper wall, windows, thresholds. Returns the height of the wall base below the floor. */
export function front(t: Site, l: Lot) {
  const { b } = t, F = floorOf(l), o = l.side === 'N' ? 1 : -1, f = line(l.side), e = 1e-3; const r = rng((l.seed ?? 0) + Math.round(l.x0 * 13) + 900); const [dh, dc] = l.dado ?? [1.45, RED]; const wall = l.wall ?? CREAM;
  const za = f(l.x0 + e) - o * T / 2, zb = f(l.x1 - e) - o * T / 2; const L = Math.hypot(l.x1 - l.x0, zb - za), k = L / (l.x1 - l.x0); const base = F - 0.9; // walls reach below the sloping pavement
  const ops = l.ops.slice().sort((p, q) => p.x - q.x); const H = (p: Op) => p.h ?? (p.k === 'shop' ? 2.95 : 2.7); const wb = l.lite ? 0 : 0.009;
  // dado: piers between the openings
  let x = l.x0; const seg = (a: number, c: number) => { if (c - a < 0.02) return; const z = (v: number) => za + (zb - za) * (v - l.x0) / (l.x1 - l.x0); b.with({ s: 'wall', tint: dc, wobble: wb, seg: 0.9 }, () => b.wall([a, z(a)], [c, z(c)], { h: 0.9 + dh, t: T, y: base })); if (l.brick && !l.lite) for (const q of [a + 0.26, c - 0.26]) if (c - a > 0.75 && Math.abs(q - l.x0) > 0.5 && Math.abs(q - l.x1) > 0.5) b.with({ s: 'brick', collide: false, bevel: 0.015 }, () => b.box(0.5, 0.9 + 2.85, T + 0.05, { x: q, y: base, z: z(q) })); };
  for (const p of ops) { if ((p.sill ?? 0) > 0) continue; seg(x, p.x - p.w / 2); x = p.x + p.w / 2; } seg(x, l.x1);
  // everything above the dado in one skin
  const O: Opening[] = ops.map(p => ({ at: (p.x - l.x0) * k, w: p.w * k, h: H(p) - dh - (p.sill ? 0 : 0), sill: p.sill ? p.sill - dh : 0, lintel: { s: 'timber', h: 0.24, over: 0.22, tint: '#8a735c', out: 0.03 } })); for (const [wx, ww, wh, ws] of l.win ?? []) O.push({ at: (wx - l.x0) * k, w: ww, h: wh, sill: ws - dh });
  b.with({ s: 'wall', tint: wall, wobble: wb, seg: 0.9 }, () => b.wall([l.x0, za], [l.x1, zb], { h: l.h - dh, t: T, y: F + dh, openings: O }));
  const zf = (X: number) => za + (zb - za) * (X - l.x0) / (l.x1 - l.x0) + o * T / 2; // face
  if (!l.lite) {
    // dado edge line, thresholds, shutters' grooves
    b.with({ lod: 'near', collide: false, bevel: 0.002, shadow: false }, () => { let q = l.x0; const ln = (a: number, c: number) => { if (c - a > 0.1) b.with({ s: 'matte', tint: dc === RED ? '#3a2320' : '#7c2c20' }, () => b.box(c - a, 0.03, 0.006, { x: (a + c) / 2, y: F + dh - 0.004, z: zf((a + c) / 2) + o * 0.008, ry: -Math.atan2(zb - za, l.x1 - l.x0) })); }; for (const p of ops) { if (p.sill) continue; ln(q, p.x - p.w / 2); q = p.x + p.w / 2; } ln(q, l.x1); });
    for (const p of ops) { if (p.sill) continue; const z = zf(p.x) - o * T / 2; b.with({ s: p.k === 'shop' ? 'lava' : 'tuff', tint: p.k === 'shop' ? '#a8a5a2' : '#c2b9a6', bevel: 0.03, wobble: 0.01, seg: 0.4, rough: -0.15 }, () => b.box(p.w + 0.02, 1, T + 0.14, { x: p.x, y: F - 0.985, z: z + o * 0.03 })); if (F - 0.02 - walk(p.x) > 0.2) b.with({ s: 'lava', bevel: 0.03, tint: '#a8a5a2' }, () => b.box(p.w * 0.9, 0.6, 0.34, { x: p.x, y: walk(p.x) + (F - walk(p.x)) / 2 - 0.6, z: zf(p.x) + o * 0.2 })); if (p.k === 'shop') b.with({ s: 'lava', tint: '#6c6966', lod: 'near', collide: false, bevel: 0.004 }, () => b.box(p.w - 0.75, 0.02, 0.035, { x: p.x - 0.3, y: F + 0.012, z: z + o * 0.06 })); }
    // windows: wooden frame with open shutters or a lattice
    for (const [wx, ww, wh, ws] of l.win ?? []) { const z = zf(wx); const lat = r() < 0.45; b.with({ s: 'wood', tint: '#a58b70', bevel: 0.006, collide: false }, () => { b.box(ww + 0.1, 0.06, T * 0.7, { x: wx, y: F + ws - 0.05, z: z - o * 0.12 }); b.box(ww + 0.1, 0.06, 0.1, { x: wx, y: F + ws + wh - 0.01, z: z - o * 0.03 }); if (lat) b.with({ lod: 'near' }, () => { const n = Math.round(ww / 0.11), m = Math.round(wh / 0.11); for (let i = 1; i < n; i++) b.box(0.014, wh, 0.014, { x: wx - ww / 2 + ww * i / n, y: F + ws, z: z - o * 0.1 }); for (let i = 1; i < m; i++) b.box(ww, 0.014, 0.014, { x: wx, y: F + ws + wh * i / m, z: z - o * 0.114 }); }); else for (const q of [-1, 1]) { if (r() < 0.25) continue; const a = 0.5 + r() * 1.3; b.at({ x: wx + q * ww / 2, y: F + ws, z: z + o * 0.015, ry: -q * o * (Math.PI - a) + (o < 0 ? 0 : 0) }, () => b.box(ww / 2, wh, 0.028, { x: -q * ww / 4 * 1 })); } }); }
    // plaster lost: the rubble masonry shows (kept to small repairs, most fronts were plastered)
    const A = (l.bare ?? 0.03) * L * l.h; let left = A; let guard = 0; while (left > 0.05 && guard++ < 40) { const px = l.x0 + 0.4 + r() * (l.x1 - l.x0 - 0.8), py = 0.1 + r() ** 1.5 * (l.h - 0.9), R = 0.18 + r() * 0.5; if (ops.some(p => Math.abs(px - p.x) < p.w / 2 + R && py < H(p) + R + 0.3) || (l.win ?? []).some(w => Math.abs(px - w[0]) < w[1] / 2 + R && Math.abs(py - w[3] - w[2] / 2) < w[2] / 2 + R) || px - R < l.x0 || px + R > l.x1 || py - R < 0 && false) { left -= 0.02; continue; } const n = 13, pts: [number, number][] = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283, q = R * (0.6 + r() * 0.55); pts.push([Math.cos(a) * q * 1.3, Math.sin(a) * q]); } b.with({ s: r() < 0.7 ? 'rubble' : 'brick', collide: false, bevel: 0, shadow: false }, () => b.prism(pts, 0.012, { x: px, y: F + py, z: zf(px) + (o > 0 ? -0.002 : 0.002), ry: o > 0 ? 0 : Math.PI })); left -= R * R * 2.4; }
  }
  return { F, o, zf, za, zb };
}

/** Closed shell behind a front: party walls, back wall, floors, roof. */
export function shell(t: Site, l: Lot) {
  const { b } = t, F = floorOf(l), o = l.side === 'N' ? 1 : -1, f = line(l.side), e = 1e-3; const d = l.depth ?? 8, sd = l.shop ?? 4.2, r = rng(Math.round(l.x0 * 31) + 77); const fa = f(l.x0 + e), fb = f(l.x1 - e); const back = (fa + fb) / 2 - o * d; const pitch = 0.4, rise = d / 2 * pitch; const ce = l.up ?? l.h;
  const tint = l.tile ?? TILES[Math.floor(r() * TILES.length)];
  b.with({ s: 'wall', tint: l.top ?? '#cfc3ab', wobble: 0 }, () => {
    for (const [x, z] of [[l.x0 + 0.16, fa], [l.x1 - 0.16, fb]]) { b.wall([x, z - o * T * 0.5], [x, back], { h: l.h + 0.9, t: 0.3, y: F - 0.9, ext: 0.1 }); const q: [number, number][] = [[-d / 2 + 0.05, 0], [d / 2, 0], [0, rise - 0.05]]; b.at({ x, y: F + l.h - 0.01, z: (z + back) / 2, ry: Math.PI / 2 }, () => b.prism(q, 0.3, { z: -0.15 })); }
    b.wall([l.x0, back], [l.x1, back], { h: l.h + 0.9, t: 0.32, y: F - 0.9 });
  });
  if (!l.lite) {
    b.with({ s: 'wall', tint: ['#dccfae', '#d8c9b4', '#c9a98c', '#d6bd84', '#c08a6a'][Math.floor(r() * 5)] }, () => b.wall([l.x0 + 0.3, (fa + fb) / 2 - o * sd], [l.x1 - 0.3, (fa + fb) / 2 - o * sd], { h: ce + 0.3, t: 0.28, y: F - 0.3, openings: [{ at: (l.x1 - l.x0) * (0.25 + r() * 0.4), w: 0.95, h: 2.05 }] })); // room behind
    b.with({ s: r() < 0.5 ? 'cocci' : 'earth' }, () => b.box(l.x1 - l.x0 - 0.3, 0.3, Math.abs(fa - back), { x: (l.x0 + l.x1) / 2, y: F - 0.3, z: (fa + back) / 2 - o * 0.2 }));
    // dividing walls between neighbouring shops
    const sh = l.ops.filter(p => !p.sill).sort((p, q) => p.x - q.x); b.with({ s: 'wall', tint: '#d3c4a8' }, () => { for (let i = 0; i + 1 < sh.length; i++) { const x = (sh[i].x + sh[i].w / 2 + sh[i + 1].x - sh[i + 1].w / 2) / 2; b.wall([x, f(x) - o * T], [x, (fa + fb) / 2 - o * sd], { h: ce, t: 0.24, y: F }); } });
    if (l.up) { b.with({ s: 'planks', tint: '#b79d80' }, () => b.box(l.x1 - l.x0 - 0.5, 0.06, d - 0.5, { x: (l.x0 + l.x1) / 2, y: F + l.up, z: (fa + back) / 2 - o * 0.1 })); b.with({ s: 'timber', lod: 'near', collide: false, tint: '#9a8269', shadow: false }, () => { const n = Math.round((l.x1 - l.x0) / 0.62); for (let i = 1; i < n; i++) { const x = l.x0 + (l.x1 - l.x0) * i / n; b.beam([x, F + l.up - 0.09, f(x) - o * 0.3], [x, F + l.up - 0.09, f(x) - o * sd], 0.12, 0.17); } }); }
  }
  // roof: modelled tiles on the street slope, lighter ones behind
  const ov = 0.55, y = F + l.h, E0: V3 = [l.x0 - 0.04, y - ov * pitch, fa + o * ov], E1: V3 = [l.x1 + 0.04, y - ov * pitch, fb + o * ov], R0: V3 = [l.x0 - 0.04, y + rise, (fa + back) / 2], R1: V3 = [l.x1 + 0.04, y + rise, (fb + back) / 2], B0: V3 = [l.x0 - 0.04, y - 0.35 * pitch, back - o * 0.35], B1: V3 = [l.x1 + 0.04, y - 0.35 * pitch, back - o * 0.35];
  if (l.lite) liteRoof(t, E0, E1, R1, R0, tint); else b.with({ s: 'tile', tint }, () => roofPlane(b, { e0: E0, e1: E1, r1: R1, r0: R0, kind: 'roman', s: 'tile', deckS: 'planks', seed: Math.round(l.x0) + 200 }));
  liteRoof(t, B1, B0, R0, R1, tint); b.with({ s: 'tile', tint, collide: false, bevel: 0 }, () => b.tube([[R0[0], R0[1] + 0.03, R0[2]], [R1[0], R1[1] + 0.03, R1[2]]], 0.12, 7));
  if (!l.lite) b.with({ s: 'timber', tint: '#8d7660', lod: 'near', collide: false }, () => { const n = Math.round((l.x1 - l.x0) / 0.6); for (let i = 0; i <= n; i++) { const x = l.x0 + 0.1 + (l.x1 - l.x0 - 0.2) * i / n, z = f(x); b.beam([x, y - ov * pitch - 0.1, z + o * (ov - 0.07)], [x, y - 0.1, z - o * 0.02], 0.08, 0.1); } });
}

/** Projecting upper gallery on cantilevered beams. */
export function balcony(t: Site, l: Lot) {
  const { b } = t, F = floorOf(l), o = l.side === 'N' ? 1 : -1, f = line(l.side); const [x0, x1, y, out, kind] = l.bal; const Y = F + y; const z = (x: number) => f(x);
  b.with({ s: 'timber', tint: '#8b745d', bevel: 0.012 }, () => { const n = Math.round((x1 - x0) / 0.8); for (let i = 0; i <= n; i++) { const x = x0 + 0.08 + (x1 - x0 - 0.16) * i / n; b.beam([x, Y - 0.16, z(x) - o * 0.35], [x, Y - 0.16, z(x) + o * out], 0.14, 0.18); } });
  const dir = Math.atan2(z(x1) - z(x0), x1 - x0), mx = (x0 + x1) / 2, L = Math.hypot(x1 - x0, z(x1) - z(x0)); b.at({ x: mx, y: Y, z: z(mx), ry: -dir }, () => {
    b.with({ s: 'planks', tint: '#a58c72' }, () => b.box(L, 0.06, out, { y: -0.07, z: o * out / 2 })); const zo = o * (out - 0.06);
    if (kind === 'plaster') b.with({ s: 'wall', tint: l.wall ?? CREAM, wobble: 0.01, seg: 0.6 }, () => { b.box(L, 1.0, 0.12, { z: zo, y: -0.1 }); for (const q of [-1, 1]) b.box(0.12, 1.0, out, { x: q * (L / 2 - 0.06), y: -0.1, z: o * out / 2 }); });
    else if (kind === 'boards') b.with({ s: 'planks', tint: '#94785c', bevel: 0.006 }, () => { const n = Math.round(L / 0.22); for (let i = 0; i < n; i++) b.box(L / n - 0.008, 0.98, 0.025, { x: -L / 2 + L * (i + 0.5) / n, y: -0.06, z: zo, rnd: true }); for (const q of [-1, 1]) b.box(0.03, 0.95, out, { x: q * L / 2, y: -0.05, z: o * out / 2 }); });
    else b.with({ s: 'wood', tint: '#a08467', bevel: 0.006, collide: false }, () => { b.blocker(L, 1, 0.08, { z: zo }); const n = Math.round(L / 0.16); b.with({ lod: 'near' }, () => { for (let i = 0; i < n; i++) { const a = -L / 2 + L * i / n, c = -L / 2 + L * (i + 1) / n; b.beam([a, 0.06, zo], [c, 0.86, zo], 0.016, 0.022); b.beam([a, 0.86, zo + 0.018], [c, 0.06, zo + 0.018], 0.016, 0.022); } }); b.with({ lod: 'far' }, () => b.box(L, 0.8, 0.03, { y: 0.05, z: zo })); });
    b.with({ s: 'timber', tint: '#8b745d', bevel: 0.01 }, () => { if (kind !== 'plaster') { b.box(L + 0.05, 0.08, 0.1, { y: 0.9, z: zo }); } const m = Math.max(1, Math.round(L / 1.9)), ph = l.h - y - 0.1; for (let i = 0; i <= m; i++) b.box(0.11, Math.max(1, ph + 0.05), 0.11, { x: -L / 2 + 0.06 + (L - 0.12) * i / m, y: 0, z: zo }); b.box(L + 0.1, 0.14, 0.13, { y: ph, z: zo }); });
  });
}
/** everything for an ordinary plot */
export function plot(t: Site, l: Lot) { const k = front(t, l); if (!l.own) shell(t, l); if (l.pent) pentRoof(t, l.pent[0], l.pent[1], k.zf, k.F + l.pent[2], l.pent[3], k.o, '#ffffff', Math.round(l.x0)); if (l.bal) balcony(t, l); return k; }
export { road };
