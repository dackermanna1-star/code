// Runs every tests/*.test.ts in Node (type-stripped), headless.
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const only = process.argv[2];
let bad = 0;
for (const f of readdirSync('tests').filter(f => f.endsWith('.test.ts') && (!only || f.includes(only)))) {
  console.log(`\n# ${f}`);
  const r = spawnSync(process.execPath, ['--experimental-transform-types', '--no-warnings', '--input-type=module', '-e',
    `import {run} from './tests/${f}'; import {results} from './tests/assert.ts'; await run(); process.exit(results.some(r=>!r.ok)?1:0)`], { stdio: 'inherit' });
  if (r.status) bad++;
}
console.log(bad ? `\n${bad} suite(s) failed` : '\nall suites passed'); process.exit(bad ? 1 : 0);
