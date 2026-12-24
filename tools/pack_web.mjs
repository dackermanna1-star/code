// Build a version for static hosting: the same page and sources, with the assets gathered into a few packs.
// usage: node tools/pack_web.mjs [out_dir]      groups come from asset_groups.json (what each universe requests while loading)
import fs from 'fs';
import path from 'path';

const root = path.resolve(import.meta.dirname, '..'),
  out = path.resolve(process.argv[2] || path.join(root, 'dist')),
  LIMIT = 24 * 1024 * 1024;
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const all = walk(path.join(root, 'assets')).map(f => path.relative(path.join(root, 'assets'), f)),
  groups = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset_groups.json')));

const users = new Map();
for (const [world, list] of Object.entries(groups)) for (const f of list) users.set(f, [...(users.get(f) || []), world]);
const groupOf = f => {
  const u = users.get(f);
  if (!u) return 'extra'; // only wanted now and then: loaded on demand
  if (u.includes('house')) return 'house';
  return u.length > 1 ? 'shared' : u[0];
};
const sets = {};
for (const f of all) (sets[groupOf(f)] ||= []).push(f);

fs.mkdirSync(path.join(out, 'packs'), { recursive: true });
const index = {},
  HEAD = Buffer.from('HIU asset pack\x00\x01'); // so that a pack is not mistaken for the first picture in it
for (const [name, files] of Object.entries(sets)) {
  let n = 1, parts = [], size = 0;
  const flush = () => {
    if (!parts.length) return;
    const file = `packs/${name}${n++}.bin`;
    let at = HEAD.length;
    for (const [f, b] of parts) {
      index[f] = [file, at, b.length];
      at += b.length;
    }
    fs.writeFileSync(path.join(out, file), Buffer.concat([HEAD, ...parts.map(p => p[1])]));
    console.log(file, (at / 1e6).toFixed(1) + ' MB', parts.length, 'files');
    parts = [];
    size = 0;
  };
  for (const f of files.sort()) {
    const b = fs.readFileSync(path.join(root, 'assets', f));
    if (size + b.length > LIMIT) flush();
    parts.push([f, b]);
    size += b.length;
  }
  flush();
}
fs.writeFileSync(path.join(out, 'packs.json'), JSON.stringify(index));
for (const d of ['src', 'vendor']) fs.cpSync(path.join(root, d), path.join(out, d), { recursive: true });
fs.renameSync(path.join(out, 'vendor/three/LICENSE'), path.join(out, 'vendor/three/LICENSE.txt'));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
fs.writeFileSync(path.join(out, 'index.html'), html.replace('<meta name="viewport"', '<meta name="assets" content="packed">\n<meta name="viewport"'));
