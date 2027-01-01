// Where everything stands. x = east, z = south, y = up, metres; origin = centre of the PPNA tower at ground level.
// Evidence used here is listed in docs/RECONSTRUCTION.md.
import { rng, TAU, clamp, mix, smooth, fbm2, noise2, polyDist, smoothPoly } from './util.js';
export const RECT = { x0: -160, z0: -170, x1: 230, z1: 170, step: .5 };
export const LAT = 31.8710, LON = 35.4432, STAIR_AZ = 290;          // Liran & Barkai 2009
const az = a => [Math.sin(a * Math.PI / 180), -Math.cos(a * Math.PI / 180)];
export const TOWER = { x: 0, z: 0, rb: 4.5, rt: 3.5, h: 8.25, u: az(STAIR_AZ), passH: 1.72, passW: .92, steps: 22, rise: 8.25 / 22, u0: -1.35, run: .158, shaft: 1.12 };
export const TOWN = { cx: 64, cz: 4, a: 70, b: 106 };               // ~2.3 ha, elongated N-S like the tell
export const townR = (x, z) => Math.hypot((x - TOWN.cx) / TOWN.a, (z - TOWN.cz) / TOWN.b);
// town wall: found in the W, N and S trenches, never on the spring (E) side; t=0 is due west beside the tower
export const WALL = (() => {
  const P = []; for (let d = -104; d <= 104; d += 2) { const t = d * Math.PI / 180, w = 1 + .018 * noise2(d * .06, 3) * smooth(4, 20, Math.abs(d)); P.push([TOWN.cx - TOWN.a * Math.cos(t) * w - .05, TOWN.cz - TOWN.b * Math.sin(t) * w]); }
  let L = 0; const S = [0]; for (let i = 1; i < P.length; i++) S.push(L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const tower = polyDist(P, 0, 0).t, breach = tower + 62;
  return { P, S, L, tower, breach, thick: 1.8,
    height(t) {                                                       // standing height above local ground; worn ends, one collapsed stretch
      const end = smooth(0, 26, t) * smooth(0, 26, L - t), b = 1 - .9 * (1 - smooth(1.6, 6.5, Math.abs(t - breach - .6 * noise2(t * .3, 1))));
      return (3.75 + .28 * noise2(t * .07, 9) + .16 * noise2(t * .45, 5) - .5 * smooth(40, 120, Math.abs(t - tower)) * (.5 + .5 * noise2(t * .03, 2))) * mix(.18, 1, end) * b;
    } };
})();
export const wallHalf = (y, H) => .9 - .2 * clamp(y / Math.max(H, .5));
// spring at the east foot of the mound; brook runs S then SE along the real fall of the ground
export const SPRING = { x: 136, z: -20, r: 5.2 };
export const STREAM = (() => { const P = smoothPoly([[136, -20], [131.5, -13], [128.5, -4], [126.5, 6], [124, 17], [124.5, 29], [129, 41], [137, 54], [149, 68], [166, 82], [188, 97], [214, 112], [240, 124]], 8); let L = 0; P[0][2] = 0; for (let i = 1; i < P.length; i++) P[i][2] = L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return { P, L }; })();
const STEPS = [[8.5, .32], [17, .42], [26, .3], [38, .46], [57, .3], [80, .4], [110, .5]];   // small cascades [distance, drop]
export function waterY(t) { let y = -4.95; for (const [s, d] of STEPS) y -= d * smooth(s - .35, s + .35, t); return y - .006 * t - .042 * Math.max(0, t - 62); }
export const CASCADES = STEPS.map(([s, d]) => ({ s, d }));
export const streamHalf = t => 1.15 + .35 * noise2(t * .13, 4) + .5 * smooth(60, 140, t) - .35 * STEPS.reduce((m, [s]) => Math.max(m, 1 - smooth(0, 1.6, Math.abs(t - s))), 0);
export const LANES = [smoothPoly([[9, 3.5], [22, 7], [38, 10], [56, 5], [76, -3], [96, -9], [114, -14], [129, -16]], 6), smoothPoly([[22, 7], [30, 24], [44, 44], [52, 66], [60, 92]], 6), smoothPoly([[38, 10], [46, -14], [44, -38], [52, -66], [60, -94]], 6), smoothPoly([[76, -3], [92, 20], [112, 30], [121, 24]], 6)];
export const START = { x: 31.5, z: 13.2, yaw: 290 };
// ground before anything is dug or levelled
const ditchPhase = t => smooth(0, 1, 1 - smooth(46, 78, Math.abs(t - WALL.tower)));
let DEM = null; export const setDEM = f => { DEM = f; };
export function groundRaw(x, z) {
  const e = townR(x, z); let y = -.036 * x - .00002 * x * Math.abs(x); y += 2.5 * (1 - smooth(.3, 1.06, e));
  y += .55 * fbm2(x * .021, z * .021, 3, 1);
  if (DEM) { const k = Math.max(smooth(RECT.x0 + 60, RECT.x0, x), smooth(RECT.x1 - 55, RECT.x1, x), smooth(RECT.z0 + 50, RECT.z0, z), smooth(RECT.z1 - 50, RECT.z1, z)); if (k > 0) y = mix(y, DEM(x, z), k); }
  return y + .14 * fbm2(x * .16, z * .16, 2, 5);
}
export const towerPad = (x, z) => 1 - smooth(6.5, 13, Math.hypot(x, z));
function houseSpots() {
  const R = rng(8001), H = []; const ok = (x, z, r) => {
    const e = townR(x, z); if (e > .955) return false; if (Math.hypot(x, z) < 11.5 + r) return false;
    const w = polyDist(WALL.P, x, z); if (w.d < 3.2 + r) return false; if (polyDist(STREAM.P, x, z).d < 5.5 + r || Math.hypot(x - SPRING.x, z - SPRING.z) < 11 + r) return false;
    for (const L of LANES) if (polyDist(L, x, z).d < 1.25 + r) return false; if (Math.hypot(x - START.x, z - START.z) < 2.1 + r) return false;
    if (Math.hypot(x - 71, z - 21) < 8 + r || Math.hypot(x - 57, z + 31) < 7 + r) return false;                         // open yards
    for (const h of H) if (Math.hypot(x - h.x, z - h.z) < h.r + r + 1.55) return false; return true; };
  // hand-set group framing the first view (round huts with the tower behind, after reference 1)
  const SET = [[21.2, 15.3, 3], [19.6, -1.6, 0], [27.4, 1.2, 4], [36.8, 19.5, 1], [26.2, 20.2, 6], [13.2, 20.6, 2]];
  for (const [x, z, a] of SET) H.push({ x, z, r: 2.95, a });
  for (let i = 0; i < 9000 && H.length < 74; i++) { const q = TAU * R(), d = Math.sqrt(R()) * .95, x = TOWN.cx + Math.cos(q) * d * TOWN.a, z = TOWN.cz + Math.sin(q) * d * TOWN.b, r = R.range(2.65, 3.2); if (ok(x, z, r)) H.push({ x, z, r }); }
  let nRuin = 0; H.forEach((h, i) => {
    let best = -1e9, ba = 0; for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, dx = Math.cos(a), dz = Math.sin(a); let f = 9; for (let s = 3.4; s < 9; s += .4) { const px = h.x + dx * s, pz = h.z + dz * s; if (H.some(o => o !== h && Math.hypot(px - o.x, pz - o.z) < o.r + .5) || polyDist(WALL.P, px, pz).d < 1.4 || Math.hypot(px, pz) < 5) { f = s; break; } }
      const v = f + 1.6 * dx + 1.1 * dz + R() * 1.5; if (v > best) { best = v; ba = a; } }                                     // doors turn from the W/NW weather
    h.rot = ba; h.a ??= (i * 5 + Math.floor(R() * 3)) % 12; h.s = R.range(.95, 1.06); if (i > 8 && R() < .07 && nRuin < 4) { h.a = 12 + nRuin++ % 2; } h.seed = i; h.y = groundRaw(h.x, h.z) * (1 - towerPad(h.x, h.z)); });
  H[0].rot = -.5; H[1].rot = 1.1; H[2].rot = 1.9; return H;
}
export const HOUSES = houseSpots();
export const toLocal = (h, x, z) => { const c = Math.cos(h.rot), s = Math.sin(h.rot), dx = x - h.x, dz = z - h.z; return [(dx * c + dz * s) / h.s, (-dx * s + dz * c) / h.s]; };
export const toWorld = (h, lx, lz) => { const c = Math.cos(h.rot), s = Math.sin(h.rot); return [h.x + (lx * c - lz * s) * h.s, h.z + (lx * s + lz * c) * h.s]; };
// ditch cut in the bedrock outside the wall, partly silted (Kenyon phases II-III)
export function ditch(x, z, w = polyDist(WALL.P, x, z)) { if (w.side > 0) return 0; const o = w.d - .9 - 1.5, p = ditchPhase(w.t); return p * smooth(0, 1.15, o) * (1 - smooth(8.2 - 1.9, 8.2, o)) * (2.15 + .18 * noise2(x * .5, z * .5)); }
export function ground(x, z) {
  let y = groundRaw(x, z); const tp = towerPad(x, z); y *= 1 - tp;
  let ws = 0, wy = 0, wm = 0; for (const h of HOUSES) { const d = Math.hypot(x - h.x, z - h.z); if (d > h.r + 2.7) continue; const w = 1 - smooth(h.r + .25, h.r + 2.6, d); ws += w; wy += w * h.y; wm = Math.max(wm, w); } if (ws > 0) y = mix(y, wy / ws, wm);
  if (x < 60 || Math.abs(z) > 70) y -= ditch(x, z);
  const sd = polyDist(STREAM.P, x, z), sx = Math.hypot(x - SPRING.x, z - SPRING.z);
  if (sd.d < 16) { const hw = streamHalf(sd.t), wl = waterY(sd.t), bed = wl - .34 - .2 * noise2(x * .7, z * .7) * .6, k = smooth(hw + .25, hw + 1.9 + .5 * noise2(x * .3, z * .3), sd.d); const bank = mix(bed, Math.max(wl + .16, y), k); y = mix(bank, y, smooth(hw + 2.2, hw + 11, sd.d)); if (sd.d < hw + 9) y = Math.min(y, mix(bank + .9, y, smooth(hw + 1, hw + 9, sd.d))); }
  if (sx < 16) { const wl = waterY(0), k = smooth(SPRING.r - 1.7, SPRING.r + 1.5 + .7 * noise2(x * .4, z * .4), sx); const b = mix(wl - .85, Math.max(wl + .22, y), k); y = mix(b, y, smooth(SPRING.r + 1, 15, sx)); }
  return y;
}
