// Keyboard, mouse and pointer lock. Systems read `input.down(code)` or listen for 'key' / 'click' on the bus.
import { bus } from './events.js';
const keys = new Set();
export const input = {
  dx: 0, dy: 0, lmb: false, locked: false, enabled: false, wheel: 0, canvas: null, noLock: false,
  down: c => keys.has(c),
  init(canvas) {
    this.canvas = canvas;
    addEventListener('keydown', e => { if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code) && this.enabled) e.preventDefault(); if (e.repeat) return; keys.add(e.code); bus.emit('key', e.code); });
    addEventListener('keyup', e => { keys.delete(e.code); bus.emit('keyup', e.code); }); addEventListener('blur', () => { keys.clear(); this.lmb = false; });
    addEventListener('mousemove', e => { this.mx = e.clientX; this.my = e.clientY; if (this.locked || (this.noLock && this.enabled)) { this.dx += Math.max(-180, Math.min(180, e.movementX || 0)); this.dy += Math.max(-180, Math.min(180, e.movementY || 0)); } });
    addEventListener('mousedown', e => { if (e.button === 0 && (this.locked || this.noLock)) { this.lmb = true; bus.emit('click'); } }); addEventListener('mouseup', () => { this.lmb = false; });
    addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); if (this.locked) bus.emit('wheel', Math.sign(e.deltaY)); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === canvas; if (was && !this.locked) { keys.clear(); this.lmb = false; if (!this.soft) bus.emit('unlocked'); this.soft = false; } if (this.locked) bus.emit('locked'); });
    document.addEventListener('pointerlockerror', () => this.refused());
    canvas.addEventListener('click', () => { if (this.enabled && !this.locked) this.lock(); });
  },
  lock() { if (this.locked || !this.canvas || this.noLock) return; if (!this.canvas.requestPointerLock) { this.noLock = true; return; } try { const p = this.canvas.requestPointerLock(); p?.then?.(() => { this.fails = 0; }, () => {}); } catch { this.refused(); } },
  /** browsers refuse a re-lock for a moment after Esc; only a page that never gets one falls back to steering with a free cursor */
  refused() { this.fails = (this.fails || 0) + 1; if (this.fails > 3) this.noLock = true; bus.emit('lockfailed', this.noLock); },
  unlock() { if (document.pointerLockElement) { this.soft = true; document.exitPointerLock(); } },
  take(dt = .016) { if (this.noLock && this.enabled && this.mx !== undefined) { const e = (v, m) => (v < m * .07 ? v / (m * .07) - 1 : v > m * .93 ? (v - m * .93) / (m * .07) : 0); this.dx += e(this.mx, innerWidth) * dt * 900; this.dy += e(this.my, innerHeight) * dt * 420; } const r = [this.dx, this.dy]; this.dx = this.dy = 0; return r; },
  clear() { keys.clear(); this.dx = this.dy = 0; this.lmb = false; },
};
