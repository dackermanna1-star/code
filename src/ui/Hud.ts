/** What is on screen while walking: a dot, one prompt line, the exhibit label, and optional guide / lens strips. */
import * as THREE from 'three';
import { h, icon, clear } from './dom.ts';
import type { Evidence, InfoPoint, Source } from '../data/types.ts';

export const EVIDENCE: Record<Evidence, { name: string; means: string }> = {
  A: { name: 'Direct evidence', means: 'found at this place, from this time' },
  B: { name: 'Strongly supported', means: 'close parallels or broad agreement' },
  C: { name: 'Reasonable interpretation', means: 'partial evidence; experts may differ' },
  D: { name: 'Speculation', means: 'filled in because something must be there' },
};
export interface LabelData { id: string; title: string; sub?: string; text: string[]; evidence?: Evidence; note?: string; sources?: Source[]; count?: string; fav: boolean; /** second action, key I */ extra?: { text: string; act: () => void } }

export class Hud {
  readonly el = h('div', { id: 'hud' }); private dot = h('div.dot'); private prompt = h('div.prompt', { 'aria-live': 'polite' }); private where = h('div.where.gone'); private hint = h('div.hint.gone'); private toastEl = h('div.toast', { role: 'status' }); private lens = h('div.lens'); private guide = h('div.guide'); private label = h('section.label', { 'aria-live': 'polite' }); private pins: HTMLElement[] = []; readonly sky = h('div.sky'); readonly bar: HTMLElement;
  private favBtn: HTMLElement = null; extra: (() => void) | null = null; private guideKey = '';
  labelId: string | null = null; labelAt: THREE.Vector3 | null = null; private v = new THREE.Vector3(); private timers: Record<string, any> = {}; private arrow: SVGElement; private guideText = h('div'); private lastPrompt = '';
  onFavourite: (id: string) => boolean = () => false; onClose: () => void = () => {};
  constructor(actions: { atlas: () => void; collection: () => void; journal: () => void; menu: () => void; lens: () => void; sky: () => void; guide: () => void }) {
    const B = (i: string, t: string, k: string, f: () => void) => h('button', { onclick: f, title: `${t} (${k})`, 'aria-label': t }, icon(i), h('span', {}, t));
    this.bar = h('nav.bar', { 'aria-label': 'Museum' }, B('atlas', 'Atlas', 'M', actions.atlas), B('collection', 'Collection', 'C', actions.collection), B('journal', 'Journal', 'J', actions.journal), B('guide', 'Guide', 'G', actions.guide), B('lens', 'Evidence', 'L', actions.lens), B('sky', 'Sky', 'T', actions.sky), B('menu', 'Menu', 'Esc', actions.menu));
    this.lens.append(...(['A', 'B', 'C', 'D'] as Evidence[]).map(e => h(`span.ev.ev-${e}`, {}, h('i', {}, e), h('span', {}, EVIDENCE[e].name, h('span', { style: { 'font-weight': 400 } }, ' – ' + EVIDENCE[e].means)))));
    const s = icon('guide'); s.setAttribute('viewBox', '0 0 24 24'); s.querySelector('path').setAttribute('d', 'M12 3l6 15-6-4-6 4z'); s.querySelector('path').setAttribute('fill', 'currentColor'); s.setAttribute('class', 'arrow'); this.arrow = s; this.guide.append(s, this.guideText);
    for (let i = 0; i < 10; i++) { const p = h('div.pin', {}, h('span')); this.pins.push(p); } this.el.append(...this.pins, this.dot, this.prompt, this.where, this.hint, this.toastEl, this.lens, this.guide, this.sky, this.label, this.bar, h('div.stick'));
  }
  show(on: boolean) { this.el.classList.toggle('off', !on); }
  setPrompt(t: { key?: string; verb: string; label: string } | null) { const s = t ? t.verb + t.label : ''; if (s === this.lastPrompt) return; this.lastPrompt = s; this.dot.classList.toggle('on', !!t); this.prompt.classList.toggle('on', !!t); if (t) clear(this.prompt).append(h('kbd', {}, t.key ?? 'E'), h('span', {}, h('b', {}, t.verb + ' '), t.label)); }
  /** place name on arrival; fades by itself */
  arrive(title: string, line: string) { clear(this.where).append(h('div.display', {}, title), h('p', {}, line)); this.where.classList.remove('gone'); this.later('where', 7000, () => this.where.classList.add('gone')); }
  keys(list: [string, string][], ms = 14000) { clear(this.hint).append(...list.map(([k, t]) => h('span', {}, h('kbd', {}, k), t))); this.hint.classList.remove('gone'); this.later('hint', ms, () => this.hint.classList.add('gone')); }
  toast(t: string, ms = 3600) { this.toastEl.textContent = t; this.toastEl.classList.add('on'); this.later('toast', ms, () => this.toastEl.classList.remove('on')); }
  private later(k: string, ms: number, f: () => void) { clearTimeout(this.timers[k]); this.timers[k] = setTimeout(f, ms); }
  setLens(on: boolean) { this.lens.classList.toggle('on', on); }
  walking(on: boolean) { this.el.classList.toggle('walking', on); }

