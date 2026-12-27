// First-person body: walking, running, jumping, free flight and collision against the real footprints and street furniture.
import { clamp } from './math.js';
const R = .28, EYE = 1.62, TALL = 1.75, STEP = .42;
export class Player {
  constructor(world) { this.w = world; this.x = 0; this.y = 0; this.z = 0; this.vx = this.vy = this.vz = 0; this.yaw = 0; this.pitch = 0; this.fly = false; this.ground = true; this.speed = 24; this.bob = 0; this.eye = EYE; this.stride = 0; this.surface = 'ground'; this.noclip = false; this.air = 0; }
  // collision soups that can reach a point: the tile, its neighbours near an edge, and street cells around it
  soups(x, z) {
    if (this.room) return [this.room.soup(x, z)]; const o = [], [tx, ty] = this.w.tileAt(x, z); if (this.extra) this.extra.soups(x, z, o); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const t = this.w.tiles.get(tx + i + ',' + (ty + j)); if (!t || !t.near) continue; const lx = x - t.X - 500, lz = z - t.Z + 500; if (Math.abs(lx) > 511 || Math.abs(lz) > 511) continue; o.push([t.near.col, lx, -t.far.y0, lz]); if (t.cells) for (const c of t.cells.values()) if (c.d && !c.out) { const cx = x - c.x - 62.5, cz = z - c.z - 62.5; if (Math.abs(cx) < 81 && Math.abs(cz) < 81) o.push([c.d.col, cx, -c.d.y, cz]); } }
    return o;
  }
  bucket(c, x, z) { const S = 2 * c.half / c.G, i = clamp(Math.floor((x + c.half) / S), 0, c.G - 1), j = clamp(Math.floor((z + c.half) / S), 0, c.G - 1), k = j * c.G + i; return [c.start[k], c.start[k + 1]]; }
  // highest surface under a point no higher than `top`; also the lowest ceiling above it
  floor(x, z, top) {
    let best = this.room ? this.room.room.y : this.w.height(x, z), kind = 'ground', ceil = 1e9; for (const [c, lx, oy, lz] of this.soups(x, z)) { const { pos, idx, list, q } = c, X = lx * q, Z = lz * q, [a, b] = this.bucket(c, lx, lz); for (let i = a; i < b; i++) { const t = list[i] * 3, p = idx[t] * 3, u = idx[t + 1] * 3, v = idx[t + 2] * 3, x0 = pos[p], z0 = pos[p + 2], x1 = pos[u], z1 = pos[u + 2], x2 = pos[v], z2 = pos[v + 2], d = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2); if (d > -1 && d < 1) continue; const e = ((z1 - z2) * (X - x2) + (x2 - x1) * (Z - z2)) / d, f = ((z2 - z0) * (X - x2) + (x0 - x2) * (Z - z2)) / d; if (e < 0 || f < 0 || e + f > 1) continue; const y = (e * pos[p + 1] + f * pos[u + 1] + (1 - e - f) * pos[v + 1]) / q - oy; if (y <= top) { if (y > best) { const dy0 = pos[u + 1] - pos[p + 1], dy1 = pos[v + 1] - pos[p + 1], nx = dy0 * (z2 - z0) - (z1 - z0) * dy1, nz = (x1 - x0) * dy1 - dy0 * (x2 - x0); if (Math.abs(d) > .55 * Math.hypot(nx, nz)) { best = y; kind = 'built'; } } } else if (y < ceil && y > top + .3) ceil = y; } }
    this.ceil = ceil; this.surface = kind; return best;
  }
  // push a vertical capsule out of every wall it touches
  resolve(x, y, z) {
    let hit = false; for (let it = 0; it < 3; it++) { let moved = false; for (const h of [STEP + .06, 1.05, TALL - .12]) for (const [c, lx0, oy, lz0] of this.soups(x, z)) { const { pos, idx, list, q } = c, H = (y + h + oy) * q, S = 2 * c.half / c.G; let lx = lx0, lz = lz0; const i0 = clamp(Math.floor((lx - R + c.half) / S), 0, c.G - 1), i1 = clamp(Math.floor((lx + R + c.half) / S), 0, c.G - 1), j0 = clamp(Math.floor((lz - R + c.half) / S), 0, c.G - 1), j1 = clamp(Math.floor((lz + R + c.half) / S), 0, c.G - 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = c.start[j * c.G + i], e = c.start[j * c.G + i + 1]; k < e; k++) { const t = list[k] * 3, a = idx[t] * 3, b = idx[t + 1] * 3, d = idx[t + 2] * 3, ya = pos[a + 1] - H, yb = pos[b + 1] - H, yd = pos[d + 1] - H; if (ya > 0 && yb > 0 && yd > 0 || ya < 0 && yb < 0 && yd < 0) continue; let px = 0, pz = 0, qx = 0, qz = 0, n = 0; const cut = (u, v, yu, yv) => { if (yu > 0 === yv > 0 || n > 1) return; const s = yu / (yu - yv), X = (pos[u] + (pos[v] - pos[u]) * s) / q, Z = (pos[u + 2] + (pos[v + 2] - pos[u + 2]) * s) / q; n++ ? (qx = X, qz = Z) : (px = X, pz = Z); }; cut(a, b, ya, yb); cut(b, d, yb, yd); cut(d, a, yd, ya); if (n < 2) continue;
        const ex = qx - px, ez = qz - pz, l = ex * ex + ez * ez, s = l > 1e-6 ? clamp(((lx - px) * ex + (lz - pz) * ez) / l, 0, 1) : 0, dx = lx - px - ex * s, dz = lz - pz - ez * s, m = Math.hypot(dx, dz); if (m >= R) continue; const f = m > 1e-4 ? (R - m) / m : 0; lx += dx * f; lz += dz * f; x += dx * f; z += dz * f; moved = hit = true; } }
      if (!moved) break; }
    this.hit = hit; return [x, z];
  }
  update(dt, I) { // I: { f, s, u, run } in -1..1
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); this.air = this.ground ? 0 : this.air + dt;
    if (this.fly) {
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), v = this.speed * (I.run ? 5 : 1), k = 1 - Math.exp(-dt * 3.2), tx = (sy * cp * I.f + cy * I.s) * v, ty = (sp * I.f + I.u) * v, tz = (-cy * cp * I.f + sy * I.s) * v; this.vx += (tx - this.vx) * k; this.vy += (ty - this.vy) * k; this.vz += (tz - this.vz) * k; const sp2 = Math.hypot(this.vx, this.vy, this.vz), n = sp2 < 60 && !this.noclip ? clamp(Math.ceil(sp2 * dt / .25), 1, 8) : 1;
      for (let i = 0; i < n; i++) { let x = this.x + this.vx * dt / n, z = this.z + this.vz * dt / n, y = this.y + this.vy * dt / n; if (sp2 < 60 && !this.noclip) { [x, z] = this.resolve(x, y, z); const g = this.floor(x, z, Math.max(this.y, y) + STEP); if (y < g + .02) { y = g; if (this.vy < -.5 && sp2 < 14 && I.u < 0) { this.fly = false; this.ground = true; this.vy = 0; this.landed = true; } else this.vy = Math.max(0, this.vy); } if (y + TALL > this.ceil) y = this.y; } else y = Math.max(y, this.w.height(x, z) + .3); this.x = x; this.y = Math.min(y, 6000); this.z = z; } this.eye += (EYE - this.eye) * k; return;
    }
    const v = this.swim ? .9 : I.run ? 5.2 : 1.65, l = Math.max(1, Math.hypot(I.f, I.s)), k = 1 - Math.exp(-dt * (this.ground ? 11 : 1.6)), tx = (sy * I.f + cy * I.s) / l * v, tz = (-cy * I.f + sy * I.s) / l * v; this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k;
    if (I.jump && this.ground) { this.vy = 3.35; this.ground = false; this.jumped = true; } if (!this.ground) this.vy -= 9.81 * dt; const sp = Math.hypot(this.vx, this.vz), n = clamp(Math.ceil(Math.max(sp, Math.abs(this.vy)) * dt / .12), 1, 12);
    for (let i = 0; i < n; i++) { const ox = this.x, oz = this.z; let x = this.x + this.vx * dt / n, z = this.z + this.vz * dt / n, y = this.y + (this.ground ? 0 : this.vy * dt / n); [x, z] = this.resolve(x, y, z); const g = this.floor(x, z, this.y + STEP + .02); if (this.ground) { if (g < this.y - .5) { this.ground = false; this.vy = 0; } else y = g; } else { if (this.vy > 0 && y + TALL > this.ceil) { this.vy = 0; y = this.y; } if (y <= g) { y = g; this.ground = true; this.fall = -this.vy; this.vy = 0; this.landed = true; } } this.x = x; this.y = y; this.z = z; if (this.hit) { this.vx += ((x - ox) / (dt / n) - this.vx) * .5; this.vz += ((z - oz) / (dt / n) - this.vz) * .5; } }
    const wy = this.room ? null : this.w.waterY(this.x, this.z); this.swim = wy !== null && this.y < wy - 1.02; if (this.swim) { this.y = wy - 1.05; this.vy = 0; this.ground = true; }
    if (this.ground) { const m = Math.hypot(this.vx, this.vz); this.bob += m * dt * (I.run ? 2.35 : 3.9); this.stride += m * dt; } this.eye += (EYE + (this.ground ? Math.sin(this.bob * 2) * .022 * clamp(sp / 2, 0, 1.6) : 0) - this.eye) * (1 - Math.exp(-dt * 14));
  }
  get cam() { return [this.x, this.y + this.eye, this.z]; }
  // lift: from a door at the foot of a building to its roof, and back
  useLift() {
    if (this.lift) { const b = this.lift; const [x, y, z] = b.door; this.lift = null; this.place(x, y, z); return 'street'; } const sy = Math.sin(this.yaw), cy = -Math.cos(this.yaw); let wall = 0; for (let d = .3; d < 3.2; d += .15) { const x = this.x + sy * d, z = this.z + cy * d, [a, b] = this.resolve(x, this.y, z); if (Math.hypot(a - x, b - z) > .05) { wall = d; break; } } if (!wall) return null;
    for (const d of [2.5, 4, 6, 9]) { const x = this.x + sy * (wall + d), z = this.z + cy * (wall + d), g = this.floor(x, z, 2000); if (g - this.y > 5 && this.surface === 'built') { const door = [this.x, this.y, this.z]; this.place(x, g, z); this.lift = { door }; return 'roof'; } } return null;
  }
  place(x, y, z) { this.x = x; this.y = y; this.z = z; this.vx = this.vy = this.vz = 0; this.ground = true; this.fly = false; }
}
