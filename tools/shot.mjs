// Screenshot in-world pages exactly as the browser shows them.
//   node tools/shot.mjs <outdir> [--size=880x640] [--full] http://site/page http://site/other ...
// Writes <outdir>/<n>-<slug>.png and prints console errors, failed assets and the page title for each.
import { serve, chromium } from './lib.mjs'; import fs from 'node:fs';
const a = process.argv.slice(2), opt = a.filter(x => x.startsWith('--')), [out, ...urls] = a.filter(x => !x.startsWith('--'));
const [w, h] = (opt.find(o => o.startsWith('--size=')) || '--size=900x680').slice(7).split('x').map(Number), full = opt.includes('--full');
fs.mkdirSync(out, { recursive: true }); const srv = await serve(), br = await chromium();
await Promise.all(urls.map(async (u, i) => {
  const pg = await br.newPage({ viewport: { width: w, height: h } }); const errs = [];
  pg.on('pageerror', e => errs.push('pageerror: ' + e.message)); pg.on('console', m => m.type() === 'error' && errs.push('console: ' + m.text())); pg.on('response', r => r.status() >= 400 && errs.push('missing: ' + r.url().replace(srv.url, '')));
  await pg.goto(srv.url + '?dev=' + encodeURIComponent(u)); await pg.waitForFunction(() => window.__B && window.__B.ready, null, { timeout: 15000 }).catch(() => errs.push('timeout')); await pg.waitForTimeout(500);
  if (full) { const H = await pg.evaluate(() => { const d = window.__B.frame.contentDocument; return Math.max(d.documentElement.scrollHeight, d.body ? d.body.scrollHeight : 0); }); await pg.setViewportSize({ width: w, height: Math.min(4000, H + 190) }); await pg.evaluate(() => 0); await pg.waitForTimeout(250); }
  const f = `${out}/${i + 1}-${u.replace(/^http:\/\/(www\.)?/, '').replace(/[^\w]+/g, '_').slice(0, 60)}.png`; await pg.screenshot({ path: f });
  console.log(`${f}\n   title: ${await pg.evaluate(() => window.__B.title)}${errs.length ? '\n   ' + [...new Set(errs)].join('\n   ') : ''}`); await pg.close();
}));
await br.close(); srv.close();
