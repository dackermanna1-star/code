// The neighbourhood plan. Everything is laid out in street coordinates: s = metres along the centreline, t = metres to the right of it.
// Block A (s < 0) is the old flat grid, block B (s > 0) bends left and climbs. A cross street meets at s = 0.
import { clamp, lerp, smooth } from '../core/math.js';
import { Rng } from '../core/rand.js';

export const HW = 5.5, GUT = 0.6, KERB = 0.15, KW = 0.15, CROWN = 0.11, S_MIN = -205, S_MAX = 238, WALK = [-151, 150];
export const RC = 130, A0 = 40, A1 = 150, PHI = (A1 - A0) / RC, CR = 4.5; // arc radius, start, end, sweep; corner radius
const CX = A0, CZ = -RC, EH = [Math.cos(PHI), -Math.sin(PHI)], EN = [Math.sin(PHI), Math.cos(PHI)], EC = [CX + RC * Math.sin(PHI), CZ + RC * Math.cos(PHI)];
export function centre(s) { if (s <= A0) return [s, 0, 1, 0]; if (s < A1) { const p = (s - A0) / RC; return [CX + RC * Math.sin(p), CZ + RC * Math.cos(p), Math.cos(p), -Math.sin(p)]; } return [EC[0] + EH[0] * (s - A1), EC[1] + EH[1] * (s - A1), EH[0], EH[1]]; }
export function toWorld(s, t) { const c = centre(s); return [c[0] - c[3] * t, c[1] + c[2] * t]; }
export function toST(x, z) { if (x <= CX) return [x, z]; const dx = x - CX, dz = z - CZ, p = Math.atan2(dx, dz); if (p >= PHI) { const q = [x - EC[0], z - EC[1]]; return [A1 + q[0] * EH[0] + q[1] * EH[1], q[0] * EN[0] + q[1] * EN[1]]; } return [A0 + RC * p, Math.hypot(dx, dz) - RC]; }
// street grade: a dip and a crest to the west, a steady climb to the east
const EK = [[-460, -9.5], [-330, -5.4], [-260, -3], [-205, -1.6], [-165, 1.1], [-126, 2.5], [-92, 1.5], [-56, 0.05], [-36, -0.3], [-20, 0], [20, 0], [34, 0.35], [52, 1.15], [100, 3.5], [150, 6.0], [200, 8.3], [260, 10.2], [330, 12.4], [460, 17]];
const ET = new Float32Array(921); { const raw = new Float32Array(921); for (let i = 0; i < 921; i++) { const s = i - 460; let k = 0; while (k < EK.length - 2 && s > EK[k + 1][0]) k++; const [a, ya] = EK[k], [b, yb] = EK[k + 1]; raw[i] = lerp(ya, yb, clamp((s - a) / (b - a), 0, 1)); } for (let i = 0; i < 921; i++) { let v = 0, w = 0; for (let j = -14; j <= 14; j++) { const g = Math.exp((-j * j) / 60); v += raw[clamp(i + j, 0, 920)] * g; w += g; } ET[i] = v / w; } }
export function elev(s) { const x = clamp(s + 460, 0, 919.999), i = Math.floor(x), f = x - i; return ET[i] * (1 - f) + ET[i + 1] * f; }
export const elevX = (z) => elev(0) + 0.0; // the cross street is level

// widths behind the kerb: strip (parkway) and sidewalk outer edges, as |t|
export const PK = 7.65, SW = 9.15, SWB = 7.3;
export const EMB = [48, 215]; // planted bank on the inner side of the bend
export const PLZ = 13; // corner landings: full-width concrete up to this s
export function edges(s, side) { if (s < PLZ) return [PK, SW]; if (side < 0 && s > EMB[0]) return [HW + KW, HW + KW]; return [HW + KW, SWB]; }

