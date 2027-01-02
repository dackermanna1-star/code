// The toolkit every website "server" uses: escaping, per-site databases, guestbooks, counters, polls, rings, ads.
// See docs/SITE-API.md.
import { store } from '../core/store.js';
import { now, fmt } from '../core/clock.js';
import { esc, hash, pick } from '../core/dom.js';
export { esc, hash, pick, now, fmt };

/** True while the search engine's spider is crawling: nothing may be counted or stored. */
export const spider = { on: false };

export const user = () => store.get('user', {}) || {};
export const handle = () => user().name || 'Guest';

/** Persistent per-site storage. db('lisa').get('mood', 'happy') */
export const db = ns => ({
  get: (k, d) => store.get(`s:${ns}:${k}`, d),
  set: (k, v) => (spider.on ? v : store.set(`s:${ns}:${k}`, v)),
  update: (k, fn, d) => (spider.on ? d : store.update(`s:${ns}:${k}`, fn, d)),
});

/** Hit counter. Goes up by one on every visit and remembers. Styles: led, odo, green, pink, plain, bones */
export function counter(id, start, style = 'led', digits = 6) {
  const hits = spider.on ? 0 : store.update('s:hits:' + id, n => n + 1, 0);
  // the rest of the world visits too: a few hits for every day that goes by
  const n = start + hits + Math.floor((now() - new Date(2004, 10, 19)) / 864e5 * (1 + hash(id) * 30));
  const s = String(n).padStart(digits, '0');
  if (style === 'plain') return n.toLocaleString('en-US');
  return [...s].map(c => `<img src="lib/cnt/${style}${c}.gif" alt="${c}" border=0>`).join('');
}

