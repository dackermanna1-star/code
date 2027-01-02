/** First-person visitor: pointer-lock or drag look, WASD/arrows, touch, gamepad; smooth steps, stairs, ladders. */
import * as THREE from 'three';
import type { Physics } from './Physics.ts';

export class Player {
  pos = new THREE.Vector3(); vel = new THREE.Vector3(); yaw = 0; pitch = 0; eye = 1.66; private eyeY = 1.66; grounded = true; enabled = false; locked = false; speed = 1.45; runSpeed = 3.9; sensitivity = 1; invertY = false; bobAmount = 1; crouch = false;
  private keys = new Set<string>(); private bob = 0; private stepAcc = 0; private smoothY = 0; private touch = { mx: 0, my: 0 }; private dragging = false; private tween: { from: THREE.Vector3; pts: THREE.Vector3[]; t: number; dur: number; yaw?: number; done: () => void } = null;
  onStep: (running: boolean) => void = () => {}; onInteract: () => void = () => {}; onKey: (k: string, e: KeyboardEvent) => void = () => {}; bounds: { min: THREE.Vector2; max: THREE.Vector2; poly?: number[][]; inside?: (x: number, z: number) => boolean } = null; moved = 0;
  constructor(public cam: THREE.PerspectiveCamera, private el: HTMLElement, public phys: Physics) {
    addEventListener('keydown', e => { if ((e.target as HTMLElement)?.closest?.('input,select,textarea')) return; if (!e.repeat) this.onKey(e.code, e); if (this.enabled) { this.keys.add(e.code); if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); } });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    el.addEventListener('pointerdown', e => { if (!this.enabled) return; if (e.pointerType === 'touch') return this.touchStart(e); if (this.locked) { if (e.button === 0) this.onInteract(); return; } this.dragging = true; this.downAt = [e.clientX, e.clientY, performance.now()]; this.lock(); });
    addEventListener('pointerup', e => { if (e.pointerType === 'touch') return this.touchEnd(e); if (this.dragging) { this.dragging = false; if (this.noLock && performance.now() - this.downAt[2] < 320 && Math.hypot(e.clientX - this.downAt[0], e.clientY - this.downAt[1]) < 6) this.onInteract(); } });
    document.addEventListener('pointerlockerror', () => { this.noLock = true; });
    addEventListener('pointermove', e => { if (!this.enabled) return; if (e.pointerType === 'touch') return this.touchMove(e); if (this.locked || this.dragging) this.look(e.movementX, e.movementY); });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === this.el; this.onLock(this.locked); });
  }
  /** true where the browser or an embedding page refuses pointer lock: drag to look, click to interact */
  noLock = false;
  private downAt: number[] = [0, 0, 0]; onLock: (l: boolean) => void = () => {};
  lock() { try { const p = (this.el as any).requestPointerLock?.(); p?.catch?.((e: any) => { if (e?.name !== 'AbortError' && e?.name !== 'InvalidStateError') this.noLock = true; }); } catch { this.noLock = true; } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  look(dx: number, dy: number) { const k = 0.0021 * this.sensitivity; dx = Math.max(-180, Math.min(180, dx)); dy = Math.max(-180, Math.min(180, dy)); this.yaw -= dx * k; this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dy * k * (this.invertY ? -1 : 1))); }
  private tid = new Map<number, { side: 'L' | 'R'; x: number; y: number; sx: number; sy: number; t: number }>();
  private touchStart(e: PointerEvent) { this.tid.set(e.pointerId, { side: e.clientX < innerWidth * 0.42 ? 'L' : 'R', x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() }); }
  private touchMove(e: PointerEvent) { const t = this.tid.get(e.pointerId); if (!t) return; if (t.side === 'R') this.look((e.clientX - t.x) * 2.2, (e.clientY - t.y) * 2.2); else { this.touch.mx = Math.max(-1, Math.min(1, (e.clientX - t.sx) / 55)); this.touch.my = Math.max(-1, Math.min(1, (e.clientY - t.sy) / 55)); } t.x = e.clientX; t.y = e.clientY; }
  private touchEnd(e: PointerEvent) { const t = this.tid.get(e.pointerId); if (!t) return; this.tid.delete(e.pointerId); if (t.side === 'L') this.touch.mx = this.touch.my = 0; if (performance.now() - t.t < 260 && Math.hypot(e.clientX - t.sx, e.clientY - t.sy) < 12) this.onInteract(); }
  place(p: THREE.Vector3 | [number, number, number], yaw = this.yaw, pitch = 0) { const v = Array.isArray(p) ? new THREE.Vector3(...p) : p; this.pos.copy(v); this.vel.set(0, 0, 0); this.yaw = yaw; this.pitch = pitch; this.smoothY = this.pos.y; this.grounded = true; this.apply(0); }
  /** Move along a path of points (ladder, stairs, threshold) without collisions. */
  travel(pts: THREE.Vector3[], dur: number, yaw?: number) { return new Promise<void>(done => { this.vel.set(0, 0, 0); this.tween = { from: this.pos.clone(), pts, t: 0, dur, yaw, done }; }); }
  get busy() { return !!this.tween; }
  update(dt: number) {
    if (this.tween) { const w = this.tween; w.t = Math.min(1, w.t + dt / w.dur); const all = [w.from, ...w.pts]; let tot = 0; const L: number[] = []; for (let i = 1; i < all.length; i++) { L.push(all[i].distanceTo(all[i - 1])); tot += L[i - 1]; } const e = w.t * w.t * (3 - 2 * w.t); let d = e * tot, i = 0; while (i < L.length - 1 && d > L[i]) d -= L[i++]; this.pos.lerpVectors(all[i], all[i + 1], L[i] ? Math.min(1, d / L[i]) : 1); this.smoothY = this.pos.y; if (w.yaw !== undefined) { let dy = w.yaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, dt * 3); } if (w.t >= 1) { this.tween = null; w.done(); } this.apply(dt); return; }
    if (!this.enabled) { this.apply(dt); return; }
    const k = this.keys; let fx = 0, fz = 0; if (k.has('KeyW') || k.has('ArrowUp')) fz -= 1; if (k.has('KeyS') || k.has('ArrowDown')) fz += 1; if (k.has('KeyA')) fx -= 1; if (k.has('KeyD')) fx += 1; if (k.has('ArrowLeft')) this.yaw += dt * 1.9; if (k.has('ArrowRight')) this.yaw -= dt * 1.9; fx += this.touch.mx; fz += this.touch.my;
    const gp = navigator.getGamepads?.()[0]; let run = k.has('ShiftLeft') || k.has('ShiftRight'); if (gp) { const dz = (v: number) => Math.abs(v) < 0.14 ? 0 : v; fx += dz(gp.axes[0]); fz += dz(gp.axes[1]); this.yaw -= dz(gp.axes[2] ?? 0) * dt * 2.4; this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dz(gp.axes[3] ?? 0) * dt * 1.8)); run ||= gp.buttons[10]?.pressed || gp.buttons[7]?.pressed; if (gp.buttons[0]?.pressed && !this.gpA) this.onInteract(); this.gpA = gp.buttons[0]?.pressed; }
    const l = Math.hypot(fx, fz); if (l > 1) { fx /= l; fz /= l; } if (Math.hypot(this.touch.mx, this.touch.my) > 0.95) run = true; const sp = (run ? this.runSpeed : this.speed) * (this.crouch ? 0.5 : 1); const s = Math.sin(this.yaw), c = Math.cos(this.yaw); const tx = (fx * c + fz * s) * sp, tz = (-fx * s + fz * c) * sp; const a = 1 - Math.exp(-dt * (this.grounded ? 11 : 2)); this.vel.x += (tx - this.vel.x) * a; this.vel.z += (tz - this.vel.z) * a;
    const steps = Math.max(1, Math.ceil(Math.hypot(this.vel.x, this.vel.z) * dt / 0.12)); const h = dt / steps; const ox = this.pos.x, oz = this.pos.z;
    for (let i = 0; i < steps; i++) {
      const px = this.pos.x, pz = this.pos.z; this.pos.x += this.vel.x * h; this.pos.z += this.vel.z * h; this.phys.resolve(this.pos, 0.52, this.eye - 0.02, 0.27);
      if (this.bounds) { const b = this.bounds; if (b.inside ? !b.inside(this.pos.x, this.pos.z) : false) { this.pos.x = px; this.pos.z = pz; } this.pos.x = Math.max(b.min.x, Math.min(b.max.x, this.pos.x)); this.pos.z = Math.max(b.min.y, Math.min(b.max.y, this.pos.z)); }
      // steep natural slopes cannot be climbed
      if (this.phys.height) { const y0 = this.phys.height(px, pz), y1 = this.phys.height(this.pos.x, this.pos.z); const d = Math.hypot(this.pos.x - px, this.pos.z - pz); if (d > 1e-4 && y1 - y0 > d * 1.25 && y1 > this.pos.y - 0.3) { this.pos.x = px; this.pos.z = pz; } }
    }
    const reach = this.pos.y + 0.5; let g = -Infinity; for (const [dx, dz] of [[0, 0], [0.14, 0], [-0.14, 0], [0, 0.14], [0, -0.14]]) { const q = this.phys.ground(this.pos.x + dx, reach, this.pos.z + dz, 1.1); if (q > g) g = q; }
    if (g > -Infinity && this.pos.y <= g + (this.grounded ? 0.42 : 0.02) && this.vel.y <= 0.01) { this.pos.y = g; this.vel.y = 0; this.grounded = true; } else { this.grounded = false; this.vel.y = Math.max(-18, this.vel.y - 9.81 * dt); this.pos.y += this.vel.y * dt; if (g > -Infinity && this.pos.y < g) { this.pos.y = g; this.vel.y = 0; this.grounded = true; } }
    if (this.pos.y < -200) this.place([ox, 2, oz]);
    const d = Math.hypot(this.pos.x - ox, this.pos.z - oz); this.moved = d / Math.max(dt, 1e-4); if (this.grounded && d > 1e-4) { this.stepAcc += d; this.bob += d; const stride = run ? 1.15 : 0.74; if (this.stepAcc > stride) { this.stepAcc = 0; this.onStep(run); } }
    this.apply(dt);
  }
  private gpA = false;
  apply(dt: number) { const te = this.crouch ? 1.05 : this.eye; this.eyeY += (te - this.eyeY) * Math.min(1, dt * 9 || 1); const k = 1 - Math.exp(-dt * 14); this.smoothY += (this.pos.y - this.smoothY) * (dt ? k : 1); if (Math.abs(this.smoothY - this.pos.y) > 1.2) this.smoothY = this.pos.y; const m = Math.min(1, this.moved / 1.4) * this.bobAmount; const b = Math.sin(this.bob * 8.4) * 0.014 * m, sx = Math.cos(this.bob * 4.2) * 0.009 * m; this.cam.position.set(this.pos.x + Math.cos(this.yaw) * sx, this.smoothY + this.eyeY + b, this.pos.z - Math.sin(this.yaw) * sx); this.cam.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ')); this.cam.updateMatrixWorld(); }
}
