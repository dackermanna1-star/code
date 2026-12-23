import { rolldown } from 'rolldown';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Bundle TypeScript source that lives in src/ and import it into Node. */
export async function load(code) {
  const dir = mkdtempSync(join(tmpdir(), 'bastion-'));
  try {
    const entry = join(dir, 'entry.ts'), out = join(dir, 'out.mjs');
    writeFileSync(entry, code);
    const b = await rolldown({ input: entry, platform: 'node', logLevel: 'silent', cwd: process.cwd() });
    const { output } = await b.generate({ format: 'esm', codeSplitting: false });
    writeFileSync(out, output[0].code);
    return await import(pathToFileURL(out).href);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
