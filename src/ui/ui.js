// HUD: prompts, subtitles, choices, checklist, watch, notices, fades. Also opens and closes every full-screen panel.
import { bus, clamp } from '../core/events.js';
import { settings } from '../core/settings.js';
import { input } from '../core/input.js';
import { RegisterPanel, CardPanel } from './register.js';
import { PhonePanel } from './phone.js';
import { Menus } from './menus.js';
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
export class UI {
  constructor(g) {
    this.g = g; const r = this.root = document.getElementById('ui'); const mk = (id, t = 'div') => { const e = el(t); e.id = id; r.append(e); return e; };
    this.fadeEl = mk('fade'); this.dot = mk('dot'); this.pr = mk('prompt'); this.prK = el('i', '', 'E'); this.prT = el('span'); this.pr.append(this.prK, this.prT); this.heldEl = mk('held'); this.watch = mk('watch'); this.watchT = el('div'); this.watch.append(this.watchT); this.stam = mk('stam'); this.stamI = el('i'); this.stam.append(this.stamI); this.pad = mk('pad'); this.pad.className = 'off'; this.notes = mk('notes'); this.hintEl = mk('hintline'); this.subEl = mk('sub'); this.ch = mk('choices'); this.ch.hidden = true; this.cctv = mk('cctv'); this.cctv.hidden = true; this.cardEl = mk('cardtext'); this.subs = []; this.choosing = null; this.modal = null; this.padT = 0; this.menus = new Menus(this);
    bus.on('tasks', () => this.drawPad(7)); bus.on('key', k => this.key(k)); bus.on('click', () => { if (this.choosing) this.pickChoice(this.choosing.i); }); bus.on('wheel', d => { if (this.choosing) this.moveChoice(d); }); bus.on('unlocked', () => { if (g.playing && !this.modal && !g.busy) this.menus.pause(); }); bus.on('lockfailed', () => { if (g.playing && !this.modal) this.hint(input.noLock ? 'Mouse capture is blocked here. Push the cursor to an edge to turn' : 'Click to look around', 6); }); this.hud(false);
  }
  hud(on) { this.hudOn = on; for (const e of [this.dot, this.pr, this.heldEl, this.watch, this.stam, this.pad]) e.style.visibility = on ? '' : 'hidden'; }
  key(k) {
    const g = this.g; if (this.modalKey?.(k)) return; if (this.choosing) { const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[k]; if (n !== undefined && n < this.choosing.o.length) return this.pickChoice(n); if (k === 'KeyE' || k === 'Enter') return this.pickChoice(this.choosing.i); if (k === 'ArrowDown') return this.moveChoice(1); if (k === 'ArrowUp') return this.moveChoice(-1); }
    if (!g.playing) return; if (k === 'Escape' || k === 'KeyP') { if (this.modal) this.close(); else this.menus.pause(); return; } if (k === 'KeyJ' || k === 'Tab') { if (this.modal === 'binder') return this.close(); if (!this.modal && !g.busy) this.menus.binder(k === 'Tab'); }
  }
  /** show a panel that owns the mouse; returns its root */
  open(name, node, { key, onClose, cls = '' } = {}) { this.close(true); const m = el('div', 'modal ' + cls); m.id = name === 'doc' ? 'doc' : 'm_' + name; m.append(node); this.root.append(m); this.modal = name; this.modalEl = m; this.modalKey = key; this.modalClose = onClose; this.g.busy = true; input.enabled = false; input.clear(); input.unlock(); this.prompt(null); return m; }
  close(silent) { if (!this.modal) return; const f = this.modalClose; this.modalEl.remove(); this.modal = this.modalEl = this.modalKey = this.modalClose = null; this.g.busy = false; f?.(); if (!silent && this.g.playing && !this.modal) { input.enabled = true; input.lock(); } }
  prompt(t, p = 0, hold = false, key) { const on = !!t && this.hudOn; this.pr.classList.toggle('on', on); this.dot.classList.toggle('on', on); if (on) { if (this._t !== t) { this.prT.textContent = t; this._t = t; } this.prK.textContent = key || 'E'; this.prK.style.setProperty('--p', clamp(p)); } }
  hint(t, s = 2.6) { this.hintEl.textContent = t; this.hintEl.style.opacity = 1; this.hintT = s; }
  note(t, kicker) { const d = el('div'); if (kicker) d.append(el('small', '', kicker)); d.append(t); this.notes.prepend(d); d._t = 4.6; while (this.notes.children.length > 4) this.notes.lastChild.remove(); }
  subtitle(name, text, dur, cls) { if (!settings.subtitles && cls !== 'think') return; const p = el('p', cls || ''); if (name) p.append(el('b', '', name)); p.append(text); p._t = dur; this.subEl.append(p); this.subEl.style.setProperty('--subs', settings.subtitleSize); while (this.subEl.children.length > 3) this.subEl.firstChild.remove(); return p; }
  think(t, s) { for (const c of [...this.subEl.children]) if (c.classList.contains('think')) c.remove(); this.subtitle('', t, s || Math.max(3, t.length * .062), 'think'); }
  /** options: [{ t, id }]; resolves to an id, or to `silent` when time runs out */
  choose(o, { secs = 16, silent = null } = {}) { const e = this.g.co.promise(); this.choosing = { o, i: 0, t: secs, secs, silent, e }; this.drawChoices(); return e.p; }
  drawChoices() { const c = this.choosing; this.ch.replaceChildren(); this.ch.hidden = !c; if (!c) return; c.bar = el('em'); c.o.forEach((q, i) => { const b = el('button', i === c.i ? 'sel' : ''); b.append(el('b', '', i + 1), el('span', '', q.t)); b.onclick = () => this.pickChoice(i); this.ch.append(b); }); this.ch.append(c.bar); }
  moveChoice(d) { const c = this.choosing; c.i = (c.i + d + c.o.length) % c.o.length; [...this.ch.querySelectorAll('button')].forEach((b, i) => b.classList.toggle('sel', i === c.i)); }
  pickChoice(i) { const c = this.choosing; if (!c) return; this.choosing = null; this.drawChoices(); this.g.lastE = performance.now(); c.e.res(c.o[i].id ?? i); }
  register(o) { return new RegisterPanel(this, o); }
  card(total, cb) { return new CardPanel(this, total, cb); }
  phone(o) { return new PhonePanel(this, o); }
  drawPad(show) { const t = this.g.tasks.list, p = this.pad; if (show) this.padT = show; p.replaceChildren(el('h4', '', 'To do')); for (const q of t.filter(q => !q.done).slice(-6)) p.append(el('p', q.urgent ? 'urgent' : '', '\u2022 ' + q.text + (q.total > 1 ? ` (${q.n}/${q.total})` : ''))); if (!t.some(q => !q.done)) p.append(el('p', '', 'Nothing. Mind the counter.')); }
  async fade(to, secs = 1) { const e = this.fadeEl; this.fadeK = { a: +e.style.opacity || 0, b: to, t: 0, d: Math.max(.01, secs) }; await this.g.co.wait(secs); }
  cardText(h, p) { this.cardEl.replaceChildren(); if (h) this.cardEl.append(el('h2', '', h)); if (p) this.cardEl.append(el('p', '', p)); this.cardEl.style.opacity = h || p ? 1 : 0; }
  update(dt) {
    const g = this.g; for (const n of [...this.notes.children]) if ((n._t -= dt) < 0) { n.style.opacity = 0; if (n._t < -.6) n.remove(); } for (const n of [...this.subEl.children]) if ((n._t -= dt) < 0) n.remove(); if (this.hintT > 0 && (this.hintT -= dt) <= 0) this.hintEl.style.opacity = 0;
    if (this.fadeK) { const f = this.fadeK; f.t += dt; const k = clamp(f.t / f.d); this.fadeEl.style.opacity = f.a + (f.b - f.a) * k; if (k >= 1) this.fadeK = null; } if (this.choosing) { const c = this.choosing; c.t -= dt; c.bar.style.transform = `scaleX(${clamp(c.t / c.secs)})`; if (c.t <= 0) { this.choosing = null; this.drawChoices(); c.e.res(c.silent); } }
    const w = g.clock.text(); if (w !== this._w) { this._w = w; this.watchT.textContent = w; } const s = g.player.stamina; this.stam.style.opacity = s < .98 ? 1 : 0; this.stamI.style.transform = `scaleX(${s})`; this.padT -= dt; this.pad.classList.toggle('off', this.padT < 0 || !this.hudOn); const h = g.inv.held, k = h ? h.name + '|' + (h.hint || '') + (h.units || '') : ''; if (k !== this._h) { this._h = k; this.heldEl.replaceChildren(); if (h) { this.heldEl.append(el('b', '', h.name[0].toUpperCase() + h.name.slice(1)), el('span', '', h.hint || '')); if (!h.nodrop) this.heldEl.append(el('br'), el('span', '', 'Q to put down')); } }
  }
}
