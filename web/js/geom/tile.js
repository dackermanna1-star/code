// One 256 m tile of decoded city, with the lookups every mesher needs
import { decode } from '../store.js';
// suspended spans (towers plus side spans): nothing may stand under these decks
const SPAN = [[-4126.4, 4610.2, -4856.9, 5373.3], [-3820.3, 4721.2, -4169.0, 5546.1], [-2048.1, 5708.6, -2844.7, 6027.9], [-7703.2, -5640.6, -9589.9, -6438.9]];
export const hung = (x, y) => SPAN.some(([ax, ay, bx, by]) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = ((x - ax) * dx + (y - ay) * dy) / l; return t > 0 && t < 1 && Math.abs((x - ax) * dy - (y - ay) * dx) / Math.sqrt(l) < 32; });
export class Tile {
  constructor(d, i, j) {
    this.d = d; this.i = i; this.j = j; this.cx = -9728 + (i + .5) * 256; this.cy = -13312 + (j + .5) * 256; const h = d.t_h, z = new Float32Array(65 * 65); for (let r = 0; r < 65; r++) for (let c = 0; c < 65; c++) z[r * 65 + c] = 0;
    const un = a => { const o = new Float32Array(65 * 65), s = new Int32Array(65); for (let r = 0; r < 65; r++) for (let c = 0; c < 65; c++) { s[c] = (s[c] + a[r * 65 + c] << 16) >> 16; o[r * 65 + c] = s[c] * .02; } return o; };
    this.z = un(h); if (d.d_h) { this.dz = un(d.d_h); const up = d.d_c && d.d_c.indexOf(35) >= 0 ? .2 : .03; for (let k = 0; k < 4225; k++) this.dz[k] = Math.max(this.dz[k], this.z[k] + up); }
  }
  // terrain height; x,y in metres from the tile's south-west corner
  h(x, y, z = this.z) { x = Math.max(0, Math.min(255.999, x)) / 4; y = Math.max(0, Math.min(255.999, y)) / 4; const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * 65 + i; return (z[o] * (1 - u) + z[o + 1] * u) * (1 - v) + (z[o + 65] * (1 - u) + z[o + 66] * u) * v; }
}
export function rings(d, p) {                         // iterate polygons of column set g_ or d_
  const c = d[p + 'c'], nr = d[p + 'nr'], rl = d[p + 'rl'], x = d[p + 'x'], y = d[p + 'y'], o = []; if (!c) return o; let r = 0, v = 0;
  for (let k = 0; k < c.length; k++) { const R = []; for (let q = 0; q < nr[k]; q++) { R.push([v, rl[r]]); v += rl[r++]; } o.push({ c: c[k], r: R, x, y }); }
  return o;
}
