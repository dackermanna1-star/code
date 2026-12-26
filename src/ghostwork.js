import { picture } from './ghost.js';
onmessage = e => { try { const q = picture(e.data); postMessage({ i: e.data, q }, [...new Set(q.flatMap(m => [m.v, m.i.buffer]))]); } catch (x) { postMessage({ i: e.data, err: String(x && x.stack || x) }); } };
postMessage({ up: 1 });
