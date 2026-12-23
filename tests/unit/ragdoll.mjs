// Drops ragdolls in the real level and checks they stay connected, land on the floor and come to rest.
import fs from 'fs';
import { view, L } from './world.mjs';
import { World } from '../../src/world/collide.js';
import { Physics } from '../../src/world/physics.js';
import { RigDef, Rig } from '../../src/anim/rig.js';
import { ClipLib } from '../../src/anim/clips.js';
const root = new URL('../../assets/', import.meta.url).pathname;
globalThis.fetch = async u => {
  const b = fs.readFileSync(root + String(u).replace('assets/', ''));
  return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) };
};
const lib = new ClipLib();
await lib.load();
const w = new World(view),
  ph = new Physics();
let t = performance.now();
await ph.init();
ph.buildStatic(w, L.ramps);
console.log('static bodies', ph.sys.GetNumBodies(), (performance.now() - t).toFixed(0) + ' ms');
let bad = 0;
const check = (n, ok, i = '') => {
  console.log(ok ? 'ok  ' : 'FAIL', n, i);
  if (!ok) bad++;
};
const cases = [
  ['z_tee', 'Zombie_FW', 300, 4, 0, 6, [0, 0, 0]],
  ['z_soldier', 'Male1_C03_Run', 20, 0, 0, 9, [0, 0, 4]],
  ['z_f5', 'hook_r', 32, 6, 2.72, 1.15, [2, 0, 0]],
  ['z_suit', 'Drunk_FW', 100, -9, 5.4, 12, [-3, 1, 0]],
];
const pos = new Float32Array(3),
  rot = new Float32Array(88);
for (const [id, clip, f, x, y, z, v] of cases) {
  const def = new RigDef(JSON.parse(fs.readFileSync(root + `chars/${id}.json`))),
    rig = new Rig(def);
  lib.sample(lib.by[clip], f, 0, pos, rot);
  rig.fkBody(pos, rot, x, y, z, 0.5);
  const r = ph.createRagdoll(rig, (b, o) => {
    o[0] = v[0];
    o[1] = v[1];
    o[2] = v[2];
  });
  let T = 0,
    mx = 0;
  const t0 = performance.now();
  let n = 0;
  for (; T < 6; T += 1 / 60) {
    ph.step(1 / 60);
    ph.poseRagdoll(r, 1 / 60);
    n++;
    mx = Math.max(mx, r.speed);
    if (r.still > 0.6) break;
  }
  const ms = (performance.now() - t0) / n;
  let lo = 9,
    hi = -9;
  const floor = 0;
  for (let i = 0; i < 22; i++) {
    const h = rig.P[i * 3 + 1] - w.ground(rig.P[i * 3], rig.P[i * 3 + 1] + 0.15, rig.P[i * 3 + 2], 0.3).y;
    lo = Math.min(lo, h);
    hi = Math.max(hi, h);
  }
  // connection error: distance between a body's own joint anchor and the FK joint position
  let err = 0;
  for (const e of r.bodies) {
    const p = e.b.GetPosition(),
      q = e.b.GetRotation(),
      a = e.at,
      W = q.GetW(),
      X = q.GetX(),
      Y = q.GetY(),
      Z = q.GetZ(),
      tx = 2 * (Y * a[2] - Z * a[1]),
      ty = 2 * (Z * a[0] - X * a[2]),
      tz = 2 * (X * a[1] - Y * a[0]);
    const jx = p.GetX() - (a[0] + W * tx + Y * tz - Z * ty),
      jy = p.GetY() - (a[1] + W * ty + Z * tx - X * tz),
      jz = p.GetZ() - (a[2] + W * tz + X * ty - Y * tx),
      b = e.p.b * 3;
    err = Math.max(err, Math.hypot(jx - rig.P[b], jy - rig.P[b + 1], jz - rig.P[b + 2]));
  }
  check(
    `${id} ${clip}`,
    lo > floor - 0.14 && hi - floor < 1.3 && err < 0.09 && T < 5.9 && mx < 14,
    `rest ${T.toFixed(1)}s, height ${(lo - floor).toFixed(2)}..${(hi - floor).toFixed(2)}, joint gap ${(err * 100).toFixed(1)} cm, peak ${mx.toFixed(1)} m/s, ${ms.toFixed(2)} ms/step`,
  );
  ph.removeRagdoll(r);
}
{
  const rig = new Rig(new RigDef(JSON.parse(fs.readFileSync(root + 'chars/z_tee.json')))),
    r = ph.createRagdoll(rig, null);
  for (let i = 0; i < 60; i++) ph.step(1 / 60);
  ph.poseRagdoll(r, 1 / 60);
  check('a body with no pose does not freeze the solver', Number.isFinite(rig.P[0]));
  ph.removeRagdoll(r);
}
process.exit(bad ? 1 : 0);
