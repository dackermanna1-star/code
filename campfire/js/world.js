// Builds the voxel forest. Output is one RG8 volume:
//   R = material id (0 is air), G = Chebyshev distance to the nearest non-air voxel.
// The distance lets the ray marcher leap over empty space in a single step.

export const SIZE = { x: 256, y: 96, z: 256 };
export const WATER_TOP = 13;            // y of the pond's surface
export const FIRE = { x: 128.5, y: 16, z: 128.5 };

// name: [albedo (sRGB hex), emission strength, per-voxel brightness variation]
const PALETTE = {
  grass:   ['#4f7d2c', 0, .34], grass2:  ['#739a35', 0, .30], dirt:    ['#6b4a2f', 0, .30],
  stone:   ['#8a8b90', 0, .26], moss:    ['#66754a', 0, .30], bark:    ['#5b3d28', 0, .36],
  bark2:   ['#7a5638', 0, .30], pine:    ['#2f6340', 0, .40], pine2:   ['#437a45', 0, .36],
  oak:     ['#5e8c2f', 0, .38], autumn:  ['#c9742a', 0, .36], birch:   ['#d9d4c4', 0, .12],
  birch2:  ['#3a3530', 0, .20], water:   ['#0c1c20', 0, 0],   wood:    ['#c39a62', 0, .20],
  coal:    ['#ff5a14', 5, .85], char:    ['#2a211d', 0, .40], canvas:  ['#d8b26a', 0, .10],
  stripe:  ['#b5472f', 0, .12], glow:    ['#35e0c8', 1.1, .3], stem:   ['#d9d2bd', 0, .15],
  redcap:  ['#c92f2a', 0, .12], white:   ['#efe9dc', 0, .08], yellow:  ['#f2c535', 0, .14],
  violet:  ['#8f62d6', 0, .16], fox:     ['#d96a22', 0, .16], dark:    ['#2b2220', 0, .20],
  metal:   ['#aeb4bb', 0, .06], sand:    ['#b79c6c', 0, .20], lily:    ['#3f8a47', 0, .20],
  pink:    ['#f08fb0', 0, .12], lamp:    ['#ffc061', 7, .10], path:    ['#8b6a45', 0, .26],
  fern:    ['#4a9040', 0, .34], birchleaf: ['#d8b338', 0, .30],
};
export const MAT = {};
Object.keys(PALETTE).forEach((k, i) => { MAT[k] = i + 1; });

export function paletteData() {
  const lin = c => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  const base = new Float32Array(64 * 4), vary = new Float32Array(64);
  Object.values(PALETTE).forEach(([hex, emit, v], i) => {
    const n = parseInt(hex.slice(1), 16), o = (i + 1) * 4;
    base[o] = lin((n >> 16) / 255); base[o + 1] = lin((n >> 8 & 255) / 255);
    base[o + 2] = lin((n & 255) / 255); base[o + 3] = emit;
    vary[i + 1] = v;
  });
  return { base, vary };
}

