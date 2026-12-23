// Builds dist/: the same source, with the hundreds of asset files merged into a few packs that load quickly over the web.
//   node tools/pack.mjs        then: node tools/serve.mjs dist
import fs from 'node:fs';
import path from 'node:path';

const root = new URL('..', import.meta.url).pathname,
  out = root + 'dist/',
  LIMIT = 15e6;
const walk = dir => fs.readdirSync(root + dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
const copy = f => {
  fs.mkdirSync(path.dirname(out + f), { recursive: true });
  fs.copyFileSync(root + f, out + f);
};

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out + 'packs', { recursive: true });

const files = {},
  packs = [],
  sizes = [];
let parts = [],
  size = 0;
const flush = () => {
  if (!parts.length) return;
  const name = `packs/p${packs.length}.bin`;
  fs.writeFileSync(out + name, Buffer.concat(parts));
  packs.push(name);
  sizes.push(size);
  parts = [];
  size = 0;
};
// what the title screen waits for comes first
const order = ['level', 'atlas', 'props', 'anim', 'chars', 'audio', 'stex', 'ptex'],
  rank = f => {
    const i = order.indexOf(f.split('/')[1]);
    return i < 0 ? 99 : i;
  };
for (const f of walk('assets')
  .filter(f => !f.startsWith('assets/fonts/'))
  .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))) {
  const data = fs.readFileSync(root + f);
  if (size + data.length > LIMIT) flush();
  files[f.slice('assets/'.length)] = [packs.length, size, data.length];
  parts.push(data);
  size += data.length;
}
flush();
fs.writeFileSync(out + 'packs.json', JSON.stringify({ files, packs, sizes }));
for (const f of ['index.html', 'CREDITS.md', ...walk('src').filter(f => !f.startsWith('src/dev/')), ...walk('vendor'), ...walk('assets/fonts')])
  if (fs.existsSync(root + f)) copy(f);

const all = fs.readdirSync(out, { recursive: true, withFileTypes: true }).filter(e => e.isFile());
const bytes = all.reduce((n, e) => n + fs.statSync(path.join(e.parentPath, e.name)).size, 0);
console.log(`${Object.keys(files).length} assets in ${packs.length} packs, ${all.length} files, ${(bytes / 1e6).toFixed(1)} MB`);
