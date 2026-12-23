// Speaking: voice, lips, subtitles and answers. References look like "kyle/v1.greet".
import { LINES, CAST } from '../data/dialogue.js';
export class Talk {
  constructor(g) { this.g = g; this.now = null; }
  /** o: { c: Character, mode: 'phone'|'radio', pos, gap, only: index, name } */
  async say(ref, o = {}) {
    const g = this.g, [who, r] = ref.split('/'), [scene, beat] = r.split('.'), lines = LINES[who]?.[scene]?.[beat]; if (!lines) throw new Error('no line ' + ref); const c = o.c;
    for (let i = 0; i < lines.length; i++) { if (o.only !== undefined && i !== o.only) continue; const h = g.audio.say(`${ref}.${i}`, { pos: c ? () => c.headPos() : o.pos, mode: o.mode, gain: o.gain, rate: o.rate, clear: o.clear }); if (o.sub !== false) g.ui.subtitle(o.name ?? CAST[who].name, h.text, h.dur + .45); if (c) { c.talking = true; c.voice = h; } this.now = h; try { await g.co.wait(h.dur + .08); } finally { if (c) { c.talking = false; c.voice = null; } if (this.now === h) this.now = null; h.end(); } await g.co.wait(o.gap ?? .28); }
  }
  /** offer replies; `map` is { id: 'what Daniel says' } */
  ask(map, o) { return this.g.ui.choose(Object.entries(map).map(([id, t]) => ({ id, t })), o); }
}
