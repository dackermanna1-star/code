// Level 2, the Poolrooms: tiled halls full of warm, still water. One sea level runs through the whole floor.
// Nine rooms in a loose three by three, every one open to its neighbours through round arches. Deep basins
// stop whoever carries a gun, shallow ones only slow them down, and the Hollowed swim.
import { Level, WALL, OPEN, LOW, ARCH } from './level.js';
import { Furnish } from './furnish.js';
import { Plan } from './plan.js';

const PI = Math.PI, SEA = -0.09, DEEP = 1.45, WADE = 0.28, DAY = [0.90, 0.97, 1], AQUA = [0.42, 0.95, 1];

export function genPool(theme, seed) {
  const L = new Level(theme, seed), { R, cs, nx, nz, H } = L, P = new Plan(L), F = (L.kit = new Furnish(L)); L.border(); L.paint = new Uint8Array(nx * nz * 4); F.high = []; L.sea = SEA; L.workers = []; L.posts = [];
  const fx = R() < 0.5, fz = R() < 0.5, a = R.int(8, 9), b = R.int(20, 21), c = R.int(7, 8), d = R.int(16, 17), M = (x0, z0, x1, z1) => [fx ? nx - x1 : x0, fz ? nz - z1 : z0, fx ? nx - x0 : x1, fz ? nz - z0 : z1], room = (x0, z0, x1, z1, k) => P.room(...M(x0, z0, x1, z1), k);
  const quiet = room(0, 0, a, c, 'quiet'), maze = room(a, 0, b, c, 'maze'), change = room(b, 0, nx, c, 'change'), arcade = room(0, c, a, d, 'arcade'), hall = room(a, c, b, d, 'hall'), dark = room(b, c, nx, d, 'dark'), dry = room(0, d, a, nz, 'dry'), gallery = room(a, d, b, nz, 'gallery'), pump = room(b, d, nx, nz, 'pump');
  L.rooms = [quiet, maze, change, arcade, hall, dark, dry, gallery, pump];
  // 1. arches between neighbours
  const small = () => ({ w: 1.6, arch: { spring: 1.75, top: 2.55 } }), wide = () => ({ span: 2, w: 3.3, arch: { spring: 1.6, top: 3.25 } });
  const share = (r, q) => { for (let s = 0; s < 4; s++) { const k = []; for (let i = 0; i < P.span(r, s); i++) { const t = P.beyond(r, s, i); if (t >= 0 && L.zone[t] === q.id) k.push(i); } if (k.length) return [s, k]; } return null; };
  const way = (r, q, big, n = 1) => { const g = share(r, q); if (!g) return; const [s, k] = g, w = big ? 2 : 1; for (let m = 0; m < n; m++) for (let t = 0; t < 20; t++) { const i = k[0] + Math.floor(((m + 0.25 + 0.5 * R()) / n) * (k.length - w)); if (!P.solidWall(r, s, i, w) || (i > 0 && P.get(P.edge(r, s, i - 1)) === ARCH) || (i + w < P.span(r, s) && P.get(P.edge(r, s, i + w)) === ARCH)) continue; P.arch(r, s, i, big ? wide() : small()); break; } };
  way(quiet, maze, false); way(quiet, arcade, true); way(maze, change, false); way(maze, hall, true, 2); way(change, dark, false); way(arcade, hall, true, 2); way(hall, dark, true); way(arcade, dry, false); way(hall, gallery, true, 2); way(dark, pump, false); way(dry, gallery, true); way(gallery, pump, false);
  // 2. basins. pool(): cells of room r from its corner, w x h, d deep
  const pool = (r, x, z, w, h, q, wet = true) => { for (let i = r.x0 + x; i < r.x0 + x + w; i++) for (let j = r.z0 + z; j < r.z0 + z + h; j++) if (i > r.x0 && j > r.z0 && i < r.x1 - 1 && j < r.z1 - 1) (wet ? L.flood(i, j, q) : L.dig(i, j, q)); return { x0: r.x0 + x, z0: r.z0 + z, x1: r.x0 + x + w, z1: r.z0 + z + h, d: q, wet }; }, basins = [], keep = (p) => { basins.push(p); return p; };
  keep(pool(quiet, 2, 2, quiet.w - 4, quiet.h - 4, DEEP)); keep(pool(hall, 2, 2, hall.w - 4, hall.h - 4, DEEP));
  for (let i = maze.x0; i < maze.x1; i++) for (let j = maze.z0; j < maze.z1; j++) L.flood(i, j, WADE);
  { const m = arcade.w >> 1; for (let j = arcade.z0 + 1; j < arcade.z1 - 1; j++) for (let i = arcade.x0 + m - 1; i < arcade.x0 + m + 1; i++) if ((j - arcade.z0) % 4 !== 2) L.flood(i, j, DEEP); else L.flood(i, j, WADE); }
  keep(pool(dark, 2, 2, dark.w - 4, dark.h - 4, DEEP)); keep(pool(dry, 2, 2, dry.w - 4, dry.h - 4, DEEP, false));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) if (R() < 0.85) keep(pool(gallery, 1 + i * 4, 1 + j * 4, Math.min(3, gallery.w - 3 - i * 4), 3, DEEP));
  // 3. inner walls: rows of arches along the canal, loose screens in the flooded room
  { const m = arcade.w >> 1; for (const q of [-2, 2]) { const x = arcade.x0 + m + q; if (x <= arcade.x0 + 1 || x >= arcade.x1 - 1) continue; for (let j = arcade.z0 + 1; j < arcade.z1 - 1; j++) { const s = small(); L.ev[L.vi(x, j)] = ARCH; L.spec.set('v' + x + ',' + j, s); } } }
  // a cloister on both long sides of the great hall
  for (const j of [hall.z0 + 1, hall.z1 - 1]) for (let i = hall.x0 + 1; i < hall.x1 - 1; i++) { L.eh[L.hi(i, j)] = ARCH; L.spec.set('h' + i + ',' + j, { w: 1.5, arch: { spring: 2.2, top: 2.95 } }); }
  for (let k = 0; k < 9; k++) { const v = R() < 0.5, i = R.int(maze.x0 + 1, maze.x1 - 2), j = R.int(maze.z0 + 1, maze.z1 - 2), t = R() < 0.35 ? LOW : WALL, n = R.int(1, 2); for (let q = 0; q < n; q++) { if (v && j + q < maze.z1 - 1) L.ev[L.vi(i, j + q)] = t; if (!v && i + q < maze.x1 - 1) L.eh[L.hi(i + q, j)] = t; } }
  for (let j = change.z0 + 1; j < change.z1 - 1; j += 2) { const n = Math.min(2, change.w - 3), i0 = fx ? change.x0 : change.x1 - n; for (let q = 0; q < n; q++) L.eh[L.hi(i0 + q, j)] = LOW; }
  // where the visit begins: on the deck, looking over the water
  { const x = (fx ? quiet.x1 - 0.9 : quiet.x0 + 0.9) * cs, z = (fz ? quiet.z1 - 0.9 : quiet.z0 + 0.9) * cs, tx = ((quiet.x0 + quiet.x1) / 2) * cs, tz = ((quiet.z0 + quiet.z1) / 2) * cs; L.start = { x, z, yaw: Math.atan2(x - tx, z - tz), room: quiet.id }; }
  L.connect(); L.buildWalls({ low: 1.2 });
  // 4. steps down one side of every basin; coping round the edge
  for (const p of basins) steps(L, p); L.low = new Float32Array(nx * nz).fill(H); for (const r of [maze, change]) { P.fill(r, (q) => { L.low[q] = 3.0; }); L.box(r.x0 * cs, 3.0, r.z0 * cs, r.x1 * cs, H, r.z1 * cs, 'soffit', 'tile', { nolight: true, surf: 'poolt' }); }
  for (const r of [quiet, hall, gallery, dark, dry]) { for (let i = r.x0 + 3; i < r.x1; i += 3) L.box(i * cs - 0.16, H - 0.55, r.z0 * cs, i * cs + 0.16, H, r.z1 * cs, 'soffit', 'tile', { surf: 'poolt' }); for (let j = r.z0 + 3; j < r.z1; j += 3) L.box(r.x0 * cs, H - 0.55, j * cs - 0.16, r.x1 * cs, H, j * cs + 0.16, 'soffit', 'tile', { surf: 'poolt' }); }
  L.index();
  for (const [w, o] of L.spec) { const m = /([hv])(\d+),(\d+)/.exec(w), n = o.span || 1; F.take((+m[2] + (m[1] === 'h' ? n / 2 : 0)) * cs, (+m[3] + (m[1] === 'v' ? n / 2 : 0)) * cs, n > 1 ? 1.7 : 1.0); }
  coping(L); columns(L, F, gallery, 1); for (let k = 0; k < 7; k++) { const f = F.floor(maze, 0.4); if (f) column(L, f.x, f.z, R.pick([0.24, 0.32]), WADE); }
  // 5. light: daylight from no sky at all
  for (const r of L.rooms) { const lit = r === dark ? 0.12 : r === pump ? 0.6 : 0.95; for (let i = r.x0 + 1; i < r.x1 - 1; i += 3) for (let j = r.z0 + 1; j < r.z1 - 1; j += 3) { const on = R() < lit; L.fixtures.push({ type: 'panel', x: (i + 0.5) * cs, y: L.low[L.ci(i, j)], z: (j + 0.5) * cs, hx: 0.8, hz: 0.8, tint: DAY, state: on ? (r === pump && R() < 0.3 ? 'flicker' : 'on') : 'off', level: R.range(0.92, 1.05), warm: R.range(-0.4, 0.4), room: r.id }); } }
  for (const p of basins) if (p.wet && p.x0 >= dark.x0 && p.x1 <= dark.x1 && p.z0 >= dark.z0 && p.z1 <= dark.z1) for (let i = p.x0 + 1; i < p.x1; i += 2) L.fixtures.push({ type: 'panel', bare: true, x: i * cs, y: SEA + 0.02, z: ((p.z0 + p.z1) / 2) * cs, ax: [0, 1, 0], hx: 0.8, hz: 0.8, tan: Math.tan(1.3), tint: AQUA, power: 5, range: 11, state: 'on', level: 1, warm: 0, own: true });
  dress(L, F, { quiet, maze, change, hall, dark, dry, gallery, pump, arcade }); return L;
}

