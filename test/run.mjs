// npm test: builds the game, then plays it in headless browsers. Scenarios are independent and run three at a time.
// Needs Playwright with Chromium (npm i -D playwright && npx playwright install chromium). Filter: npm test -- fire
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Governor, FLOOR } from '../src/render/governor.js';
import { SCENARIOS } from './scenarios.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  console.error('Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium');
  process.exit(2);
}
console.log(execFileSync('node', ['build.mjs'], { cwd: root, encoding: 'utf8' }).trim());
const page = pathToFileURL(path.join(root, 'dist/index.html')).href;
const filter = process.argv[2] || '';

const results = [];
const check = (name) => (label, ok, detail = '') => results.push({ name, label, ok: !!ok, detail });

// --- pure logic: does the resolution scaler settle? ---------------------------------------------------------------
if ('governor'.includes(filter)) {
  const t = check('governor');
  const play = (cost, frames, vsync = 16.7) => { // cost(scale) = GPU ms at that scale
    const g = new Governor(); let changes = 0, late = 0, lower = false;
    for (let i = 0; i < frames; i++) { const ms = Math.max(1, Math.ceil(cost(g.scale) / vsync)) * vsync; const r = g.push(ms); if (r === 'scale') { changes++; if (i > frames / 2) late++; } if (r === 'lower') { lower = true; break; } }
    return { scale: g.scale, changes, late, lower };
  };
  const fast = play(() => 9, 6000), mid = play((s) => 21 * s * s, 12000), slow = play(() => 40, 6000);
  t('fast GPU stays at full resolution', fast.scale === 1 && fast.changes === 0, JSON.stringify(fast));
  t('slower GPU settles without flapping', 21 * mid.scale ** 2 < 16.7 && mid.late <= 4, JSON.stringify(mid));
  let load = 12; const g = new Governor(); for (let i = 0; i < 9000; i++) { if (i === 3000) load = 30; g.push(Math.max(1, Math.ceil((load * g.scale ** 2) / 16.7)) * 16.7); }
  t('adapts when a fire makes the scene heavier', 30 * g.scale ** 2 < 16.7, `scale ${g.scale}`);
  t('hopeless GPU asks for a lighter preset', slow.lower && slow.scale === FLOOR, JSON.stringify(slow));
}

async function run([name, sc]) {
  const t = check(name), t0 = Date.now(), errors = [];
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const p = await browser.newPage({ viewport: { width: 480, height: 270 } });
    p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await p.goto(page + (sc.real ? '?gi=1&q=low&ts=64' : '?debug&gi=1&q=low&ts=64'));
    if (!sc.real) await p.waitForFunction('window.ready||window.failed', null, { timeout: 60000 });
    await sc.run({ p, t, ev: (f, arg) => p.evaluate(f, arg), restart: async () => { await p.reload(); await p.waitForFunction('window.ready||window.failed', null, { timeout: 60000 }); } });
  } catch (e) { t('scenario finished', false, e.message.slice(0, 600)); } finally { await browser.close(); }
  t('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  console.log(`  ${name} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
const queue = Object.entries(SCENARIOS).filter(([n]) => n.includes(filter)).sort((a, b) => (b[1].slow || 0) - (a[1].slow || 0));
await Promise.all([0, 1, 2].map(async () => { while (queue.length) await run(queue.shift()); }));

let failed = 0;
for (const r of results) { if (!r.ok) failed++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.name}: ${r.label}${r.detail && (!r.ok || process.env.VERBOSE) ? '  ' + r.detail : ''}`); }
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
