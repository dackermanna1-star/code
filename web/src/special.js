// Places where the general rules give way to a hand-made reconstruction. Coordinates are EPSG:6677 metres (east, north).
// SKIP: surveyed building left out because landmarks.js draws it. CUT: only the part above `y` metres is left out.
export const SKIP = [[-3344, -32047, 9], [-3301, -31787, 12], [-3346, -31756, 5], [-5568, -31551, 4], [-7369, -32660, 40], [-7353, -32688, 40], [-7555, -34012, 14], [-9836, -31893, 5], [-8007, -35955, 45], [-3582, -41050, 40]];
// STYLE: surveyed shapes whose walls need a particular finish [E, N, radius, facade, side, tint, bay, storey, least height].
export const STYLE = [[-12039, -37727, 14, 'curtain', 'curtain', [206, 220, 230], 3.6, 4.2, 40], [-6092, -35360, 45, 'brickfront', 'brickfront', [206, 112, 88], 4.6, 5.2, 30], [-3310, -31650, 25, 'temple', 'temple', [214, 92, 70], 5, 6, 20], [-12345, -34220, 45, 'curtain', 'curtain', [226, 234, 240], 3.4, 4, 150], [-3606, -33623, 20, 'sideconc', 'sideconc', [226, 214, 190], 5, 5, 30]];
export const CUT = [[-7958, -37874, 60, 27], [-2046.7, -32168.8, 62, 34]];
// suspended or trussed spans: no piers from the generic viaduct builder. [from, to, half width]
export const SPANS = [[-6610, -40226, -6064, -40435, 34], [-440, -43072, -770, -43363, 30], [-320, -42967, -890, -43469, 30]];
// crossings framed by large video screens [e, n, radius]
export const SCREENS = [[-12020, -37760, 75], [-11900, -34060, 70], [-5640, -33290, 60], [-6215, -36455, 55], [-5310, -34850, 40]];
export function marks(T) { // per tile: set of building indices to skip, map of indices to cut
  if (T.marks) return T.marks; const m = T.marks = { skip: new Set(), cut: new Map() }, B = T.B, P = T.pre; if (!B) return m; const ox = T.tx * 1000, oy = T.ty * 1000;
  for (const [e, n, r, y] of [...SKIP, ...CUT]) { if (e < ox - 300 || e > ox + 1300 || n < oy - 300 || n > oy + 1300) continue; for (let i = 0; i < B.n; i++) { const b = P.box[i]; if (y === undefined ? Math.hypot(b.x + ox - e, oy - b.z - n) < r : B.h[i] > 200 && Math.hypot(b.x + ox - e, oy - b.z - n) < r + 160) y === undefined ? m.skip.add(i) : m.cut.set(i, [e - ox, oy - n, r, y]); } }
  // small sheds recorded in the middle of a carriageway (kiosks of old roadworks, ventilation shafts since moved) would block the traffic
  for (let i = 0; i < B.n; i++) { const b = P.box[i]; if (b.hx > 5 || b.hz > 5 || B.h[i] > 5) continue; for (const w of T.ways) { if (w.c > 6 || w.el || !w.h) continue; let hit = false; for (let k = 1; k < w.n; k++) { const ax = w.p[k * 2 - 2], az = w.p[k * 2 - 1]; if (Math.abs(ax - b.x) > 200 || Math.abs(az - b.z) > 200) continue; const dx = w.p[k * 2] - ax, dz = w.p[k * 2 + 1] - az, q = Math.max(0, Math.min(1, ((b.x - ax) * dx + (b.z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * q - b.x, az + dz * q - b.z) < w.h * .7) { hit = true; break; } } if (hit) { m.skip.add(i); break; } } }
  return m;
}
export const inSpan = (e, n) => SPANS.some(([a, b, c, d, w]) => { const dx = c - a, dy = d - b, l = Math.hypot(dx, dy), t = ((e - a) * dx + (n - b) * dy) / l, o = Math.abs((e - a) * dy - (n - b) * dx) / l; return t > 0 && t < l && o < w; });
