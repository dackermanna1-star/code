// node tests/shot.mjs out.jpg '{"light":{...},"shots":[{...}]}' : renders viewer cameras in headless Chromium
import { createRequire } from 'module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
import { spawn } from 'child_process';
import fs from 'fs';
const [, , out, spec] = process.argv;
const S = JSON.parse(fs.existsSync(spec) ? fs.readFileSync(spec) : spec);
const port = 8100 + Math.floor(Math.random() * 800);
const srv = spawn('node', ['tools/serve.mjs'], { env: { ...process.env, PORT: port } });
await new Promise(r => setTimeout(r, 500));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: S.w || 960, height: S.h || 540 } });
const errs = [];
p.on('console', m => {
  if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 1500));
});
p.on('pageerror', e => errs.push('PAGE ' + e.message + (e.stack || '').slice(0, 300)));
const t0 = Date.now();
try {
  await p.goto(`http://localhost:${port}/dev.html${S.q || ''}`);
  await p.waitForFunction(() => window.__ready, null, { timeout: 80000 });
  console.log('load', Date.now() - t0);
  await p.evaluate(l => __view.light(l), S.light || {});
  if (S.env !== 0) {
    const t = Date.now();
    await p.evaluate(e => __view.env(e), S.env || null);
    console.log('env', Date.now() - t);
  }
  let i = 0;
  for (const s of S.shots) {
    const t = Date.now();
    if (s.chars) console.log(JSON.stringify(await p.evaluate(c => __view.chars(c), s.chars)));
    if (s.light) await p.evaluate(l => __view.light(l), s.light);
    const r = await p.evaluate(s => __view.shot(s), { w: S.w, h: S.h, ...s });
    await p.locator('#view').screenshot({ path: out.replace('.jpg', `_${i++}.jpg`), type: 'jpeg', quality: 88 });
    console.log(JSON.stringify(r), Date.now() - t);
  }
} catch (e) {
  console.log('ERR', e.message.slice(0, 400));
}
console.log([...new Set(errs)].slice(0, 8).join('\n'));
await b.close();
srv.kill();
