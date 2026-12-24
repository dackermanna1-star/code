// Drives the built game headlessly with a fake clock and takes screenshots.
// node tools/play.mjs <outdir> <WxH> '<settings json>' <script>   script: comma list of  s<sec> advance | p<name> screenshot | k<Code>[:ms] tap key | f start | c<css> click | e<js> eval
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const [out, size, settings, script] = process.argv.slice(2), [width, height] = size.split('x').map(Number);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width, height } });
p.on('console', m => { if (/error|warn/i.test(m.type()) && !/GPU stall|ERR_|fonts/.test(m.text())) console.log(m.type(), m.text().slice(0, 1200)); }); p.on('pageerror', e => console.log('PAGEERR', e.message, (e.stack ?? '').slice(0, 600)));
await p.addInitScript(s => { localStorage.setItem('rawbone.1', s); const q = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => window.__hold ? (window.__f = f, 0) : q(f); }, settings || '{}');
const t0 = Date.now(); await p.goto(`file://${process.cwd()}/dist/index.html`); if (/^b/.test(script)) await p.screenshot({ path: `${out}/boot.png` }); await p.waitForSelector('.menu', { timeout: 110000 }); console.log('menu after', Date.now() - t0, 'ms'); await p.evaluate(() => { window.__hold = true; const g = window.rawbone; g.stage.auto = false; });
let clock = await p.evaluate(() => window.rawbone.last);
for (const c of script.split(',')) { const a = c.slice(1); switch (c[0]) {
  case 's': clock = await p.evaluate(([c, d]) => { const g = window.rawbone, n = Math.round(d * 30), draw = g.stage.draw; for (let i = 0; i < n; i++) { c += 1000 / 30; if (i < n - 1) g.stage.draw = () => { }; else g.stage.draw = draw; g.last = c - 1000 / 30; g.step(c); if (i < n - 1) g.stage.rig.update(1 / 30, ...(() => { const F = g.m.f; return [F[0].com, F[1].com, [F[0].head.p, F[1].head.p]]; })(), innerWidth / innerHeight, 0); } g.stage.draw = draw; return c; }, [clock, +a]); break;
  case 'd': clock = await p.evaluate(([c, d]) => { const g = window.rawbone, n = Math.round(d * 30); for (let i = 0; i < n; i++) { c += 1000 / 30; g.last = c - 1000 / 30; g.step(c); } return c; }, [clock, +a]); break;
  case 'p': await p.screenshot({ path: `${out}/${a}.png` }); break; case 'f': await p.evaluate(() => document.querySelector('.menu .go').click()); break; case 'c': await p.evaluate(s => document.querySelector(s).click(), a); break;
  case 'k': { const [k, ms] = a.split(':'); await p.keyboard.down(k); if (ms) { /* held across the next advance */ setTimeout(() => { }, 0); } else await p.keyboard.up(k); break; } case 'u': await p.keyboard.up(a); break; case 'e': console.log(JSON.stringify(await p.evaluate(a.replace(/;;/g, ',')))); break; } }
await b.close();
