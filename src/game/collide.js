// What the walker can stand on and bump into. Uses the same fields the meshes were cut from, so walls are where they look.
import { HOUSES, TOWER, WALL, STREAM, SPRING, RECT, toLocal, waterY, streamHalf, wallHalf } from '../world/layout.js';
import { ARCHETYPES, houseSDF, stepY, rOval } from '../world/house.js'; import { GI } from '../world/gi.js';
import { towerSDF, towerUV, treadY, towerR, passageSDF, enclosureSDF, stairEnd, gWall } from '../world/structures.js';
import { polyDist, clamp, smooth } from '../world/util.js';
const CELL = 6, NONE = [];
export class World {
  constructor(a) { this.s = a.scene; this.nx = this.s.nx; this.c = a.circles; this.grid = new Map(); for (let i = 0; i < this.c.length; i += 4) { const k = Math.floor(this.c[i] / CELL) * 4096 + Math.floor(this.c[i + 1] / CELL); (this.grid.get(k) || this.grid.set(k, []).get(k)).push(i); } this.hg = new Map(); HOUSES.forEach((h, i) => { const e = { h, a: ARCHETYPES[h.a], i }; for (let p = Math.floor((h.x - 5.3) / 8); p <= (h.x + 5.3) / 8; p++) for (let q = Math.floor((h.z - 5.3) / 8); q <= (h.z + 5.3) / 8; q++) { const k = p * 4096 + q; (this.hg.get(k) || this.hg.set(k, []).get(k)).push(e); } }); }
  houses(x, z) { return this.hg.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)) || NONE; }
  height(x, z) { const s = this.s, u = clamp((x - RECT.x0) * 2, 0, s.nx - 1.001), v = clamp((z - RECT.z0) * 2, 0, s.nz - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, o = j * s.nx + i, a = s.hm[o], b = s.hm[o + 1], c = s.hm[o + s.nx], d = s.hm[o + s.nx + 1]; return f + g < 1 ? a + (b - a) * f + (c - a) * g : d + (c - d) * (1 - f) + (b - d) * (1 - g); }
  maps(x, z) { const s = this.s, i = clamp(Math.round((x - RECT.x0) * 2), 0, s.nx - 1), j = clamp(Math.round((z - RECT.z0) * 2), 0, s.nz - 1), o = (j * s.nx + i) * 4, g = s.gmap; return { path: g[o] / 255, veg: g[o + 1] / 255, wet: g[o + 2] / 255, rock: g[o + 3] > 128 ? (g[o + 3] - 128) / 127 : 0 }; }
  /** distance to the nearest solid at a point (houses, tower, enclosures) */
  solid(x, y, z) {
    let d = 9; for (const { h, a } of this.houses(x, z)) { const q = Math.hypot(x - h.x, z - h.z); if (q > 5.2) continue; const [lx, lz] = toLocal(h, x, z), s = houseSDF(a, lx, (y - h.y) / h.s, lz) * h.s; if (s < d) d = s; }
    const r = Math.hypot(x, z); if (r < 7) d = Math.min(d, towerSDF(x, y, z, false)); if (x > -3 && x < 7 && z > -9 && z < 8.5 && y < 2.2) d = Math.min(d, enclosureSDF(x, y, z)); return d;
  }
  wall(x, z) { const w = polyDist(WALL.P, x, z); return w; }
  /** first hit along a ray, for the lamp's bounce light and for sound occlusion */
  ray(o, d, max = 30) { let t = .25; for (let i = 0; i < 64 && t < max; i++) { const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t, g = y - this.floor(x, z, y).y, w = this.wall(x, z), wh = WALL.height(w.t) + gWall(w.t), wd = y < wh ? w.d - .85 : 9, s = Math.min(this.solid(x, y, z), g * .8, wd); if (s < .03) return { t, p: [x, y, z] }; t += Math.max(s * .85, .03); } return null; }
  /** walking surface under (x,z) reachable from height y */
  floor(x, z, y) {
    const r = Math.hypot(x, z); let g = this.height(x, z), mat = null, room = -1; 
    if (r < 4.6) { const [u, v] = towerUV(x, z); if (y > TOWER.h - 1.1 && r < 3.5 && !(Math.abs(v) < TOWER.passW / 2 + .02 && u > stairEnd - TOWER.shaft - .25 && u < stairEnd)) return { y: TOWER.h - .03, mat: 'stone', room: -1 }; if (Math.abs(v) < TOWER.passW / 2 + .05 && u < stairEnd + .1) return { y: treadY(u), mat: u < TOWER.u0 ? 'dirt' : 'stone', room: u > -4.1 && y < TOWER.h - .6 ? GI.towerRoom : -1, stair: u > TOWER.u0 - .35 }; if (y > TOWER.h - 1.1 && r < 3.5) return { y: TOWER.h - .03, mat: 'stone', room: -1 }; return { y: 0, mat: 'dirt', room: -1 }; }
    for (const { h, a, i } of this.houses(x, z)) { const q = Math.hypot(x - h.x, z - h.z); if (q > 4.2) continue; const [lx, lz] = toLocal(h, x, z), rr = Math.hypot(lx, lz), ro = rOval(a, Math.atan2(lz, lx)), b = a.roof === 'ruin' || a.roof === 'build'; if (rr < ro - .1 || (lx > 0 && Math.abs(lz) < a.dw / 2 + .06 && lx < a.x1)) { const ly = lx > a.x0 && Math.abs(lz) < a.dw / 2 + .12 ? stepY(a, lx) : -a.d; let Y = h.y + ly * h.s; if (a.roof === 'ruin') { let t = .6; while (t > -a.d && houseSDF(a, lx, t, lz) > 0) t -= .04; Y = Math.max(Y, h.y + t * h.s); } if (a.bench && rr < ro) { const th = Math.atan2(lz, lx), da = Math.abs(((th - a.bench.a + 9.42478) % 6.28319) - 3.14159) * rr; if (da < a.bench.w * (a.R - .4) && rr > ro - .22 - a.bench.d) Y = h.y + (-a.d + a.bench.h) * h.s; } return { y: Y, mat: 'dirt', floor: 1, steps: lx > a.x0 - .5 && Math.abs(lz) < a.dw / 2 + .12, room: b ? -1 : i, house: h, arch: a, rr, lx }; } }
    const w = this.wall(x, z); return { y: g, mat, room, w };
  }
  /** pushes a capsule (radius r, feet at y, height hgt) out of everything; returns corrected [x,z] */
  push(x, z, y, r, hgt, stair = false) {
    const ys = (stair ? [.78, 1.25] : [.34, .85, 1.3]).map(k => y + Math.min(k, hgt - .12)); for (let it = 0; it < 4; it++) { let moved = 0;
      for (const yy of ys) { const d = this.solid(x, yy, z); if (d < r) { const e = .03, gx = this.solid(x + e, yy, z) - this.solid(x - e, yy, z), gz = this.solid(x, yy, z + e) - this.solid(x, yy, z - e), l = Math.hypot(gx, gz); if (l > 1e-4) { const k = Math.min(r - d, .12); x += gx / l * k; z += gz / l * k; moved = 1; } } }
      const w = this.wall(x, z), top = WALL.height(w.t) + gWall(w.t), wr = wallHalf(0, 4, w.t) + .08; if (w.d < wr + r && top > y + .5 && w.t > .05 && w.t < WALL.L - .05) { const P = WALL.P, a = P[w.i], b = P[w.i + 1], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz), nx = -tz / l * w.side, nz = tx / l * w.side, k = wr + r - w.d; x += nx * k; z += nz * k; moved = 1; }
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) for (const k of this.grid.get(i * 4096 + j) || []) { const C = this.c, dx = x - C[k], dz = z - C[k + 1], q = Math.hypot(dx, dz), R = C[k + 2] + r * .8; if (q < R && q > 1e-4) { x += dx / q * (R - q); z += dz / q * (R - q); moved = 1; } } if (!moved) break; } if (y > TOWER.h - .6) { const q = Math.hypot(x, z); if (q < 4 && q > 3.3) { x *= 3.3 / q; z *= 3.3 / q; } } return [x, z]; }
  /** clear height above a floor point */
  ceiling(x, z, y) { for (let t = .7; t < 1.9; t += .06) if (this.solid(x, y + t, z) < .07) return t; return 2.2; }
  water(x, z) { const s = Math.hypot(x - SPRING.x, z - SPRING.z); if (s < SPRING.r + 1) return waterY(0); if (Math.abs(x - 165) > 70) return -99; const p = polyDist(STREAM.P, x, z); return p.d < streamHalf(p.t) + .9 ? waterY(p.t) : -99; }
  surface(x, z, f, wet, eye) { const wl = this.water(x, z); if (wl - f.y > .03) return 'water'; if (f.mat) return f.mat; const m = this.maps(x, z); if (m.rock > .5) return 'gravel'; if (m.wet > .62 || wet > .55) return m.veg > .5 && m.wet < .8 ? 'grass' : 'mud'; if (m.veg > .42 && m.path < .4) return 'grass'; return m.path > .5 ? 'dirt' : 'gravel'; }
}
