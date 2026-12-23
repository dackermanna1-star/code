import { rolldown } from 'rolldown';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Inside node_modules so that packages left out of the bundle still resolve.
const CACHE = fileURLToPath(new URL('../../node_modules/.cache/', import.meta.url));

/** Bundle TypeScript source that lives in src/ and import it into Node. */
export async function load(code) {
  mkdirSync(CACHE, { recursive: true });
  const dir = mkdtempSync(join(CACHE, 'bastion-'));
  try {
    const entry = join(dir, 'entry.ts'),
      out = join(dir, 'out.mjs');
    writeFileSync(entry, code);
    const b = await rolldown({ input: entry, platform: 'node', logLevel: 'silent', cwd: process.cwd() });
    const { output } = await b.generate({ format: 'esm', codeSplitting: false });
    writeFileSync(out, output[0].code);
    return await import(pathToFileURL(out).href);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