/** Old words with line breaks → safe HTML. */
export const nl2br = s => esc(s).replace(/\r?\n/g, '<br>');
export const smileys = s => s
  .replace(/(^|[\s>(])(:-?\)|=\))/g, '$1<img src="lib/em/smile.gif" alt=":)" align=absmiddle>')
  .replace(/(^|[\s>(])(:-?D|=D)/g, '$1<img src="lib/em/grin.gif" alt=":D" align=absmiddle>')
  .replace(/(^|[\s>(])(;-?\))/g, '$1<img src="lib/em/wink.gif" alt=";)" align=absmiddle>')
  .replace(/(^|[\s>(])(:-?\(|=\()/g, '$1<img src="lib/em/sad.gif" alt=":(" align=absmiddle>')
  .replace(/(^|[\s>(])(:-?[pP]|=[pP])(?=$|[\s<.,!)])/g, '$1<img src="lib/em/tongue.gif" alt=":P" align=absmiddle>')
  .replace(/:rolleyes:/g, '<img src="lib/em/roll.gif" alt=":rolleyes:" align=absmiddle>')
  .replace(/:mad:|&gt;:\(/g, '<img src="lib/em/mad.gif" alt=":mad:" align=absmiddle>')
  .replace(/:lol:/g, '<img src="lib/em/lol.gif" alt=":lol:" align=absmiddle>')
  .replace(/:cool:/g, '<img src="lib/em/cool.gif" alt=":cool:" align=absmiddle>')
  .replace(/:cry:|:'\(|:&#39;\(/g, '<img src="lib/em/cry.gif" alt=":cry:" align=absmiddle>')
  .replace(/:confused:|:-?\?/g, '<img src="lib/em/confused.gif" alt=":confused:" align=absmiddle>')
  .replace(/:eek:|(^|\s):-?[oO](?=$|\s)/g, '$1<img src="lib/em/eek.gif" alt=":eek:" align=absmiddle>')
  .replace(/:thumb:/g, '<img src="lib/em/thumb.gif" alt=":thumb:" align=absmiddle>')
  .replace(/&lt;3/g, '<img src="lib/em/heart.gif" alt="<3" align=absmiddle>');

/** Links typed by visitors become links, and nothing else does. */
export const autolink = s => s.replace(/(^|[\s(>])((?:https?:\/\/|www\.)[^\s<)]+)/g, (_, a, u) => `${a}<a href="${/^http/.test(u) ? u : 'http://' + u}">${u}</a>`);

/** Visitor-written text that pretends to be HTML: a small safe subset survives (b i u font center img marquee a hr br h1-3 …). */
export function safeHtml(src) {
  const t = document.createElement('template');
  t.innerHTML = String(src);
  const TAGS = new Set('A B I U S EM STRONG FONT CENTER BR HR P DIV SPAN H1 H2 H3 H4 H5 H6 UL OL LI DL DT DD TABLE TBODY THEAD TR TD TH IMG MARQUEE BLINK PRE TT CODE BLOCKQUOTE BIG SMALL SUB SUP STRIKE CAPTION'.split(' '));
  const ATTR = new Set('href src alt title width height border align valign bgcolor background color face size cellpadding cellspacing colspan rowspan name behavior direction scrollamount style class id target noshade type start text link vlink'.split(' '));
  const KILL = new Set('SCRIPT STYLE IFRAME OBJECT EMBED TEMPLATE SVG MATH FORM INPUT BUTTON TEXTAREA SELECT LINK META BASE NOSCRIPT TITLE'.split(' '));
  const walk = n => {
    for (const c of [...n.childNodes]) {
      if (c.nodeType === 8) { c.remove(); continue; }
      if (c.nodeType !== 1) continue;
      const tn = c.tagName.toUpperCase();
      if (KILL.has(tn)) { c.remove(); continue; }
      walk(c);
      if (!TAGS.has(tn)) { c.replaceWith(...c.childNodes); continue; }
      for (const a of [...c.attributes]) {
        const nm = a.name.toLowerCase(), v = a.value;
        if (!ATTR.has(nm) || (/^(href|src|background)$/.test(nm) && /^\s*(javascript|data|vbscript|blob|file):/i.test(v)) || (nm === 'style' && /url\s*\(|expression|position\s*:\s*fixed|@import/i.test(v))) c.removeAttribute(a.name);
      }
    }
  };
  walk(t.content);
  const d = document.createElement('div'); d.append(t.content); return d.innerHTML;
}

const lists = {};
/**
 * A list that visitors can add to: guestbooks, blog comments, tagboards.
 * seeds: [{name, date, msg, from, url, email}] newest first. opts: {owner, replies:[...], newestFirst=true, seedHtml=true}
 */
export function guestbook(id, seeds = [], opts = {}) {
  const key = `s:gb:${id}`;
  const newest = opts.newestFirst !== false;
  const api = {
    id, seeds,
    /** Merged entries, ready to print. `msg` is HTML (visitor text is already escaped). */
    entries() {
      const mine = store.get(key, []).map((e, i) => {
        const age = now() - new Date(e.t);
        let msg = smileys(autolink(nl2br(e.msg)));
        const r = opts.replies && age > 75e3 ? opts.replies[Math.floor(hash(id + e.t) * opts.replies.length)] : null;
        return { name: esc(e.name), email: esc(e.email), url: esc(e.url), from: esc(e.from), msg, date: fmt(new Date(e.t), opts.dateFmt || 'F j, Y g:i a'), mine: true, extra: e.extra || {}, reply: r ? r.replace(/%n/g, esc(e.name)) : null, owner: opts.owner };
      });
      const old = seeds.map(s => ({ name: '', email: '', url: '', from: '', date: '', reply: null, owner: opts.owner, extra: {}, ...s, mine: false }));
      return newest ? [...mine.reverse(), ...old] : [...old, ...mine];
    },
    get count() { return seeds.length + store.get(key, []).length; },
    /** Store a submitted form. Returns an error string, or '' if it was saved. */
    add(form) {
      const msg = String(form.msg || form.message || form.comment || '').trim();
      if (!msg) return 'You forgot to write a message!';
      if (spider.on) return '';
      const { name, email, url, from } = form;
      let u = String(url || '').trim().slice(0, 120); if (u === 'http://') u = '';
      store.update(key, a => { a.push({ name: String(name || '').trim().slice(0, 40) || 'Anonymous', email: String(email || '').slice(0, 60), url: u, from: String(from || '').slice(0, 60), msg: msg.slice(0, 2000), t: now().getTime(), extra: form.extra }); if (a.length > 60) a.shift(); return a; }, []);
      return '';
    },
    /** A plain table form. Style the page around it, or write your own <form method=post>. */
    form({ action = '', fields = ['name', 'email', 'url', 'from', 'msg'], labels = {}, button = 'Sign Guestbook', rows = 5, cols = 34, size = 26, reset = true } = {}) {
      const L = { name: 'Name:', email: 'E-mail:', url: 'Homepage:', from: 'Where are you from?', msg: 'Message:', ...labels };
      const V = { name: user().name || '', url: 'http://', email: '', from: '' };
      return `<form method="post" action="${action}"><table border=0 cellpadding=2 cellspacing=0>${fields.map(f => `<tr><td align=right valign=top><label for="gb_${f}">${L[f]}</label></td><td>${f === 'msg' ? `<textarea name=msg id="gb_msg" rows=${rows} cols=${cols}></textarea>` : `<input type=text name=${f} id="gb_${f}" size=${size} value="${esc(V[f])}">`}</td></tr>`).join('')}<tr><td></td><td><input type=submit value="${button}">${reset ? ' <input type=reset value="Clear">' : ''}</td></tr></table></form>`;
    },
  };
  return lists[id] = api;
}
export const comments = (id, seeds, opts = {}) => guestbook('c:' + id, seeds, { newestFirst: false, ...opts });

/** A poll that remembers the visitor's vote. options: [['Yes', 31], ['No', 12]] */
export function poll(id, question, options) {
  const key = 's:poll:' + id;
  return {
    question,
    voted: () => store.get(key) != null,
    vote(i) { i = Number(i); if (!spider.on && store.get(key) == null && options[i]) store.set(key, i); },
    results() { const v = store.get(key); const o = options.map(([t, n], i) => ({ text: t, votes: n + (v === i ? 1 : 0), mine: v === i })); const total = o.reduce((a, b) => a + b.votes, 0); o.forEach(r => r.pct = Math.round(r.votes / total * 100)); return { options: o, total }; },
    form: (action = '', button = 'Vote') => `<form method=post action="${action}"><b>${question}</b><br>${options.map(([t], i) => `<label><input type=radio name=poll value=${i}>${t}</label><br>`).join('')}<input type=submit value="${button}"></form>`,
  };
}

/** Navigation panel for a web ring. from = this site's id in the manifest. */
export const ringUrl = (ring, from, d) => `http://www.webringer.org/go?ring=${ring}&from=${from}&d=${d}`;

const ADS = [
  ['ad_filebarn', 'http://www.filebarn.com/', 'FileBarn - 40,000 downloads, zero cows harmed'],
  ['ad_winner', 'http://www.winner-winner.biz/claim', 'CONGRATULATIONS! You are our visitor!'],
  ['ad_critter', 'http://www.critterhollow.com/', 'Adopt a critter FREE!'],
  ['ad_gavel', 'http://www.gavelhut.com/', 'GavelHut - going once...'],
  ['ad_compuwave', 'http://www.compuwave.net/signup', 'CompuWave Online: 500 Hours FREE'],
  ['ad_bunker', 'http://www.boredombunker.com/', 'Bored? Get in the Bunker.'],
  ['ad_blip', 'http://www.blipmessenger.com/', 'Blip me! Free instant messenger'],
  ['ad_quiz', 'http://www.quizgoblin.com/', 'What kind of toast are you?'],
  ['ad_tunamp', 'http://www.tunamp.com/', 'Tunamp 5 - play it loud'],
  ['ad_lantern', 'http://www.lanternfall-online.com/', 'Lanternfall Online - The Long Dark begins'],
];
/** A 468x60 banner ad, rotated on every page view. */
export function banner(which) {
  const a = which ? ADS.find(x => x[0] === 'ad_' + which) : pick(ADS);
  return `<a href="${a[1]}" target=_blank><img src="lib/${a[0]}.gif" width=468 height=60 border=0 alt="${a[2]}"></a>`;
}
/** An 88x31 button. See docs/SITE-API.md for the list. */
export const b88 = (name, href, alt = name) => `${href ? `<a href="${href}" target=_blank>` : ''}<img src="lib/b88/${name}.gif" width=88 height=31 border=0 alt="${esc(alt)}">${href ? '</a>' : ''}`;
