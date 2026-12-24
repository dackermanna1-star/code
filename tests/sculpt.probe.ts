import { sculpt } from '../src/render/sculpt.ts'; import { ROSTER } from '../src/sim/anatomy.ts';
const t = performance.now(), s = sculpt(ROSTER[0]); console.log('ms', (performance.now() - t).toFixed(0)); for (const [k, m] of Object.entries(s)) console.log(k, 'verts', m.ao.length, 'tris', m.idx.length / 3, 'nan', m.pos.some(Number.isNaN));
