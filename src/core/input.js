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
    addEventListener('mousemove', e => { if (this.locked || (this.noLock && this.enabled)) { this.dx += Math.max(-180, Math.min(180, e.movementX || 0)); this.dy += Math.max(-180, Math.min(180, e.movementY || 0)); } });
    addEventListener('mousedown', e => { if (e.button === 0 && (this.locked || this.noLock)) { this.lmb = true; bus.emit('click'); } }); addEventListener('mouseup', () => { this.lmb = false; });
    addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); if (this.locked) bus.emit('wheel', Math.sign(e.deltaY)); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === canvas; if (was && !this.locked) { keys.clear(); this.lmb = false; bus.emit('unlocked'); } if (this.locked) bus.emit('locked'); });
    document.addEventListener('pointerlockerror', () => { this.noLock = true; });
    canvas.addEventListener('click', () => { if (this.enabled && !this.locked) this.lock(); });
  },
  lock() { if (this.locked || !this.canvas) return; try { const p = this.canvas.requestPointerLock(); p?.catch?.(() => { this.noLock = true; }); } catch { this.noLock = true; } },
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); },
  take() { const r = [this.dx, this.dy]; this.dx = this.dy = 0; return r; },
  clear() { keys.clear(); this.dx = this.dy = 0; this.lmb = false; },
};
