// Plays the whole game headless: one full shift from the parking lot to an ending, then the other three endings from a late save.
//   npm test            everything (several minutes)
//   npm test -- full    only the full shift
//   npm test -- truth   only that ending (truth | missing | road | trapped); starts from tests/late-save.json
// Needs Playwright with Chromium. Nothing is drawn; the game runs on its own clock, so 70 minutes of night take a few minutes.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const at = p => fileURLToPath(new URL(p, import.meta.url)), PORT = +process.env.TPORT || 8137, only = process.argv.slice(2), late = at('./late-save.json');
const RUNS = {
  full: { ending: 'clockout', setup: 'B.state.choices = { out: 1 };', papers: 8 },
  truth: { ending: 'truth', from: 'emily3', setup: 'B.state.choices = { book: 1 };', papers: 8 },
  missing: { ending: 'missing', from: 'crowd', setup: 'B.state.choices = { accept: 1 };' },
  road: { ending: 'road', from: 'crowd', setup: 'B.state.mode = "road"; B.state.choices = { kid: 1 };' },
  trapped: { ending: 'missing', from: 'emily3', setup: 'B.state.mode = "trapped";' },
};
const server = spawn(process.execPath, [at('../server.mjs')], { env: { ...process.env, PORT }, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let failed = 0;
async function play(name) {
  const R = RUNS[name], t0 = Date.now(), errors = [], ctx = await browser.newContext({ viewport: { width: 640, height: 360 } }), page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/swiftshader|GPU stall/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(`http://localhost:${PORT}/?test`); await page.waitForFunction('window.game?.story?.beats && window.game.title === true && !!window.game.titleReady', null, { timeout: 120000 });
  await page.evaluate(async ([setup, from, save]) => {
    const B = window.B = await import('/tests/bot.js'), g = window.game; B.state.budget = 20000; B.state.stall = 420; new Function('B', setup)(B);
    if (from) { const i = g.story.beats.findIndex(b => b.id === from); Object.assign(save, { i, min: g.story.beats[i].at }); g.save.peek = () => save; g.begin(true); } else g.begin(false);
  }, [R.setup, R.from || '', R.from ? JSON.parse(readFileSync(late, 'utf8')) : null]);
  let r, last = '', log = [];
  for (let k = 0; k < 60; k++) {
    r = await page.evaluate(async () => { const g = window.game, r = await window.B.run(4000, () => g.ui.modal === 'report'); return { r, clock: g.clock.text(), beat: g.story.beats[g.story.i]?.id, ending: g.ending, papers: g.evidence.size, err: g.err ? String(g.err.stack || g.err) : '', log: window.B.log, late: g.story.i === g.story.beats.findIndex(b => b.id === 'emily3') ? localStorage.getItem('nightshift.save') : null, seen: g.save.endings(), report: g.ui.modal === 'report' }; });
    if (r.late && name === 'full' && process.env.WRITE_LATE) writeFileSync(late, r.late); log = r.log; if (r.beat !== last) { last = r.beat; console.log(`  ${name}: ${r.clock} ${r.beat}`); }
    if (r.report || r.r === 'stall' || errors.length || r.err) break;
  }
  const bad = [...errors]; if (r.err) bad.push(r.err); if (!r.report) bad.push(`stuck at ${r.clock} in "${r.beat}"`); if (!r.seen.includes(R.ending)) bad.push(`expected ending "${R.ending}", saved endings are [${r.seen}]`); if (R.papers && r.papers < R.papers) bad.push(`found ${r.papers} of ${R.papers} papers`);
  const blocked = log.filter(l => l.includes('(blocked)')).length; console.log(`${bad.length ? 'FAIL' : 'ok  '} ${name} -> ${R.ending} (${Math.round((Date.now() - t0) / 1000)}s, ${r.papers} papers${blocked ? `, ${blocked} blocked hotspots` : ''})`); for (const b of bad) console.log('     ' + b);
  if (bad.length) { failed++; console.log(log.slice(-14).map(l => '     | ' + l).join('\n')); } await ctx.close();
}
try { const names = Object.keys(RUNS).filter(n => !only.length || only.includes(n)); if (names.includes('full')) await play('full'); const rest = names.filter(n => n !== 'full'); for (let i = 0; i < rest.length; i += 2) await Promise.all(rest.slice(i, i + 2).map(play)); } finally { await browser.close(); server.kill(); }
process.exit(failed ? 1 : 0);