const wetAt = (L, i, j) => i >= 0 && j >= 0 && i < L.nx && j < L.nz && L.pit && L.pit[j * L.nx + i];
// a flight of steps across the end of a basin: five treads, wide enough for two
function steps(L, p) {
  const cs = L.cs, n = 5, rise = p.d / (n + 1), run = 0.32, z = p.z0 * cs, x0 = p.x0 * cs, w = Math.min(2, p.x1 - p.x0) * cs;
  if (!wetAt(L, p.x0, p.z0)) return; for (let k = 0; k < n; k++) L.box(x0, -p.d, z + k * run, x0 + w, -rise * (k + 1), z + (k + 1) * run, 'low', 'tile', { surf: 'poolt', nolight: true });
}
// rounded lip of glazed tile where the deck ends
function coping(L) {
  const { cs, nx, nz } = L, deep = (i, j) => (wetAt(L, i, j) || 0) > 0.05; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (!deep(i, j)) continue; const x0 = i * cs, x1 = x0 + cs, z0 = j * cs, z1 = z0 + cs, lip = (a, b) => L.deco.at('coping', (a[0] + b[0]) / 2, (a[2] + b[2]) / 2).tube([a, b], 0.045, 8, true), y = -0.028;
    if (!deep(i - 1, j) && i > 0 && L.ev[L.vi(i, j)] === OPEN) lip([x0, y, z0], [x0, y, z1]); if (!deep(i + 1, j) && i < nx - 1 && L.ev[L.vi(i + 1, j)] === OPEN) lip([x1, y, z0], [x1, y, z1]); if (!deep(i, j - 1) && j > 0 && L.eh[L.hi(i, j)] === OPEN) lip([x0, y, z0], [x1, y, z0]); if (!deep(i, j + 1) && j < nz - 1 && L.eh[L.hi(i, j + 1)] === OPEN) lip([x0, y, z1], [x1, y, z1]); }
}
function column(L, x, z, r, d = 0) { L.deco.at('tile', x, z).lathe(x, 0, z, [[r, -d], [r, L.H]], 28); L.deco.at('aqua', x, z).lathe(x, 0, z, [[r + 0.012, 0.9], [r + 0.012, 1.2]], 28); L.deco.cast.add('tile'); L.addBox({ b: [x - r, -d, z - r, x + r, L.H, z + r], kind: 'pipe', mat: null, seg: null, dead: false, surf: 'poolt', pipe: [1, x, 0, z, r], col: [0.7, 0.7, 0.6] }); }
// one row of columns down either side of a room, on the deck
function columns(L, F, r, step) { const cs = L.cs; for (let i = r.x0 + 2; i < r.x1 - 1; i += step * 2) for (const j of [r.z0 + 1.45, r.z1 - 1.45]) { const x = i * cs, z = j * cs; if (F.hits(x, z, 0.4) || wetAt(L, Math.floor(x / cs), Math.floor(z / cs)) > 0.05) continue; F.take(x, z, 0.55); column(L, x, z, 0.3); } }

