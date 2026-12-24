// Runs every tests/*.test.ts in Node (types stripped), one process each, side by side.
import { readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const only = process.argv[2], files = readdirSync('tests').filter(f => f.endsWith('.test.ts') && (!only || f.includes(only)));
const runs = files.map(f => new Promise(done => {
  const p = spawn(process.execPath, ['--experimental-transform-types', '--no-warnings', '--input-type=module', '-e',
    `import {run} from './tests/${f}'; import {results} from './tests/assert.ts'; await run(); process.exit(results.some(r=>!r.ok)?1:0)`]);
  let out = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); p.on('close', c => { console.log(`\n# ${f}\n${out.trimEnd()}`); done(c ? 1 : 0); });
}));
const bad = (await Promise.all(runs)).reduce((a, b) => a + b, 0);
console.log(bad ? `\n${bad} suite(s) failed` : '\nall suites passed'); process.exit(bad ? 1 : 0);
