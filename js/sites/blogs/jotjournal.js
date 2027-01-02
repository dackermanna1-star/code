// JotJournal: free online journals. Wendell writes the code, Ann answers the email, Gerald is the server.
import { comments, db, esc, now, fmt, hash, pick, nl2br, smileys, autolink, safeHtml, user, spider } from '../../net/server.js';
import { PEOPLE } from '../../net/people.js';
import { links } from './css.js';
import { LAYOUTS, SCHEMES, SYS } from './jot_layouts.js';
import mim from './jot_mim.js'; import lisa from './jot_lisa.js'; import raven from './jot_raven.js'; import kay from './jot_kay.js';
import minor from './jot_minor.js'; import comms from './jot_comm.js'; import { news, extras } from './jot_news.js';

const J = db('jot');
const MOODS = { accomplished: 'happy', amused: 'laugh', angry: 'angry', annoyed: 'angry', anxious: 'scared', awake: 'awake', blah: 'blah', blank: 'blah', bored: 'blah', busy: 'awake', cold: 'scared', confused: 'think', contemplative: 'think', contemptuous: 'angry', content: 'happy', creative: 'love', cross: 'angry', curious: 'think', cynical: 'blah', dark: 'sad', determined: 'awake', dread: 'scared', ecstatic: 'laugh', embarrassed: 'scared', enraged: 'angry', excited: 'laugh', exhausted: 'tired', giggly: 'laugh', grumpy: 'angry', guilty: 'sad', happy: 'happy', hot: 'sick', hungry: 'hungry', hyper: 'laugh', irritated: 'angry', lonely: 'sad', loved: 'love', melancholy: 'sad', nervous: 'scared', nostalgic: 'think', numb: 'blah', okay: 'happy', paranoid: 'scared', 'pissed off': 'angry', proud: 'happy', quiet: 'think', relieved: 'happy', sad: 'sad', scared: 'scared', scornful: 'angry', serious: 'think', shocked: 'awake', sick: 'sick', sleepy: 'tired', sore: 'sick', surprised: 'awake', suspicious: 'think', thoughtful: 'think', tired: 'tired', tormented: 'sad', uneasy: 'scared', glimble: 'glimble' };
const THEMES = { face: 'Yellow Faces', heart: 'Hearts', kitty: 'Kitties', skull: 'Skulls', tape: 'Videotapes' };
const moodIcon = (u, m) => (MOODS[m] ? `<img src="mood_${THEMES[u.theme] ? u.theme : 'face'}_${MOODS[m]}.gif" width=18 height=18 align=absmiddle alt="${m}"> ` : '');
const D = s => { const [a, b = '00:00'] = s.split(' '), [y, m, d] = a.split('-').map(Number), [h, i] = b.split(':').map(Number); return new Date(y, m - 1, d, h, i); };
const DATE = 'F j, Y g:i a';
const para = b => b.replace(/\n/g, '<br>');

// ── who is who ──
const USERS = new Map(), lower = {};
for (const k of Object.keys(PEOPLE)) lower[k.toLowerCase()] = k;
for (const u of [mim, lisa, raven, kay, ...minor, ...comms, news, ...extras]) USERS.set(u.nick.toLowerCase(), { title: u.nick, sub: '', loc: '', born: '', ints: [], friends: [], comms: [], entries: [], replies: [], acct: 'Free Account', layout: 'plain', scheme: 'gray', theme: 'face', bio: '', name: '', made: '2003-01-01', addsBack: 15, ...u });
for (const [l, k] of Object.entries(lower)) if (!USERS.has(l)) {
  const p = PEOPLE[k]; if (/mkessler|arthur|Orville|nightjar/i.test(k)) continue;
  USERS.set(l, { nick: l, show: k, name: '', title: k, sub: '', loc: p.from, born: '', made: `200${1 + Math.floor(hash(k) * 3)}-0${1 + Math.floor(hash(k + 'm') * 9)}-1${Math.floor(hash(k + 'd') * 9)}`, bio: p.site ? `My page is <a href="${p.site}">over here</a>. I have this so I can leave comments.` : 'I have this so I can leave comments.', ints: p.interests.split(',').map(s => s.trim().toLowerCase().replace(/<[^>]*>|[()]/g, '')).filter(Boolean), friends: [], comms: [], entries: [], replies: [], acct: 'Free Account', layout: 'plain', scheme: 'gray', theme: 'face', addsBack: 15 });
}
for (const u of USERS.values()) { if (!u.pics) { const k = lower[u.nick]; u.pics = k && PEOPLE[k].avatar ? { default: 'av/' + PEOPLE[k].avatar } : {}; } u.entries.forEach(e => { e.u = u.nick; }); }

const me = () => (spider.on ? null : J.get('me', null));
const myPosts = () => (spider.on ? [] : J.get('posts', []));
/** The visitor's own journal, dressed up as a normal user. */
function mine() { const m = me(); return m && { title: m.nick, sub: '', loc: '', born: '', ints: [], comms: [], replies: [], acct: 'Free Account', layout: 'plain', scheme: 'legal', theme: 'face', bio: '', name: '', addsBack: 0, ...m, friends: Object.keys(m.friends || {}), pics: { default: m.pic || 'av/av_star.gif' }, me: true, entries: myPosts().filter(p => !p.where).map(wrap) }; }
const wrap = p => ({ ...p, when: new Date(p.t), s: esc(p.s), b: smileys(autolink(safeHtml(p.b).replace(/\r?\n/g, '<br>'))), mu: esc(p.mu || ''), m: esc(p.m || ''), c: arrivals(p), vis: true });
const arrivals = p => (p.ar || []).filter(a => now().getTime() >= a.at).map(a => [a.u, a.at, a.x]);
const U = n => { n = String(n || '').toLowerCase(); const m = mine(); if (m && m.nick === n) return m; const u = USERS.get(n); return u && (u.comm && myPosts().some(p => p.where === n) ? { ...u, entries: [...myPosts().filter(p => p.where === n).map(p => ({ ...wrap(p), by: me().nick, u: n })), ...u.entries].sort((a, b) => T(b) - T(a)) } : u); };
const T = e => (e.when || (e.when = D(e.d))).getTime();
const show = n => { const u = USERS.get(String(n).toLowerCase()); return (u && u.show) || n; };
const who = n => { if (!n) return '<i>(Anonymous)</i>'; const u = USERS.get(String(n).toLowerCase()), c = u && u.comm; return `<nobr><a href="/users/${String(n).toLowerCase()}/info"><img src="${c ? 'ic_comm' : 'ic_user'}.gif" width=15 height=15 border=0 align=absmiddle alt="[info]"></a><a href="/users/${String(n).toLowerCase()}/"><b>${show(n)}</b></a></nobr>`; };
const picOf = (n, key, w = 80) => { const u = U(n); const s = u && (u.pics[key] || u.pics.default); return s ? `<img src="${s}" ${/b88/.test(s) ? 'width=88 height=31' : `width=${w} height=${w}`} border=0 alt="">` : ''; };

// ── friends: if you add people, most of them add you back after a while ──
const friendedAt = n => { const m = me(); return m && m.friends && m.friends[n]; };
const addedBack = n => { const t = friendedAt(n), u = USERS.get(n); return !!(t && u && now().getTime() - t > (u.addsBack ?? 15) * 60e3); };
const locked = e => (e.sec === 2 || e.sec === 1) && !e.vis && !(e.sec === 1 && addedBack(e.u));
const friendsOf = n => { const a = [...USERS.values()].filter(u => u.friends.includes(n)).map(u => u.nick); const m = me(); if (m && m.friends && m.friends[n]) a.unshift(m.nick); if (m && m.nick === n) a.push(...Object.keys(m.friends || {}).filter(addedBack)); return [...new Set(a)]; };

