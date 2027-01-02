// "The Internet": resolves hosts, finds the responsible site module, and asks it for a page.
import { SITES } from './manifest.js';
import { spider } from './server.js';
import { esc } from '../core/dom.js';
import { bus } from '../core/bus.js';

const loaded = new Map();
const hosts = new Map();
for (const s of SITES) {
  s.base = (s.base || '').replace(/\/$/, '');
  (hosts.get(s.host) || hosts.set(s.host, []).get(s.host)).push(s);
}
for (const l of hosts.values()) l.sort((a, b) => b.base.length - a.base.length);

export const siteById = id => SITES.find(s => s.id === id);
export const siteUrl = s => `http://${s.host}${s.base}/`;

export async function loadSite(m) {
  if (!loaded.has(m.id)) loaded.set(m.id, m.load().then(x => x.default).catch(e => { console.error('site failed:', m.id, e); loaded.delete(m.id); return null; }));
  return loaded.get(m.id);
}

/** Turn whatever was typed in the address bar into a URL (or null if it isn't one). */
export function normalizeUrl(s, base) {
  s = String(s).trim();
  if (/^(about|mailto|javascript|blip|irc|res):/i.test(s)) return s;
  try {
    if (base && !/^[a-z]+:\/\//i.test(s)) return new URL(s, base).href;
    if (!/^[a-z]+:\/\//i.test(s)) s = 'http://' + s;
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch { return null; }
}
export const looksLikeUrl = s => /^(https?:\/\/|about:)/i.test(s) || (/^[\w-]+(\.[\w-]+)+([/?#:].*)?$/.test(s.trim()) && !/\s/.test(s.trim()));

function findSite(host, path) {
  const list = hosts.get(host); if (!list) return null;
  return list.find(s => !s.base || path === s.base || path.startsWith(s.base + '/')) || null;
}

const apache404 = (u) => `<HTML><HEAD><TITLE>404 Not Found</TITLE></HEAD><BODY bgcolor=white><H1>Not Found</H1>The requested URL ${esc(u.pathname)} was not found on this server.<P><HR><ADDRESS>Apache/1.3.27 Server at ${esc(u.hostname)} Port 80</ADDRESS></BODY></HTML>`;

/**
 * Perform a request. Resolves to
 *   {status, url, html, title, mount, site, meta, download, close}
 */
export async function request(href, { method = 'GET', form = {}, crawler = false, hops = 0, referrer = '' } = {}) {
  const u = new URL(href);
  let host = u.hostname.toLowerCase();
  if (!hosts.has(host)) {
    const alt = host.startsWith('www.') ? host.slice(4) : 'www.' + host;
    if (hosts.has(alt)) { u.hostname = alt; return hops < 6 ? request(u.href, { method, form, crawler, hops: hops + 1, referrer }) : null; }
    return { status: 0, url: href, error: 'dns', host };
  }
  let path; try { path = decodeURIComponent(u.pathname); } catch { path = u.pathname; }
  const meta = findSite(host, path);
  if (!meta) return { status: 404, url: u.href, html: apache404(u), title: '404 Not Found' };
  if (meta.base && path === meta.base) { u.pathname = meta.base + '/'; path += '/'; }
  const site = await loadSite(meta);
  if (!site) return { status: 0, url: u.href, error: 'timeout', host };
  if (meta.down) return { status: 0, url: u.href, error: 'timeout', host };

  const rel = path.slice(meta.base.length) || '/';
  const req = { url: u.href, host, path: rel, query: Object.fromEntries(u.searchParams), method, form, crawler, referrer, base: `http://${host}${meta.base}/`, hash: u.hash };
  let r, was = spider.on; spider.on = crawler;
  try {
    const pages = site.pages || {};
    let p = pages[rel] ?? pages[rel.replace(/\/(index|default|home)\.(html?|php|asp|shtml)$/i, '/')] ?? (!rel.endsWith('/') ? pages[rel + '/'] : undefined);
    if (p === undefined && /\.html?$/.test(rel)) p = pages[rel.replace(/\.html?$/, m => m === '.htm' ? '.html' : '.htm')];
    r = typeof p === 'function' ? p(req) : p;
    if (r == null && site.route) r = site.route(req);
    if (r && typeof r.then === 'function') r = await r;
  } catch (e) {
    console.error(`500 at ${u.href}`, e);
    r = { status: 500, html: `<html><head><title>500 Internal Server Error</title></head><body bgcolor=white><h1>Internal Server Error</h1>The server encountered an internal error or misconfiguration and was unable to complete your request.<p>Please contact the server administrator, webmaster@${esc(host.replace('www.', ''))} and inform them of the time the error occurred.<hr><address>Apache/1.3.27 Server at ${esc(host)} Port 80</address></body></html>` };
  } finally { spider.on = was; }
  if (method === 'POST' && !crawler) bus.emit('posted', meta.id);
  if (r == null) { r = site.notFound ? site.notFound(req) : apache404(u); if (typeof r === 'string') r = { html: r }; r.status = 404; }
  if (typeof r === 'string') r = { html: r };
  if (r.redirect) return hops < 8 ? request(new URL(r.redirect, u.href).href, { crawler, hops: hops + 1, referrer }) : { status: 0, url: u.href, error: 'timeout', host };
  const title = r.title || (r.html && (r.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.trim()) || u.href.replace(/^http:\/\//, '');
  return { status: r.status || 200, url: u.href, html: r.html, title, mount: r.mount || site.mount, site, meta, download: r.download, close: r.close, noindex: r.noindex };
}
export const hostKnown = h => hosts.has(h) || hosts.has('www.' + h);
