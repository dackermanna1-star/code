// Water on the floors: a shallow height field per storey. It spreads through doorways, runs down through holes to the
// storey below, puts fires out and is drawn as wet, reflecting patches by the lit surfaces themselves.
import { gl, texture, UNIT, bind } from '../engine/gl.js';
import { W, SLX, SLZ, slabSolid } from '../world/world.js';
import { H, LEVELS, gi } from '../world/plan.js';
import { clamp } from '../engine/math.js';
import { floorUnder } from './debris.js';

const LV = LEVELS + 2, N = SLX * SLZ, D = new Float32Array(N * LV), T8 = new Uint8Array(N * LV), act = new Set(), rows = new Uint8Array(LV); let tex = null, acc = 0;
export const Water = { drip: null, add: (...a) => wetAt(...a), get wet() { return act.size; }, D };
const upload = () => { if (!tex) tex = texture({ w: SLX, h: SLZ * LV, fmt: 'r8', filter: 'linear', data: T8 }); else { gl.activeTexture(gl.TEXTURE31); gl.bindTexture(gl.TEXTURE_2D, tex.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); for (let l = 0; l < LV; l++) if (rows[l]) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, l * SLZ, SLX, SLZ, gl.RED, gl.UNSIGNED_BYTE, T8, l * N); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); } rows.fill(0); };
export const bindWater = () => { if (!tex) upload(); bind(UNIT.uWet, tex); };
export function resetWater() { D.fill(0); T8.fill(0); act.clear(); rows.fill(1); if (tex) upload(); }
/** Adds water (in centimetres over one 25 cm cell) where something wet lands. */
export function wetAt(x, y, z, q) { const f = floorUnder(x, y + .05, z), l = Math.round(f / H); if (x < 0 || z < 0 || l < -1 || l > LEVELS) return; const i = (x * 4) | 0, k = (z * 4) | 0; if (i >= SLX || k >= SLZ) return; const c = (l + 1) * N + i + k * SLX; D[c] = Math.min(4, D[c] + q); act.add(c); }
export const depthAt = (x, y, z) => { const l = Math.floor((y + .1) / H) + 1, i = (x * 4) | 0, k = (z * 4) | 0; return x < 0 || z < 0 || i >= SLX || k >= SLZ || l < 0 || l >= LV ? 0 : D[l * N + i + k * SLX]; };
const shut = (ax, x, y, z) => { const j = Math.floor((y + 2.8) / .56), g = ax ? gi(Math.floor(x * 2) + 4, j, Math.round(z * 2) + 4) : gi(Math.round(x * 2) + 4, j, Math.floor(z * 2) + 4), p = W.wallAt[ax][g]; if (p < 0) return false; const q = W.panels[p]; if (q.dead) return false; const l = q.toLocal(x, y, z); return q.solid(l[0], .06); };
/** Steps the height field about twelve times a second. */
export function stepWater(dt) {
  if (!act.size) return; acc += dt; if (acc < .08) return; const h = Math.min(acc, .2); acc = 0; let n = 0;
  for (const c of [...act]) {
    const l = (c / N) | 0, r = c % N, i = r % SLX, k = (r / SLX) | 0, y = (l - 1) * H; let d = D[c]; rows[l] = 1;
    if (d > .02 && !slabSolid(l - 1, (i + .5) / 4, (k + .5) / 4)) { // falls through the hole
      const q = Math.min(d, h * 6); if (l > 0) { const b = c - N; D[b] = Math.min(4, D[b] + q * .9); act.add(b); Water.drip?.((i + Math.random()) / 4, y - .24, (k + Math.random()) / 4, q); } d -= q;
    } else if (d > .25) { // a film clings to the floor, only what stands above it moves
      const free = d - .25; let out = 0; for (let e = 0; e < 4; e++) { const a = e < 2 ? 1 : 0, s = e & 1 ? 1 : -1, ni = i + (a ? s : 0), nk = k + (a ? 0 : s); if (ni < 0 || nk < 0 || ni >= SLX || nk >= SLZ) continue; const q = c + (a ? s : s * SLX), g = d - D[q]; if (g < .05) continue; const bx = a ? (i + (s > 0 ? 1 : 0)) / 4 : (i + .5) / 4, bz = a ? (k + .5) / 4 : (k + (s > 0 ? 1 : 0)) / 4; if ((a ? (i + (s > 0 ? 1 : 0)) % 2 === 0 : (k + (s > 0 ? 1 : 0)) % 2 === 0) && shut(a ? 0 : 1, bx, y + .06, bz)) continue; const f = Math.min(free * .24, g * .24) * Math.min(1, h * 9); D[q] += f; out += f; act.add(q); } d -= out;
    }
    d -= h * .0022; if (d <= .004) { d = 0; act.delete(c); } D[c] = d; T8[c] = clamp(d * 560, 0, 255); if (++n > 1600) break;
  }
  upload();
}
/** Up to m random wet spots, for things that react to water. */
export function wetSpots(m, f) { const n = act.size; if (!n) return; let skip = (Math.random() * Math.max(1, n - m)) | 0; for (const c of act) { if (skip-- > 0) continue; if (m-- <= 0) return; if (D[c] < .3) continue; const r = c % N; f((r % SLX + .5) / 4, (((c / N) | 0) - 1) * H, (((r / SLX) | 0) + .5) / 4, D[c]); } }
