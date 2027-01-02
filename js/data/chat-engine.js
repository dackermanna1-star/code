// The part of Blip that decides what people say. No timing and no DOM in here: it turns "what you typed" into a
// list of steps, and messenger.js acts them out. The people themselves are plain text, in js/data/chat-<nick>.js.
//
// Persona script format (one block per header, one reply per line):
//   @hi, hey            replies for common topics (see chat-topics.js)
//   @/some regex/       replies for anything else they have opinions about; {1} {2} are the captures
//   @?key yes|no|you|/re/|(nothing)  >fact     what they say once you have answered question `key`
//   @!band              what they say when you tell them a fact about yourself (band, from, pet, job, age, name)
//   @arc 3 20h {cond}   step 3 of their own story, at least 20 hours after step 2. They start it, not you.
//   {arc>=2 night !know:band d>=8}   conditions on a header
//   line || line        two messages            line ?key     ends by asking question `key`
//   + line              only after the lines above it have been used up
//   [nudge] [brb:3] [back] [off] [block:6] [file:id] [wink:id] [status:away]     things they do
import { store } from '../core/store.js';
import { now, daysElapsed } from '../core/clock.js';
import { pick } from '../core/dom.js';
import { BASE } from './chat-people.js';
import { TOPICS, FACTS, YES, NO, YOU, ACK, STOP, CRISIS, LEWD } from './chat-topics.js';

const MIN = 6e4, HR = 36e5;
const ms = s => { const m = /^([\d.]+)([mhd])$/.exec(s); return m ? m[1] * { m: MIN, h: HR, d: 24 * HR }[m[2]] : 0; };

export function parse(src) {
  const R = { t: new Map(), rules: [], ans: new Map(), arcs: [], blocks: 0, lines: 0 };
  let B = null; const put = (map, k, b) => { (map.get(k) || map.set(k, []).get(k)).push(b); };
  for (let ln of src.split('\n')) {
    ln = ln.trim(); if (!ln || ln.startsWith('//')) continue;
    if (ln[0] !== '@') { const later = ln.startsWith('+ '); if (later) ln = ln.slice(2); let ask = null; ln = ln.replace(/\s\?([a-z]\w*)$/, (_, k) => (ask = k, '')); B.lines.push({ ms: ln.split(/\s*\|\|\s*/), ask, later, raw: ln }); R.lines++; continue; }
    let hd = ln.slice(1), cond = '', fact = '', x; R.blocks++;
    hd = hd.replace(/\s*\{([^}]*)\}\s*$/, (_, c) => (cond = c, '')); hd = hd.replace(/\s*>(\w+)\s*$/, (_, f) => (fact = f, ''));
    B = { id: '', cond, fact, lines: [] };
    if (hd[0] === '/') { B.re = new RegExp(hd.slice(1, hd.lastIndexOf('/'))); B.id = 'r' + R.rules.length; R.rules.push(B); }
    else if (hd[0] === '?') { x = /^\?(\w+)\s*(.*)$/.exec(hd); B.on = x[2].trim(); if (B.on[0] === '/') B.re = new RegExp(B.on.slice(1, -1)); B.id = hd + cond; put(R.ans, x[1], B); }
    else if ((x = /^arc (\d+)\s*(\S*)$/.exec(hd))) { B.n = +x[1]; B.gap = ms(x[2]); B.id = 'arc' + B.n + cond; R.arcs.push(B); }
    else { B.id = hd + cond; for (const k of hd.split(/\s*,\s*/)) put(R.t, k, B); }
  }
  return R;
}

/** What somebody says when their own script has nothing for it. */
function compile(def) { const R = parse(def.script), b = parse(BASE[def.minor ? 'kid' : 'adult']); for (const [k, v] of b.t) if (!R.t.has(k)) R.t.set(k, v); return R; }

