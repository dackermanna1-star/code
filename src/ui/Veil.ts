/** The passage between places: picture of the destination, a year counter that really counts, and why the place matters, shown while it loads. */
import { h, eraLabel } from './dom.ts';
export class Veil {
  readonly el = h('div', { id: 'veil', 'aria-live': 'polite' }); private pic = h('div.pic'); private year = h('div.year'); private ttl = h('h1'); private line = h('p.muted'); private why = h('p.why'); private bar = h('i'); private lab = h('span'); private raf = 0; private p = 0;
  constructor() { this.el.append(this.pic, h('div.in', {}, this.year, this.ttl, this.line, this.why, h('div.load', {}, this.bar, this.lab))); }
  /** from / to in years before 2000 CE */
  open(o: { from: number; to: number; title: string; line: string; why: string; image?: string; calm?: boolean }) {
    this.ttl.textContent = o.title; this.line.textContent = o.line; this.why.textContent = o.why; this.progress('', 0); this.pic.classList.remove('in'); if (o.image) { const im = new Image(); im.onload = () => { this.pic.style.backgroundImage = `url("${o.image}")`; this.pic.classList.add('in'); }; im.src = o.image; } else this.pic.style.backgroundImage = ''; this.el.classList.add('on');
    cancelAnimationFrame(this.raf); const t0 = performance.now(), D = o.calm ? 1 : 3800; const L = (y: number) => Math.log(y + 60); const a = L(o.from), b = L(o.to); const tick = (t: number) => { const k = Math.min(1, (t - t0) / D), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; this.year.textContent = k >= 1 ? (o.to < 1 ? 'Today' : eraLabel(o.to)) : eraLabel(Math.max(0, Math.exp(a + (b - a) * e) - 60)); if (k < 1) this.raf = requestAnimationFrame(tick); }; tick(t0); return new Promise<void>(r => setTimeout(r, o.calm ? 60 : 950));
  }
  progress(label: string, f: number) { this.p = f; this.bar.style.setProperty('--p', f.toFixed(3)); this.lab.textContent = label; }
  close() { this.el.classList.remove('on'); return new Promise<void>(r => setTimeout(r, 1100)); }
  get open_() { return this.el.classList.contains('on'); }
}
