import * as THREE from 'three';
// Walking body: a circle on the floor plan against boxes and swinging door leaves; an eye with weight behind it.
const V3 = THREE.Vector3, cl = (x, a, b) => Math.max(a, Math.min(b, x));
export class Player {
  constructor(cam, el, room) {
    this.cam = cam; this.el = el; this.p = new V3(1.25, .75, 0); this.v = new V3(); this.yaw = 1.46; this.pitch = -.10; this.ty = this.yaw; this.tp = this.pitch; this.h = 1.62; this.th = 1.62; this.keys = {}; this.on = false; this.phase = 0; this.bob = 0; this.fov = 66; this.lean = 0; this.R = .20; this.steps = []; this.shake = 0; this.breath = 0;
    const r = room, B = this.boxes = []; const box = (x0, y0, x1, y1, z1 = 9) => B.push([x0, y0, x1, y1, z1]); box(-1, -1, 0, r.RY + 1); box(r.RX, -1, r.RX + 1, r.RY + 1); box(-1, -1, r.RX + 1, 0); box(-1, r.RY, r.RX + 1, r.RY + 1); box(-.1, r.counter[2], r.counter[0] + .02, r.counter[3], .86);
    const sx = r.SX, sp = r.PT; box(sx, 2.0, r.RX, 2.1); box(sx, 3.2, r.RX, 3.3); box(sx, 4.4, r.RX, 4.5); let y = 2.0; for (const [a, b] of r.doors) { box(sx, y, sx + sp, a); y = b; } box(sx, y, sx + sp, r.RY);
    for (const [a, b] of r.stalls) { const c = (a + b) / 2; box(3.98, c - .19, 4.7, c + .19, .46); } for (const u of r.urinals) box(4.42, u - .17, 4.7, u + .17); box(.02, .16, .52, .58, .7); box(.08, 4.92, .62, 5.45, .5);
    addEventListener('keydown', e => { if (!this.on) return; this.keys[e.code] = 1; if (e.code === 'KeyC') this.crouch = !this.crouch; if (/Arrow|Space/.test(e.code)) e.preventDefault(); }); addEventListener('keyup', e => { this.keys[e.code] = 0; }); addEventListener('blur', () => { this.keys = {}; });
    addEventListener('wheel', e => { if (this.on && !this.onWheel?.(Math.sign(e.deltaY))) this.lean = cl(this.lean - Math.sign(e.deltaY) * .2, 0, 1); }, { passive: true });
  }
  look(dx, dy) { const k = .0021 * this.fov / 66; this.ty -= dx * k; this.tp = cl(this.tp - dy * k, -1.50, 1.45); }
  blocked(x, y, z) { for (const b of this.boxes) if (z < b[4] && x > b[0] && x < b[2] && y > b[1] && y < b[3]) return true; return false; }
  update(dt, doors, mv) {
    const k = this.keys, f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + (mv ? mv.y : 0), s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + (mv ? mv.x : 0); const cr = this.crouch || k.ControlLeft, run = k.ShiftLeft || k.ShiftRight; const sp = cr ? .75 : run ? 2.35 : 1.28;
    const l = Math.max(1, Math.hypot(f, s)), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), wx = (cy * f + sy * s) / l * sp, wy = (sy * f - cy * s) / l * sp, a = 1 - Math.exp(-dt * (f || s ? 9 : 12)); this.v.x += (wx - this.v.x) * a; this.v.y += (wy - this.v.y) * a;
    const n = Math.ceil(Math.hypot(this.v.x, this.v.y) * dt / .05) || 1; for (let i = 0; i < n; i++) { this.p.x += this.v.x * dt / n; this.p.y += this.v.y * dt / n; this.solve(doors); }
    const v = Math.hypot(this.v.x, this.v.y), prev = this.phase; { const l = v > .05 ? (this.v.x * Math.sin(this.yaw) - this.v.y * Math.cos(this.yaw)) / v : 0, f = v > .05 ? (this.v.x * Math.cos(this.yaw) + this.v.y * Math.sin(this.yaw)) / v : 1; this.stride = (cr ? .50 : run ? .86 : .64) * (1 - .26 * l * l - (f < 0 ? .12 * f * f : 0)); } this.phase += v * dt / this.stride; if (v > .15 && Math.floor(this.phase) !== Math.floor(prev)) this.steps.push({ x: this.p.x + (Math.floor(this.phase) % 2 ? .08 : -.08) * Math.sin(this.yaw), y: this.p.y - (Math.floor(this.phase) % 2 ? .08 : -.08) * cy, v });
    this.bob += (cl(v / 1.32, 0, 1.5) - this.bob) * (1 - Math.exp(-dt * 7)); this.th = cr ? .82 : 1.62; { const o = 9.5, n = Math.ceil(dt * 120) || 1, s = dt / n; for (let i = 0; i < n; i++) { this.hv = (this.hv || 0) + ((this.th - this.h) * o * o - 2 * o * (this.hv || 0)) * s; this.h += this.hv * s; } }
    const e = 1 - Math.exp(-dt * 26); this.yaw += (this.ty - this.yaw) * e; this.pitch += (this.tp - this.pitch) * e; this.breath += dt;
    // leaning in: the head travels forward and down/up toward what you look at, and the eye focuses
    const zoom = this.zoom ? 1 : this.lean; this.ln = (this.ln || 0) + (zoom - (this.ln || 0)) * (1 - Math.exp(-dt * 6)); this.fov = 66 - 30 * this.ln; const ph = this.phase * Math.PI, b = this.bob * (1 - .5 * cl((1.62 - this.h) / .8, 0, 1)), rn = cl((this.bob - 1.05) / .45, 0, 1);
    const cp = Math.cos(this.pitch), d = new V3(Math.cos(this.yaw) * cp, Math.sin(this.yaw) * cp, Math.sin(this.pitch)), rt = new V3(sy, -cy, 0); const br = Math.sin(this.breath * 1.35) * .0022;
    // the eye sits in a head on a neck: it dips and travels when she looks down, sinks as a foot lands and rises over the standing leg
    this.np = this.np === undefined ? this.pitch : this.np + (this.pitch - this.np) * (1 - Math.exp(-dt * 13)); const [nf, nz] = this.nod?.(this.np) || [0, 0], yf = .018 + nf * .8, sw = Math.sin(ph) * .011 * b; let q = new V3(this.p.x + cy * yf - rt.x * sw, this.p.y + sy * yf - rt.y * sw, this.h + br + nz * (.45 + .55 * cl((this.h - .82) / .8, 0, 1)) - .010 - (.024 + .012 * Math.cos(2 * ph)) * b - .022 * rn); const reach = this.reach(q, d, .42 * this.ln + .06 * this.ln); this.fwd = reach * cp; q.addScaledVector(d, reach); q.z = cl(q.z, .10, 2.4);
    this.cam.position.copy(q); const roll = -Math.sin(ph) * .0030 * b; this.cam.up.set(rt.x * roll, rt.y * roll, 1).normalize(); this.cam.lookAt(q.x + d.x, q.y + d.y, q.z + d.z); this.cam.fov = this.fov; this.dir = d;
  }
  reach(q, d, m) { const pad = .115; for (let t = .02; t <= m; t += .02) if (this.blocked(q.x + d.x * (t + pad), q.y + d.y * (t + pad), q.z + d.z * (t + pad)) || q.z + d.z * (t + pad) < .02) return Math.max(0, t - .02); return m; }
  solve(doors) {
    const p = this.p, R = this.R; for (const b of this.boxes) { const x = cl(p.x, b[0], b[2]), y = cl(p.y, b[1], b[3]); let dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy); if (d >= R) continue; if (d < 1e-5) { const e = [p.x - b[0], b[2] - p.x, p.y - b[1], b[3] - p.y], i = e.indexOf(Math.min(...e)); if (i === 0) p.x = b[0] - R; else if (i === 1) p.x = b[2] + R; else if (i === 2) p.y = b[1] - R; else p.y = b[3] + R; continue; } p.x += dx / d * (R - d); p.y += dy / d * (R - d); const vn = (this.v.x * dx + this.v.y * dy) / d; if (vn < 0) { this.v.x -= vn * dx / d; this.v.y -= vn * dy / d; } }
    for (const D of doors) { // door leaf: segment from hinge; walking into it swings it
      const ux = Math.sin(D.a), uy = -Math.cos(D.a), rx = p.x - D.x, ry = p.y - D.y, t = cl(rx * ux + ry * uy, .02, D.w), qx = rx - ux * t, qy = ry - uy * t, d = Math.hypot(qx, qy); if (d >= R + .02 || d < 1e-5) continue; const pen = R + .02 - d; const s = Math.sign(ux * qy - uy * qx); const stop = (s > 0 && D.a <= D.min + .01) || (s < 0 && D.a >= D.max - .01); if (!stop) { D.w0 += (-s * Math.min(4, pen / Math.max(t, .18) * 55) - D.w0) * .25; D.a = cl(D.a - s * pen / Math.max(t, .18) * .75, D.min, D.max); D.touch = 1; }
      const push = stop ? 1 : .25; p.x += qx / d * pen * push; p.y += qy / d * pen * push;
    }
  }
}
