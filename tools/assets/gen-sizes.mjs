// Measures the models of render/modern.ts for the physics: node tools/assets/gen-sizes.mjs
import { writeFileSync } from 'node:fs';
import { load } from '../lib/bundle.mjs';

const root = new URL('../..', import.meta.url).pathname;
const m = await load(
  `export { MODERN } from '${root}src/render/modern'; export { centre } from '${root}src/render/genmeshes'; export { MeshKit } from '${root}src/render/meshkit';`,
);
const out = {};
let tris = 0;
for (const [id, f] of Object.entries(m.MODERN)) {
  const k = new m.MeshKit();
  f(k);
  const d = k.build(),
    bad = d.pos.some((x) => !Number.isFinite(x)) || d.nrm.some((x) => !Number.isFinite(x));
  out[id] = m.centre(d).map((x) => +Math.max(0.0015, x).toFixed(4));
  tris += d.idx.length / 3;
  console.log(
    id.padEnd(12),
    String(d.idx.length / 3).padStart(6),
    'tris',
    out[id].map((x) => (x * 2).toFixed(3)).join(' x '),
    bad ? 'NOT FINITE' : '',
  );
}
writeFileSync(new URL('../../src/shared/gen-sizes.json', import.meta.url), JSON.stringify(out) + '\n');
console.log(Object.keys(out).length, 'models', tris, 'triangles');
