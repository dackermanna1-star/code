// Couples the building lattice to the GPU: runs the light-transport and gas workers, keeps the 3-D volumes they
// produce on the GPU, and assigns the eight per-pixel light slots with wall-aware visibility.
import giSrc from 'worker:./gi.worker.js';
import airSrc from 'worker:./air.worker.js';
import { gl, texture, upload, bind, UNIT } from '../engine/gl.js';
import { W, trace, roomAt } from '../world/world.js';
import { G, gi, GN } from '../world/plan.js';
import { MATS, avgAlbedo } from '../engine/materials.js';
import { clamp } from '../engine/math.js';
import { Parts } from './particles.js';

const N = G.nx * G.ny * G.nz, CX = [G.cx, G.cy, G.cz];
export const A = { lp: new Float32Array(32), lc: new Float32Array(32), slots: [], extra: [], smokeTotal: 0, airMs: 0, heat: null, c: null, ready: false, giLeft: 99, night: false };
let giW, airW, tg0, tg1, tcell, tvis, tsm, vis, cells, sent = -1, gridT = 0, lampKey = '', lampT = 0, visAt = 0;
const mkWorker = src => new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
export function initAtmos() {
  const v = { w: G.nx, h: G.ny, d: G.nz, fmt: 'rgba16f' }; tg0 = texture(v); tg1 = texture(v); tcell = texture({ w: G.nx, h: G.ny, d: G.nz, fmt: 'r8ui', filter: 'nearest' }); tvis = texture({ w: G.nx, h: G.ny, d: G.nz * 2, fmt: 'rgba8' }); tsm = texture({ w: G.nx, h: G.ny, d: G.nz, fmt: 'rgba8' });
  vis = new Uint8Array(N * 8); cells = new Uint8Array(N); for (let i = 0; i < 8; i++) A.slots.push({ l: null, want: null, k: 0, ver: -1, x: 0, y: 0, z: 0, R: 0 });
  const pal = new Float32Array(MATS.length * 3); MATS.forEach((m, i) => pal.set(avgAlbedo(i).map(x => Math.min(.85, x)), i * 3));
  giW = mkWorker(giSrc); airW = mkWorker(airSrc); const err = n => e => console.error(n + ' worker: ' + (e.message || e)); giW.onerror = err('light'); airW.onerror = err('air'); giW.postMessage({ t: 'init', g: G, pal }); airW.postMessage({ t: 'init', g: G });
  giW.onmessage = e => { const b = e.data.b; upload(tg0, b.a); upload(tg1, b.b); A.giLeft = e.data.left; A.ready = true; giW.postMessage({ t: 'free', b }, [b.a.buffer, b.b.buffer]); };
  airW.onmessage = e => { const b = e.data.b; upload(tsm, b.c); if (Parts.vel) { const o = { c: A.c, v: Parts.vel }; if (o.c) airW.postMessage({ t: 'free', b: o }, [o.c.buffer, o.v.buffer]); } A.c = b.c; Parts.vel = b.v; A.smokeTotal = e.data.tot; A.airMs = e.data.ms; };
  bindAtmos();
}
export function bindAtmos() { bind(UNIT.uGI0, tg0); bind(UNIT.uGI1, tg1); bind(UNIT.uCells, tcell); bind(UNIT.uVis, tvis); bind(UNIT.uSmoke, tsm); }
// Daylight that reaches rooms is a mix of sky, haze and sunlit ground: more neutral than the blue overhead.
const soft = (c, k) => { const l = c[0] * .3 + c[1] * .55 + c[2] * .15, t = [l * 1.03, l, l * .93]; return c.map((v, i) => v + (t[i] - v) * k); };
export function setEnv(e) { A.night = !!e.night; const k = e.night ? .2 : .72; e.amb = { z: soft(e.sky.z, k), h: soft(e.sky.h, k), g: soft(e.sky.g, k * .5) }; giW.postMessage({ t: 'env', sun: e.sun, sky: e.amb }); lampKey = ''; }
export function resetAtmos() { airW.postMessage({ t: 'reset' }); upload(tsm, new Uint8Array(N * 4)); sent = -1; lampKey = ''; for (const s of A.slots) { s.l = s.want = null; s.k = 0; s.ver = -1; } }
/** Gas state at a point: [smoke, dust, heat] in display units 0..1 */
export function gasAt(x, y, z) { if (!A.c) return [0, 0, 0]; const i = Math.floor((x - G.ox) / G.cx), j = Math.floor((y - G.oy) / G.cy), k = Math.floor((z - G.oz) / G.cz); if (i < 0 || j < 0 || k < 0 || i >= G.nx || j >= G.ny || k >= G.nz) return [0, 0, 0]; const o = (i + G.nx * (j + G.ny * k)) * 4; return [A.c[o] / 255, A.c[o + 1] / 255, A.c[o + 2] / 255]; }
function sendGrid(now) {
  sent = W.gridVersion; gridT = now; const c3 = a => a.map(v => v.slice()); giW.postMessage({ t: 'grid', light: c3(W.light), mat: c3(W.faceMat), hard: !A.ready }); airW.postMessage({ t: 'grid', air: c3(W.air) });
  const [X, Y, Z] = W.light, T = 120; for (let k = 0, o = 0; k < G.nz; k++) for (let j = 0; j < G.ny; j++) for (let i = 0; i < G.nx; i++) { const f = gi(i, j, k); cells[o++] = (X[f] < T ? 1 : 0) | (X[f + 1] < T ? 2 : 0) | (Y[f] < T ? 4 : 0) | (Y[f + 53] < T ? 8 : 0) | (Z[f] < T ? 16 : 0) | (Z[f + 1908] < T ? 32 : 0); } upload(tcell, cells);
}
function computeVis(s, n) {
  const l = s.l, R = l.R, off = n >= 4 ? N : 0, ch = n & 3; for (let c = off * 4 + ch, e = (off + N) * 4; c < e; c += 4) vis[c] = 0;
  const lo = [l.x - R, l.y - R, l.z - R], b0 = [0, 1, 2].map(a => Math.max(0, Math.floor((lo[a] - [G.ox, G.oy, G.oz][a]) / CX[a]))), b1 = [l.x + R, l.y + R, l.z + R].map((v, a) => Math.min([G.nx, G.ny, G.nz][a], Math.ceil((v - [G.ox, G.oy, G.oz][a]) / CX[a])));
  for (let k = b0[2]; k < b1[2]; k++) for (let j = b0[1]; j < b1[1]; j++) for (let i = b0[0]; i < b1[0]; i++) { const x = G.ox + (i + .5) * G.cx, y = G.oy + (j + .5) * G.cy, z = G.oz + (k + .5) * G.cz, d2 = (x - l.x) ** 2 + (y - l.y) ** 2 + (z - l.z) ** 2; if (d2 > R * R * 1.1) continue; vis[(off + i + G.nx * (j + G.ny * k)) * 4 + ch] = d2 < .16 ? 255 : 255 * trace(x, y, z, l.x, l.y, l.z); }
  gl.activeTexture(gl.TEXTURE31); gl.bindTexture(gl.TEXTURE_3D, tvis.tex); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, off ? G.nz : 0, G.nx, G.ny, G.nz, gl.RGBA, gl.UNSIGNED_BYTE, vis.subarray(off * 4, (off + N) * 4)); s.ver = W.gridVersion; s.x = l.x; s.y = l.y; s.z = l.z; s.R = R;
}
/** lights: {x,y,z, r,g,b, R, pr?:priority gain, hot?:true for transient lights that must appear at once} */
export function updateAtmos(dt, now, cam, visible, sources, burning) {
  if (sent !== W.gridVersion && now - gridT > (A.ready ? .12 : 0)) sendGrid(now);
  if (sources.length) { airW.postMessage({ t: 'src', s: sources }); sources.length = 0; } if (burning.length || A.hadFire) { airW.postMessage({ t: 'cont', s: burning }); A.hadFire = burning.length > 0; }
  const all = [...A.extra, ...W.lamps.filter(l => l.on)];
  const sc = l => { const d2 = (l.x - cam[0]) ** 2 + (l.y - cam[1]) ** 2 + (l.z - cam[2]) ** 2, rm = l.room ?? roomAt(l.x, l.y, l.z), v = rm < 0 || visible(rm) ? 1 : .12; return (l.r + l.g + l.b) * (l.pr || 1) * v / (d2 + 6); };
  for (const l of all) l.s = sc(l) * (A.slots.some(s => s.l === l) ? 1.35 : 1); const best = all.filter(l => l.s > .004).sort((a, b) => b.s - a.s).slice(0, 8), set = new Set(best);
  for (const s of A.slots) { if (s.l && !set.has(s.l)) s.want = 'out'; else if (s.l) { s.want = null; set.delete(s.l); } }
  for (const l of set) { let s = A.slots.find(s => !s.l) || (l.hot ? A.slots.filter(q => !q.l?.hot).sort((a, b) => (a.l?.s ?? 0) - (b.l?.s ?? 0))[0] : A.slots.find(s => s.want === 'out' && s.k <= .01)); if (!s) continue; s.l = l; s.want = null; s.k = l.hot ? 1 : 0; s.ver = -1; }
  let budget = 1; for (let n = 0; n < 8; n++) { const s = A.slots[(n + visAt) & 7], l = s.l; if (!l) continue; const moved = Math.abs(l.x - s.x) + Math.abs(l.y - s.y) + Math.abs(l.z - s.z) > .22 || s.R !== l.R; if (s.ver < 0 || moved || s.ver !== W.gridVersion && now - (s.t || 0) > .15) { if (budget-- > 0 || (s.ver < 0 && l.hot)) { computeVis(s, (n + visAt) & 7); s.t = now; } } } visAt++;
  for (let i = 0; i < 8; i++) { const s = A.slots[i], l = s.l, o = i * 4; if (!l || s.ver < 0) { A.lc[o + 3] = 0; continue; } s.k = clamp(s.k + (s.want === 'out' || !all.includes(l) ? -dt * 5 : dt * 5), 0, 1); if (s.k <= 0 && (s.want === 'out' || !all.includes(l))) { s.l = null; A.lc[o + 3] = 0; continue; } A.lp[o] = l.x; A.lp[o + 1] = l.y; A.lp[o + 2] = l.z; A.lp[o + 3] = l.R; A.lc[o] = l.r * s.k; A.lc[o + 1] = l.g * s.k; A.lc[o + 2] = l.b * s.k; A.lc[o + 3] = s.k > .001 ? 1 : 0; }
  // lamps for the bounce solver; fire light is smoothed so the solver only follows its slow changes
  const L = all.filter(l => !l.flash), key = L.map(l => `${l.x.toFixed(1)},${l.y.toFixed(1)},${l.z.toFixed(1)},${(l.gi ?? l.r + l.g).toFixed(l.fire ? 0 : 1)},${A.slots.some(s => s.l === l && s.want !== 'out') ? 1 : 0}`).join('|'); if (key !== lampKey && now - lampT > .2) { lampKey = key; lampT = now; giW.postMessage({ t: 'lamps', soft: false, lamps: L.map(l => ({ x: l.x, y: l.y, z: l.z, r: l.r, g: l.g, b: l.b, R: l.R, px: A.slots.some(s => s.l === l && s.want !== 'out') })) }); }
}