/** lower-case, no apostrophes, common shorthand spelled out, so the patterns can stay simple */
export const norm = s => ' ' + String(s).toLowerCase().replace(/[’'`]/g, '').replace(/\b(u|ya|yu)\b/g, 'you').replace(/\bur\b/g, 'your').replace(/\br\b/g, 'are').replace(/\b(wat|wut|whut)\b/g, 'what').replace(/\b(pls|plz)\b/g, 'please').replace(/\b(thx|thnx|ty|tx)\b/g, 'thanks').replace(/\b(cuz|coz|bc)\b/g, 'because').replace(/\b(ppl)\b/g, 'people').replace(/\b(rn)\b/g, 'right now').replace(/\bwhat is\b/g, 'whats').replace(/\byou are\b/g, 'youre').replace(/\bi am\b/g, 'im').replace(/\b(fave|favourite)\b/g, 'favorite').replace(/\byour (?=(so|a|an|really|not|being|such|very|kinda|too|always|cute|hot|funny|cool|nice|weird|mean|dumb|stupid|annoying|lame|right|wrong|welcome|crazy|smart|sweet|awesome|kidding|lying|boring|ugly|real|fake|the)\b)/g, 'youre ').replace(/\s+/g, ' ').trim() + ' ';

const clean = s => s.replace(/^[\s,.]*(?:(?:um+|uh+|well|oh|hmm+|i guess|probably|prolly|maybe|mostly|i think|i like|i love|its|it is|im|from|in|definitely|def|my favorite is|i listen to|listening to|just|like|lately|honestly|lol|a lot of|lots of|the one and only|i am|called|named)\s+)+/i, '').replace(/[\s.!?~]*(?:\b(?:lol|haha+|i guess|probably|idk|right now|tbh|mostly|you)\b)?[\s.!?,~]*$/i, '').trim();
const noRepeat = new Set('hi hey how bye thanks lol ack mm huh yes no ok start ask open idle echo brb back leave emote nudge wink crisis sorry insult lewd caps gibberish spam link'.split(' '));
const NEG = /\b(not (so |very |really |too |that |doing )*(good|great|well|ok|okay|fine)|(?<!not )bad|terrible|awful|sad|tired|sick|rough|meh|could be better|crap(py)?|horrible|stressed|lonely|exhausted|worse|blah)\b/, POS = /\b(good|great|fine|ok|okay|well|alright|awesome|amazing|not bad|cant complain|decent|better|excellent|perfect|happy)\b/;
const LIKE = /^ (?:but |and |well |so |yeah )?i (?:really |also |just |kinda |still )*(?:like|love|hate|collect|miss|want|enjoy|play|made|make|bought|found|saw|build|drive|watch) (?:a |an |the |my |some )?(?!you|it |that|this|to |when|him|her|them)([a-z][a-z' -]{2,24}?)(?: lol| a lot| too| so much| today| yesterday| tho)?[.! ]*$/;
const MY = /^ (?:so |and |well |yeah |lol |ok |no |actually |haha )*my (mom|dad|mother|father|grandma|grandpa|brother|sister|friend|best friend|boss|cat|dog|teacher|roommate|wife|husband|son|daughter|neighbou?r|cousin|uncle|aunt|coworker|landlord|kids?|hamster|car|printer|phone|knee|back|internet|house|room) (?!is called|is named|name)(.{3,})/;

export class Brain {
  constructor(nick, def, me) { this.nick = nick; this.def = def; this.S = def._s || (def._s = compile(def)); this.me = me; this.key = 'blip.p.' + nick; this.st = store.get(this.key) || { u: {}, f: {}, arc: 0, arcT: 0, n: 0, rude: 0, last: 0, opens: 0 }; }
  save() { store.set(this.key, this.st); }
  get userName() { const n = this.st.f.name || (this.me().user || 'you'); return this.def.caps ? n.toUpperCase() : this.def.lower ? n.toLowerCase() : n; }
  ok(c) {
    if (!c) return true; const d = now(), H = d.getHours(), W = d.getDay(), st = this.st;
    return c.split(/\s+/).every(k => {
      let neg = false; if (k[0] === '!') { neg = true; k = k.slice(1); } let m, r;
      if ((m = /^(arc|d|n|h|rude)(>=|<=|<|>|=)(\d+)$/.exec(k))) { const a = { arc: st.arc, d: daysElapsed(), n: st.n, h: H, rude: st.rude }[m[1]], b = +m[3]; r = m[2] === '>=' ? a >= b : m[2] === '<=' ? a <= b : m[2] === '<' ? a < b : m[2] === '>' ? a > b : a === b; }
      else if (k.startsWith('know:')) r = !!st.f[k.slice(5)]; else if (k.startsWith('flag:')) r = !!(st.fl || {})[k.slice(5)];
      else r = { night: H < 5, late: H >= 22 || H < 5, morning: H >= 5 && H < 12, afternoon: H >= 12 && H < 17, evening: H >= 17, weekend: !W || W === 6, schoolday: W > 0 && W < 6, monday: W === 1, friday: W === 5, 'new': st.n < 8, old: st.n >= 30 }[k];
      return neg ? !r : !!r;
    });
  }
  fill(s, cap) {
    let bad = false; const f = this.st.f, d = now();
    const show = Math.round((new Date(2004, 10, 27) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    const o = s.replace(/\{(\w+)\}/g, (_, k) => {
      let v = /^\d$/.test(k) ? cap && cap[k] : k === 'name' ? this.userName : k === 'x' ? cap && cap.x : k === 'days' ? (show > 0 ? show : null) : k === 'left' ? (show + 3 > 1 ? show + 3 : null) : k === 'day' ? ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][d.getDay()] : k === 'time' ? `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}` : f[k];
      if (v == null || v === '') { bad = true; return ''; } v = String(v).trim(); return k === 'name' ? v : this.def.caps ? v.toUpperCase() : this.def.lower ? v.toLowerCase() : v;
    });
    return bad ? null : o;
  }
  /** Pick an unused line from the blocks. Returns {line, msgs, block} or null. */
  from(blocks, cap, { fresh, first } = {}) {
    const el = (blocks || []).filter(b => this.ok(b.cond)).sort((a, b) => (b.cond ? 1 : 0) - (a.cond ? 1 : 0)); if (!el.length) return null;
    const opts = b => b.lines.map((l, i) => ({ l, i, t: l.ms.map(m => this.fill(m, cap)) })).filter(x => x.t.every(t => t !== null));
    for (const b of el) {
      const used = this.st.u[b.id] || [], free = opts(b).filter(x => !used.includes(x.i)); if (!free.length) continue;
      const now_ = free.filter(x => !x.l.later), c = now_.length ? (first ? now_[0] : pick(now_)) : free[0];
      this.st.u[b.id] = [...used, c.i]; return { line: c.l, msgs: c.t, block: b };
    }
    if (fresh) return null;
    for (const b of el) { const a = opts(b), last = (this.st.u[b.id] || []).at(-1), g = a.filter(x => x.i !== last && !x.l.later), c = pick(g.length ? g : a); if (!c) continue; this.st.u[b.id] = [c.i]; return { line: c.l, msgs: c.t, block: b, again: true }; }
    return null;
  }
  topic(k, cap, o) { return this.from(this.S.t.get(k), cap, o); }
  has(k) { return (this.S.t.get(k) || []).some(b => this.ok(b.cond)); }
  /** A chosen reply → steps, remembering what was asked. */
  steps(r, key) {
    if (!r) return []; const out = [], st = this.st;
    for (const m of r.msgs) {
      let t = m; const acts = []; t = t.replace(/\[(\w+)(?::([^\]]+))?\]/g, (_, a, v) => (acts.push({ a, v }), '')).trim();
      if (t) out.push({ m: t }); for (const a of acts) { if (a.a === 'flag') { st.fl = { ...st.fl, [a.v]: 1 }; continue; } if (a.a === 'block') st.blk = Date.now() + a.v * HR; out.push(a); }
    }
    if (r.line.ask) { st.ask = r.line.ask; st.askT = Date.now(); st.askN = 0; } else if (key !== 'keep') st.ask = null;
    return out;
  }
  facts(raw, t) {
    let hit = null;
    for (const [k, re, bad] of FACTS) { const m = re.exec(t); if (!m) continue; let v = clean(m[1]); if (!v || v.length > 34 || (bad && bad.test(v))) continue; const i = raw.toLowerCase().indexOf(v); if (i >= 0) v = raw.slice(i, i + v.length); if (this.st.f[k] !== v) { this.st.f[k] = v; hit = hit || k; } }
    return hit;
  }
  noun(t) { const w = t.replace(/[^a-z\s-]/g, ' ').split(/\s+/).filter(x => x.length > 4 && !STOP.has(x) && !/(ing|ly|ed)$/.test(x)); return w.length ? w.sort((a, b) => b.length - a.length)[0] : null; }

  /** You said something. What do they do about it? */
  react(raw) {
    const st = this.st, D = this.def, t = norm(raw), since = Date.now() - st.last, bare = t.trim(); st.n++; st.last = Date.now();
    if (since > 2 * HR && st.rude) st.rude = Math.max(0, st.rude - Math.ceil(since / (2 * HR)));
    const same = bare === st.prev ? (st.same = (st.same || 0) + 1) : (st.same = 0); st.prev = bare;
    const done = (r, key, why) => { const s = this.steps(r, key); this.why = why || key; if (!r || !r.line.ask) this.follow(s, key); st.was = key; this.save(); return s; };
    let r;
    if (CRISIS.test(t)) { st.ask = null; const s = this.steps(this.topic('crisis')); this.save(); this.why = 'crisis'; s.unshift({ a: 'care' }); return s; }
    if (LEWD.test(t)) { const s = this.steps(this.topic('lewd')); if (!s.some(x => x.a === 'block')) { s.push({ a: 'block', v: D.minor ? 48 : 12 }); st.blk = Date.now() + (D.minor ? 48 : 12) * HR; } this.why = 'lewd'; this.save(); return s; }
    if (same >= 2 && (r = this.topic('spam'))) return done(r, 'spam');
    // an answer to something they asked?
    const A = st.ask && Date.now() - st.askT < 25 * MIN ? this.S.ans.get(st.ask) : null;
    const isQ = /\?\s*$/.test(t) || /^ (who|what|whats|where|when|why|how|do you|are you|can you|did you|have you|is |does |which|should|would you|will you)\b/.test(t);
    const fact = this.facts(raw, t);
    const meh = ACK.test(bare) && !YES.test(bare) && !NO.test(bare) && !/know|dunno|idk|guess|maybe|good|great|fine/.test(bare);
    if (A && !meh) {
      const key = st.ask, by = f => A.filter(f);
      const hitRe = by(b => b.re && b.re.test(t)); if (hitRe.length && (r = this.from(hitRe, hitRe[0].re.exec(t)))) { if (r.block.fact) this.keep(r.block.fact, raw); return done(r, 'ans', '?' + key); }
      if (!isQ && (NEG.test(t) || POS.test(t)) && (r = this.from(by(b => b.on === (NEG.test(t) ? 'bad' : 'good'))))) return done(r, 'ans', '?' + key + ' mood');
      if (YOU.test(bare) && ((r = this.from(by(b => b.on === 'you'))) || (r = this.topic(key)))) return done(r, 'keep', '?' + key + ' you');
      if (!isQ && YES.test(bare) && (r = this.from(by(b => b.on === 'yes')))) return done(r, 'ans', '?' + key + ' yes');
      if (!isQ && NO.test(bare) && (r = this.from(by(b => b.on === 'no')))) return done(r, 'ans', '?' + key + ' no');
      const strong = isQ || this.match(t, true);
      if (!strong || (fact && by(b => b.fact === fact).length)) {
        const any = by(b => !b.on); if (any.length) { if (any[0].fact && !fact) this.keep(any[0].fact, raw); r = this.from(any); if (r) return done(r, 'ans', '?' + key + ' *'); }
      }
      if (++st.askN > 2) st.ask = null;
    }
    if (YOU.test(bare) && st.was && st.was !== 'ans' && (r = this.topic(st.was))) return done(r, st.was);
    if (fact && (r = this.topic('!' + fact))) return done(r, '!' + fact);
    const m = this.match(t), mine = !isQ && MY.exec(t), heavy = m && ['loss', 'sad', 'happy', 'sick', 'insult', 'angry'].includes(m.k); if (mine && !heavy && Math.random() < .7 && (r = this.topic('my', mine, { fresh: true }))) return done(r, 'my');
    const lk = !isQ && (!m || typeof m.k !== 'string' || ['think', 'random', 'swear'].includes(m.k)) && LIKE.exec(t); if (lk && Math.random() < .75 && (r = this.topic('echo', { x: lk[1] }, { fresh: true }))) return done(r, 'like');
    if (m) {
      if (m.k === 'insult') { st.rude++; if (st.rude >= (D.patience || 4) && (r = this.topic('block'))) { const s = this.steps(r); if (!s.some(x => x.a === 'block')) { st.blk = Date.now() + 4 * HR; s.push({ a: 'block', v: 4 }); } this.save(); this.why = 'block'; return s; } }
      if (m.k === 'sorry') st.rude = Math.max(0, st.rude - 2);
      r = m.b ? this.from(m.b, m.cap) : this.topic(m.k, m.cap, { first: /\b(whos?|whats|who are|tell me about|heard of)\b/.test(t) });
      if (r && r.again && !noRepeat.has(m.k) && Math.random() < .6) { const q = this.topic('repeat'); if (q) r = q; }
      if (r) return done(r, m.k);
    }
    if (bare === '' || /^[^a-z0-9]+$/.test(bare)) return done(this.topic('emote') || this.topic('ack'), 'emote');
    if (/^[bcdfghjklqwrtzxvnmpsaeiou;, ]{6,}$/.test(bare) && /[bcdfghjklmnpqrstvwxz]{5}/.test(bare) && (r = this.topic('gibberish'))) return done(r, 'gibberish');
    if (raw.length > 240 && (r = this.topic('long'))) return done(r, 'long');
    if (/https?:|www\./.test(t) && (r = this.topic('link'))) return done(r, 'link');
    if (ACK.test(bare)) { r = (Math.random() < .55 && this.topic('start', null, { fresh: true })) || (Math.random() < .6 && this.askLine()) || this.topic('ack'); return done(r, 'ack'); }
    if (raw.length > 9 && raw === raw.toUpperCase() && /[A-Z]{5}/.test(raw) && Math.random() < .5 && (r = this.topic('caps'))) return done(r, 'caps');
    if (isQ) return done(this.topic('huh'), 'huh');
    // nothing matched. people do not say "I don't understand", they say "lasagna?" or change the subject.
    const x = this.noun(t), roll = Math.random();
    if (x && roll < .42 && (r = this.topic('echo', { x }, { fresh: true }))) return done(r, 'echo');
    if (roll > .72 && (r = this.topic('start', null, { fresh: true }))) { const a = this.topic('mm'); const s = [...this.steps(a), ...this.steps(r)]; st.was = 'start'; this.why = 'mm+start'; this.save(); return s; }
    return done(this.topic('mm'), 'mm');
  }
  keep(fact, raw) { const v = clean(raw.split(/[.!?\n]/)[0]); if (v && v.length < 34 && v.split(' ').length < 6) this.st.f[fact] = v; }
  match(t, strongOnly) {
    for (const b of this.S.rules) { const m = b.re.exec(t); if (m && this.ok(b.cond)) return { k: b.id, b: [b], cap: m }; }
    for (const [k, re, weak] of TOPICS) { if (strongOnly && weak) continue; if (k === 'good' && !['how', 'hi', 'open'].includes(this.st.was)) continue; const m = re.exec(t); if (m && this.has(k)) return { k, cap: m }; }
    return null;
  }
  askLine() { return this.topic('ask', null, { fresh: true }); }
  /** They ask as well as answer. Sometimes, once the reply is out, they think of something. */
  follow(s, key) {
    const st = this.st; if (/^(bye|insult|lewd|spam|block|flirt|meet|address|sad|loss|sorry|lonely|scared|pic)$/.test(key || '') || s.some(x => x.a === 'off' || x.a === 'brb')) return;
    st.turn = (st.turn || 0) + 1; if (st.turn < 2 || Math.random() > (this.def.curious || .45)) return;
    const q = this.askLine() || (Math.random() < .4 && this.topic('start', null, { fresh: true })); if (!q) return; st.turn = 0; s.push({ wait: 1 }, ...this.steps(q));
  }
  /** They message you first: their own story if the next bit is due, otherwise whatever is on their mind. */
  /** Some moments only happen on the day. If you were away for it, you missed it, and the story moves on. */
  catchUp() { const st = this.st, d = daysElapsed(); for (let i = 0; i < 12; i++) { const a = this.S.arcs.filter(b => b.n === st.arc + 1); if (!a.length || !a.every(b => { const m = /\bd(<|=)(\d+)/.exec(b.cond); return m && (m[1] === '<' ? d >= +m[2] : d > +m[2]); })) return; st.arc++; } }
  opener() {
    this.catchUp(); const st = this.st; let r = null, a = this.S.arcs.filter(b => b.n === st.arc + 1 && this.ok(b.cond));
    if (st.fg && (r = this.topic('forgive', null, { fresh: true }))) st.fg = 0;
    else if (a.length && Date.now() - st.arcT >= Math.max(...a.map(b => b.gap))) { r = this.from(a); st.arc++; st.arcT = Date.now(); }
    else r = this.topic('open', null, { fresh: true });
    if (!r) { this.save(); return null; } st.opens++; st.was = 'open'; const s = this.steps(r); this.save(); return s;
  }
  get arcDue() { this.catchUp(); const st = this.st, a = this.S.arcs.filter(b => b.n === st.arc + 1 && this.ok(b.cond)); return a.length > 0 && Date.now() - st.arcT >= Math.max(...a.map(b => b.gap)); }
  one(k, cap) { const r = this.topic(k, cap); const s = this.steps(r, 'keep'); this.save(); return s; }
}

/** A plausible slip of the fingers. Returns [typo, correction|null]. */
export function typo(s, p, fix) {
  if (Math.random() > p) return [s, null]; const w = s.split(' ').map((x, i) => [x, i]).filter(([x]) => /^[a-z]{4,9}$/i.test(x)); if (!w.length) return [s, null];
  const [x, i] = pick(w), j = 1 + Math.floor(Math.random() * (x.length - 2)), k = Math.random();
  const y = k < .6 ? x.slice(0, j) + x[j + 1] + x[j] + x.slice(j + 2) : k < .8 ? x.slice(0, j) + x.slice(j + 1) : x.slice(0, j) + x[j] + x.slice(j); if (y === x) return [s, null];
  const a = s.split(' '); a[i] = y; return [a.join(' '), Math.random() < fix ? x : null];
}
