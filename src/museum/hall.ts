/** Great hall: arcades on two levels, twin stairs and bridge, glazed vault, entrance, aisles, forecourt. */
import type { Ctx, V3 } from './ctx.ts';
import { DOORWAYS } from './ctx.ts';
import { HALL as H, BAYS } from './plan.ts';
import { column } from '../kit/arch.ts';

const R = (H.x ** 2 + (H.crown - H.spring) ** 2) / (2 * (H.crown - H.spring)), YC = H.crown - R; // vault circle
const arc = (x: number, r = R) => YC + Math.sqrt(r * r - x * x);
const GLASS_X = 6.2;
const wallNS = (c: Ctx, x: number, t: number, y: number, h: number, ops: { z: number; w: number; h: number; sill?: number; arch?: boolean }[]) => c.b.wall([x, H.south], [x, H.north], { h, t, y, openings: ops.map(o => ({ at: H.south - o.z, w: o.w, h: o.h, sill: o.sill, arch: o.arch })) });
/** west-aisle stairwell to the lower floor */
const WELL = { x0: -15.2, x1: -12.2, z0: 5.8, z1: 16 };

export function buildHall(c: Ctx) {
  const b = c.b; const stairBays = [5, 6];
  for (const sd of [-1, 1]) {
    b.with({ s: 'stone' }, () => {
      wallNS(c, sd * (H.x + 0.5), 1, 0, 6, BAYS.map((z, i) => ({ z: i === 7 ? -22.2 : z, w: i === 7 ? 2.4 : 3.9, h: i === 7 ? 2.9 : 3.2, arch: true, i })).filter(o => !stairBays.includes(o.i)));
      wallNS(c, sd * (H.x + 0.5), 1, 6, 6.5, BAYS.map(z => ({ z, w: 3.9, h: 3.2, sill: 0.5, arch: true })));
      // outer walls of the aisles
      for (const y of [0, 6]) wallNS(c, sd * (H.aisle + 0.04), 0.08, y, y ? 6 : 6, DOORWAYS.filter(d => d.axis === 'x' && (Math.abs(d.c0 - sd * H.aisle) < 0.02 || Math.abs(d.c1 - sd * H.aisle) < 0.02) && (d.y > 5) === (y > 0)).map(d => ({ z: d.at, w: d.w + 0.2, h: d.h + 0.1 + (d.sill ? 0.1 : 0), sill: d.y - y + (d.sill ? d.sill - 0.1 : 0) })));
    });
    // piers, mouldings
    b.with({ s: 'smooth', bevel: 0.015 }, () => { for (let i = 0; i <= 8; i++) { const z = H.south - H.bay * i + (i === 0 ? -0.45 : i === 8 ? 0.45 : 0); const x = sd * (H.x - 0.14); b.box(0.28, 11.5, 0.9, { x, y: 0.5, z }); b.box(0.4, 0.5, 1.06, { x: sd * (H.x - 0.2), z }); b.box(0.38, 0.1, 1.02, { x: sd * (H.x - 0.19), y: 11.5, z }); b.box(0.46, 0.16, 1.12, { x: sd * (H.x - 0.23), y: 11.62, z }); } });
    const path: [number, number][] = sd < 0 ? [[-H.x, H.north], [-H.x, H.south]] : [[H.x, H.south], [H.x, H.north]];
    b.with({ s: 'smooth' }, () => { c.mould(path, 5.72, [[0, 0], [0.06, 0], [0.06, 0.1], [0.12, 0.18], [0.3, 0.24], [0.3, 0.42], [0.34, 0.46], [0.34, 0.54], [0, 0.6]]); c.mould(path, 11.9, [[0, 0], [0.08, 0], [0.08, 0.14], [0.2, 0.28], [0.46, 0.36], [0.46, 0.52], [0.54, 0.56], [0.54, 0.66], [0, 0.72]]); });
    // aisle ceilings and the upper walkway floor
    const x0 = Math.min(sd * 12, sd * H.aisle), x1 = Math.max(sd * 12, sd * H.aisle);
    b.with({ s: 'paint', tint: '#cfc7b6' }, () => { b.quad([x0, 6, H.north], [x1, 6, H.north], [x1, 6, H.south], [x0, 6, H.south]); b.quad([x0, 12, H.north], [x1, 12, H.north], [x1, 12, H.south], [x0, 12, H.south]); }); b.with({ s: 'flag' }, () => b.quad([Math.min(sd * H.x, sd * H.aisle), H.up, H.south], [Math.max(sd * H.x, sd * H.aisle), H.up, H.south], [Math.max(sd * H.x, sd * H.aisle), H.up, H.north], [Math.min(sd * H.x, sd * H.aisle), H.up, H.north]));
    b.with({ s: 'smooth', bevel: 0.01 }, () => { for (let i = 0; i <= 8; i++) for (const y of [5.66, 11.66]) b.box(H.aisle - 12, 0.34, 0.7, { x: sd * (H.aisle + 12) / 2, y, z: H.south - H.bay * i + (i === 0 ? -0.35 : i === 8 ? 0.35 : 0) }); });
    for (let i = 0; i < 8; i++) { if (i !== 7) c.rail([sd * 11.5, H.up, BAYS[i] + 1.95], [sd * 11.5, H.up, BAYS[i] - 1.95]); for (const y of [5.99, 11.99]) disc(c, [sd * 13.75, y, BAYS[i]], 0.26, 5); }
    b.with({ s: 'flag' }, () => { for (const zz of [H.north + 0.04, H.south - 0.04]) void zz; }); b.with({ s: 'stone' }, () => { for (const z of [H.north - 0.04, H.south + 0.04]) for (const y of [0, 6]) b.wall([x0, z], [x1, z], { h: 6, t: 0.08, y }); });
  }
  floors(c); stairs(c); ends(c); vault(c); entrance(c); furniture(c);
}

