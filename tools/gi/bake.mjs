// Bakes the diffuse light of an undamaged map for every time of day.
//   node tools/gi/bake.mjs <castle|penthouse> [golden noon ...]
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { load } from '../lib/bundle.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const src = `
export { GiScene, packProbes } from '${root}/src/gi/tracer';
export { startLamps } from '${root}/src/gi/scene';
export { chooseMap } from '${root}/src/world/maps';
export { TIMES, atmosphere } from '${root}/src/shared/atmosphere';
export { PROBE_COUNT } from '${root}/src/shared/grid';`;

if (isMainThread) {
  const { TIMES } = await load(src);
  const [map = 'castle', ...only] = process.argv.slice(2),
    ids = only.length ? only : TIMES.map((t) => t.id),
    out = join(root, 'public/assets', map === 'castle' ? '' : map, 'gi');
  mkdirSync(out, { recursive: true });
  const queue = [...ids],
    t0 = performance.now();
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let id; (id = queue.shift());)
        await new Promise((ok, no) => {
          const w = new Worker(new URL(import.meta.url), { workerData: { map, id } });
          w.on('message', (b) => {
            writeFileSync(join(out, `${id}.bin`), b);
            console.log(id, (b.length / 1024).toFixed(0), 'KB', ((performance.now() - t0) / 1000).toFixed(0) + 's');
            ok();
          });
          w.on('error', no);
        });
    }),
  );
} else {
  const m = await load(src),
    map = m.chooseMap(workerData.map),
    w = map.build(),
    s = new m.GiScene(w.store, map.ground),
    time = map.times.find((t) => t.id === workerData.id);
  s.atm = m.atmosphere(time);
  for (const l of m.startLamps(w, time.torch)) s.lamps.set(l.id, l);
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