// ---------------------------------------------------------------- lots
const LW = 15.33;
export const lots = [];
{
  const A = { 1: ['spanish', 'craftsman', 'postwar', 'spanish2', 'ranch', 'craftsman2', 'modern', 'postwar2', 'spanish'], '-1': ['craftsman', 'spanish2', 'postwar2', 'modern2', 'spanish', 'postwar', 'craftsman2', 'ranch', 'spanish2'] };
  for (const side of [1, -1]) { for (let i = -3; i < 9; i++) { const s0 = -147.12 + i * LW, s1 = s0 + LW, far = i < 0; lots.push({ block: 'A', side, i, s0, s1, sc: (s0 + s1) / 2, w: LW, type: far ? ['postwar', 'spanish2', 'craftsman'][(i + 3 + (side > 0 ? 1 : 0)) % 3] : A[side][i], far, corner: i === 8, seed: 100 + i * 7 + (side > 0 ? 0 : 500) }); } }
  const B = 17.25; for (let i = 0; i < 12; i++) { const s0 = 9.6 + i * B; lots.push({ block: 'B', side: 1, i, s0, s1: s0 + B, sc: s0 + B / 2, w: B, type: 'tract' + (i % 4), far: i >= 9, corner: i === 0, seed: 900 + i * 13 }); }
  for (let i = 0; i < 2; i++) { const s0 = 9.6 + i * 18.6; lots.push({ block: 'B', side: -1, i, s0, s1: s0 + 18.6, sc: s0 + 9.3, w: 18.6, type: 'tract' + ((i + 2) % 4), corner: i === 0, seed: 1200 + i * 17 }); }
  // houses facing the cross street, beyond the corner lots
  for (const zs of [1, -1]) for (const xs of [1, -1]) for (let i = 0; i < 2; i++) lots.push({ block: 'X', side: xs, zs, i, w: 16, zc: zs * (52 + i * 16.5), type: ['postwar', 'spanish2', 'ranch', 'craftsman2', 'postwar2', 'spanish', 'craftsman', 'postwar'][(i + (xs > 0 ? 2 : 0) + (zs > 0 ? 4 : 0)) % 8], far: true, seed: 1500 + i * 3 + (xs > 0 ? 40 : 0) + (zs > 0 ? 80 : 0) });
}
for (const L of lots) {
  const r = new Rng(L.seed); L.rng = r; L.prop = L.block === 'B' ? SWB : SW; L.depth = L.block === 'B' ? 36 : 33; L.rise = L.block === 'B' ? 0.42 : 0.30 + r.f() * 0.18;
  if (L.block === 'X') { L.o = [L.side * SW, L.zc]; L.ry = L.side > 0 ? -Math.PI / 2 : Math.PI / 2; L.pad = elevX(L.zc) + 0.05 + L.rise; L.nrm = [-L.side, 0]; }
  else { const c = centre(L.sc), t = L.side * L.prop; L.o = toWorld(L.sc, t); L.nrm = [c[3] * L.side, -c[2] * L.side]; L.ry = Math.atan2(L.nrm[0], L.nrm[1]); L.pad = elev(L.sc) + 0.05 + L.rise; }
  // local frame: +z faces the street, +x to the right when looking at the house from the street
  const cs = Math.cos(L.ry), sn = Math.sin(L.ry); L.toW = (x, z) => [L.o[0] + cs * x + sn * z, L.o[1] - sn * x + cs * z]; L.toL = (X, Z) => { const a = X - L.o[0], b = Z - L.o[1]; return [cs * a - sn * b, sn * a + cs * b]; };
}
export const mainLots = { 1: lots.filter((l) => l.block !== 'X' && l.side > 0).sort((a, b) => a.s0 - b.s0), '-1': lots.filter((l) => l.block !== 'X' && l.side < 0).sort((a, b) => a.s0 - b.s0) };
{ let a = 0; for (const l of mainLots[1]) l.no = (l.block === 'A' ? 2300 : 2392) + 4 + 4 * a++ + (l.i % 3 ? 0 : 2); a = 0; for (const l of mainLots[-1]) l.no = (l.block === 'A' ? 2301 : 2393) + 4 + 4 * a++ + (l.i % 3 ? 0 : 2); lots.filter((l) => l.block === 'X').forEach((l) => { l.no = (l.zs > 0 ? 6812 : 6784) + l.i * 6 * l.zs + (l.side > 0 ? 1 : 0); }); } // street numbers
export const lotAt = (s, side) => mainLots[side].find((l) => s >= l.s0 && s < l.s1);