/** recessed ceiling light */
export function disc(c: Ctx, p: V3, r: number, e: number, col = '#ffe9cc') { const b = c.b; b.at({ x: p[0], y: p[1], z: p[2] }, () => { b.with({ s: 'bronze', collide: false, shadow: false }, () => b.lathe([[r + 0.05, -0.001], [r + 0.05, -0.03], [r, -0.03], [r, -0.005]].reverse() as [number, number][], 20)); b.with({ s: 'glow', tint: col, collide: false, shadow: false }, () => b.lathe([[r, -0.008], [0, -0.008]], 20)); }); c.area([p[0], p[1] - 0.05, p[2]], [0, -1, 0], r * 1.7, r * 1.7, e * 6, col); }

function floors(c: Ctx) {
  const b = c.b; const F = (s: string, x0: number, z0: number, x1: number, z1: number, y = 0) => b.with({ s }, () => b.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]));
  // hall: pale field, dark bands on the bay lines
  const bw = 0.55; const zs = Array.from({ length: 9 }, (_, i) => H.south - H.bay * i); F('flagD', -H.x, H.north, -H.x + 1.2, H.south); F('flagD', H.x - 1.2, H.north, H.x, H.south); for (let i = 0; i < 9; i++) F('flagD', -H.x + 1.2, Math.max(H.north, zs[i] - bw / 2), H.x - 1.2, Math.min(H.south, zs[i] + bw / 2)); for (let i = 0; i < 8; i++) for (const [x0, x1] of [[-H.x + 1.2, -4.4], [-3.85, 3.85], [4.4, H.x - 1.2]]) F('flag', x0, zs[i + 1] + bw / 2, x1, zs[i] - bw / 2); for (const x of [-4.125, 4.125]) for (let i = 0; i < 8; i++) F('flagD', x - 0.275, zs[i + 1] + bw / 2, x + 0.275, zs[i] - bw / 2);
  F('flag', H.x, H.north, H.aisle, H.south); const W = WELL; F('flag', -H.aisle, W.z1, -H.x, H.south); F('flag', -H.aisle, H.north, -H.x, W.z0); F('flag', W.x1, W.z0, -H.x, W.z1); F('flag', -H.aisle, W.z0, W.x0, W.z1);
}
function stairs(c: Ctx) {
  const b = c.b; const n = 40, tr = 0.32, z0 = -7.9, rise = H.up / n;
  for (const sd of [-1, 1]) { const x0 = 7.6, x1 = H.x, xm = sd * (x0 + x1) / 2;
    b.with({ s: 'flag', bevel: 0.012 }, () => { for (let i = 0; i < n; i++) b.box(x1 - x0, rise * (i + 1), tr, { x: xm, z: z0 - tr * (i + 0.5), skip: 'y- z-' }); }); const ze = z0 - n * tr; const k = H.up / (n * tr);
    b.with({ s: 'smooth', bevel: 0.01, collide: false }, () => b.prism([[0, 0], [0.5, 0], [n * tr + 0.02, H.up - 0.5], [n * tr + 0.02, H.up], [0, rise + 0.05]], 0.14, { x: sd > 0 ? x0 - 0.14 : -x0, z: z0 + 0.0, ry: Math.PI / 2 })); void k;
    c.rail([sd * (x0 - 0.02), rise, z0 - 0.1], [sd * (x0 - 0.02), H.up, ze]); b.with({ s: 'bronze', shadow: false, collide: false }, () => { b.beam([sd * (x1 - 0.36), rise + 0.95, z0], [sd * (x1 - 0.36), H.up + 0.95, ze], 0.05, 0.05, { rnd: false }); });
    b.with({ s: 'smooth' }, () => { b.box(0.5, 1.25, 0.5, { x: sd * (x0 - 0.02), z: z0 + 0.25 }); b.sphere(0.26, { x: sd * (x0 - 0.02), y: 1.5, z: z0 + 0.25 }); }); }
  // bridge
  const z1 = z0 - n * tr; b.with({ s: 'flag', bevel: 0 }, () => b.quad([-H.x, H.up, z1], [H.x, H.up, z1], [H.x, H.up, H.north], [-H.x, H.up, H.north])); b.with({ s: 'smooth', bevel: 0.02 }, () => { b.box(H.x * 2, 0.5, 0.3, { y: 6, z: z1 - 0.15 }); for (const x of [-4.6, 4.6]) b.at({ x, z: z1 - 0.55 }, () => column(b, { h: 5.95, d: 0.72, order: 'tuscan', base: true })); b.box(H.x * 2, 0.12, 0.42, { y: 6.38, z: z1 - 0.12 }); }); b.with({ s: 'paint', tint: '#cfc7b6' }, () => b.quad([-H.x, 6, H.north], [H.x, 6, H.north], [H.x, 6, z1], [-H.x, 6, z1]));
  c.rail([-7.6, H.up, z1 - 0.06], [7.6, H.up, z1 - 0.06]); for (const x of [-7.4, -2.3, 2.3, 7.4]) disc(c, [x, 5.99, -22.3], 0.22, 5);
  // stairwell down to the temporary exhibition
  const W = WELL, m = 34, r2 = 5.5 / m, t2 = (W.z1 - W.z0) / m; b.with({ s: 'concF', bevel: 0.01 }, () => { for (let i = 0; i < m; i++) b.box(W.x1 - W.x0, 0.36, t2 + 0.03, { x: (W.x0 + W.x1) / 2, y: -r2 * (i + 1) - 0.36, z: W.z1 - t2 * (i + 0.5), skip: 'y-' }); });
  b.with({ s: 'concS', bevel: 0 }, () => { b.wall([W.x0 - 0.04, W.z1 + 0.1], [W.x0 - 0.04, 5.5], { h: 5.5, t: 0.08, y: -5.5 }); b.wall([W.x1 + 0.04, W.z1 + 0.1], [W.x1 + 0.04, 5.5], { h: 5.5, t: 0.08, y: -5.5 }); b.quad([W.x0, -5.5, W.z1], [W.x1, -5.5, W.z1], [W.x1, 0, W.z1], [W.x0, 0, W.z1]); b.quad([W.x0, -5.5, 6.1], [W.x1, -5.5, 6.1], [W.x1, -5.5, 5.5], [W.x0, -5.5, 5.5]); b.quad([W.x0, 0, W.z0], [W.x1, 0, W.z0], [W.x1, 0, 5.4], [W.x0, 0, 5.4]); });
  b.with({ s: 'concS', bevel: 0.01 }, () => { b.box(W.x1 - W.x0, 0.9, 0.3, { x: (W.x0 + W.x1) / 2, y: -0.9, z: W.z0 - 0.14 }); }); b.with({ s: 'bronze', collide: false, shadow: false }, () => { for (const x of [W.x0 + 0.1, W.x1 - 0.1]) b.beam([x, 0.95 - r2, W.z1], [x, 0.95 - 5.5, W.z0], 0.045, 0.045, { rnd: false }); });
  c.rail([W.x1 + 0.1, 0, W.z1], [W.x1 + 0.1, 0, W.z0]); c.rail([W.x0 - 0.2, 0, W.z0 - 0.05], [W.x1 + 0.1, 0, W.z0 - 0.05]); for (const z of [14.5, 11.3, 8.1]) { const y = -(W.z1 - z) / (W.z1 - W.z0) * 5.5 + 2.1; b.with({ s: 'glow', tint: '#ffdcae', shadow: false, collide: false }, () => b.box(0.03, 0.06, 1.1, { x: W.x0 + 0.02, y, z })); c.area([W.x0 + 0.08, y, z], [1, -0.5, 0], 1.1, 0.1, 9, '#ffdcae'); }
}
function ends(c: Ctx) {
  const b = c.b; const seg = (r = R, x1 = H.x) => Array.from({ length: 25 }, (_, i) => { const x = x1 - 2 * x1 * i / 24; return [x, arc(x, r)] as [number, number]; });
  b.with({ s: 'stone' }, () => {
    b.wall([-H.x, H.north - 0.5], [H.x, H.north - 0.5], { h: 6, t: 1, openings: [{ at: H.x, w: 7, h: 5.4 }] }); b.wall([-H.x, H.north - 0.5], [H.x, H.north - 0.5], { h: 6.5, t: 1, y: 6, openings: [{ at: H.x, w: 6, h: 2.5, sill: 0.5, arch: true }] });
    b.prism([[-H.x, H.spring], [H.x, H.spring], ...seg()], 0.3, { z: H.north - 0.3 }); b.wall([-H.x, H.south + 0.5], [H.x, H.south + 0.5], { h: 12.5, t: 1, openings: [{ at: H.x, w: 14, h: 11.1 }] });
    const k = 0.72, hole = Array.from({ length: 21 }, (_, i) => { const x = H.x * k - 2 * H.x * k * i / 20; return [x, H.spring + 0.55 + (arc(x / k) - H.spring) * k] as [number, number]; }); b.prism([[-H.x, H.spring], [H.x, H.spring], ...seg()], 0.5, { z: H.south, holes: [[...hole]] });
    b.with({ s: 'bronzeD', shadow: false, collide: false }, () => { for (let i = -3; i <= 3; i++) { const x = i * 2; b.box(0.08, arc(x / k) * k + H.spring * (1 - k) + 0.55 - H.spring - 0.5, 0.12, { x, y: H.spring + 0.55, z: H.south + 0.25 }); } b.tube(hole.map(p => [p[0], p[1], H.south + 0.25] as V3), 0.06, 6); b.tube([[-H.x * k, H.spring + 0.55, H.south + 0.25], [H.x * k, H.spring + 0.55, H.south + 0.25]], 0.06, 6); });
  });
  b.with({ s: 'smooth' }, () => { c.mould([[H.x, H.north], [-H.x, H.north]], 11.9, [[0, 0], [0.08, 0], [0.08, 0.14], [0.2, 0.28], [0.46, 0.36], [0.46, 0.52], [0.54, 0.56], [0.54, 0.66], [0, 0.72]]); c.mould([[-H.x, H.south], [H.x, H.south]], 11.9, [[0, 0], [0.08, 0], [0.08, 0.14], [0.2, 0.28], [0.46, 0.36], [0.46, 0.52], [0.54, 0.56], [0.54, 0.66], [0, 0.72]]); });
  c.rail([-3, H.up, H.north - 1.6], [3, H.up, H.north - 1.6]);
}
function vault(c: Ctx) {
  const b = c.b; const A = (x: number) => Math.asin(x / R); const a0 = A(GLASS_X), a1 = A(H.x);
  // solid haunches, one coffer row per bay
  for (const sd of [-1, 1]) { for (let i = 0; i < 8; i++) { const zA = H.south - H.bay * i - 0.35, zB = zA - H.bay + 0.7; const rows = 2; for (let j = 0; j < rows; j++) { const t0 = a0 + (a1 - a0) * j / rows, t1 = a0 + (a1 - a0) * (j + 1) / rows; const P = (t: number, z: number, r = R): V3 => [sd * Math.sin(t) * r, YC + Math.cos(t) * r, z]; b.with({ s: 'smooth', bevel: 0 }, () => coffer(c, [P(t0, zA), P(t0, zB), P(t1, zB), P(t1, zA)], [P(t0, zA, R + 0.34), P(t0, zB, R + 0.34), P(t1, zB, R + 0.34), P(t1, zA, R + 0.34)], 0.12, sd < 0)); } } }
  // stone ribs
  b.with({ s: 'smooth', bevel: 0 }, () => { for (let i = 0; i <= 8; i++) { const z = H.south - H.bay * i + (i === 0 ? -0.35 : i === 8 ? 0.35 : 0); const n = 26, P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = []; const r1 = R - 0.42; for (let k = 0; k <= n; k++) { const t = -a1 + 2 * a1 * k / n, s = Math.sin(t), q = Math.cos(t); const v = (r: number, dz: number, nn: V3, u: number) => { P.push(s * r, YC + q * r, z + dz); N.push(...nn); U.push(u, t * R); }; v(r1, -0.35, [-s, -q, 0], 0); v(r1, 0.35, [-s, -q, 0], 0.7); v(r1, 0.35, [0, 0, 1], 0); v(R + 0.1, 0.35, [0, 0, 1], 0.5); v(r1, -0.35, [0, 0, -1], 0); v(R + 0.1, -0.35, [0, 0, -1], 0.5); if (k) { const m = k * 6, p = m - 6; I.push(p, m, m + 1, p, m + 1, p + 1, p + 2, m + 2, m + 3, p + 2, m + 3, p + 3, p + 4, p + 5, m + 5, p + 4, m + 5, m + 4); } } b.raw(P, N, U, I, { collide: false }); } });
  // glazing bars
  b.with({ s: 'bronzeD', shadow: false, collide: false, bevel: 0 }, () => { for (let k = 0; k <= 8; k++) { const t = -a0 + 2 * a0 * k / 8, r = R + 0.1; const big = k === 0 || k === 8; b.box(big ? 0.3 : 0.07, big ? 0.3 : 0.16, H.south - H.north, { x: Math.sin(t) * r, y: YC + Math.cos(t) * r - 0.08, z: (H.south + H.north) / 2, rz: -t }); } for (let i = 0; i < 8; i++) for (let j = 1; j < 5; j++) { const z = H.south - H.bay * (i + j / 5); b.tube(Array.from({ length: 9 }, (_, k) => { const t = -a0 + 2 * a0 * k / 8; return [Math.sin(t) * (R + 0.08), YC + Math.cos(t) * (R + 0.08), z] as V3; }), 0.028, 4, { caps: false }); } });
}
/** recessed panel: `f` = corners of the face, `k` = the same corners pushed back */
export function coffer(c: Ctx, f: V3[], k: V3[], inset: number, flip: boolean, glow?: string) {
  const mid = [0, 1, 2].map(i => (f[0][i] + f[1][i] + f[2][i] + f[3][i]) / 4); const L = (a: V3, b: V3, t: number): V3 => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t) as V3; const e = Math.hypot(f[1][0] - f[0][0], f[1][1] - f[0][1], f[1][2] - f[0][2]), g = Math.hypot(f[3][0] - f[0][0], f[3][1] - f[0][1], f[3][2] - f[0][2]); const iu = inset * Math.min(e, g) / e, iv = inset * Math.min(e, g) / g; const at = (q: V3[], u: number, v: number) => L(L(q[0], q[1], u), L(q[3], q[2], u), v); const I = [at(f, iu, iv), at(f, 1 - iu, iv), at(f, 1 - iu, 1 - iv), at(f, iu, 1 - iv)], J = [at(k, iu * 1.35, iv * 1.35), at(k, 1 - iu * 1.35, iv * 1.35), at(k, 1 - iu * 1.35, 1 - iv * 1.35), at(k, iu * 1.35, 1 - iv * 1.35)]; void mid;
  const Q = (a: V3, b: V3, cc: V3, d: V3) => flip ? c.b.quad(a, d, cc, b) : c.b.quad(a, b, cc, d); c.b.with({ collide: false }, () => { for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; Q(f[i], f[n], I[n], I[i]); Q(I[i], I[n], J[n], J[i]); } glow ? c.b.with({ s: 'glow', tint: glow }, () => Q(J[0], J[1], J[2], J[3])) : Q(J[0], J[1], J[2], J[3]); });
}
function entrance(c: Ctx) {
  const b = c.b, z = H.south + 0.55; b.with({ s: 'bronzeD', shadow: false, collide: false, bevel: 0.008 }, () => { for (let i = 0; i <= 7; i++) b.box(0.1, 11.1, 0.18, { x: -7 + i * 2, z }); for (const y of [2.75, 5.5, 8.3, 11.0]) b.box(14, 0.1, 0.16, { y, z }); b.box(14, 0.14, 0.18, { z }); for (const x of [-1, 1]) for (const q of [-0.97, 0.97]) b.box(0.07, 2.7, 0.07, { x: x + q, z: z - 0.05 }); b.box(4.3, 0.28, 1.5, { y: 2.75, z: z - 0.5 }); for (const x of [-0.14, 0.14, -1.86, 1.86]) void x; }); b.with({ s: 'brass', shadow: false, collide: false }, () => { for (const x of [-0.16, 0.16]) b.tube([[x, 0.8, z - 0.1], [x, 0.8, z - 0.16], [x, 1.9, z - 0.16], [x, 1.9, z - 0.1]], 0.016, 6); });
  c.pane([-7, 0, z], [7, 0, z], [7, 11.1, z], [-7, 11.1, z]); b.blocker(14, 11, 0.2, { z });
  b.with({ s: 'wool', tint: '#77716a', bevel: 0 }, () => b.quad([-3.6, 0.012, 19.7], [3.6, 0.012, 19.7], [3.6, 0.012, 16.6], [-3.6, 0.012, 16.6]));
  // forecourt seen through the glass
  b.with({ s: 'paving', bevel: 0, shadow: false }, () => { const z0 = H.south + 1, dz = (60 - z0) / 13; for (let i = 0; i < 20; i++) for (let j = 0; j < 13; j++) { const x = -40 + i * 4, z = z0 + j * dz; b.quad([x, -0.06, z + dz], [x + 4, -0.06, z + dz], [x + 4, -0.06, z], [x, -0.06, z]); } }); b.with({ s: 'lawn', bevel: 0, shadow: false }, () => { for (const sd of [-1, 1]) b.quad([sd < 0 ? -40 : 9, 0.0, 58], [sd < 0 ? -9 : 40, 0.0, 58], [sd < 0 ? -9 : 40, 0.0, 26], [sd < 0 ? -40 : 9, 0.0, 26]); b.quad([-140, -0.1, 200], [140, -0.1, 200], [140, -0.1, 60], [-140, -0.1, 60]); });
  b.with({ s: 'smooth', collide: false }, () => { for (const sd of [-1, 1]) { b.box(0.4, 0.45, 32, { x: sd * 8.8, z: 42 }); } for (let i = 0; i < 6; i++) b.box(0.5, 0.45, 1.8, { x: i % 2 ? 6.6 : -6.6, z: 28 + i * 5 }); });
}
function furniture(c: Ctx) {
  const b = c.b;
  // mammoth platform
  b.with({ s: 'flagD', bevel: 0.03 }, () => b.slab(Array.from({ length: 40 }, (_, i) => { const a = i / 40 * Math.PI * 2, k = 3.2; const q = Math.pow(Math.abs(Math.cos(a)), 2 / k) * Math.sign(Math.cos(a)), w = Math.pow(Math.abs(Math.sin(a)), 2 / k) * Math.sign(Math.sin(a)); return [q * 2.5, 3 - w * 3.7] as [number, number]; }), 0.34)); 
  for (const [x, z, ry] of [[-5.9, 9, 0], [5.9, 9, 0], [-5.9, -3, 0], [5.9, -3, 0]] as V3[]) bench(c, x, z, ry + Math.PI / 2, 2.6);
  // information desk
  b.at({ x: 7.4, z: 15.6, ry: Math.PI * 0.75 }, () => { const a0 = Math.PI * 1.1, a1 = Math.PI * 1.9; b.with({ s: 'oakD', bevel: 0.01 }, () => b.lathe([[1.78, 0.1], [1.78, 1.02]], 24, { a0, a1, collide: false })); b.with({ s: 'flagD' }, () => { b.lathe([[1.2, 1.02], [1.86, 1.02], [1.86, 1.07], [1.2, 1.07]], 24, { a0, a1, collide: false }); b.lathe([[1.7, 0], [1.7, 0.1]], 24, { a0, a1, collide: false }); }); b.with({ s: 'oakD' }, () => b.lathe([[1.22, 1.02], [1.22, 0.1]], 24, { a0, a1, collide: false })); for (let i = 0; i < 7; i++) { const a = a0 + (a1 - a0) * (i + 0.5) / 7; b.blocker(0.7, 1.1, 0.8, { x: Math.cos(a) * 1.5, z: -Math.sin(a) * 1.5, ry: a + Math.PI / 2 }); } b.with({ s: 'blackm', shadow: false, collide: false }, () => { b.box(0.5, 0.32, 0.03, { x: -0.5, y: 1.2, z: 1.28, rx: -0.15 }); b.box(0.06, 0.16, 0.1, { x: -0.5, y: 1.07, z: 1.3 }); }); b.with({ s: 'paper', shadow: false, collide: false }, () => { for (let i = 0; i < 3; i++) b.box(0.15, 0.05 + i * 0.02, 0.21, { x: 0.3 + i * 0.22, y: 1.07, z: 1.45, ry: 0.1 * i }); }); });
  // security gates and barrier
  b.with({ s: 'steel', bevel: 0.01 }, () => { for (const x of [-2.9, -1.3, 1.3, 2.9]) { b.box(0.07, 1.45, 0.5, { x, z: 15.4 }); } }); for (const [x, z] of [[-2.1, 15.4], [2.1, 15.4]]) void [x, z];
  stanchions(c, [[-7, 15.4], [-5, 15.4], [-3.2, 15.4]]); stanchions(c, [[3.2, 15.4], [4.6, 15.4]]);
  for (const sd of [-1, 1]) for (const z of [18.9, -18.5]) camera(c, [sd * 10.5, 5.2, z], sd * -2.4); bin(c, -9.6, 18.8); extinguisher(c, 11.0, 18.9, -Math.PI / 2);
  // planters beside the stairs
  for (const sd of [-1, 1]) for (const z of [-6.2]) b.with({ s: 'smooth' }, () => b.cyl(0.55, 0.7, 0.7, 20, { x: sd * 9.6, z }));
  for (const sd of [-1, 1]) for (const i of [0, 1, 2, 3, 4]) sconce(c, sd * (H.x - 0.3), 3.3, H.south - H.bay * (i + 1), -sd * Math.PI / 2);
}
export function bench(c: Ctx, x: number, z: number, ry: number, L = 2.2, y = 0) { const b = c.b; b.at({ x, y, z, ry }, () => { b.with({ s: 'leatherB', bevel: 0.035, shadow: false }, () => { const n = Math.round(L / 0.55); for (let i = 0; i < n; i++) b.box(L / n - 0.012, 0.1, 0.5, { x: -L / 2 + L * (i + 0.5) / n, y: 0.35 }); }); b.with({ s: 'oakD', shadow: false, bevel: 0.006 }, () => b.box(L + 0.06, 0.05, 0.56, { y: 0.3 })); b.with({ s: 'bronzeD', shadow: false, bevel: 0.004 }, () => { for (const q of [-1, 1]) { b.box(0.05, 0.3, 0.44, { x: q * (L / 2 - 0.25) }); } }); }); }
export function stanchions(c: Ctx, p: [number, number][], y = 0) { const b = c.b; b.with({ s: 'brass', shadow: false }, () => { for (const [x, z] of p) b.at({ x, y, z }, () => { b.lathe([[0.15, 0], [0.15, 0.015], [0.12, 0.03], [0.022, 0.05], [0.022, 0.9], [0.035, 0.91], [0.035, 0.97], [0, 0.99]], 14, { collide: false }); }); }); b.with({ s: 'velvet', shadow: false, collide: false }, () => { for (let i = 0; i + 1 < p.length; i++) { const a = p[i], q = p[i + 1]; b.tube(Array.from({ length: 11 }, (_, k) => { const t = k / 10; return [a[0] + (q[0] - a[0]) * t, y + 0.88 - 0.2 * 4 * t * (1 - t), a[1] + (q[1] - a[1]) * t] as V3; }), 0.02, 7); b.blocker(Math.hypot(q[0] - a[0], q[1] - a[1]), 1, 0.08, { x: (a[0] + q[0]) / 2, y, z: (a[1] + q[1]) / 2, ry: -Math.atan2(q[1] - a[1], q[0] - a[0]) }); } }); }
export function camera(c: Ctx, p: V3, ry: number) { const b = c.b; b.at({ x: p[0], y: p[1], z: p[2], ry }, () => { b.with({ s: 'paintS', tint: '#e5e3dc', shadow: false, collide: false, bevel: 0.01 }, () => { b.box(0.05, 0.05, 0.2, { z: -0.12, y: 0.05 }); b.box(0.08, 0.08, 0.2, { y: 0, z: 0.05, rx: 0.35 }); }); b.with({ s: 'blackm', shadow: false, collide: false }, () => b.cyl(0.028, 0.028, 0.01, 12, { y: 0.01, z: 0.15, rx: Math.PI / 2 + 0.35 })); }); }
export function dome(c: Ctx, x: number, y: number, z: number) { const b = c.b; b.with({ s: 'paintS', tint: '#e5e3dc', shadow: false, collide: false }, () => b.cyl(0.08, 0.075, 0.03, 16, { x, y: y - 0.03, z })); b.with({ s: 'blackm', shadow: false, collide: false }, () => b.sphere(0.055, { x, y: y - 0.03, z, seg: 6 })); }
function bin(c: Ctx, x: number, z: number) { c.b.with({ s: 'steel', shadow: false }, () => c.b.at({ x, z }, () => c.b.lathe([[0.19, 0], [0.19, 0.72], [0.15, 0.74], [0.14, 0.6]], 18))); }
export function extinguisher(c: Ctx, x: number, z: number, ry: number, y = 0) { const b = c.b; b.at({ x, y, z, ry }, () => { b.with({ s: 'paintS', tint: '#a3211d', shadow: false, collide: false }, () => b.at({ z: 0.12, y: 0.55 }, () => b.lathe([[0.01, 0], [0.075, 0.01], [0.08, 0.03], [0.08, 0.42], [0.05, 0.49], [0.025, 0.51], [0.025, 0.55], [0, 0.56]], 14))); b.with({ s: 'blackm', shadow: false, collide: false }, () => { b.box(0.03, 0.03, 0.16, { y: 1.1, z: 0.15 }); b.tube([[0.03, 1.1, 0.18], [0.11, 1.0, 0.18], [0.1, 0.75, 0.17], [0.09, 0.68, 0.16]], 0.011, 5); }); }); }
function sconce(c: Ctx, x: number, y: number, z: number, ry: number) { const b = c.b; b.at({ x, y, z, ry }, () => { b.with({ s: 'bronze', shadow: false, collide: false }, () => { b.box(0.2, 0.06, 0.16, { y: -0.03, z: 0.08 }); b.box(0.2, 0.06, 0.16, { y: 0.66, z: 0.08 }); b.box(0.14, 0.72, 0.03, { z: 0.01 }); }); b.with({ s: 'glow', tint: '#e8b981', shadow: false, collide: false }, () => b.box(0.15, 0.63, 0.1, { y: 0.03, z: 0.09 })); }); c.area([x + Math.sin(ry) * 0.17, y + 0.35, z + Math.cos(ry) * 0.17], [Math.sin(ry), 0, Math.cos(ry)], 0.15, 0.6, 22, '#ffc98e'); }
