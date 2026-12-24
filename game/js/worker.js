import { City } from './city.js';
import { buildTile } from './tile.js';
let C = null, fonts = null;
onmessage = e => { const m = e.data; if (m.init) { C = new City(m.init); fonts = m.fonts; postMessage({ ready: 1 }); return; } try { const o = buildTile(C, m.t, m.lod, fonts), tr = []; const walk = q => { for (const v of Object.values(q)) if (v?.buffer) tr.push(v.buffer); else if (v && typeof v === 'object') walk(v); }; walk(o); postMessage({ t: m.t, lod: m.lod, o }, tr); } catch (err) { postMessage({ t: m.t, lod: m.lod, err: String(err?.stack ?? err) }); } };
