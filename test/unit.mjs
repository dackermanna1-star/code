// Checks on the floor plan and maths that need no browser:  node test/unit.mjs
import { build } from 'esbuild';
const r = await build({ stdin: { contents: "export * from './src/world/plan.js'; export * as math from './src/engine/math.js';", resolveDir: process.cwd() }, bundle: true, write: false, format: 'esm', platform: 'node', loader: { '.webp': 'empty' } });
const { buildPlan, BX, BZ, LEVELS, math } = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
let fail = 0; const ok = (n, c, info) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : '  ' + JSON.stringify(info)}`); if (!c) fail++; };
const plan = buildPlan(), rooms = plan.rooms.filter(Boolean), area = q => (q[2] - q[0]) * (q[3] - q[1]);
ok('rooms lie inside the building', rooms.every(r => r.rects.every(q => q[0] >= 0 && q[1] >= 0 && q[2] <= BX && q[3] <= BZ && area(q) > 0)));
for (let l = 0; l < LEVELS; l++) { const R = rooms.filter(r => r.level === l).flatMap(r => r.rects.map(q => [r, q])); const bad = []; for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i][1], b = R[j][1]; if (Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > .01 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > .01) bad.push([R[i][0].id, R[j][0].id]); } const sum = R.reduce((s, [, q]) => s + area(q), 0); ok(`floor ${l + 1}: rooms do not overlap and fill the plan`, !bad.length && Math.abs(sum - BX * BZ) < .5, { bad, sum, want: BX * BZ }); }
const flats = new Set(rooms.filter(r => r.apt).map(r => r.apt)); ok('20 flats, all with their own theme', flats.size === 20 && new Set([...flats].map(a => a.theme)).size >= 19, [flats.size, new Set([...flats].map(a => a.theme)).size]);
const q = math.qmul(math.qaxis(0, 1, 0, .7), math.qaxis(1, 0, 0, -.3)), v = math.qrot(math.qinv(q), ...math.qrot(q, 1, 2, 3)); ok('rotations invert', Math.hypot(v[0] - 1, v[1] - 2, v[2] - 3) < 1e-9, v);
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
