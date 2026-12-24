// Puts every clip's feet on the floor. Retargeting leaves each performer a few centimetres too high, which also stops foot planting from engaging.
// Usage: node tools/assets/ground.mjs [--write]. Running it again changes nothing.
import fs from 'node:fs';
import { B, NB, LEG, SOLE, ClipLib, fk } from '../../src/anim/clips.js';

const DIR = new URL('../../assets/anim/', import.meta.url),
  S = 94;
const SKIP = new Set(['crawl']); // never stands
const RISE = /^getup/; // starts lying down, already level there; only the standing end is too high

const j = JSON.parse(fs.readFileSync(new URL('clips.json', DIR), 'utf8')),
  buf = fs.readFileSync(new URL('clips.bin', DIR)),
  d = new Int16Array(buf.buffer, buf.byteOffset, buf.length / 2),
  lib = Object.assign(new ClipLib(), { d, fps: j.fps, parents: j.parents, off: j.refOffsets }),
  pos = new Float32Array(3),
  rot = new Float32Array(NB * 4),
  P = new Float32Array(NB * 3),
  G = new Float32Array(NB * 4);
for (const [name, group, start, n] of j.clips) {
  const c = { start, n },
    low = [];
  for (let f = 0; f < n; f++) {
    lib.sample(c, f, 0, pos, rot);
    fk(lib, pos, rot, P, G);
    low.push(Math.min(P[B.lfoot * 3 + 1] - SOLE.ankle, P[B.rfoot * 3 + 1] - SOLE.ankle, P[B.ltoe * 3 + 1] - SOLE.toe, P[B.rtoe * 3 + 1] - SOLE.toe));
  }
  const s = [...low].sort((a, b) => a - b),
    q = p => s[Math.min(n - 1, Math.floor(p * n))],
    lift = RISE.test(name) ? low.slice(-8).reduce((a, b) => a + b, 0) / 8 : q(0.25);
  console.log(
    `${group.padEnd(9)} ${name.padEnd(38)} lowest ${(q(0) * 100).toFixed(1)}  lift ${(lift * 100).toFixed(1)}  median ${(q(0.5) * 100).toFixed(1)}  highest ${(q(0.999) * 100).toFixed(1)} cm`,
  );
  if (SKIP.has(name) || !process.argv.includes('--write')) continue;
  for (let f = 0; f < n; f++) {
    const t = RISE.test(name) ? f / (n - 1) : 1;
    d[(start + f) * S + 1] -= Math.round((lift / LEG) * 16000 * t * t * (3 - 2 * t));
  }
}
if (process.argv.includes('--write')) fs.writeFileSync(new URL('clips.bin', DIR), Buffer.from(d.buffer, d.byteOffset, d.byteLength));
