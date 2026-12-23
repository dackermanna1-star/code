// Solves the static equilibrium of an undamaged map and stores the displacements.
//   node tools/structure/bake.mjs <castle|penthouse>
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { load } from '../lib/bundle.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const m = await load(
  `export { chooseMap } from '${root}/src/world/maps'; export * from '${root}/src/sim/structure'; export { StressSolver } from '${root}/src/sim/stress'; export { Flag } from '${root}/src/shared/elements';`,
);
const map = process.argv[2] ?? 'castle',
  e = m.chooseMap(map).build().store,
  { graph, ids } = m.buildStructure(e),
  S = new m.StressSolver(e, graph),
  t0 = performance.now();
for (const i of ids) S.mass[i] = m.elementMass(e, i);
// Only parts connected to the ground take part.
const seen = new Uint8Array(e.cap),
  q = ids.filter((i) => e.flags[i] & m.Flag.Anchor);
for (const i of q) seen[i] = 1;
for (let h = 0; h < q.length; h++)
  graph.each(q[h], (_, o) => {
    if (!seen[o]) {
      seen[o] = 1;
      q.push(o);
    }
  });
console.log(`${ids.length} elements, ${graph.n} joints, ${ids.length - q.length} without support`);
S.begin(q);
while (!S.step(500, 6000));
const out = new Float32Array(ids.length * 6);
ids.forEach((i, k) => {
  for (let c = 0; c < 6; c++) out[k * 6 + c] = S.u[i * 6 + c];
});
writeFileSync(join(root, 'public/assets', map === 'castle' ? '' : map, 'structure.bin'), Buffer.from(out.buffer));
console.log(
  `${S.iter} iterations, ${((performance.now() - t0) / 1000).toFixed(1)} s, ${(out.byteLength / 1024).toFixed(0)} KB`,
);
