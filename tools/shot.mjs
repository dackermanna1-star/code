// node tools/shot.mjs out.png WxH "<hash>" [...more triples]  -> renders dist/lab.html
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const a = process.argv.slice(2), jobs = []; for (let i = 0; i < a.length; i += 3) jobs.push(a.slice(i, i + 3));
await Promise.all(jobs.map(async ([out, size, hash]) => { const [width, height] = size.split('x').map(Number), p = await b.newPage({ viewport: { width, height } }); p.on('console', m => { if (/error|warn/i.test(m.type())) console.log(m.text().slice(0, 900)); }); p.on('pageerror', e => console.log('PAGEERR', e.message)); await p.goto(`file://${process.cwd()}/dist/lab.html#${hash}`); await p.waitForFunction('window.ready', null, { timeout: 100000 }); await p.screenshot({ path: out }); }));
await b.close();
