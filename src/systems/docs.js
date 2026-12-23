// Papers you can read, and the evidence they add up to.
import { DOCS } from '../data/documents.js';
import { bus } from '../core/events.js';
import { el } from '../ui/ui.js';
export class Docs {
  constructor(g) { this.g = g; this.read = new Set(); g.evidence = new Set(); }
  find(id) { const g = this.g, d = DOCS[id], first = !this.read.has(id); if (id === 'nametag') g.inv.give('nametag', 'Old name tag', 'RAYMOND', { silent: true, doc: 'nametag' }); this.read.add(id); if (d.evidence && !g.evidence.has(id)) { g.evidence.add(id); bus.emit('evidence', id); } this.open(id, first); }
  open(id, first) { const g = this.g, d = DOCS[id]; if (!d.evidence && id !== 'list' && id !== 'back' && id !== 'nametag') this.read.add(id); const w = el('div'), p = el('div', 'paper ' + d.kind); p.innerHTML = d.html; w.append(p); if (d.note) w.append(el('p', 'docnote', d.note)); w.append(el('p', 'closehint', d.evidence && first ? `Kept in your journal. ${g.evidence.size} of 8 papers found.` : 'Click, E or Esc to put it down')); g.audio.play('page', { gain: .5 }); const m = g.ui.open('doc', w, { key: k => { if (k === 'KeyE' || k === 'Space' || k === 'Enter') { g.ui.close(); return true; } }, onClose: () => { g.audio.play('page', { gain: .3, rate: 1.2 }); bus.emit('docclosed', id); } }); m.onclick = () => g.ui.close(); }
}
