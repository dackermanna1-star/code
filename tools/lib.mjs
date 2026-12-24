// Shared by the test scripts: serves the game and opens it in headless Chromium.
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
export async function open({ w = 320, h = 180, query = '', ctx: co = {}, frozen = true } = {}) {
  const port = 7100 + Math.floor(Math.random() * 2800); const av = process.argv[2]; process.argv[2] = port; const { server } = await import('./serve.mjs'); process.argv[2] = av;
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const ctx = await b.newContext({ viewport: { width: w, height: h }, ...co }); const p = await ctx.newPage(); const errs = [];
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 400))); p.on('pageerror', (e) => errs.push(e.stack.slice(0, 400)));
  const load = async () => { await p.goto(`http://localhost:${port}/${query}`); await p.waitForFunction('window.__ready', null, { timeout: 60000 }); if (frozen) await p.evaluate(() => { window.__quiet = 1; const g = window.__game; g.freeze = true; g.draw = () => {}; g.persist = () => {}; g.lock = () => {}; g.play(); window.load = async (id) => { const d = g.world(id); d.used = 1e9; while (!d.ready) { g.work(50); await new Promise((r) => setTimeout(r)); } if (g.portal) { g.portal.remove(); g.portal = null; } g.enter(d); g.respawn(); return d; }; }); };
  await load(); return { p, b, errs, load, port, done: async (code = 0) => { await b.close(); server.close(); process.exit(code); } };
}
