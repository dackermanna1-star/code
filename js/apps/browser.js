// Internet Wanderer 6 — the browser. Pages are written into a same-origin, quirks-mode iframe with document.write,
// arriving in chunks the way they really did. Sites never run their own <script>; interactive ones get a mount() hook.
import { h, esc, asset, sleep, rnd, clamp } from '../core/dom.js';
import { store } from '../core/store.js';
import { bus } from '../core/bus.js';
import { icon, iconUrl } from '../core/icons.js';
import { sound, soundCfg } from '../core/sound.js';
import { now, fmt } from '../core/clock.js';
import { fs } from '../core/fs.js';
import { request, normalizeUrl, looksLikeUrl } from '../net/internet.js';
import { openWindow, pt, windows } from '../shell/wm.js';
import { menubar, showMenu, closeMenus } from '../shell/menus.js';
import { msgbox, prompt, fileDialog, button } from '../shell/dialogs.js';
import { net } from '../net/connection.js';
import { startDownload } from './download.js';
import { launch } from './registry.js';
import { playTune } from '../core/tunes.js';

export const HOME = () => store.get('browser.home', 'http://www.compuwave.net/');
const DEFAULT_FAVS = [
  { t: 'CompuWave Online', u: 'http://www.compuwave.net/' }, { t: 'Pigeon', u: 'http://www.pigeonsearch.com/' }, { t: 'Zowie!', u: 'http://www.zowie.com/' },
  { t: 'The Basement', u: 'http://www.thebasementboards.com/' }, { t: 'Boredom Bunker - Free Games', u: 'http://www.boredombunker.com/' },
  { f: 'Music', kids: [{ t: 'The Paper Satellites', u: 'http://www.papersatellites.com/' }, { t: 'MP3 Shack', u: 'http://www.mp3shack.com/' }] },
  { f: 'Read later', kids: [{ t: 'Cubicle Squid', u: 'http://www.cubiclesquid.com/' }, { t: 'The Lost Glove Archive', u: 'http://www.geoplots.com/MuseumMile/Annex/88/' }] },
];
const LINKS = [['Customize Links', 'http://www.casement-software.com/links'], ['Free Games', 'http://www.boredombunker.com/'], ['Pigeon', 'http://www.pigeonsearch.com/'], ['Random Page', 'http://www.webringer.org/random']];
export const favs = () => store.get('favs', DEFAULT_FAVS);
const setFavs = f => { store.set('favs', f); bus.emit('favs'); };
const visited = () => store.get('visited', {});
const markVisited = (u, t) => store.update('visited', v => { v[u.split('#')[0]] = 1; const k = Object.keys(v); if (k.length > 900) k.slice(0, 200).forEach(x => delete v[x]); return v; }, {});

