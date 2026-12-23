// Bullets are flown, not teleported: each one advances its real speed every step, goes through what
// it can go through, and tells the world what it touched.
import { clamp, lerp, invLerp, rayCapsule } from '../core/math.js';

// energy lost when passing (times 1 / pen), and whether anything can pass at all
const THICK = { gypsum: 0.16, plaster: 0.2, wood: 0.22, card: 0.03, cloth: 0.05, plastic: 0.08, glass: 0.05, ceramic: 0.12, metal: 0.5, drum: 0.3, concrete: 9, tile: 9, brick: 1.4 };
export class Ballistics {
  constructor(game) { this.g = game; this.list = []; this.hitA = {}; this.hitP = {}; this.hitC = {}; }
  clear() { this.list.length = 0; }
  // b: {x,y,z,dx,dy,dz,vel,dmg,fall,pen,team,owner}. Runs its first step at once.
  shoot(b) { b.left = 140; b.gone = 0; b.e = 1; b.ox = b.x; b.oy = b.y; b.oz = b.z; b.t = 0; b.last = null; b.under = this.g.world.water.under(b.x, b.y, b.z); this.fly(b, b.vel / 60); if (b.tracer) { const m = b.from || { x: b.ox, y: b.oy, z: b.oz }; let e = b; if (b.left > 0) { const q = this.hitA, d = this.g.world.level.raycast(b.x, b.y, b.z, b.dx, b.dy, b.dz, 60, q) ? q.t : 60; e = { x: b.x + b.dx * d, y: b.y + b.dy * d, z: b.z + b.dz * d }; } this.g.fx.tracer(m.x, m.y, m.z, e.x, e.y, e.z, b.team === 'enemy' ? { c: [9, 4.4, 1.4], len: 0.013, s: 0.006 } : {}); } if (b.left > 0) this.list.push(b); return b; }
  step(dt) { const L = this.list; for (let i = L.length - 1; i >= 0; i--) { const b = L[i]; b.t += dt; this.fly(b, b.vel * dt); if (b.left <= 0) { L[i] = L[L.length - 1]; L.pop(); } } }
  dmgAt(b, d) { const f = b.fall; return b.dmg * b.e * (f ? lerp(1, f[2], invLerp(f[0], f[1], d)) : 1); }
  fly(b, len) {
    const G = this.g, W = G.world, L = W.level; let left = Math.min(len, b.left);
    for (let guard = 0; guard < 7 && left > 1e-3; guard++) {
      const A = this.hitA, P = this.hitP, C = this.hitC; let t = left, what = 0; if (L.raycast(b.x, b.y, b.z, b.dx, b.dy, b.dz, t, A, 1)) { t = A.t; what = 1; } if (W.props.raycast(b.x, b.y, b.z, b.dx, b.dy, b.dz, t, P)) { t = P.t; what = 2; }
      if (G.actors && G.actors.raycast(b, t, C)) { t = C.t; what = 3; } if (b.team === 'enemy') { const h = this.player(b, t); if (h >= 0) { t = h; what = 4; } else this.whiz(b, t); }
      { const w = G.wet.cross(b, t); if (w >= 0) { b.x += b.dx * w; b.z += b.dz * w; b.gone += w; b.left -= w; left -= w; if (b.under) G.wet.slow(b, w); if (!G.wet.shot(b, this.dmgAt(b, b.gone))) { b.left = 0; return; } b.y += Math.sign(b.dy) * 0.004; continue; } if (b.under) { G.wet.slow(b, t); if (b.left <= 0) return; } }
      if (!what) { b.x += b.dx * left; b.y += b.dy * left; b.z += b.dz * left; b.gone += left; b.left -= left; return; }
      b.x += b.dx * t; b.y += b.dy * t; b.z += b.dz * t; b.gone += t; b.left -= t; left -= t; const dmg = this.dmgAt(b, b.gone); let pass = 0.01, cost = 9;
      // the box round a pipe: on to the pipe itself, or past it
      if (what === 1 && A.box && A.box.pipe) { const r = round(b, A), q = r < 0 ? this.exit(A.box.b, b) : r; b.x += b.dx * q; b.y += b.dy * q; b.z += b.dz * q; b.gone += q; b.left -= q; left -= q; if (r < 0) continue; if (A.box.steam && G.steam) G.steam.hit(b.x, b.y, b.z, A.nx, A.ny, A.nz, dmg); }
      if (what === 1) { const s = L.theme.surf || {}, surf = A.box ? A.box.surf || (A.kind === 'wall' || A.kind === 'lintel' || A.kind === 'low' ? s.wall || 'gypsum' : 'concrete') : A.kind === 'floor' ? s.floor || 'carpet' : s.ceil || 'tile'; const outer = A.box && A.box.seg && A.box.seg.outer; G.fx.arch(b, A, surf, dmg); if (A.box && !outer) { cost = (THICK[surf] ?? 9) / Math.max(b.pen, 0.01) * (b.pellet ? 2.2 : 1); const n = Math.abs(A.nx * b.dx + A.ny * b.dy + A.nz * b.dz); pass = this.exit(A.box.b, b, n); if (pass > 0.7) cost = 9; } else if (A.kind === 'ceil' && surf === 'tile') cost = 9; }
      else if (what === 2) { if (P.prop.leaf) G.doors.shot(P.prop, b.x, b.y, b.z, dmg); G.fx.prop(b, P, dmg); const d = P.prop.def; cost = (THICK[d.s] ?? 0.3) / Math.max(b.pen, 0.01); pass = d.m < 3 ? 0.03 : 0.12; if (d.s === 'metal' && d.m > 60) cost = 9; b.last = P.prop; }
      else if (what === 3) { cost = (C.part >= 3 ? 0.24 : 0.42) / Math.max(b.pen, 0.05) * (b.pellet ? 1.6 : 1); pass = C.part >= 3 ? 0.11 : 0.24; C.thru = cost < 0.95 * b.e; C.deep = pass; G.actors.hit(b, C, dmg); if (b.gun && b.owner === G.player && !b.counted) { b.counted = true; G.weapons.stats.hits++; } }
      else { G.hurtPlayer(dmg, b); b.left = 0; return; }
      if (cost >= 0.95 * b.e) { b.left = 0; b.stop = what; return; } b.e -= cost; b.x += b.dx * pass; b.y += b.dy * pass; b.z += b.dz * pass; left -= pass; b.left -= pass; if (what === 1) { b.walls = (b.walls || 0) + 1; G.fx.exit(b, A, b.e); }
      // bullets tumble a little after passing something solid
      const k = 0.012 * (1 - b.e); b.dx += (Math.random() - 0.5) * k; b.dy += (Math.random() - 0.5) * k; b.dz += (Math.random() - 0.5) * k;
    }
  }
  // distance to the far side of a box
  exit(b, o) { let t = 1e9; const O = [o.x, o.y, o.z], D = [o.dx, o.dy, o.dz]; for (let i = 0; i < 3; i++) { if (Math.abs(D[i]) < 1e-7) continue; t = Math.min(t, ((D[i] > 0 ? b[i + 3] : b[i]) - O[i]) / D[i]); } return Math.max(0.01, t + 0.004); }
  player(b, max) { const P = this.g.player; if (!P.alive) return -1; const h = P.eyeH, c = Math.cos(P.yaw), s = Math.sin(P.yaw), lx = P.lean * 0.4, x = P.x + c * lx * 0.6, z = P.z - s * lx * 0.6; return rayCapsule(b.x, b.y, b.z, b.dx, b.dy, b.dz, P.x, P.y + 0.25, P.z, x, P.y + h - 0.02, z, 0.21, max); }
  whiz(b, t) { if (b.whizzed) return; const P = this.g.player, ex = P.x - b.x, ey = P.y + P.eyeH - b.y, ez = P.z - b.z, u = ex * b.dx + ey * b.dy + ez * b.dz; if (u < 0 || u > t) return; const d = Math.hypot(ex - b.dx * u, ey - b.dy * u, ez - b.dz * u); if (d < 1.9) { b.whizzed = true; this.g.emit('whiz', { x: b.x + b.dx * u, y: b.y + b.dy * u, z: b.z + b.dz * u, d }); } }
}
function round(b, A) { const q = A.box.pipe, i = (q[0] + 1) % 3, j = (q[0] + 2) % 3, O = [b.x, b.y, b.z], D = [b.dx, b.dy, b.dz], ox = O[i] - q[1 + i], oy = O[j] - q[1 + j], dx = D[i], dy = D[j], a = dx * dx + dy * dy; if (a < 1e-8) return 0; const h = ox * dx + oy * dy, d = h * h - a * (ox * ox + oy * oy - q[4] * q[4]); if (d < 0) return -1; const t = (-h - Math.sqrt(d)) / a; if (t < -0.02) return -1; const n = [0, 0, 0]; n[i] = (ox + dx * t) / q[4]; n[j] = (oy + dy * t) / q[4]; A.nx = n[0]; A.ny = n[1]; A.nz = n[2]; return Math.max(0, t); }
export { clamp };
