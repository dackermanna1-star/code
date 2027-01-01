// World container: builds the structure from the plan, keeps the simulation grid (light / air permeability)
// in sync with damage, and answers fast lattice queries for debris and lighting.
import R from '@dimforge/rapier3d-simd-compat';
import { gl } from '../engine/gl.js';
import { Panel, AT, paint } from './panels.js';
import { buildPlan, extractWalls, G, gi, GN, BX, BZ, H, SLAB, LEVELS, GROUND } from './plan.js';
import { M, MATS, avgAlbedo } from '../engine/materials.js';
import { P, CG } from './objects.js';
import { clamp, hash3, Rng } from '../engine/math.js';

export const W = {
  plan: null, panels: [], walls: [], slabs: [], rooms: [], lightX: null, airX: null, faceMat: null, dirtyFaces: new Set(), gridVersion: 0,
  wallAt: [new Int16Array(GN), new Int16Array(GN)], slabGrid: [], slabCell: [], stat: null, lamps: [], decals: [], zones2: [], switches: [], ladders: [],
};
const SX = BX * 4, SZ = BZ * 4; // quarter-metre slab lattice
export const zoneOfRoom = r => r + 2; // 0 dynamic, 1 exterior
export const EXT = 1;

export function roomAt(x, y, z) { if (x < 0 || z < 0 || x >= BX || z >= BZ) return -1; const l = Math.floor((y + .02) / H); if (l < -1 || l > LEVELS) return -1; return W.plan.at[l + 1][Math.floor(x * 2) + Math.floor(z * 2) * W.plan.nx]; }
export const zoneAt = (x, y, z) => { const r = roomAt(x, y, z); return r < 0 ? EXT : zoneOfRoom(r); };