// ── asset rewriting: what authors wrote → where the file really lives ─────────
const RED = () => iconUrl('redx');
function assetFor(src, site) {
  src = src.replace(/&amp;/g, '&').trim();
  if (/^(data:|blob:|#|about:)/.test(src)) return src;
  if (/broken/i.test(src)) return null;
  if (src.startsWith('lib/')) return asset('assets/' + src);
  if (/^(wall|av|ui)\//.test(src)) return asset('assets/' + src);
  if (src.startsWith('assets/')) return asset(src);
  const base = src.split(/[?#]/)[0].split('/').pop();
  return asset(`${(site && site.assets) || 'assets/sites/misc'}/${base}`);
}
function rewrite(html, site) {
  html = html.replace(/(<(?:img|input|body|table|td|th|tr|frame|embed)\b[^>]*?\s)(src|background|lowsrc)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>"']+))/gi, (m, pre, at, _q, a, b, c) => {
    if (/^<frame/i.test(pre)) return m;
    const s = a ?? b ?? c, u = assetFor(s, site);
    return u === null ? `${pre}data-broken=1 ${at}="${RED()}"` : `${pre}${at}="${u}" data-o="${esc(s)}"`;
  });
  html = html.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, (m, q, s) => { const u = assetFor(s, site); return u ? `url('${u}')` : 'none'; });
  return html.replace(/:visited/gi, '.vstd').replace(/<bgsound/gi, '<meta data-bgsound').replace(/<\/?(script|noscript)\b[^>]*>/gi, x => (/^<\//.test(x) ? '-->' : '<!--'));
}
function pageCss(html) {
  const c = n => (html.match(new RegExp('scrollbar-' + n + '-color\\s*:\\s*([^;"\'}]+)', 'i')) || [])[1];
  const face = c('face') || c('base'), track = c('track') || face, arrow = c('arrow') || '#000', hi = c('highlight') || c('3dlight') || '#fff', shd = c('shadow') || c('darkshadow') || '#444';
  const vl = (html.match(/<body[^>]*\bvlink\s*=\s*["']?([^"'\s>]+)/i) || [])[1] || '#800080';
  const arr = (d) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16'><path d='${d}' fill='${arrow.trim()}'/></svg>`)}")`;
  const sb = face ? `::-webkit-scrollbar{width:16px;height:16px;background:${track}}::-webkit-scrollbar-thumb,::-webkit-scrollbar-button:single-button{background-color:${face};border:1px solid;border-color:${hi} ${shd} ${shd} ${hi}}::-webkit-scrollbar-button:single-button{width:16px;height:16px;background-repeat:no-repeat;background-position:center}::-webkit-scrollbar-button:vertical:decrement{background-image:${arr('M4 10h8L8 6z')}}::-webkit-scrollbar-button:vertical:increment{background-image:${arr('M4 6h8l-4 4z')}}::-webkit-scrollbar-button:horizontal:decrement{background-image:${arr('M10 4v8L6 8z')}}::-webkit-scrollbar-button:horizontal:increment{background-image:${arr('M6 4v8l4-4z')}}::-webkit-scrollbar-corner{background:${face}}` : SCROLL();
  const cur = getComputedStyle(document.documentElement);
  return `<style>${sb}html{cursor:${cur.getPropertyValue('--cur-arrow') || 'default'}}a[href],a[href] *,area,label,input[type=submit],input[type=button],input[type=image],button,select{cursor:${cur.getPropertyValue('--cur-hand') || 'pointer'}}input[type=text],input[type=password],textarea,input:not([type]){cursor:${cur.getPropertyValue('--cur-text') || 'text'}}a:link{color:#00f}a.vstd{color:${vl}}body{${document.body.classList.contains('noaa') ? '-webkit-font-smoothing:none;' : ''}}img[src*=".gif"]{image-rendering:pixelated}blink,.blink{animation:_b 1s steps(1) infinite}@keyframes _b{50%{visibility:hidden}}._w{clip-path:inset(0 0 100% 0)}input,select,textarea,button{font-size:13.33px}img[data-broken]{object-fit:none;object-position:3px 3px;border:1px solid #808080;border-right-color:#ddd;border-bottom-color:#ddd;background:#fff;min-width:28px;min-height:30px;font:11px Tahoma}input[type=submit],input[type=button],input[type=reset],button{-webkit-appearance:none;appearance:none;border:2px outset #f0f0f0;background:#ece9d8;color:#000;padding:1px 8px;border-radius:0}input[type=submit]:active,input[type=button]:active,button:active{border-style:inset}input[type=text],input[type=password],input:not([type]),textarea{-webkit-appearance:none;appearance:none;border:2px inset #ddd;border-radius:0;padding:1px 2px;background-color:#fff;outline:0}::selection{background:#316ac5;color:#fff}@media(prefers-reduced-motion:reduce){blink,.blink{animation:none}}</style>`;
}
let _scroll = null;
function SCROLL() { if (_scroll == null) { _scroll = ''; for (const s of document.styleSheets) try { for (const r of s.cssRules) if (r.selectorText && r.selectorText.includes('::-webkit-scrollbar')) _scroll += r.cssText; } catch { /* ignore */ } } return _scroll; }

// ── built-in pages ────────────────────────────────────────────────────────────
const errPage = (title, head, body, foot) => `<html><head><title>${title}</title></head><body bgcolor=white style="margin:26px 30px"><table width=430 cellpadding=3 cellspacing=5 border=0><tr><td align=left valign=middle width=360 style="font:13pt/15pt verdana"><img src="${iconUrl('dlg-info')}" width=32 height=32 align=left hspace=6>${head}</td></tr><tr><td style="font:8pt/11pt verdana">${body}<hr color="#C0C0C0" noshade><p>${foot}<br>Internet Wanderer</td></tr></table></body></html>`;
const CANT = (host) => errPage('The page cannot be displayed', 'The page cannot be displayed', `The page you are looking for is currently unavailable. The Web site might be experiencing technical difficulties, or you may need to adjust your browser settings.<hr color="#C0C0C0" noshade><p>Please try the following:<ul><li>Click the <a href="about:refresh">Refresh</a> button, or try again later.</li><li>If you typed the page address in the Address bar, make sure that it is spelled correctly.</li><li>To check your connection settings, open <b>Network Connections</b> in Control Panel. Your settings should match those provided by your Internet service provider (ISP).</li><li>Somebody else in the house may be using the telephone.</li><li>Click the <a href="about:back">Back</a> button to try another link, or look for it with <a href="http://www.pigeonsearch.com/search?q=${encodeURIComponent((host || '').replace(/^www\.|\.\w+$/g, ''))}">Pigeon</a>.</li></ul>`, 'Cannot find server or DNS Error');
const OFFLINE = () => errPage('Cannot find server', 'You are not connected to the Internet', `Internet Wanderer could not open this page because this computer is <b>offline</b>.<hr color="#C0C0C0" noshade><p>Please try the following:<ul><li><a href="about:connect"><b>Connect to CompuWave Online</b></a> and load this page again.</li><li>Check that the telephone cord is plugged into the modem and the wall.</li><li>Make sure nobody is on the phone.</li></ul>`, 'Error 678: There is no dial tone');
const CANCELED = () => errPage('Navigation Canceled', 'Navigation to the webpage was canceled', 'What you can try:<ul><li><a href="about:refresh">Refresh</a> the page.</li></ul>', 'Action canceled');
const BLANK = '<html><head><title>about:blank</title></head><body bgcolor=white></body></html>';

export function openBrowser(url, opts = {}) {
  const B = { hist: [], pos: -1, loading: 0, zoom: store.get('browser.text', 1), url: '', title: '', html: '', side: null, clean: [], timers: new Set(), visible: true };
  const chrome = opts.popup !== true, FF = opts.skin === 'ferret', NAME = FF ? 'FireFerret' : 'Internet Wanderer';
  const frame = h('iframe', { title: 'Web page' });
  const addr = h('input', { type: 'text', spellcheck: false, autocomplete: 'off', 'aria-label': 'Address' });
  const pico = h('span', icon('file-html', 16)), throb = h('div.br-throb', icon(FF ? 'ferret' : 'browser', 30));
  const T = (ic, text, tip, run, cls = '') => h('button.tbtn' + cls, { type: 'button', title: tip, tabindex: -1, onclick: run }, icon(ic, 24), text ? h('span', text) : null);
  const bBack = T('back', 'Back', 'Back', () => go(-1)), bFwd = T('forward', '', 'Forward', () => go(1));
  const ddB = h('button.tbtn.dd', { type: 'button', tabindex: -1, 'aria-label': 'Back list', onclick: e => histMenu(e, -1) }, '▼'), ddF = h('button.tbtn.dd', { type: 'button', tabindex: -1, 'aria-label': 'Forward list', onclick: e => histMenu(e, 1) }, '▼');
  const sIcon = h('span', { style: 'width:22px;padding:2px 3px' }), sText = h('span.grow', 'Done'), sBar = h('i'), sProg = h('span', { style: 'width:110px' }, h('div.pbar', { style: 'width:100px;height:12px;visibility:hidden' }, sBar)), sZone = h('span', { style: 'width:110px' }, icon('globe', 16), 'Internet');
  const side = h('div'); const linksBar = h('div.br-links', 'Links ', LINKS.map(([t, u]) => h('button.tbtn', { type: 'button', tabindex: -1, onclick: () => nav(u) }, icon('file-html', 16), t)));
  const info = h('div.infobar', icon('shield', 16), h('span'));
  const main = h('div.br-main', side, h('div.br-view', frame));
  const content = h('div', { style: 'flex:1;display:flex;flex-direction:column;min-height:0' },
    chrome && menubar([['&File', fileMenu], ['&Edit', editMenu], ['&View', viewMenu], ['F&avorites', favMenu], ['&Tools', toolMenu], ['&Help', helpMenu]]),
    chrome && h('div.br-tools', bBack, ddB, bFwd, ddF, T('stop', '', 'Stop', stop), T('refresh', '', 'Refresh', () => refresh()), T('home', '', 'Home', () => nav(HOME())), h('i.tsep'),
      T('magnify', 'Search', 'Search', () => toggleSide('search')), T('star', 'Favorites', 'Favorites', () => toggleSide('favs')), T('history', '', 'History', () => toggleSide('history')), h('i.tsep'),
      T('mail', '', 'Mail', () => launch('mail')), T('printer', '', 'Print', print), T('blip', '', 'Messenger', () => launch('blip')), throb),
    chrome && h('div.br-addr', h('span', 'Address'), h('div.br-box.sunken', pico, addr, h('span.dd', { onclick: addrMenu }, '▼')), h('button.tbtn', { type: 'button', style: 'padding:1px 5px', tabindex: -1, onclick: () => nav(addr.value, { typed: true }) }, icon('go', 18), 'Go')),
    chrome && linksBar, info, main, (chrome || opts.status) && h('div.statusbar', sIcon, sText, sProg, sZone));
  if (chrome && !store.get('browser.links', true)) linksBar.style.display = 'none';

  const W = openWindow({
    app: 'browser', title: NAME, icon: FF ? 'ferret' : 'browser', cls: FF ? 'ferret' : '', w: opts.w || Math.min(880, innerWidth), h: opts.h || 640, minW: 260, minH: 160, content, x: opts.x, y: opts.y, maximized: opts.maximized,
    onClosed() { teardown(); B.dead = true; bus.emit('browser:close', B); }, onVisible: v => { B.visible = v; }, onFocus: () => { B.focused = true; }, onBlur: () => { B.focused = false; },
  });
  Object.assign(B, { win: W, frame, nav, go, refresh, popup: !chrome });
  addr.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); nav(addr.value, { typed: true }); addr.blur(); } else if (e.key === 'Escape') { addr.value = B.url; } });
  addr.addEventListener('focus', () => setTimeout(() => addr.select(), 0));
  W.el.addEventListener('keydown', keys);

  const doc = () => frame.contentDocument;
  const status = t => { sText.textContent = t || ''; };
  const prog = p => { sBar.parentElement.style.visibility = p == null ? 'hidden' : ''; if (p != null) sBar.style.width = p + '%'; };

  // ── navigation ──
  async function nav(raw, o = {}) {
    let u = String(raw || '').trim(); if (!u) return;
    if (/^[a-z]:\\/i.test(u) || /^(my computer|my documents|recycle bin|control panel)$/i.test(u)) { launch(/control/i.test(u) ? 'control' : 'explorer', { path: /recycle/i.test(u) ? '/Recycle Bin' : /documents/i.test(u) ? '/My Documents' : /^c/i.test(u) ? '/C:' : '/' }); return; }
    if (o.typed && !looksLikeUrl(u)) u = /\s|^[^.]+$/.test(u) ? 'http://www.pigeonsearch.com/search?q=' + encodeURIComponent(u) : u;
    if (/^javascript:/i.test(u)) { if (/history\.(back|go\(-1\))/.test(u)) go(-1); else if (/close/.test(u)) W.close(); else if (/print/.test(u)) print(); else if (/forward/.test(u)) go(1); return; }
    if (/^mailto:/i.test(u)) return launch('mail', u.length > 7 ? { compose: u.slice(7) } : {});
    if (/^blip:/i.test(u)) return launch('blip', { add: u.slice(5).replace(/^\/*(add\?)?/, '') });
    if (/^irc:/i.test(u)) return launch('irc', { join: '#' + (u.split('#')[1] || u.split('/').pop() || 'lobby') });
    if (u === 'about:refresh') return refresh(); if (u === 'about:back') return go(-1);
    if (u === 'about:connect') { launch('dialup', { then: () => refresh() }); return; }
    if (!/^about:/.test(u)) { const n = normalizeUrl(u, B.url.startsWith('http') ? B.url : undefined); if (!n) { await msgbox({ title: 'Internet Wanderer', icon: 'error', text: `Cannot find '${u}'. Make sure the path or Internet address is correct.`, parent: W }); return; } u = n; }
    // same-page anchor
    const [pu, hash] = u.split('#');
    if (hash != null && pu === B.url.split('#')[0] && !o.method && B.html) { scrollTo(hash); return; }
    await load(u, o);
  }
  async function load(u, o = {}) {
    const id = ++B.loading; if (!o.silent) sound.play('nav');
    saveScroll(); busy(true); addr.value = o.from && !o.push ? addr.value : u; status(`Opening page ${u}...`); prog(5); info.classList.remove('on');
    let res;
    if (/^about:/.test(u)) res = { url: u, html: BLANK, title: 'about:blank', status: 200 };
    else if (!net.online) { if (!opts.noDial && net.mode === 'dialup') { opts.noDial = true; launch('dialup', { then: () => refresh() }); } await sleep(300); res = { url: u, html: OFFLINE(), title: 'Cannot find server', status: 0, err: true }; }
    else if (o.cached) res = o.cached;
    else {
      const host = (u.match(/^https?:\/\/([^/:]+)/) || [])[1] || '';
      status(`Finding site: ${host}`); await sleep(net.latency(.3)); if (id !== B.loading) return;
      status(`Connecting to site ${[207, 64, 12, 198][host.length % 4]}.${40 + host.length * 3}.${host.charCodeAt(4) % 250}.${host.charCodeAt(6) % 250 || 7}`); prog(12);
      const [r] = await Promise.all([request(u, { method: o.method, form: o.form, referrer: B.url }), sleep(net.latency(.7))]); res = r;
      if (id !== B.loading) return;
      if (!res || res.error) { if (!res || res.error === 'timeout') { status('Web site found. Waiting for reply...'); await sleep(net.latency(2)); if (id !== B.loading) return; } res = { url: u, html: CANT(host), title: 'The page cannot be displayed', status: 0, err: true }; }
    }
    if (res.download) { busy(false); status('Done'); prog(null); addr.value = B.url; startDownload({ ...res.download, from: (res.url.match(/\/\/([^/]+)/) || [])[1] }, W); return; }
    if (res.close) { W.close(); return; }
    await show(res, id, o);
  }
  function teardown() {
    for (const f of B.clean.splice(0)) try { f(); } catch (e) { console.error(e); }
    for (const t of B.timers) { clearInterval(t); clearTimeout(t); cancelAnimationFrame(t); } B.timers.clear();
  }
  async function show(res, id, o) {
    teardown();
    const finalUrl = res.url + (o.hash || '');
    if (o.move != null) B.pos = o.move; else if (!o.replace && !(B.pos >= 0 && B.hist[B.pos].url === finalUrl && o.method !== 'POST')) { B.hist.splice(B.pos + 1); B.hist.push({ url: finalUrl }); B.pos = B.hist.length - 1; if (B.hist.length > 60) { B.hist.shift(); B.pos--; } }
    else if (B.pos < 0) { B.hist.push({ url: finalUrl }); B.pos = 0; }
    Object.assign(B.hist[B.pos], { url: finalUrl, title: res.title, post: o.method === 'POST' });
    B.url = finalUrl; B.title = res.title; B.html = res.html; B.res = res; addr.value = finalUrl;
    W.setTitle(`${dec(res.title)} - ${NAME}`); bBack.disabled = ddB.disabled = B.pos <= 0; bFwd.disabled = ddF.disabled = B.pos >= B.hist.length - 1;
    if (!res.err && /^http/.test(finalUrl)) { markVisited(finalUrl); logHistory(finalUrl, dec(res.title)); bus.emit('visit', { url: finalUrl, title: dec(res.title), site: res.meta }); }
    status(`(1 item remaining) Opening page ${finalUrl}...`); prog(30);

    const d = doc(); d.open();
    const html = rewrite(res.html, res.site), head = pageCss(res.html), i = html.search(/<head[^>]*>/i);
    let full = i >= 0 ? html.replace(/<head[^>]*>/i, m => m + head) : head + html;
    const quick = o.cached || net.mode !== 'dialup';
    const pre = full.search(/<body|<frameset/i); let p = pre > 0 ? full.indexOf('>', pre) + 1 : Math.min(full.length, 1200);
    d.write(full.slice(0, p)); wire(d);
    if (quick) d.write(full.slice(p));
    else { const step = Math.max(1800, full.length / 14); while (p < full.length) { let q = Math.min(full.length, p + step); const gt = full.indexOf('>', q); q = gt < 0 ? full.length : gt + 1; d.write(full.slice(p, q)); p = q; prog(30 + 35 * p / full.length); if (p < full.length) { await sleep(rnd(50, 130)); if (id !== B.loading) { d.close(); return; } } } }
    d.close();
    finish(d, res, o, id);
  }
  const dec = s => { const t = document.createElement('textarea'); t.innerHTML = String(s || '').replace(/<[^>]*>/g, ''); return t.value.replace(/\s+/g, ' ').trim(); };

  function finish(d, res, o, id) {
    if (d.body && B.zoom !== 1) d.body.style.zoom = B.zoom;
    markLinks(d);
    d.querySelectorAll('img').forEach(im => im.addEventListener('error', () => { if (!im.dataset.broken) { im.dataset.broken = 1; im.src = RED(); } }, { once: true }));
    frames(d, res);
    if (d.fonts) { /* system fonts only */ }
    if (res.mount) try { const off = res.mount(d, env(d, res), res); if (typeof off === 'function') B.clean.push(off); } catch (e) { console.error('mount failed', res.url, e); }
    const bg = d.querySelector('[data-bgsound]'); if (bg && soundCfg().pageMusic && !soundCfg().mute) { const s = bg.getAttribute('src').split('/').pop().replace(/\.(mid|midi|wav)$/i, ''); const t = setTimeout(() => { const stop = playTune(s, { loop: !/^[1-9]/.test(bg.getAttribute('loop') || '-'), vol: .45 }); if (stop) B.clean.push(stop); }, 700); B.timers.add(t); }
    images(d, o, id);
    const ht = (res.url.split('#')[1]); if (ht) scrollTo(ht); else if (o.scroll) d.scrollingElement && frame.contentWindow.scrollTo(0, o.scroll);
  }
  // Pictures come down the wire top to bottom, a couple at a time.
  function images(d, o, id) {
    const done = () => { if (id === B.loading) { busy(false); status(B.res && B.res.err ? 'Done, but with errors on page.' : 'Done'); prog(null); B.ready = true; bus.emit('page', B); } };
    if (o.cached || net.mode !== 'dialup') { const t = setTimeout(done, o.cached ? 20 : 120 + Math.min(400, d.images.length * 14)); B.timers.add(t); prog(90); return; }
    const list = [...d.images].filter(i => !i.dataset.broken && !i.closest('marquee') && (i.width > 24 || i.height > 24 || !i.complete)).slice(0, 60); let left = list.length;
    if (!left) return done();
    list.forEach(i => i.classList.add('_w')); let k = 0;
    const next = () => {
      const im = list[k++]; if (!im) return;
      const area = Math.max(300, (im.width || 80) * (im.height || 60)), steps = clamp(Math.round(area / 5200), 1, 14); let s = 0;
      const tick = () => {
        B.timers.delete(t); if (id !== B.loading || B.dead) return;
        s++; im.style.clipPath = s >= steps ? '' : `inset(0 0 ${100 - s / steps * 100}% 0)`; if (s === 1) im.classList.remove('_w');
        if (s >= steps) { im.style.clipPath = ''; left--; status(left ? `(${left} item${left > 1 ? 's' : ''} remaining) Downloading picture http://${(B.url.split('/')[2])}/${(im.dataset.o || '').replace(/^lib\//, 'images/')}...` : 'Done'); prog(65 + 35 * (1 - left / list.length)); if (!left) done(); else next(); return; }
        t = setTimeout(tick, rnd(45, 110)); B.timers.add(t);
      };
      let t = setTimeout(tick, 30); B.timers.add(t);
    };
    next(); next(); next();
  }
  function frames(d, res) {
    d.querySelectorAll('frame,iframe').forEach(async f => {
      const src = f.getAttribute('src'); if (!src || f.dataset.done) return; f.dataset.done = 1;
      f.removeAttribute('src'); loadFrame(f, new URL(src, res.url).href);
    });
  }
  async function loadFrame(f, u, o = {}) {
    const r = await request(u, { ...o, referrer: B.url }); if (!r || B.dead || !f.contentDocument) return;
    if (r.download) return startDownload(r.download, W);
    const d = f.contentDocument, html = rewrite(r.html || '', r.site), i = html.search(/<head[^>]*>/i), head = pageCss(r.html || '');
    d.open(); d.write(i >= 0 ? html.replace(/<head[^>]*>/i, m => m + head) : head + html); d.close(); d._url = r.url; wire(d, f); markLinks(d);
    if (r.mount) try { const off = r.mount(d, env(d, r), r); if (typeof off === 'function') B.clean.push(off); } catch (e) { console.error(e); }
  }
  const markLinks = d => { const v = visited(); d.querySelectorAll('a[href]').forEach(a => { const u = resolve(a.getAttribute('href'), d); if (u && v[u.split('#')[0]]) a.classList.add('vstd'); }); };
  const resolve = (hr, d) => { const b = (d && d._url) || B.url; return normalizeUrl(hr, b && b.startsWith('http') ? b : undefined); };
  function scrollTo(name) { const d = doc(); const t = name && (d.getElementById(name) || d.getElementsByName(name)[0]); if (t) t.scrollIntoView(); else if (!name || name === 'top') frame.contentWindow.scrollTo(0, 0); }
  function saveScroll() { if (B.pos >= 0 && doc() && doc().scrollingElement) B.hist[B.pos].scroll = Math.max(doc().scrollingElement.scrollTop, doc().body ? doc().body.scrollTop : 0); }
  function go(n) {
    const p = B.pos + n; if (p < 0 || p >= B.hist.length) return; saveScroll(); const e = B.hist[p];
    sound.play('nav'); load(e.url, { move: p, scroll: e.scroll, silent: true, instant: true });
  }
  function refresh() { const e = B.hist[B.pos]; if (e) { saveScroll(); load(e.url, { move: B.pos, scroll: e.scroll }); } }
  function stop() {
    if (!B.busy) return; B.loading++; busy(false); prog(null); status('Done'); teardownLoad();
    if (B.pos < 0) { const d = doc(); d.open(); d.write(CANCELED()); d.close(); wire(d); }
  }
  function teardownLoad() { const d = doc(); d && d.querySelectorAll('._w').forEach(i => { i.src = RED(); i.dataset.broken = 1; i.classList.remove('_w'); }); d && [...d.images].forEach(i => { i.style.clipPath = ''; }); }
  function busy(b) { B.busy = b; B.ready = !b; throb.classList.toggle('on', b); sIcon.replaceChildren(icon(b ? 'globe' : 'file-html', 16)); }

  // ── wiring a freshly written document ──
  function wire(d, sub) {
    const go2 = (a, e) => {
      const hr = a.getAttribute('href'); if (hr == null) return; e.preventDefault();
      if (/^javascript:\s*(void|;|$)/i.test(hr)) return;
      if (hr === '#' ) return scrollIn(d, '');
      if (hr[0] === '#') return scrollIn(d, hr.slice(1));
      const u = resolve(hr, d) || hr; a.classList.add('vstd');
      const tg = a.getAttribute('target');
      if (e.shiftKey || tg === '_blank' || tg === '_new') { openBrowser(u); return; }
      if (tg && !/^_(top|parent|self)$/.test(tg)) { const f = doc().querySelector(`frame[name="${tg}"],iframe[name="${tg}"]`); if (f) { sound.play('nav'); return loadFrame(f, u); } }
      if (sub && tg !== '_top' && tg !== '_parent') { sound.play('nav'); return loadFrame(sub, u); }
      nav(u);
    };
    d.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href],area[href]'); if (a) go2(a, e); });
    d.addEventListener('submit', e => {
      e.preventDefault(); const f = e.target, fd = {}; new FormData(f, e.submitter && e.submitter.name ? e.submitter : undefined).forEach((v, k) => { fd[k] = k in fd && typeof v === 'string' ? [].concat(fd[k], v) : v; });
      const act = resolve(f.getAttribute('action') || (d._url || B.url).split('?')[0], d), m = (f.getAttribute('method') || 'get').toUpperCase();
      const target = f.getAttribute('target');
      if (m === 'GET') { const u = new URL(act); u.search = new URLSearchParams(Object.entries(fd).flatMap(([k, v]) => [].concat(v).map(x => [k, x]))).toString(); if (target === '_blank') openBrowser(u.href); else if (sub) loadFrame(sub, u.href); else nav(u.href); }
      else if (sub) loadFrame(sub, act, { method: m, form: fd }); else nav(act, { method: m, form: fd });
    });
    d.addEventListener('mouseover', e => { const a = e.target.closest && e.target.closest('a[href],area[href]'); if (a) { const s = a.getAttribute('onmouseover_status') || a.dataset.status; status(s || resolve(a.getAttribute('href'), d)); } else if (!B.busy) status('Done'); });
    d.addEventListener('pointerdown', () => { closeMenus(); W.focus(); }, true);
    d.addEventListener('contextmenu', e => { e.preventDefault(); pageMenu(e, d, sub); });
    for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel']) d.addEventListener(ev, () => window.__poke && window.__poke(), { passive: true });
    d.addEventListener('keydown', e => { sound.typing2 = 0; if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) sound.typing(e); keys(e, true); });
    d.addEventListener('dragstart', e => e.preventDefault());
  }
  const scrollIn = (d, n) => { const t = n && (d.getElementById(n) || d.getElementsByName(n)[0]); if (t) t.scrollIntoView(); else d.defaultView.scrollTo(0, 0); };

  /** What a site's mount(doc, env) gets. Every timer is cleaned up on navigation and paused when the window is hidden. */
  function env(d, res) {
    const E = {
      win: W, doc: d, url: res.url, nav: u => nav(u), status, sound: n => sound.play(n), user: store.get('user', {}),
      popup: (u, o = {}) => popup(new URL(u, res.url).href, o), alert: (text, o = {}) => msgbox({ title: 'Internet Wanderer', icon: 'warning', text, parent: W, ...o }), prompt: (text, value = '') => prompt({ title: 'Internet Wanderer User Prompt', text, value, parent: W }),
      confirm: text => msgbox({ title: 'Internet Wanderer', icon: 'question', text, buttons: ['OK', 'Cancel'], parent: W }).then(i => i === 0),
      every(ms, fn) { const t = setInterval(() => { if (B.visible && !document.hidden) fn(); }, ms); B.timers.add(t); return () => { clearInterval(t); B.timers.delete(t); }; },
      after(ms, fn) { const t = setTimeout(() => { B.timers.delete(t); fn(); }, ms); B.timers.add(t); return () => clearTimeout(t); },
      frame(fn) { let on = true, id = 0, last = 0; const tick = ts => { if (!on) return; id = requestAnimationFrame(tick); if (!B.visible || document.hidden) { last = 0; return; } const dt = last ? Math.min(.05, (ts - last) / 1000) : 1 / 60; last = ts; fn(dt, ts); }; id = requestAnimationFrame(tick); const off = () => { on = false; cancelAnimationFrame(id); }; B.clean.push(off); return off; },
      tune: (id, o) => { const s = playTune(id, o); if (s) B.clean.push(s); return s; }, onLeave: fn => B.clean.push(fn), focused: () => B.focused !== false && B.visible, launch, $: s => d.querySelector(s), $$: s => [...d.querySelectorAll(s)], download: x => startDownload(x, W), refresh,
    };
    return E;
  }
  function popup(u, o = {}) {
    if (FF || store.get('browser.blockPopups', false)) { info.lastChild.textContent = 'Pop-up blocked. To see this pop-up or additional options click here...'; info.classList.add('on'); info.onclick = () => { info.classList.remove('on'); openBrowser(u, { popup: true, w: o.w || 360, h: o.h || 300 }); }; sound.play('balloon'); return null; }
    if (windows.filter(w => w.app === 'browser' && w.opts._pop).length > 2) return null;
    const b = openBrowser(u, { popup: true, w: (o.w || 360) + 8, h: (o.h || 300) + 34, status: o.status, x: o.x, y: o.y }); b.win.opts._pop = true; if (o.under) { W.focus(); } return b;
  }
  function logHistory(u, t) { store.update('history', l => { const k = l.findIndex(e => e.u === u); if (k >= 0) l.splice(k, 1); l.unshift({ u, t: t || u, d: now().getTime() }); l.length = Math.min(l.length, 300); return l; }, []); if (B.side === 'history') drawSide(); }

  // ── keyboard ──
  function keys(e, inPage) {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    const k = e.key, mod = e.ctrlKey || e.metaKey;
    if (k === 'F5' || (mod && k === 'r')) { e.preventDefault(); refresh(); } else if (k === 'Escape' && B.busy) stop();
    else if (e.altKey && k === 'ArrowLeft' || (k === 'Backspace' && !typing && inPage)) { e.preventDefault(); go(-1); } else if (e.altKey && k === 'ArrowRight') { e.preventDefault(); go(1); }
    else if (mod && k === 'd') { e.preventDefault(); addFav(); } else if (mod && k === 'f') { e.preventDefault(); find(); } else if (mod && (k === 'o' || k === 'l')) { e.preventDefault(); openDlg(); } else if (k === 'F11') { e.preventDefault(); W.toggleMax(); } else if (mod && k === 'h') { e.preventDefault(); toggleSide('history'); } else if (e.altKey && k === 'd') { e.preventDefault(); addr.focus(); }
  }
  // ── menus ──
  function fileMenu() { return [{ text: '&New Window', key: 'Ctrl+N', run: () => openBrowser(B.url || HOME(), { skin: opts.skin }) }, { text: '&Open...', key: 'Ctrl+O', run: openDlg }, { text: 'Save &As...', run: savePage }, '-', { text: '&Print...', key: 'Ctrl+P', run: print }, '-', { text: 'P&roperties', run: () => props() }, { text: '&Work Offline', checked: !net.online, run: () => (net.online ? launch('disconnect') : launch('dialup')) }, { text: '&Close', run: () => W.close() }]; }
  function editMenu() { const s = () => frame.contentWindow.getSelection().toString(); return [{ text: '&Copy', key: 'Ctrl+C', icon: 'copy', disabled: !s(), run: () => navigator.clipboard?.writeText(s()).catch(() => {}) }, { text: 'Select &All', key: 'Ctrl+A', run: () => { const d = doc(), r = d.createRange(); r.selectNodeContents(d.body); const x = d.defaultView.getSelection(); x.removeAllRanges(); x.addRange(r); } }, '-', { text: '&Find (on This Page)...', key: 'Ctrl+F', run: find }]; }
  function viewMenu() { const Z = [['Lar&gest', 1.3], ['&Larger', 1.15], ['&Medium', 1], ['&Smaller', .9], ['Sm&allest', .8]]; return [{ text: '&Links Bar', checked: linksBar.style.display !== 'none', run: () => { const on = linksBar.style.display === 'none'; linksBar.style.display = on ? '' : 'none'; store.set('browser.links', on); } }, { text: '&Explorer Bar', sub: () => [['&Search', 'search'], ['&Favorites', 'favs'], ['&History', 'history']].map(([t, s]) => ({ text: t, checked: B.side === s, run: () => toggleSide(s) })) }, '-', { text: 'G&o To', sub: () => [{ text: '&Back', key: 'Alt+Left', disabled: B.pos <= 0, run: () => go(-1) }, { text: '&Forward', key: 'Alt+Right', disabled: B.pos >= B.hist.length - 1, run: () => go(1) }, { text: '&Home Page', run: () => nav(HOME()) }, '-', ...B.hist.slice(-9).map((e, i, a) => ({ text: dec(e.title).slice(0, 50) || e.url, checked: B.hist.length - a.length + i === B.pos, run: () => go(B.hist.length - a.length + i - B.pos) }))] }, { text: 'Sto&p', key: 'Esc', disabled: !B.busy, run: stop }, { text: '&Refresh', key: 'F5', run: refresh }, '-', { text: 'Te&xt Size', sub: Z.map(([t, z]) => ({ text: t, checked: B.zoom === z, radio: true, run: () => { B.zoom = z; store.set('browser.text', z); if (doc().body) doc().body.style.zoom = z; } })) }, '-', { text: 'Sour&ce', run: source }, { text: '&Full Screen', key: 'F11', run: () => W.toggleMax() }]; }
  function favItems(list) { return list.map(f => (f.f ? { text: f.f, icon: 'folder', sub: () => (f.kids.length ? favItems(f.kids) : [{ text: '(Empty)', disabled: true }]) } : { text: f.t, icon: 'file-html', run: () => nav(f.u) })); }
  function favMenu() { return [{ text: '&Add to Favorites...', run: addFav }, { text: '&Organize Favorites...', run: organize }, '-', ...favItems(favs())]; }
  function toolMenu() { return [{ text: '&Mail and News', sub: [{ text: 'Read Mail', run: () => launch('mail') }, { text: 'New Message...', run: () => launch('mail', { compose: '' }) }, { text: 'Send a Link...', run: () => launch('mail', { compose: '?subject=' + encodeURIComponent(dec(B.title)) + '&body=' + encodeURIComponent(B.url) }) }] }, { text: '&Pop-up Blocker', sub: () => { const on = store.get('browser.blockPopups', false); return [{ text: on ? 'Turn Off Pop-up Blocker' : 'Turn On Pop-up Blocker', run: () => store.set('browser.blockPopups', !on) }]; } }, '-', { text: 'Casement &Messenger', run: () => launch('blip') }, { text: 'Connection &Speed', sub: () => [['56K dial-up', 'dialup'], ['DSL / Cable', 'dsl'], ['Instant', 'instant']].map(([t, m]) => ({ text: t, radio: true, checked: net.mode === m, run: () => net.setMode(m) })) }, '-', { text: 'Internet &Options...', run: options }]; }
  function helpMenu() { return [{ text: '&Contents and Index', run: () => launch('help') }, { text: 'Online &Support', run: () => nav('http://www.casement-software.com/support') }, '-', { text: '&About Internet Wanderer', run: () => msgbox({ title: 'About Internet Wanderer', icon: 'info', html: '<b>Internet Wanderer</b><br>Version 6.0.2900.2180.xpsp_sp2<br>Cipher Strength: 128-bit<br>Product ID: 55274-640-1011873-23081<br>Update Versions: SP2<br><br>Based on a sincere belief that there is always one more link.', parent: W }) }]; }
  function pageMenu(e, d, sub) {
    const r = (sub || frame).getBoundingClientRect(), S = r.width / (sub || frame).offsetWidth || 1; let ox = r.left, oy = r.top;
    if (sub) { const p = frame.getBoundingClientRect(), q = frame.getBoundingClientRect().width / frame.offsetWidth; ox = p.left + r.left * q; oy = p.top + r.top * q; }
    const q = frame.getBoundingClientRect().width / frame.offsetWidth; const x = pt({ clientX: ox + e.clientX * q, clientY: oy + e.clientY * q });
    const a = e.target.closest('a[href]'), im = e.target.closest('img'), sel = d.defaultView.getSelection().toString(); const items = [];
    if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { const t = e.target; items.push({ text: 'Select &All', run: () => { t.focus(); t.select(); } }, { text: '&Copy', run: () => navigator.clipboard?.writeText(t.value.slice(t.selectionStart, t.selectionEnd)).catch(() => {}) }, { text: 'C&lear', run: () => { t.value = ''; } }); }
    else {
      if (a) items.push({ text: '&Open', bold: true, run: () => a.click() }, { text: 'Open in &New Window', run: () => openBrowser(resolve(a.getAttribute('href'), d)) }, '-', { text: 'Copy Shor&tcut', run: () => navigator.clipboard?.writeText(resolve(a.getAttribute('href'), d)).catch(() => {}) }, { text: 'Add to &Favorites...', run: () => addFav(null, resolve(a.getAttribute('href'), d), a.textContent.trim() || a.getAttribute('href')) }, '-');
      if (im && !im.dataset.broken) { const nm = (im.dataset.o || 'picture.jpg').split('/').pop(); items.push({ text: '&Save Picture As...', run: () => savePic(im, nm) }, { text: 'Set as Back&ground', run: () => { bus.emit('wallpaper', { src: im.getAttribute('src'), name: nm, mode: im.naturalWidth > 500 ? 'stretch' : im.naturalWidth < 220 ? 'tile' : 'center' }); } }, '-'); }
      if (sel) items.push({ text: '&Copy', run: () => navigator.clipboard?.writeText(sel).catch(() => {}) }, { text: 'Search for "' + sel.slice(0, 18) + (sel.length > 18 ? '...' : '') + '"', run: () => nav('http://www.pigeonsearch.com/search?q=' + encodeURIComponent(sel.slice(0, 80))) }, '-');
      if (!a) items.push({ text: '&Back', disabled: B.pos <= 0, run: () => go(-1) }, { text: 'F&orward', disabled: B.pos >= B.hist.length - 1, run: () => go(1) }, '-', { text: 'Select &All', run: () => editMenu()[1].run() }, '-', { text: 'Create Shor&tcut', run: shortcut }, { text: 'Add to &Favorites...', run: () => addFav() }, { text: '&View Source', run: source }, '-', { text: '&Print...', run: print }, { text: '&Refresh', run: refresh }, '-');
      items.push({ text: 'P&roperties', run: () => props(im) });
    }
    showMenu(items, x.x, x.y);
  }
  async function savePic(im, nm) { const r = await fileDialog({ mode: 'save', title: 'Save Picture', name: nm.replace(/\?.*/, ''), dir: '/My Documents/My Pictures', types: 'JPEG / GIF (*.jpg;*.gif)', parent: W }); if (r) fs.write(r.path, { kind: 'image', src: im.getAttribute('src'), size: Math.round(im.naturalWidth * im.naturalHeight * .22) + 900, w: im.naturalWidth, h: im.naturalHeight, from: B.url }); }
  function shortcut() { const n = fs.unique('/Desktop', dec(B.title).replace(/[\\/:*?"<>|]/g, '').slice(0, 40).trim() || 'Internet Shortcut'); fs.write('/Desktop/' + n, { kind: 'link', url: B.url, size: 160 }); msgbox({ title: 'Internet Wanderer', icon: 'info', text: 'A shortcut to the current page will be placed on your desktop.', parent: W }); }
  async function savePage() { const r = await fileDialog({ mode: 'save', title: 'Save Web Page', name: (dec(B.title).replace(/[\\/:*?"<>|]/g, '').slice(0, 50).trim() || 'page') + '.htm', types: 'Web Page, HTML only (*.htm;*.html)', parent: W }); if (r) fs.write(r.path, { kind: 'html', url: B.url, text: srcText().slice(0, 30000), size: B.html.length }); }
  const srcText = () => B.html.replace(/(["'(= ])lib\//g, '$1images/');
  function source() { launch('notepad', { title: (B.url.split('/').pop().split('?')[0] || 'index') .replace(/\.\w+$/, '') + '[1]', text: srcText().replace(/></g, (m, i) => m), readonlyName: true, mono: true }); }
  async function print() { await msgbox({ title: 'Printers', icon: 'error', text: 'PC LOAD LETTER\n\nThe printer "HP DeskJet 640C" is out of cyan ink and refuses to print in black.', parent: W }); }
  async function openDlg() { const u = await prompt({ title: 'Open', text: 'Type the Internet address of a document or folder, and Internet Wanderer will open it for you.', value: B.url, parent: W }); if (u) nav(u, { typed: true }); }
  let lastFind = '';
  async function find() { const t = await prompt({ title: 'Find', text: 'Find what:', value: lastFind, ok: 'Find Next', parent: W }); if (!t) return; lastFind = t; frame.contentWindow.focus(); if (!frame.contentWindow.find(t, false, false, true)) msgbox({ title: 'Internet Wanderer', icon: 'info', text: 'Finished searching the document.', parent: W }); }
  async function addFav(_, u = B.url, t = dec(B.title)) { const n = await prompt({ title: 'Add Favorite', text: 'Internet Wanderer will add this page to your Favorites list.\n\nName:', value: t, parent: W }); if (n) { setFavs([...favs(), { t: n, u }]); } }
  function organize() {
    const list = h('div.sunken', { style: 'height:240px;overflow:auto;width:250px;padding:3px' }); let sel = null;
    const draw = () => list.replaceChildren(...favs().flatMap((f, i) => [row(f, [i]), ...(f.f ? f.kids.map((k, j) => row(k, [i, j])) : [])]));
    const row = (f, path) => { const r = h('div.fd-it' + (sel && sel.join() === path.join() ? '.sel' : ''), { style: `padding-left:${path.length * 14 - 10}px`, onclick: () => { sel = path; draw(); } }, icon(f.f ? 'folder' : 'file-html', 16), h('span', f.f || f.t)); return r; };
    const at = fn => { if (!sel) return; const L = JSON.parse(JSON.stringify(favs())); fn(sel.length > 1 ? L[sel[0]].kids : L, sel[sel.length - 1], L); setFavs(L); draw(); };
    const w = openWindow({ title: 'Organize Favorites', icon: null, w: 400, modal: W, minimizable: false, escClose: true, cls: 'dlg', content: h('div', { style: 'padding:12px;display:flex;gap:12px' }, h('div', { style: 'display:grid;gap:7px;align-content:start' }, button('Create Folder', async () => { const n = await prompt({ title: 'New Folder', text: 'Folder name:', value: 'New Folder', parent: w }); if (n) { setFavs([...favs(), { f: n, kids: [] }]); draw(); } }), button('Rename', async () => { if (!sel) return; const cur = sel.length > 1 ? favs()[sel[0]].kids[sel[1]] : favs()[sel[0]]; const n = await prompt({ title: 'Rename', text: 'New name:', value: cur.t || cur.f, parent: w }); if (n) at((l, i) => { if (l[i].f) l[i].f = n; else l[i].t = n; }); }), button('Move to Folder...', () => { if (!sel || (sel.length === 1 && favs()[sel[0]].f)) return; const r = list.getBoundingClientRect(), p = pt({ clientX: r.left, clientY: r.top + 20 }); showMenu([{ text: '(Top level)', run: () => mv(-1) }, ...favs().map((f, i) => f.f && { text: f.f, icon: 'folder', run: () => mv(i) })].filter(Boolean), p.x, p.y); }), button('Delete', () => at((l, i) => { l.splice(i, 1); sel = null; })), h('div', { style: 'height:60px' }), button('Close', () => w.close())), list) });
    const mv = to => at((l, i, L) => { const t = to < 0 ? L : L[to].kids; const [x] = l.splice(i, 1); t.push(x); sel = null; }); draw();
  }
  function props(im) { if (im && !im.dataset.broken) return msgbox({ title: 'Properties', icon: 'info', silent: true, html: `<b>${esc((im.dataset.o || '').split('/').pop())}</b><br><br>Protocol: HyperText Transfer Protocol<br>Type: ${/\.gif/i.test(im.src) ? 'GIF' : 'JPEG'} Image<br>Address: http://${esc(B.url.split('/')[2])}/${esc((im.dataset.o || '').replace(/^lib\//, 'images/'))}<br>Dimensions: ${im.naturalWidth} x ${im.naturalHeight} pixels`, parent: W }); msgbox({ title: 'Properties', icon: 'info', silent: true, html: `<b>${esc(dec(B.title))}</b><br><br>Protocol: HyperText Transfer Protocol<br>Type: HTML Document<br>Connection: Not Encrypted<br>Address (URL): ${esc(B.url)}<br>Size: ${B.html.length.toLocaleString()} bytes<br>Modified: ${fmt(now(), 'l, F d, Y')}`, parent: W }); }
  function options() {
    const hp = h('input.inp', { type: 'text', value: HOME(), style: 'width:100%' }); const pb = h('input', { type: 'checkbox', checked: store.get('browser.blockPopups', false) }), pm = h('input', { type: 'checkbox', checked: soundCfg().pageMusic });
    const done = () => { const u = normalizeUrl(hp.value); if (u) store.set('browser.home', u); store.set('browser.blockPopups', pb.checked); import('../core/sound.js').then(m => m.setSound({ pageMusic: pm.checked })); w.close(); };
    const w = openWindow({ title: 'Internet Options', icon: null, w: 400, modal: W, minimizable: false, escClose: true, cls: 'dlg', content: h('div', { style: 'padding:9px;display:flex;flex-direction:column' }, h('div.tabs', h('span.tab.on', 'General')), h('div.tabpane',
      h('fieldset', h('legend', 'Home page'), h('div', { style: 'margin-bottom:6px' }, 'You can change which page to use for your home page.'), hp, h('div.mb-btns', { style: 'justify-content:flex-end;margin-top:8px' }, button('Use Current', () => { hp.value = B.url; }), button('Use Default', () => { hp.value = 'http://www.compuwave.net/'; }), button('Use Blank', () => { hp.value = 'about:blank'; }))),
      h('fieldset', h('legend', 'History'), h('div', { style: 'display:flex;justify-content:space-between;align-items:center' }, 'The History folder contains links to pages you\'ve visited.', button('Clear History', async () => { if (await msgbox({ title: 'Internet Options', icon: 'question', text: 'Are you sure you want Casement to delete your history of visited Web sites?', buttons: ['Yes', 'No'], parent: w }) === 0) { store.set('history', []); store.set('visited', {}); store.set('typed', []); drawSide(); } }))),
      h('fieldset', h('legend', 'Browsing'), h('label', pb, 'Block pop-ups'), h('br'), h('label', pm, 'Play sounds in web pages'))), h('div.mb-btns', { style: 'justify-content:flex-end;margin-top:9px' }, button('OK', done), button('Cancel', () => w.close()))) });
  }
  function histMenu(e, dir) { const it = []; for (let i = B.pos + dir; i >= 0 && i < B.hist.length && it.length < 9; i += dir) { const n = i - B.pos; it.push({ text: dec(B.hist[i].title).slice(0, 60) || B.hist[i].url, run: () => go(n) }); } if (it.length) { const r = e.target.getBoundingClientRect(), p = pt({ clientX: r.left - 30 * (dir < 0), clientY: r.bottom }); showMenu(it, p.x, p.y); } }
  function addrMenu(e) { const l = store.get('history', []).slice(0, 14); const r = addr.parentElement.getBoundingClientRect(), p = pt({ clientX: r.left, clientY: r.bottom }); showMenu(l.length ? l.map(x => ({ text: x.u, icon: 'file-html', run: () => nav(x.u) })) : [{ text: '(no addresses yet)', disabled: true }], p.x, p.y); }

  // ── explorer bar ──
  function toggleSide(k) { B.side = B.side === k ? null : k; drawSide(); }
  function drawSide() {
    side.className = B.side ? 'br-side' : ''; side.replaceChildren(); if (!B.side) return;
    const hd = t => h('h4', t, h('button.x', { title: 'Close', onclick: () => toggleSide(B.side) }, '×')), row = (t, u) => h('div.row', { title: u, onclick: () => nav(u) }, icon('file-html', 16), h('span', t));
    if (B.side === 'favs') { const list = l => l.flatMap(f => (f.f ? [h('div.grp', icon('folder-open', 16), f.f), h('div', { style: 'padding-left:14px' }, list(f.kids))] : [row(f.t, f.u)])); side.append(hd('Favorites'), h('div', { style: 'padding:0 4px 4px;display:flex' }, h('button.tbtn', { onclick: () => addFav() }, icon('star', 16), 'Add...'), h('button.tbtn', { onclick: organize }, icon('folder', 16), 'Organize...')), h('div.lst', list(favs()))); }
    else if (B.side === 'history') { const g = {}; for (const e of store.get('history', [])) { const k = fmt(new Date(e.d), 'l, F j'); const ho = e.u.split('/')[2] || e.u; ((g[k] ??= {})[ho] ??= []).push(e); } const today = fmt(now(), 'l, F j'); side.append(hd('History'), h('div.lst', Object.entries(g).flatMap(([day, hs]) => [h('div.grp', icon('history', 16), day === today ? 'Today' : day), ...Object.entries(hs).map(([ho, es]) => { const kids = h('div', { style: 'padding-left:16px;display:none' }, es.map(e => row(e.t, e.u))); return [h('div.row', { style: 'padding-left:10px', onclick: () => { kids.style.display = kids.style.display ? '' : 'none'; } }, icon('folder', 16), h('span', ho.replace(/^www\./, ''))), kids]; })]))); }
    else { const q = h('input.inp', { type: 'text', style: 'width:100%' }); const run = () => q.value.trim() && nav('http://www.pigeonsearch.com/search?q=' + encodeURIComponent(q.value)); q.addEventListener('keydown', e => e.key === 'Enter' && run()); side.append(hd('Search'), h('div.lst', { style: 'padding:10px' }, h('b', 'Find a Web page containing:'), h('div', { style: 'margin:6px 0' }, q), button('Search', run), h('p', { style: 'color:#666' }, 'Brought to you by Pigeon'), h('b', 'Previous searches:'), store.get('searches', []).slice(0, 8).map(s => h('div.row', { onclick: () => nav('http://www.pigeonsearch.com/search?q=' + encodeURIComponent(s)) }, icon('magnify', 16), h('span', s))))); setTimeout(() => q.focus(), 0); }
  }
  const offF = bus.on('favs', () => B.side === 'favs' && drawSide()); B.clean2 = offF;
  bBack.disabled = ddB.disabled = bFwd.disabled = ddF.disabled = true;
  nav(url || HOME(), { silent: true });
  B.doc = doc; B.status = () => sText.textContent;
  return B;
}
