import * as THREE from '../vendor/three.module.min.js';
const EYE = 1.72, cl = (x, a, b) => Math.min(b, Math.max(a, x));
const n1 = (x, k) => Math.sin(x * 1.7 + k * 3.1) * .5 + Math.sin(x * 3.9 + k * 7.7) * .3 + Math.sin(x * 8.3 + k * 1.3) * .2;

// Monotone cubic through keyframes: no overshoot, so the head never dips below the ground between keys.
const track = (T, V) => { const n = T.length, h = [], s = [], m = []; for (let i = 0; i < n - 1; i++) { h[i] = T[i + 1] - T[i]; s[i] = (V[i + 1] - V[i]) / h[i]; } m[0] = s[0]; m[n - 1] = 0; for (let i = 1; i < n - 1; i++) m[i] = s[i - 1] * s[i] <= 0 ? 0 : 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / s[i - 1] + (h[i] + 2 * h[i - 1]) / s[i]); return t => { if (t <= T[0]) return V[0]; if (t >= T[n - 1]) return V[n - 1]; let i = 0; while (t > T[i + 1]) i++; const u = (t - T[i]) / h[i], v = 1 - u; return V[i] * (1 + 2 * u) * v * v + m[i] * h[i] * u * v * v + V[i + 1] * u * u * (3 - 2 * u) - m[i + 1] * h[i] * u * u * v; }; };
// The blast takes the body: off the feet, through the air, two hits on the ground, a daze, then elbows, hands and knees,
// one failed attempt, one knee, up.  h: eye height, th: topple away from the blast, ps: roll about the fall line, nod: head
// hanging, lid: eyelids, ctl: control over the legs.  Angles in degrees, time in seconds after the front.
const F = [
  // t,   h,    th,  ps,  nod, lid, ctl
  [0,    1.72,  0,   0,   0,   0,   0], [.07, 1.74, 7, 3, 9, .35, 0], [.30, 1.98, 38, 12, 4, 0, 0], [.58, 1.52, 70, 26, -6, 0, 0], [.86, .27, 97, 42, -16, .2, 0], [.93, .20, 92, 50, 12, 1, 0], [1.16, .46, 74, 66, -8, .25, 0], [1.42, .19, 58, 78, 10, .9, 0], [1.75, .20, 48, 72, 0, .15, 0], [2.6, .20, 38, 62, 2, .3, 0], [2.85, .20, 36, 60, 2, 1, 0], [3.3, .21, 32, 54, 0, .1, 0], [4.2, .23, 28, 46, -2, 0, 0], [5.4, .36, 24, 32, -4, 0, 0], [6.0, .40, 23, 28, -9, .6, 0], [6.3, .42, 24, 27, -10, 0, .05], [7.4, .66, 12, 10, -26, 0, .14], [8.2, .52, 15, -9, -32, .3, .12], [9.4, .98, 7, 5, -15, 0, .16], [10.2, .92, 9, -4, -18, 0, .16], [11.6, 1.60, -3, 3, -5, 0, .4], [12.8, 1.66, 3, -2, -2, 0, .55], [15, 1.72, 0, 0, 0, 0, .72], [26, 1.72, 0, 0, 0, 0, 1]];