export function buildWorld(seed = 7) {
  const { x: X, y: Y, z: Z } = SIZE, M = MAT;
  const id = new Uint8Array(X * Y * Z), ground = new Uint8Array(X * Z);
  const at = (x, y, z) => x + X * (y + Y * z);
  const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < X && y < Y && z < Z;
  const set = (x, y, z, m) => { x |= 0; y |= 0; z |= 0; if (inside(x, y, z)) id[at(x, y, z)] = m; };
  const put = (x, y, z, m) => { x |= 0; y |= 0; z |= 0; if (inside(x, y, z) && !id[at(x, y, z)]) id[at(x, y, z)] = m; };
  const get = (x, y, z) => (inside(x, y, z) ? id[at(x, y, z)] : 0);

  let s = seed >>> 0;
  const rnd = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = (...a) => a[rnd() * a.length | 0];
  const h2 = (x, z) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + seed * 9176 | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const noise = (x, z) => {
    const xi = Math.floor(x), zi = Math.floor(z), f = x - xi, g = z - zi;
    const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
    return (h2(xi, zi) * (1 - u) + h2(xi + 1, zi) * u) * (1 - v) + (h2(xi, zi + 1) * (1 - u) + h2(xi + 1, zi + 1) * u) * v;
  };
  const smooth = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };

  // --- terrain ------------------------------------------------------------
  const G = 14;                                            // clearing floor
  const pond = (x, z) => Math.hypot((x - 141) / 26, (z - 171) / 21) + (noise(x / 9, z / 9) - .5) * .42;
  const clearing = (x, z) => Math.min(Math.hypot(x - 128, z - 128) / 45, Math.hypot(x - 145, (z - 186) * .8) / 37);
  const trail = (x, z) => Math.abs(z - 128 - (x - 128) * -.35 - Math.sin(x * .06) * 7);
  for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) {
    const c = clearing(x, z), p = pond(x, z);
    let h = G + smooth(.85, 2.6, c) * (6 + 15 * noise(x / 34, z / 34)) + (noise(x / 11, z / 11) - .5) * 3 * smooth(.6, 1.4, c);
    if (p < 1.12) h = Math.min(h, G - 7 * smooth(1.12, .35, p));
    h = Math.round(h);
    ground[x + X * z] = h;
    const wet = p < 1.22, onPath = x > 128 && trail(x, z) < 3.2 + noise(x / 5, z / 5) * 2 && !wet;
    const nearFire = Math.hypot(x - 128, z - 128) < 10 + noise(x / 4, z / 4) * 5;
    for (let y = 0; y <= h; y++) {
      let m = y < h - 3 ? M.stone : M.dirt;
      if (y === h) m = wet ? (noise(x / 4, z / 4) > .62 ? M.stone : M.sand) : nearFire ? (h2(x, z) > .8 ? M.char : M.dirt) : onPath ? M.path : noise(x / 7, z / 7) > .55 ? M.grass2 : M.grass;
      set(x, y, z, m);
    }
    for (let y = h + 1; y < WATER_TOP; y++) if (p < 1.3) set(x, y, z, M.water);
  }
  const floor = (x, z) => ground[Math.min(X - 1, Math.max(0, x | 0)) + X * Math.min(Z - 1, Math.max(0, z | 0))];

  // --- shapes -------------------------------------------------------------
  const blob = (cx, cy, cz, rx, ry, rz, mat, rough = 0, holes = 0) => {
    for (let z = Math.floor(cz - rz); z <= cz + rz; z++) for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2;
      if (d < 1 - rnd() * rough && rnd() >= holes) put(x, y, z, typeof mat === 'function' ? mat(x, y, z) : mat);
    }
  };
  const beam = (a, b, r, mat, cap) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.ceil(L * 2);
    const R = Math.ceil(r);
    for (let i = 0; i <= n; i++) {
      const t = i / n, c = a.map((v, k) => v + (b[k] - v) * t), end = cap && (i < 2 || i > n - 2);
      for (let z = -R; z <= R; z++) for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++)
        if (x * x + y * y + z * z <= r * r + .2) set(Math.round(c[0] + x), Math.round(c[1] + y), Math.round(c[2] + z), end && x * x + y * y + z * z < r * r * .75 ? cap : mat);
    }
  };

  // --- trees --------------------------------------------------------------
  const trunk = (x, z, y0, h, r, mat) => {
    for (let y = -2; y < h; y++) {
      const rr = r * (1 - .55 * y / h) + (y < 3 ? (3 - y) * .35 : 0), R = Math.ceil(rr);
      for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dz * dz <= rr * rr + .3) set(x + dx, y0 + y, z + dz, mat(y));
    }
  };
  const pine = (x, z) => {
    const y0 = floor(x, z) + 1, h = 36 + rnd() * 26, R = 7.5 + h * .085 + rnd() * 2, tier = 5 + rnd() * 2, from = 6 + rnd() * 7;
    trunk(x, z, y0, h - 3, 2, () => (rnd() > .7 ? M.bark2 : M.bark));
    for (let y = from; y < h + 1; y++) {
      const f = (y - from) / (h - from), saw = 1 - ((y - from) % tier) / tier;
      const r = R * (1 - f) ** .85 * (.5 + .5 * saw) + .6, C = Math.ceil(r);
      for (let dz = -C; dz <= C; dz++) for (let dx = -C; dx <= C; dx++) {
        const d = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
        if (d < r * (.84 + .16 * Math.sin(a * 5 + y * .7 + x)) && rnd() > .1 + .22 * (d / r)) put(x + dx, y0 + y - (d > r * .7 ? 1 : 0), z + dz, rnd() > .72 ? M.pine2 : M.pine);
      }
    }
  };
  const oak = (x, z) => {
    const y0 = floor(x, z) + 1, h = 17 + rnd() * 9, leaf = rnd() < .3 ? M.autumn : M.oak;
    trunk(x, z, y0, h, 2.5, () => (rnd() > .6 ? M.bark2 : M.bark));
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + rnd(), l = 4 + rnd() * 5, X1 = x + Math.cos(a) * l, Z1 = z + Math.sin(a) * l, Y1 = y0 + h + rnd() * 7 - 1;
      beam([x, y0 + h - 5, z], [X1, Y1, Z1], .8, M.bark);
      const r = 5 + rnd() * 3; blob(X1, Y1 + 1, Z1, r, r * .72, r, () => (leaf === M.oak && rnd() > .8 ? M.grass2 : leaf), .35, .16);
    }
    blob(x, y0 + h + 7, z, 7, 5, 7, leaf, .35, .16);
  };
  const birch = (x, z) => {
    const y0 = floor(x, z) + 1, h = 27 + rnd() * 12;
    trunk(x, z, y0, h, 1.4, () => (rnd() > .84 ? M.birch2 : M.birch));
    for (let i = 0; i < 7; i++) blob(x + (rnd() - .5) * 7, y0 + h * (.55 + i * .075), z + (rnd() - .5) * 7, 4 + rnd() * 1.5, 3, 4 + rnd() * 1.5, M.birchleaf, .5, .3);
  };
  const trees = [];
  const plant = (kind, x, z, gap) => {
    if (trees.some(t => Math.hypot(t[0] - x, t[1] - z) < gap)) return;
    trees.push([x, z]); kind(x, z);
  };
  // hand-placed frame around the clearing, then the forest at random
  [[pine, 92, 88], [birch, 107, 80], [pine, 128, 76], [birch, 146, 81], [oak, 171, 92], [pine, 184, 116], [pine, 79, 128], [birch, 78, 146], [pine, 92, 168], [oak, 188, 150], [pine, 104, 190]].forEach(t => plant(t[0], t[1], t[2], 5));
  for (let i = 0; i < 2600; i++) {
    const x = 6 + rnd() * (X - 12) | 0, z = 6 + rnd() * (Z - 12) | 0, c = clearing(x, z);
    if (c < 1.14 || pond(x, z) < 1.5 || (x > 128 && x < 215 && trail(x, z) < 6)) continue;
    const k = rnd(); plant(k < .66 ? pine : k < .84 ? oak : birch, x, z, 12.5);
  }

  // --- camp ---------------------------------------------------------------
  const cx = 128, cz = 128, g = G + 1;
  blob(cx, G, cz, 5.4, 2.1, 5.4, () => (rnd() > .42 ? M.coal : M.char), .2);
  for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283; blob(cx + Math.cos(a) * 7.4, g, cz + Math.sin(a) * 7.4, 1.9 + rnd() * .4, 1.7 + rnd() * .7, 1.9 + rnd() * .4, rnd() > .7 ? M.moss : M.stone); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + .4; beam([cx + Math.cos(a) * 5, g, cz + Math.sin(a) * 5], [cx - Math.cos(a) * .8, g + 4.5, cz - Math.sin(a) * .8], .9, M.char); }

  const seat = (x, z, dx, dz) => beam([x - dx, g + 1.4, z - dz], [x + dx, g + 1.4, z + dz], 2.4, M.bark, M.wood);
  seat(149, 122, 2, 8); seat(128, 107, 8, 1); seat(112, 147, 7, 5);

  // tent, opening towards the fire (+x), with a lantern inside
  const tx = 86, tz = 118, len = 21, hw = 11, th = 15;
  for (let x = 0; x < len; x++) for (let y = 0; y < th; y++) {
    const w = hw * (1 - y / th);
    for (let q = 0; q < 2; q++) for (const sgn of [-1, 1]) set(tx + x, g + y, tz + sgn * Math.max(0, Math.round(w - q)), (x / 3 | 0) % 3 === 1 ? M.stripe : M.canvas);
    if (x < 1) for (let dz = -Math.round(w); dz <= w; dz++) set(tx + x, g + y, tz + dz, M.canvas);
    for (let dz = -Math.round(w) + 2; dz < w - 1; dz++) if (x > 0) set(tx + x, g + y, tz + dz, 0);
  }
  beam([tx + len, g, tz], [tx + len, g + th, tz], .4, M.bark2);
  for (let x = 2; x < 16; x++) for (let z = -7; z < -1; z++) set(tx + x, g, tz + z, x < 5 ? M.white : M.stripe);
  for (let y = 0; y < 3; y++) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) set(tx + 11 + a, g + y, tz + 3 + b, y ? M.lamp : M.dark);

  // sitting fox, facing the fire
  { const x = 108, z = 133, f = (a, b, c, m) => set(x + a, g + b, z + c, m);
    for (let dx = -1; dx < 12; dx++) for (let dz = -4; dz < 5; dz++) for (let y = 0; y < 14; y++) f(dx - 5, y, dz, 0);
    blob(x, g + 2.4, z, 3.6, 3, 2.9, M.fox); blob(x + 2, g + 4.6, z, 2.3, 3.8, 2.2, M.fox);
    for (let y = 2; y < 7; y++) for (let c = -1; c < 2; c++) f(4, y, c, M.white);
    for (const c of [-1, 1]) { for (let y = 0; y < 3; y++) f(4, y, c, M.dark); f(5, 0, c, M.dark); }
    for (let a = 1; a < 6; a++) for (let y = 7; y < 11; y++) for (let c = -2; c < 3; c++) f(a, y, c, y === 7 && a > 2 ? M.white : M.fox);
    for (let c = -1; c < 2; c++) for (let a = 6; a < 8; a++) { f(a, 7, c, M.white); f(a, 8, c, M.fox); }
    f(8, 8, 0, M.dark); f(8, 7, 0, M.white);
    for (const c of [-2, 2]) { f(5, 9, c, M.dark); f(2, 11, c, M.fox); f(3, 11, c, M.fox); f(2, 12, c, M.dark); }
    blob(x - 4, g + 1.6, z + 2, 3.4, 1.7, 1.8, M.fox); f(-7, 1, 2, M.white); f(-7, 2, 2, M.white); f(-8, 1, 2, M.white); f(-8, 2, 2, M.white); }

  // kettle on a flat rock: a real mirror for the flames
  blob(141, g, 138, 3.4, 1.6, 3.4, M.stone);
  blob(141, g + 4, 138, 3.1, 2.7, 3.1, M.metal); set(141, g + 7, 138, M.dark);
  for (const c of [-1, 0, 1]) set(141 + c * 2, g + 8 + (c ? 0 : 1), 138, M.dark); set(140, g + 9, 138, M.dark); set(142, g + 9, 138, M.dark);
  set(138, g + 5, 138, M.metal); set(137, g + 6, 138, M.metal);

  // jetty into the pond
  for (let x = 109; x < 133; x++) for (let z = 170; z < 176; z++) { set(x, G + 1, z, x % 3 === 0 ? M.bark : M.bark2); for (let y = 2; y < 6; y++) if (get(x, G + y, z)) set(x, G + y, z, 0); }
  for (const x of [120, 131]) for (const z of [169, 176]) for (let y = floor(x, z); y < G + 5; y++) set(x, y, z, M.bark);

  // stump, boulders, fallen trunk
  for (let y = 0; y < 5; y++) for (let a = -4; a < 5; a++) for (let b = -4; b < 5; b++) if (a * a + b * b < 14 + (y < 1 ? 5 : 0)) set(158 + a, g + y, 105 + b, y === 4 ? (Math.round(Math.hypot(a, b)) % 2 ? M.wood : M.bark2) : M.bark);
  const rock = (x, z, r) => blob(x, floor(x, z), z, r, r * .8, r * .85, (a, y) => (y > floor(x, z) + r * .35 && rnd() > .35 ? M.moss : M.stone), .12);
  rock(168, 160, 5); rock(173, 166, 3.5); rock(116, 162, 3.4); rock(163, 188, 4); rock(96, 144, 4.5); rock(170, 122, 4); rock(108, 96, 4);
  beam([152, 92 * 0 + g + 2, 94], [170, g + 4, 86], 2.4, M.bark, M.wood);

  // --- small growth -------------------------------------------------------
  const lights = [{ p: [tx + 12, g + 3.5, tz + 4], r: 1.2, c: [1, .56, .2], i: 26 }];
  const soil = (x, z) => { const y = floor(x, z), m = get(x, y, z); return (m === M.grass || m === M.grass2) && !get(x, y + 1, z) ? y + 1 : 0; };
  const glowCaps = [[166, 140], [100, 157], [152, 101], [121, 90], [176, 178]];
  glowCaps.forEach(([gx, gz]) => {
    let n = 0, px = 0, py = 0, pz = 0;
    for (let i = 0; i < 40 && n < 4; i++) {
      const x = gx + (rnd() - .5) * 9 | 0, z = gz + (rnd() - .5) * 9 | 0, y = soil(x, z), h = 2 + (rnd() * 3 | 0); if (!y) continue;
      for (let k = 0; k < h; k++) set(x, y + k, z, M.stem);
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) set(x + a, y + h, z + b, M.glow); set(x, y + h + 1, z, M.glow);
      n++; px += x + .5; py += y + h - .6; pz += z + .5;
    }
    if (n) lights.push({ p: [px / n, py / n, pz / n], r: 2, c: [.1, .95, .78], i: 7 });
  });
  for (let i = 0; i < 26; i++) { const x = 70 + rnd() * 120 | 0, z = 74 + rnd() * 125 | 0, y = soil(x, z); if (!y || rnd() < .3) continue; set(x, y, z, M.stem); set(x, y + 1, z, M.stem); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) set(x + a, y + 2, z + b, (a + b) % 2 ? M.redcap : rnd() > .6 ? M.white : M.redcap); set(x, y + 3, z, M.redcap); }
  for (let i = 0; i < 230; i++) { const x = rnd() * X | 0, z = rnd() * Z | 0, y = soil(x, z); if (!y || clearing(x, z) < .8) continue; for (let k = 0; k < 7; k++) { const a = k * .9 + rnd(), l = 2 + rnd() * 3; for (let t = 0; t < l; t++) put(x + Math.cos(a) * t, y + Math.sin(t / l * 2.6) * 3, z + Math.sin(a) * t, M.fern); } }
  for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) {
    const y = soil(x, z); if (!y) continue;
    const d = noise(x / 8 + 40, z / 8), r = rnd();
    if (r < d * .34) { const h = r < d * .06 ? 3 : r < d * .16 ? 2 : 1; for (let k = 0; k < h; k++) set(x, y + k, z, d > .55 ? M.grass2 : M.grass); }
    else if (r > .988) { set(x, y, z, M.fern); if (rnd() > .4) set(x, y + 1, z, M.fern); set(x, y + 1 + (rnd() > .5), z, pick(M.yellow, M.violet, M.white, M.pink)); }
  }
  // reeds and lily pads
  for (let i = 0; i < 5200; i++) {
    const x = 112 + rnd() * 62 | 0, z = 150 + rnd() * 46 | 0, p = pond(x, z), y = floor(x, z);
    if (p > .98 && p < 1.16 && rnd() < .16 && (x < 121 || x > 163)) { const h = 4 + rnd() * 5; for (let k = 1; k < h; k++) if (!get(x, y + k, z) || get(x, y + k, z) === M.water) set(x, y + k, z, k > h - 2 ? M.bark : M.fern); }
  }
  for (const [x, z, r] of [[152, 180, 3], [158, 175, 2.4], [147, 184, 2], [131, 182, 2.6], [161, 181, 1.9]]) {
    for (let a = -3; a < 4; a++) for (let b = -3; b < 4; b++) if (a * a + b * b < r * r && !(a > 0 && Math.abs(b) < 1) && get(x + a, WATER_TOP - 1, z + b) === M.water) set(x + a, WATER_TOP, z + b, M.lily);
    if (r > 2.3) { set(x - 1, WATER_TOP + 1, z, M.pink); set(x - 1, WATER_TOP + 2, z, M.white); set(x - 2, WATER_TOP + 1, z, M.pink); set(x - 1, WATER_TOP + 1, z + 1, M.pink); set(x - 1, WATER_TOP + 1, z - 1, M.pink); }
  }

  // --- distance field: exact chessboard metric in two sweeps ---------------
  const D = new Uint8Array(id.length), row = X, slab = X * Y;
  for (let i = 0; i < D.length; i++) D[i] = id[i] ? 0 : 60;
  const near = [];
  for (let dz = -1; dz <= 0; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dz < 0 || dy < 0 || (dy === 0 && dx < 0)) near.push([dx, dy, dz, dx + row * dy + slab * dz]);
  const sweep = dir => {
    for (let a = 0; a < Z; a++) for (let b = 0; b < Y; b++) for (let c = 0; c < X; c++) {
      const z = dir > 0 ? a : Z - 1 - a, y = dir > 0 ? b : Y - 1 - b, x = dir > 0 ? c : X - 1 - c, i = x + row * y + slab * z;
      let v = D[i]; if (v < 2) { if (v === 0) continue; }
      if (x > 0 && y > 0 && z > 0 && x < X - 1 && y < Y - 1 && z < Z - 1) { for (let k = 0; k < 13; k++) { const w = D[i + dir * near[k][3]] + 1; if (w < v) v = w; } }
      else for (let k = 0; k < 13; k++) { const n = near[k], p = x + dir * n[0], q = y + dir * n[1], r = z + dir * n[2]; if (p < 0 || q < 0 || r < 0 || p >= X || q >= Y || r >= Z) continue; const w = D[p + row * q + slab * r] + 1; if (w < v) v = w; }
      D[i] = v;
    }
  };
  sweep(1); sweep(-1);
  const data = new Uint8Array(id.length * 2);
  for (let i = 0; i < id.length; i++) { data[i * 2] = id[i]; data[i * 2 + 1] = id[i] ? 1 : D[i]; }

  return { data, lights, floor, solid: (x, y, z) => { const m = get(Math.floor(x), Math.floor(y), Math.floor(z)); return m && m !== M.water; } };
}
