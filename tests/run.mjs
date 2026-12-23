// npm test: unit tests in Node, then the play tests in headless Chromium, a few at a time.
//   node tests/run.mjs [name ...]     runs only the named tests
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { open } from './browser.mjs';

const dir = new URL('.', import.meta.url).pathname,
  only = process.argv.slice(2),
  want = n => !only.length || only.includes(n);
let failed = 0;
const report = (name, lines, s) => {
  const bad = lines.filter(l => !l[0]);
  failed += bad.length;
  console.log(`\n${bad.length ? 'FAIL' : 'ok  '} ${name} (${lines.length - bad.length} of ${lines.length}, ${s} s)`);
  for (const [ok, what, info] of lines) if (!ok || process.env.VERBOSE) console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${info ? ': ' + info : ''}`);
};
const units = fs
  .readdirSync(dir + 'unit')
  .filter(f => f.endsWith('.mjs') && want(f.slice(0, -4)))
  .map(
    f => () =>
      new Promise(done => {
        const t = Date.now(),
          c = spawn('node', [dir + 'unit/' + f], { cwd: dir + '..' });
        let out = '';
        c.stdout.on('data', d => (out += d));
        c.stderr.on('data', d => (out += d));
        c.on('close', code => {
          report('unit ' + f.slice(0, -4), [[code === 0, 'exit status ' + code, code ? out.slice(-1500) : '']], ((Date.now() - t) / 1000).toFixed(0));
          done();
        });
      }),
  );
const plays = fs
  .readdirSync(dir + 'play')
  .filter(f => f.endsWith('.mjs') && want(f.slice(0, -4)))
  .map(f => async () => {
    const t = Date.now(),
      h = await open({ w: 320, h: 180 });
    let lines = [];
    try {
      await h.eval(fs.readFileSync(dir + 'play/page.js', 'utf8'));
      lines = await (await import('./play/' + f)).default(h);
    } catch (e) {
      lines = (await h.eval(() => window.T?.results || []).catch(() => [])).concat([[false, 'threw', e.message.slice(0, 900)]]);
    }
    const errs = [...new Set(h.errors)].filter(e => !/packs\.json|404|GPU stall|GL_CLOSE_PATH/.test(e));
    lines.push([!errs.length, 'no errors in the console', errs.slice(0, 3).join(' | ')]);
    await h.close();
    report('play ' + f.slice(0, -4), lines, ((Date.now() - t) / 1000).toFixed(0));
  });
const queue = [...plays, ...units],
  workers = Math.max(1, Math.min(3, os.cpus().length - 1));
await Promise.all(
  Array.from({ length: workers }, async () => {
    while (queue.length) await queue.shift()();
  }),
);
console.log(failed ? `\n${failed} checks failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
