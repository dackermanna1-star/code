// Natural language understanding.
//
// Player text -> { acts, topics, question, sentiment, ... }.
// Three layers, strongest first:
//   1. Hand-written phrase patterns, run on normalised, spell-corrected text.
//   2. Topic lexicon with synonyms.
//   3. Word-vector nearest-exemplar fallback, for phrasings nobody planned for.
// An "act" is what the player is DOING by saying it (comforting, blaming,
// revealing a secret), not what the sentence literally means.

import { TOPICS, PATTERNS, EXEMPLARS, SLANG, VOCAB_EXTRA } from './lexicon.js';

const CONTRACTIONS = [
  [/\bcan'?t\b/g, 'can not'], [/\bwon'?t\b/g, 'will not'], [/\bain'?t\b/g, 'is not'],
  [/\bshan'?t\b/g, 'shall not'], [/\bcannot\b/g, 'can not'],
  [/\b(do|does|did|is|are|was|were|have|has|had|would|could|should|must|need)n'?t\b/g, '$1 not'],
  [/\blet'?s\b/g, 'let us'], [/\bi'?m\b/g, 'i am'], [/\bi'm\b/g, 'i am'],
  [/\b(you|we|they)'re\b/g, '$1 are'],
  [/\b(i|you|we|they)'ve\b/g, '$1 have'], [/\b(i|you|we|they|he|she|it)'ll\b/g, '$1 will'],
  [/\b(i|you|we|they|he|she|it)'d\b/g, '$1 would'],
  [/\b(he|she|it|that|there|what|who|how|where|why|here)'s\b/g, '$1 is'],
  [/\b(that|what|who|where)s\b/g, '$1 is'],
  [/\b(nell|dez|desmond|mother|mum|ottoline)'s (a|an|the|not|been|lying|lied|sold|writing|wrong|right|scared|afraid|tired|sad|upset|angry|gone|keeping|hiding|just|only|so|very|your)\b/g, '$1 is $2'],
  [/\byoure\b/g, 'you are'], [/\btheyre\b/g, 'they are'], [/\bive\b/g, 'i have'],
];

const NEGATORS = new Set(['not', 'never', 'no', 'nothing', 'hardly', 'without', 'nor', 'neither']);

function editDistance(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i), prev2 = null;
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v; if (v < best) best = v;
    }
    if (best > max) return max + 1;
    prev2 = prev; prev = cur;
  }
  return prev[b.length];
}

// Expand a pattern such as "(you|u) sold {station}" into a RegExp.
// {topic} expands to that topic's synonyms, "_" is up to four filler words.
function compile(p, topicAlt) {
  let s = p
    .replace(/\{(\w+)\}/g, (_, t) => { if (!topicAlt[t]) throw new Error(`Pattern uses unknown set {${t}}: ${p}`); return `(?:${topicAlt[t]})`; })
    .replace(/ _ /g, ' (?:\\w+ ){0,4}?')
    .replace(/^_ /, '(?:\\w+ ){0,4}?')
    .replace(/ _$/, '');
  const start = s.startsWith('^') ? '' : '(?:^|\\b)';
  const end = s.endsWith('$') ? '' : '(?:\\b|$)';
  return new RegExp(start + s + end);
}

export class NLU {
  constructor(vectors = null) {
    this.vec = vectors; // { index: Map(word -> row), data: Int8Array, dim, freq }
    const alt = {};
    for (const [t, d] of Object.entries(TOPICS)) alt[t] = d.words.slice().sort((a, b) => b.length - a.length).join('|');
    Object.assign(alt, {
      nell: 'nell|nel|nelly|your sister|the sister|her|she', dez: 'dez|des|desmond|dezzy|your brother|the brother|him|he',
      adjbad: 'awful|terrible|horrible|stupid|idiot|idiots|selfish|pathetic|liar|liars|coward|cowards|useless|annoying|boring|mean|cruel|fool|fools|foolish|rude|ridiculous|disgusting|worst|jerk|dumb|crazy|insane|ugly|loser|losers|old|rubbish|hopeless|childish|weak|toxic|fake|phony|fraud|frauds|nasty|bitter|bully|snob|moron|control freak|controlling|manipulative|monster|monsters',
      adjgood: 'great|good|brilliant|wonderful|lovely|amazing|kind|beautiful|talented|funny|clever|smart|fantastic|nice|sweet|special|brave|gorgeous|the best|excellent|incredible|perfect|strong|honest|generous|decent|charming|legend|legends|awesome|handsome|pretty|cute|hilarious',
    });
    this.rules = PATTERNS.map(r => ({ ...r, re: r.p.map(p => compile(p, alt)) }));
    this.topicRe = Object.entries(TOPICS).map(([id, d]) => ({ id, re: new RegExp(`\\b(?:${alt[id]})\\b`), weight: d.weight || 1 }));
    this.vocab = new Set(VOCAB_EXTRA);
    const add = s => s.toLowerCase().split(/[^a-z]+/).forEach(w => w.length > 1 && this.vocab.add(w));
    Object.values(TOPICS).forEach(d => d.words.forEach(add));
    PATTERNS.forEach(r => r.p.forEach(p => add(p.replace(/\{\w+\}/g, ' ').replace(/\\\w/g, ' '))));
    Object.values(alt).forEach(add);
    Object.values(EXEMPLARS).forEach(l => l.forEach(add));
    this.byLen = {};
    for (const w of this.vocab) (this.byLen[w.length] ||= []).push(w);
    if (this.vec) this.#embedExemplars();
  }

  known(w) { return this.vocab.has(w) || (this.vec && this.vec.index.has(w)); }

  correct(w) {
    if (w.length < 4 || this.known(w) || /\d/.test(w)) return w;
    const squeezed = w.replace(/(.)\1{2,}/g, '$1$1');
    if (this.known(squeezed)) return squeezed;
    const single = w.replace(/(.)\1+/g, '$1');
    if (this.known(single)) return single;
    const max = w.length >= 7 ? 2 : 1;
    let best = null, bd = max + 1;
    for (let l = w.length - max; l <= w.length + max; l++) for (const c of this.byLen[l] || []) {
      if (c[0] !== w[0] && w.length < 6) continue;
      const d = editDistance(w, c, max);
      if (d < bd) { bd = d; best = c; if (d === 1 && c[0] === w[0]) break; }
    }
    return best || w;
  }

  normalise(raw) {
    let s = ` ${raw.toLowerCase()} `.replace(/[’‘`´]/g, "'").replace(/[“”"]/g, ' ').replace(/[—–]/g, ' ');
    for (const [re, to] of CONTRACTIONS) s = s.replace(re, to);
    s = s.replace(/[^a-z0-9'?!.\s]/g, ' ').replace(/[.!?]+/g, m => ` ${m[0]} `).replace(/'/g, '');
    const toks = s.split(/\s+/).filter(Boolean).flatMap(t => {
      if (/^[.!?]$/.test(t)) return [];
      if (SLANG[t]) return SLANG[t].split(' ');
      return [this.correct(t)];
    });
    return toks.join(' ');
  }

  parse(raw, ctx = {}) {
    const text = raw.trim();
    const norm = this.normalise(text);
    const tokens = norm.split(' ').filter(Boolean);
    const out = {
      raw: text, norm, tokens, acts: [], topics: [],
      question: /\?/.test(text) || /^(who|what|why|when|where|how|which|do|does|did|is|are|was|were|can|could|will|would|should|have|has)\b/.test(norm),
      shout: text.length > 5 && text === text.toUpperCase() && /[A-Z]{3}/.test(text),
    };
    if (!tokens.length) { out.empty = true; out.acts.push({ act: /^\?+$/.test(text) ? 'confused' : 'silence', conf: 1 }); return out; }

    for (const t of this.topicRe) if (t.re.test(norm)) out.topics.push(t.id);

    for (const r of this.rules) {
      for (const re of r.re) {
        const m = re.exec(norm); if (!m) continue;
        if (r.unless && r.unless.some(u => norm.includes(u))) break;
        const before = norm.slice(0, m.index).trim().split(' ').slice(-3);
        const negated = !r.negOk && before.some(w => NEGATORS.has(w));
        let act = r.act;
        const inner = r.neg && /\bnot (?!aged|changed|only)/.test(m[0]) && !/have not (aged|changed)/.test(m[0]);
        if (negated || inner) { if (!r.neg) break; act = r.neg; }
        const span = m[0].trim().split(' ').length;
        out.acts.push({
          act, target: this.#target(r, m, norm, ctx), topic: r.topic, reason: r.reason,
          conf: Math.min(1, (r.conf ?? 0.7) + Math.min(0.2, span * 0.03)), pattern: true,
        });
        break;
      }
    }

    if (this.vec) this.#semantic(out, ctx);

    // Merge duplicates, keep the best of each.
    const best = new Map();
    for (const a of out.acts) {
      const k = `${a.act}:${a.target || ''}:${a.topic || ''}`;
      if (!best.has(k) || best.get(k).conf < a.conf) best.set(k, a);
    }
    out.acts = [...best.values()].sort((a, b) => b.conf - a.conf);
    this.#disambiguate(out, ctx);

    const unknown = tokens.filter(t => t.length > 2 && !this.known(t)).length;
    out.nonsense = !out.acts.length && !out.topics.length && tokens.length > 0 && unknown / tokens.length > 0.5;
    if (out.nonsense) out.acts.push({ act: 'nonsense', conf: 0.8 });
    const s = a => out.acts.some(x => x.act === a);
    out.sentiment = (s('praise') || s('comfort') || s('miss') || s('thanks') ? 1 : 0) - (s('insult') || s('blame') || s('threat') || s('quiet') ? 1 : 0);
    return out;
  }

  // Who is "you", "she", "he"? Uses the pattern, then the sentence, then who
  // the player was facing or who spoke last.
  #target(rule, m, norm, ctx) {
    if (rule.target && rule.target !== 'auto') return rule.target;
    if (rule.target !== 'auto') return undefined;
    const hit = m[0];
    const look = s => {
      const n = /\b(nell|nelly|she|her|your sister|both of you nell)\b/.test(s), d = /\b(dez|desmond|dezzy|he|him|his|your brother)\b/.test(s);
      if (/\b(both|you two|you guys|each other|the pair of you|you all|yall|everyone)\b/.test(s) || (n && d)) return 'both';
      return n ? 'nell' : d ? 'dez' : null;
    };
    const near = look(hit); if (near) return near;
    if (/\b(you|your|u)\b/.test(hit) || !/\b(you|your)\b/.test(norm)) {
      // "Nell, you're wonderful": a leading or trailing name is a vocative.
      const v = /^(?:(?:oh|hey|look|listen|please|no|yes|come on) )?(nell|dez|desmond)\b/.exec(norm) || /\b(nell|dez|desmond)$/.exec(norm);
      if (v) return v[1] === 'nell' ? 'nell' : 'dez';
      return look(norm) || ctx.addressee || 'both';
    }
    return look(norm) || ctx.addressee || 'both';
  }

  #disambiguate(out) {
    const has = a => out.acts.find(x => x.act === a);
    const drop = a => { out.acts = out.acts.filter(x => x.act !== a); };
    if (has('sorry')) { if (has('sorry').conf > 0.6) drop('no'); }
    if (has('reveal') || has('truth')) { drop('blame'); }
    if (has('comfort')) { const i = has('insult'); if (i && i.conf <= has('comfort').conf) drop('insult'); }
    if (has('praise') && has('insult')) { if (has('praise').conf >= has('insult').conf) drop('insult'); else drop('praise'); }
    if (out.tokens.length > 4) { const y = has('yes'), n = has('no'); if (y) y.conf -= 0.25; if (n) n.conf -= 0.25; }
    if (/^(but |and |so )?why\b/.test(out.norm)) { const w = has('why'); if (w) w.conf = 0.95; }
    if (has('threat') || has('lewd')) { drop('flirt'); drop('praise'); }
    out.acts.sort((a, b) => b.conf - a.conf);
  }

  // ---- word vectors ----
  embed(tokens) {
    const { index, data, dim, freq } = this.vec, v = new Float32Array(dim); let n = 0;
    for (const t of tokens) {
      const i = index.get(t); if (i === undefined) continue;
      const w = 0.004 / (0.004 + freq(i));
      for (let k = 0; k < dim; k++) v[k] += w * data[i * dim + k];
      n += w;
    }
    if (n < 0.25) return null;
    let l = 0; for (const x of v) l += x * x; l = Math.sqrt(l) || 1;
    for (let k = 0; k < dim; k++) v[k] /= l;
    return v;
  }

  #embedExemplars() {
    this.ex = [];
    for (const [k, list] of Object.entries(EXEMPLARS)) for (const s of list) {
      const v = this.embed(this.normalise(s).split(' ')); if (v) this.ex.push({ k, v, s });
    }
    // Remove the common direction, so everyday chatter does not match everything.
    const dim = this.vec.dim, mean = new Float32Array(dim);
    for (const e of this.ex) for (let k = 0; k < dim; k++) mean[k] += e.v[k] / this.ex.length;
    this.mean = mean; for (const e of this.ex) this.#centre(e.v);
  }

  #centre(v) {
    let l = 0; for (let k = 0; k < v.length; k++) { v[k] -= this.mean[k]; l += v[k] * v[k]; }
    l = Math.sqrt(l) || 1; for (let k = 0; k < v.length; k++) v[k] /= l; return v;
  }

  #semantic(out, ctx) {
    const v = this.embed(out.tokens); if (!v) return;
    this.#centre(v);
    const score = {};
    for (const e of this.ex) {
      let d = 0; for (let k = 0; k < v.length; k++) d += v[k] * e.v[k];
      (score[e.k] ||= []).push(d);
    }
    const ranked = Object.entries(score).map(([k, a]) => { a.sort((x, y) => y - x); return [k, a[0] * 0.75 + (a[1] ?? a[0]) * 0.25]; }).sort((a, b) => b[1] - a[1]);
    out.semantic = ranked.slice(0, 3).map(([k, s]) => [k, +s.toFixed(2)]);
    const strongPattern = out.acts.some(a => a.conf >= 0.7);
    const [k, s] = ranked[0];
    if (s < 0.6 || strongPattern) return;
    const [act, arg] = k.split(':');
    if (out.acts.some(a => a.act === act)) return;
    out.acts.push({ act, reason: act === 'reason' ? arg : undefined, topic: act === 'fear' ? arg : undefined, target: ['praise', 'insult', 'comfort', 'blame'].includes(act) ? (ctx.addressee || 'both') : undefined, conf: Math.min(0.68, s * 0.8), semantic: true });
  }
}

export async function loadVectors(getBuffer, getText) {
  const words = (await getText('assets/vectors.txt')).trim().split('\n');
  const data = new Int8Array(await getBuffer('assets/vectors.bin'));
  return makeVectors(words, data);
}
export function makeVectors(words, data) {
  const index = new Map(words.map((w, i) => [w, i]));
  return { index, data, dim: data.length / words.length, freq: i => 0.06 / (i + 1.5) ** 0.9 };
}
