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
  return { system: `${BIBLE}\n\n${FORMAT}`, user: `The guest's name is ${name}.\n\n<evening>\n${transcript}\n</evening>\n\n<state>\n${brief}\n${scene}\n</state>\n\n<now>\n${now}\n</now>\n\nWrite what happens next, as newline-delimited JSON only. When ${name} has just said or done something, the first spoken line reacts to exactly that: it takes up the content, or one of the words, so that ${name} can tell they were heard. A question is answered, lied about or visibly dodged, never passed over. Something unexpected or off the subject is met head on, in character, before anyone goes back to their own business.` };
}
const GONE = /^(?:not_granted|sampling_disabled|not_declared|capability_disabled|capability_removed|session_expired|no_credentials)$/;   // true for the rest of this visit; anything else is worth another try next time the guest speaks
export class Brain {
  constructor() { this.kind = null; this.fails = 0; this.calls = 0; this.off = this.last = this.joining = null; this.ready = false; this.rest = 0; }
  get on() { return !!this.kind && !this.off; }
  get live() { return this.on && this.rest <= Date.now(); }
  get refused() { return GONE.test(this.off || ''); }
  /** One small real question. It brings up the permission dialog while the mouse is still free, and proves that answers come back. Never timed out: somebody may be reading the dialog. */
  connect() {
    if (this.kind !== 'claude' || this.ready && this.on) return Promise.resolve(this.on ? 'ok' : 'none');
    return this.joining ||= (async () => { let c = 'ok'; try { await this.sample('Reply with one word: ready', { modelTier: 'quick' }); } catch (e) { c = e?.code || 'error'; if (c === 'empty_completion') c = 'ok'; } this.joining = null; this.ready = c === 'ok'; this.last = this.ready ? null : c; if (GONE.test(c)) this.off = c; else if (this.refused || this.off === 'unavailable') this.off = null; if (this.ready) { this.fails = 0; this.rest = 0; } return c; })();
  }
  useClaude(sample) { this.sample = sample; this.kind = 'claude'; } useServer(info) { this.kind = 'server'; this.info = info; }
  abort() { this.ctl?.abort(); this.ctl = null; }
  /** Streams one response. Resolves to 'ok', 'cut' or an error code. */
  async think(p, onObj) {
    this.abort(); const ctl = this.ctl = new AbortController(); let live = true; const L = new Lines(o => { if (live && this.ctl === ctl) onObj(o); }); this.calls++; try {
      if (this.kind === 'claude') { let seen = 0; const r = await this.sample([{ role: 'user', content: `${p.system}\n\n---\n\n${p.user}` }], { effort: 'low', cache: false, signal: ctl.signal, onText: ({ text, delta }) => { const d = delta ?? text.slice(seen); seen += d.length; L.add(d); } }); const full = typeof r === 'string' ? r : r?.text ?? ''; if (full.length > seen) L.add(full.slice(seen)); }
      else { const r = await fetch('api/mind', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p), signal: ctl.signal }); if (!r.ok) { const e = await r.json().catch(() => ({})); throw { code: e.code || 'http_' + r.status }; } const rd = r.body.getReader(), dec = new TextDecoder(); for (;;) { const { done, value } = await rd.read(); if (done) break; L.add(dec.decode(value, { stream: true })); } }
      if (this.ctl !== ctl) return 'cut'; L.end(); live = false; if (!L.n) { this.fails++; this.last = 'empty'; return 'empty'; } this.fails = 0; this.last = null; this.ready = true; return 'ok';
    } catch (e) { if (ctl.signal.aborted || this.ctl !== ctl) return 'cut'; L.end(); live = false; const c = e?.code || e?.name || 'error'; this.fails++; this.last = c; if (GONE.test(c)) this.off = c; if (/rate_limited|http_429/.test(c)) { this.last = e?.reason === 'usage_limit' ? 'usage_limit' : c; this.rest = Date.now() + (e?.reason === 'usage_limit' ? 600000 : 45000); } else if (this.fails >= 3) this.rest = Date.now() + 30000; return L.n ? 'ok' : c; } finally { if (this.ctl === ctl) this.ctl = null; }
  }
}
/** What to tell the player when Claude is not the one answering. */
export function why(code) {
  if (code === 'not_granted') return 'Claude wasn’t allowed to answer this time. Reload the page and choose Allow to be answered for real.';
  if (/sampling_disabled|capability|not_declared/.test(code)) return 'Claude is switched off for this account, so they’re on their written script.';
  if (code === 'session_expired') return 'Your Claude sign-in has run out. Sign in again and reload to be answered for real.';
  if (code === 'usage_limit') return 'You’ve reached your Claude usage limit, so they’re on their written script for now.';
  if (/rate_limited|http_429/.test(code)) return 'Claude needs a minute’s rest. They’re on their written script until then.';
  if (code === 'no_credentials') return 'The local server has no Claude sign-in, so they’re on their written script.';
  if (code === 'refused') return 'Claude wouldn’t take that one up, so the reply came from the written script.';
  return 'Claude didn’t answer that time, so the reply came from the written script.';
}
