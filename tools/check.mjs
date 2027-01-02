// Crawl the whole internet (or some sites) and report: missing pages, dead links, missing images, exceptions.
//   node tools/check.mjs [siteId ...]     — with ids, only those sites are crawled (but links to everywhere are checked)
import { serve, chromium } from './lib.mjs';
const ids = process.argv.slice(2), srv = await serve(), br = await chromium(), pg = await br.newPage(); const errs = [];
pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && errs.push(m.text().slice(0, 400)));
await pg.goto(srv.url + '?dev=about:blank'); await pg.waitForFunction(() => window.__net);
const rep = await pg.evaluate(async ids => {
  const { request, normalizeUrl, loadSite, siteUrl } = window.__net; const { SITES } = await import('/js/net/manifest.js');
  const out = { sites: [], dead: [], broken: [], chars: 0, pages: 0, missing: [] }; const imgs = new Map(), cache = new Map();
  const get = u => { u = u.split('#')[0]; if (!cache.has(u)) cache.set(u, request(u, { crawler: true }).catch(e => ({ status: 0, error: String(e) }))); return cache.get(u); };
  for (const m of SITES) {
    if (ids.length && !ids.includes(m.id)) continue;
    const s = await loadSite(m); if (!s) { out.missing.push(m.id); continue; }
    const base = siteUrl(m), list = new Set([...Object.keys(s.pages || {}).map(p => base + p.slice(1)), ...(s.crawl ? s.crawl().map(p => base + p.replace(/^\//, '')) : [])]); list.add(base);
    const seen = new Set(), q = [...list]; let chars = 0, n = 0;
    while (q.length && n < 900) {
      const u = q.shift().split('#')[0]; if (seen.has(u)) continue; seen.add(u); const r = await get(u); if (!r || r.status !== 200) { if (list.has(u)) out.dead.push(`${m.id}: own page ${u} → ${r && (r.status || r.error)}`); continue; }
      if (r.download) continue; n++; const html = r.html || ''; const t = new DOMParser().parseFromString(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ''), 'text/html'); chars += (t.body ? t.body.textContent : '').replace(/\s+/g, ' ').length;
      for (const a of t.querySelectorAll('a[href],area[href],frame[src],form[action]')) { const h = a.getAttribute('href') ?? a.getAttribute('src') ?? a.getAttribute('action'); if (!h || /^(#|javascript:|mailto:|blip:|irc:|about:)/i.test(h)) continue; const v = normalizeUrl(h, r.url); if (!v) { out.dead.push(`${u} → bad url ${h}`); continue; } if (a.tagName === 'FORM') continue; const x = await get(v); if (!x || (x.status !== 200 && !a.hasAttribute('data-dead'))) out.dead.push(`${u} → ${v} (${x ? x.status || x.error : 'none'}) "${a.textContent.trim().slice(0, 30)}"`); else if (x.meta && x.meta.id === m.id && !seen.has(v.split('#')[0])) q.push(v); }
      const as = s.assets || 'assets/sites/misc'; for (const mm of html.matchAll(/(?:src|background)\s*=\s*["']?([^"'\s>]+)|url\(\s*['"]?([^)'"]+)/gi)) { const src = mm[1] || mm[2]; if (/^(data:|http|about:|#)/.test(src) || /broken/i.test(src) || /\.(mid|midi|wav|html?|php)(\?|$)/i.test(src) || /<frame/i.test(html.slice(Math.max(0, mm.index - 40), mm.index))) continue; const p = src.startsWith('lib/') || /^(wall|av|ui)\//.test(src) ? 'assets/' + src : `${as}/${src.split(/[?#]/)[0].split('/').pop()}`; if (!imgs.has(p)) imgs.set(p, u); }
    }
    out.sites.push([m.id, n, chars]); out.chars += chars; out.pages += n;
  }
  await Promise.all([...imgs].map(async ([p, u]) => { const r = await fetch('/' + p, { method: 'GET' }); if (!r.ok) out.broken.push(`${p}  (used on ${u})`); })); out.images = imgs.size; return out;
}, ids);
for (const [id, n, c] of rep.sites) console.log(`${id.padEnd(14)} ${String(n).padStart(4)} pages ${String(c).padStart(8)} chars`);
console.log(`\n${rep.sites.length} sites, ${rep.pages} pages, ${rep.chars.toLocaleString()} characters of text, ${rep.images} images`);
const P = (t, l) => l.length && console.log(`\n${t} (${l.length})\n  ` + l.slice(0, 80).join('\n  ')); P('SITE MODULES MISSING', rep.missing); const late = rep.dead.filter(x => /\(timeout\)|→ timeout/.test(x)); rep.dead = rep.dead.filter(x => !late.includes(x)); if (late.length) console.log(`\n(${late.length} links go to sites that are not written yet: ${[...new Set(late.map(x => (x.match(/→ http:\/\/([^/]+(?:\/[A-Z]\w+\/\w+\/\d+)?)/) || [])[1]))].join(', ')})`); P('DEAD LINKS / PAGES', [...new Set(rep.dead)]); P('MISSING IMAGES', rep.broken); P('EXCEPTIONS', [...new Set(errs)].filter(e => !/site failed|Failed to load resource|dynamically imported/.test(e)));
await br.close(); srv.close(); process.exit(rep.dead.length || rep.broken.length ? 1 : 0);
