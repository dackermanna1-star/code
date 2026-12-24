// Static world queries in plain JS: capsule sliding, ground height (floors, ramps, low steps), ray casts with per-triangle props, line of sight.
const CELL = 2,
  OX = -40,
  OZ = -36,
  NX = 50,
  NZ = 52;
export class World {
  constructor(view) {
    const L = view.L;
    this.view = view;
    this.cols = L.col;
    this.grid = Array.from({ length: NX * NZ }, () => []);
    this.stamp = new Int32Array(L.col.length + 400);
    this.mark = 0;
    this.cols.forEach((c, i) => this.insert(c, i));
    this.ground_ = L.ground;
    this.ramps = L.ramps;
    this.gg = Array.from({ length: NX * NZ }, () => []);
    for (const g of L.ground) this.each(g.x0, g.x1, g.z0, g.z1, k => this.gg[k].push(g));
    this.triCache = new Map();
  }
  each(x0, x1, z0, z1, f) {
    for (let i = Math.max(0, Math.floor((x0 - OX) / CELL)); i <= Math.min(NX - 1, Math.floor((x1 - OX) / CELL)); i++)
      for (let j = Math.max(0, Math.floor((z0 - OZ) / CELL)); j <= Math.min(NZ - 1, Math.floor((z1 - OZ) / CELL)); j++) f(j * NX + i);
  }
  insert(c, i) {
    c.i = i;
    c.c = Math.cos(c.yaw || 0);
    c.s = Math.sin(c.yaw || 0);
    const ex = Math.abs(c.c) * c.hx + Math.abs(c.s) * c.hz,
      ez = Math.abs(c.s) * c.hx + Math.abs(c.c) * c.hz;
    this.each(c.x - ex - 0.02, c.x + ex + 0.02, c.z - ez - 0.02, c.z + ez + 0.02, k => this.grid[k].push(c));
    return c;
  }
  add(c) {
    c.surf ||= 'wall';
    this.cols.push(c);
    return this.insert(c, this.cols.length - 1);
  }
  move(c, x, z, yaw) {
    for (const g of this.grid) {
      const k = g.indexOf(c);
      if (k >= 0) g.splice(k, 1);
    }
    c.x = x;
    c.z = z;
    c.yaw = yaw;
    this.insert(c, c.i);
  }
  // highest walkable surface at or below y+step
  ground(x, y, z, step = 0.55) {
    let best = -1e9,
      surf = 'tile',
      room = -1;
    const i = Math.floor((x - OX) / CELL),
      j = Math.floor((z - OZ) / CELL);
    if (i < 0 || j < 0 || i >= NX || j >= NZ) return { y: -1e9 };
    const k = j * NX + i;
    for (const g of this.gg[k])
      if (x >= g.x0 && x <= g.x1 && z >= g.z0 && z <= g.z1 && g.y <= y + step && g.y > best) {
        best = g.y;
        room = g.room;
        surf = this.view.rooms[g.room]?.step || 'tile';
      }
    for (const r of this.ramps)
      if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) {
        const t = r.axis === 'x' ? (x - r.x0) / (r.x1 - r.x0) : (z - r.z0) / (r.z1 - r.z0),
          h = r.ya + (r.yb - r.ya) * t;
        if (h <= y + step && h > best) {
          best = h;
          surf = r.surf;
        }
      }
    for (const c of this.grid[k]) {
      if (c.off || c.slab || c.under || c.y1 > y + Math.min(step, 0.42) || c.y1 <= best || c.y0 > y + 0.5) continue;
      const dx = x - c.x,
        dz = z - c.z;
      if (Math.abs(dx * c.c - dz * c.s) < c.hx + 0.05 && Math.abs(dx * c.s + dz * c.c) < c.hz + 0.05) {
        best = c.y1;
        surf = c.surf === 'metal' ? 'metal' : surf;
      }
    }
    G.y = best;
    G.surf = surf;
    G.room = room;
    return G;
  }
  // standing on a flight of stairs rather than beneath it
  onRamp(p) {
    for (const r of this.ramps) {
      if (p.x < r.x0 || p.x > r.x1 || p.z < r.z0 || p.z > r.z1) continue;
      const t = r.axis === 'x' ? (p.x - r.x0) / (r.x1 - r.x0) : (p.z - r.z0) / (r.z1 - r.z0);
      if (p.y > r.ya + (r.yb - r.ya) * t - 0.55) return true;
    }
    return false;
  }
  // push a vertical capsule out of colliders; p = {x,y,z}
  resolve(p, r, h, o = {}) {
    let hit = null;
    for (let it = 0; it < 4; it++) {
      let moved = false;
      const i0 = Math.floor((p.x - r - OX) / CELL),
        i1 = Math.floor((p.x + r - OX) / CELL),
        j0 = Math.floor((p.z - r - OZ) / CELL),
        j1 = Math.floor((p.z + r - OZ) / CELL);
      const m = ++this.mark;
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const g = this.grid[j * NX + i];
          if (!g) continue;
          for (const c of g) {
            if (this.stamp[c.i] === m) continue;
            this.stamp[c.i] = m;
            if (c.off || c.slab || c.y1 <= p.y + 0.42 || c.y0 >= p.y + h || (o.ignore && o.ignore(c))) continue;
            if (c.under && this.onRamp(p)) continue;
            const dx = p.x - c.x,
              dz = p.z - c.z,
              lx = dx * c.c - dz * c.s,
              lz = dx * c.s + dz * c.c,
              qx = Math.max(-c.hx, Math.min(c.hx, lx)),
              qz = Math.max(-c.hz, Math.min(c.hz, lz));
            let ex = lx - qx,
              ez = lz - qz;
            const d2 = ex * ex + ez * ez;
            if (d2 >= r * r) continue;
            let nx, nz, pen;
            if (d2 > 1e-10) {
              const d = Math.sqrt(d2);
              nx = ex / d;
              nz = ez / d;
              pen = r - d;
            } else {
              const ax = c.hx - Math.abs(lx),
                az = c.hz - Math.abs(lz);
              if (ax < az) {
                nx = Math.sign(lx) || 1;
                nz = 0;
                pen = ax + r;
              } else {
                nx = 0;
                nz = Math.sign(lz) || 1;
                pen = az + r;
              }
            }
            const wx = nx * c.c + nz * c.s,
              wz = -nx * c.s + nz * c.c;
            p.x += wx * pen;
            p.z += wz * pen;
            moved = true;
            hit = c;
            H.nx = wx;
            H.nz = wz;
            H.c = c;
          }
        }
      if (!moved) break;
    }
    return hit ? H : null;
  }
  overlap(x, y, z, r, h) {
    const p = { x, y, z };
    const a = this.resolve(p, r, h);
    return !!a;
  }
  // ray vs yaw boxes. o: {skip(c), precise} → {t,nx,ny,nz,c}
  ray(ox, oy, oz, dx, dy, dz, max, o = {}) {
    const m = ++this.mark;
    let best = max,
      bc = null,
      bnx = 0,
      bny = 0,
      bnz = 0,
      tri = false;
    let i = Math.floor((ox - OX) / CELL),
      j = Math.floor((oz - OZ) / CELL);
    const si = dx > 0 ? 1 : -1,
      sj = dz > 0 ? 1 : -1;
    let tx = dx !== 0 ? ((i + (dx > 0 ? 1 : 0)) * CELL + OX - ox) / dx : 1e9,
      tz = dz !== 0 ? ((j + (dz > 0 ? 1 : 0)) * CELL + OZ - oz) / dz : 1e9;
    const ax = dx !== 0 ? Math.abs(CELL / dx) : 1e9,
      az = dz !== 0 ? Math.abs(CELL / dz) : 1e9;
    let t = 0;
    while (t <= best && i >= 0 && j >= 0 && i < NX && j < NZ) {
      for (const c of this.grid[j * NX + i]) {
        if (this.stamp[c.i] === m) continue;
        this.stamp[c.i] = m;
        if (c.off || c.under || (o.skip && o.skip(c))) continue;
        const px = ox - c.x,
          pz = oz - c.z,
          lx = px * c.c - pz * c.s,
          lz = px * c.s + pz * c.c,
          ddx = dx * c.c - dz * c.s,
          ddz = dx * c.s + dz * c.c,
          my = (c.y0 + c.y1) / 2,
          hy = (c.y1 - c.y0) / 2,
          ly = oy - my;
        let t0 = -1e9,
          t1 = 1e9,
          a = 0;
        {
          if (Math.abs(ddx) < 1e-9) {
            if (Math.abs(lx) > c.hx) continue;
          } else {
            let u = (-c.hx - lx) / ddx,
              v = (c.hx - lx) / ddx;
            if (u > v) {
              const q = u;
              u = v;
              v = q;
            }
            if (u > t0) {
              t0 = u;
              a = 0;
            }
            if (v < t1) t1 = v;
          }
          if (Math.abs(dy) < 1e-9) {
            if (Math.abs(ly) > hy) continue;
          } else {
            let u = (-hy - ly) / dy,
              v = (hy - ly) / dy;
            if (u > v) {
              const q = u;
              u = v;
              v = q;
            }
            if (u > t0) {
              t0 = u;
              a = 1;
            }
            if (v < t1) t1 = v;
          }
          if (Math.abs(ddz) < 1e-9) {
            if (Math.abs(lz) > c.hz) continue;
          } else {
            let u = (-c.hz - lz) / ddz,
              v = (c.hz - lz) / ddz;
            if (u > v) {
              const q = u;
              u = v;
              v = q;
            }
            if (u > t0) {
              t0 = u;
              a = 2;
            }
            if (v < t1) t1 = v;
          }
        }
        if (t0 > t1 || t1 < 0 || t0 >= best) continue;
        if (o.precise && c.prop !== undefined) {
          const q = this.propRay(c.prop, ox, oy, oz, dx, dy, dz, best);
          if (q) {
            best = q.t;
            bc = c;
            bnx = q.nx;
            bny = q.ny;
            bnz = q.nz;
            tri = true;
          }
          continue;
        }
        if (t0 < 0) continue;
        best = t0;
        bc = c;
        tri = false;
        if (a === 0) {
          const s = ddx > 0 ? -1 : 1;
          bnx = s * c.c;
          bny = 0;
          bnz = -s * c.s;
        } else if (a === 1) {
          bnx = 0;
          bny = dy > 0 ? -1 : 1;
          bnz = 0;
        } else {
          const s = ddz > 0 ? -1 : 1;
          bnx = s * c.s;
          bny = 0;
          bnz = s * c.c;
        }
      }
      if (tx < tz) {
        t = tx;
        tx += ax;
        i += si;
      } else {
        t = tz;
        tz += az;
        j += sj;
      }
    }
    if (!bc) return null;
    return { t: best, x: ox + dx * best, y: oy + dy * best, z: oz + dz * best, nx: bnx, ny: bny, nz: bnz, c: bc, surf: bc.surf, tri };
  }
  propRay(ix, ox, oy, oz, dx, dy, dz, max) {
    const p = this.view.L.props[ix],
      def = this.view.defs[p.n],
      buf = def.proc ? this.view.procBin : this.view.propBin;
    const q = p.q || [0, Math.sin(p.yaw / 2), 0, Math.cos(p.yaw / 2)],
      inv = (x, y, z) => {
        const [a, b, c, w] = [-q[0], -q[1], -q[2], q[3]],
          tx = 2 * (b * z - c * y),
          ty = 2 * (c * x - a * z),
          tz = 2 * (a * y - b * x);
        return [x + w * tx + b * tz - c * ty, y + w * ty + c * tx - a * tz, z + w * tz + a * ty - b * tx];
      };
    const o = inv(ox - p.x, oy - p.y, oz - p.z).map(v => v / p.s),
      d = inv(dx, dy, dz).map(v => v / p.s);
    let best = max,
      r = null;
    for (const s of def.s) {
      let c = this.triCache.get(s);
      if (!c) this.triCache.set(s, (c = [new Float32Array(buf, s.p, s.nv * 3), new Uint16Array(buf, s.i1, s.c1)]));
      const [P, I] = c;
      for (let i = 0; i < I.length; i += 3) {
        const a = I[i] * 3,
          b = I[i + 1] * 3,
          e = I[i + 2] * 3,
          ex = P[b] - P[a],
          ey = P[b + 1] - P[a + 1],
          ez = P[b + 2] - P[a + 2],
          fx = P[e] - P[a],
          fy = P[e + 1] - P[a + 1],
          fz = P[e + 2] - P[a + 2],
          hx = d[1] * fz - d[2] * fy,
          hy = d[2] * fx - d[0] * fz,
          hz = d[0] * fy - d[1] * fx,
          det = ex * hx + ey * hy + ez * hz;
        if (Math.abs(det) < 1e-12) continue;
        const f = 1 / det,
          sx = o[0] - P[a],
          sy = o[1] - P[a + 1],
          sz = o[2] - P[a + 2],
          u = f * (sx * hx + sy * hy + sz * hz);
        if (u < 0 || u > 1) continue;
        const qx = sy * ez - sz * ey,
          qy = sz * ex - sx * ez,
          qz = sx * ey - sy * ex,
          v = f * (d[0] * qx + d[1] * qy + d[2] * qz);
        if (v < 0 || u + v > 1) continue;
        const t = f * (fx * qx + fy * qy + fz * qz);
        if (t > 1e-4 && t < best) {
          best = t;
          let nx = ey * fz - ez * fy,
            ny = ez * fx - ex * fz,
            nz = ex * fy - ey * fx;
          const l = Math.hypot(nx, ny, nz) || 1;
          if (nx * d[0] + ny * d[1] + nz * d[2] > 0) {
            nx = -nx;
            ny = -ny;
            nz = -nz;
          }
          r = [nx / l, ny / l, nz / l];
        }
      }
    }
    if (!r) return null;
    const [x, y, z, w] = q,
      tx = 2 * (y * r[2] - z * r[1]),
      ty = 2 * (z * r[0] - x * r[2]),
      tz = 2 * (x * r[1] - y * r[0]);
    return { t: best, nx: r[0] + w * tx + y * tz - z * ty, ny: r[1] + w * ty + z * tx - x * tz, nz: r[2] + w * tz + x * ty - y * tx };
  }
  los(ax, ay, az, bx, by, bz) {
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az,
      l = Math.hypot(dx, dy, dz);
    if (l < 0.01) return true;
    return !this.ray(ax, ay, az, dx / l, dy / l, dz / l, l - 0.05, SEE);
  }
}
const G = { y: 0, surf: 'tile', room: 0 },
  H = { nx: 0, nz: 0, c: null };
export const SEE = { skip: c => c.surf === 'glass' || c.rail || c.soft || c.slab === 2 };
