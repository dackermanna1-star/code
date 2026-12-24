import * as THREE from '../vendor/three.module.min.js';
const EYE = 1.72, cl = (x, a, b) => Math.min(b, Math.max(a, x));
const n1 = (x, k) => Math.sin(x * 1.7 + k * 3.1) * .5 + Math.sin(x * 3.9 + k * 7.7) * .3 + Math.sin(x * 8.3 + k * 1.3) * .2;

// First-person walker.  Look is low-pass filtered by a few milliseconds, movement by inertia; the camera shake is a
// function of event time, so it freezes with the simulation.
export class Player {
  constructor(el, hf) {
    this.el = el; this.hf = hf; this.pos = new THREE.Vector3(0, 0, 0); this.vel = new THREE.Vector3(); this.yaw = this.tYaw = 0; this.pitch = this.tPitch = .03; this.keys = new Set(); this.fly = false; this.enabled = false; this.fov = this.tFov = 58; this.walk = 0; this.step = 0; this.air = 0; this.vy = 0; this.sens = 1; this.quat = new THREE.Quaternion(); this.cam = new THREE.Vector3(); this.stick = [0, 0]; this.speed = 0; this.lastAz = 0; this.spawn();
    const E = new THREE.Euler(); this.E = E; const down = e => { if (!this.enabled || e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && !['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) return; this.keys.add(e.code); if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && e.target === document.body) e.preventDefault(); if (e.code === 'KeyF' && !e.repeat) this.toggleFly(); };
    addEventListener('keydown', down); addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    // mouse: pointer lock when the browser grants it, plain drag otherwise
    const look = (dx, dy, k = 1) => { const s = .0021 * this.sens * k * this.fov / 58; this.tYaw -= dx * s; this.tPitch = cl(this.tPitch - dy * s, -1.5, 1.5); }; this.look = look;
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
  update(dt, sim, ground, collide) {
    const k = this.keys, on = c => k.has(c) ? 1 : 0, la = 1.5 * dt * this.fov / 58; this.tYaw += (on('ArrowLeft') - on('ArrowRight')) * la; this.tPitch = cl(this.tPitch + (on('ArrowUp') - on('ArrowDown')) * la, -1.5, 1.5);
    const s = 1 - Math.exp(-dt / .022); this.yaw += (this.tYaw - this.yaw) * s; this.pitch += (this.tPitch - this.pitch) * s; this.fov += (this.tFov - this.fov) * (1 - Math.exp(-dt / .12));
    let mx = on('KeyD') - on('KeyA') + this.stick[0], mz = on('KeyS') - on('KeyW') + this.stick[1]; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } const run = on('ShiftLeft') || on('ShiftRight'), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const knock = sim.t > 0 && sim.age > 0 && sim.age < 6 ? Math.exp(-sim.age * .8) : 0;
    if (this.fly) {
      const h = Math.max(2, this.pos.y - ground(this.pos.x, this.pos.z)), v = (run ? 5 : 1) * cl(h * .55, 7, 9000), cp = Math.cos(this.pitch), up = on('Space') + on('KeyE') - on('KeyQ') - on('KeyC'); const f = -mz, tx = -sy * cp * f + cy * mx, ty = Math.sin(this.pitch) * f + up * .8, tz = -cy * cp * f - sy * mx, a = 1 - Math.exp(-dt / .22); this.vel.x += (tx * v - this.vel.x) * a; this.vel.y += (ty * v - this.vel.y) * a; this.vel.z += (tz * v - this.vel.z) * a; this.pos.addScaledVector(this.vel, dt);
      const R = 118e3, d = Math.hypot(this.pos.x, this.pos.z); if (d > R) { this.pos.x *= R / d; this.pos.z *= R / d; } this.pos.y = cl(this.pos.y, ground(this.pos.x, this.pos.z) + 1.5, 60e3); this.vy = 0; this.speed = 0;
    } else {
      const v = (run ? 5.4 : 2.1) * (1 - .8 * knock), tx = (cy * mx + sy * mz) * v, tz = (-sy * mx + cy * mz) * v, a = 1 - Math.exp(-dt / (this.air > .05 ? .8 : .11)); this.vel.x += (tx - this.vel.x) * a; this.vel.z += (tz - this.vel.z) * a;
      if (knock > .02 && !sim.paused) { const dx = this.pos.x - sim.imp.x, dz = this.pos.z - sim.imp.z, q = Math.hypot(dx, dz); this.vel.x += dx / q * knock * 9 * dt * sim.p.rate; this.vel.z += dz / q * knock * 9 * dt * sim.p.rate; }
      const ox = this.pos.x, oz = this.pos.z, h0 = ground(ox, oz); this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; let g = ground(this.pos.x, this.pos.z); const run2 = Math.hypot(this.pos.x - ox, this.pos.z - oz); if (run2 > 1e-4 && (g - h0) / run2 > 1.15) { this.pos.x = ox + (this.pos.x - ox) * .25; this.pos.z = oz + (this.pos.z - oz) * .25; } collide(this.pos); g = ground(this.pos.x, this.pos.z) + EYE;
      if (on('Space') && this.air < .05 && this.vy <= 0) { this.vy = 3.6; this.air = .06; } if (this.air > .05 || this.pos.y > g + .7) { this.vy -= 9.81 * dt; this.pos.y += this.vy * dt; this.air += dt; if (this.pos.y <= g) { this.pos.y = g; this.air = 0; this.vy = 0; } } else { this.pos.y += (g - this.pos.y) * (1 - Math.exp(-dt / .05)); this.vy = 0; if (this.pos.y < g - .4) this.pos.y = g - .4; }
      const d = Math.hypot(this.pos.x - ox, this.pos.z - oz); this.speed = d / Math.max(dt, 1e-4); this.walk += d / (run ? 1.25 : .82); if (Math.floor(this.walk) !== this.step && this.air < .05) { this.step = Math.floor(this.walk); this.onStep?.(run); }
    }
    // composed camera: head bob + shake
    const bob = this.fly ? 0 : cl(this.speed / 2.1, 0, 1.3), ph = this.walk * Math.PI, q = Math.min(sim.quake || 0, 1.7), t = sim.running ? sim.t * 9 : 0, fk = this.fly ? .15 : 1, z = cl(this.fov / 58, .2, 1);
    this.cam.copy(this.pos); this.cam.y += Math.abs(Math.sin(ph)) * .035 * bob - .012 * bob + (Math.sin(performance.now() * .0011) * .004) + n1(t * 1.3, 1) * .10 * q * fk; this.cam.x += cy * Math.sin(ph) * .018 * bob + n1(t, 2) * .09 * q * fk; this.cam.z += -sy * Math.sin(ph) * .018 * bob + n1(t * 1.1, 3) * .09 * q * fk;
    this.E.set(this.pitch + n1(t * 1.2, 4) * .021 * q * fk * z + knock * .10 * Math.sin(sim.age * 5) * fk, this.yaw + n1(t * .9, 5) * .015 * q * fk * z, n1(t * .8, 6) * .018 * q * fk + knock * .12 * Math.sin(sim.age * 3.3) * fk - Math.sin(ph) * .0018 * bob, 'YXZ'); this.quat.setFromEuler(this.E);
  }
}