function dress(L, F, q) {
  const { R } = L, some = (r, list) => { for (const t of list) F.free(t, r); }, afloat = (r, list) => { const cs = L.cs, c = []; for (let i = r.x0; i < r.x1; i++) for (let j = r.z0; j < r.z1; j++) if (L.wet[L.ci(i, j)] && L.pit[L.ci(i, j)] > 1) c.push([i, j]); for (const t of list) { if (!c.length) return; const [i, j] = R.pick(c); F.put(t, (i + R.range(0.3, 0.7)) * cs, (j + R.range(0.3, 0.7)) * cs, R.range(0, 2 * PI), { y: SEA, wake: true }); } };
  const wall = (r, list) => { for (const t of list) F.against(t, r, { tries: 60 }); };
  afloat(q.quiet, ['duck']); wall(q.quiet, ['monobloc', 'monobloc']); afloat(q.hall, ['lifebuoy', 'ball', 'duck', 'ball']); wall(q.hall, ['lounger', 'lounger', 'monobloc', 'monobloc', 'sidetable']); F.hang('lifebuoy', q.hall, 1.5, { fix: true }); afloat(q.dark, ['lifejacket', 'duck']); afloat(q.arcade, ['ball']); afloat(q.gallery, ['duck', 'lifebuoy']);
  wall(q.change, ['lockers', 'lockers', 'lockers', 'trashbag', 'chair', 'wastebin']); F.scene('cache', q.change); wall(q.pump, ['drum1', 'drum3', 'toolchest', 'rack', 'pcrate1', 'lockers']); some(q.pump, ['pump', 'pump', 'wetsign', 'jerry']); F.scene('cache', q.pump); some(q.dry, ['monobloc', 'trashbag', 'suitcase']); wall(q.dry, ['wheelchair']); some(q.hall, ['wetsign']);
  F.free('medbox', q.gallery, { use: 'med' }); F.free('ammobox', q.arcade, { use: 'ammo' }); F.hang('clock', q.quiet, 2.4);
  for (const [r, head, text] of [[q.hall, 'NOTICE', 'NO DIVING|NO RUNNING|NO SURFACING'], [q.quiet, 'NOTICE', 'THE WATER IS|32 DEGREES|ALWAYS'], [q.dark, 'WARNING', 'LIFEGUARD|STILL ON DUTY'], [q.dry, 'CLOSED', 'IT WILL|FILL AGAIN']]) { const w = F.wall(r, 0.8, 0, { high: true, gap: 0.004 }); if (w) L.signs.push({ x: w.x, z: w.z, yaw: w.yaw, y: 1.75, w: 0.62, h: 0.44, style: 'notice', head, text, c: '#1d6e80' }); }
  for (const [r, kind, g] of [[q.hall, 'a_water', 0.35], [q.pump, 'a_pump', 0.7], [q.maze, 'a_drips', 0.5], [q.dark, 'a_drips', 0.6], [q.dry, 'a_drips', 0.4]]) L.sounds.push({ kind, x: ((r.x0 + r.x1) / 2) * L.cs, y: 0.5, z: ((r.z0 + r.z1) / 2) * L.cs, g, d0: 3, max: 26 });
}
