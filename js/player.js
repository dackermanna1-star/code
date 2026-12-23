// First-person body: weighty walk, stairs, head bob tied to footfalls, boarding trains, leaning in to look at things.
import * as THREE from '../vendor/three.module.min.js';
const EYE = 1.63, R = .27, cl = (x, a, b) => x < a ? a : x > b ? b : x, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export class Player {
  constructor(nav, trains, hooks) { Object.assign(this, { nav, trains, hooks, p: new THREE.Vector3(-7.2, 0, 7.55), yaw: -Math.PI / 2 - .06, pitch: -.03, vx: 0, vz: 0, y: 0, eye: EYE, phase: 0, amp: 0, step: 0, roll: 0, fov: 66, zoom: 0, keys: {}, tr: null, lx: 0, lz: 0, sway: 0, focus: null, ft: 0, idle: 0, mx: 0, my: 0, touch: [0, 0], train: null, land: 0, sit: null }); this.cam = new THREE.PerspectiveCamera(66, 1.6, .045, 320); this.cam.layers.enable(1); this.cam.layers.enable(2); this.cam.rotation.order = 'YXZ'; }
  look(dx, dy) { if (this.focus) { if (this.ft < .35) return; if (Math.abs(dx) + Math.abs(dy) > 60) this.release(); dx *= .15; dy *= .15; } const k = .0021 * (1 - .62 * this.zoom); this.mx += dx * k; this.my += dy * k; }
  release() { this.focus = null; this.sit = null; }
  update(dt, t) {
    const K = this.keys, f = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) - this.touch[1], s = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + this.touch[0]; const ln = Math.hypot(f, s), run = K.ShiftLeft || K.ShiftRight;
    if (ln > .2 && (this.focus || this.sit) && this.ft > .5) this.release();
    const kx = 1 - Math.exp(-dt * 26), dx = this.mx * kx, dy = this.my * kx; this.mx -= dx; this.my -= dy; this.yaw -= dx; this.pitch = cl(this.pitch - dy, -1.42, 1.42);
    // ---- velocity: people do not start or stop instantly
    let sp = ln > .05 && !this.focus && !this.sit ? (run ? 2.55 : 1.38) : 0; const stairs = this.nav.ramp && !this.train; if (stairs) sp *= .72; if (f < 0) sp *= .75; const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), wx = ln > .05 ? (-sy * f + cy * s) / Math.max(1, ln) : 0, wz = ln > .05 ? (-cy * f - sy * s) / Math.max(1, ln) : 0, kk = sp > 0 ? 5.2 : 7.5;
    this.vx = damp(this.vx, wx * sp, kk, dt); this.vz = damp(this.vz, wz * sp, kk, dt); let mvx = this.vx * dt, mvz = this.vz * dt; const ox = this.p.x, oz = this.p.z;
    // ---- aboard: train space, carried by the car
    if (this.train) {
      const tr = this.train, w = tr.toWorld(this.lx, this.lz, new THREE.Vector3()); const g = tr.toLocal({ x: w.x + mvx, z: w.z + mvz }), T = [[g[0], g[1]], [g[0], this.lz], [this.lx, g[1]]]; let ok = false; for (const [a, b] of T) if (tr.walk(a, b)) { this.lx = a; this.lz = b; ok = true; break; } if (!ok) { this.vx *= .5; this.vz *= .5; const s = ln > .1 ? tr.assist(this.lx, this.lz, dt) : 0; if (s && tr.walk(this.lx + s, this.lz)) this.lx += s; }
      tr.toWorld(this.lx, this.lz, this.p); if (Math.abs(this.lz) > 1.42) { const h = this.nav.height(this.p.x, this.p.z, this.p.y); if (h !== null) { this.train = null; this.p.y = h; this.hooks.alight(tr); } } else this.y = this.p.y;
    } else {
      const q = { x: ox + mvx, y: this.p.y, z: oz + mvz }; this.nav.push(q, R); let h = this.nav.height(q.x, q.z, this.p.y), rp = this.nav.ramp, on = null; const blocked = h === null;
      if (h === null) for (const tr of this.trains) if (tr.state === 'dwell' && tr.open > .8 && Math.abs((tr.T.zone === 'F' ? -9.1 : 0) - this.p.y) < .3) { const l = tr.toLocal(q); if (tr.walk(l[0], l[1])) on = [tr, l]; }
      if (on) { this.train = on[0]; [this.lx, this.lz] = on[1]; this.hooks.board(on[0]); this.p.x = q.x; this.p.z = q.z; h = this.p.y; }
      else { if (h === null) for (const [a, b] of [[q.x, oz], [ox, q.z]]) { const e = { x: a, y: this.p.y, z: b }; this.nav.push(e, R); h = this.nav.height(e.x, e.z, this.p.y); rp = this.nav.ramp; if (h !== null) { q.x = e.x; q.z = e.z; break; } }
        if (h === null) { q.x = ox; q.z = oz; h = this.p.y; this.vx *= .2; this.vz *= .2; }
        if (blocked) for (const tr of this.trains) if (ln > .1 && Math.abs((tr.T.zone === 'F' ? -9.1 : 0) - this.p.y) < .3) { const l = tr.toLocal(q); if (Math.abs(l[1]) < 1.55 && Math.abs(l[0]) < 79) { const s = tr.assist(l[0], l[1], dt); if (s) { const w = tr.toWorld(l[0] + s, l[1], new THREE.Vector3()); q.x = w.x; q.z = w.z; } } }
        this.p.x = q.x; this.p.z = q.z; this.p.y = h; this.nav.ramp = rp; } }
    this.y = this.train ? this.p.y : damp(this.y, this.p.y, stairs ? 11 : 16, dt); if (Math.abs(this.y - this.p.y) > 1.2) this.y = this.p.y;
    // ---- gait
    const v = Math.hypot(this.vx, this.vz) * (ln > .05 || true ? 1 : 0), moved = this.train ? v * dt : Math.hypot(this.p.x - ox, this.p.z - oz), sv = moved / Math.max(dt, 1e-4); this.speed = sv; this.phase += moved * (stairs ? 4.6 : run ? 3.5 : 4.15); this.amp = damp(this.amp, cl(sv / 1.4, 0, 1.25), 6, dt); const st = Math.floor(this.phase / Math.PI); if (st !== this.step) { this.step = st; if (sv > .25) this.hooks.step(run ? 1.25 : 1, stairs, st & 1); }
    const bob = -Math.abs(Math.sin(this.phase)) * .034 * this.amp + .017 * this.amp, sw = Math.cos(this.phase) * .017 * this.amp, br = Math.sin(t * 1.25) * .0035;
    this.roll = damp(this.roll, -s * .006 * (sp > 0 ? 1 : 0), 4, dt); const jit = this.train ? this.train.v / 13 : 0, j1 = jit * (Math.sin(t * 7.1) * .4 + Math.sin(t * 12.7 + 1) * .3 + Math.sin(t * 2.3) * .6), j2 = jit * (Math.sin(t * 5.3 + 2) * .5 + Math.sin(t * 17.1) * .2 + Math.sin(t * 1.7) * .7), ac = this.train ? this.train.a : 0; this.sway = damp(this.sway, ac, 2.5, dt);
    this.eye = damp(this.eye, this.sit ? 1.16 : EYE, 3.2, dt); const C = this.cam; C.position.set(this.p.x + cy * sw + j1 * .008, this.y + this.eye + bob + br + j2 * .006, this.p.z - sy * sw);
    let yaw = this.yaw, pit = this.pitch + (this.train ? j2 * .0022 : 0) + Math.sin(this.phase * 2 + .5) * .0016 * this.amp, zm = K.Mouse2 || K.KeyZ ? 1 : 0;
    // ---- lean in to an object
    this.ft = this.focus ? Math.min(1, this.ft + dt / 1.1) : Math.max(0, this.ft - dt / .8); if (this.focus) this.last = this.focus;
    if (this.ft > 0 && this.last) { const o = this.last, e = this.ft * this.ft * (3 - 2 * this.ft), n = new THREE.Vector3(...o.n).normalize(), a = new THREE.Vector3(...o.p), to = a.clone().addScaledVector(n, o.d * (.9 + .02 * Math.sin(t * .7))), d = a.clone().sub(to), ty = Math.atan2(-d.x, -d.z), tp = Math.asin(cl(d.y / d.length(), -1, 1)); let dy_ = ty - yaw; dy_ = Math.atan2(Math.sin(dy_), Math.cos(dy_)); C.position.lerp(to, e); yaw += dy_ * e; pit += (tp - pit) * e; if (this.focus && this.ft >= 1) { this.yaw = damp(this.yaw, this.yaw + Math.atan2(Math.sin(ty - this.yaw), Math.cos(ty - this.yaw)), 6, dt); this.pitch = damp(this.pitch, tp, 6, dt); } }
    this.zoom = damp(this.zoom, zm, 7, dt); const fv = this.fov - 34 * this.zoom + (run && sv > 2 ? 1.5 : 0); C.fov = damp(C.fov, fv, 9, dt); C.rotation.set(pit, yaw, this.roll + Math.cos(this.phase) * .0018 * this.amp + j1 * .0018 - this.sway * .004); C.updateProjectionMatrix(); C.updateMatrixWorld(true);
  }
}
