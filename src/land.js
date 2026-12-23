// The Plains, as pure functions of position. Everything (meshes, tyres, trees, fences, radar)
// asks this module, so the world is seamless, endless and identical on every visit.
//
// The Public Land Survey grid gives the area its look: one-mile sections with a road on nearly
// every line. (u, v) is that survey grid; roads get gentle correction-line jogs from warp().
import { hash2, noise2, smooth, clamp, mod } from './util.js';

export const SEC = 1600, QTR = 800, PERIOD = 128;       // section, quarter section, world repeat (sections)
export const ROAD = { NONE: 0, GRAVEL: 1, PAVED: 2, HIGHWAY: 3 };
export const FIELD = { WHEAT_GREEN: 0, WHEAT_RIPE: 1, PASTURE: 2, TILLED: 3, CORN: 4, HAY: 5, CANOLA: 6, PIVOT: 7, TOWN: 8 };
export const land = { region: 'kansas', red: 0 };

const JOG = 4800, JOGW = 700;
function jog(t, s) {
  const c = Math.floor(t / JOG), f = t - c * JOG;
  const o = k => (k === 0 || k === -1) ? 0 : (hash2(k, s, 71) - .5) * 110;
  const a = o(c); return f > JOG - JOGW ? a + (o(c + 1) - a) * smooth(JOG - JOGW, JOG, f) : a;
}
export const warpX = z => jog(z, 1), warpZ = x => jog(x, 2);
export function toUV(x, z, out = [0, 0]) { out[0] = x - warpX(z); out[1] = z - warpZ(x); return out; }
export function fromUV(u, v, out = [0, 0]) {
  let x = u, z = v; for (let i = 0; i < 4; i++) { const nx = u + warpX(z); z = v + warpZ(x); x = nx; }
  out[0] = x; out[1] = z; return out;
}

const roadCache = new Map();
/** axis 0: north-south road on u = i*SEC, axis 1: east-west road on v = i*SEC */
export function roadType(axis, i) {
  i = mod(i, PERIOD); const k = axis * 1000 + i; let r = roadCache.get(k);
  if (r === undefined) {
    if (i % (axis ? 4 : 5) === 0) r = ROAD.HIGHWAY;
    else { const h = hash2(i, axis, 5); r = h < .16 ? ROAD.NONE : h < .80 ? ROAD.GRAVEL : ROAD.PAVED; }
    roadCache.set(k, r);
  }
  return r;
}
export const roadHalf = t => t === 3 ? 5.6 : t === 2 ? 3.5 : t === 1 ? 3.7 : 0;

export const isTown = (i, j) => mod(i, 5) === 0 && mod(j, 4) === 0 && (mod(i, PERIOD) === 5 && mod(j, PERIOD) === 0 || hash2(mod(i, PERIOD), mod(j, PERIOD), 9) < .7) && !(i === 0 && j === 0);

const fieldCache = new Map();
/** crop on quarter-section (qi, qj) */
export function fieldType(qi, qj) {
  const a = mod(qi, PERIOD * 2), b = mod(qj, PERIOD * 2), k = a * 4096 + b; let f = fieldCache.get(k);
  if (f === undefined) {
    const h = hash2(a, b, 21), si = Math.round(qi / 2), sj = Math.round(qj / 2);
    const nearTown = isTown(Math.floor((qi + 1) / 2), Math.floor((qj + 1) / 2)) && (mod(qi + 1, 2) + mod(qj + 1, 2) >= 0);
    if (nearTown) f = FIELD.TOWN;
    else if (land.region === 'oklahoma') f = h < .20 ? 1 : h < .32 ? 0 : h < .64 ? 2 : h < .82 ? 3 : h < .90 ? 5 : h < .95 ? 6 : 4;
    else f = h < .24 ? 1 : h < .43 ? 0 : h < .62 ? 2 : h < .74 ? 3 : h < .87 ? 4 : h < .94 ? 5 : h < .97 ? 6 : 7;
    fieldCache.set(k, f);
  }
  return f;
}
export function resetLand(region) { land.region = region; land.red = region === 'oklahoma' ? 1 : .12; fieldCache.clear(); steadCache.clear(); }

