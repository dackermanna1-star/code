// Collects everything other modules need to know about placed objects: collision shapes, walkable platforms, keep-out areas for planting.
import * as P from './street.js';
import { clamp } from '../core/math.js';
const CELL = 4, key = (x, z) => Math.floor((x + 600) / CELL) * 4096 + Math.floor((z + 600) / CELL);
export class Site {
  constructor() { this.obs = new Map(); this.plat = new Map(); this.keep = new Map(); this.lights = []; this.n = 0; this.dyn = []; }
  put(map, o, r) { const x0 = Math.floor((o.x - r + 600) / CELL), x1 = Math.floor((o.x + r + 600) / CELL), z0 = Math.floor((o.z - r + 600) / CELL), z1 = Math.floor((o.z + r + 600) / CELL); for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = i * 4096 + j; let a = map.get(k); if (!a) map.set(k, (a = [])); a.push(o); } this.n++; }
  obb(L, x0, z0, x1, z1) { const [x, z] = L.toW((x0 + x1) / 2, (z0 + z1) / 2), c = Math.cos(L.ry), s = Math.sin(L.ry); return { x, z, hx: Math.abs(x1 - x0) / 2, hz: Math.abs(z1 - z0) / 2, c, s }; }
  // obstacles
  block(L, x0, z0, x1, z1, h = 3) { const o = this.obb(L, x0, z0, x1, z1); o.y1 = L.pad + h; this.put(this.obs, o, Math.hypot(o.hx, o.hz) + 0.4); this.put(this.keep, o, Math.hypot(o.hx, o.hz) + 1); return o; }
  wall(L, x0, z0, x1, z1, th = 0.08, h = 1) { const [ax, az] = L ? L.toW(x0, z0) : [x0, z0], [bx, bz] = L ? L.toW(x1, z1) : [x1, z1], l = Math.hypot(bx - ax, bz - az) || 1e-3, o = { x: (ax + bx) / 2, z: (az + bz) / 2, hx: l / 2, hz: th, c: (bx - ax) / l, s: -(bz - az) / l, y1: (L ? L.pad : P.heightAt(ax, az)) + h }; this.put(this.obs, o, l / 2 + 0.4); this.put(this.keep, o, l / 2 + 0.5); return o; }
  pole(L, x, z, r = 0.15, h = 3) { const [X, Z] = L ? L.toW(x, z) : [x, z], o = { x: X, z: Z, r, y1: (L ? L.pad : P.heightAt(X, Z)) + h }; this.put(this.obs, o, r + 0.4); this.put(this.keep, o, r + 0.4); return o; }
  box(x, z, ry, hx, hz, h = 1.5) { const o = { x, z, hx, hz, c: Math.cos(ry), s: Math.sin(ry), y1: P.heightAt(x, z) + h }; this.put(this.obs, o, Math.hypot(hx, hz) + 0.4); this.put(this.keep, o, Math.hypot(hx, hz) + 0.5); return o; }
  drop(o) { for (const m of [this.obs, this.keep]) for (const a of m.values()) { const i = a.indexOf(o); if (i >= 0) a.splice(i, 1); } }
  unstep(L) { for (const a of this.plat.values()) for (let i = a.length - 1; i >= 0; i--) if (a[i].L === L) a.splice(i, 1); } // porch and steps are now pieces of a broken house
  at(x, z) { return this.obs.get(key(x, z)); }
  tall(x, z, m, y) { const a = this.obs.get(key(x, z)); if (a) for (const o of a) if (o.y1 > y && Site.inside(o, x, z, m)) return true; return false; }
  // platforms the walker can stand on
  step(L, x0, z0, x1, z1, y) { const o = this.obb(L, x0, z0, x1, z1); o.y = L.pad + y; o.L = L; this.put(this.plat, o, Math.hypot(o.hx, o.hz) + 0.2); this.put(this.keep, o, Math.hypot(o.hx, o.hz) + 1); }
  // no-planting areas (drives, paths, beds of gravel)
  hard(L, x0, z0, x1, z1) { this.put(this.keep, this.obb(L, x0, z0, x1, z1), Math.hypot(x1 - x0, z1 - z0) / 2 + 1); }
  static inside(o, x, z, m = 0) { const dx = x - o.x, dz = z - o.z; if (o.r != null) return dx * dx + dz * dz < (o.r + m) ** 2; return Math.abs(dx * o.c - dz * o.s) < o.hx + m && Math.abs(dx * o.s + dz * o.c) < o.hz + m; }
  blocked(x, z, m = 0) { const a = this.keep.get(key(x, z)); if (a) for (const o of a) if (Site.inside(o, x, z, m)) return true; return false; }
  hits(x, z, m = 0) { const a = this.obs.get(key(x, z)); if (a) for (const o of a) if (Site.inside(o, x, z, m)) return true; return false; } // solid things only
  height(x, z, y0 = 1e9) { let h = P.heightAt(x, z); const a = this.plat.get(key(x, z)); if (a) for (const o of a) if (o.y > h && o.y < y0 + 0.5 && Site.inside(o, x, z, 0.02)) h = o.y; return h; }
  // how much of the straight line between two points runs through houses (0..1), for sound
  between(a, b) { const dx = b.x - a[0], dz = b.z - a[2], d = Math.hypot(dx, dz), n = Math.min(60, Math.ceil(d / 1.6)); let k = 0; for (let i = 1; i < n; i++) { const x = a[0] + (dx * i) / n, z = a[2] + (dz * i) / n, l = this.obs.get(key(x, z)); if (l) for (const o of l) if (o.hx > 1.5 && o.hz > 1.5 && o.y1 - a[1] > 0.6 && Site.inside(o, x, z)) { k++; break; } } return clamp(k / 3, 0, 1); }
  // circle vs. everything: returns the corrected position
  resolve(x, z, r, y) { for (let it = 0; it < 3; it++) { let a = this.obs.get(key(x, z)); if (this.dyn.length) a = a ? [...a, ...this.dyn] : this.dyn; if (!a) break; let hit = false; for (const o of a) { if (o.y1 < y + 0.35) continue; const dx = x - o.x, dz = z - o.z; if (o.r != null) { const d = Math.hypot(dx, dz), R = o.r + r; if (d < R && d > 1e-5) { x = o.x + (dx / d) * R; z = o.z + (dz / d) * R; hit = true; } continue; } const u = dx * o.c - dz * o.s, v = dx * o.s + dz * o.c, cu = clamp(u, -o.hx, o.hx), cv = clamp(v, -o.hz, o.hz); let eu = u - cu, ev = v - cv, d = Math.hypot(eu, ev); if (d >= r) continue; let nu, nv; if (d < 1e-5) { const pu = o.hx - Math.abs(u), pv = o.hz - Math.abs(v); if (pu < pv) { nu = Math.sign(u) * (o.hx + r); nv = v; } else { nu = u; nv = Math.sign(v) * (o.hz + r); } } else { nu = cu + (eu / d) * r; nv = cv + (ev / d) * r; } x = o.x + nu * o.c + nv * o.s; z = o.z - nu * o.s + nv * o.c; hit = true; } if (!hit) break; } return [x, z]; }
}
