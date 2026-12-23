// First-person body: eye height, gait, stairs, collision with walls, furniture and door leaves.
const R = .21, EYE = 1.62, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const SURFACE = { c1: 'terrazzo', c2: 'lino', vest: 'terrazzo', ward: 'terrazzo', stair: 'stairs', prim: 'lino', rus: 'planks', geo: 'planks', chem: 'lino', inf: 'lino', cant: 'tile', wc: 'tile', gym: 'gym' };

export class Player {
  constructor(engine) {
    this.e = engine; this.m = engine.meta; this.x = 21; this.y = 0; this.z = -4.2; this.yaw = Math.PI; this.pitch = 0; this.vx = this.vz = 0; this.vis = 0; this.phase = 0; this.keys = {}; this.stick = [0, 0]; this.bob = 1; this.amp = 0; this.sideTilt = 0; this.side = 1; this.onStep = null; this.speed = 0; this.breath = 0;
    this.box = this.m.col.map(c => ({ a: c, door: c[6] })); this.closed = {};
  }
  spawn(x, y, z, yaw, pitch = 0) { Object.assign(this, { x, y, z, yaw, pitch, vx: 0, vz: 0, vis: y }); }
  look(dx, dy) { this.yaw -= dx; this.pitch = clamp(this.pitch - dy, -1.45, 1.45); }
  ground(x, z, feet) {
    let best = -1e9; for (const f of this.m.floors) if (x >= f[0] - .01 && x <= f[1] + .01 && z >= f[2] - .01 && z <= f[3] + .01 && f[4] <= feet + .42 && f[4] > best) best = f[4];
    for (const r of this.m.ramps) if (x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3]) { const h = r[4] + (r[5] - r[4]) * (z - r[2]) / (r[3] - r[2]); if (h <= feet + .42 && h > best) best = h; }
    return best;
  }
  push() {   // resolve the body circle against boxes, then against open door leaves
    for (let it = 0; it < 3; it++) {
      let hit = false;
      for (const b of this.box) {
        const c = b.a; if (b.door >= 0 && !this.closed[b.door]) continue; if (c[4] < this.y + .22 || c[1] > this.y + 1.7) continue; if (this.x < c[0] - R || this.x > c[3] + R || this.z < c[2] - R || this.z > c[5] + R) continue;
        const qx = clamp(this.x, c[0], c[3]), qz = clamp(this.z, c[2], c[5]); let dx = this.x - qx, dz = this.z - qz, d = Math.hypot(dx, dz);
        if (d >= R) continue; if (d > 1e-5) { this.x = qx + dx / d * R; this.z = qz + dz / d * R; } else { const e = [this.x - c[0], c[3] - this.x, this.z - c[2], c[5] - this.z], k = e.indexOf(Math.min(...e)); if (k === 0) this.x = c[0] - R; else if (k === 1) this.x = c[3] + R; else if (k === 2) this.z = c[2] - R; else this.z = c[5] + R; } hit = true;
      }
      for (const d of this.e.doors) {
        if (this.closed[d.gid] || Math.abs(d.hinge[1] - this.y) > 1.2) continue; const a = (d.base + d.ang) * Math.PI / 180, ux = Math.cos(a), uz = -Math.sin(a), t = clamp((this.x - d.hinge[0]) * ux + (this.z - d.hinge[2]) * uz, 0, d.w), qx = d.hinge[0] + ux * t, qz = d.hinge[2] + uz * t, dx = this.x - qx, dz = this.z - qz, l = Math.hypot(dx, dz), r = R + .03; if (l < r && l > 1e-5) { this.x = qx + dx / l * r; this.z = qz + dz / l * r; hit = true; }
      }
      if (!hit) break;
    }
  }
  update(dt, frozen) {
    this.closed = {}; for (const d of this.e.doors) this.closed[d.gid] = (this.closed[d.gid] ?? true) && Math.abs(d.ang) < 25;
    const k = this.keys, f = frozen ? 0 : clamp((k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + this.stick[1], -1, 1), s = frozen ? 0 : clamp((k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + this.stick[0], -1, 1), n = Math.max(1, Math.hypot(f, s)), run = k.ShiftLeft || k.ShiftRight, top = (run ? 3.0 : 1.6) * (f < 0 ? .75 : 1), c = Math.cos(this.yaw), q = Math.sin(this.yaw), stairs = this.stairs ? .8 : 1, tx = (-q * f + c * s) / n * top * stairs, tz = (-c * f - q * s) / n * top * stairs, a = 1 - Math.exp(-dt * (f || s ? 7 : 10));
    this.vx += (tx - this.vx) * a; this.vz += (tz - this.vz) * a; const ox = this.x, oz = this.z, L = Math.hypot(this.vx, this.vz) * dt, st = Math.max(1, Math.ceil(L / .06)); for (let i = 0; i < st; i++) { const px = this.x, pz = this.z; this.x += this.vx * dt / st; this.z += this.vz * dt / st; this.push(); const g = this.ground(this.x, this.z, this.y); if (g < this.y - .75) { this.x = px; this.z = pz; } else this.y = Math.abs(g - this.y) < .43 ? g : this.y + (g - this.y) * .3; }
    const mv = Math.hypot(this.x - ox, this.z - oz); this.speed += (mv / Math.max(dt, 1e-4) - this.speed) * (1 - Math.exp(-dt * 9)); this.vis += (this.y - this.vis) * (1 - Math.exp(-dt * 13)); const cell = this.e.cellAt([this.x, this.y + .5, this.z]); this.stairs = cell === 'stair' && Math.abs(this.y % 1.8) > .02; this.cell = cell;
    const stride = this.stairs ? .42 : .66 + .10 * Math.min(this.speed, 3); const p0 = this.phase; this.phase += mv / stride; if (Math.floor(this.phase) !== Math.floor(p0) && this.speed > .25) { this.side = -this.side; this.onStep && this.onStep(this.surface(), this.side, this.speed); } if (this.speed < .2 && this.phase % 1 > .02) this.phase += (Math.ceil(this.phase) - this.phase) * (1 - Math.exp(-dt * 5));
    this.amp += (clamp(this.speed / 1.6, 0, 1.5) - this.amp) * (1 - Math.exp(-dt * 6)); this.breath += dt; const A = this.amp * this.bob, w = this.phase * Math.PI * 2, cam = this.e.cam, by = -Math.cos(w) * .5 + .5, lat = Math.sin(this.phase * Math.PI);
    cam.position.set(this.x + c * lat * .014 * A, this.vis + EYE - .012 + by * .026 * A + Math.sin(this.breath * 1.5) * .0022 * this.bob, this.z - q * lat * .014 * A); this.sideTilt += (-s * .006 - this.sideTilt) * (1 - Math.exp(-dt * 5)); cam.rotation.set(this.pitch + Math.sin(w + .6) * .0016 * A + Math.sin(this.breath * .7) * .0011 * this.bob, this.yaw + lat * .0016 * A, this.sideTilt * this.bob + lat * .0022 * A);
  }
  surface() { if (this.cell === 'vest' && Math.abs(this.x - 21) < .85 && this.z < -5.5) return 'mat'; if (this.cell === 'gym' && Math.hypot(this.x - 47.4, this.z - 3.2) < .8) return 'mat'; return SURFACE[this.cell] || 'terrazzo'; }
}