// A strike close by: the knees give, one hand goes down.
const S = [[0, 1.72, 0, 0, 0, 0, .5], [.08, 1.66, 9, 5, 8, .5, .2], [.34, 1.12, 13, 11, -14, .1, .1], [.62, .96, 8, 6, -20, 0, .1], [1.1, 1.05, 4, -4, -14, 0, .3], [1.9, 1.5, -2, 2, -5, 0, .6], [2.8, 1.72, 0, 0, 0, 0, 1]];
const rig = K => { const T = K.map(k => k[0]), c = [1, 2, 3, 4, 5, 6].map(i => track(T, K.map(k => k[i]))), end = T[T.length - 1]; return a => a < 0 || a >= end ? null : { h: c[0](a), th: c[1](a), ps: c[2](a), nod: c[3](a), lid: c[4](a), ctl: c[5](a) }; };
const FALL = rig(F), STAGGER = rig(S), ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// First-person walker.  Look is low-pass filtered by a few milliseconds, movement by inertia; the camera shake is a
// function of event time, so it freezes with the simulation.
export class Player {
  constructor(el, hf) {
    this.el = el; this.hf = hf; this.pos = new THREE.Vector3(0, 0, 0); this.vel = new THREE.Vector3(); this.yaw = this.tYaw = 0; this.pitch = this.tPitch = .03; this.keys = new Set(); this.fly = false; this.enabled = false; this.fov = this.tFov = 58; this.walk = 0; this.step = 0; this.air = 0; this.vy = 0; this.sens = 1; this.quat = new THREE.Quaternion(); this.cam = new THREE.Vector3(); this.stick = [0, 0]; this.speed = 0; this.lastAz = 0; this.falls = true; this.knock = null; this.daze = 0; this.lid = 0; this.lastT = null; this.qF = new THREE.Quaternion(); this.qR = new THREE.Quaternion(); this.ax = new THREE.Vector3(); this.spawn();
    const E = new THREE.Euler(); this.E = E; const down = e => { if (!this.enabled || e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && !['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) return; this.keys.add(e.code); if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && e.target === document.body) e.preventDefault(); if (e.code === 'KeyF' && !e.repeat) this.toggleFly(); };
    addEventListener('keydown', down); addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    // mouse: pointer lock when the browser grants it, plain drag otherwise
    const look = (dx, dy, k = 1) => { const s = .0021 * this.sens * k * this.fov / 58 * (this.grip ?? 1); this.tYaw -= dx * s; this.tPitch = cl(this.tPitch - dy * s, -1.5, 1.5); }; this.look = look;
    addEventListener('mousemove', e => { if (this.locked) { if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) look(e.movementX, e.movementY); } });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; this.onLock?.(this.locked); }); document.addEventListener('pointerlockerror', () => { this.noLock = true; });
    const pts = new Map(); el.addEventListener('pointerdown', e => { if (!this.enabled) return; if (e.pointerType === 'mouse') { if (!this.locked && !this.noLock) this.lock(); } const stick = e.pointerType === 'touch' && e.clientX < innerWidth * .4; pts.set(e.pointerId, [e.clientX, e.clientY, stick, e.clientX, e.clientY]); try { el.setPointerCapture(e.pointerId); } catch { } });
    el.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p || this.locked) return; if (p[2]) this.stick = [cl((e.clientX - p[3]) / 60, -1, 1), cl((e.clientY - p[4]) / 60, -1, 1)]; else look(p[0] - e.clientX, p[1] - e.clientY, e.pointerType === 'touch' ? 1.7 : 1.25); p[0] = e.clientX; p[1] = e.clientY; });
    const up = e => { const p = pts.get(e.pointerId); if (p?.[2]) this.stick = [0, 0]; pts.delete(e.pointerId); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { if (!this.enabled) return; e.preventDefault(); this.tFov = cl(this.tFov * Math.exp(cl(e.deltaY, -60, 60) * .0035), 9, 58); }, { passive: false });
  }
  spawn() { this.pos.set(0, this.hf.height(0, 0) + EYE, 0); this.tYaw = this.yaw = 12 * Math.PI / 180; this.tPitch = this.pitch = .045; this.vel.set(0, 0, 0); this.fly = false; this.tFov = 58; }
  async lock() { if (matchMedia('(pointer:coarse)').matches) return; try { await this.el.requestPointerLock?.({ unadjustedMovement: false }); } catch { this.noLock = true; } }
  release() { if (document.pointerLockElement) document.exitPointerLock(); }
  toggleFly() { this.fly = !this.fly; this.onFly?.(this.fly); }
  // which fall is under way: the blast's is a function of event time, those from close strikes start when they land
  body(sim) {
    const t = sim.running ? sim.t : -1e9, p = this.lastT; this.lastT = sim.running ? t : null; if (this.fly || !this.falls || !sim.running) { this.knock = null; return null; }
    if (this.knock && (t < this.knock.t || t > this.knock.t + 30)) this.knock = null; const live = p !== null && t > p && t - p < 1;
    if (live) { // sounds of the body landing, and new knocks
      const e = sim.age, x = (q, a, b) => a < q && b >= q; if (x(.88, e - (t - p), e)) this.onHit?.(1); if (x(1.40, e - (t - p), e)) this.onHit?.(.6);
      if (this.knock?.down) { const b = (t - this.knock.t) / .62, a = (p - this.knock.t) / .62; if (x(.88, a, b)) this.onHit?.(.9); if (x(1.40, a, b)) this.onHit?.(.5); }
      if (sim.age < 0) { const g = .29 * sim.Tb; if (p < g && t >= g) this.knock = { t, x: Math.sin(sim.t * 7), z: Math.cos(sim.t * 7), down: false, k: .55 }; }
      else if (sim.age > 13) for (const h of sim.hits) { const dx = this.pos.x - h.x, dz = this.pos.z - h.z, d = Math.hypot(dx, dz) + .01, at = h.t + d / 343; if (!(p < at && t >= at)) continue; const k = h.r * 16 / (d + 14), busy = this.knock && t - this.knock.t < (this.knock.down ? 9 : 1.6), down = !h.small && d < h.r * 6.5 + 6 && t - (this.lastDown ?? -99) > 22; if (down) this.lastDown = t; else if (busy || k < .5) continue; this.knock = { t, x: dx / d, z: dz / d, down, k: Math.min(1, k) }; if (down) this.vy = 0; }
    }
    if (t < (this.lastDown ?? -99)) this.lastDown = undefined;
    const main = FALL(sim.age); if (main) { const dx = this.pos.x - sim.imp.x, dz = this.pos.z - sim.imp.z, l = Math.hypot(dx, dz); return { ...main, x: dx / l, z: dz / l, a: sim.age, v: 8.2, k: 1, down: true }; }
    const n = this.knock; if (!n) return null; const a = t - n.t, r = n.down ? FALL(a / .62) : STAGGER(a); return r && { ...r, x: n.x, z: n.z, a: n.down ? a / .62 : a, v: n.down ? 5.4 : 1.6 * n.k, k: n.down ? 1 : n.k, down: n.down };
  }
  update(dt, sim, ground, collide) {
    const k = this.keys, on = c => k.has(c) ? 1 : 0, la = 1.5 * dt * this.fov / 58; this.tYaw += (on('ArrowLeft') - on('ArrowRight')) * la; this.tPitch = cl(this.tPitch + (on('ArrowUp') - on('ArrowDown')) * la, -1.5, 1.5);
    const s = 1 - Math.exp(-dt / .022); this.yaw += (this.tYaw - this.yaw) * s; this.pitch += (this.tPitch - this.pitch) * s; this.fov += (this.tFov - this.fov) * (1 - Math.exp(-dt / .12));
    let mx = on('KeyD') - on('KeyA') + this.stick[0], mz = on('KeyS') - on('KeyW') + this.stick[1]; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } const run = on('ShiftLeft') || on('ShiftRight'), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const B = this.pose = this.body(sim), ctl = B ? 1 - (1 - B.ctl) * B.k : 1, sdt = sim.paused ? 0 : dt * (sim.running ? sim.p.rate : 1), run0 = sim.running && sim.t > 0; this.grip = B?.down ? .3 + .7 * ss(4, 10, B.a) : 1;
    this.daze = !run0 || this.fly || !this.falls ? 0 : Math.max(sim.age > .06 ? Math.exp(-Math.max(0, sim.age - 3.5) / 6.5) : 0, B?.down && sim.age > 14 ? .8 * Math.exp(-B.a / 6) : 0, this.knock && !this.knock.down ? .3 * this.knock.k * Math.exp(-(sim.t - this.knock.t) / 1.4) : 0); this.lid = B ? B.lid * B.k : 0;
    if (this.fly) {
      const h = Math.max(2, this.pos.y - ground(this.pos.x, this.pos.z)), v = (run ? 5 : 1) * cl(h * .55, 7, 9000), cp = Math.cos(this.pitch), up = on('Space') + on('KeyE') - on('KeyQ') - on('KeyC'); const f = -mz, tx = -sy * cp * f + cy * mx, ty = Math.sin(this.pitch) * f + up * .8, tz = -cy * cp * f - sy * mx, a = 1 - Math.exp(-dt / .22); this.vel.x += (tx * v - this.vel.x) * a; this.vel.y += (ty * v - this.vel.y) * a; this.vel.z += (tz * v - this.vel.z) * a; this.pos.addScaledVector(this.vel, dt);
      const R = 118e3, d = Math.hypot(this.pos.x, this.pos.z); if (d > R) { this.pos.x *= R / d; this.pos.z *= R / d; } this.pos.y = cl(this.pos.y, ground(this.pos.x, this.pos.z) + 1.5, 60e3); this.vy = 0; this.speed = 0;
    } else {
      const v = (run && ctl > .9 ? 5.4 : 2.1) * ctl, tx = (cy * mx + sy * mz) * v, tz = (-sy * mx + cy * mz) * v, a = 1 - Math.exp(-dt / (this.air > .05 ? .8 : .11)); this.vel.x += (tx - this.vel.x) * a; this.vel.z += (tz - this.vel.z) * a;
      if (B && sdt > 0) { // carried by the front while airborne, then sliding to a stop; velocities are per event second, so scale to wall time
        const w = sdt / Math.max(dt, 1e-5), u = B.down ? (B.a < .86 ? 1 : Math.exp(-(B.a - .86) * 3.2)) : Math.exp(-B.a * 5), q = B.down && B.a < 4 ? 1 : cl(u * 2, 0, 1); this.vel.x += (B.x * B.v * u * w - this.vel.x) * q; this.vel.z += (B.z * B.v * u * w - this.vel.z) * q; if (B.down) { this.vy = 0; this.air = 0; } }
      const sway = Math.min(1.2, sim.quake || 0); if (sway > .35 && !B?.down && !sim.paused) { this.vel.x += n1(sim.t * 2.1, 9) * sway * 7 * dt; this.vel.z += n1(sim.t * 2.3, 11) * sway * 7 * dt; } // the ground will not hold still
      const ox = this.pos.x, oz = this.pos.z, h0 = ground(ox, oz); this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; let g = ground(this.pos.x, this.pos.z); const run2 = Math.hypot(this.pos.x - ox, this.pos.z - oz); if (run2 > 1e-4 && (g - h0) / run2 > 1.15) { this.pos.x = ox + (this.pos.x - ox) * .25; this.pos.z = oz + (this.pos.z - oz) * .25; } collide(this.pos); g = ground(this.pos.x, this.pos.z) + EYE;
      if (on('Space') && ctl > .9 && this.air < .05 && this.vy <= 0) { this.vy = 3.6; this.air = .06; } if (this.air > .05 || this.pos.y > g + .7) { this.vy -= 9.81 * dt; this.pos.y += this.vy * dt; this.air += dt; if (this.pos.y <= g) { this.pos.y = g; this.air = 0; this.vy = 0; } } else { this.pos.y += (g - this.pos.y) * (1 - Math.exp(-dt / .05)); this.vy = 0; if (this.pos.y < g - .4) this.pos.y = g - .4; }
      const d = Math.hypot(this.pos.x - ox, this.pos.z - oz); const down = B?.down && B.a < 11; this.speed = down ? 0 : d / Math.max(dt, 1e-4); if (!down) this.walk += d / (run ? 1.25 : .82); if (Math.floor(this.walk) !== this.step && this.air < .05) { this.step = Math.floor(this.walk); this.onStep?.(run); }
    }
    // composed camera: head bob + shake
    const bob = this.fly ? 0 : cl(this.speed / 2.1, 0, 1.3), ph = this.walk * Math.PI, q = Math.min(sim.quake || 0, 1.7), t = sim.running ? sim.t * 9 : 0, fk = this.fly ? .15 : 1, z = cl(this.fov / 58, .2, 1), j = Math.min(1.8, sim.jolt || 0) * (sim.shake ?? 1) * fk, jp = sim.running ? sim.t * 27 : 0; const low = B?.down ? 1 - B.h / 2.2 : 0;
    this.cam.copy(this.pos); this.cam.y += Math.abs(Math.sin(ph)) * .035 * bob - .012 * bob + (Math.sin(performance.now() * .0011) * .004) + n1(t * 1.3, 1) * .13 * q * fk * (1 - .8 * low) + n1(jp, 21) * .05 * j; this.cam.x += cy * Math.sin(ph) * .018 * bob + n1(t, 2) * .09 * q * fk; this.cam.z += -sy * Math.sin(ph) * .018 * bob + n1(t * 1.1, 3) * .09 * q * fk;
    this.E.set(this.pitch + n1(t * 1.2, 4) * .030 * q * fk * z + n1(jp * .9, 22) * .045 * j * z + (B ? B.nod * B.k * .01745 : 0), this.yaw + n1(t * .9, 5) * .020 * q * fk * z + n1(jp * 1.1, 23) * .025 * j * z, n1(t * .8, 6) * .028 * q * fk + n1(jp * .8, 24) * .04 * j + this.daze * .035 * Math.sin(performance.now() * .0013) * fk - Math.sin(ph) * .0018 * bob, 'YXZ'); this.quat.setFromEuler(this.E);
    if (B) { // the whole body turns in world space, so which way you face decides whether you see sky or soil
      const fwd = -Math.sin(this.yaw) * B.x - Math.cos(this.yaw) * B.z, late = ss(1.6, 3, B.a), face = B.down ? 1 - .62 * Math.max(0, fwd) * late : 1, k = B.k; this.qF.setFromAxisAngle(this.ax.set(B.z, 0, -B.x), B.th * face * k * .01745); this.qR.setFromAxisAngle(this.ax.set(B.x, 0, B.z), B.ps * k * (.55 + .45 * Math.abs(fwd)) * .01745); this.quat.premultiply(this.qF).premultiply(this.qR);
      this.cam.y += (B.h - EYE) * k; const g = ground(this.cam.x, this.cam.z) + .16; if (this.cam.y < g) this.cam.y = g; const br = B.down ? Math.sin(performance.now() * .0023) * .012 : 0; this.cam.y += br; }
  }
}
