// Flood-fills the building with the player's own capsule (doors open, loose furniture pushed aside) and lists rooms it cannot enter.
// Evaluated inside the page; expects window.game (?debug).
(() => {
  const { P, Pl, W } = game, cap = Pl.col.shape, GR = ((2 << 16) | 39) >>> 0, S = .1, X0 = -1, Z0 = -1, NX = 240, NZ = 190, I4 = { x: 0, y: 0, z: 0, w: 1 }; const loose = new Map();
  const skip = c => { const o = P.owner.get(c.handle), b = o?.obj; if (c.handle === Pl.col.handle) return false; if (b && (b.door || b.dynamic)) return false; if (b && b.kind === 'prop' && !b.solidProp) { loose.set(c.handle, b); return window.strict ? true : b.parts.some(p => p.anchor); } return true; };
  const Ray = P.world.castRay.length; const mkRay = (x, y, z) => ({ origin: { x, y, z }, dir: { x: 0, y: -1, z: 0 } });
  const floor = (x, y, z, m) => { const h = P.world.castRay(mkRay(x, y, z), m, true, 8, GR, undefined, undefined, skip); return h ? y - h.timeOfImpact : null; };
  const fits = (x, y, z) => { let ok = true; P.world.intersectionsWithShape({ x, y: y + cap.halfHeight + cap.radius + .07, z }, I4, cap, () => { ok = false; return false; }, 8, GR, undefined, undefined, skip); return ok; };
  const seen = new Set(), q = [[113, 180, -1.0]], rooms = new Map(), key = (i, j, y) => i + NX * (j + NZ * Math.round((y + 4) * 5)); let n = 0; for (let l = 0; l < 5; l++) q.push([113, 72, l * 2.8]);
  while (q.length && n < 200000) { const [i, j, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i2 = i + a, j2 = j + b; if (i2 < 0 || j2 < 0 || i2 >= NX || j2 >= NZ) continue; const x = X0 + i2 * S, z = Z0 + j2 * S, f = floor(x, y + .55, z, 1.1); if (f === null || f - y > .36) continue; const k = key(i2, j2, f); if (seen.has(k)) continue; if (!fits(x, f, z) && !fits(x, f + .26, z)) continue; seen.add(k); n++; const r = roomOf(x, f + .5, z); if (r !== undefined) rooms.set(r, (rooms.get(r) || 0) + 1); q.push([i2, j2, f]); } }
  function roomOf(x, y, z) { const l = Math.floor((y + .05) / 2.8); for (const r of W.rooms) if (r && r.level === l && r.rects.some(c => x > c[0] && x < c[2] && z > c[1] && z < c[3])) return r.id; }
  const miss = W.rooms.filter(r => r && !rooms.has(r.id)).map(r => [r.id, r.level, r.type, r.apt?.no ?? r.apt?.id ?? '', r.x0, r.z0, r.x1, r.z1].join(' ')); return { visited: n, rooms: W.rooms.length, reached: rooms.size, miss: miss.slice(0, 40), few: [...rooms].filter(([k, v]) => v < 6).map(([k, v]) => [k, W.rooms[k].type, W.rooms[k].level, v]) };
})()
