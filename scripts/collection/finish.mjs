// After build.py and flats.py:  node scripts/collection/finish.mjs   (Node 22.18+, which strips TypeScript types)
// Writes `tris` and `aspect` from the finished files into src/data/collection.ts, checks the catalogue, writes CREDITS.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const tsPath = path.join(root, 'src/data/collection.ts');
const pub = (f) => path.join(root, 'public', f);
const { collection } = await import(tsPath);
const py = fs.readFileSync(path.join(root, 'scripts/collection/build.py'), 'utf8');

const problems = [];
const facts = new Map();

function glb(file) {
  const b = fs.readFileSync(file);
  const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
  const p = j.meshes[0].primitives[0];
  const pos = j.accessors[p.attributes.POSITION];
  const dims = pos.max.map((v, i) => v - pos.min[i]);
  if (Math.abs(pos.min[1]) > 1e-3 * dims[1]) problems.push(`${file}: base is not at y = 0`);
  return { tris: j.accessors[p.indices].count / 3, dims, kb: Math.round(b.length / 1024) };
}
function webp(file) {
  const b = fs.readFileSync(file);
  const kind = b.subarray(12, 16).toString();
  let w, h;
  if (kind === 'VP8 ') [w, h] = [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  else if (kind === 'VP8X') [w, h] = [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  else throw new Error(`${file}: unhandled WebP ${kind}`);
  return { aspect: w / h, kb: Math.round(b.length / 1024) };
}

const seen = new Set();
for (const a of collection) {
  if (seen.has(a.id)) problems.push(`${a.id}: duplicate id`);
  seen.add(a.id);
  const file = pub(a.model ?? a.image);
  if (!fs.existsSync(file)) { problems.push(`${a.id}: missing ${file}`); continue; }
  const f = a.model ? glb(file) : webp(file);
  facts.set(a.id, f);
  if (a.model) {
    const big = Math.max(...f.dims);
    if (Math.abs(big - a.size) > 0.02 * a.size) problems.push(`${a.id}: size ${a.size} but model measures ${big.toFixed(4)}`);
  }
  for (const k of ['context', 'description']) {
    const n = a[k].split(/\s+/).length;
    if (n < 15 || n > 45) problems.push(`${a.id}: ${k} has ${n} words`);
  }
}
for (const f of fs.readdirSync(pub('collection'))) {
  if (/\.(glb|webp)$/.test(f) && !seen.has(f.replace(/\.\w+$/, ''))) problems.push(`${f}: not in the catalogue`);
}

let ts = fs.readFileSync(tsPath, 'utf8');
for (const [id, f] of facts) {
  const start = ts.indexOf(`    id: '${id}',`);
  const end = ts.indexOf('\n  },', start);
  let block = ts.slice(start, end);
  if (f.tris) {
    block = block.replace(/\n {4}tris: [\d_]+,/, '').replace(/(\n {4}size: )/, `\n    tris: ${f.tris},$1`);
  } else {
    block = block.replace(/aspect: [\d.]+/, `aspect: ${+f.aspect.toFixed(3)}`);
  }
  ts = ts.slice(0, start) + block + ts.slice(end);
}
fs.writeFileSync(tsPath, ts);

const src = (id) => {
  const line = py.match(new RegExp(`'${id}': dict\\(src=\\[([\\s\\S]*?)\\], `))?.[1] ?? '';
  const si = [...line.matchAll(/SI % \('([^']+)', '([^']+)'\)/g)].map((m) => `Smithsonian 3D package \`${m[1]}\`, file \`${m[2]}.glb\``);
  const ob = [...line.matchAll(/OBJAVERSE % '[^/]+\/([0-9a-f]+)'/g)].map((m) => `Sketchfab model [\`${m[1]}\`](https://sketchfab.com/models/${m[1]}), uploaded CC0 by the institution or its digitisation project`);
  return [...si, ...ob].join('; ');
};
const row = (a) => {
  const origin = a.model ? src(a.id) : 'Institution’s open-access photograph (see record)';
  return `| \`${a.id}\` | ${a.name} | ${a.holder}${a.accession ? `, ${a.accession}` : ''} | [record](${a.sourceUrl}) | ${origin} | ${a.licence} |`;
};
const head = '| id | Object | Holder, accession no. | Record | File used | Licence |\n|---|---|---|---|---|---|';
fs.writeFileSync(pub('collection/CREDITS.md'), `# Collection credits

Every object here is real, or a cast of a real one where its label says so. The files are released by the holding institutions (or NASA) as CC0 or public domain; no
permission or attribution is required, but the institutions ask to be credited, and we do so here and on each label.
No endorsement by any of them is implied.

Changes made for this museum: scans were decimated, unwrapped again and baked to one colour and one normal texture,
scaled to the size in the catalogue record and turned upright; photographs were resized, and some were cropped to remove
studio background. The mammoth scan has no colour data, so its bone tint is ours. Objaverse (Allen Institute for AI)
served as the download mirror for the Sketchfab models; the licence is the uploader’s CC0 dedication.

Label texts were written for this museum from the institutions’ records. To rebuild everything, see
\`scripts/collection/\` (\`build.py\`, \`flats.py\`, \`finish.mjs\`).

## 3D scans

${head}
${collection.filter((a) => a.model).map(row).join('\n')}

## Photographs of flat works, vases and reliefs

${head}
${collection.filter((a) => a.image).map(row).join('\n')}

## Further sources used for the labels

- Obłazowa boomerang, date: Talamo et al., “Boomerang and bones”, PLOS One 20(6), 2025, e0324911.
- ALH 84001, age: Lapen et al., Science 328, 2010, 347–351.
- Maszycka Cave, calibrated dates: Kozłowski et al., Quaternary International 2012; Journal of Paleolithic Archaeology 2022, doi 10.1007/s41982-022-00125-9.
- Doryphoros, ownership dispute: The Art Newspaper, 30 March 2022; MPR News, 25 April 2024.
- Triceratops “Hatcher”, composite mount and cast: Smithsonian National Museum of Natural History, Smithsonian Voices, August 2018.
`);

let total = 0;
for (const f of fs.readdirSync(pub('collection'))) total += fs.statSync(pub(`collection/${f}`)).size;
for (const a of collection) {
  const f = facts.get(a.id);
  if (f) console.log([a.id.padEnd(22), a.gallery.padEnd(22), a.display.padEnd(7), String(f.tris ?? '–').padStart(6), `${f.kb} KB`.padStart(8), f.dims ? f.dims.map((d) => d.toFixed(3)).join(' × ') : ''].join(' '));
}
console.log(`${collection.length} objects, ${(total / 1e6).toFixed(1)} MB`);
if (problems.length) { console.error('\nPROBLEMS\n' + problems.join('\n')); process.exitCode = 1; }
