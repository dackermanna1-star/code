// Thin things lying on other surfaces: paint, paper, stains, water, neon, and the rooms seen through shop windows.
// One quad mesh per close-up cell, drawn blended after everything solid. Pictures come from the art sheets (pipeline/art).
import { QB, hash } from '../qb.js';
let IX = null; const HALF = 1 / 32;                       // sheet pixels -> stored texture units (64 per 2048 px)
export const setArt = a => { IX = {}; for (const [n, p, x, y, w, h, k] of a.cells) (IX[n] ||= []).push([p, x, y, w, h, k]); };
export const artN = n => IX && IX[n] ? IX[n].length : 0;
const W3 = [255, 255, 255];
// flags: 64 glows after dark | 256 lies on the ground | 1024 stuck on glass
export class Decals {
  constructor(z0) { this.q = new QB(256); this.q.z0 = z0; }
  cell(n, i = 0) { const a = IX && IX[n]; return a ? a[i % a.length] : null; }
  asp(n, i) { const c = this.cell(n, i); return c ? c[3] / c[4] : 1; }
  // on a wall record e, between u0..u1 along it and z0..z1, d out from it. fl turns the picture round, op = how strong
  wall(e, u0, u1, z0, z1, d, n, i = 0, { c = W3, op = 1, flag = 0, fl = 0, sk = 0, sub = null } = {}) {
    const s = this.cell(n, i); if (!s || u1 - u0 < .02) return; const [p, x, y, w, h, k] = s, q = this.q, S = sub || [0, 0, 1, 1]; let a = (x + w * S[0] + .7) * HALF, b = (x + w * S[2] - .7) * HALF; if (fl) [a, b] = [b, a]; q.flag = flag;
    const X = (u, o = 0) => [e.ax + e.ux * u + e.nx * (d + o), e.ay + e.uy * u + e.ny * (d + o)]; q.quad(...X(u0), z0, ...X(u1), z0 + sk, ...X(u1), z1 + sk, ...X(u0), z1, p | k << 2, c, a, (y + h * S[3] - .7) * HALF, b, (y + h * S[1] + .7) * HALF, op, op); q.flag = 0;
  }
  // on the ground round x, y (tile coordinates from its middle), turned by a. H gives the height of the surface there
  flat(H, x, y, a, w, h, n, i = 0, { c = W3, op = 1, flag = 256, fl = 0, up = .006 } = {}) {
    const s = this.cell(n, i); if (!s) return; const [p, sx, sy, sw, sh, k] = s, ca = Math.cos(a), sa = Math.sin(a), P = (u, v) => { const X = x + ca * u - sa * v, Y = y + sa * u + ca * v; return [X, Y, H(X, Y) + up]; }; let l = (sx + .7) * HALF, r = (sx + sw - .7) * HALF; if (fl) [l, r] = [r, l]; this.q.flag = flag;
    const nx = w > 2.6 ? Math.ceil(w / 2.2) : 1; for (let j = 0; j < nx; j++) { const u0 = -w / 2 + w * j / nx, u1 = u0 + w / nx, a0 = l + (r - l) * j / nx, a1 = l + (r - l) * (j + 1) / nx; this.q.quad(...P(u0, -h / 2), ...P(u1, -h / 2), ...P(u1, h / 2), ...P(u0, h / 2), p | k << 2, c, a0, (sy + sh - .7) * HALF, a1, (sy + .7) * HALF, op, op); } this.q.flag = 0;
  }
  // shelves of stock on a face, drawn by the same code as the shops' insides
  goods(e, u0, u1, z0, z1, d, h, kind) { const X = u => [e.ax + e.ux * u + e.nx * d, e.ay + e.uy * u + e.ny * d]; this.q.wall(...X(u0), ...X(u1), z0, z1, 2 | 6 << 2, [h & 255, kind, 0], h % 17, .13, h % 17 + u1 - u0, .13 + z1 - z0); }
  // a room behind the glass between u0..u1, z0..z1: W wide from uo, H high from zo. The picture is the back wall; the shader builds the rest
  room(e, u0, u1, z0, z1, d, idx, uo, W, zo, H, { shelf = 0, dark = 0, tone = 200 } = {}) {
    if (u1 - u0 < .04 || z1 - z0 < .04) return; const X = u => [e.ax + e.ux * u + e.nx * d, e.ay + e.uy * u + e.ny * d], q = this.q; q.flag = idx << 9 | (shelf ? 8192 : 0) | (dark ? 16384 : 0); q.wall(...X(u0), ...X(u1), z0, z1, 2 | 5 << 2, [Math.min(255, W * 10), Math.min(255, H * 40), tone], u0 - uo, z0 - zo, u1 - uo, z1 - zo); q.flag = 0;
  }
}
export const pickOf = (h, a) => a[h % a.length];
export { hash };
