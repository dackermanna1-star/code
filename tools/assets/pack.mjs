// Packs the texture layers only the penthouse uses into one file:
//   u32 length of the index | index { id: [c, n, h, end] } as json, padded to 4 | images
// Run after bake-materials.mjs and bake-props.mjs penthouse: node tools/assets/pack.mjs
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { LOOSE } from './bake-materials.mjs';
import { PUBLIC } from './polyhaven.mjs';

const json = async (name) => JSON.parse(await readFile(new URL(`../../src/shared/${name}`, import.meta.url), 'utf8'));
const layers = await json('layers-penthouse.json'),
  props = await json('props-penthouse.json');
const ids = [...layers.hero, ...layers.detail].map((l) => l.id).concat(props.hero, props.detail);
const index = {},
  parts = [];
let at = 0;
for (const id of ids) {
  index[id] = [at];
  for (const f of ['_c.webp', '_n.jpg', '_h.webp']) {
    const b = await readFile(join(LOOSE, id + f));
    parts.push(b);
    at += b.length;
    index[id].push(at);
  }
}
let head = Buffer.from(JSON.stringify(index));
head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 32)]);
const out = join(PUBLIC, 'penthouse');
await mkdir(out, { recursive: true });
await writeFile(
  join(out, 'materials.bin'),
  Buffer.concat([Buffer.from(Uint32Array.of(head.length).buffer), head, ...parts]),
);
console.log(ids.length, 'layers', (at / 1048576).toFixed(1), 'MB');