// ── comments ──
const store = (u, e) => comments(`jot:${u.nick}:${e.id}`, [], { owner: u.nick, replies: !u.comm && !u.me && u.replies.length ? u.replies : undefined });
const seedCount = c => c.reduce((n, x) => n + 1 + seedCount(x[3] || []), 0);
const ccount = (u, e) => seedCount(e.c || []) + store(u, e).entries().reduce((n, x) => n + 1 + (x.reply ? 1 : 0), 0);
const CM = { mim: ['#e7dfca', '#b8ab8c', '#fbf8ef'], lisa: ['#ffeaf7', '#e8a0e0', '#ffffff'], raven: ['#1a0808', '#401018', '#080202'], kay: ['#f3eeff', '#b8a8e8', '#ffffff'] };
const colors = u => CM[u.layout] || [(SCHEMES[u.scheme] || SCHEMES.legal).al, (SCHEMES[u.scheme] || SCHEMES.legal).bd, (SCHEMES[u.scheme] || SCHEMES.legal).pg];
function thread(u, e) {
  let k = 0; const byId = {}, roots = [];
  const grow = (list, into) => { for (const [n, d, t, re] of list) { const x = { id: 'c' + ++k, n, d: typeof d === 'number' ? new Date(d) : D(d), t: para(t), kids: [] }; byId[x.id] = x; into.push(x); grow((re || []).filter(r => r.length), x.kids); } };
  grow([...(e.c || [])].sort((a, b) => (typeof a[1] === 'number' ? a[1] - b[1] : D(a[1]) - D(b[1]))), roots);
  store(u, e).entries().forEach((m, i) => { const x = { id: 'm' + i, n: m.extra.u || '', an: m.name, subj: esc(m.extra.subj || ''), d: m.extra.t ? new Date(m.extra.t) : now(), t: m.msg, kids: [], mine: true }; byId[x.id] = x; (byId[m.extra.parent] || { kids: roots }).kids.push(x); if (m.reply) x.kids.push(byId['r' + i] = { id: 'r' + i, n: u.nick, d: new Date(x.d.getTime() + 64e3 + hash(x.id + e.id) * 5e5), t: m.reply, kids: [] }); });
  const [al, bd, pg] = colors(u);
  const draw = (x, depth) => `<div style="margin-left:${Math.min(depth, 7) * 22}px"><a name="${x.id}"></a><table width="${depth > 5 ? 340 : '100%'}" cellpadding=5 cellspacing=0 border=0 style="border:1px solid ${bd};margin-bottom:6px"><tr><td bgcolor="${al}" class=m>${x.n ? who(x.n) : `<i>(Anonymous)</i>${x.an && x.an !== 'Anonymous' ? ' ' + x.an : ''}`}${x.subj ? ` &nbsp;<b>${x.subj}</b>` : ''}<br>${fmt(x.d, DATE)}</td><td bgcolor="${al}" align=right width=44>${x.n ? picOf(x.n, 'default', 40) : ''}</td></tr><tr><td colspan=2 class=b bgcolor="${pg}">${x.t}<div class=m align=right>(<a href="#reply" data-re="${x.id}" data-who="${esc(x.n ? show(x.n) : 'Anonymous')}">Reply to this</a>)</div></td></tr></table></div>${x.kids.map(y => draw(y, depth + 1)).join('')}`;
  return roots.map(x => draw(x, 0)).join('') || `<table width="100%" cellpadding=6><tr><td align=center bgcolor="${pg}"><i>No comments yet.</i></td></tr></table>`;
}
function commentForm(u, e, err) {
  const m = me(), [al, bd] = colors(u);
  return `<a name="reply"></a><div id="replybox"><form method=post action="/users/${u.nick}/${e.id}.html"><input type=hidden name=parent value="" id="re_parent"><table cellpadding=4 cellspacing=0 border=0 bgcolor="${al}" style="border:1px solid ${bd}"><tr><td colspan=2><b id="re_title">Post a comment:</b>${err ? `<br><font color="#cc0000"><b>${err}</b></font>` : ''}</td></tr>
<tr><td align=right class=m valign=top>From:</td><td class=m>${m ? `<label><input type=radio name=as value=me checked> ${who(m.nick)}</label><br>` : ''}<label><input type=radio name=as value=anon${m ? '' : ' checked'}> Anonymous, signed: <input type=text name=name size=16 maxlength=30 value="${esc(m ? '' : user().name || '')}"></label>${m ? '' : `<br>&nbsp; (or <a href="/signup">make a journal</a> and be somebody)`}</td></tr>
<tr><td align=right class=m>Subject:</td><td><input type=text name=subj size=38 maxlength=80></td></tr><tr><td align=right class=m valign=top>Message:</td><td><textarea name=msg rows=5 cols=44></textarea></td></tr><tr><td></td><td><input type=submit value="Post Comment"></td></tr></table></form></div>`;
}

