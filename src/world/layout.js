// Where everything stands. x = east, z = south, y = up, metres; origin = centre of the PPNA tower at ground level.
// Evidence used here is listed in docs/RECONSTRUCTION.md.
import { clamp, mix, smooth, fbm2, noise2, polyDist, smoothPoly } from './util.js';
import { PLAN } from './plan.js'; import { ARCHETYPES, rOut } from './house.js';
export const RECT = { x0: -160, z0: -170, x1: 230, z1: 170, step: .5 };
export const LAT = 31.8710, LON = 35.4432, STAIR_AZ = 290;          // Liran & Barkai 2009
const az = a => [Math.sin(a * Math.PI / 180), -Math.cos(a * Math.PI / 180)];
export const TOWER = { x: 0, z: 0, rb: 4.5, rt: 3.5, h: 8.25, u: az(STAIR_AZ), passH: 1.72, passW: .92, steps: 22, rise: 8.25 / 22, u0: -1.35, run: .158, shaft: 1.12 };
export const TOWN = { cx: 64, cz: 4, a: 70, b: 106 };               // ~2.3 ha, elongated N-S like the tell
export const townR = (x, z) => Math.hypot((x - TOWN.cx) / TOWN.a, (z - TOWN.cz) / TOWN.b);
// town wall: found in the W, N and S trenches, never on the spring (E) side; t=0 is due west beside the tower
export const WALL = (() => {
  const P = []; for (let d = -104; d <= 104; d += 2) { const t = d * Math.PI / 180, w = 1 + .018 * noise2(d * .06, 3) * smooth(4, 20, Math.abs(d)); const by = .62 * (1 - smooth(4, 11, Math.abs(d)));                    // the first wall was built right against the tower (Bar-Yosef 1986, fig. 2)
    P.push([TOWN.cx - TOWN.a * Math.cos(t) * w - .05 + by, TOWN.cz - TOWN.b * Math.sin(t) * w]); }
  let L = 0; const S = [0]; for (let i = 1; i < P.length; i++) S.push(L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const tower = polyDist(P, 0, 0).t, nb = P[Math.round((72 + 104) / 2)], breach = polyDist(P, nb[0], nb[1]).t;   // wadi floods cut the wall at the north end (Trench II)
  return { P, S, L, tower, breach, thick: 1.8,
    height(t) {                                                       // standing height above local ground; worn ends, one collapsed stretch
      const end = smooth(0, 26, t) * smooth(0, 26, L - t), b = 1 - .95 * (1 - smooth(3.2, 9.5, Math.abs(t - breach - .8 * noise2(t * .3, 1))));
      return (3.75 + .28 * noise2(t * .07, 9) + .16 * noise2(t * .45, 5) - .5 * smooth(40, 120, Math.abs(t - tower)) * (.5 + .5 * noise2(t * .03, 2))) * mix(.18, 1, end) * b;
    } };
})();
/** half thickness: 1.8 m at the base by the tower, 1.6 m in the south trench and 1.4 m in the north one, tapering upwards */
export const wallHalf = (y, H, t = WALL.tower) => (.9 - .35 * clamp(y / Math.max(H, .5))) * (1 - (t > WALL.tower ? .2 : .11) * smooth(45, 140, Math.abs(t - WALL.tower)));
// spring at the east foot of the mound; brook runs S then SE along the real fall of the ground
export const SPRING = { x: 136, z: -20, r: 5.2 };
export const STREAM = (() => { const P = smoothPoly([[136, -20], [131.5, -13], [128.5, -4], [126.5, 6], [124, 17], [124.5, 29], [129, 41], [137, 54], [149, 68], [166, 82], [188, 97], [214, 112], [240, 124]], 8); let L = 0; P[0][2] = 0; for (let i = 1; i < P.length; i++) P[i][2] = L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return { P, L }; })();
const STEPS = [[8.5, .32], [17, .42], [26, .3], [38, .46], [57, .3], [80, .4], [110, .5]];   // small cascades [distance, drop]
export function waterY(t) { let y = -4.95; for (const [s, d] of STEPS) y -= d * smooth(s - .35, s + .35, t); return y - .006 * t - .042 * Math.max(0, t - 62); }
export const CASCADES = STEPS.map(([s, d]) => ({ s, d }));
export const streamHalf = t => 1.15 + .35 * noise2(t * .13, 4) + .5 * smooth(60, 140, t) - .35 * STEPS.reduce((m, [s]) => Math.max(m, 1 - smooth(0, 1.6, Math.abs(t - s))), 0);
export const START = { x: 31.8, z: 1.8, yaw: 273 }, GREEN = { x: 31.5, z: 13.2 }; // where the player begins; the open spot by the tower that the town plan keeps free
// ground before anything is dug or levelled
let DEM = null; export const setDEM = f => { DEM = f; };
export function groundRaw(x, z) {
  const e = townR(x, z); let y = -.036 * x - .00002 * x * Math.abs(x); y += 2.5 * (1 - smooth(.3, 1.06, e));
  y += .55 * fbm2(x * .021, z * .021, 3, 1);
  if (DEM) { const k = Math.max(smooth(RECT.x0 + 60, RECT.x0, x), smooth(RECT.x1 - 55, RECT.x1, x), smooth(RECT.z0 + 50, RECT.z0, z), smooth(RECT.z1 - 50, RECT.z1, z)); if (k > 0) y = mix(y, DEM(x, z), k); }
  return y + .14 * fbm2(x * .16, z * .16, 2, 5);
}
export const towerPad = (x, z) => 1 - smooth(6.5, 13, Math.hypot(x, z));
/** r = largest outer radius, y = outside ground level, seed doubles as the room number; the last HOUSES.length - PLAN.live are shells */
export const HOUSES = PLAN.houses.map(([x, z, rot, a, s], i) => ({ x, z, rot, a, s, seed: i, r: rOut(ARCHETYPES[a], Math.PI / 2) * s, y: groundRaw(x, z) * (1 - towerPad(x, z)) }));
export const PLAN_LIVE = PLAN.live;
export const GRANARIES = PLAN.granaries.map(([x, z, rot, s]) => ({ x, z, rot, s, y: groundRaw(x, z) * (1 - towerPad(x, z)) })), YARDS = PLAN.yards.map(([x, z, r]) => ({ x, z, r }));
export const toLocal = (h, x, z) => { const c = Math.cos(h.rot), s = Math.sin(h.rot), dx = x - h.x, dz = z - h.z; return [(dx * c + dz * s) / h.s, (-dx * s + dz * c) / h.s]; };
export const toWorld = (h, lx, lz) => { const c = Math.cos(h.rot), s = Math.sin(h.rot); return [h.x + (lx * c - lz * s) * h.s, h.z + (lx * s + lz * c) * h.s]; };
// shallow dry channel of the wadi that undercut the north end of the wall. The rock-cut ditch on the west belongs to a later phase and is not shown.
const WASH = smoothPoly([[-60, -96], [-20, -104], [14, -103.5], [42, -102.2], [70, -108], [104, -110], [150, -122]], 6);
export function wash(x, z) { if (z > -78 || z < -140) return 0; const p = polyDist(WASH, x, z), h = 5.4 + 1.5 * noise2(p.t * .07, 6); return (1 - smooth(h * .35, h, p.d)) * smooth(0, 25, p.t) * (1 - smooth(175, 205, p.t)); }
export function ground(x, z) {
  let y = groundRaw(x, z); const tp = towerPad(x, z); y *= 1 - tp;
  let ws = 0, wy = 0, wm = 0; for (const h of HOUSES) { const dx = x - h.x, dz = z - h.z; if (dx * dx + dz * dz > 30) continue; const q = Math.sqrt(dx * dx + dz * dz), r = rOut(ARCHETYPES[h.a], Math.atan2(dz, dx) - h.rot) * h.s, cx = Math.cos(h.rot), sx = Math.sin(h.rot), x1 = ARCHETYPES[h.a].x1 * h.s, u = clamp(dx * cx + dz * sx, 0, x1 + .55), w = 1 - smooth(.2, 2.1, Math.min(q - r, Math.hypot(dx - cx * u, dz - sx * u) - .55)), k = w / (1.03 - w); ws += k; wy += k * h.y; wm = Math.max(wm, w); }
  for (const g of GRANARIES) { const q = Math.hypot(x - g.x, z - g.z); if (q > 3.6) continue; const w = 1 - smooth(1.7, 3.5, q), k = w / (1.03 - w); ws += k; wy += k * g.y; wm = Math.max(wm, w); } if (ws > 0) y = mix(y, wy / ws, wm);           // each house stands on its own small level
  if (z < -78) y -= .95 * wash(x, z);
  const sd = polyDist(STREAM.P, x, z), sx = Math.hypot(x - SPRING.x, z - SPRING.z);
  if (sd.d < 16) { const hw = streamHalf(sd.t), wl = waterY(sd.t), bed = wl - .34 - .2 * noise2(x * .7, z * .7) * .6, k = smooth(hw + .25, hw + 1.9 + .5 * noise2(x * .3, z * .3), sd.d); const bank = mix(bed, Math.max(wl + .16, y), k); y = mix(bank, y, smooth(hw + 2.2, hw + 11, sd.d)); if (sd.d < hw + 9) y = Math.min(y, mix(bank + .9, y, smooth(hw + 1, hw + 9, sd.d))); }
  if (sx < 16) { const wl = waterY(0), k = smooth(SPRING.r - 1.7, SPRING.r + 1.5 + .7 * noise2(x * .4, z * .4), sx); const b = mix(wl - .85, Math.max(wl + .22, y), k); y = mix(b, y, smooth(SPRING.r + 1, 15, sx)); }
  return y;
}
