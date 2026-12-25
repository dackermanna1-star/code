// Keyboard, gamepads and touch, all reduced to one small raw state per player.
// Left and right mean left and right on screen; the camera decides which is forward.
import { type Pad, type Fighter, emptyPad } from '../sim/fighter.ts';
import { type V3, clamp } from '../core/math.ts';

export type Action = 'left' | 'right' | 'up' | 'down' | 'in' | 'out' | 'lp' | 'rp' | 'lk' | 'rk' | 'block' | 'dodge' | 'grab';
export const ACTIONS: [Action, string][] = [['left', 'Move left'], ['right', 'Move right'], ['up', 'Aim high'], ['down', 'Crouch, aim low'], ['in', 'Circle away'], ['out', 'Circle near'], ['lp', 'Lead punch'], ['rp', 'Rear punch'], ['lk', 'Lead kick'], ['rk', 'Rear kick'], ['block', 'Block and parry'], ['dodge', 'Dodge'], ['grab', 'Grab and throw']];
export type Keys = Record<Action, string>;
export const DEFAULTS: [Keys, Keys] = [
  { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', in: 'KeyQ', out: 'KeyE', lp: 'KeyU', rp: 'KeyI', lk: 'KeyJ', rk: 'KeyK', block: 'KeyL', dodge: 'Space', grab: 'KeyO' },
  { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', in: 'Numpad7', out: 'Numpad9', lp: 'Numpad4', rp: 'Numpad5', lk: 'Numpad1', rk: 'Numpad2', block: 'Numpad3', dodge: 'Numpad0', grab: 'Numpad6' }];
/** Simple controls: one key per idea. Two keys left empty on purpose. */
export const EASY_ACTIONS: [Action, string][] = [['left', 'Move left'], ['right', 'Move right'], ['lp', 'Punch'], ['lk', 'Kick'], ['block', 'Block'], ['dodge', 'Dodge'], ['grab', 'Grab and throw'], ['up', 'Aim high'], ['down', 'Aim low'], ['in', 'Circle away'], ['out', 'Circle near']];
export const EASY: [Keys, Keys] = [
  { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', in: 'KeyQ', out: 'KeyE', lp: 'KeyJ', rp: '', lk: 'KeyK', rk: '', block: 'KeyL', dodge: 'Space', grab: 'KeyI' },
  { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', in: 'Numpad7', out: 'Numpad9', lp: 'Numpad1', rp: '', lk: 'Numpad2', rk: '', block: 'Numpad3', dodge: 'Numpad0', grab: 'Numpad5' }];
export const keyName = (c: string) => ({ Space: 'Space', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', BracketLeft: '[', BracketRight: ']', Enter: 'Enter', NumpadDecimal: 'Num .', NumpadAdd: 'Num +', NumpadEnter: 'Num Enter', Minus: '-', Equal: '=', Backslash: '\\', Backquote: '`' } as Record<string, string>)[c] ?? c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
const PRESS = ['lp', 'rp', 'lk', 'rk', 'dodge', 'grab'] as const; type Press = typeof PRESS[number];
export interface Raw { x: number; circle: number; up: boolean; down: boolean; block: boolean; press: Pad['press'] }

export class Input {
  easy = true; private again = [0, 0];
  keys: [Keys, Keys] = [{ ...DEFAULTS[0] }, { ...DEFAULTS[1] }]; private held = new Set<string>(); private pressed: [Pad['press'], Pad['press']] = [[], []]; solo = true; enabled = false; private tap: [{ d: number; t: number }, { d: number; t: number }] = [{ d: 0, t: 0 }, { d: 0, t: 0 }]; private padPrev: boolean[][] = [[], []]; touch: { x: number; y: number; block: boolean; hold: Press | '' } = { x: 0, y: 0, block: false, hold: '' }; anyKey: (() => void) | null = null; onMenuButton: (() => void) | null = null; padSeen = false;
  constructor() {
    addEventListener('keydown', e => { if (!this.enabled || e.metaKey || e.ctrlKey && !e.code.startsWith('Control') || e.altKey) return; const t = e.target as HTMLElement; if (t.closest?.('input,select,textarea')) return; const hit = this.which(e.code); if (hit || e.code === 'ShiftLeft') e.preventDefault(); if (e.repeat) return; this.held.add(e.code); if (hit) { const [p, a] = hit; if ((PRESS as readonly string[]).includes(a)) this.push(p, a as Press); if (a === 'left' || a === 'right') this.dash(p, a === 'left' ? -1 : 1); } this.anyKey?.(); });
    addEventListener('keyup', e => this.held.delete(e.code)); addEventListener('blur', () => this.clear());
  }
  private which(c: string): [0 | 1, Action] | null { for (const p of this.solo ? [0] : [0, 1]) for (const a in this.keys[p]) if (this.keys[p as 0][a as Action] === c) return [p as 0 | 1, a as Action]; if (this.solo) for (const a of ['left', 'right', 'up', 'down'] as const) if (this.keys[1][a] === c) return [0, a]; return null; }
  private dash(p: 0 | 1, d: number) { const t = performance.now(), q = this.tap[p]; if (q.d === d && t - q.t < 230) { this.push(p, 'dodge'); q.t = 0; } else { q.d = d; q.t = t; } }
  push(p: 0 | 1, a: Pad['press'][number]) { if (this.enabled && this.pressed[p].length < 4) this.pressed[p].push(a); }
  clear() { this.held.clear(); this.pressed = [[], []]; this.touch.x = this.touch.y = 0; this.touch.block = false; this.touch.hold = ''; }
  private on(p: 0 | 1, a: Action) { return this.held.has(this.keys[p][a]) || this.solo && p === 0 && (a === 'left' || a === 'right' || a === 'up' || a === 'down') && this.held.has(this.keys[1][a]) || p === 0 && a === 'block' && this.held.has('ShiftLeft'); }
  /** Reads everything once per drawn frame. */
  poll(): [Raw, Raw] {
    const out: [Raw, Raw] = [0, 1].map(i => { const p = i as 0 | 1, r: Raw = { x: +this.on(p, 'right') - +this.on(p, 'left'), circle: +this.on(p, 'in') - +this.on(p, 'out'), up: this.on(p, 'up'), down: this.on(p, 'down'), block: this.on(p, 'block'), press: this.pressed[p] }; this.pressed[p] = []; return r; }) as [Raw, Raw];
    const T = this.touch; if (Math.abs(T.x) > .25) out[0].x = clamp(T.x * 1.3, -1, 1); if (T.y < -.55) out[0].up = true; if (T.y > .55) out[0].down = true; out[0].block ||= T.block;
    let gp: (Gamepad | null)[] = []; try { gp = [...navigator.getGamepads?.() ?? []]; } catch { /* not allowed here */ } let slot = 0; const kb2 = !this.solo && gp.filter(Boolean).length === 1; if (kb2) slot = 1;
    for (const g of gp) { if (!g || slot > 1) continue; this.padSeen = true; const o = out[slot], prev = this.padPrev[slot], b = g.buttons.map(x => x.pressed || x.value > .4), ax = g.axes, edge = (i: number) => b[i] && !prev[i]; if (Math.abs(ax[0]) > .3) o.x = clamp(ax[0] * 1.15, -1, 1); if (b[14]) o.x = -1; if (b[15]) o.x = 1; if (ax[1] < -.55 || b[12]) o.up = true; if (ax[1] > .55 || b[13]) o.down = true; if (Math.abs(ax[3] ?? 0) > .4) o.circle = -Math.sign(ax[3]); o.block ||= b[5] || b[7]; if (this.enabled) for (const [i, a] of (this.easy ? [[2, 'lp'], [0, 'lk'], [1, 'dodge'], [3, 'grab'], [4, 'grab'], [6, 'dodge']] : [[2, 'lp'], [3, 'rp'], [0, 'lk'], [1, 'rk'], [4, 'grab'], [6, 'dodge']]) as [number, Press][]) if (edge(i)) { o.press.push(a); this.anyKey?.(); } if (edge(9)) this.onMenuButton?.(); this.padPrev[slot] = b; slot++; }
    if (!this.enabled) return [idle(), idle()];
    if (this.easy) for (const i of [0, 1] as const) { // tap for the next strike in the string, or just hold the key down
      const o = out[i], t = performance.now(), held = (['lp', 'lk'] as const).find(a => this.on(i, a) || i === 0 && T.hold === a); if (o.press.length) this.again[i] = t + 320; else if (held && t > this.again[i]) { o.press.push(held); this.again[i] = t + 160; }
      o.press = o.press.map(a => a === 'lp' || a === 'rp' ? 'punch' : a === 'lk' || a === 'rk' ? 'kick' : a);
    }
    return out;
  }
}
export const idle = (): Raw => ({ x: 0, circle: 0, up: false, down: false, block: false, press: [] });
/** Screen-relative input to opponent-relative intent. */
export function toPad(r: Raw, f: Fighter, right: V3): Pad {
  const p = emptyPad(), d = [f.foe.com[0] - f.com[0], f.foe.com[2] - f.com[2]], s = right[0] * d[0] + right[2] * d[1] >= 0 ? 1 : -1, into: V3 = [right[2], 0, -right[0]], l = f.l; p.fwd = r.x * s; p.lat = r.circle ? Math.sign((l[0] * into[0] + l[2] * into[2]) * r.circle) : 0; p.up = r.up; p.down = r.down; p.block = r.block; p.press = r.press.slice(); return p;
}