  openLabel(d: LabelData, at: THREE.Vector3 | null) {
    this.labelId = d.id; this.labelAt = at; const fav = h('button', { onclick: () => this.toggleFav() }, h('kbd', {}, 'F'), h('span', {}, d.fav ? 'Favourite, saved' : 'Save as favourite'));
    this.favBtn = d.fav === null ? null : fav.lastChild as HTMLElement; this.extra = d.extra?.act ?? null; clear(this.label).append(
      h('button.x', { onclick: () => this.closeLabel(), 'aria-label': 'Close label' }, icon('close')),
      h('div.body', { tabindex: 0 }, h('h2', {}, d.title), d.sub ? h('p.sub', {}, d.sub) : null, d.text.map(t => h('p.txt', {}, t)),
        d.evidence ? h('div.why', {}, h(`span.ev.ev-${d.evidence}`, {}, h('i', {}, d.evidence), EVIDENCE[d.evidence].name), d.note ? h('p', {}, d.note) : null) : d.note ? h('div.why', {}, h('p', {}, d.note)) : null,
        d.sources?.length ? h('div.src', {}, h('b', {}, d.sources.length > 1 ? 'Sources' : 'Source'), h('ul', {}, d.sources.map(s => h('li', {}, s.url ? h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.citation) : s.citation)))) : null),
      h('div.foot', {}, h('button', { onclick: () => this.closeLabel() }, h('kbd', {}, 'E'), 'Close'), d.fav === null ? null : fav, d.extra ? h('button', { onclick: d.extra.act }, h('kbd', {}, 'I'), d.extra.text) : null, d.count ? h('span.n', {}, d.count) : null));
    this.label.classList.add('on');
  }
  toggleFav() { if (!this.labelId || !this.favBtn) return; const on = this.onFavourite(this.labelId); this.favBtn.textContent = on ? 'Favourite, saved' : 'Save as favourite'; }
  closeLabel() { if (!this.labelId) return; this.labelId = null; this.labelAt = null; this.extra = null; this.label.classList.remove('on'); this.onClose(); }
  scrollLabel(dy: number) { if (this.labelId) this.label.querySelector('.body').scrollTop += dy; }

  /** Guide mode: nearby unread labels get a small mark, and the strip points to the next one. */
  setGuide(next: { title: string; dist: number; angle: number; left: number } | null, on: boolean) { this.guide.classList.toggle('on', on && !!next); if (!next || !on) return; (this.arrow as any).style.transform = `rotate(${next.angle}rad)`; const t = next.title + Math.round(next.dist) + next.left; if (t !== this.guideKey) { this.guideKey = t; clear(this.guideText).append(h('b', {}, next.title), h('small', {}, `${Math.max(1, Math.round(next.dist))} m, ${next.left} to see here`)); } }
  setPins(list: { pos: THREE.Vector3; title: string; read: boolean; d: number }[], cam: THREE.PerspectiveCamera) { const W = innerWidth, H = innerHeight; for (let i = 0; i < this.pins.length; i++) { const p = this.pins[i], q = list[i]; if (!q) { p.style.opacity = '0'; continue; } this.v.copy(q.pos).project(cam); const vis = this.v.z < 1 && Math.abs(this.v.x) < 0.98 && Math.abs(this.v.y) < 0.95; p.style.opacity = vis ? String(Math.min(0.95, Math.max(0.25, 1.25 - q.d / 26))) : '0'; if (!vis) continue; p.style.transform = `translate(${((this.v.x + 1) / 2 * W).toFixed(1)}px, ${((1 - this.v.y) / 2 * H).toFixed(1)}px)`; p.classList.toggle('read', q.read); const s = p.firstChild as HTMLElement; if (s.textContent !== q.title) s.textContent = q.title; s.style.opacity = q.d < 9 ? '1' : '0'; } }
}
export const pointLabel = (w: { title: string; sources: Record<string, Source> }, p: InfoPoint, id: string, fav: boolean, count: string): LabelData => ({ id, title: p.title, sub: p.hidden ? 'A discovery off the main route' : undefined, text: [p.text], evidence: p.evidence, note: p.evidenceNote, sources: p.sources.map(k => w.sources[k]).filter(Boolean), count, fav });