// ---- farmsteads: at most one per quarter section, on its east-west road frontage
const steadCache = new Map();
export function farmstead(qi, qj) {
  const k = qi * 65536 + qj; let s = steadCache.get(k);
  if (s === undefined) {
    s = null; const a = mod(qi, PERIOD * 2), b = mod(qj, PERIOD * 2), h = hash2(a, b, 31);
    const south = mod(qj, 2) === 0, line = south ? qj / 2 : (qj + 1) / 2, t = roadType(1, line), ft = fieldType(qi, qj);
    const start = (qi === 1 && qj === -1) || (qi === 3 && qj === 0) || (qi === 5 && qj === -1);
    if (t && ft !== FIELD.TOWN && ft !== FIELD.PIVOT && (h < .34 || start)) {
      const u = qi * QTR + 200 + hash2(a, b, 32) * 380, dir = south ? 1 : -1;       // dir: which side of the road the yard is on
      s = { u, v: line * SEC, dir, kind: start ? [0, 1, 0][(qi - 1) / 2] : hash2(a, b, 33) < .16 ? 2 : hash2(a, b, 34) < .5 ? 0 : 1, seed: (hash2(a, b, 35) * 1e9) | 0, depth: 95 + hash2(a, b, 36) * 40, half: 55 };
    }
    steadCache.set(k, s);
  }
  return s;
}

// ---- elevation
export function creek(x, z) { return Math.abs(noise2(x / 3900 + 41.3, z / 3900 - 17.7) + .12 * noise2(x / 700, z / 700)); }
export function baseHeight(x, z) {
  const c = creek(x, z);
  return 15 * noise2(x / 2900 + 3.1, z / 2900) + 6.5 * noise2(x / 1150, z / 1150 + 9.7) + 2.2 * noise2(x / 470 + 5, z / 470) - 6.5 * (1 - smooth(0, .13, c));
}
const uv = [0, 0];
const ditch = (d, w) => { const t = (d - w - .5) / 8.6; return t <= 0 || t >= 1 ? 0 : -1.05 * smooth(0, .42, t) * (1 - smooth(.5, 1, t)); };
const crown = (d, w) => d < w ? .10 * (1 - (d / w) * (d / w)) + .22 : .22 * (1 - smooth(w, w + 1.4, d));

export function groundHeight(x, z) {
  toUV(x, z, uv); const u = uv[0], v = uv[1];
  const i = Math.round(u / SEC), j = Math.round(v / SEC), du = Math.abs(u - i * SEC), dv = Math.abs(v - j * SEC);
  let h = baseHeight(x, z), quiet = 1;
  const tx = du < 40 ? roadType(0, i) : 0, tz = dv < 40 ? roadType(1, j) : 0;
  const wx = roadHalf(tx), wz = roadHalf(tz);
  if (tx) quiet = smooth(wx + 5, wx + 26, du); if (tz) quiet = Math.min(quiet, smooth(wz + 5, wz + 26, dv));
  const town = fieldType(Math.floor(u / QTR), Math.floor(v / QTR)) === FIELD.TOWN;
  if (town) quiet *= .15;
  else if (dv < 170 && quiet > 0 && roadType(1, j)) { const s = farmstead(Math.floor(u / QTR), Math.floor(v / QTR)); if (s && Math.abs(u - s.u) < 75) quiet *= 1 - .9 * (1 - smooth(48, 75, Math.abs(u - s.u))) * (1 - smooth(s.depth + 10, s.depth + 40, dv)); }
  if (quiet > 0) {
    h += quiet * (.42 * noise2(x / 43, z / 43) + .055 * noise2(x / 11 + 7, z / 11));
    if (!town) h -= quiet * 2.3 * (1 - smooth(.004, .016, creek(x, z)));       // creek channel
  }
  if (tx || tz) {
    let a = 0;
    if (tx) { const g = town ? .25 : 1; let k = g; if (tz) k *= smooth(wz + .5, wz + 5, dv); a += ditch(du, wx) * k; }
    if (tz) {
      let k = town ? .25 : 1; if (tx) k *= smooth(wx + .5, wx + 5, du);
      if (dv > wz && dv < wz + 10 && !town) {      // driveways cross the ditch on a culvert
        const s = farmstead(Math.floor(u / QTR), Math.floor(v / QTR)); if (s) k *= smooth(3, 6.5, Math.abs(u - s.u));
      }
      a += ditch(dv, wz) * k;
    }
    h += a + Math.max(tx ? crown(du, wx) : 0, tz ? crown(dv, wz) : 0);
  }
  return h;
}
export function groundNormal(x, z, out, e = .6) {
  const a = groundHeight(x - e, z), b = groundHeight(x + e, z), c = groundHeight(x, z - e), d = groundHeight(x, z + e);
  return out.set(a - b, 2 * e, c - d).normalize();
}

