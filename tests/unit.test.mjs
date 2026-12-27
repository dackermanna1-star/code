// Co-ordinates, collision and walking physics, without a browser.
import test from 'node:test'; import assert from 'node:assert/strict';
import { toEN, toLL } from '../web/src/geo.js'; import { Mesh } from '../web/src/mesh.js'; import { collider } from '../web/src/collide.js'; import { Player } from '../web/src/player.js';

// EPSG:6677 values computed with PROJ (pyproj): lat, lon, east, north
const PROJ = [[35.658581, 139.745433, -7958.6435, -37875.0849], [35.710063, 139.8107, -2047.9436, -32166.8884], [35.6251, 139.2436, -53418.0219, -41432.9361], [35.6, 139.95, 10570.9056, -44371.4164], [35.9, 138.95, -79738.0407, -10734.2594]];
test('projection agrees with PROJ to a millimetre, both ways', () => { for (const [la, lo, e, n] of PROJ) { const [E, N] = toEN(la, lo), [a, b] = toLL(e, n); assert.ok(Math.hypot(E - e, N - n) < .001, `${la},${lo}`); assert.ok(Math.abs(a - la) < 1e-8 && Math.abs(b - lo) < 1e-8); } });

// a yard: wall at z = -5, a 15 cm kerb at x = 3..6, a 60 cm block at x = -6..-3, a slab 1.2 m up over z = 4..6
function yard() {
  const M = new Mesh(128, 256, 256), box = (x, y, z, hx, hz, h) => M.box(x, y, z, hx, hz, h, 1, 0, 7); box(0, 0, -5.1, 20, .1, 4); box(4.5, -.5, 0, 1.5, 4, .65); box(-4.5, -.5, 0, 1.5, 4, 1.1); box(0, 1.2, 5, 2, 1, .3);
  const col = collider([M.out()], M.q, 24, 48), world = { height: () => 0, waterY: () => null, tileAt: () => [0, 0], tiles: new Map() }, p = new Player(world); p.extra = { soups: (x, z, o) => o.push([col, x, 0, z]) }; p.place(0, 0, 0); return p;
}
const run = (p, s, I, dt = 1 / 60) => { let top = p.y; for (let t = 0; t < s; t += dt) { p.update(dt, { f: 0, s: 0, u: 0, run: false, jump: false, ...I }); top = Math.max(top, p.y); I.jump = false; } return top; };
test('walks and runs at human speed', () => { const p = yard(); p.yaw = Math.PI / 2; p.place(8, 0, 0); run(p, 1, { f: 1 }); let x = p.x; run(p, 2, { f: 1 }); assert.ok(Math.abs((p.x - x) / 2 - 1.65) < .1, 'walk'); run(p, 1, { f: 1, run: true }); x = p.x; run(p, 1, { f: 1, run: true }); assert.ok(Math.abs(p.x - x - 5.2) < .3, 'run'); });
test('a wall stops the body at shoulder distance', () => { const p = yard(); run(p, 4, { f: 1, run: true }); assert.ok(p.z > -4.75 && p.z < -4.65, `z ${p.z}`); });
test('a wall also stops a long frame and slow flight', () => { const p = yard(); run(p, 3, { f: 1, run: true }, .1); assert.ok(p.z > -5, `z ${p.z}`); const q = yard(); q.fly = true; q.y = 1; q.speed = 50; run(q, 3, { f: 1 }, .05); assert.ok(q.z > -5, `z ${q.z}`); });
test('steps up a kerb but not a knee-high block', () => { const p = yard(); p.yaw = Math.PI / 2; run(p, 2.6, { f: 1 }); assert.ok(Math.abs(p.y - .15) < .02, `y ${p.y}`); const q = yard(); q.yaw = -Math.PI / 2; run(q, 4, { f: 1 }); assert.ok(q.x > -2.9 && q.y < .02, `x ${q.x}`); });
test('jumps about 57 cm and lands again', () => { const p = yard(), top = run(p, 1.2, { jump: true }); assert.ok(top > .5 && top < .65, `top ${top}`); assert.ok(p.ground && Math.abs(p.y) < .01); });
test('falls to the ground when flight stops', () => { const p = yard(); p.place(0, 12, 0); p.fly = false; p.ground = false; run(p, 2.5, {}); assert.ok(p.ground && Math.abs(p.y) < .02); });
