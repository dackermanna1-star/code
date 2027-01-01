// Architectural plan: a 5-storey, single-entrance brick "khrushchyovka". Everything sits on a 0.5 m grid so
// walls, light transport, airflow and debris collision all share one lattice.
import { M } from '../engine/materials.js';

export const BX = 22, BZ = 11, H = 2.8, SLAB = .2, LEVELS = 5, GROUND = -1.0;
/** Shared simulation grid. Storey height = 5 cells. */
export const G = { ox: -2, oy: -2.8, oz: -2, cx: .5, cy: .56, cz: .5, nx: 52, ny: 35, nz: 30 };
export const gi = (i, j, k) => i + 53 * (j + 36 * k);      // face / cell index with +1 padding
export const GN = 53 * 36 * 31;

// ---- apartment templates: rects [x0,z0,x1,z1]; doors [x,z,dir,width,kind]; dir = direction the wall runs ----
// West apartments occupy x 0..9.5 (L-shape); east ones are mirrored. Front apartments occupy x 5.5..11.
const A = [
  { rooms: { hall: [[4, 5.5, 9.5, 7]], living: [[0, 0, 5.5, 5.5]], bed: [[0, 5.5, 4, 11]], bath: [[5.5, 7, 7, 9]], kitchen: [[7, 7, 9.5, 11]], kids: [[4, 9, 7, 11], [4, 7, 5.5, 9]] },
    doors: [[9.5, 6.28, 'z', .9, 'entry'], [4.72, 5.5, 'x', .8, 'int'], [4, 6.3, 'z', .8, 'int'], [6.38, 7, 'x', .7, 'bath'], [8, 7, 'x', .8, 'glass'], [4.8, 7, 'x', .8, 'int']] },
  { rooms: { hall: [[4, 5.5, 9.5, 7]], living: [[2.5, 0, 5.5, 5.5]], cabinet: [[0, 0, 2.5, 5.5]], bed: [[0, 5.5, 4, 11], [4, 8.5, 5.5, 11]], toilet: [[5.5, 7, 7, 8]], bath: [[5.5, 8, 7, 9.5]], store: [[4, 7, 5.5, 8.5]], kitchen: [[7, 7, 9.5, 11], [5.5, 9.5, 7, 11]] },
    doors: [[9.5, 6.28, 'z', .9, 'entry'], [4.72, 5.5, 'x', .8, 'glass'], [4, 6.3, 'z', .8, 'int'], [6.52, 7, 'x', .65, 'bath'], [7, 8.75, 'z', .65, 'bath'], [8, 7, 'x', .8, 'int'], [4.8, 7, 'x', .65, 'int'], [2.5, 3.9, 'z', .8, 'int']] },
  { rooms: { hall: [[6.5, 5.5, 9.5, 7]], living: [[0, 0, 5.5, 5.5]], bed: [[0, 5.5, 4, 11]], kitchen: [[4, 5.5, 6.5, 7], [4, 7, 8, 11], [8, 9, 9.5, 11]], bath: [[8, 7, 9.5, 9]] },
    doors: [[9.5, 6.28, 'z', .9, 'entry'], [6.5, 6.25, 'z', .95, 'arch'], [4.72, 5.5, 'x', .8, 'int'], [4, 6.3, 'z', .8, 'int'], [8.95, 7, 'x', .7, 'bath']] },
  { rooms: { hall: [[1.5, 5.5, 9.5, 6.5]], roomA: [[0, 0, 2.5, 5.5]], roomB: [[2.5, 0, 5.5, 5.5]], store: [[0, 5.5, 1.5, 6.5]], roomC: [[0, 6.5, 3.5, 11]], roomD: [[3.5, 6.5, 5.5, 11]], bath: [[5.5, 6.5, 7, 8.5]], toilet: [[5.5, 8.5, 7, 9.5]], kitchen: [[7, 6.5, 9.5, 11], [5.5, 9.5, 7, 11]] },
    doors: [[9.5, 6.0, 'z', .8, 'entry'], [1.98, 5.5, 'x', .75, 'int'], [3.9, 5.5, 'x', .8, 'int'], [1.5, 6, 'z', .65, 'int'], [2.4, 6.5, 'x', .8, 'int'], [4.5, 6.5, 'x', .8, 'int'], [6.25, 6.5, 'x', .65, 'bath'], [7, 9, 'z', .6, 'bath'], [8.2, 6.5, 'x', .8, 'int']] },
];
const B = [
  { rooms: { hall: [[8.5, 4, 11, 5.5], [10, 2.5, 11, 4]], living: [[5.5, 0, 8.5, 5.5]], bath: [[8.5, 2.5, 10, 4]], kitchen: [[8.5, 0, 11, 2.5]] },
    doors: [[10.22, 5.5, 'x', .9, 'entry'], [8.5, 4.75, 'z', .8, 'glass'], [9.4, 4, 'x', .65, 'bath'], [10.5, 2.5, 'x', .75, 'int']] },
  { rooms: { hall: [[8.5, 4, 11, 5.5]], living: [[5.5, 0, 8.5, 5.5], [8.5, 0, 11, 2.5], [10, 2.5, 11, 4]], bath: [[8.5, 2.5, 10, 4]] },
    doors: [[10.22, 5.5, 'x', .9, 'entry'], [8.5, 4.75, 'z', .95, 'arch'], [9.4, 4, 'x', .65, 'bath'], [10.5, 4, 'x', .8, 'arch']] },
  { rooms: { hall: [[9.5, 3.5, 11, 5.5]], living: [[5.5, 0, 8, 5.5]], store: [[8, 4, 9.5, 5.5]], bath: [[8, 2.5, 9.5, 4]], kitchen: [[8, 0, 11, 2.5], [9.5, 2.5, 11, 3.5]] },
    doors: [[10.22, 5.5, 'x', .9, 'entry'], [10.3, 3.5, 'x', .8, 'int'], [9.5, 4.75, 'z', .65, 'int'], [9.5, 3.0, 'z', .6, 'bath'], [8, 1.5, 'z', .8, 'glass']] },
];
// Facade openings are identical on every floor: [centre, width, kind]
const WIN_A_S = [[1.35, 1.4, 'win'], [4.05, 1.75, 'balcony']], WIN_A_N = [[1.75, 1.45, 'win'], [4.75, 1.0, 'win'], [8.3, 1.35, 'win']], WIN_B_S = [[6.95, 1.75, 'balcony'], [9.8, 1.2, 'win']];

