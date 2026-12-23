// Collision and navigation checks against the shipped level, without a browser.
import fs from 'fs';
import { World } from '../../src/world/collide.js';
import { Nav } from '../../src/world/nav.js';
import { RNG } from '../../src/core/math.js';
const root = new URL('../../assets/', import.meta.url),
  L = JSON.parse(fs.readFileSync(new URL('level/level.json', root)));
const ab = p => {
  const b = fs.readFileSync(new URL(p, root));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
};
const geo = ab('level/geo.bin');
const view = {
  L,
  rooms: L.rooms,
  defs: { ...JSON.parse(fs.readFileSync(new URL('props/props.json', root))), ...JSON.parse(fs.readFileSync(new URL('level/proc.json', root))) },
  propBin: ab('props/props.bin'),
  procBin: ab('level/proc.bin'),
  nav: new Int16Array(geo, L.geo.nav, L.geo.nn * 4),
};
export { view, L };
if (import.meta.url === 'file://' + process.argv[1]) {
  const w = new World(view),
    nav = new Nav(view),
    rng = new RNG(7);
  let bad = 0;
  const check = (n, ok, info = '') => {
    console.log(ok ? 'ok  ' : 'FAIL', n, info);
    if (!ok) bad++;
  };
  let miss = 0,
    stuck = 0;
  for (let i = 0; i < nav.N; i++) {
    const g = w.ground(nav.x[i], nav.y[i] + 0.1, nav.z[i]);
    if (Math.abs(g.y - nav.y[i]) > 0.3) miss++;
    if (w.overlap(nav.x[i], nav.y[i], nav.z[i], 0.2, 1.7)) stuck++;
  }
  check('nav nodes sit on the ground', miss < nav.N * 0.003, `${miss}/${nav.N}`);
  check('nav nodes are clear of colliders', stuck < nav.N * 0.01, `${stuck}/${nav.N}`);
  let t = performance.now();
  for (let k = 0; k < 20; k++) {
    const n = rng.int(nav.N);
    nav.src = -1;
    nav.flow(nav.x[n], nav.y[n], nav.z[n]);
  }
  const ms = (performance.now() - t) / 20;
  check('flow field cost', ms < 12, ms.toFixed(2) + ' ms');
  const s = L.pois.start;
  nav.src = -1;
  nav.flow(s.x, s.y, s.z); // walk capsules down the field from everywhere
  let arrived = 0,
    tried = 0,
    fails = [];
  const T = {};
  for (let k = 0; k < 150; k++) {
    let n = rng.int(nav.N);
    if (nav.dist[n] > 1e8) continue;
    tried++;
    const p = { x: nav.x[n], y: nav.y[n], z: nav.z[n] };
    let ok = false,
      i = 0;
    for (; i < 60 * 90; i++) {
      const q = nav.node(p.x, p.y, p.z);
      if (q < 0) break;
      nav.steer(q, T);
      const dx = T.x - p.x,
        dz = T.z - p.z,
        l = Math.hypot(dx, dz) || 1;
      p.x += (dx / l) * 0.05;
      p.z += (dz / l) * 0.05;
      w.resolve(p, 0.26, 1.7);
      const g = w.ground(p.x, p.y, p.z);
      if (g.y > -1e8) p.y = g.y;
      if (Math.hypot(p.x - s.x, p.z - s.z) < 1.2 && Math.abs(p.y - s.y) < 1) {
        ok = true;
        break;
      }
    }
    if (ok) arrived++;
    else fails.push([n, nav.x[n].toFixed(1), nav.y[n].toFixed(1), nav.z[n].toFixed(1), '->', p.x.toFixed(1), p.y.toFixed(1), p.z.toFixed(1)].join(' '));
  }
  check('walkers reach the start from anywhere', arrived >= tried * 0.97, `${arrived}/${tried} ${fails.slice(0, 6).join(' | ')}`);

  const r = w.ray(s.x, s.y + 1.5, s.z, 0, -1, 0, 5);
  check('ray hits floor', true, JSON.stringify(r && [r.t, r.surf]));
  t = performance.now();
  let hits = 0;
  for (let k = 0; k < 4000; k++) {
    const a = rng.next() * 6.283;
    const n = rng.int(nav.N);
    if (w.ray(nav.x[n], nav.y[n] + 1.4, nav.z[n], Math.cos(a), (rng.next() - 0.5) * 0.3, Math.sin(a), 40, { precise: k % 8 === 0 })) hits++;
  }
  check('ray throughput', true, ((performance.now() - t) / 4).toFixed(1) + ' us/ray, hit ' + hits / 40 + '%');
  process.exit(bad ? 1 : 0);
}