// ---------------------------------------------------------------- driveways: local x range on the lot, width; they cut the kerb
export const drives = [];
for (const L of lots) {
  const r = new Rng(L.seed + 5), tract = L.block === 'B'; let w, x;
  if (tract) { w = 5.2; x = (L.i % 2 ? 1 : -1) * (L.w / 2 - w / 2 - 1.3); } else { const lft = L.corner ? (L.side > 0 ? 1 : -1) : r.chance(0.5) ? 1 : -1; w = L.type.startsWith('ranch') || L.type === 'postwar2' ? 3.6 : 2.7; x = lft * (L.w / 2 - w / 2 - 0.55); if (L.corner) x = (L.side > 0 ? 1 : -1) * (L.w / 2 - w / 2 - 0.55); }
  L.drive = { x, w, kind: tract ? r.pick(['concrete', 'aggregate', 'terracotta', 'concrete']) : r.pick(['concrete', 'concrete', 'ribbon', 'asphalt', 'concrete']) }; L.dsgn = Math.sign(x);
  if (L.block !== 'X') { const a = toST(...L.toW(x - w / 2, 0))[0], b = toST(...L.toW(x + w / 2, 0))[0]; drives.push({ lot: L, side: L.side, s0: Math.min(a, b), s1: Math.max(a, b) }); } else { const a = L.toW(x - w / 2, 0)[1], b = L.toW(x + w / 2, 0)[1]; drives.push({ lot: L, cross: true, side: L.side, s0: Math.min(a, b), s1: Math.max(a, b) }); }
}
export const cutMain = { 1: drives.filter((d) => !d.cross && d.side > 0), '-1': drives.filter((d) => !d.cross && d.side < 0) }, cutCross = { 1: drives.filter((d) => d.cross && d.side > 0), '-1': drives.filter((d) => d.cross && d.side < 0) };
const FL = 0.9; // flare length
export function cut(list, s) { let k = 0; for (const d of list) { if (s < d.s0 - FL || s > d.s1 + FL) continue; k = Math.max(k, s < d.s0 ? 1 - (d.s0 - s) / FL : s > d.s1 ? 1 - (s - d.s1) / FL : 1); } return k; }
// The turf of the parkway stands a little proud of the concrete and ends in a rounded lip. u along the kerb, d from the kerb face, e to the next drive
export const turfTop = (u, d) => 0.022 + 0.012 * Math.sin(u * 2.1 + d * 3), LIP = 0.046, lipAt = (e) => { const k = clamp(e / LIP, 0, 1); return Math.sqrt(k * (2 - k)); };
export const cutDist = (list, u) => list.reduce((m, c) => Math.min(m, Math.max(c.s0 - u, u - c.s1)), 9);
export function parkway(x, z) { const [s, t] = toST(x, z), a = Math.abs(t) - HW; if (s < -10 && a > -0.15 && a < 2.4) return [s, a]; const b = Math.abs(x) - HW; return Math.abs(z) > 10 && b > -0.15 && b < 2.4 ? [z, b] : null; }
export const inDrive = (list, s, m = 0) => list.some((d) => s > d.s0 - m && s < d.s1 + m);

