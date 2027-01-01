// GPU instance store. All rigid parts live in one float texture; visible ids are streamed per frame,
// so thousands of individually destructible parts cost only a few dozen draw calls.
import { gl, texture } from './gl.js';
import { GEO, meshes, drawGeo } from './geometry.js';
import { MATS, PHYS } from './materials.js';

export const MAX = 32768, W = 1024, ROWS = MAX * 8 / W;
export const D = new Float32Array(MAX * 32);
const dirty = new Uint8Array(ROWS), free = []; let top = 0, tex = null;
const zoneOf = new Int16Array(MAX).fill(-1), slot = new Int32Array(MAX), binOf = new Uint16Array(MAX);
const zones = []; // zone -> bin -> {a:Uint32Array,n}
export let liveCount = 0;
const binFor = (g, glass, small) => g * 4 + (glass ? 1 : 0) + (small ? 2 : 0);
function put(z, b, id) { const Z = zones[z] ||= []; const L = Z[b] ||= { a: new Uint32Array(16), n: 0 }; if (L.n === L.a.length) { const a = new Uint32Array(L.n * 2); a.set(L.a); L.a = a; } slot[id] = L.n; L.a[L.n++] = id; zoneOf[id] = z; binOf[id] = b; }
function take(id) { const L = zones[zoneOf[id]][binOf[id]], s = slot[id], l = L.a[--L.n]; L.a[s] = l; slot[l] = s; zoneOf[id] = -1; }

export function alloc(zone, geo, mat, hx, hy, hz, bevel, tint, seed) {
  const id = free.length ? free.pop() : top < MAX ? top++ : -1; if (id < 0) return -1; const o = id * 32; D.fill(0, o, o + 32);
  D[o + 3] = bevel; D[o + 7] = 1; D[o + 8] = hx; D[o + 9] = hy; D[o + 10] = hz; D[o + 11] = mat; D[o + 12] = tint[0]; D[o + 13] = tint[1]; D[o + 14] = tint[2]; D[o + 16] = seed;
  put(zone, binFor(geo, MATS[mat].phys === PHYS.glass && MATS[mat].name === 'glass', Math.max(hx, hy, hz) < .09), id); dirty[id >> 7] = 1; liveCount++; return id;
}
export function release(id) { if (id < 0) return; take(id); free.push(id); liveCount--; }
export function setZone(id, z) { if (id < 0 || zoneOf[id] === z) return; const b = binOf[id]; take(id); put(z, b, id); }
export function setXf(id, x, y, z, qx, qy, qz, qw) { const o = id * 32; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 4] = qx; D[o + 5] = qy; D[o + 6] = qz; D[o + 7] = qw; dirty[id >> 7] = 1; }
export const touch = id => { dirty[id >> 7] = 1; };
export function flush() {
  if (!tex) { tex = texture({ w: W, h: ROWS, fmt: 'rgba32f', filter: 'nearest', data: D }); dirty.fill(0); return tex; }
  gl.activeTexture(gl.TEXTURE31); gl.bindTexture(gl.TEXTURE_2D, tex.tex);
  for (let r = 0; r < ROWS; r++) if (dirty[r]) { let e = r + 1; while (e < ROWS && dirty[e]) e++; gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r, W, e - r, gl.RGBA, gl.FLOAT, D, r * W * 4); dirty.fill(0, r, e); r = e; }
  return tex;
}
const TWO = new Set(['hex', 'curtain', 'cloth', 'leaf', 'shade']), tmp = new Uint32Array(MAX); export const stats = { draws: 0, inst: 0, tris: 0 };
/** Draws all bins of the given zones. vis: array of [zone, near] pairs; pass: 'opaque' | 'glass' | 'shadow' */
export function draw(vis, pass, progs) {
  for (let g = 0; g < GEO.length; g++) {
    let n = 0; const G = meshes[g]; const bins = pass === 'glass' ? [1, 3] : pass === 'shadow' ? [0] : [0, 2];
    for (const q of bins) for (let i = 0; i < vis.length; i += 2) { if (q > 1 && !vis[i + 1]) continue; const L = zones[vis[i]]?.[g * 4 + q]; if (L && L.n) { tmp.set(L.n === L.a.length ? L.a : L.a.subarray(0, L.n), n); n += L.n; } }
    if (!n) continue; const two = TWO.has(G.name); two ? gl.disable(gl.CULL_FACE) : gl.enable(gl.CULL_FACE); (G.name === 'hex' ? progs.hex : G.name === 'box' ? progs.box : G.name === 'curtain' && progs.cut || progs.geo).use(); drawGeo(G, tmp, n); stats.draws++; stats.inst += n; stats.tris += n * G.n / 3;
  }
}
export function resetInstances() { zones.length = 0; free.length = 0; top = 0; liveCount = 0; zoneOf.fill(-1); D.fill(0); dirty.fill(1); }
export const zoneIds = z => zones[z] ? zones[z].flatMap(L => L ? Array.from(L.a.subarray(0, L.n)) : []) : [];