/** Personality per flat: [template, theme, decay 0..1]. Order: west, front-left, front-right, east. */
const FLATS = [
  [[0, 'babushka', .25], [0, 'student', .45], [2, 'hoarder', .6], [1, 'family', .2]],
  [[1, 'musician', .35], [1, 'euro', 0], [0, 'alcoholic', .8], [3, 'communal', .6]],
  [[3, 'abandoned', 1], [2, 'babushka2', .3], [0, 'radio', .4], [0, 'professor', .25]],
  [[2, 'euroBig', .02], [0, 'fisher', .45], [1, 'artist', .3], [1, 'burnt', .9]],
  [[0, 'seventies', .2], [2, 'squat', .95], [1, 'gamer', .1], [2, 'renovation', .5]],
];
const WALLS = {   // theme -> finishes per room type: [wall, floor]
  babushka: { living: ['wpBurg', 'planksRed'], bed: ['wpFlower', 'planksRed'], kids: ['wpGreenD', 'planksRed'], kitchen: ['kitBlue', 'planksRed'], bath: ['bathBlue', 'metlakh'], hall: ['wpStripeR', 'planksRed'] },
  student: { living: ['wpCream', 'planksOchre'], kitchen: ['kitGreen', 'linoGreen'], bath: ['tileWhite', 'floorTile'], hall: ['paintYellow', 'lino'] },
  hoarder: { living: ['wp70g', 'parquetDk'], kitchen: ['kitOchre', 'lino'], bath: ['bathBlue', 'metlakh'], hall: ['wpStripeG', 'lino'] },
  family: { living: ['wpGold', 'parquet'], cabinet: ['wpKids', 'lino'], bed: ['wpPinkF', 'parquet'], kitchen: ['tileGreen', 'floorTile'], bath: ['tilePink', 'floorTileG'], hall: ['wpCream', 'parquet'] },
  musician: { living: ['wp70s', 'parquet'], cabinet: ['wpGreenD', 'parquet'], bed: ['wpBlueF', 'parquet'], kitchen: ['kitOchre', 'planksOchre'], bath: ['tileBlue', 'metlakh'], hall: ['wp70b', 'parquet'] },
  euro: { living: ['euroGrey', 'laminate'], bath: ['tileBlack', 'linoGrey'], hall: ['euroWhite', 'laminate'] },
  alcoholic: { living: ['wpStripeR', 'planksGrey'], kitchen: ['kitGreen', 'planksGrey'], bath: ['bathBlue', 'metlakh'], hall: ['paintRose', 'planksGrey'] },
  communal: { roomA: ['wpFlower', 'planksRed'], roomB: ['wp70b', 'planksOchre'], roomC: ['wpGreenD', 'planksRed'], roomD: ['wpStripeB', 'lino'], kitchen: ['paintMint', 'planksRed'], bath: ['bathBlue', 'metlakh'], toilet: ['kitGreen', 'metlakh'], hall: ['kitOchre', 'planksRed'] },
  abandoned: { roomA: ['wpCream', 'planksGrey'], roomB: ['wpStripeG', 'planksGrey'], roomC: ['wpFlower', 'planksGrey'], roomD: ['paintBlue', 'planksGrey'], kitchen: ['kitBlue', 'metlakh'], bath: ['tileWhite', 'metlakh'], toilet: ['bathBlue', 'metlakh'], hall: ['paintYellow', 'planksGrey'] },
  babushka2: { living: ['wpGold', 'planksRed'], kitchen: ['tileBlue', 'planksRed'], bath: ['bathBlue', 'metlakh'], hall: ['wpPinkF', 'planksRed'] },
  radio: { living: ['wp70b', 'parquetDk'], kitchen: ['kitBlue', 'lino'], bath: ['tileWhite', 'metlakh'], hall: ['paintMint', 'lino'] },
  professor: { living: ['wpGreenD', 'parquet'], bed: ['wpStripeB', 'parquet'], kids: ['wpCream', 'parquet'], kitchen: ['tileWhite', 'metlakh'], bath: ['tileBlue', 'floorTile'], hall: ['wpStripeG', 'parquet'] },
  euroBig: { living: ['euroWhite', 'laminate'], bed: ['euroTerra', 'laminate'], kitchen: ['euroGrey', 'laminate'], bath: ['tileBlack', 'linoGrey'], hall: ['euroWhite', 'linoGrey'] },
  fisher: { living: ['wpStripeB', 'planksOchre'], kitchen: ['kitBlue', 'linoGrey'], bath: ['tileGreen', 'metlakh'], hall: ['wp70g', 'planksOchre'] },
  artist: { living: ['euroWhite', 'planksGrey'], bath: ['tileBlue', 'floorTile'], hall: ['paintBlue', 'planksGrey'] },
  burnt: { living: ['wpCream', 'parquetDk'], cabinet: ['wpFlower', 'parquetDk'], bed: ['wpBlueF', 'parquetDk'], kitchen: ['kitGreen', 'metlakh'], bath: ['tileWhite', 'metlakh'], hall: ['wpStripeG', 'parquetDk'] },
  seventies: { living: ['wp70s', 'parquet'], bed: ['wp70g', 'parquet'], kids: ['wpKids', 'lino'], kitchen: ['wp70b', 'lino'], bath: ['tilePink', 'floorTile'], hall: ['wp70s', 'lino'] },
  squat: { living: ['wpStripeG', 'planksGrey'], kitchen: ['kitOchre', 'planksGrey'], bath: ['bathBlue', 'metlakh'], hall: ['paintBlue', 'planksGrey'] },
  gamer: { living: ['euroGrey', 'laminate'], bath: ['tileWhite', 'linoGrey'], hall: ['euroWhite', 'laminate'] },
  renovation: { living: ['gypsum', 'screed'], bed: ['euroWhite', 'laminate'], kitchen: ['gypsum', 'screed'], bath: ['tileWhite', 'screed'], hall: ['white', 'screed'] },
};

