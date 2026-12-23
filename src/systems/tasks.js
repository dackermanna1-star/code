// The checklist. Tasks can count; finished ones stay crossed out in the journal.
import { bus } from '../core/events.js';
export class Tasks {
  constructor(g) { this.g = g; this.list = []; }
  get(id) { return this.list.find(t => t.id === id); }
  add(id, text, o = {}) { const old = this.get(id); if (old) { if (!old.done) return old; this.list = this.list.filter(t => t !== old); } const t = { id, text, n: 0, total: o.total || 0, done: false, urgent: !!o.urgent, note: o.note || '' }; this.list.push(t); if (!o.silent) { this.g.ui.note(text, 'New task'); this.g.audio.play('page', { gain: .2 }); } bus.emit('tasks'); return t; }
  open(id) { const t = this.get(id); return !!t && !t.done; }
  progress(id, n = 1) { const t = this.get(id); if (!t || t.done) return; t.n = Math.min(t.total || 1, t.n + n); if (t.n >= (t.total || 1)) return this.done(id); bus.emit('tasks'); }
  done(id) { const t = this.get(id); if (!t || t.done) return false; t.done = true; if (t.total) t.n = t.total; this.g.stats.tasks++; this.g.ui.note(t.text, 'Done'); this.g.audio.play('stamp', { gain: .3 }); bus.emit('tasks'); bus.emit('task:' + id); return true; }
  cancel(id) { this.list = this.list.filter(t => t.id !== id || t.done); bus.emit('tasks'); }
  get pending() { return this.list.filter(t => !t.done); }
  save() { return this.list.map(t => ({ ...t })); }
  load(l) { this.list = (l || []).map(t => ({ ...t })); bus.emit('tasks'); }
}