function addPanel(o) { const p = new Panel(o); W.panels.push(p); return p; }
export function buildStructure() {
  const plan = W.plan = buildPlan(); W.rooms = plan.rooms; W.panels = []; W.walls = []; W.slabs = []; W.slabGrid = []; W.slabCell = [];
  W.light = [0, 1, 2].map(() => new Uint8Array(GN).fill(255)); W.air = [0, 1, 2].map(() => new Uint8Array(GN).fill(255)); W.faceMat = [0, 1, 2].map(() => new Uint8Array(GN * 2)); W.wallAt.forEach(a => a.fill(-1));
  const g = W.ground = P.world.createRigidBody(R.RigidBodyDesc.fixed()); W.stat = g;
  // ---- walls ----
  const core = { ext: ['silicate', 3], str: ['brick', 2], wet: ['brick', 1], gyp: ['gypsum', 1], bas: ['brick', 1] };
  for (const w of extractWalls(plan)) {
    const ext = w.kind === 'ext', bas = w.level < 0, [cm, layers] = bas && ext ? ['concrete', 2] : core[w.kind], rA = plan.rooms[w.roomA], rB = plan.rooms[w.roomB], h = ext || rA?.type === 'stair' || rB?.type === 'stair' ? H : H - SLAB, c = M[cm];
    const fin = r => r ? r.wall : bas ? M.facadePlaster : c; const ops = [];
    const on = d => d.level === w.level && (w.axis === 2 ? d.dir === 'x' && Math.abs(d.z - w.line) < .01 && d.x > w.g0 && d.x < w.g1 : d.dir === 'z' && Math.abs(d.x - w.line) < .01 && d.z > w.g0 && d.z < w.g1);
    for (const d of plan.doors) if (on(d)) { const s = (w.axis === 2 ? d.x : d.z) - w.a0, hh = d.kind === 'arch' ? 2.2 : d.kind === 'cellar' ? 1.95 : 2.06; ops.push({ u0: s - d.w / 2 - .035, u1: s + d.w / 2 + .035, v0: 0, v1: hh, ref: d, light: d.kind === 'arch' ? 1 : .02, air: d.kind === 'arch' ? 1 : .03 }); d.op = ops.at(-1); }
    for (const d of plan.windows) if (on(d)) {
      const s = (w.axis === 2 ? d.x : d.z) - w.a0; let v0 = d.v0 ?? .88, v1 = d.v1 ?? 2.3;
      if (d.kind === 'balcony') { ops.push({ u0: s - .875, u1: s - .125, v0: .05, v1: 2.3, ref: d, part: 'door', light: .8, air: .02 }, { u0: s - .125, u1: s + .875, v0: .88, v1: 2.3, ref: d, part: 'win', light: .8, air: .02 }); d.ops = ops.slice(-2); }
      else { ops.push({ u0: s - d.w / 2, u1: s + d.w / 2, v0, v1, ref: d, part: 'win', light: d.kind === 'vent' ? .9 : .8, air: d.kind === 'vent' ? .9 : .02 }); d.ops = [ops.at(-1)]; }
      d.wallLine = w.line;
    }
    if (w.level === 0 && w.axis === 2 && w.line === BZ && rB === plan.rooms.find(r => r.type === 'stair' && r.level === 0) || w.level === -1 && w.axis === 2 && w.line === BZ && (rB?.type === 'bcorr')) { // street entrance straddles basement/ground storeys
      const s = 11 - w.a0 - .72; if (w.level === -1) ops.push({ u0: s - .5, u1: s + .5, v0: 1.96, v1: H, kind: 'entrance', light: .05, air: .05 }); else ops.push({ u0: s - .5, u1: s + .5, v0: 0, v1: 1.14, kind: 'entrance', light: .05, air: .05 }); (W.entrance ||= []).push(ops.at(-1));
    }
    const o = { axis: w.axis, kind: w.kind, level: w.level, W: w.a1 - w.a0, H: h, T: w.th, core: c, layers, openings: ops, structural: ext || w.kind === 'str' || (bas && w.kind !== 'bas'), line: w.line, g0: w.g0, g1: w.g1, a0: w.a0, roomA: w.axis === 2 ? w.roomA : w.roomA, roomB: w.roomB, top: ext && w.level === LEVELS - 1 };
    if (w.axis === 2) Object.assign(o, { x0: w.a0, y0: w.level * H, z0: w.line, finA: fin(rA), finB: fin(rB), rA: w.roomA, rB: w.roomB }); else Object.assign(o, { x0: w.line, y0: w.level * H, z0: w.a0, finA: fin(rA), finB: fin(rB), rA: w.roomA, rB: w.roomB });
    const p = addPanel(o); p.wall = true; W.walls.push(p); p.quarterKill = ext && !bas;
    const A = w.axis === 0 ? 0 : 1; for (let t = Math.round(w.g0 * 2); t < Math.round(w.g1 * 2); t++) for (let j = 0; j < 5; j++) { const jj = (w.level + 1) * 5 + j, li = Math.round(w.line * 2) + 4; W.wallAt[A][A ? gi(t + 4, jj, li) : gi(li, jj, t + 4)] = W.panels.length - 1; }
  }
  // parapet
  for (const [ax, line, a0, a1] of [[2, 0, -.19, BX + .19], [2, BZ, -.19, BX + .19], [0, 0, .19, BZ - .19], [0, BX, .19, BZ - .19]]) { const p = addPanel({ axis: ax, kind: 'parapet', level: LEVELS, W: a1 - a0, H: .52, T: .25, core: M.silicate, layers: 2, openings: [], finA: M.silicate, finB: M.silicate, x0: ax === 2 ? a0 : line, z0: ax === 2 ? line : a0, y0: LEVELS * H, line, a0, g0: a0, g1: a1, top: true, rA: -1, rB: -1, structural: false }); p.wall = true; W.walls.push(p); }
  // ---- floor slabs: one panel per room rectangle, all on a global 0.25 m lattice ----
  for (let l = -1; l <= LEVELS; l++) { W.slabGrid[l + 1] = new Int16Array(SX * SZ).fill(-1); W.slabCell[l + 1] = new Uint16Array(SX * SZ); }
  const slab = (r, [x0, z0, x1, z1], l) => {
    const e = .19, X = []; for (let x = x0; x <= x1 + 1e-6; x += .25) X.push(x); const Z = []; for (let z = z0; z <= z1 + 1e-6; z += .25) Z.push(z);
    const tr = (a, lo, hi) => { if (a[0] === lo) { a[0] = lo + e; a.splice(1, 1); } if (a.at(-1) === hi) { a[a.length - 1] = hi - e; a.splice(-2, 1); } return a; }; tr(X, 0, BX); tr(Z, 0, BZ);
    const gl_ = [Float32Array.from(Z.map(v => v - Z[0])), Float32Array.from(X.map(v => v - X[0]))];
    const p = addPanel({ axis: 1, kind: 'slab', level: l, W: Z.at(-1) - Z[0], H: X.at(-1) - X[0], T: SLAB, core: M.concrete, layers: 1, openings: [], finA: r.floor, finB: l < 0 ? M.screed : W.ceil(l, x0, z0), x0: X[0], y0: l * H - SLAB / 2, z0: Z[0], gridLines: gl_, rebar: true, room: r.id, structural: true, earth: l < 0 });
    p.slab = true; W.slabs.push(p); p.belowRooms = []; if (l >= 0) for (const q of plan.rooms) if (q.level === l - 1 && q.rects.some(b => b[0] < x1 && b[2] > x0 && b[1] < z1 && b[3] > z0)) p.belowRooms.push(q.id); const id = W.panels.length - 1, g = W.slabGrid[l + 1], c = W.slabCell[l + 1];
    for (let k = Math.round(z0 * 4); k < z1 * 4; k++) for (let i = Math.round(x0 * 4); i < x1 * 4; i++) { const u = clamp((k + .5) / 4 - Z[0], .01, p.W - .01), v = clamp((i + .5) / 4 - X[0], .01, p.H - .01); g[i + k * SX] = id; c[i + k * SX] = p.find(p.us, u) + p.S * p.find(p.vs, v); }
  };
  W.ceil = (l, x, z) => { const r = plan.rooms[roomAt(x + .3, (l - 1) * H + 1, z + .3)]; return r ? (r.decay > .5 || r.type === 'stair' ? M.ceilOld : r.theme.startsWith('euro') ? M.euroWhite : M.ceiling) : M.ceiling; };
  for (const r of plan.rooms) for (const q of r.slabRects || (r.type === 'roof' ? [[0, 0, 11, 5.5], [11, 0, 22, 5.5], [0, 5.5, 9.5, 11], [9.5, 5.5, 12.5, 11], [12.5, 5.5, 22, 11]] : r.rects)) slab(r, q, r.level);
  // ground-level earth around the building blocks light and air below y = -1.12
  for (let k = 0; k < G.nz; k++) for (let i = 0; i < G.nx; i++) { const x = i * .5 - 2 + .25, z = k * .5 - 2 + .25; if (x < 0 || z < 0 || x > BX || z > BZ) { const f = gi(i, 3, k); W.light[1][f] = W.air[1][f] = 0; W.faceMat[1][f * 2 + 1] = M.ground; W.faceMat[1][f * 2] = M.ground; } }
  for (const p of W.panels) { p.refreshFaces = true; refreshFaces(p); colliders(p); }
  P.world.createCollider(R.ColliderDesc.cuboid(60, 1, 60).setTranslation(11, GROUND - 1, -60.2).setCollisionGroups(CG.static).setFriction(1), g); P.world.createCollider(R.ColliderDesc.cuboid(60, 1, 60).setTranslation(11, GROUND - 1, 71.2).setCollisionGroups(CG.static).setFriction(1), g);
  P.world.createCollider(R.ColliderDesc.cuboid(BX / 2 + .5, 1.5, BZ / 2 + .5).setTranslation(BX / 2, -H - .03 - 1.5, BZ / 2).setCollisionGroups(CG.static).setFriction(1), g); // solid earth under the cellar
  P.world.createCollider(R.ColliderDesc.cuboid(40, 1, 6).setTranslation(-40.2, GROUND - 1, 5.5).setCollisionGroups(CG.static).setFriction(1), g); P.world.createCollider(R.ColliderDesc.cuboid(40, 1, 6).setTranslation(62.2, GROUND - 1, 5.5).setCollisionGroups(CG.static).setFriction(1), g);
  ageDamage();
}
/** Recomputes light and air permeability of the grid faces covered by a panel. */
export function refreshFaces(p) {
  const set = (ax, f, l, a, mA, mB) => { W.light[ax][f] = l; W.air[ax][f] = a; W.faceMat[ax][f * 2] = mA; W.faceMat[ax][f * 2 + 1] = mB; };
  const smp = (u, v) => { for (const q of p.openings) if (u > q.u0 && u < q.u1 && v > q.v0 && v < q.v1) return q; return null; };
  const cov = (uf, vf, du, dv) => { let l = 0, a = 0, n = 0; for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) { const u = uf + (x + .5) / 4 * du, v = vf + (y + .5) / 5 * dv; n++; if (u < 0 || u > p.W || v < 0 || v > p.H) continue; const q = smp(u, v); if (q) { l += q.light; a += q.air; } else if (!p.solid(u, v)) { l++; a++; } } return [l / n, a / n]; };
  if (p.wall) { const A = p.axis === 0, li = Math.round(p.line * 2) + 4; for (let t = Math.round(p.g0 * 2); t < Math.round(p.g1 * 2); t++) for (let j = 0; j < 5; j++) { const jj = Math.round((p.y0 + 2.8) / .56) + j; if (jj >= G.ny || p.kind === 'parapet') continue; const [l, a] = cov(t / 2 - p.a0, j * .56, .5, .56); set(A ? 0 : 2, A ? gi(li, jj, t + 4) : gi(t + 4, jj, li), l * 255, a * 255, A ? p.finA : p.finB, A ? p.finB : p.finA); } }
  else if (p.slab) { const jj = (p.level + 1) * 5, x0 = Math.round(p.x0 * 2 - .2), x1 = Math.round((p.x0 + p.H) * 2 + .2), z0 = Math.round(p.z0 * 2 - .2), z1 = Math.round((p.z0 + p.W) * 2 + .2); for (let k = z0; k < z1; k++) for (let i = x0; i < x1; i++) { const [l, a] = p.earth ? [0, 0] : cov(k / 2 - p.z0, i / 2 - p.x0, .5, .5); set(1, gi(i + 4, jj, k + 4), l * 255, a * 255, p.finB, p.finA); } }
  W.gridVersion++;
}
export function colliders(p) {
  for (const c of p.cols) { P.owner.delete(c.handle); P.world.removeCollider(c, true); } p.cols.length = 0;
  if (!p.dead) for (const b of p.boxes()) { const c = p.toWorld((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2), d = p.dirW((b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2).map(Math.abs); const k = P.world.createCollider(R.ColliderDesc.cuboid(...d).setTranslation(...c).setCollisionGroups(CG.static).setFriction(p.phys.fric), W.stat); p.cols.push(k); P.owner.set(k.handle, p); }
  p.colDirty = false;
}
/** Wear: peeling paint, damp, grime along edges, soot in burnt flats. */
function ageDamage() {
  const r = new Rng(4242), dec = id => W.rooms[id]?.decay ?? .5;
  for (const p of W.panels) {
    for (const s of [0, 1]) {
      const rm = p.slab ? (s ? roomAt(p.x0 + .3, p.y0 - 1, p.z0 + .3) : p.room) : s ? p.rB : p.rA; const room = W.rooms[rm], d = room ? dec(rm) : .5, ext = !room, bare = p.bare[s]; const area = p.W * p.H;
      if (p.earth && s) continue;
      const wet = room && /bath|toilet|bcorr|cellar|boiler|sheds|pipes/.test(room.type);
      // dirt gathers along floor edges, corners and ceilings
      if (!ext) { const g = p.slab ? (s ? .10 : .22) : .16; for (let u = 0; u < p.W; u += .3) for (const v of [0, p.H]) if (r.chance(.55 + d * .4)) paint(p, s, u, v, r.r(.12, .34), 0, 0, 0, r.r(.2, 1) * (g + d * .35), .8); for (let v = 0; v < p.H; v += .3) for (const u of [0, p.W]) if (r.chance(.55 + d * .4)) paint(p, s, u, v, r.r(.12, .3), 0, 0, 0, r.r(.2, 1) * (g + d * .3), .8); }
      else if (!p.slab) for (let i = 0; i < area * .5; i++) paint(p, s, r.r(0, p.W), r.chance(.5) ? r.r(0, .5) : r.r(0, p.H), r.r(.2, .8), 0, 0, 0, r.r(.05, .35), 1);
      const n = Math.round(area * d * d * (p.slab ? (s ? .9 : .25) : .8)); for (let i = 0; i < n; i++) { const u = r.r(0, p.W), v = p.slab ? r.r(0, p.H) : r.chance(.45) ? r.r(0, .5) : r.r(0, p.H); const q = r.r(.3, .62) * (d > .75 ? 1.25 : 1); paint(p, s, u, v, r.r(.08, .22 + d * .4), q * (bare ? 0 : 1), q * .5, 0, .1, 1.2); }
      for (let i = 0; i < area * d * .35; i++) paint(p, s, r.r(0, p.W), r.r(0, p.H), r.r(.25, .7), 0, r.r(.1, .4) * d, 0, 0, 1);
      if (wet && !bare) for (let i = 0; i < 4 + area * .4; i++) { const v = r.chance(.5) ? p.H - r.r(0, .6) : r.r(0, .6); paint(p, s, r.chance(.5) ? r.pick([0, p.W]) : r.r(0, p.W), p.slab ? r.r(0, p.H) : v, r.r(.1, .45), r.r(0, .22), 0, r.r(0, .10), r.r(.2, .6), 1.4); }
      if (room?.theme === 'burnt') { const k = room.type === 'kitchen' ? 1 : .75; for (let i = 0; i < area * 1.3; i++) { const v = p.slab ? r.r(0, p.H) : p.H - Math.abs(r.r(-1, 1)) * r.r(0, 2.4); paint(p, s, r.r(0, p.W), v, r.r(.4, 1.1), r.r(0, .12), .1, r.r(.15, .55) * k * (p.slab && !s ? .5 : 1), 0, 1); } }
      if (room?.type === 'stair' && !p.slab) for (let i = 0; i < 9; i++) paint(p, s, r.r(0, p.W), r.r(.9, 2.2), r.r(.02, .07), 0, 0, r.r(.1, .5), 0, 1); // lighter burns
    }
  }
  AT.dirty.length = 0;
}
/** Is the slab at level l solid at world x,z?  (fast path for debris) */
export function slabSolid(l, x, z) { const i = (x * 4) | 0, k = (z * 4) | 0; if (x < 0 || z < 0 || i >= SX || k >= SZ || l < -1 || l > LEVELS) return false; const p = W.slabGrid[l + 1][i + k * SX]; if (p < 0) return false; const q = W.panels[p]; return !q.cells || q.cells[W.slabCell[l + 1][i + k * SX]] > 0; }
/** March through the lattice from a to b; returns fraction of light transmitted (0..1). */
export function trace(ax, ay, az, bx, by, bz, air) {
  const T = air ? W.air : W.light; let x = (ax - G.ox) / G.cx, y = (ay - G.oy) / G.cy, z = (az - G.oz) / G.cz; const X = (bx - G.ox) / G.cx, Y = (by - G.oy) / G.cy, Z = (bz - G.oz) / G.cz, dx = X - x, dy = Y - y, dz = Z - z; let i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); const si = dx > 0 ? 1 : -1, sj = dy > 0 ? 1 : -1, sk = dz > 0 ? 1 : -1, tx = Math.abs(1 / dx), ty = Math.abs(1 / dy), tz = Math.abs(1 / dz); let nx = dx ? (dx > 0 ? i + 1 - x : x - i) * tx : 9, ny = dy ? (dy > 0 ? j + 1 - y : y - j) * ty : 9, nz = dz ? (dz > 0 ? k + 1 - z : z - k) * tz : 9, v = 1;
  for (let n = 0; n < 160; n++) { let f, t; if (nx < ny && nx < nz) { if (nx >= 1) return v; f = gi(si > 0 ? i + 1 : i, j, k); i += si; nx += tx; t = T[0]; } else if (ny < nz) { if (ny >= 1) return v; f = gi(i, sj > 0 ? j + 1 : j, k); j += sj; ny += ty; t = T[1]; } else { if (nz >= 1) return v; f = gi(i, j, sk > 0 ? k + 1 : k); k += sk; nz += tz; t = T[2]; } if (i < 0 || j < 0 || k < 0 || i >= G.nx || j >= G.ny || k >= G.nz) return v; v *= t[f] / 255; if (v < .01) return 0; }
  return v;
}
export const SLX = SX, SLZ = SZ;
