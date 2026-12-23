// Minimal client for the Poly Haven asset API (all assets are CC0).
// Files are cached under .cache/polyhaven so repeated bakes are offline.
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const CACHE = join(ROOT, '.cache/polyhaven');
export const PUBLIC = join(ROOT, 'public/assets');
const HEADERS = { 'User-Agent': 'castle-sim-asset-fetch/1.0' };

const exists = (p) =>
  stat(p).then(
    (s) => s.size > 0,
    () => false,
  );

async function get(url, tries = 4) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: HEADERS });
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (i >= tries - 1) throw e;
      await new Promise((r) => setTimeout(r, 800 * 2 ** i));
    }
  }
}

const inflight = new Map();

/** Download `url` into the cache (once) and return the local path. */
export function cached(url, rel) {
  let job = inflight.get(rel);
  if (!job) inflight.set(rel, (job = fetchInto(url, join(CACHE, rel))));
  return job;
}

async function fetchInto(url, p) {
  if (!(await exists(p))) {
    await mkdir(dirname(p), { recursive: true });
    // write-then-rename so a concurrent process never reads a partial file
    const tmp = `${p}.${process.pid}.tmp`;
    await writeFile(tmp, await get(url));
    await rename(tmp, p);
  }
  return p;
}

/** Asset file listing. */
export async function files(id) {
  const p = await cached(`https://api.polyhaven.com/files/${id}`, `meta/${id}.json`);
  return JSON.parse(await readFile(p, 'utf8'));
}

const MAPS = {
  diff: ['Diffuse', 'diff', 'Color', 'col1', 'coll1'],
  nor: ['nor_gl'],
  arm: ['arm'],
  rough: ['Rough'],
  ao: ['AO'],
  disp: ['Displacement'],
  metal: ['Metal'],
};

/** Fetch one texture map of a texture asset, returns local path or null. */
export async function textureMap(id, map, res = '1k', fmt = 'jpg') {
  const f = await files(id);
  for (const key of MAPS[map]) {
    const e = f[key]?.[res]?.[fmt] ?? f[key]?.[res]?.png ?? f[key]?.[res]?.jpg;
    if (e) return cached(e.url, `tex/${id}/${map}_${res}.${e.url.split('.').pop()}`);
  }
  return null;
}
