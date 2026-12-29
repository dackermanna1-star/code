// Asks Claude to write the next few moments, and hands each line over as soon as it is complete.
import { BIBLE, FORMAT } from './story.js';
export class Lines {   // newline-delimited JSON out of a stream, tolerant of fences and stray text
  constructor(f) { this.b = ''; this.f = f; this.n = 0; } add(s) { this.b += s; let i; while ((i = this.b.indexOf('\n')) >= 0) { this.one(this.b.slice(0, i)); this.b = this.b.slice(i + 1); } }
  one(s) { s = s.trim().replace(/^```\w*|```$/g, '').replace(/,$/, '').trim(); if (!s.startsWith('{')) return; try { const o = JSON.parse(s); this.n++; this.f(o); } catch { /* an incomplete or malformed line is simply not performed */ } } end() { if (this.b) this.one(this.b); this.b = ''; }
}
const TONE = new Set(['warm', 'bright', 'amused', 'dry', 'flat', 'tired', 'nervous', 'soft', 'hurt', 'bitter', 'cold', 'sharp', 'angry', 'pleading', 'tender']);
const DO = /^(?:sip|pour(?::(?:player|adrian|lauren))?|put_down|stand|sit(?::(?:sofa|armchair|lounge|table|stool))?|go:(?:window|kitchen|island|stove|sink|fridge|bookcase|print|record|tv|living|hall|little_room|door|mirror|suitcase|player|partner|counter|table)|step_back|touch|turn_away|record:(?:play|stop)|take_letter|crossed|hug|neck|brow|mouth|hip|clasp|chest|laugh|sigh|scoff|shrug|nod|shake|bedroom|leave|show_out)$/;
/** Accept only what the stage can perform. */
export function clean(o) {
  const who = String(o.who || '').toLowerCase(); if (who !== 'adrian' && who !== 'lauren') return null; const say = typeof o.say === 'string' ? o.say.replace(/\*[^*]*\*/g, '').replace(/\s+/g, ' ').trim().slice(0, 420) : ''; let to = String(o.to || 'player').toLowerCase(); if (!['player', 'adrian', 'lauren', 'self'].includes(to)) to = 'player'; if (to === who) to = 'self'; const acts = String(o.do || '').split(',').map(s => s.trim()).filter(s => DO.test(s)).slice(0, 2); if (!say && !acts.length) return null; const gap = Number.isFinite(+o.gap) && o.gap !== null && o.gap !== '' ? Math.min(2.5, Math.max(0, +o.gap)) : undefined; return { who, say, to, tone: TONE.has(o.tone) ? o.tone : 'flat', do: acts.join(',') || undefined, gap, cut: o.cut === true };
}
export function prompt({ name, transcript, brief, scene, now }) {
  return { system: `${BIBLE}\n\n${FORMAT}`, user: `The guest's name is ${name}.\n\n<evening>\n${transcript}\n</evening>\n\n<state>\n${brief}\n${scene}\n</state>\n\n<now>\n${now}\n</now>\n\nWrite what happens next, as newline-delimited JSON only.` };
}
export class Brain {
  constructor() { this.kind = null; this.fails = 0; this.calls = 0; }
  get on() { return !!this.kind && !this.off; }
  useClaude(sample) { this.sample = sample; this.kind = 'claude'; } useServer(info) { this.kind = 'server'; this.info = info; }
  abort() { this.ctl?.abort(); this.ctl = null; }
  /** Streams one response. Resolves to 'ok', 'cut' or an error code. */
  async think(p, onObj) {
    this.abort(); const ctl = this.ctl = new AbortController(); let live = true; const L = new Lines(o => { if (live && this.ctl === ctl) onObj(o); }); this.calls++; try {
      if (this.kind === 'claude') { let seen = 0; const r = await this.sample([{ role: 'user', content: `${p.system}\n\n---\n\n${p.user}` }], { effort: 'low', cache: false, signal: ctl.signal, onText: ({ text, delta }) => { const d = delta ?? text.slice(seen); seen += d.length; L.add(d); } }); const full = typeof r === 'string' ? r : r?.text ?? ''; if (full.length > seen) L.add(full.slice(seen)); }
      else { const r = await fetch('api/mind', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p), signal: ctl.signal }); if (!r.ok) { const e = await r.json().catch(() => ({})); throw { code: e.code || 'http_' + r.status }; } const rd = r.body.getReader(), dec = new TextDecoder(); for (;;) { const { done, value } = await rd.read(); if (done) break; L.add(dec.decode(value, { stream: true })); } }
      if (this.ctl !== ctl) return 'cut'; L.end(); live = false; if (!L.n) { this.fails++; return 'empty'; } this.fails = 0; return 'ok';
    } catch (e) { if (ctl.signal.aborted || this.ctl !== ctl) return 'cut'; L.end(); live = false; const c = e?.code || e?.name || 'error'; this.fails++; if (/not_granted|sampling_disabled|not_declared|no_credentials/.test(c)) this.off = c; if (this.fails >= 3) this.off ||= 'unavailable'; if (/rate_limited|http_429/.test(c)) this.rest = Date.now() + 45000; return L.n ? 'ok' : c; } finally { if (this.ctl === ctl) this.ctl = null; }
  }
}
