// Shift time. Minutes since 11:30 PM; runs at a phase-dependent pace, holds while a scene needs the player and hurries when nothing is left to do.
import { settings } from './settings.js';
import { damp } from './events.js';
export const at = (h, m = 0) => ((h + (h < 12 ? 24 : 0) - 23) * 60 + m - 30); // at(23,30)=0, at(0,30)=60, at(4,30)=300
export class Clock {
  constructor() { this.min = 0; this.running = false; this.limit = Infinity; this.pace = 1; this.frozenAt = null; }
  get secs() { const full = this.min < 120 ? 30 : 20; return settings.shift === 'short' ? full * .36 : full; }
  step(dt, idle) { if (!this.running) return; this.pace = damp(this.pace, idle ? 2.6 : 1, .8, dt); this.min = Math.min(this.limit, this.min + dt / this.secs * this.pace); }
  text(min = this.min) { if (this.frozenAt !== null) min = this.frozenAt; const t = (23 * 60 + 30 + Math.floor(min)) % 1440, h = Math.floor(t / 60), m = t % 60; return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; }
  get phase() { const m = this.min; return m < 60 ? 1 : m < 120 ? 2 : m < 180 ? 3 : m < 240 ? 4 : m < 300 ? 5 : 6; }
}