// ---------------------------------------------------------------- heights
const roadY = (t) => { const a = Math.abs(t); return a <= HW - GUT ? -CROWN * (a / HW) * (a / HW) : lerp(-CROWN * ((HW - GUT) / HW) ** 2, -0.128, (a - HW + GUT) / GUT); };
export const FLOW = -0.128, SWL = 0.025; // gutter flow line and sidewalk front edge, relative to the centreline
const wob = (s, t) => Math.sin(s * 0.41 + t * 0.7) * 0.006 + Math.sin(s * 1.07 - t * 1.3 + 2) * 0.004 + Math.sin(s * 0.13 + 1) * 0.01;
const padBlend = (s, side) => { const Ls = mainLots[side]; let i = Ls.findIndex((l) => s < l.s1); if (i < 0) i = Ls.length - 1; const l = Ls[i]; if (side < 0 && s > EMB[0] - 2.5) return null; let p = l.pad; const w = 1.1; if (i === 0 && s < l.s0) return lerp(p, elev(s) + 0.43, smooth(0, 11, l.s0 - s)); if (s > l.s1) return lerp(p, elev(s) + 0.43, smooth(0, 11, s - l.s1)); if (s < l.s0 - 0.01) return p; if (s - l.s0 < w && i > 0 && Ls[i - 1].s1 > l.s0 - 0.5) p = lerp((p + Ls[i - 1].pad) / 2, p, smooth(0, w, s - l.s0)); if (l.s1 - s < w && i < Ls.length - 1 && Ls[i + 1].s0 < l.s1 + 0.5) p = lerp((p + Ls[i + 1].pad) / 2, p, smooth(0, w, l.s1 - s)); return p; };
// planted bank on the inner side of the bend
export function bankY(s, a) { const d = a - HW - KW, y0 = elev(s) + FLOW + KERB + 0.003 - 0.02; const h = (2.6 + 0.5 * Math.sin(s * 0.06) + 0.25 * Math.sin(s * 0.19 + 1)) * smooth(EMB[0] - 3, EMB[0] + 9, s) * (1 - smooth(206, 224, s)); return y0 + 0.02 + h * smooth(0.5, 8.4, d) + 0.05 * Math.sin(s * 0.9 + d * 1.1) * smooth(0.3, 2, d) + Math.max(0, d - 9) * 0.05 * (1 - smooth(206, 224, s)); }
export function yardY(x, z) { // finished grade of lots
  const [s, t] = toST(x, z), side = t >= 0 ? 1 : -1, a = Math.abs(t); const crossZone = Math.abs(x) < 26 && a > 9;
  if (Math.abs(s) < 9.4 && a > 9) { return elevX(z) + SWL + 0.03; }
  const ed = edges(s, side)[1]; let base = elev(s) + SWL + (ed - HW) * 0.02 + 0.03 * smooth(0, 0.25, a - ed), d1 = a - ed; if (side < 0 && s > EMB[0] - 2.5) { const b = bankY(s, a); const L = mainLots[-1].filter((l) => l.block === 'B').pop(); const k = smooth(EMB[0] - 2.5, EMB[0] + 1.5, s); const p = lerp(base, L.pad, smooth(0.2, 7, d1)); return lerp(p, b, k); }
  let pad = padBlend(s, side), k = smooth(0.2, 6.5, d1); let y = lerp(base, pad, k);
  if (crossZone) { const d2 = Math.abs(s) - 9.4, X = lots.find((l) => l.block === 'X' && l.side === Math.sign(x) && Math.sign(z) === l.zs && Math.abs(z - l.zc) < 8.3); const far = a > 43.5; const p2 = far ? (X ? X.pad : elevX(z) + 0.35) : pad; const q = lerp(elevX(z) + SWL + 0.07, p2, smooth(0.2, 5, d2)); y = lerp(y, q, Math.max(far ? 1 : 0, 1 - smooth(0, 6, d2)) * smooth(0, 2.5, d1)); }
  return y + Math.sin(x * 0.7 + z * 0.4) * 0.012 * k;
}
// walkable surface; holes blown into it are subtracted
export const DIG = { f: null };
export const heightAt = (x, z) => (DIG.f ? baseAt(x, z) - DIG.f(x, z) : baseAt(x, z));
export function baseAt(x, z) {
  const [s, t] = toST(x, z), a = Math.abs(t), side = t >= 0 ? 1 : -1; const e = elev(s);
  if (Math.abs(x) < 10.2 && a > HW - GUT) { // cross street corridor and corners
    const ax = Math.abs(x), E = elevX(z); if (ax < HW && (a > HW + CR || true)) { const c = lerp(-0.085, -CROWN * (ax / HW) ** 2, smooth(HW - GUT, 16, a)); return E + c; }
    if (a < HW + CR && ax < HW + CR) { const d = CR - Math.hypot(HW + CR - ax, HW + CR - a); return E + (d < 0 ? -0.09 : lerp(0.0, SWL, smooth(0, 1.6, d))); }
    if (ax < SW) { const k = cut(cutCross[Math.sign(x)], z); return E + FLOW + KERB * (1 - 0.9 * k) + (ax - HW) * 0.02; } }
  if (a <= HW) return e + roadY(t) + wob(s, t); const ed = edges(s, side); if (a < ed[1]) { const k = cut(cutMain[side], s), d = a - HW, f = FLOW + KERB + 0.003 + d * 0.02, n = FLOW + KERB * (1 - 0.9 * k); return e + (k > 0 ? lerp(n, f, smooth(0.1, ed[0] > HW + 1 ? 2.1 : 1.6, d)) : f); }
  return yardY(x, z);
}
export { roadY, wob, padBlend };

// ---------------------------------------------------------------- fixed street furniture positions shared by several modules
export const manholes = [[-128, 0.7], [-84, -0.9], [-41, 0.6], [26, -0.8], [71, 0.9], [112, -0.6], [141, 0.8]];
export const hydrants = [[-66, 1], [-19.5, -1], [57, 1], [118, 1], [-131, -1]];
export const wets = [[-73, -1, 17], [33, 1, 14], [-112, 1, 12]];