export function buildPlan() {
  const rooms = [], at = [], doors = [], windows = [], nx = BX * 2, nz = BZ * 2;
  const mk = (level, type, rects, o = {}) => {
    const r = { id: rooms.length, level, type, rects, apt: null, decay: .5, theme: '', ...o };
    r.x0 = Math.min(...rects.map(q => q[0])); r.z0 = Math.min(...rects.map(q => q[1])); r.x1 = Math.max(...rects.map(q => q[2])); r.z1 = Math.max(...rects.map(q => q[3])); r.y0 = level * H; r.y1 = r.y0 + H;
    r.area = rects.reduce((a, q) => a + (q[2] - q[0]) * (q[3] - q[1]), 0);
    rooms.push(r); const g = at[level + 1] ||= new Int16Array(nx * nz).fill(-1);
    for (const [x0, z0, x1, z1] of rects) for (let k = z0 * 2; k < z1 * 2; k++) for (let i = x0 * 2; i < x1 * 2; i++) g[i + k * nx] = r.id;
    return r;
  };
  const mirR = r => [BX - r[2], r[1], BX - r[0], r[3]];
  for (let l = 0; l < LEVELS; l++) {
    const st = mk(l, 'stair', [[9.5, 5.5, 12.5, 11]], { wall: M[l % 2 ? 'stairTeal' : 'stairGreen'], floor: M.metlakh, decay: .55 }); st.slabRects = [[9.5, 5.5, 12.5, 7]];
    FLATS[l].forEach(([tpl, theme, decay], n) => {
      const T = (n === 0 || n === 3 ? A : B)[tpl], mir = n >= 2, fin = WALLS[theme], apt = { n: l * 4 + n + 1, level: l, side: n, theme, decay, rooms: {}, mir };
      for (const [type, rects] of Object.entries(T.rooms)) {
        const f = fin[type] || fin[{ toilet: 'bath', store: 'hall', kids: 'bed', cabinet: 'living' }[type]] || fin.living;
        const r = mk(l, type, mir ? rects.map(mirR) : rects, { apt, theme, decay, wall: M[f[0]], floor: M[f[1]] }); apt.rooms[type] = r;
      }
      for (const [x, z, dir, w, kind] of T.doors) doors.push({ level: l, x: mir ? BX - x : x, z, dir, w, kind, apt, mir });
      const sideA = n === 0 || n === 3;
      for (const [c, w, kind] of sideA ? WIN_A_S : WIN_B_S) windows.push({ level: l, x: mir ? BX - c : c, z: 0, dir: 'x', w, kind, apt, mir });
      if (sideA) for (const [c, w, kind] of WIN_A_N) windows.push({ level: l, x: mir ? BX - c : c, z: BZ, dir: 'x', w, kind, apt, mir });
      (buildPlan.apts ||= []).push(apt);
    });
    if (l < LEVELS - 1) { windows.push({ level: l, x: 11, z: BZ, dir: 'x', w: 1.45, kind: 'stair', v0: 2.15, v1: 2.8 }); windows.push({ level: l + 1, x: 11, z: BZ, dir: 'x', w: 1.45, kind: 'stairUp', v0: 0, v1: .36 }); } // half-landing windows straddle storeys
  }
  // basement
  const bw = { wall: M.basementW, floor: M.screed, decay: .8, theme: 'basement' };
  for (const [x0, x1, t] of [[0, 5.5, 'cellar'], [5.5, 11, 'boiler'], [11, 16.5, 'workshop'], [16.5, 22, 'cellar']]) mk(-1, t, [[x0, 0, x1, 5.5]], bw);
  mk(-1, 'bcorr', [[0, 5.5, 9.5, 7], [12.5, 5.5, 22, 7], [9.5, 5.5, 12.5, 11]], bw);
  for (const [x0, x1, t] of [[0, 5, 'sheds'], [5, 9.5, 'electric'], [12.5, 17, 'pipes'], [17, 22, 'sheds']]) mk(-1, t, [[x0, 7, x1, 11]], bw);
  for (const x of [2.7, 8.2, 13.8, 19.3]) doors.push({ level: -1, x, z: 5.5, dir: 'x', w: .9, kind: 'cellar' });
  for (const x of [2.5, 7.2, 14.8, 19.5]) doors.push({ level: -1, x, z: 7, dir: 'x', w: .9, kind: 'cellar' });
  for (const x of [2.7, 8.2, 13.8, 19.3]) windows.push({ level: -1, x, z: 0, dir: 'x', w: .7, kind: 'vent', v0: 1.95, v1: 2.35 });
  for (const x of [2.5, 7.2, 14.8, 19.5]) windows.push({ level: -1, x, z: BZ, dir: 'x', w: .7, kind: 'vent', v0: 1.95, v1: 2.35 });
  const roof = mk(LEVELS, 'roof', [[0, 0, BX, BZ]], { wall: M.facade, floor: M.bitumen, decay: .6 });
  return { rooms, at, doors, windows, roof, nx, nz, apts: buildPlan.apts.splice(0) };
}

