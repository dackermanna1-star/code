import fs from 'fs'; import { handle } from '../src/gen/api.js';
handle({ type: 'seed', seed: 1990 }); let r; for (const [i, k] of [[0, 0], [1, 0], [0, 0]]) { const t = performance.now(); r = handle({ type: 'gen', i, k }); console.log(i, k, 'ms', (performance.now() - t).toFixed(0), 'verts', r.mesh.verts.length / 18, 'lm', r.bake.lmW, r.bake.lmH, 'walls', r.layout.walls.length); }
const b = r.bake, f = h => { const e = (h >> 10) & 31, m = h & 1023; return e ? 2 ** (e - 15) * (1 + m / 1024) : m / 1024 * 2 ** -14; }, im = new Uint8Array(b.lmW * b.lmH * 3); let mx = 0, s = 0, n = 0;
for (let o = 0; o < b.lmW * b.lmH; o++) for (let c = 0; c < 3; c++) { const v = f(b.lm[o * 4 + c]); if (c === 1 && v) { mx = Math.max(mx, v); s += v; n++; } im[o * 3 + c] = 255 * Math.pow(Math.min(1, v * 0.9), 1 / 2.2); }
console.log('max', mx, 'mean', s / n); fs.writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P6\n${b.lmW} ${b.lmH}\n255\n`), Buffer.from(im.buffer)]));
