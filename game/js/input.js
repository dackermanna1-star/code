// Keyboard + mouse, gamepad and touch, folded into one set of intents.
import { clamp } from './util.js';
export class Input {
  constructor(el) {
    this.el = el; this.k = new Set(); this.hit = new Set(); this.lx = this.ly = 0; this.wheel = 0; this.down = false; this.clicks = 0; this.rclicks = 0; this.sens = 1; this.locked = false; this.on = false; this.touch = matchMedia('(pointer: coarse)').matches; this.t = { mx: 0, my: 0, thr: 0, brk: 0 }; this.gp = null; this.noLock = false; this.drag = false; this.cx = .5; this.cy = .5;
    addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'Slash'].includes(e.code) && this.on) e.preventDefault(); if (!e.repeat) this.hit.add(e.code); this.k.add(e.code); this.any = true; }); addEventListener('keyup', e => this.k.delete(e.code)); addEventListener('blur', () => { this.k.clear(); this.down = false; });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; if (!this.locked && this.on && !this.releasing) this.onUnlock?.(); this.releasing = false; }); document.addEventListener('pointerlockerror', () => { this.noLock = true; });
    el.addEventListener('mousemove', e => { if (this.touch) return; const r = el.getBoundingClientRect(); this.cx = (e.clientX - r.left) / r.width; this.cy = (e.clientY - r.top) / r.height; if (this.locked || (this.noLock && this.drag)) { this.lx += clamp(e.movementX, -250, 250); this.ly += clamp(e.movementY, -250, 250); this.moved = (this.moved ?? 0) + Math.abs(e.movementX) + Math.abs(e.movementY); } });
    el.addEventListener('mousedown', e => { if (this.touch || !this.on) return; if (!this.locked && !this.noLock) { this.lock(); return; } if (e.button === 2) this.rclicks++; else { this.down = true; this.drag = true; this.moved = 0; if (this.locked) this.clicks++; } }); addEventListener('mouseup', e => { if (this.noLock && this.drag && (this.moved ?? 0) < 6 && this.on) this.clicks++; this.down = this.drag = false; }); el.addEventListener('contextmenu', e => e.preventDefault()); el.addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    if (this.touch) this.touchUI();
  }
  lock() { if (this.touch) return; try { const p = this.el.requestPointerLock?.(); p?.catch?.(() => { this.noLock = true; }); if (!this.el.requestPointerLock) this.noLock = true; } catch { this.noLock = true; } }
  unlock() { if (document.pointerLockElement) { this.releasing = true; document.exitPointerLock(); } }
  touchUI() {                                                   // left thumb moves, right thumb looks, buttons are drawn by the game
    const S = {}; const el = this.el; el.addEventListener('touchstart', e => { e.preventDefault(); if (!this.on) return; for (const t of e.changedTouches) S[t.identifier] = { x: t.clientX, y: t.clientY, x0: t.clientX, y0: t.clientY, left: t.clientX < innerWidth * .42 && t.clientY > innerHeight * .3 && !this.phoneUp, t: performance.now() }; }, { passive: false });
    el.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { const s = S[t.identifier]; if (!s) continue; if (s.left) { this.t.mx = clamp((t.clientX - s.x0) / 55, -1, 1); this.t.my = clamp((t.clientY - s.y0) / 55, -1, 1); } else { this.lx += (t.clientX - s.x) * 2.1; this.ly += (t.clientY - s.y) * 2.1; if (this.phoneUp) this.swipe?.(t.clientX, t.clientY, t.clientX - s.x, t.clientY - s.y); } s.x = t.clientX; s.y = t.clientY; } }, { passive: false });
    const end = e => { for (const t of e.changedTouches) { const s = S[t.identifier]; if (!s) continue; if (s.left) this.t.mx = this.t.my = 0; else if (performance.now() - s.t < 260 && Math.hypot(t.clientX - s.x0, t.clientY - s.y0) < 12) { this.cx = t.clientX / innerWidth; this.cy = t.clientY / innerHeight; this.clicks++; this.tap = [this.cx, this.cy]; } this.touchEnd?.(); delete S[t.identifier]; } }; el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  }
  poll() { const g = [...(navigator.getGamepads?.() ?? [])].find(q => q && q.connected && q.axes.length > 3); this.pg = this.gp; this.gp = g ? { ax: [...g.axes].map(v => Math.abs(v) < .14 ? 0 : v), b: g.buttons.map(b => b.value) } : null; }
  pad(i) { return this.gp?.b[i] > .5 && !(this.pg?.b[i] > .5); }
  key(...c) { return c.some(q => this.k.has(q)); }
  // edge-triggered
  pressed(...c) { return c.some(q => this.hit.has(q)); }
  consume(...c) { let r = false; for (const q of c) r = this.hit.delete(q) || r; return r; }
  get mx() { return clamp((this.key('KeyD', 'ArrowRight') ? 1 : 0) - (this.key('KeyA', 'ArrowLeft') ? 1 : 0) + this.t.mx + (this.gp?.ax[0] ?? 0), -1, 1); }
  get my() { return clamp((this.key('KeyS', 'ArrowDown') ? 1 : 0) - (this.key('KeyW', 'ArrowUp') ? 1 : 0) + this.t.my + (this.gp?.ax[1] ?? 0), -1, 1); }
  look(dt) { const g = this.gp, x = this.lx + (g ? g.ax[2] * Math.abs(g.ax[2]) * 1500 * dt : 0), y = this.ly + (g ? g.ax[3] * Math.abs(g.ax[3]) * 1000 * dt : 0); this.lx = this.ly = 0; return [x * .0021 * this.sens, y * .0021 * this.sens]; }
  end() { this.hit.clear(); this.clicks = this.rclicks = 0; this.wheel = 0; this.lx = this.ly = 0; this.tap = null; }
}
