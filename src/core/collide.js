// Capsule-vs-architecture collision. Boxes (optionally yawed) and vertical cylinders.
export const STEP = .38;

export function colliders(solids) {
  const out = [];
  for (const q of solids) {
    if (!q.col || q.part) continue;
    const c = { y0: q.cy - q.hy, y1: q.cy + q.hy, t: q.t, cx: q.cx, cz: q.cz, hx: q.hx, hz: q.hz, c: q.c, s: q.s, m: q.mat };
    if (q.t === 2 || q.t === 3) continue; // tilted pieces are always out of reach
    c.r = q.t === 4 ? q.hx : Math.hypot(q.hx, q.hz); out.push(c);
  }
  return out;
}

// Signed push-out of a circle from a collider footprint. Returns [nx, nz, depth] or null
function push(c, x, z, r) {
  let dx = x - c.cx, dz = z - c.cz;
  if (Math.abs(dx) > c.r + r || Math.abs(dz) > c.r + r) return null;
  if (c.t === 4) { const d = Math.hypot(dx, dz), e = c.hx + r - d; return e > 0 ? (d > 1e-5 ? [dx / d, dz / d, e] : [1, 0, e]) : null; }
  let lx = dx, lz = dz; if (c.t === 1) { lx = c.c * dx - c.s * dz; lz = c.s * dx + c.c * dz; }
  const qx = Math.max(-c.hx, Math.min(c.hx, lx)), qz = Math.max(-c.hz, Math.min(c.hz, lz)); let nx = lx - qx, nz = lz - qz; const d = Math.hypot(nx, nz); let e;
  if (d > 1e-6) { e = r - d; if (e <= 0) return null; nx /= d; nz /= d; }
  else { const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz); if (px < pz) { nx = lx < 0 ? -1 : 1; nz = 0; e = px + r; } else { nx = 0; nz = lz < 0 ? -1 : 1; e = pz + r; } }
  if (c.t === 1) { const a = c.c * nx + c.s * nz, b = -c.s * nx + c.c * nz; nx = a; nz = b; }
  return [nx, nz, e];
}

// p = [x, y(feet), z] in room space. sets = [{col, inv, fwd}] collider lists with transforms into that room.
// Mutates p; returns {ground, mat, ceil}
export function resolve(p, r, h, sets, probe = .62) {
  for (let it = 0; it < 4; it++) {
    let moved = false;
    for (const S of sets) {
      const T = S.inv; const x = T ? T.c * p[0] + T.s * p[2] + T.x : p[0], z = T ? -T.s * p[0] + T.c * p[2] + T.z : p[2], y = T ? p[1] + T.y : p[1];
      for (const c of S.col) {
        if (c.y1 <= y + STEP || c.y0 >= y + h) continue;
        const k = push(c, x, z, r); if (!k) continue;
        let nx = k[0], nz = k[1]; if (T) { const F = S.fwd; const a = F.c * nx + F.s * nz, b = -F.s * nx + F.c * nz; nx = a; nz = b; }
        p[0] += nx * (k[2] + 1e-4); p[2] += nz * (k[2] + 1e-4); moved = true; break;
      }
    }
    if (!moved) break;
  }
  let g = -1e9, mat = 'cast', ceil = 1e9;
  for (const S of sets) {
    const T = S.inv, x = T ? T.c * p[0] + T.s * p[2] + T.x : p[0], z = T ? -T.s * p[0] + T.c * p[2] + T.z : p[2], dy = T ? T.y : 0, y = p[1] + dy;
    for (const c of S.col) {
      if (c.y1 <= y + STEP + .001 && c.y1 - dy > g && push(c, x, z, r * probe)) { g = c.y1 - dy; mat = c.m; }
      if (c.y0 > y + .9 && c.y0 - dy < ceil && push(c, x, z, r * .8)) ceil = c.y0 - dy;
    }
  }
  return { ground: g, mat, ceil };
}

// Flood-fill the walkable floor of one room from a portal. Used by the test-suite to
// prove that every opening can actually be reached on foot.
export function flood(room, col, start, step = .4) {
  // bucket colliders so each probe only meets its neighbours
  const G = 1.2, nx0 = Math.ceil(room.w * .6 / G) + 1, grid = new Map(), cell = (x, z) => Math.floor(x / G) + Math.floor(z / G) * nx0;
  for (const c of col) for (let i = Math.max(0, Math.floor((c.cx - (c.t ? c.r : c.hx) - .5) / G)); i <= Math.min(nx0, Math.floor((c.cx + (c.t ? c.r : c.hx) + .5) / G)); i++) for (let j = Math.max(0, Math.floor((c.cz - (c.t ? c.r : c.hz) - .5) / G)); j <= Math.min(room.d, Math.floor((c.cz + (c.t ? c.r : c.hz) + .5) / G)); j++) { const k = i + j * nx0; (grid.get(k) || grid.set(k, []).get(k)).push(c); }
  const key = (i, j, y) => `${i},${j},${Math.round(y * 2)}`, seen = new Map(), st = [], W = room.w * .6, D = room.d * .6;
  const tryAt = (x, y, z) => { const p = [x, y, z], g = resolve(p, .28, 1.72, [{ col: grid.get(cell(x, z)) || [] }]); if (Math.hypot(p[0] - x, p[2] - z) > step * .45) return null; if (g.ground < y - 6 || g.ground > y + STEP + .01) return null; return g.ground; };
  const s0 = tryAt(...start); if (s0 == null) return seen; st.push([start[0], s0, start[2], 0, 0]); seen.set(key(0, 0, s0), [start[0], s0, start[2]]);
  while (st.length) {
    const [x, y, z, i, j] = st.pop();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = start[0] + (i + a) * step, nz = start[2] + (j + b) * step; if (nx < .1 || nz < .1 || nx > W - .1 || nz > D - .1) continue; const g = tryAt(nx, y, nz); if (g == null) continue; const k = key(i + a, j + b, g); if (seen.has(k)) continue; seen.set(k, [nx, g, nz]); st.push([nx, g, nz, i + a, j + b]); }
  }
  return seen;
}
