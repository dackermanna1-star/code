import type { Action, Settings } from './Save';
import { clamp, damp, moveTowards } from '../core/math';

/** Keyboard, mouse, gamepad and touch folded into one set of driving controls. */
export class Input {
  steer = 0; throttle = 0; brake = 0; handbrake = 0; horn = false; look = false; lookX = 0; lookY = 0; device: 'keys' | 'pad' | 'touch' = 'keys'; keys = new Set<string>(); private pressed = new Set<Action>(); private padPrev: boolean[] = []; mouse = { dx: 0, dy: 0, wheel: 0, down: false }; touch = { steer: 0, throttle: 0, brake: 0, handbrake: 0 }; capture: ((code: string) => void) | null = null; onKey: (code: string, e: KeyboardEvent) => void = () => {}; enabled = true; held: Partial<Record<Action, number>> = {};
  constructor(private s: () => Settings, el: HTMLElement) {
    addEventListener('keydown', e => { if (this.capture) { e.preventDefault(); const c = this.capture; this.capture = null; c(e.code); return; } if (e.repeat) return; this.onKey(e.code, e); if (e.metaKey || e.ctrlKey) return; this.keys.add(e.code); this.device = 'keys'; const k = this.s().keys; for (const a in k) if (k[a as Action].includes(e.code)) { this.pressed.add(a as Action); } if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) && this.enabled) e.preventDefault(); });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    el.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') { this.mouse.down = true; } }); addEventListener('pointerup', () => (this.mouse.down = false)); addEventListener('pointermove', e => { if (this.mouse.down || document.pointerLockElement) { this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; } }); el.addEventListener('wheel', e => { this.mouse.wheel += e.deltaY; }, { passive: true });
  }
  down(a: Action) { return this.s().keys[a].some(k => this.keys.has(k)); }
  /** True once per key press. */
  hit(a: Action) { const h = this.pressed.has(a); if (h) this.pressed.delete(a); return h; }
  padHit = new Set<number>();
  flush() { this.pressed.clear(); this.padHit.clear(); }
  update(dt: number, speed: number) {
    const S = this.s(), kl = this.down('left') ? 1 : 0, kr = this.down('right') ? 1 : 0; let st = kl - kr, th = this.down('throttle') ? 1 : 0, br = this.down('brake') ? 1 : 0, hb = this.down('handbrake') ? 1 : 0; this.horn = this.down('horn'); this.look = this.down('look'); let analog = false; this.lookX = damp(this.lookX, 0, 8, dt); this.lookY = damp(this.lookY, 0, 8, dt);
    let pads: (Gamepad | null)[] = []; try { pads = navigator.getGamepads?.() ?? []; } catch { /* blocked in some embeds */ } const p = pads.find(q => q && q.mapping === 'standard' && q.connected);
    if (p) { const dz = (v: number, d = 0.12) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d)), x = dz(p.axes[0]), b = p.buttons.map(q => q.pressed); if (Math.abs(x) > 0.01 || p.buttons[7].value > 0.03 || p.buttons[6].value > 0.03 || b.some(Boolean)) this.device = 'pad'; if (this.device === 'pad') { st = -Math.sign(x) * Math.pow(Math.abs(x), 1.6); analog = true; th = Math.max(th, p.buttons[7].value); br = Math.max(br, p.buttons[6].value); hb = Math.max(hb, b[0] ? 1 : 0); this.lookX = dz(p.axes[2]) * -1.6; this.lookY = dz(p.axes[3]); this.look ||= b[11]; this.horn ||= b[10]; const map: [number, Action][] = [[3, 'camera'], [5, 'shiftUp'], [4, 'shiftDown'], [2, 'replay'], [1, 'skip'], [12, 'lights'], [14, 'signalL'], [15, 'signalR'], [13, 'map']]; for (const [i, a] of map) if (b[i] && !this.padPrev[i]) this.pressed.add(a); } b.forEach((v, i) => { if (v && !this.padPrev[i]) this.padHit.add(i); }); this.padPrev = b; }
    if (this.device === 'touch') { st = this.touch.steer; analog = true; th = Math.max(th, this.touch.throttle); br = Math.max(br, this.touch.brake); hb = Math.max(hb, this.touch.handbrake); }
    if (!this.enabled) { st = th = br = hb = 0; this.horn = false; }
    // keyboards are on/off, so shape them into something a car can use
    if (analog) this.steer = damp(this.steer, clamp(st * S.steer, -1, 1), 16, dt); else { const v = clamp(speed / 45, 0, 1), up = (3.6 - 1.7 * v) * S.steer, back = 5.5; this.steer = moveTowards(this.steer, st, (st === 0 || Math.sign(st) !== Math.sign(this.steer) ? back : up) * dt); }
    this.throttle = analog ? th : moveTowards(this.throttle, th, dt * (th ? 5 : 9)); this.brake = analog ? br : moveTowards(this.brake, br, dt * (br ? 4.5 : 10)); this.handbrake = hb;
    for (const a of ['reset'] as Action[]) this.held[a] = this.down(a) || (a === 'reset' && p?.buttons[8]?.pressed) ? (this.held[a] ?? 0) + dt : 0;
  }
  rumble(strong: number, weak: number, ms: number) { if (!this.s().vibration || this.device !== 'pad') return; try { const p = navigator.getGamepads().find(q => q?.connected); void p?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(weak, 0, 1) }); } catch { /* optional */ } }
}
