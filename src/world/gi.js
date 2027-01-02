// Shared description of the baked light volume: outdoor lattice in the lower 14 layers, one 12x8x12 tile per room stacked above it.
import { ARCHETYPES } from './house.js';
import { LAT, TOWER } from './layout.js';
// 12 x 15 room tiles fit the volume: houses lived in take 0.., the tower the last one. Shells have no indoor light of their own.
export const GI = { nx: 148, ny: 22, nz: 180, x0: -36, z0: -132, y0: -7.5, sx: 1.5, sy: 1.4, sz: 1.5, outY: 14, tile: [12, 8, 12], K: 7, towerRoom: 179, sunScale: .12 };
export const DECL = Math.asin(Math.sin(24.221 * Math.PI / 180) * Math.sin(10 * Math.PI / 180));           // ~10 days after the spring equinox, obliquity of 8000 BC
export const KEYS = [-82, -55, -27.5, 0, 27.5, 55, 82];
/** direction towards a body of declination dec at hour angle h (degrees, +ve after transit) */
export function bodyDir(h, dec = DECL) { const H = h * Math.PI / 180, p = LAT * Math.PI / 180, e = -Math.cos(dec) * Math.sin(H), n = Math.sin(dec) * Math.cos(p) - Math.cos(dec) * Math.cos(H) * Math.sin(p), u = Math.sin(dec) * Math.sin(p) + Math.cos(dec) * Math.cos(H) * Math.cos(p); return [e, u, -n]; }
/** rooms: [cx,cy,cz,rot, hx,hy,hz,radius]; index = mask id - 1 (tower = GI.towerRoom) */
export function rooms(HOUSES) {
  const r = new Float32Array((GI.towerRoom + 1) * 8); HOUSES.forEach((h, i) => { const a = ARCHETYPES[h.a]; if (a.roof === 'ruin' || a.roof === 'build') return; r.set([h.x, h.y + .95 * h.s, h.z, h.rot, 3.1 * h.s, 1.95 * h.s, 3.1 * h.s, a.R * h.s], i * 8); });
  const u = TOWER.u, c = -.85; r.set([u[0] * c, 4.1, u[1] * c, Math.atan2(u[1], u[0]), 3.9, 4.55, .8, 9], GI.towerRoom * 8); return r;
}
