// Re-derives the root track of a clip recorded face down. The capture's heading comes from the direction the
// pelvis faces, which is meaningless when that direction is the floor; here it is the line from hips to head.
// Usage: node tools/assets/reroot.mjs <clip> <firstFrame> <lastFrame>   (run once; the clip is rewritten in place)
import fs from 'node:fs';
import { ClipLib, fk, NB, B, LEG } from '../../src/anim/clips.js';
import { qmul } from '../../src/anim/quat.js';

const [name, a, b] = process.argv.slice(2),
  dir = new URL('../../assets/anim/', import.meta.url).pathname;
const meta = JSON.parse(fs.readFileSync(dir + 'clips.json')),
  raw = fs.readFileSync(dir + 'clips.bin'),
  S = meta.stride;
const lib = new ClipLib();
lib.d = new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
lib.parents = meta.parents;
lib.off = meta.refOffsets;
const entry = meta.clips.find(c => c[0] === name),
  clip = { start: entry[2], n: entry[3] };
if (entry[4]) throw new Error('already re-rooted');
const pos = new Float32Array(3),
  rot = new Float32Array(NB * 4),
  P = new Float32Array(NB * 3),
  G = new Float32Array(NB * 4),
  step = [0, 0, 0],
  frames = [];
let x = 0,
  z = 0,
  yaw = 0,
  prev = null;
for (let f = 0; f < clip.n; f++) {
  if (f) {
    lib.root(clip, f - 1, f, 0, step);
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    x += step[0] * c + step[1] * s;
    z += -step[0] * s + step[1] * c;
    yaw += step[2];
  }
  lib.sample(clip, f, 0, pos, rot);
  fk(lib, pos, rot, P, G);
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    hx = P[B.head * 3] - P[0],
    hz = P[B.head * 3 + 2] - P[2],
    px = pos[0] * LEG,
    pz = pos[2] * LEG;
  let head = Math.atan2(hx * c + hz * s, -hx * s + hz * c);
  if (prev !== null) head = prev + Math.atan2(Math.sin(head - prev), Math.cos(head - prev));
  prev = head;
  const q = [0, 0, 0, 0];
  qmul(q, 0, [Math.cos(yaw / 2), 0, Math.sin(yaw / 2), 0], 0, rot, 0);
  frames.push({ x: x + px * c + pz * s, z: z - px * s + pz * c, head, q });
}
const smooth = (key, sigma) =>
  frames.map((_, i) => {
    let t = 0,
      w = 0;
    for (let k = -30; k <= 30; k++) {
      const j = Math.min(frames.length - 1, Math.max(0, i + k)),
        g = Math.exp((-k * k) / (2 * sigma * sigma));
      t += frames[j][key] * g;
      w += g;
    }
    return t / w;
  });
const rx = smooth('x', 6),
  rz = smooth('z', 6),
  rh = smooth('head', 9),
  clampI = v => Math.max(-32767, Math.min(32767, Math.round(v)));
frames.forEach((fr, f) => {
  const o = (clip.start + f) * S,
    c = Math.cos(rh[f]),
    s = Math.sin(rh[f]),
    ox = fr.x - rx[f],
    oz = fr.z - rz[f],
    q = [0, 0, 0, 0];
  lib.d[o] = clampI(((ox * c - oz * s) / LEG) * 16000);
  lib.d[o + 2] = clampI(((ox * s + oz * c) / LEG) * 16000);
  if (f) {
    const dx = rx[f] - rx[f - 1],
      dz = rz[f] - rz[f - 1],
      c0 = Math.cos(rh[f - 1]),
      s0 = Math.sin(rh[f - 1]);
    lib.d[o + 3] = clampI(((dx * c0 - dz * s0) / LEG) * 100000);
    lib.d[o + 4] = clampI(((dx * s0 + dz * c0) / LEG) * 100000);
    lib.d[o + 5] = clampI((rh[f] - rh[f - 1]) * 50000);
  }
  qmul(q, 0, [Math.cos(rh[f] / 2), 0, -Math.sin(rh[f] / 2), 0], 0, fr.q, 0);
  for (let k = 0; k < 4; k++) lib.d[o + 6 + k] = clampI(q[k] * 32767);
});
entry[2] += +a;
entry[3] = b - a + 1;
entry[4] = 'rerooted';
fs.writeFileSync(dir + 'clips.bin', Buffer.from(lib.d.buffer));
fs.writeFileSync(dir + 'clips.json', JSON.stringify(meta));