export const SURF = { ASPHALT: 0, GRAVEL: 1, GRASS: 2, CROP: 3, SOIL: 4, CONCRETE: 5 };
/** what is under a tyre or a boot */
export function surfaceAt(x, z) {
  toUV(x, z, uv); const u = uv[0], v = uv[1], i = Math.round(u / SEC), j = Math.round(v / SEC);
  const du = Math.abs(u - i * SEC), dv = Math.abs(v - j * SEC);
  const tx = du < 8 ? roadType(0, i) : 0, tz = dv < 8 ? roadType(1, j) : 0; let best = -1;
  if (tx && du < roadHalf(tx)) best = tx > 1 ? 0 : 1;
  if (tz && dv < roadHalf(tz)) best = tz > 1 || best === 0 ? 0 : 1;
  if (best >= 0) return best;
  const f = fieldType(Math.floor(u / QTR), Math.floor(v / QTR));
  if (f === FIELD.TOWN) { const m = townStreet(u, v); if (m) return SURF.ASPHALT; return SURF.GRASS; }
  const s = farmstead(Math.floor(u / QTR), Math.floor(v / QTR));
  if (s) { const a = (v - s.v) * s.dir; if ((Math.abs(u - s.u) < 3 && a < s.depth) || (Math.abs(u - s.u) < 20 && a > 45 && a < 82)) return SURF.GRAVEL; if (Math.abs(u - s.u) < s.half && a < s.depth + 30) return SURF.GRASS; }
  if (Math.min(du, dv) < 15) return SURF.GRASS;
  return f === FIELD.PASTURE || f === FIELD.HAY ? SURF.GRASS : f === FIELD.TILLED ? SURF.SOIL : SURF.CROP;
}
export const TOWN_BLOCK = 105, TOWN_R = 3;             // street spacing, blocks each way from the main crossing
export function townStreet(u, v) {
  const cu = Math.round(u / (SEC * 5)) * SEC * 5, cv = Math.round(v / (SEC * 4)) * SEC * 4, a = Math.abs(u - cu), b = Math.abs(v - cv), R = TOWN_BLOCK * TOWN_R + 4;
  if (a > R || b > R) return false;
  const e = t => { const k = Math.round(t / TOWN_BLOCK); return k > 0 && Math.abs(t - k * TOWN_BLOCK) < 4; }; return e(a) || e(b);
}
/** fields with a standing crop, for grass placement: [kind, height] */
export function coverAt(x, z) {
  toUV(x, z, uv); const u = uv[0], v = uv[1], i = Math.round(u / SEC), j = Math.round(v / SEC), du = Math.abs(u - i * SEC), dv = Math.abs(v - j * SEC);
  const wx = du < 40 ? roadHalf(roadType(0, i)) : 0, wz = dv < 40 ? roadHalf(roadType(1, j)) : 0;
  if (wx && du < wx + .5 || wz && dv < wz + .5) return 0;
  const qi = Math.floor(u / QTR), qj = Math.floor(v / QTR), f = fieldType(qi, qj);
  if (wx && du < wx + 9.6 || wz && dv < wz + 9.6) { const e = Math.min(wx ? du - wx : 99, wz ? dv - wz : 99); return packCover(noise2(x / 23, z / 23) > .1 ? 0 : 1, .18 + .42 * clamp((e - .4) / 3)); }
  if (f === FIELD.TOWN) return townStreet(u, v) ? 0 : packCover(0, .10);
  const s = farmstead(qi, qj);
  if (s) {
    const a = (v - s.v) * s.dir, b = Math.abs(u - s.u);
    if (b < 3.4 && a < s.depth || b < 21 && a > 44 && a < 83) return 0;
    if (b < s.half && a < s.depth + 30) return packCover(s.kind === 2 ? 1 : 0, s.kind === 2 ? .7 : .13);
  }
  switch (f) {
    case FIELD.WHEAT_GREEN: return packCover(4, .62);
    case FIELD.WHEAT_RIPE: return packCover(3, .78);
    case FIELD.CORN: { const r = mod(((qi ^ qj) & 1 ? u : v) + .38, .76); return Math.abs(r - .38) < .3 ? packCover(5, .85) : 0; }
    case FIELD.PASTURE: return packCover(noise2(x / 60, z / 60) > .05 ? 1 : 2, .30 + .22 * noise2(x / 17, z / 17));
    case FIELD.HAY: return packCover(0, .3);
    case FIELD.CANOLA: return packCover(6, .9);
    case FIELD.PIVOT: { const cx = (qi + .5) * QTR - u, cz = (qj + .5) * QTR - v; return cx * cx + cz * cz < 385 * 385 ? packCover(4, .6) : packCover(2, .35); }
    default: return noise2(x / 9, z / 9) > .55 ? packCover(7, .25) : 0;
  }
}
const packCover = (kind, h) => kind + 1 + clamp(h, 0, .98);