/** Turns room adjacency into wall segments with clean junctions. */
export function extractWalls(plan) {
  const { at, nx, nz, rooms } = plan, out = [];
  const R = (l, i, k) => i < 0 || k < 0 || i >= nx || k >= nz ? -1 : at[l + 1][i + k * nx];
  for (let l = -1; l < LEVELS; l++) {
    const kindOf = (a, b, axis, line, t) => {
      if (a === b) return null; if (a < 0 || b < 0) return 'ext';
      const s = axis === 2 ? line === 11 : line === 11 || line === 33 || line === 22 ? t < 11 : (line === 19 || line === 25) ? t >= 11 : false;
      if (s) return 'str'; const ta = rooms[a].type, tb = rooms[b].type; return l < 0 ? 'bas' : /bath|toilet/.test(ta + tb) ? 'wet' : 'gyp';
    };
    const TH = { ext: l < 0 ? .4 : .38, str: .25, wet: .12, gyp: .1, bas: .12 };
    const X = (i, k) => i < 0 || i >= nx ? null : kindOf(R(l, i, k - 1), R(l, i, k), 2, k, i), Z = (i, k) => k < 0 || k >= nz ? null : kindOf(R(l, i - 1, k), R(l, i, k), 0, i, k);
    const end = (self, col, p1, p2, isX) => { // returns extension (+) or trim (-) at a node
      const t = TH[self], tp = Math.max(p1 ? TH[p1] : 0, p2 ? TH[p2] : 0); if (!tp) return 0;
      const through = t > tp + 1e-3 || (Math.abs(t - tp) < 1e-3 && isX); return through ? (col ? 0 : tp / 2) : -tp / 2;
    };
    for (let k = 0; k <= nz; k++) for (let i = 0; i < nx;) {
      const t = X(i, k); if (!t) { i++; continue; } const a = R(l, i, k), b = R(l, i, k - 1); let e = i + 1; while (e < nx && X(e, k) === t && R(l, e, k) === a && R(l, e, k - 1) === b) e++;
      out.push({ level: l, axis: 2, kind: t, th: TH[t], line: k / 2, a0: i / 2 - end(t, X(i - 1, k), Z(i, k - 1), Z(i, k), true), a1: e / 2 + end(t, X(e, k), Z(e, k - 1), Z(e, k), true), g0: i / 2, g1: e / 2, roomA: a, roomB: b }); i = e;
    }
    for (let i = 0; i <= nx; i++) for (let k = 0; k < nz;) {
      const t = Z(i, k); if (!t) { k++; continue; } const b = R(l, i, k), a = R(l, i - 1, k); let e = k + 1; while (e < nz && Z(i, e) === t && R(l, i, e) === b && R(l, i - 1, e) === a) e++;
      out.push({ level: l, axis: 0, kind: t, th: TH[t], line: i / 2, a0: k / 2 - end(t, Z(i, k - 1), X(i - 1, k), X(i, k), false), a1: e / 2 + end(t, Z(i, e), X(i - 1, e), X(i, e), false), g0: k / 2, g1: e / 2, roomA: a, roomB: b }); k = e;
    }
  }
  return out;
}