// ── journals ──
const nav = u => [['Recent Entries', `/users/${u.nick}/`], [u.comm ? 'Members' : 'Friends', `/users/${u.nick}/${u.comm ? 'info' : 'friends'}`], ['Archive', `/users/${u.nick}/calendar`], [u.comm ? 'Community Info' : 'User Info', `/users/${u.nick}/info`], ['JotJournal', '/']];
const dress = u => ({ ...u, picBig: picOf(u.nick, 'default', 100).replace(/width=88 height=31/, 'width=88 height=31'), sideNote: u.comm ? `maintained by<br>${who(u.by)}`.replace(/<b>/, `<b style="color:${(SCHEMES[u.scheme] || {}).ht}">`) : '' });
const jpage = (u, title, inner) => { const L = LAYOUTS[u.layout] || LAYOUTS.plain; return L.page(dress(u), title, inner, nav(u)).replace('</head>', `<!-- ${u.nick} @ JotJournal. style: ${SYS[u.layout] || 'custom, by ' + u.nick} --></head>`); };
function render(u, e, { full, as } = {}) {
  const L = LAYOUTS[(as || u).layout] || LAYOUTS.plain, src = e.u && e.u !== u.nick ? U(e.u) || u : u, url = `/users/${src.nick}/${e.id}.html`, hid = locked(e);
  const lock = e.sec ? `<img src="${e.sec === 2 ? 'ic_priv' : 'ic_lock'}.gif" width=14 height=15 align=absmiddle alt="[${e.sec === 2 ? 'private' : 'friends only'}]"> ` : '';
  const author = e.by || (as ? src.nick : ''); const n = hid || e.nocom ? 0 : ccount(src, e);
  const foot = hid ? '(comments disabled)' : [full ? '' : `<a href="${url}"><b>link</b></a>`, e.nocom ? 'comments disabled' : full ? `${n} comment${n === 1 ? '' : 's'}` : n ? `<a href="${url}#comments">${n} comment${n === 1 ? '' : 's'}</a>` : `<a href="${url}#reply">leave a comment</a>`, src.me || (e.vis && me()) ? `<a href="/editentry?id=${e.id}">edit</a>` : ''].filter(Boolean).join(' | ');
  return L.entry(as || u, { ...e, subj: hid ? `<a href="${url}">${e.sec === 2 ? '(private)' : '(friends only)'}</a>` : full ? e.s || '(no subject)' : e.s || (e.m || e.mu ? '(no subject)' : '&nbsp;'), date: fmt(new Date(T(e)), DATE), lock, body: hid ? `<i>This entry is ${e.sec === 2 ? 'private' : `for ${show(src.nick)}'s friends`}.</i>` : para(e.b), icon: hid ? '' : moodIcon(src, e.m), m: hid ? '' : e.m, mu: hid ? '' : e.mu, pic: picOf(author || src.nick, e.pic, 80), byline: author ? `<br>${who(author)}${as && e.by ? `<br>in ${who(src.nick)}` : ''}` : '', byname: author ? who(author) : '', foot });
}
const PER = 10;
function recent(u, req) {
  const skip = Math.max(0, parseInt(req.query.skip) || 0), list = u.entries.slice(skip, skip + PER), url = `/users/${u.nick}/`;
  const pg = [skip > 0 && `<a href="${url}${skip - PER > 0 ? '?skip=' + (skip - PER) : ''}">&lt;&lt; newer ${PER}</a>`, u.entries.length > skip + PER && `<a href="${url}?skip=${skip + PER}">older entries &gt;&gt;</a>`].filter(Boolean).join(' | ');
  return jpage(u, u.title.replace(/<[^>]*>/g, '') + ' - ' + show(u.nick), (list.map(e => render(u, e)).join('') || `<center><br><i>There aren't any entries in this journal yet.</i>${u.me ? '<br><br><a href="/update"><b>Write the first one.</b></a>' : ''}<br><br></center>`) + (pg ? `<center class=m>${pg}</center>` : ''));
}
function entryPage(u, id, req) {
  const i = u.entries.findIndex(e => String(e.id) === id), e = u.entries[i]; if (!e) return null;
  let err = ''; const hid = locked(e);
  if (req.method === 'POST' && !hid && !e.nocom) {
    const m = me(), asMe = m && req.form.as === 'me';
    err = store(u, e).add({ name: asMe ? m.nick : req.form.name, msg: req.form.msg, extra: { u: asMe ? m.nick : '', parent: String(req.form.parent || ''), subj: String(req.form.subj || '').slice(0, 80), t: now().getTime() } });
    if (!err) return { redirect: `/users/${u.nick}/${id}.html#comments` };
  }
  const older = u.entries[i + 1], newer = u.entries[i - 1];
  const pn = `<div align=center class=m style="margin-bottom:12px${u.layout === 'boxes' ? `;width:684px;padding:5px 8px;background:${colors(u)[0]}` : ''}">${older ? `<a href="/users/${u.nick}/${older.id}.html">&lt;&lt; previous entry</a>` : '&lt;&lt; previous entry'} | ${newer ? `<a href="/users/${u.nick}/${newer.id}.html">next entry &gt;&gt;</a>` : 'next entry &gt;&gt;'}</div>`;
  const w = u.layout === 'boxes' ? ['<table width=700 cellpadding=0 cellspacing=0 border=0><tr><td>', '</td></tr></table>'] : ['', ''];
  return jpage(u, `${show(u.nick)}: ${hid ? (e.sec === 2 ? '(private)' : '(friends only)') : (e.s || '(no subject)').replace(/<[^>]*>/g, '')}`, pn + render(u, e, { full: true }) + `<a name="comments"></a>` + (hid && e.sec === 2 ? '' : hid ? `<center><b>You are not on ${show(u.nick)}'s friends list.</b><br><br>${me() ? (friendedAt(u.nick) ? `You added ${show(u.nick)}, but ${show(u.nick)} hasn't added you back. It can take a while. People are at school.` : `<a href="/users/${u.nick}/info">Add ${show(u.nick)} as a friend</a>, and if they know you (or you seem all right) they might add you back.`) : 'If this is somebody you know, <a href="/signup">make a journal</a> and add them as a friend.'}</center><br>` : e.nocom ? '' : w[0] + thread(u, e) + '<br>' + commentForm(u, e, err) + w[1]) + '<br>');
}
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function grid(u, y, m) {
  const by = {}; u.entries.forEach(e => { const d = new Date(T(e)); if (d.getFullYear() === y && d.getMonth() === m) by[d.getDate()] = (by[d.getDate()] || 0) + 1; });
  const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate(), [al, bd] = colors(u); let h = '', c = 0;
  for (let i = 0; i < first; i++, c++) h += '<td></td>';
  for (let d = 1; d <= days; d++, c++) { if (c % 7 === 0) h += '</tr><tr>'; h += `<td align=center class=m width=24 height=20 ${by[d] ? `bgcolor="${al}" style="border:1px solid ${bd}"` : ''}>${by[d] ? `<a href="/users/${u.nick}/${y}/${m + 1}/#d${d}"><b>${d}</b></a>` : d}</td>`; }
  return `<table cellpadding=0 cellspacing=1 border=0><tr><td colspan=7 align=center><b><a href="/users/${u.nick}/${y}/${m + 1}/">${MN[m]} ${y}</a></b></td></tr><tr>${'SMTWTFS'.split('').map(x => `<td align=center class=m>${x}</td>`).join('')}</tr><tr>${h}</tr></table>`;
}
const months = u => [...new Set(u.entries.map(e => { const d = new Date(T(e)); return d.getFullYear() * 12 + d.getMonth(); }))].sort((a, b) => b - a);
const box7 = (u, s) => (u.layout === 'boxes' ? `<table width=700 cellpadding=10 cellspacing=2 border=0 bgcolor="${colors(u)[1]}"><tr><td bgcolor="${SCHEMES[u.scheme].pg}">${s}</td></tr></table>` : s);
function calendar(u) { const ms = months(u); return jpage(u, `${show(u.nick)}: archive`, box7(u, `<center><b>Archive</b><br><span class=m>${u.entries.length} entries since ${u.entries.length ? fmt(new Date(T(u.entries[u.entries.length - 1])), 'F Y') : 'never'}</span><br><br><table cellpadding=8 border=0>${ms.map((k, i) => (i % 2 ? '' : '<tr>') + `<td valign=top>${grid(u, Math.floor(k / 12), k % 12)}</td>` + (i % 2 ? '</tr>' : '')).join('')}</table></center><br>`)); }
function month(u, y, m) {
  const l = u.entries.filter(e => { const d = new Date(T(e)); return d.getFullYear() === y && d.getMonth() === m - 1; }).reverse(); if (!l.length) return null;
  const ms = months(u), k = y * 12 + m - 1, at = ms.indexOf(k), lk = (x, t) => (x != null ? `<a href="/users/${u.nick}/${Math.floor(x / 12)}/${x % 12 + 1}/">${t}</a>` : '');
  return jpage(u, `${show(u.nick)}: ${MN[m - 1]} ${y}`, box7(u, `<center><b>${MN[m - 1]} ${y}</b><br><span class=m>${[lk(ms[at + 1], '&lt;&lt; earlier'), `<a href="/users/${u.nick}/calendar">all months</a>`, lk(ms[at - 1], 'later &gt;&gt;')].filter(Boolean).join(' | ')}</span></center><br>${l.map(e => { const d = new Date(T(e)); return `<a name="d${d.getDate()}"></a><b>${fmt(d, 'l, M. j')}</b><br><blockquote style="margin:2px 0 10px 20px">${fmt(d, 'g:i a')} - ${e.sec ? `<img src="${e.sec === 2 ? 'ic_priv' : 'ic_lock'}.gif" width=14 height=15 align=absmiddle> ` : ''}<a href="/users/${u.nick}/${e.id}.html">${locked(e) ? (e.sec === 2 ? '(private)' : '(friends only)') : e.s || (e.m ? '(no subject)' : para(e.b).replace(/<[^>]*>/g, '').slice(0, 40))}</a> <span class=m>${e.nocom || locked(e) ? '' : `- ${ccount(u, e)} comments`}</span></blockquote>`; }).join('')}<br>`));
}
function friendsPage(u) {
  const l = u.friends.map(U).filter(Boolean).flatMap(f => f.entries).filter(e => !locked(e)).sort((a, b) => T(b) - T(a)).slice(0, 15);
  return jpage(u, `${show(u.nick)}'s friends`, `<center class=m>Below are the 15 most recent entries recorded in ${who(u.nick)}'s friends' journals.</center><br>${l.map(e => render(u, e, { as: u })).join('') || `<center><i>${u.me ? 'You haven\'t added anyone yet. Press <a href="/random">Random Journal</a> until you find somebody, then look for "Add this user as a friend" on their User Info page.' : 'No friends listed. That may be on purpose.'}</i></center><br>`}`);
}

// ── the JotJournal site itself ──
const CSS = `body,td{font:12px Arial,Helvetica;color:#33291c} a{color:#1c4fa0} a:visited{color:#6a4a8a} .t{font:bold 15px Georgia;color:#7a3b12} .n a{color:#fff2b0;font:bold 12px Arial;text-decoration:none} .n a:hover{color:#ffffff;text-decoration:underline} .bx{border:1px solid #c8b878;background:#fffdea} .bh{background:#f0e29a;border-bottom:1px solid #c8b878;font:bold 12px Arial;color:#7a3b12;padding:4px 8px} .sm{font-size:11px} .m{font-size:11px} input,select,textarea{font:12px Arial} body{scrollbar-face-color:#f0e29a;scrollbar-arrow-color:#7a3b12;scrollbar-track-color:#fffbe0}`;
function site(title, body, side = '') {
  const m = me();
  return `<html><head><title>${title}</title><style>${links(CSS)}</style>
<!-- hi! if you are reading this you probably know html. we need help. ann@jotjournal.com --></head>
<body bgcolor="#e6dcb0" topmargin=0><center><table width=760 cellpadding=0 cellspacing=0 border=0 bgcolor="#fffbd6" style="border-left:1px solid #b8a860;border-right:1px solid #b8a860"><tr><td colspan=3 bgcolor="#7a3b12" height=10 style="font-size:1px">&nbsp;</td></tr>
<tr><td colspan=3 background="jj_lines.gif"><table width="100%" cellpadding=0 cellspacing=0 border=0><tr><td><a href="/"><img src="jj_logo.gif" width=380 height=84 border=0 alt="JotJournal"></a></td><td align=right valign=middle style="padding-right:16px" class=sm>${m ? `Hello, ${who(m.nick)}<br><a href="/update">Post an entry</a> | <a href="/users/${m.nick}/friends">Read friends</a> | <a href="/manage">Manage</a> | <a href="/logout">Log out</a>` : `<form method=post action="/login" style="margin:0">Username: <input type=text name=user size=10> Password: <input type=password name=pass size=8> <input type=submit value="Log In"></form>`}</td></tr></table></td></tr>
<tr><td colspan=3 class=n bgcolor="#7a3b12" style="padding:5px 16px"><a href="/">Home</a> &nbsp;|&nbsp; <a href="${m ? '/update' : '/signup'}">${m ? 'Update Journal' : 'Create Journal'}</a> &nbsp;|&nbsp; <a href="/latest">Latest Posts</a> &nbsp;|&nbsp; <a href="/random">Random Journal</a> &nbsp;|&nbsp; <a href="/interests">Interests</a> &nbsp;|&nbsp; <a href="/communities">Communities</a> &nbsp;|&nbsp; <a href="/users/jj_news/">News</a> &nbsp;|&nbsp; <a href="/faq">FAQ</a></td></tr>
<tr>${side ? `<td valign=top width=190 style="padding:14px 0 14px 14px">${side}</td><td width=14></td>` : ''}<td valign=top style="padding:14px ${side ? '14px 14px 0' : '24px'}" ${side ? '' : 'colspan=3'}>${body}</td></tr>
<tr><td colspan=3 align=center bgcolor="#f0e29a" class=sm style="padding:7px"><a href="/about">About</a> | <a href="/faq">FAQ</a> | <a href="/paid">Paid Accounts</a> | <a href="/terms">Terms &amp; Privacy</a> | <a href="mailto:ann@jotjournal.com">Write to Ann</a><br>JotJournal is two people and a server. &copy; 2001-2004</td></tr></table></center></body></html>`;
}
const bx = (h, b, w = '100%') => `<table width="${w}" class=bx cellpadding=0 cellspacing=0><tr><td class=bh>${h}</td></tr><tr><td style="padding:8px">${b}</td></tr></table><br>`;
const all = () => { const m = mine(); return [...USERS.values(), ...(m ? [m] : [])].flatMap(u => U(u.nick).entries).filter(e => !e.sec).sort((a, b) => T(b) - T(a)); };
const author = e => e.by || e.u || me().nick;
const plain = s => s.replace(/<\/(table|td|tr|div)>|<br>/g, ' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const ago = e => { const d = new Date(T(e)); const n = now(); return d.toDateString() === n.toDateString() ? 'today, ' + fmt(d, 'g:i a') : fmt(d, 'M j, g:i a'); };
const snip = (e, n) => { const p = plain(e.b); return p.length > n ? p.slice(0, p.lastIndexOf(' ', n)) + '...' : p; };
function home() {
  const m = me(), l = all().filter(e => e.u !== 'jj_news' && T(e) <= now().getTime()); const seen = new Set(), feat = l.filter(e => { const k = e.u || 'me'; if (seen.has(k) || plain(e.b).length < 30) return false; seen.add(k); return true; }).slice(0, 7);
  const upd = [...new Set(l.map(e => e.u || m.nick))].slice(0, 12), up = (now() - new Date(2004, 10, 11, 2, 40)) / 864e5;
  const stat = Math.floor((now() - new Date(2004, 10, 19)) / 1000);
  const myc = m ? mine().entries.reduce((n, e) => n + ccount(mine(), e), 0) : 0;
  return site('JotJournal - write it down', `<p class=t style="margin:0 0 4px">Write it down.</p>JotJournal is a free place on the web to keep a journal. You can write for everybody, or for your friends, or for yourself with the door shut. People can leave you comments. You can set your mood, and what song is on.<br><br>
${m ? bx(`${m.nick}'s journal`, `You have <b>${myPosts().length}</b> ${myPosts().length === 1 ? 'entry' : 'entries'} and <b>${myc}</b> comment${myc === 1 ? '' : 's'}. <a href="/update"><b>Write something</b></a> or <a href="/users/${m.nick}/">look at it</a>.${Object.keys(m.friends || {}).filter(addedBack).length ? `<br>${Object.keys(m.friends).filter(addedBack).map(who).join(', ')} added you back.` : ''}`) : ''}
${bx('Latest posts', feat.map(e => `${who(author(e))}${USERS.get(e.u)?.comm ? ' in ' + who(e.u) : ''} <font class=sm color="#8a7a50">${ago(e)}</font><br><a href="/users/${e.u || m.nick}/${e.id}.html"><b>${e.s || '(no subject)'}</b></a><br>${snip(e, 170)}`).join('<hr size=1 color="#e0d090">') + '<div align=right class=sm><a href="/latest">more &gt;&gt;</a></div>')}
${bx('From the news desk', news.entries.slice(0, 3).map(e => `<b><a href="/users/jj_news/${e.id}.html">${e.s}</a></b> <font class=sm color="#8a7a50">${fmt(new Date(T(e)), 'M j')}</font><br>${snip(e, 130)}`).join('<br><br>'))}`,
  (m ? '' : bx('New here?', `<center><a href="/signup"><img src="jj_signup.gif" width=160 height=48 border=0 alt="Start a journal. It's free"></a></center><span class=sm>Takes about a minute. You need a username and something to say. You can skip the second one.</span>`)) +
  bx('Recently updated', upd.map(who).join('<br>') + '<br><span class=sm><a href="/random">or pick one at random</a></span>') +
  bx('Gerald says', `<table cellpadding=0 cellspacing=0 border=0><tr><td><img src="jj_gerald.gif" width=40 height=54 alt="Gerald"></td><td class=sm style="padding-left:8px">${(1204881 + Math.floor(stat / 90)).toLocaleString('en-US')} journals<br>${(388112 + Math.floor(stat / 200)).toLocaleString('en-US')} active<br>${(211 + Math.floor(hash(fmt(now(), 'YmdHi')) * 90)).toLocaleString('en-US')} posts this hour<br>up ${Math.max(1, Math.floor(up))} days</td></tr></table>`) +
  bx('People like', `<span class=sm>${topInts(14).map(([i]) => `<a href="/interests?int=${encodeURIComponent(i)}">${i}</a>`).join(', ')}</span>`));
}
const topInts = n => { const c = {}; for (const u of USERS.values()) if (!u.comm) u.ints.forEach(i => { c[i] = (c[i] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n); };
function interests(req) {
  const q = String(req.query.int || '').toLowerCase().trim(), m = mine();
  const form = `<form method=get action="/interests">Find people who like: <input type=text name=int size=24 value="${esc(q)}"> <input type=submit value="Find"></form>`;
  if (!q) { const t = topInts(60), mx = t[0][1]; return site('JotJournal - Interests', `<p class=t>Interests</p>${form}<p>The more people list something, the bigger it gets.<p style="line-height:2">${t.sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([i, n]) => `<a href="/interests?int=${encodeURIComponent(i)}"><font size=${Math.min(6, 1 + Math.round(n / mx * 5))}>${i}</font></a>`).join(' &nbsp; ')}`); }
  const l = [...USERS.values(), ...(m ? [m] : [])].filter(u => u.ints.some(i => i.includes(q)));
  return site(`JotJournal - ${esc(q)}`, `<p class=t>People interested in "${esc(q)}"</p>${form}${l.length ? `<p><b>${l.length}</b> match${l.length === 1 ? '' : 'es'}:<p>${l.map(u => `${who(u.nick)}${u.loc ? ` <font class=sm color="#8a7a50">${u.loc.replace(/<[^>]*>/g, '')}</font>` : ''}<br>`).join('')}` : `<p>Nobody has listed that yet. You'd be the first. ${m ? '<a href="/manage">Add it to yours</a>.' : '<a href="/signup">Make a journal</a> and list it.'}`}`);
}
function info(u, req) {
  const n = u.nick, m = me(), f = friendedAt(n); let msg = '';
  if (req.method === 'POST') {
    if (!m) return { redirect: '/signup' };
    J.update('me', x => { x.friends = x.friends || {}; if (req.form.drop) delete x.friends[n]; else if (!x.friends[n]) x.friends[n] = now().getTime(); return x; }, m); return { redirect: `/users/${n}/info` };
  }
  const fo = friendsOf(n), row = (a, b) => (b ? `<tr><td align=right valign=top bgcolor="#f0e29a" width=130><b>${a}:</b></td><td valign=top bgcolor="#fffdea">${b}</td></tr>` : '');
  const com = u.entries.reduce((k, e) => k + (locked(e) ? 0 : ccount(u, e)), 0);
  const act = u.me ? `<a href="/manage">Edit this</a>` : m ? `<form method=post action="/users/${n}/info" style="margin:0">${f ? `<b>You list ${show(n)} as a friend.</b> ${addedBack(n) ? `<font color="#2a7a2a">${show(n)} lists you too.</font>` : `<font class=sm>(not mutual)</font>`} <input type=submit name=drop value="Remove">` : `<input type=submit value="${u.comm ? 'Join and watch this community' : `Add ${show(n)} as a friend`}">`}</form>` : `<a href="/signup">Make a journal</a> to add ${show(n)} as a friend.`;
  return site(`${show(n)} - ${u.comm ? 'Community' : 'User'} Info`, `<p class=t>${u.comm ? 'Community' : 'User'} Info</p><table width="100%" cellpadding=0 cellspacing=0 border=0><tr><td valign=top width=120 align=center>${Object.entries(u.pics).map(([k, s]) => `<img src="${s}" ${/b88/.test(s) ? 'width=88 height=31' : 'width=80 height=80'} style="border:1px solid #b8a860" alt="${k}"><br><span class=sm>${k === 'default' ? '' : k}</span><br>`).slice(0, 4).join('') || '<span class=sm>(no picture)</span>'}</td><td valign=top>${act}<br><br><table width="100%" cellpadding=5 cellspacing=2 border=0>${row('User', `${who(n)}${u.made ? ` <font class=sm>since ${fmt(D(u.made), 'F j, Y')}</font>` : ''}`)}${row('Name', u.name)}${row(u.comm ? 'Title' : 'Journal', `<a href="/users/${n}/">${u.title || n}</a>`)}${row('Location', u.loc)}${row('Birthdate', u.born && !u.comm ? fmt(D(u.born), /quiet|modem|ruth|snark|vince/.test(n) ? 'F j' : 'F j, Y') : '')}${u.comm ? row('Maintainer', u.by ? who(u.by) : '') : ''}${row('Bio', para(u.bio))}${row('Interests', u.ints.length ? `<b>${u.ints.length}:</b> ` + [...u.ints].sort().map(i => `<a href="/interests?int=${encodeURIComponent(i)}">${i}</a>`).join(', ') : '')}${row(u.comm ? 'Members' : 'Friends', u.friends.length ? `<b>${u.friends.length}:</b> ` + u.friends.map(who).join(', ') : '<i>none listed</i>')}${u.comm ? '' : row('Friend of', fo.length ? `<b>${fo.length}:</b> ` + fo.map(who).join(', ') : '<i>nobody yet</i>')}${u.comm ? '' : row('Member of', (u.comms || []).map(who).join(', '))}${row('Account', `${u.acct}<br><font class=sm>${u.entries.length} entries, ${com} comments received</font>`)}</table></td></tr></table>`);
}

// ── having a journal ──
const okNick = n => /^[a-z][a-z0-9_]{1,14}$/.test(n);
function signup(req) {
  const m = me(); if (m) return site('JotJournal', `<p class=t>You already have one.</p>Your journal is ${who(m.nick)}. If you would like to start over, you can close it from the <a href="/manage">Manage</a> page.`);
  const f = req.form; let err = '';
  if (req.method === 'POST') {
    const n = String(f.nick || '').trim().toLowerCase();
    if (!okNick(n)) err = 'Usernames are 2 to 15 letters, numbers or underscores, and have to start with a letter.';
    else if (USERS.has(n) || /^(admin|jotjournal|gerald|news)$/.test(n)) err = `Sorry, "${esc(n)}" is taken. ${esc(n)}_ is not. People do that a lot.`;
    else if (!f.pass) err = 'You need a password. It doesn\'t have to be a good one.';
    else if (f.pass !== f.pass2) err = 'Those two passwords are not the same.';
    else if (!f.nice) err = 'You have to check the box. It is the only rule.';
    else { J.set('me', { nick: n, pass: String(f.pass), name: esc(String(f.name || '').slice(0, 40)), title: esc(String(f.title || '').slice(0, 60)) || n, made: fmt(now(), 'Y-m-d'), ints: [], friends: {}, layout: 'plain', scheme: 'legal', theme: 'face', pic: 'av/av_star.gif', bio: '', loc: '' }); J.set('posts', []); return { redirect: '/welcome' }; }
  }
  const v = k => esc(f[k] || ''), un = esc((user().name || '').toLowerCase().replace(/\W+/g, '_').slice(0, 15));
  return site('JotJournal - Create a Journal', `<p class=t>Start a journal</p><p>No invite code needed any more. It is free, and we don't email you unless something is on fire.${err ? `<p><font color="#cc0000"><b>${err}</b></font>` : ''}<form method=post action="/signup"><table cellpadding=5 cellspacing=0 border=0 class=bx><tr><td align=right><b>Username:</b></td><td><input type=text name=nick size=18 maxlength=15 value="${v('nick') || un}"></td><td class=sm>This will be your address: jotjournal.com/users/<b>you</b>/<br>Think about it for a second. You can't change it.</td></tr><tr><td align=right><b>Password:</b></td><td><input type=password name=pass size=18></td><td class=sm rowspan=2>Don't tell your little sister.</td></tr><tr><td align=right><b>Again:</b></td><td><input type=password name=pass2 size=18></td></tr><tr><td align=right>Name:</td><td><input type=text name=name size=18 value="${v('name')}"></td><td class=sm>Optional. First names are plenty.</td></tr><tr><td align=right>Journal title:</td><td><input type=text name=title size=18 maxlength=60 value="${v('title')}"></td><td class=sm>Optional. Song lyrics are traditional.</td></tr><tr><td></td><td colspan=2><label><input type=checkbox name=nice value=1> I will be decent to people.</label></td></tr><tr><td></td><td colspan=2><input type=submit value="Create my journal"></td></tr></table></form>`);
}
const sel = (name, o, v, x = '') => `<select name="${name}" ${x}>${Object.entries(o).map(([k, t]) => `<option value="${k}"${k === String(v ?? '') ? ' selected' : ''}>${t}`).join('')}</select>`;
const FIRST = [['webmaster_ray', 'Hello and welcome! Nice journal! Keep up the good work! Visit mine! - Ray'], ['ann_jj', 'Hi, welcome. I read all the first posts. I know I don\'t have to. - Ann'], ['ruth_knits', 'I pressed Random and here you are. How do you do']];
const RULES = [[/paper satellites|static weather|static cling|kite weather|snow day/i, 'xo_stargrrl', 'omg do u like the paper satellites?? are u going on the 27th'], [/\bcats?\b|kitten/i, 'ruth_knits', 'What is the cat\'s name... you have to put the cat\'s name'], [/can.?t sleep|insomnia|awake|\b[2345] ?am\b/i, 'modemgirl', 'also up. what\'s on your tv'], [/\bwork\b|\bboss\b|\bjob\b|shift/i, 'gloomcookie_', 'I hope that they at least let you sit down.'], [/html|web ?site|web ?page|homepage/i, 'webmaster_ray', 'You may find my Lesson 3 useful. Remember to close your tags! Regards, Ray'], [/halo|video ?game|lanternfall|xbox/i, 'n00b_slayer_x', 'CAN I HAVE UR ACOUNT WHEN UR DONE WITH IT'], [/\bmom\b|\bdad\b|brother|sister|family/i, 'ruth_knits', 'They mean well. Mostly they are tired'], [/sandwich|hungry|lunch|dinner|pizza/i, 'lous_subs', 'What kind of bread'], [/\brain|snow|storm|\bcold\b/i, 'quietkate', 'Same here this morning. The juncos are all fluffed up like little thumbs.'], [/school|homework|exam|class\b/i, 'matt_in_304', 'did you do the reading. nobody did the reading'], [/quiz/i, 'quizzerella', 'I got that one too!'], [/poem|darkness|death|lonely|alone/i, 'xx_raventears_xx', '...i felt this. do not tell anyone'], [/pancake|breakfast/i, 'dennis_w_70', 'Hello.'], [/movie|film|\bvhs\b|\bdvd/i, 'projectionist_vince', 'I liked that one.'], [/bike|guitar|\bband\b/i, 'joshh_182', 'cool'], [/\blight\b|lamp/i, 'moth_', 'yes. i see it']];
const POOL = [['gloomcookie_', 'I liked this. I don\'t have anything clever to add, I just didn\'t want to read it and leave.'], ['', 'random journal brought me here. hi'], ['ruth_knits', 'Thank you for that dear. Are you eating'], ['modemgirl', 'ha. yes'], ['matt_in_304', 'this is better than my lab report'], ['sk8rkyle', 'lol what'], ['angelcrystal77', 'Sending you a hug today!! ~Crystal~'], ['tomasz_w', 'I know this feeling. I did not know it had a description.'], ['xo_stargrrl', 'aww. r u ok?? also hi'], ['moth_', 'noted'], ['', 'you write like my cousin. are you my cousin'], ['quizzerella', ':)'], ['webmaster_ray', 'Very interesting! I read this to Doreen. Regards, Ray'], ['lous_subs', 'Okay. Good'], ['xx_raventears_xx', 'finally someone said it. i do not know what it is but you said it']];
function schedule(p) {
  const t0 = p.t, txt = `${p.s} ${p.b} ${p.m} ${p.mu}`, prev = myPosts().flatMap(x => x.ar || []).map(a => a.x), out = [], r = k => hash(p.id + k + t0); const put = (c, min) => { if (c && !prev.includes(c[1]) && !out.some(o => o.u && o.u === c[0])) { out.push({ u: c[0], x: c[1], at: t0 + min * 60e3 }); } };
  if (p.where === 'question_a_day') { put(['hazel_asks', 'Good one. I\'m taking this for next week, I\'ll say it was you.'], 2 + r(1) * 3); put(['dennis_w_70', 'Pancakes.'], 4 + r(2) * 5); return out; }
  if (p.where === 'papersats') { put(['satellite_heart', 'yay, new person! check the tagboard on the main site too :)'], 2 + r(1) * 3); return out; }
  if (p.sec === 2) return out; if (p.sec === 1) { const f = Object.keys(me().friends || {}).filter(addedBack)[0]; if (f) put([f, 'I won\'t say anything.'], 3 + r(1) * 9); return out; }
  const hits = RULES.filter(x => x[0].test(txt)).map(x => [x[1], x[2]]).sort((a, b) => hash(a[1] + p.id) - hash(b[1] + p.id));
  if (myPosts().length === 0) { put(FIRST[Math.floor(r('f') * FIRST.length)], 1.2 + r(0)); if (hits[0]) put(hits[0], 4 + r(3) * 6); return out; }
  if (hits[0] && r('h') < .8) put(hits[0], 1.5 + r(3) * 5); if (hits[1] && r('i') < .5) put(hits[1], 15 + r(4) * 60);
  if (r('p') < .6) put(POOL[Math.floor(r('q') * POOL.length)], 3 + r(5) * 40); if (r('z') < .35) put(POOL[Math.floor(r('y') * POOL.length)], 600 + r(6) * 1400);
  return out.sort((a, b) => a.at - b.at);
}
function editor(action, v, { preview, err, edit } = {}) {
  const m = mine(), pv = preview ? `<table width="100%" class=bx cellpadding=10><tr><td><span class=sm><b>Preview</b></span><br><b>${esc(v.s) || '(no subject)'}</b><br><br>${smileys(autolink(safeHtml(v.b).replace(/\r?\n/g, '<br>')))}<br><br><span class=sm>${v.m ? `Current Mood: ${moodIcon(m, v.m)}${esc(v.m)}<br>` : ''}${v.mu ? `Current Music: ${esc(v.mu)}` : ''}</span></td></tr></table><br>` : '';
  return `${err ? `<p><font color="#cc0000"><b>${err}</b></font>` : ''}${pv}<form method=post action="${action}"><table cellpadding=4 cellspacing=0 border=0 class=bx><tr><td align=right><b>Date:</b></td><td>${fmt(edit ? new Date(v.t) : now(), 'l, F j, Y, g:i a')}</td></tr><tr><td align=right><b>Subject:</b></td><td><input type=text name=s size=52 maxlength=100 value="${esc(v.s || '')}"> <span class=sm>(optional)</span></td></tr><tr><td align=right valign=top><b>Entry:</b></td><td><input type=button value=" B " data-tag="b"> <input type=button value=" I " data-tag="i"> <input type=button value="Center" data-tag="center"> <input type=button value="Link" data-tag="a"> <span class=sm>a little HTML is fine</span><br><textarea name=b id="jot_body" rows=13 cols=62>${esc(v.b || '')}</textarea></td></tr><tr><td align=right><b>Mood:</b></td><td>${sel('m', { '': '(none)', ...Object.fromEntries(Object.keys(MOODS).map(k => [k, k])) }, v.m)} &nbsp; <b>Music:</b> <input type=text name=mu size=30 maxlength=80 value="${esc(v.mu || '')}"></td></tr><tr><td align=right><b>Who can see:</b></td><td>${sel('sec', { 0: 'Everybody (Public)', 1: 'Friends Only', 2: 'Just Me (Private)' }, v.sec || 0)}${edit ? '' : ` &nbsp; <b>Post to:</b> ${sel('where', { '': m.nick + ' (my journal)', ...Object.fromEntries(Object.keys(me().friends || {}).filter(k => ['question_a_day', 'papersats'].includes(k)).map(k => [k, k])) }, v.where || '')}`}</td></tr><tr><td></td><td><input type=submit name=go value="${edit ? 'Save Changes' : 'Update Journal'}"> <input type=submit name=preview value="Preview">${edit ? ' <input type=submit name=del value="Delete Entry">' : ''}</td></tr></table></form>`;
}
const fields = f => ({ s: String(f.s || '').slice(0, 100), b: String(f.b || '').slice(0, 12000), m: MOODS[f.m] ? f.m : '', mu: String(f.mu || '').slice(0, 80), sec: Number(f.sec) || 0, where: ['question_a_day', 'papersats'].includes(f.where) ? f.where : '' });
function update(req) {
  if (!me()) return { redirect: '/signup' }; const v = fields(req.form); let err = '';
  if (req.method === 'POST' && !req.form.preview) {
    if (!v.b.trim()) err = 'There isn\'t anything in the entry. That\'s allowed in life but not here.';
    else { const p = { id: 42000 + J.update('n', n => n + 7, 0), t: now().getTime(), ...v }; p.ar = schedule(p); J.update('posts', l => [p, ...l].slice(0, 200), []); return { redirect: `/users/${p.where || me().nick}/${p.id}.html` }; }
  }
  return site('JotJournal - Update Journal', `<p class=t>Update your journal</p>${editor('/update', v, { preview: !!req.form.preview && v.b.trim(), err })}<p class=sm>Press <b>Update Journal</b> one time. If it seems slow, that's Gerald. It went through.`);
}
function editentry(req) {
  const id = Number(req.query.id), p = myPosts().find(x => x.id === id); if (!me()) return { redirect: '/signup' }; if (!p) return site('JotJournal', '<p class=t>No such entry.</p>It may have been deleted. By you.');
  const url = '/editentry?id=' + id;
  if (req.method === 'POST') {
    if (req.form.really) { J.update('posts', l => l.filter(x => x.id !== id), []); return { redirect: `/users/${p.where || me().nick}/` }; }
    if (req.form.del) return site('JotJournal - Delete Entry', `<p class=t>Delete "${esc(p.s) || '(no subject)'}"?</p>It was posted ${fmt(new Date(p.t), DATE)}. Once it's gone it's gone; we don't keep a copy and neither does Gerald.<br><br><form method=post action="${url}"><input type=submit name=really value="Yes, delete it"></form><a href="/users/${me().nick}/${id}.html">No, leave it</a>`);
    const v = fields(req.form); if (req.form.preview) return site('JotJournal - Edit Entry', `<p class=t>Edit entry</p>${editor(url, { ...p, ...v }, { preview: true, edit: true })}`);
    if (v.b.trim()) { J.update('posts', l => l.map(x => (x.id === id ? { ...x, ...v, where: x.where } : x)), []); return { redirect: `/users/${p.where || me().nick}/${id}.html` }; }
  }
  return site('JotJournal - Edit Entry', `<p class=t>Edit entry</p>${editor(url, p, { edit: true })}`);
}
const AVS = ['star', 'moon', 'cat', 'duck', 'alien', 'bolt', 'eye', 'flame', 'flower', 'note', 'robot', 'skull'];
function manage(req) {
  const m = me(); if (!m) return { redirect: '/signup' }; let msg = '';
  if (req.method === 'POST') {
    const f = req.form;
    if (f.close) return site('JotJournal - Close Journal', `<p class=t>Close ${who(m.nick)}?</p>This deletes your journal and all ${myPosts().length} of your entries. Ann will wonder what happened.<br><br><form method=post action="/manage"><input type=submit name=reallyclose value="Yes, close my journal"></form><a href="/manage">Never mind</a>`);
    if (f.reallyclose) { J.set('me', null); J.set('posts', []); return site('JotJournal', '<p class=t>Your journal is closed.</p>Take care of yourself. If you come back we\'ll be at the same address. - Ann'); }
    J.set('me', { ...m, title: esc(String(f.title || '').slice(0, 60)) || m.nick, sub: esc(String(f.sub || '').slice(0, 90)), name: esc(String(f.name || '').slice(0, 40)), loc: esc(String(f.loc || '').slice(0, 60)), bio: esc(String(f.bio || '').slice(0, 1500)), ints: [...new Set(String(f.ints || '').toLowerCase().split(',').map(s => esc(s.trim().slice(0, 40))).filter(Boolean))].slice(0, 50), layout: SYS[f.layout] ? f.layout : 'plain', scheme: SCHEMES[f.scheme] ? f.scheme : 'legal', theme: THEMES[f.theme] ? f.theme : 'face', pic: AVS.includes(f.pic) ? `av/av_${f.pic}.gif` : m.pic });
    msg = `<p><font color="#2a7a2a"><b>Saved.</b></font> <a href="/users/${m.nick}/">See how it looks</a>.`;
  }
  const x = me(), fr = Object.keys(x.friends || {});
  return site('JotJournal - Manage', `<p class=t>Manage ${who(x.nick)}</p>${msg}<form method=post action="/manage"><table cellpadding=5 cellspacing=0 border=0 class=bx><tr><td align=right><b>Title:</b></td><td><input type=text name=title size=40 value="${x.title}"></td></tr><tr><td align=right>Subtitle:</td><td><input type=text name=sub size=40 value="${x.sub || ''}"></td></tr><tr><td align=right>Name:</td><td><input type=text name=name size=24 value="${x.name}"></td></tr><tr><td align=right>Location:</td><td><input type=text name=loc size=24 value="${x.loc || ''}"></td></tr><tr><td align=right valign=top>Bio:</td><td><textarea name=bio rows=4 cols=46>${x.bio || ''}</textarea></td></tr><tr><td align=right valign=top>Interests:</td><td><textarea name=ints rows=2 cols=46>${(x.ints || []).join(', ')}</textarea><br><span class=sm>commas between them</span></td></tr><tr><td align=right><b>Layout:</b></td><td>${sel('layout', SYS, x.layout)} &nbsp; <b>Colors:</b> ${sel('scheme', Object.fromEntries(Object.entries(SCHEMES).map(([k, s]) => [k, s.n])), x.scheme)}</td></tr><tr><td align=right>Mood icons:</td><td>${sel('theme', THEMES, x.theme)} &nbsp; ${Object.keys(THEMES).map(t => `<img src="mood_${t}_happy.gif" width=18 height=18 alt="${THEMES[t]}">`).join(' ')}</td></tr><tr><td align=right valign=top>Your picture:</td><td>${AVS.map((a, i) => `<label><input type=radio name=pic value="${a}"${x.pic === `av/av_${a}.gif` ? ' checked' : ''}><img src="av/av_${a}.gif" width=40 height=40 align=absmiddle></label>${i % 6 === 5 ? '<br>' : ' '}`).join('')}</td></tr><tr><td></td><td><input type=submit value="Save"> &nbsp; <input type=submit name=close value="Close Journal..."></td></tr></table></form><p><b>Friends:</b> ${fr.length ? fr.map(k => `${who(k)}${addedBack(k) ? ' (mutual)' : ''}`).join(', ') : 'none yet. Add people from their User Info page.'}`);
}
const say = (t, b) => site('JotJournal - ' + t, `<p class=t>${t}</p>${b}`);

const PAGES = {
  '/': home,
  '/signup': signup, '/update': update, '/editentry': editentry, '/manage': manage, '/interests': interests,
  '/welcome': () => { const m = me(); return m ? say(`Hello, ${m.nick}.`, `<p>Your journal is at <a href="/users/${m.nick}/"><b>http://www.jotjournal.com/users/${m.nick}/</b></a>. There is nothing in it, and it's yours.<p>Things people do next:<ol><li><a href="/update">Write something.</a> It doesn't need to be good. Nobody's first one is good. Ann has read about forty thousand of them.<li><a href="/manage">Pick some colors</a>.<li><a href="/random">Press Random</a> until you find somebody you'd want to sit next to, then add them from their User Info page.</ol>`) : { redirect: '/signup' }; },
  '/login': req => { const m = J.get('me', null), out = J.get('out', null), n = String(req.form.user || '').trim().toLowerCase(), p = String(req.form.pass || ''); if (req.method !== 'POST') return { redirect: '/' };
    if (out && out.nick === n && out.pass === p) { J.set('me', out); J.set('out', null); return { redirect: '/' }; } if (m && m.nick === n) return { redirect: '/' };
    return say('Log in', `<p><font color="#cc0000"><b>${!n ? 'You have to put a username.' : USERS.has(n) || (out && out.nick === n) ? 'That\'s not the password.' : `There is no journal called "${esc(n)}."`}</b></font>${USERS.has(n) ? `<p>If you are not ${show(n)}, that's the right result.` : ''}<p>If you don't have a journal, you can <a href="/signup">make one</a>. If you have one and can't get in, <a href="mailto:ann@jotjournal.com">write to Ann</a>.`); },
  '/logout': () => { const m = me(); if (m) { J.set('out', m); J.set('me', null); } return { html: say('Logged out', '<p>You\'re logged out. Your journal is still there. To get back in, type your username and password at the top of the page.'), noindex: true }; },
  '/latest': () => site('JotJournal - Latest Posts', `<p class=t>Latest public posts</p>${all().filter(e => T(e) <= now().getTime()).slice(0, 30).map(e => `<table width="100%" cellpadding=4 cellspacing=0 border=0><tr><td width=50 valign=top>${picOf(author(e), e.pic, 40)}</td><td valign=top>${who(author(e))}${USERS.get(e.u)?.comm ? ' in ' + who(e.u) : ''} <font class=sm color="#8a7a50">${ago(e)}</font><br><a href="/users/${e.u || me().nick}/${e.id}.html"><b>${e.s || '(no subject)'}</b></a><br>${snip(e, 220)}</td></tr></table><hr size=1 color="#e0d090">`).join('')}`),
  '/random': () => { const l = [...USERS.values()].filter(u => u.entries.length && u.nick !== 'jj_news'); return { redirect: `/users/${pick(l).nick}/` }; },
  '/communities': () => site('JotJournal - Communities', `<p class=t>Communities</p>A community is a journal a lot of people write in. Anyone can read one. To post in it, join from its info page and then pick it under "Post to" when you update.<br><br>${comms.map(u => bx(who(u.nick), `<b>${u.title}</b><br>${u.sub}<br><br><span class=sm>${u.friends.length + 211 * (u.nick.length % 7)} members, ${U(u.nick).entries.length} posts kept. Latest: <a href="/users/${u.nick}/${u.entries[0].id}.html">${u.entries[0].s}</a></span>`)).join('')}<p class=sm>There were more. In September we cleaned out the ones with no posts in two years (4,112 of them, 806 about the same hobbit).`),
  '/faq': () => say('Frequently Asked Questions', `<p><b>What is an online journal?</b><br>It's a diary, but other people can read it, and they write back. My mother asked me why anyone would want that. She has one now.<p><b>Is it the same as a blog?</b><br>A blog is mostly links. This is mostly you. People argue about this. See <a href="http://www.blogmill.com/">BlogMill</a> for the other side.<p><b>What does "friends only" mean?</b><br>Only the people on your friends list can read it. Everyone else sees a little lock. Being someone's friend on here doesn't mean they're yours. They have to add you too. Many people do, if you give them some time.<p><b>Somebody took me off their friends list. Why?</b><br>I don't know. We get this one every day and I have never known. - Ann<p><b>Can my mom read my journal?</b><br>If it's public, yes. If your mom is the one who pays the phone bill, assume yes.<p><b>How do I change my username?</b><br>You can't. Choose as though you'll be 30 one day.<p><b>I pressed Post and nothing happened so I pressed it six more times.</b><br>We know.<p><b>What is "glimble"?</b><br>See <a href="/users/jj_news/36120.html">this</a>.<p><b>Is Gerald a real server?</b><br>He's a beige tower under Wendell's desk in Bellingham with a fan pointed at him. He has a brother now, who does the pictures. The brother is called Other Gerald.`),
  '/about': () => say('About JotJournal', `<img src="jj_desk.jpg" width=260 height=195 align=right hspace=10 style="border:1px solid #b8a860" alt="The office"><p>Wendell started JotJournal in March 2001 so that he and five friends who'd all moved away from Bellingham could keep track of each other. Each of the five told somebody. That's the whole business history.<p>Ann came in because she kept emailing him about the spelling on the help pages. They have been married since last October, which she would like us to say was not because of the spelling.<p>There's no office. This is the kitchen table. Gerald's under it.<p>We've been asked if we'd sell. A man flew up from San Jose and took us to lunch, and he used the word "eyeballs" nine times (Ann kept count on a napkin). He was very nice. We had the soup.<p class=sm>Mail: JotJournal, PO Box 1124, Bellingham, WA`),
  '/paid': () => say('Paid Accounts', `<p>JotJournal is free and it's going to stay free. If you have $15 to spare, a paid account gets you:<ul><li>15 userpics in place of 3<li>your own style, if you can write one<li>a faster line to Gerald (it's the same line, but you go first)<li>our thanks, in writing. Ann does the envelopes by hand.</ul><p>Send a check or money order for $15 to <b>JotJournal, PO Box 1124, Bellingham, WA</b> with your username on the memo line. We don't take credit cards yet. It takes about a week, longer if it's salmon season.<p>People who can't pay and want one should just write to us. We've never turned one down.`),
  '/terms': () => say('Terms & Privacy', `<p><b>What's yours:</b> everything you write.<p><b>What's ours:</b> the yellow.<p><b>What you can't do:</b> threaten people, post someone else's phone number, or pretend to be somebody's ex.<p><b>What we know about you:</b> your username, your password (scrambled), and your email if you gave it. We don't sell it. A company offered us four cents each.<p><b>If you're under 13</b> you need a parent's OK and we do actually call.<p><b>If we shut down</b> we'll give you 90 days and a way to take your journal with you. This is a promise from two people with a mortgage.`),
};
function route(req) {
  const p = req.path.replace(/\/+$/, ''); if (PAGES[p]) return PAGES[p](req);
  let m = p.match(/^\/(?:users|community|~)\/?([\w-]+)(?:\/(.*))?$/i); if (!m) return null;
  const u = U(m[1]), r = (m[2] || '').replace(/\.html$|\/$/, '');
  if (!u) return { status: 404, html: say('Unknown Journal', `<p>There's no user "${esc(m[1])}." They may have deleted their journal, or spelled it differently. People are fond of underscores.<p><a href="/random">Try a random one</a>.`) };
  if (!r) return recent(u, req); if (r === 'calendar' || r === 'archive') return calendar(u); if (r === 'info') return info(u, req); if (r === 'friends') return friendsPage(u);
  if ((m = r.match(/^(\d{4})\/(\d{1,2})$/))) return month(u, +m[1], +m[2]);
  if (/^\d+$/.test(r)) return entryPage(u, r, req); return null;
}
export default {
  assets: 'assets/sites/jotjournal',
  pages: Object.fromEntries(Object.entries(PAGES).filter(([k]) => !/^\/(random|logout|login|welcome|editentry|manage|update)$/.test(k))),
  route,
  crawl: () => [...USERS.values()].flatMap(u => [`/users/${u.nick}/`, `/users/${u.nick}/info`, ...u.entries.map(e => `/users/${u.nick}/${e.id}.html`)]),
  notFound: req => say('Not Found', `<p>Gerald looked for <b>${esc(req.path)}</b> and it isn't here.<p><a href="/">Home</a>`),
  mount(doc, env) {
    const bx = doc.getElementById('replybox');
    if (bx) doc.querySelectorAll('a[data-re]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); doc.getElementById('re_parent').value = a.dataset.re; doc.getElementById('re_title').textContent = `Reply to ${a.dataset.who}:`; a.closest('table').parentNode.after(bx); bx.style.margin = '0 0 12px 22px'; const t = bx.querySelector('textarea'); t.focus(); bx.scrollIntoView({ block: 'center' }); }));
    const ta = doc.getElementById('jot_body');
    if (ta) doc.querySelectorAll('[data-tag]').forEach(b => b.addEventListener('click', async () => {
      const t = b.dataset.tag, [s, e] = [ta.selectionStart, ta.selectionEnd], mid = ta.value.slice(s, e); let open = `<${t}>`;
      if (t === 'a') { const u = await env.prompt('Link to what address?', 'http://'); if (!u || u === 'http://') return; open = `<a href="${u}">`; }
      ta.value = ta.value.slice(0, s) + open + (mid || (t === 'a' ? 'link' : '')) + `</${t}>` + ta.value.slice(e); ta.focus(); ta.selectionStart = ta.selectionEnd = s + open.length + mid.length;
    }));
  },
};
