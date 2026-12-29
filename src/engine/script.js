// Parses the stage-play format in src/content/*.txt into cue lists.
export const SPEAKERS = { N: 'nell', D: 'dez', O: 'ottoline', V: 'pruitt', C: 'maud' };

export function lineId(who, mood, text) {
  let h = 0x811c9dc5;
  for (const ch of `${who}|${mood}|${text}`) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

export function parseScript(...sources) {
  const blocks = {};
  let cur = null, n = 0;
  for (const src of sources) for (const rawLine of src.split('\n')) {
    n++;
    let s = rawLine.trim();
    if (!s || (s[0] === '#')) continue;
    if (s[0] === '@') { const id = s.slice(1).trim(); if (blocks[id]) throw new Error(`Duplicate block ${id}`); cur = blocks[id] = []; continue; }
    if (!cur) throw new Error(`Line ${n} is outside a block: ${s}`);
    let cond = null;
    const c = /^\[([^\]]+)\]\s*/.exec(s); if (c) { cond = c[1]; s = s.slice(c[0].length); }
    if (s[0] === '*' || s[0] === '&') {
      const [verb, ...args] = s.slice(1).trim().split(/\s+/);
      const actor = SPEAKERS[verb];
      cur.push(actor ? { type: 'do', overlap: s[0] === '&', verb: args[0], who: actor, args: args.slice(1), cond } : { type: 'do', overlap: s[0] === '&', verb, args, cond });
      continue;
    }
    const m = /^(\^*)([NDOVC])\((\w+)\):\s*(.+)$/.exec(s);
    if (!m) throw new Error(`Cannot read script line: ${rawLine}`);
    const who = SPEAKERS[m[2]], mood = m[3];
    let body = m[4], fallback = null;
    if (body.startsWith('{name}')) { const [a, b] = body.split('~~'); body = a.trim(); fallback = (b || '').trim(); }
    const alts = body.split('||').map(t => t.trim()).filter(Boolean);
    cur.push({ type: 'line', who, mood, alts, fallback, cut: m[1].length, cond });
  }
  return blocks;
}

// Every distinct recording the game needs.
export function allLines(blocks) {
  const out = new Map();
  const add = (who, mood, text) => out.set(lineId(who, mood, text), { id: lineId(who, mood, text), who, mood, text });
  for (const cues of Object.values(blocks)) for (const c of cues) if (c.type === 'line') {
    if (c.fallback !== null) { if (c.fallback) add(c.who, c.mood, c.fallback); } else c.alts.forEach(t => add(c.who, c.mood, t));
  }
  return [...out.values()];
}
