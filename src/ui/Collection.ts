/** The collection: every object in the museum, filtered by gallery, with close inspection. */
import { h, icon, clear } from './dom.ts';
import { ArtifactViewer } from './ArtifactViewer.ts';
import type { Artifact, Gallery } from '../data/types.ts';
import type { Save } from '../core/save.ts';
export const GALLERIES: Record<Gallery, string> = { atrium: 'Great hall', 'deep-time': 'Deep time', 'first-peoples': 'First peoples', 'ancient-world': 'Ancient world', 'medieval-early-modern': 'Medieval and early modern', 'earth-and-sky': 'Earth and sky' };
export const PROVENANCE: Record<Artifact['provenance'], string> = { scan: '3D scan of the real object', photograph: 'Photograph of the real object', replica: 'Replica made for this museum' };
export const thumb = (a: Artifact) => `collection/thumbs/${a.id}.webp`;
export class Collection {
  readonly el = h('section.page', { role: 'dialog', 'aria-label': 'Collection', style: { '--hue': '#8d7b63' } }); private head = h('header'); private main = h('main'); private g: Gallery | 'all' | 'fav' = 'all'; private viewer = new ArtifactViewer(); private at: string | null = null; private scroll = 0;
  constructor(private host: { items: Artifact[]; save: Save; close: () => void }) { this.el.append(this.head, this.main); }
  open(id?: string) { this.el.classList.add('on'); this.at = id ?? null; this.draw(); }
  close() { this.viewer.close(); this.el.classList.remove('on'); }
  get showing() { return this.at; } back() { this.at = null; this.draw(); }
  private draw() {
    this.viewer.close(); const X = h('button.x', { onclick: () => this.host.close() }, 'Close', icon('close')); const a = this.at && this.host.items.find(i => i.id === this.at); if (a) return this.item(a, X);
    const L: [typeof this.g, string][] = [['all', 'Everything'], ...Object.entries(GALLERIES) as [Gallery, string][], ['fav', 'Favourites']]; clear(this.head).append(h('h2', {}, 'Collection'), h('div.tabs', {}, L.map(([k, t]) => h('button', { 'aria-selected': String(k === this.g), onclick: () => { this.g = k; this.scroll = 0; this.draw(); } }, t))), X);
    const items = this.host.items.filter(i => this.g === 'all' || (this.g === 'fav' ? this.host.save.isFavourite('artifact:' + i.id) : i.gallery === this.g)).sort((p, q) => q.yearsAgo - p.yearsAgo); clear(this.main).append(items.length ? h('div.grid', {}, items.map(i => h('button', { onclick: () => { this.scroll = this.main.scrollTop; this.at = i.id; this.draw(); } }, h('img', { src: thumb(i), alt: '', loading: 'lazy', onerror: (e: Event) => { const m = e.target as HTMLImageElement; if (i.image && !m.src.includes(i.image)) m.src = i.image; else m.style.visibility = 'hidden'; } }), h('b', {}, i.name), h('small', {}, i.dateLabel)))) : h('p.muted', {}, 'Nothing saved yet. Press F at any label to keep it here.')); this.main.scrollTop = this.scroll;
  }
  private item(a: Artifact, X: HTMLElement) {
    const all = this.host.items.slice().sort((p, q) => q.yearsAgo - p.yearsAgo), i = all.findIndex(q => q.id === a.id); const go = (d: number) => { this.at = all[(i + d + all.length) % all.length].id; this.draw(); }; this.host.save.read('artifact:' + a.id); const key = 'artifact:' + a.id; const fav = h('button.btn.quiet', { onclick: () => { const on = this.host.save.toggleFavourite(key); fav.replaceChildren(icon('star', on), on ? 'Saved' : 'Save as favourite'); } }, icon('star', this.host.save.isFavourite(key)), this.host.save.isFavourite(key) ? 'Saved' : 'Save as favourite');
    clear(this.head).append(h('button.row', { onclick: () => this.back(), style: { 'min-height': '44px', 'font-weight': 700 } }, icon('back'), 'All objects'), h('div.tabs', {}, h('button', { onclick: () => go(-1) }, 'Older'), h('button', { onclick: () => go(1) }, 'Younger')), X);
    const scale = a.shownSize && Math.abs(a.shownSize / a.size - 1) > 0.05 ? `Shown in the gallery at ${(a.shownSize / a.size).toLocaleString('en-GB', { maximumFractionDigits: 1 })} times its real size.` : '';
    clear(this.main).append(h('div.item', {}, this.viewer.el, h('div.info', {}, h('h3', {}, a.name), h('p.muted', {}, `${a.period}. ${a.dateLabel}`), h('p', {}, a.description), h('p', {}, a.context), a.evidenceNote ? h('p.muted', {}, a.evidenceNote) : null, h('div.row', { style: { 'margin-top': '18px' } }, fav), h('dl', {}, ([['Origin', a.origin], ['Material', a.material], ['Size', [a.dimensions, scale].filter(Boolean).join('. ')], ['Held by', a.holder + (a.accession ? `, ${a.accession}` : '')], ['Shown as', PROVENANCE[a.provenance]], ['Licence', a.licence]] as [string, string][]).filter(x => x[1]).flatMap(([t, d]) => [h('dt', {}, t), h('dd', {}, d)]), h('dt', {}, 'Record'), h('dd', {}, h('a', { href: a.sourceUrl, target: '_blank', rel: 'noopener' }, 'Museum catalogue entry')))))); this.viewer.show(a);
  }
}
