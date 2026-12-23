// Keyboard and mouse with pointer lock. Presses are queued until the next simulation step reads them.
export class Input {
  constructor(el) {
    this.el = el; this.keys = new Set(); this.pressed = []; this.mx = 0; this.my = 0; this.wheel = 0; this.b0 = this.b1 = this.b2 = false; this.locked = false; this.sens = 1; this.invert = false; this.onLock = null; this.enabled = true; this.block = false;
    addEventListener('keydown', (e) => { if (e.repeat) return; if (this.typing(e)) return; this.keys.add(e.code); if (this.locked) { this.pressed.push(e.code); if (['Tab', 'Space', 'KeyC', 'ControlLeft', 'KeyW', 'KeyS', 'KeyD', 'KeyA', 'KeyQ', 'KeyE', 'KeyF', 'AltLeft'].includes(e.code) || e.ctrlKey) e.preventDefault(); } });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.b0 = this.b2 = false; });
    addEventListener('mousemove', (e) => { if (!this.locked) return; let x = e.movementX, y = e.movementY; if (Math.abs(x) > 400 || Math.abs(y) > 400) return; this.mx += x; this.my += y; });
    addEventListener('mousedown', (e) => { if (!this.locked) return; if (e.button === 0) { this.b0 = true; this.pressed.push('Mouse0'); } if (e.button === 2) { this.b2 = true; this.pressed.push('Mouse2'); } if (e.button === 1) { this.b1 = true; this.pressed.push('Mouse1'); e.preventDefault(); } });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.b0 = false; if (e.button === 2) this.b2 = false; if (e.button === 1) this.b1 = false; });
    addEventListener('wheel', (e) => { if (this.locked) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; if (!this.locked) { this.keys.clear(); this.b0 = this.b2 = false; } this.onLock && this.onLock(this.locked); });
  }
  typing(e) { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA'); }
  lock() { if (this.locked) return; const f = () => { try { const p = this.el.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => { const q = this.el.requestPointerLock(); q && q.catch && q.catch(() => {}); }); } catch { this.el.requestPointerLock(); } }; f(); }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  down(...c) { for (const k of c) if (this.keys.has(k)) return true; return false; }
  look() { const r = [this.mx, this.my]; this.mx = this.my = 0; return r; }
  take() { const p = this.pressed; this.pressed = []; const w = this.wheel; this.wheel = 0; return { p, w }; }
}
