/**
 * Downloads CC0 PBR scans from Poly Haven and packs each into two GPU-compressed KTX2 files:
 *   <id>_c.ktx2  RGB = albedo (with a little baked cavity), A = roughness     (sRGB colour, linear alpha)
 *   <id>_n.ktx2  RGB = normal.x, A = normal.y                                 (linear; z is reconstructed)
 * ETC1S transcodes to ETC2/ASTC on Apple GPUs: ~1.4 MB per 1K map in memory instead of 5.6 MB.
 * Usage: node scripts/build-textures.mjs [id …]      (no ids = everything missing from public/tex)
 * Add entries in scripts/textures.json:  "<id>": { "src": "<poly haven id>", "tile": <metres, optional>, "size": 1024 }
 */
import { encodeToKTX2 } from 'ktx2-encoder';
import sharp from 'sharp';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'public/tex'), cache = path.join(root, '.cache/tex');
fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(cache, { recursive: true });
const list = JSON.parse(fs.readFileSync(path.join(root, 'scripts/textures.json'), 'utf8'));
const manFile = path.join(out, 'manifest.json');
const only = process.argv.slice(2);
const get = (url, file) => { if (!fs.existsSync(file) || fs.statSync(file).size < 1000) { execFileSync('curl', ['-sfL', '--retry', '3', '-o', file + '.part', url]); fs.renameSync(file + '.part', file); } return file; };
const json = (url, file) => JSON.parse(fs.readFileSync(get(url, file), 'utf8'));
const quiet = async (fn) => { const l = console.log, w = process.stdout.write; console.log = () => {}; process.stdout.write = () => true; try { return await fn(); } finally { console.log = l; process.stdout.write = w; } };

for (const [id, e] of Object.entries(list)) {
  const cf = path.join(out, id + '_c.ktx2'), nf = path.join(out, id + '_n.ktx2');
  if (only.length ? !only.includes(id) : fs.existsSync(cf) && fs.existsSync(nf)) continue;
  const S = e.size ?? 1024, res = S > 1024 ? '2k' : '1k', src = e.src;
  const files = json(`https://api.polyhaven.com/files/${src}`, path.join(cache, src + '.files.json'));
  const info = json(`https://api.polyhaven.com/info/${src}`, path.join(cache, src + '.info.json'));
  const pick = (...names) => { for (const n of names) if (files[n]?.[res]?.jpg) return files[n][res].jpg.url; return null; };
  const dl = (u, k) => u && get(u, path.join(cache, `${src}_${res}_${k}.jpg`));
  const dF = dl(pick('Diffuse', 'diffuse', 'col_1', 'col1', 'coll1'), 'd'), nF = dl(pick('nor_gl'), 'n'), rF = dl(pick('Rough', 'rough'), 'r'), aF = dl(pick('AO', 'ao'), 'a');
  if (!dF || !nF) { console.error('missing maps for', src, Object.keys(files)); process.exitCode = 1; continue; }
  const raw = async (f, ch) => f ? (await sharp(f).resize(S, S).removeAlpha().toColourspace('srgb').raw().toBuffer()) : null;
  const [d, n, r, a] = await Promise.all([raw(dF), raw(nF), raw(rF), raw(aF)]);
  const c = new Uint8Array(S * S * 4), nn = new Uint8Array(S * S * 4); const chR = r ? r.length / (S * S) : 0, chA = a ? a.length / (S * S) : 0, chN = n.length / (S * S), chD = d.length / (S * S);
  for (let i = 0; i < S * S; i++) {
    const ao = a ? 0.55 + 0.45 * (a[i * chA] / 255) : 1;
    c[i * 4] = d[i * chD] * ao; c[i * 4 + 1] = d[i * chD + (chD > 1 ? 1 : 0)] * ao; c[i * 4 + 2] = d[i * chD + (chD > 1 ? 2 : 0)] * ao; c[i * 4 + 3] = r ? r[i * chR] : 200;
    nn[i * 4] = nn[i * 4 + 1] = nn[i * 4 + 2] = n[i * chN]; nn[i * 4 + 3] = n[i * chN + 1];
  }
  let sum = [0, 0, 0]; for (let i = 0; i < S * S; i += 7) for (let k = 0; k < 3; k++) sum[k] += Math.pow(c[i * 4 + k] / 255, 2.2); sum = sum.map(v => +(v / Math.ceil(S * S / 7)).toFixed(4));
  const enc = (data, srgb, q) => quiet(() => encodeToKTX2(new Uint8Array(4), { isUASTC: false, qualityLevel: q, compressionLevel: 2, generateMipmap: true, isPerceptual: srgb, isSetKTX2SRGBTransferFunc: srgb, isNormalMap: !srgb, imageDecoder: async () => ({ data, width: S, height: S }) }));
  const C = await enc(c, true, 190), N = await enc(nn, false, 225);
  fs.writeFileSync(cf, C); fs.writeFileSync(nf, N);
  const man = fs.existsSync(manFile) ? JSON.parse(fs.readFileSync(manFile, 'utf8')) : {};
  const dim = info.dimensions?.[0] ? info.dimensions[0] / 1000 : 2;
  man[id] = { src, tile: e.tile ?? +dim.toFixed(2), avg: sum, size: S, authors: Object.keys(info.authors ?? {}).join(', ') };
  fs.writeFileSync(manFile, JSON.stringify(Object.fromEntries(Object.entries(man).sort()), null, 1));
  console.log(id, '<-', src, (C.length / 1024 | 0) + ' KB', (N.length / 1024 | 0) + ' KB', 'tile', man[id].tile);
}
