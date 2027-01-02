// Tower, town wall, storage enclosures: fields for meshing + collision, and the dry-stone facing laid stone by stone.
import { rng, TAU, clamp, mix, smooth, smin, smax, noise3, fbm2, polyDist } from './util.js';
import { TOWER as T, WALL, wallHalf, ground, STREAM, SPRING, CASCADES, streamHalf, waterY } from './layout.js';
const [ux, uz] = T.u;
export const towerR = y => T.rb - (T.rb - T.rt) * clamp(y / T.h);
export const towerUV = (x, z) => [x * ux + z * uz, -x * uz + z * ux];
export const stairEnd = T.u0 + T.steps * T.run, slope = T.rise / T.run;
export const treadY = u => u < T.u0 ? 0 : Math.min(T.h, T.rise * Math.ceil((u - T.u0) / T.run + 1e-6));
/** signed distance to the void of passage + stair shaft (negative inside the void) */
export function passageSDF(u, v, y) {
  const hw = T.passW / 2, c = 1 / Math.hypot(1, slope);
  const cor = Math.max(Math.abs(v) - hw + .07 * smooth(1.2, T.passH, y), -y, y - T.passH, u - T.u0 - .25, -6 - u);
  const lo = ((u - T.u0) * slope - y) * c, hi = (y - (u - T.u0 + T.shaft) * slope) * c, st = Math.max(Math.abs(v) - hw, lo, hi, T.u0 - .9 - u, -y);
  return Math.min(cor, st);
}
export const plasterAmt = (x, y, z) => smooth(-.12, .3, .9 * noise3(x * .42, y * .5, z * .42 + 4) + .35 * noise3(x * 1.7, y * 1.7, z * 1.7) + .38 * smooth(4.5, .5, y) - .12);
export function towerSDF(x, y, z, detail = true) {
  const r = Math.hypot(x, z), [u, v] = towerUV(x, z), k = Math.min(y, T.h); let s = (r - towerR(k) + .17 - (detail ? .2 * plasterAmt(x, y, z) : .1)) * .985;
  s = smax(s, y - T.h + .05 * (1 - smooth(0, 3, r)) - .03 * noise3(x, 3, z), .16); s = Math.max(s, -y - .7);
  let d = -passageSDF(u, v, y); if (detail) d += .03 * noise3(x * 2.1, y * 2.1, z * 2.1) + .016 * noise3(x * 6, y * 6, z * 6);
  return smax(s, d, .07);
}
export const towerMat = (x, y, z, ny) => { const [u, v] = towerUV(x, z), ins = Math.hypot(x, z) < towerR(y) - .32 && y < T.h - .2 && passageSDF(u, v, y) < .12 ? 1 : 0; return [ins, 0, ny > .6 ? 1 : 0, ins * .35 * smooth(0, 6, y)]; };
// Stage IV installations against the tower: two large round mud stores on its north side (3-4 m across; Kenyon's "tanks"/granaries in square FI), an enclosure on the south (DII), and a closed silo (DI)
const ENC = [[.15, -6.3, 1.8, 1.5], [3.95, -4.95, 1.62, 1.25], [-.1, 6.1, 1.55, 1.1]];
export const SILO = { x: 3.72, z: 5.3, rot: -.15, s: 1.16 };
export function enclosureSDF(x, y, z) { let d = 9; for (const [cx, cz, r, h] of ENC) { const q = Math.hypot(x - cx, z - cz), a = Math.atan2(z - cz, x - cx), H = h + .09 * noise3(Math.cos(a) * 2, cx, Math.sin(a) * 2); let w = Math.abs(q - r - .06 * noise3(Math.cos(a) * 1.5, cz, Math.sin(a) * 1.5)) - .15 - .05 * smooth(.4, 0, y); d = smin(d, smax(Math.max(w, -y - .5), y - H, .12), .14); d = smin(d, Math.max(q - r, Math.abs(y + .12) - .1), .12); } return d - .012 * noise3(x * 2, y * 2, z * 2) - .006 * noise3(x * 6, y * 6, z * 6); }
export const ENCLOSURES = ENC;
export function wallPoint(t) { const { P, S } = WALL; let i = 0, b = P.length - 2; while (i < b) { const m = (i + b + 1) >> 1; S[m] <= t ? i = m : b = m - 1; } const f = (t - S[i]) / (S[i + 1] - S[i]), dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz); return { x: P[i][0] + dx * f, z: P[i][1] + dz * f, tx: dx / l, tz: dz / l }; }
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qax = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
export const yawQ = a => qax(0, 1, 0, a);
/** lay a face of undressed stones. at(s,y) -> {p:[x,y,z], yaw, tilt} or null to leave a gap */
function layFace(R, out, L, yTop, at, [wmin, wmax], [hmin, hmax]) {
  for (let y = -.28; y < 9;) { const h = R.range(hmin, hmax); let any = false; for (let s = R() * .2; s < L;) { const w = Math.min(R.range(wmin, wmax) * (R() < .12 ? 1.45 : 1), L - s + .1), sm = s + w / 2, yy = y + h / 2 + .035 * noise3(sm * .5, y * 2, 3); s += w * .955; if (yy > yTop(sm)) continue; any = true; const q = at(sm, yy, w, h); if (!q) continue;
      const split = R() < .1 && h > .19; for (let k = 0; k < (split ? 2 : 1); k++) { const hh = split ? h / 2 : h * R.range(.92, 1.1), dep = R.range(.26, .42), o = R.range(-.035, .045) + .05, n = [Math.sin(q.yaw), Math.cos(q.yaw)]; const Y = split ? yy + (k - .5) * h * .5 : yy;
        out.push([q.p[0] + n[0] * (o - dep * .5), q.p[1] + Y - yy, q.p[2] + n[1] * (o - dep * .5), R(), ...qmul(qmul(yawQ(q.yaw + R.normal(0, .07)), qax(1, 0, 0, -q.tilt + R.normal(0, .06))), qmul(qax(0, 0, 1, R.normal(0, .05)), R() < .5 ? [0, 0, 0, 1] : [0, 1, 0, 0])), w * .535, hh * .56, dep * .55, 0]); } }
    y += h * .95; if (!any && y > 1) break; }
}
export function stones() {
  const R = rng(77), tower = [], wall = [], loose = [], [ex, ez] = [-ux, -uz];
  layFace(R, tower, TAU * T.rb, () => T.h - .05, (s, y) => { const th = s / T.rb, r = towerR(y), x = Math.cos(th) * r, z = Math.sin(th) * r, [u, v] = towerUV(x, z); if (u < 0 && Math.abs(v) < T.passW / 2 + .12 && y < T.passH + .22) return null; if (Math.abs(v) < .9 && u < 0 && y > T.passH && y < T.passH + .22) return null; return { p: [x, y, z], yaw: Math.PI / 2 - th, tilt: .12 }; }, [.19, .44], [.12, .215]);
  // doorway: upright jambs, two long hammer-dressed lintel slabs
  const yE = Math.atan2(ex, ez), at = (u, v) => [-ux * -u - uz * v, uz * u + ux * v];
  for (const sd of [-1, 1]) for (let y = -.05; y < T.passH; y += .3) { const [x, z] = at(-towerR(y) + .16, sd * (T.passW / 2 + .15)); tower.push([x, y + .15, z, R(), ...qmul(yawQ(yE + R.normal(0, .05)), qax(1, 0, 0, -.1)), .19, .175, .24, 0]); }
  for (let k = 0; k < 2; k++) { const [x, z] = at(-towerR(T.passH) + .22 + k * .42, 0); tower.push([x, T.passH + .1, z, R(), ...yawQ(yE + .02), .86, .115, .27, 0]); }
  for (let i = 0; i < 190; i++) { const a = R() * TAU, r = i < 95 ? 3.38 - .3 * R() * R() : Math.sqrt(R()) * 3.3, x = Math.cos(a) * r, z = Math.sin(a) * r, [u, v] = towerUV(x, z); if (Math.abs(v) < .68 && u > .72 && u < 2.45) continue; const s = R.range(.1, .24); tower.push([x, T.h - (i < 95 ? .05 : .088) - R() * .02, z, R(), ...qmul(yawQ(R() * TAU), qax(1, 0, 0, R.normal(0, .1))), s, .07, s * .75, 0]); }
  for (let i = 0; i < T.steps; i++) { const [x, z] = at(T.u0 + (i + .5) * T.run + .05, R.normal(0, .01)); tower.push([x, (i + 1) * T.rise - .085, z, R(), ...yawQ(yE + Math.PI + R.normal(0, .02)), T.passW * .53, .1, .2, 1]); }   // treads
  const roofAt = u => u < T.u0 - .05 ? T.passH : Math.max(T.passH, (u - T.u0 + T.shaft) * slope);       // ceiling of passage and stair: long hammer-dressed slabs, stepped like the treads
  for (let u = -4.05; u < T.u0 - .1; u += .36) { const [x, z] = at(u, R.normal(0, .02)); tower.push([x, T.passH + .07, z, R(), ...yawQ(yE + R.normal(0, .04)), T.passW * .66, .11, .2, 1]); }
  for (let i = 0; i < T.steps; i++) { const u = T.u0 + (i - .2) * T.run, y = roofAt(u + .05); if (y > T.h - .3 || y <= T.passH + .01) continue; const [x, z] = at(u, R.normal(0, .015)); tower.push([x, y + .03, z, R(), ...yawQ(yE + R.normal(0, .03)), T.passW * .6, .1, .15, 1]); }
  // wall, both faces
  for (const sd of [-1, 1]) layFace(R, wall, WALL.L, s => WALL.height(s), (s, y) => { const q = wallPoint(clamp(s, 0, WALL.L - .01)), H = WALL.height(s), hw = wallHalf(y, H, s), nx = -q.tz * sd, nz = q.tx * sd, x = q.x + nx * hw, z = q.z + nz * hw; if (Math.hypot(x, z) < towerR(y) - .1) return null; return { p: [x, y + gWall(s), z], yaw: Math.atan2(nx, nz), tilt: .06 }; }, [.28, .62], [.17, .31]);
  for (let s = .2; s < WALL.L; s += R.range(.16, .3)) { const q = wallPoint(s), H = WALL.height(s), o = R.range(-.58, .58), x = q.x - q.tz * o, z = q.z + q.tx * o, k = R.range(.14, .3); if (Math.hypot(x, z) < 3.5) continue; wall.push([x, gWall(s) + H - .06 + R() * .08, z, R(), ...qmul(yawQ(R() * TAU), qax(1, 0, 0, R.normal(0, .16))), k * 1.15, k * .5, k * .85, 0]); }
  // rubble of the collapsed stretch and the worn ends
  const heap = (t, n, sp) => { for (let i = 0; i < n; i++) { const q = wallPoint(clamp(t + R.normal(0, sp), .1, WALL.L - .1)), o = R.normal(0, 1.9), x = q.x - q.tz * o, z = q.z + q.tx * o, k = R.range(.1, .32) * (R() < .1 ? 1.4 : 1); loose.push([x, ground(x, z) + k * .25 + Math.max(0, .55 - Math.abs(o) * .25) * R(), z, R(), ...qmul(yawQ(R() * TAU), qmul(qax(1, 0, 0, R.normal(0, .35)), qax(0, 0, 1, R.normal(0, .3)))), k, k * R.range(.45, .7), k * R.range(.65, .9), 0]); } };
  heap(WALL.breach, 420, 3.4); heap(3, 130, 5); heap(WALL.L - 3, 130, 5); for (let i = 0; i < 14; i++) heap(R() * WALL.L, 9, 2);
  // brook: boulders, cobbles on the banks, sills at every small cascade
  const sp = (t) => { const P = STREAM.P; let i = 0; while (i < P.length - 2 && P[i + 1][2] < t) i++; const f = clamp((t - P[i][2]) / (P[i + 1][2] - P[i][2])), dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz); return [P[i][0] + dx * f, P[i][1] + dz * f, dx / l, dz / l]; };
  const put = (x, z, k, yo = .2, flat = .6) => loose.push([x, ground(x, z) + k * yo, z, R(), ...qmul(yawQ(R() * TAU), qmul(qax(1, 0, 0, R.normal(0, .2)), qax(0, 0, 1, R.normal(0, .2)))), k, k * flat * R.range(.8, 1.15), k * R.range(.7, .95), 2]);
  for (const { s } of CASCADES) { const [x, z, tx, tz] = sp(s); for (let i = 0; i < 26; i++) { const o = R.range(-2.4, 2.4), a = R.normal(0, .42), k = R.range(.16, .46), px = x - tz * o + tx * a, pz = z + tx * o + tz * a; loose.push([px, mix(ground(px, pz), waterY(s - .8) - .1, Math.abs(o) < 1.5 ? .75 : .2) - k * .1, pz, R(), ...qmul(yawQ(R() * TAU), qax(1, 0, 0, R.normal(0, .15))), k, k * .62, k * .8, 2]); } }
  for (let i = 0; i < 620; i++) { const t = Math.pow(R(), .8) * 150, [x, z, tx, tz] = sp(t), o = R.sign() * (streamHalf(t) + R.normal(.2, .7)); put(x - tz * o, z + tx * o, Math.min(.75, .09 + .13 * -Math.log(1 - R() * .97))); }
  for (let i = 0; i < 210; i++) { const a = R() * TAU, r = SPRING.r + R.normal(.2, .8); put(SPRING.x + Math.cos(a) * r, SPRING.z + Math.sin(a) * r, Math.min(.95, .1 + .2 * -Math.log(1 - R() * .97))); }
  for (let i = 0; i < 16; i++) { const a = Math.PI + R.range(-.9, .9), r = SPRING.r + R.range(.4, 1.8); put(SPRING.x + Math.cos(a) * r, SPRING.z + Math.sin(a) * r, R.range(.5, 1.15), .25, .8); }            // ledge the spring issues from
  return { tower, wall, loose };
}
let GW = null; export function gWall(t) { if (!GW) { GW = []; for (let s = 0; s <= WALL.L + 1; s += 1) { const q = wallPoint(Math.min(s, WALL.L - .01)); GW.push(ground(q.x + q.tz * 1.05, q.z - q.tx * 1.05) * .5 + ground(q.x - q.tz * 1.05, q.z + q.tx * 1.05) * .5); } } const i = Math.min(Math.floor(t), GW.length - 2); return mix(GW[i], GW[i + 1], t - i); }
