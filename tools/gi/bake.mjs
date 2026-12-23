// Bakes the diffuse light of the undamaged castle for every time of day.
//   node tools/gi/bake.mjs [golden noon ...]
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { load } from '../lib/bundle.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const src = `
export { GiScene, packProbes } from '${root}/src/gi/tracer';
export { castleLamps } from '${root}/src/gi/scene';
export { buildCastle } from '${root}/src/world/castle';
export { terrainHeight } from '${root}/src/world/terrain';
export { TIMES, atmosphere } from '${root}/src/shared/atmosphere';
export { PROBE_COUNT } from '${root}/src/shared/grid';`;

if (isMainThread) {
  const { TIMES } = await load(src);
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : TIMES.map((t) => t.id);
  mkdirSync(join(root, 'public/assets/gi'), { recursive: true });
  const queue = [...ids],
    t0 = performance.now();
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let id; (id = queue.shift());)
        await new Promise((ok, no) => {
          const w = new Worker(new URL(import.meta.url), { workerData: id });
          w.on('message', (b) => {
            writeFileSync(join(root, `public/assets/gi/${id}.bin`), b);
            console.log(id, (b.length / 1024).toFixed(0), 'KB', ((performance.now() - t0) / 1000).toFixed(0) + 's');
            ok();
          });
          w.on('error', no);
        });
    }),
  );
} else {
  const m = await load(src),
    w = m.buildCastle(),
    s = new m.GiScene(w.store, m.terrainHeight),
    time = m.TIMES.find((t) => t.id === workerData);
  s.atm = m.atmosphere(time);
  for (const l of m.castleLamps(w, time.torch)) s.lamps.set(l.id, l);
  for (let i = 0; i < m.PROBE_COUNT; i++) s.gatherLamps(i);
  // Each pass adds one bounce; the last ones accumulate samples.
  const passes = [
    [48, 0],
    [64, 0],
    [96, 0],
    [128, 0],
    [256, 0],
    [512, 1 / 3],
  ];
  passes.forEach(([rays, keep], k) => {
    for (let i = 0; i < m.PROBE_COUNT; i++)
      if (s.state[i] === 1 || k > 3) s.trace(i, s.state[i] === 1 ? rays : 96, keep);
  });
  parentPort.postMessage(m.packProbes(s));
}
