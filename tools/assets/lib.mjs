// Shared helpers for the asset pipeline: cached downloads from Poly Haven / ambientCG (both CC0).
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
export const ROOT = path.resolve(new URL('../..', import.meta.url).pathname);
export const CACHE = process.env.ASSET_CACHE || path.join(ROOT, '.cache');
export const OUT = path.join(ROOT, 'assets');
const UA = { 'User-Agent': 'asset-pipeline/1.0' };
export const ensure = (d) => (fs.mkdirSync(d, { recursive: true }), d);

export async function download(url, file) {
  if (fs.existsSync(file) && fs.statSync(file).size > 0) return file;
  ensure(path.dirname(file));
  let err;
  for (let k = 0; k < 4; k++) {
    try {
      const r = await fetch(url, { headers: UA });
      if (!r.ok) throw new Error(r.status + ' ' + url);
      fs.writeFileSync(file + '.part', Buffer.from(await r.arrayBuffer()));
      fs.renameSync(file + '.part', file);
      return file;
    } catch (e) { err = e; await new Promise((r) => setTimeout(r, 700 * (k + 1))); }
  }
  throw err;
}

// -> {color, normal, rough, ao, metal?, opacity?} local file paths
export async function fetchMaterial(id, res = '2k') {
  const dir = path.join(CACHE, 'mat', `${id}_${res}`);
  if (/^[A-Z]/.test(id)) {
    const zip = path.join(dir, 'm.zip');
    await download(`https://ambientcg.com/get?file=${id}_${res.toUpperCase()}-JPG.zip`, zip);
    if (!fs.existsSync(path.join(dir, 'x'))) {
      ensure(path.join(dir, 'x'));
      execFileSync('python3', ['-I', '-c', 'import zipfile,sys;zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', zip, path.join(dir, 'x')]);
    }
    const f = fs.readdirSync(path.join(dir, 'x'));
    const pick = (re) => { const n = f.find((x) => re.test(x)); return n && path.join(dir, 'x', n); };
    return { color: pick(/_Color\.jpg$/), normal: pick(/_NormalGL\.jpg$/), rough: pick(/_Roughness\.jpg$/), ao: pick(/_AmbientOcclusion\.jpg$/), metal: pick(/_Metalness\.jpg$/), opacity: pick(/_Opacity\.jpg$/), disp: pick(/_Displacement\.jpg$/) };
  }
  const meta = path.join(dir, 'files.json');
  await download(`https://api.polyhaven.com/files/${id}`, meta);
  const j = JSON.parse(fs.readFileSync(meta));
  const out = {};
  const want = { color: /^(diffuse|diff|col|albedo|col_?0?1|coll1)$/i, normal: /^nor_gl$/i, rough: /^rough/i, ao: /^(ao|ambient)/i, disp: /^(displacement|disp)$/i };
  for (const [k, re] of Object.entries(want)) {
    const key = Object.keys(j).find((x) => re.test(x));
    const u = key && j[key][res]?.jpg?.url;
    if (u) out[k] = await download(u, path.join(dir, k + '.jpg'));
  }
  return out;
}

export async function pool(items, n, fn) {
  const res = []; let i = 0;
  await Promise.all([...Array(Math.min(n, items.length))].map(async () => { while (i < items.length) { const k = i++; res[k] = await fn(items[k], k); } }));
  return res;
}
