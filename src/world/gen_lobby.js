// Level 0, the Lobby: an office floor plan that forgot what it was for. Rooms are split by wide
// doorless openings, with stub walls, islands and columns standing where nobody would put them.
import { Level, OPEN, WALL, DOOR, LOW } from './level.js';
import { Furnish } from './furnish.js';

export function genLobby(theme, seed) {
  const L = new Level(theme, seed), { nx, nz, R, cs } = L; L.border();
  const V = L.ev, Hh = L.eh; const leaves = [];
  const setV = (i, j0, j1, t) => { for (let j = j0; j < j1; j++) V[L.vi(i, j)] = t; };
  const setH = (j, i0, i1, t) => { for (let i = i0; i < i1; i++) Hh[L.hi(i, j)] = t; };
  // 1. split the floor; walls get gaps of 2-5 cells, some with a header, some vanish altogether
  const divide = (vert, line, a, b) => {
    const set = (k, t) => (vert ? (V[L.vi(line, k)] = t) : (Hh[L.hi(k, line)] = t)); const len = b - a;
    if (R() < 0.08) { for (let k = a; k < b; k++) set(k, OPEN); if (len > 6) { const w = 2 + R.int(0, 2), s = a + R.int(1, len - w - 1); for (let k = s; k < s + w; k++) set(k, WALL); } return; }
    for (let k = a; k < b; k++) set(k, WALL);
    let holes = len < 6 ? 1 : len < 12 ? R.int(1, 2) : R.int(2, 3);
    for (let t = 0; t < 30 && holes > 0; t++) {
      const w = Math.min(len - 1, R.pick([2, 2, 3, 3, 4, 5])), s = a + R.int(0, Math.max(0, len - w)); const ty = R() < 0.34 ? DOOR : OPEN; let ok = true;
      for (let k = s - 1; k <= s + w; k++) if (k >= a && k < b && (vert ? V[L.vi(line, k)] : Hh[L.hi(k, line)]) !== WALL) ok = false;
      if (!ok) continue; for (let k = s; k < s + w; k++) set(k, ty); holes--;
    }
  };
  const split = (x0, z0, x1, z1, d) => {
    const w = x1 - x0, h = z1 - z0; const big = w > 13 || h > 13;
    if ((w < 8 && h < 8) || d > 7 || (!big && R() < 0.22)) { leaves.push({ x0, z0, x1, z1, w, h }); return; }
    const vert = w > h * 1.25 ? true : h > w * 1.25 ? false : R() < 0.5;
    if (vert ? w < 7 : h < 7) { leaves.push({ x0, z0, x1, z1, w, h }); return; }
    if (vert) { const p = x0 + R.int(3, w - 3); divide(true, p, z0, z1); split(x0, z0, p, z1, d + 1); split(p, z0, x1, z1, d + 1); }
    else { const p = z0 + R.int(3, h - 3); divide(false, p, x0, x1); split(x0, z0, x1, p, d + 1); split(x0, p, x1, z1, d + 1); }
  };
  split(0, 0, nx, nz, 0);
  // 2. inside the rooms: stubs, islands, half walls. A new wall never leaves a gap of one cell.
  const parallelClear = (vert, line, a, b) => {
    for (let k = a - 1; k < b + 1; k++) {
      if (vert) { if (k < 0 || k >= nz) continue; if ((line > 0 && V[L.vi(line - 1, k)]) || (line < nx && V[L.vi(line + 1, k)])) return false; }
      else { if (k < 0 || k >= nx) continue; if ((line > 0 && Hh[L.hi(k, line - 1)]) || (line < nz && Hh[L.hi(k, line + 1)])) return false; }
    }
    return true;
  };
  leaves.forEach((r, id) => {
    r.id = id + 1; r.mood = R() < 0.1 ? 'dark' : R() < 0.16 ? 'dim' : 'lit'; for (let i = r.x0; i < r.x1; i++) for (let j = r.z0; j < r.z1; j++) L.zone[L.ci(i, j)] = r.id;
    const area = r.w * r.h; let n = area > 120 ? R.int(2, 4) : area > 60 ? R.int(1, 3) : area > 34 ? R.int(0, 1) : 0;
    for (let t = 0; t < 24 && n > 0; t++) {
      const vert = R() < 0.5, len = R.int(2, 4), line = vert ? R.int(r.x0 + 2, r.x1 - 2) : R.int(r.z0 + 2, r.z1 - 2);
      const lo = vert ? r.z0 : r.x0, hi = vert ? r.z1 : r.x1; if (hi - lo < len + 2) continue;
      const stub = R(); const a = stub < 0.35 ? lo : stub < 0.6 ? hi - len : lo + R.int(2, Math.max(2, hi - lo - len - 2)), b = Math.min(hi, a + len); if (b - a < 2) continue;
      if (vert ? line <= r.x0 + 1 || line >= r.x1 - 1 : line <= r.z0 + 1 || line >= r.z1 - 1) continue; if (!parallelClear(vert, line, a, b)) continue;
      const ty = R() < 0.1 ? LOW : WALL; vert ? setV(line, a, b, ty) : setH(line, a, b, ty); n--;
    }
    // columns on a grid in the big rooms
    if (area > 70 && R() < 0.65) {
      const sp = R.int(3, 4), ox = R.int(2, 3), oz = R.int(2, 3), s = R.pick([0.2, 0.2, 0.3]);
      for (let i = r.x0 + ox; i < r.x1 - 1; i += sp) for (let j = r.z0 + oz; j < r.z1 - 1; j += sp) {
        if (V[L.vi(i, j)] || V[L.vi(i, j - 1)] || Hh[L.hi(i, j)] || Hh[L.hi(i - 1, j)]) continue; L.box(i * cs - s, 0, j * cs - s, i * cs + s, L.H, j * cs + s, 'pillar', 'wall');
      }
    }
  });
  L.rooms = leaves;
  // 3. the arrival point: middle of the room nearest the centre
  const mid = leaves.slice().sort((a, b) => Math.hypot((a.x0 + a.x1) / 2 - nx / 2, (a.z0 + a.z1) / 2 - nz / 2) - Math.hypot((b.x0 + b.x1) / 2 - nx / 2, (b.z0 + b.z1) / 2 - nz / 2)).find((r) => r.w >= 5 && r.h >= 5) || leaves[0];
  mid.mood = 'lit'; L.start = { x: ((mid.x0 + mid.x1) / 2 + 0.25) * cs, z: ((mid.z0 + mid.z1) / 2 + 0.25) * cs, yaw: R.range(0, 6.28), room: mid.id };
  L.connect(OPEN);
  L.buildWalls({ door: 2.2, low: 1.1 });
  L.index();
  // 4. ceiling panels: 0.6 x 1.2 m troffers in the tile grid, one per 2 x 3 cells, straddling nothing
  const tile = 0.6; const on = {};
  for (let i = 1; i < nx - 1; i += 2) for (let j = 1; j < nz - 1; j += 3) {
    const r = leaves[L.zone[L.ci(i, j)] - 1]; const alt = r.id % 2; const x = i * cs + (alt ? tile * 0.5 : 0) + 0.0, z = j * cs + tile;
    const px = i * cs + tile * 0.5 + (alt ? 0 : 0), pz = j * cs + tile; // tile-aligned centre: 0.6 wide in x, 1.2 long in z
    const hx = tile / 2, hz = tile; if (L.boxes.length && !clear(L, px, pz, hx + 0.12, hz + 0.12)) continue; void x; void z;
    const u = R(); let state = 'on', level = 1;
    if (r.mood === 'dark') { if (u < 0.86) state = 'dead'; else if (u < 0.95) state = 'flicker'; }
    else if (r.mood === 'dim') { if (u < 0.5) state = 'dead'; else if (u < 0.62) state = 'flicker'; else level = 0.75; }
    else if (u < 0.05) state = 'dead'; else if (u < 0.085) state = 'flicker';
    if (Math.hypot(px - L.start.x, pz - L.start.z) < 5 && state !== 'on') { state = 'on'; level = 1; }
    L.fixtures.push({ type: 'panel', x: px, y: L.H, z: pz, hx, hz, state, level: level * R.range(0.92, 1.06), warm: R.range(-1, 1), room: r.id }); on[r.id] = 1;
  }
  // 5. furniture nobody ordered: small scenes along the walls and in corners
  const F = new Furnish(L); let caches = 0;
  for (const r of R.shuffle(leaves.slice())) {
    if (r === mid) continue; const area = r.w * r.h; const k = area > 90 ? R.int(2, 4) : area > 45 ? R.int(1, 3) : R() < 0.35 ? 0 : R.int(1, 2);
    if (caches < 3 && area < 60) { if (F.scene('cache', r)) caches++; }
    for (let q = 0; q < k; q++) F.scene(R.pick(['chairs', 'chairs', 'meeting', 'boxes', 'boxes', 'cabinets', 'desk', 'smalldesk', 'tv', 'sofa', 'sign', 'trash', 'crates', 'board', 'coffee', 'bags', 'plants', 'shelf']), r);
    if (R() < 0.3) F.hang('clock', r, 2.05); if (R() < 0.22) F.hang('extinguisher', r, 0.62, { gap: 0.19 }); if (R() < 0.10) F.scene('phone', r); if (R() < 0.12) F.hang('alarm', r, 1.6); if (R() < 0.1) F.hang(R.pick(['frame1', 'frame3', 'frame4']), r, 1.5);
  }
  L.kit = F; return L;
}

// is a rectangle on the ceiling free of architecture that reaches it?
export function clear(L, x, z, hx, hz) {
  for (const o of L.boxes) { const b = o.b; if (b[4] < L.H - 0.05) continue; if (x + hx > b[0] && x - hx < b[3] && z + hz > b[2] && z - hz < b[5]) return false; }
  return L.inside(x, z, Math.max(hx, hz));
}

