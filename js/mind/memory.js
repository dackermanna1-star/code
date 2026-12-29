// Everything said and done tonight, with a sense of what mattered.
export class Memory {
  constructor() { this.events = []; this.said = new Set(); this.flags = {}; this.turns = 0; }
  add(kind, who, text, x = {}) { const e = { i: this.events.length, t: this.now?.() ?? 0, kind, who, text, w: x.w ?? .2, ...x }; this.events.push(e); if (kind === 'say' && who !== 'player') this.said.add(norm(text)); return e; }
  heard(text) { return this.said.has(norm(text)); }
  recent(n = 40) { return this.events.slice(-n); }
  /** The guest's most quotable lines. */
  quotes(n = 6) { return this.events.filter(e => e.who === 'player' && e.kind === 'say' && e.text.length > 8 && e.text.length < 160).sort((a, b) => b.w - a.w).slice(0, n); }
  salient(n = 10, before = Infinity) { return this.events.filter(e => e.i < before && e.w >= .5).sort((a, b) => b.w - a.w || b.i - a.i).slice(0, n).sort((a, b) => a.i - b.i); }
  line(e, name) { const who = e.who === 'player' ? name : e.who === 'adrian' ? 'Adrian' : e.who === 'lauren' ? 'Lauren' : ''; if (e.kind === 'say') return `${who}${e.to && e.to !== 'player' && e.who !== 'player' ? ` (to ${e.to === 'self' ? 'themselves' : e.to[0].toUpperCase() + e.to.slice(1)})` : e.who === 'player' && e.to ? ` (looking at ${e.to})` : ''}: ${e.text}${e.cutoff ? ' [cut off]' : ''}`; return `[${e.text}]`; }
  transcript(name, n = 60) { const r = this.recent(n), s = this.salient(12, r[0]?.i ?? 0); return (s.length ? 'Earlier tonight, what stuck:\n' + s.map(e => this.line(e, name)).join('\n') + '\n\n' : '') + 'The conversation so far:\n' + (r.map(e => this.line(e, name)).join('\n') || '(nothing yet)'); }
}
const norm = s => s.toLowerCase().replace(/[^a-z ]/g, '').trim();
