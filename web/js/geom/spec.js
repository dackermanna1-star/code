// What each Brooklyn building type is made of. Index = ARCH id written by pipeline/style.py
import { L } from '../layers.js';
import { hash } from '../qb.js';
export const AN = 'brownstone row_brick limestone row_frame tenement prewar_apt postwar_apt nycha frame_house brick_semi infill glass_tower modern_apt taxpayer loft warehouse church school civic office garage shed parking'.split(' ');
export const LABEL = ['Brownstone row house', 'Brick row house', 'Limestone row house', 'Wood-frame row house', 'Old-law / new-law tenement', 'Pre-war apartment house', 'Post-war apartment house', 'Public housing tower', 'Detached frame house', 'Semi-detached brick house', 'Infill row house', 'Glass tower', 'Contemporary apartments', 'One-storey taxpayer shops', 'Industrial loft', 'Warehouse / factory', 'House of worship', 'School', 'Civic building', 'Office building', 'Garage', 'Shed', 'Parking structure'];
// b bay width, w/h window, s sill height, m wall texture + metres per repeat, c facade cell (distance), sc side cell, g ground floor cell, l lintel, k cornice, st stoop, fe front fire escape chance, ac window AC chance, pt top margin, gh ground floor height, win window textures
const S = (b, w, h, s, m, mm, c, sc, g, l, k, st, fe, ac, pt, gh, win) => ({ b, w, h, s, m, mm, c, sc, g, l, k, st, fe, ac, pt, gh, win });
const dh = [L.win_dh, L.win_blind, L.win_curtain, L.win_dh], dk = [L.win_dark, L.win_dark, L.win_curtain], ap = [L.win_small, L.win_blind, L.win_dh], md = [L.win_modern], lf = [L.win_loft];
export const SPEC = [
  S(1.9, 1.02, 1.95, .62, L.stone, 2.6, L.f_brown, L.f_side, L.f_base, 3, 1, 1, 0, .16, 1.0, 1.9, dk),
  S(1.9, 1.0, 1.75, .70, L.brick, 1.63, L.f_brick, L.f_side, L.f_base, 1, 1, 1, .06, .22, 1.0, 1.7, dh),
  S(2.0, 1.06, 1.85, .65, L.stone, 3.2, L.f_brown, L.f_side, L.f_base, 4, 1, 1, 0, .2, 1.0, 1.7, dh),
  S(1.95, .95, 1.55, .75, L.clap, 1.0, L.f_siding, L.f_siding, L.f_siding, 0, 2, 2, .08, .3, .7, 3.0, dh),
  S(1.8, .95, 1.72, .70, L.brick, 1.63, L.f_tene, L.f_side, L.f_base, 2, 1, 2, .8, .34, 1.05, 3.5, dh),
  S(2.7, 1.55, 1.55, .78, L.brick, 1.63, L.f_apt, L.f_apt, L.f_base, 1, 2, 0, .4, .4, 1.1, 3.6, ap),
  S(3.2, 2.0, 1.4, .85, L.brick, 1.63, L.f_apt, L.f_apt, L.f_brick, 0, 0, 0, .05, .5, 1.0, 3.4, ap),
  S(2.8, 1.5, 1.3, .90, L.brick, 1.63, L.f_nycha, L.f_nycha, L.f_nycha, 0, 0, 0, 0, .45, 1.0, 3.2, ap),
  S(2.7, .95, 1.5, .78, L.clap, 1.0, L.f_siding, L.f_siding, L.f_siding, 5, 3, 3, 0, .22, .35, 3.1, dh),
  S(2.4, 1.35, 1.4, .82, L.brick, 1.63, L.f_brick, L.f_side, L.f_brick, 0, 0, 4, 0, .3, .55, 2.9, dh),
  S(2.4, 1.5, 1.4, .82, L.brick, 1.63, L.f_nycha, L.f_side, L.f_brick, 0, 0, 2, 0, .34, .7, 2.9, ap),
  S(1.5, 1.4, 2.2, .5, L.plain, 3, L.f_glass, L.f_glass, L.f_store, 0, 0, 0, 0, 0, 1.0, 5.2, md),
  S(3.0, 2.1, 2.05, .35, L.stucco, 4, L.f_modern, L.f_modern, L.f_modern, 0, 0, 0, 0, 0, 1.0, 3.9, md),
  S(3.0, 1.6, 1.5, .85, L.brick, 1.63, L.f_brick, L.f_side, L.f_store, 0, 0, 0, 0, .1, 1.0, 4.0, dh),
  S(3.3, 2.6, 2.3, .75, L.brick2, 1.63, L.f_loft, L.f_loft, L.f_base, 1, 2, 0, .3, .04, 1.1, 4.3, lf),
  S(5.0, 2.6, 1.3, 1.9, L.brick2, 1.63, L.f_ware, L.f_ware, L.f_garage, 0, 0, 0, 0, 0, .9, 4.6, lf),
  S(3.8, 1.3, 3.4, 1.4, L.brick, 1.63, L.f_church, L.f_church, L.f_church, 6, 2, 5, 0, 0, 1.4, 6, [L.stained]),
  S(3.4, 2.7, 2.1, .80, L.brick, 1.63, L.f_school, L.f_school, L.f_school, 1, 2, 5, 0, .12, 1.1, 4.0, lf),
  S(3.2, 1.5, 2.3, .80, L.stone, 3.2, L.f_brown, L.f_brown, L.f_base, 4, 2, 5, 0, .05, 1.3, 4.6, dk),
  S(2.6, 2.1, 1.7, .85, L.stucco, 4, L.f_modern, L.f_modern, L.f_store, 0, 0, 0, 0, 0, 1.0, 4.4, md),
  S(3.4, 1.0, .8, 1.6, L.brick, 1.63, L.f_garage, L.f_blank, L.f_garage, 0, 0, 0, 0, 0, .7, 3.0, dh),
  S(3.0, .8, .8, 1.2, L.clap, 1.0, L.f_blank, L.f_blank, L.f_blank, 0, 0, 0, 0, 0, .2, 2.4, dh),
  S(5.6, 4.6, 1.3, 1.1, L.concrete, 3, L.f_ware, L.f_ware, L.f_store, 0, 0, 0, 0, 0, .9, 3.4, [L.win_dark]),
];
// Two later ways of building that the city's class codes lump in with older ones; the recorded year tells them apart.
// LATE: walk-ups of 1918-41, tapestry brick with cast-stone blocks and a stepped parapet in place of the metal cornice.
// NEWB: brick-faced apartment blocks from the rezonings of 1998-2016.
export const LATE = S(1.8, .95, 1.66, .74, L.brick3, 1.63, L.f_late, L.f_side, L.f_late, 7, 0, 6, .86, .3, 1.05, 3.5, dh);
// ROW2: brick rows of the same years, with a low front step instead of the tall brownstone stoop.
export const ROW2 = S(1.95, 1.1, 1.6, .74, L.brick3, 1.63, L.f_late, L.f_side, L.f_late, 7, 0, 4, 0, .3, .9, 2.95, dh);
export const NEWB = S(3.1, 1.5, 1.6, .75, L.brick, 1.63, L.f_apt, L.f_apt, L.f_brick, 0, 0, 0, 0, .06, 1.0, 3.6, [L.win_modern, L.win_small, L.win_modern]);
export const specOf = b => b.v === 1 ? LATE : b.v === 2 ? ROW2 : b.v === 3 ? NEWB : SPEC[b.a];
export const era = b => b.a === 4 && b.yr >= 1918 ? 1 : b.a === 1 && b.yr >= 1918 ? 2 : b.a === 12 && b.yr >= 1998 && b.yr <= 2016 && b.f <= 9 && b.s % 10 < 8 ? 3 : 0;
// rows with projecting bays: common on limestone fronts, on frame rows and on brick rows from the 1890s on
export const bayed = b => b.y > 1.2 && b.f >= 2 && !(b.g & 1) && (b.a === 2 ? b.s % 10 < 7 : b.a === 3 ? b.yr < 1918 && b.s % 10 < 6 : b.a === 1 ? b.yr >= 1893 && b.yr < 1919 && b.s % 10 < 4 : b.a === 0 && b.yr >= 1886 && b.s % 10 < 3);
// where the bay goes: beside the front door, over the remaining windows. Returns [first window, last window + 1, u0, u1, windows across the front]
export function bayAt(b, l, nb) { if (nb < 3 || nb > 5) return null; const side = hash(b.st, 5) & 1, bw = l / nb, n = Math.min(3, nb - 1), i0 = side ? nb - 1 - n : 1; const a = i0 * bw + .12, c = (i0 + n) * bw - .12; return c - a < 2.3 ? null : [i0, i0 + n, a, c, nb]; }
export const bayPts = (u0, u1) => { const D = Math.min(.8, (u1 - u0) * .2), s = D * .8; return [[u0, 0], [u0 + s, D], [u1 - s, D], [u1, 0]]; };
// storey layout shared by the distance and the close-up facades so they line up when they cross-fade
export function layout(a, H, fl, store, yard, sp = SPEC[a]) {
  let pt = Math.min(sp.pt, H * .22), g = sp.gh, stoop = 0;
  if (sp.st === 1 && !store && H > 6.8 && yard > 1.2) { stoop = 1; g = a === 0 ? 1.95 : 1.55; } else if (sp.st === 1) g = 3.4;
  if (store) g = Math.max(3.9, Math.min(4.6, H * .38));
  if (H < g + pt + 2.1) { g = Math.max(1.8, H - pt); return { g, n: 0, fh: 0, pt: H - g, stoop: 0 }; }
  const r = H - g - pt; let n = stoop ? Math.round(r / 3.3) : fl - 1;
  if (n < 1 || r / n > 4.7 || r / n < 2.45) n = Math.max(1, Math.round(r / (a === 11 || a === 19 || a === 14 ? 3.7 : a === 16 ? 7 : a === 15 ? 4.6 : 3.05)));
  return { g, n, fh: r / n, pt, stoop };
}
