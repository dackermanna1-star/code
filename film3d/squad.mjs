// Soldiers for the film: grown men on the captured runs, two hands on a rifle. Writes the bones of each, 60 times a second, as grab.cjs does.
// node film3d/squad.mjs out.json seconds '[{"x":0,"z":0,"clip":"Jog_Wild","v":4.6,"yaw":1.57,"aim":0,"t":0}, ...]'     x grows along yaw at v metres a second; aim 0 carried across the chest, 1 at the shoulder
import fs from 'fs'; import { decodeChar, decodeClips } from '../src/rig.js'; import { Npc } from '../src/anim.js'; import { v3, quat, noise1 } from '../src/math.js';
const A = new URL('../assets/char/', import.meta.url), J = f => JSON.parse(fs.readFileSync(new URL(f, A))), man = decodeChar(J('man.json')), clips = decodeClips(J('anim.json')), [out, T, spec] = process.argv.slice(2); const N = Math.round(+T * 60) + 1, frames = Array.from({ length: N }, () => ({ d: [], s: [], l: [], hero: [0, 0, 0, 'ground'] })), guns = [];
JSON.parse(spec).forEach((o, k) => {
  const n = new Npc(man, clips, { who: 1, x: 0, y: o.y || 0, z: o.z || 0, yaw: o.yaw ?? Math.PI / 2, clip: o.clip || 'Jog_Wild', s: o.s || 1.02, stand: 0 }), V = o.v ?? 4.6, nat = V ? n.natural(n.clip) : 1; n.t = (o.t ?? k * .37) % 3; n.rate = V ? V / nat : 1; n.head = [0, 0]; n.seed = k * 7.31 + 1; const f = [Math.sin(n.yaw), 0, Math.cos(n.yaw)], r = [-f[2], 0, f[0]]; let x = -.5 * V, gun = [];
  for (let i = -30; i < N; i++) {
    n.x = (o.x || 0) + f[0] * x; n.z = (o.z || 0) + f[2] * x; x += V / 60; n.update(1 / 60); const R = n.r, a = (o.aimAt ? Math.min(1, Math.max(0, (i / 60 - o.aimAt) / .35)) : 0) || o.aim || 0, c = R.gp[R.ix.chest], qc = R.gq[R.ix.chest], up = [0, 1, 0], bob = Math.sin(i * .21 + k) * .012, sway = noise1(i * .02 + k * 9) * .05;
    // the gun first, then the hands go to it
    const low = v3.add(v3.mad(v3.mad(c, f, .27), r, .10), [0, .02 + bob, 0]), high = v3.add(v3.mad(v3.mad(c, f, .30), r, .07), [0, .20 + bob * .3, 0]), p = v3.lerp(low, high, a), d = v3.norm(v3.lerp(v3.add(v3.mad(v3.mul(f, .62), r, -.62), [0, -.42 + sway, 0]), v3.add(f, [0, sway * .4 - .03, noise1(i * .017 + k) * .03]), a));
    const hr = v3.add(v3.mad(p, d, -.10), [0, -.05, 0]), hl = v3.add(v3.mad(p, d, .26), [0, -.02, 0]); R.ik('uarmR', 'farmR', 'handR', hr, v3.add(v3.mul(r, 1), [0, -.8, 0]), 1, false); R.ik('uarmL', 'farmL', 'handL', hl, v3.add(v3.mul(r, -1), [0, -.8, 0]), 1, false); const M = R.matrices();
    if (i >= 0) { frames[i].s.push([1, k, o.tint || [.18, .20, .21, 1], [.6, -1e3, 0, 0], Array.from(M.subarray(0, R.n * 12), v => +v.toFixed(5))]); gun.push([...p, ...d].map(v => +v.toFixed(4))); }
  } guns.push(gun);
}); fs.writeFileSync(out, JSON.stringify({ hz: 60, frames, guns, statics: [], dyn: [] })); console.log(out, N, 'ticks', guns.length, 'men');
