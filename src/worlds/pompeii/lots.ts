/**
 * The fronts in order, west to east. Opening positions and widths: plan data (A). Colours and dado heights: photographs of the
 * surviving plaster where there is any (B), otherwise typical (C). Heights and upper storeys: C; only IX.12 stands to full height.
 */
import type { Lot, Op } from './fronts.ts';
import { BLACK, CREAM, OCHRE, PINK, RED, WHITE } from './fronts.ts';
import { FLOOR } from './frame.ts';
const s = (x: number, w: number, h?: number): Op => ({ x, w, h, k: 'shop' }), d = (x: number, w: number, h?: number): Op => ({ x, w, h, k: 'door' }), open = (x: number, w: number, h?: number): Op => ({ x, w, h, k: 'open' }), no = (x: number, w: number, h?: number): Op => ({ x, w, h, k: 'blocked' });
const W = (...x: number[]): [number, number, number, number][] => x.map(v => [v, 0.55, 0.8, 4.75]);

export const SOUTH: Lot[] = [
  { side: 'S', x0: -112, x1: -99, ops: [s(-107, 3), d(-102, 1.3)], h: 7, up: 3.8, lite: true, win: W(-108, -103), dado: [1.4, RED] },
  { side: 'S', x0: -99, x1: -84, ops: [d(-95, 1.8), s(-90, 3), s(-86.6, 2.4)], h: 5, lite: true, dado: [1.5, PINK] },
  { side: 'S', x0: -84, x1: -72, ops: [s(-81, 3), s(-77, 3), d(-74, 1.2)], h: 7.3, up: 3.9, lite: true, win: W(-82, -78, -74), dado: [1.3, RED], wall: OCHRE },
  { side: 'S', x0: -72, x1: -61, ops: [s(-69, 3), d(-64.5, 1.6)], h: 5.2, lite: true, dado: [1.4, BLACK] },
  // I.6
  { side: 'S', x0: -58, x1: -52.5, ops: [s(-55.5, 3.5)], h: 6.9, up: 3.8, win: W(-56.6, -54), pent: [-57.7, -52.9, 3.35, 1.25], dado: [1.5, RED], depth: 9 }, // Iunianus, ironmonger
  { side: 'S', x0: -52.5, x1: -48.4, ops: [d(-50.3, 2, 3)], h: 5.1, dado: [1.5, RED], wall: WHITE, depth: 9 },
  { side: 'S', x0: -48.4, x1: -36.35, ops: [s(-46.4, 3), s(-42.2, 2.6), s(-38.4, 3.6)], h: 7.1, up: 3.9, win: W(-46, -42.4, -39, -37.4), bal: [-48, -44.4, 4.0, 1.05, 'lattice'], dado: [1.2, PINK], brick: true, depth: 8.5 },
  { side: 'S', x0: -36.35, x1: -29.4, F: FLOOR.stephanus, ops: [d(-35.15, 1.0, 2.3), open(-32.5, 3.2, 3.1)], h: 7.0, up: 4.1, win: [[-34.6, 0.6, 0.85, 5], [-31.4, 0.6, 0.85, 5]], dado: [1.5, RED], wall: WHITE, own: true, bare: 0.02 }, // I.6.7
  { side: 'S', x0: -29.4, x1: -24.5, ops: [d(-27.8, 1.3), s(-26.05, 1.6, 2.7)], h: 6.6, up: 3.7, win: W(-27), dado: [1.3, BLACK], depth: 8 },
  { side: 'S', x0: -24.5, x1: -14.5, ops: [d(-20.8, 1.3, 2.9)], h: 5.3, win: [[-17.3, 0.45, 0.35, 3], [-23, 0.4, 0.35, 3.1]], dado: [1.6, RED], depth: 9, bare: 0.06 },
  { side: 'S', x0: -14.5, x1: -7.6, ops: [s(-9.6, 3.2), no(-12.9, 1.2)], h: 6.8, up: 3.8, win: W(-12.6, -9.2), bal: [-14.2, -8, 3.95, 1.1, 'boards'], dado: [1.35, RED], depth: 8 }, // Verus, smith
  { side: 'S', x0: -7.6, x1: -4.65, ops: [d(-6.3, 1.5, 2.9)], h: 5.2, dado: [1.5, BLACK], depth: 8 },
  { side: 'S', x0: -4.65, x1: -1.45, ops: [s(-3.05, 2.5)], h: 5.0, dado: [1.3, PINK], brick: true, depth: 7.5, bare: 0 }, // Tyrsus, smith; the water tower stands against its corner
  // I.7
  { side: 'S', x0: 3, x1: 12, F: FLOOR.proculus, ops: [d(6.5, 1.6, 3.55)], h: 6.1, win: [[10.2, 0.4, 0.4, 3.3]], dado: [1.65, RED], wall: WHITE, own: true, bare: 0.01 }, // I.7.1
  { side: 'S', x0: 12, x1: 19.1, F: FLOOR.amandio, ops: [d(12.75, 0.9, 2.3), d(14.4, 1.2, 2.5), s(17.1, 2.4)], h: 6.5, up: 3.7, win: [[14, 0.5, 0.7, 4.7], [17.3, 0.5, 0.7, 4.7]], dado: [1.3, PINK], own: true }, // I.7.2–3
  { side: 'S', x0: 19.1, x1: 26, ops: [s(23.4, 3.3)], h: 7.0, up: 3.8, win: W(20.7, 24.4), bal: [19.6, 25.7, 4.0, 1.15, 'plaster'], dado: [1.4, RED], wall: OCHRE, depth: 8 }, // pottery shop
  { side: 'S', x0: 26, x1: 36, ops: [d(28, 1.1), s(34.1, 2.8), no(30.9, 1.5)], h: 5.1, dado: [1.45, RED], pent: [32.3, 35.8, 3.3, 1.0], depth: 8.5, bare: 0.07 },
  { side: 'S', x0: 36, x1: 38.7, ops: [d(37.1, 1.6, 2.9)], h: 7.1, up: 3.9, win: [[37.3, 0.55, 0.8, 4.9]], bal: [36.1, 38.6, 4.0, 1.0, 'lattice'], dado: [1.6, BLACK], depth: 8 }, // Sacerdos Amandus
  { side: 'S', x0: 38.7, x1: 43, ops: [s(40.9, 2.8)], h: 5.3, dado: [1.3, RED], brick: true, depth: 8 },
  // I.8
  { side: 'S', x0: 46, x1: 59, ops: [s(50.0, 4.4), d(54.4, 1.6, 2.9), s(57.2, 2.3)], h: 7.0, up: 3.9, win: W(48, 51, 54.6, 57), bal: [46, 48.2, 3.95, 1.1, 'lattice'], pent: [47.7, 52.3, 3.3, 1.15], dado: [1.4, RED], depth: 9 }, // Felix, fruit seller
  { side: 'S', x0: 59, x1: 72.6, ops: [s(60.9, 2.1), d(63.4, 1.4), s(66.1, 2.3), no(68.8, 1.1), s(71.2, 2.1)], h: 5.2, dado: [1.3, PINK], win: [[64.9, 0.4, 0.4, 3.2]], pent: [64.5, 72.4, 3.35, 0.95], depth: 5, shop: 4, bare: 0.05 },
  { side: 'S', x0: 72.6, x1: 80.5, F: FLOOR.placidus, ops: [open(76.6, 4.2, 2.95)], h: 6.8, up: 3.9, win: [[74.6, 0.55, 0.8, 4.8], [78.8, 0.55, 0.8, 4.8]], dado: [1.45, RED], wall: CREAM, own: true, bare: 0.02 }, // I.8.8
  // I.9
  { side: 'S', x0: 83, x1: 93.8, ops: [d(88.3, 1.8, 2.9), s(91.8, 2.8)], h: 5.3, dado: [1.5, RED], depth: 9, bare: 0.05 },
  { side: 'S', x0: 93.8, x1: 105.6, ops: [d(95.7, 0.9), s(103.1, 3.8), no(99.4, 1.6)], h: 6.9, up: 3.8, win: W(96.4, 99.6, 103.4), bal: [100.6, 105.4, 4.0, 1.1, 'plaster'], dado: [1.3, BLACK], depth: 8.5 },
  { side: 'S', x0: 105.6, x1: 117, ops: [d(108, 1.5, 2.9), s(114.2, 2.5)], h: 5.1, dado: [1.5, RED], depth: 9, bare: 0.08 },
  { side: 'S', x0: 121, x1: 134, ops: [s(124, 3), d(128, 1.5), s(131.4, 2.6)], h: 6.8, up: 3.8, win: W(124, 128, 132), dado: [1.4, RED], lite: true },
  { side: 'S', x0: 134, x1: 149, ops: [d(138, 1.8), s(145, 3)], h: 5, dado: [1.4, PINK], lite: true },
  { side: 'S', x0: 149, x1: 163, ops: [s(152, 3), s(157, 3), d(161, 1.2)], h: 7, up: 3.8, win: W(152, 157, 161), dado: [1.4, BLACK], lite: true },
  { side: 'S', x0: 163, x1: 176, ops: [d(168, 1.6), s(173, 2.6)], h: 5.2, dado: [1.4, RED], lite: true },
];
export const NORTH: Lot[] = [
  { side: 'N', x0: -112, x1: -98, ops: [s(-108, 3), s(-103, 3)], h: 7.1, up: 3.9, lite: true, win: W(-108, -103), dado: [1.4, BLACK] },
  { side: 'N', x0: -98, x1: -83, ops: [d(-94, 1.6), s(-88, 3)], h: 5.2, lite: true, dado: [1.4, RED] },
  { side: 'N', x0: -83, x1: -69, ops: [s(-80, 3), s(-75.5, 3), d(-71.5, 1.2)], h: 6.9, up: 3.8, lite: true, win: W(-80, -75, -71), dado: [1.3, PINK], wall: OCHRE },
  // IX.7
  { side: 'N', x0: -65, x1: -54.35, ops: [s(-55.8, 2.4), d(-59, 1.9, 2.9), s(-62.5, 2.5)], h: 7.0, up: 3.8, win: W(-62, -58.8, -56), dado: [1.4, RED], depth: 8 },
  { side: 'N', x0: -54.35, x1: -43.8, ops: [s(-52.05, 4.0), s(-45.9, 3.5)], h: 5.2, pent: [-54.2, -43.9, 3.35, 1.1], dado: [1.3, PINK], brick: true, depth: 8 },
  { side: 'N', x0: -43.8, x1: -40.15, ops: [d(-41.8, 2, 3.2)], h: 7.3, up: 4, win: [[-41.8, 0.7, 0.9, 5]], dado: [1.6, CREAM], wall: CREAM, depth: 8, bare: 0.1 }, // Montanus
  { side: 'N', x0: -40.15, x1: -25.2, ops: [s(-38, 3), s(-33, 2.1), d(-29, 1.3, 2.6), s(-26.55, 2)], h: 6.8, up: 3.9, win: W(-37.6, -34, -30, -26.8), pent: [-39.9, -25.5, 3.4, 1.35], dado: [1.45, RED], wall: WHITE, depth: 8, bare: 0.01 }, // Verecundus
  { side: 'N', x0: -25.2, x1: -18.25, ops: [s(-23, 2.3), no(-19.8, 1.8, 3.1)], h: 5.4, dado: [1.4, RED], depth: 8 },
  { side: 'N', x0: -18.25, x1: -12.8, ops: [s(-15.8, 3.4)], h: 7, up: 3.8, win: W(-16.8, -14), bal: [-18, -13.1, 4.0, 1.1, 'boards'], dado: [1.35, BLACK], depth: 8 }, // dyers
  { side: 'N', x0: -12.8, x1: -5, ops: [s(-9.6, 3.8)], h: 6.3, up: 4.6, pent: [-12.5, -5.3, 4.35, 1.3], dado: [1.45, RED], wall: WHITE, depth: 8, bare: 0 }, // four gods
  // IX.11
  { side: 'N', x0: -2.5, x1: 7.5, ops: [s(4.55, 2.9)], h: 5.4, dado: [1.5, RED], wall: WHITE, depth: 8, bare: 0 }, // shrine of the Twelve Gods
  { side: 'N', x0: 7.5, x1: 13.7, F: FLOOR.asellina, ops: [s(10.9, 2.6, 2.9)], h: 6.7, up: 3.8, win: W(9, 12.4), dado: [1.45, RED], wall: WHITE, own: true, bare: 0.01 }, // IX.11.2
  { side: 'N', x0: 13.7, x1: 19.5, ops: [d(14.8, 1.7), no(17.6, 1.4)], h: 6.7, up: 3.8, win: W(15.4, 18), dado: [1.3, PINK], depth: 7.5, bal: [13.9, 19.3, 4.0, 1.1, 'lattice'] },
  { side: 'N', x0: 19.5, x1: 29, ops: [s(22.6, 3.8), s(26.5, 2.9)], h: 5.1, pent: [19.8, 28.8, 3.35, 0.85], dado: [1.4, RED], wall: OCHRE, brick: true, depth: 7.5 },
  { side: 'N', x0: 29, x1: 35.7, ops: [s(31.5, 2.9), d(34.35, 1.6)], h: 6.9, up: 3.8, win: W(31, 34), dado: [1.35, BLACK], depth: 7.5 },
  { side: 'N', x0: 35.7, x1: 42, ops: [s(38, 3.3, 3)], h: 5.3, dado: [1.7, PINK], wall: CREAM, depth: 7.5 }, // IX.11.8, the shutter with bells
  // IX.12 (the block whose upper floors survive)
  { side: 'N', x0: 46.5, x1: 53.15, F: FLOOR.workshop, ops: [open(49.2, 3.4, 2.95), d(52.2, 1.1, 2.3)], h: 5.75, dado: [1.35, RED], wall: CREAM, own: true, bare: 0.02 },
  { side: 'N', x0: 53.15, x1: 63.45, F: FLOOR.flat, ops: [s(54.75, 2), d(56.9, 1.4, 2.6), s(59.3, 1.9)], h: 5.85, dado: [1.45, RED], wall: WHITE, own: true, bare: 0.01 },
  { side: 'N', x0: 63.55, x1: 72.2, F: FLOOR.bakery, ops: [d(68.7, 1.7, 2.75)], h: 6.9, win: [[66, 0.5, 0.5, 4.6], [70.7, 0.5, 0.5, 4.6]], dado: [1.45, CREAM], wall: CREAM, pent: [66.9, 71.9, 3.45, 0.95], own: true, bare: 0.05 },
  { side: 'N', x0: 72.2, x1: 81, ops: [s(77.1, 2.5), no(74, 1.2)], h: 5.1, dado: [1.4, RED], depth: 7.2, bare: 0.05 }, // Purpurio
  // IX.13
  { side: 'N', x0: 85, x1: 102, ops: [d(91.3, 1.5, 3), d(95.8, 2.7, 4.2), d(98.9, 1.8, 3.2)], h: 8.2, dado: [1.2, WHITE], wall: WHITE, depth: 9, bare: 0.01 }, // Julius Polybius
  { side: 'N', x0: 102, x1: 118, ops: [s(107.2, 2.4), d(111, 1.8, 2.8), s(114.5, 2.5)], h: 5.2, dado: [1.4, RED], pent: [105.6, 116.4, 3.3, 1.0], depth: 8 },
  { side: 'N', x0: 121, x1: 135, ops: [s(124, 3), s(129, 3), d(133, 1.2)], h: 6.9, up: 3.8, win: W(124, 129, 133), dado: [1.4, RED], lite: true },
  { side: 'N', x0: 135, x1: 150, ops: [d(140, 1.8), s(146, 3)], h: 5.2, dado: [1.4, BLACK], lite: true },
  { side: 'N', x0: 150, x1: 163, ops: [s(153, 3), s(158.5, 3)], h: 7.1, up: 3.9, win: W(153, 158), dado: [1.4, PINK], lite: true },
  { side: 'N', x0: 163, x1: 176, ops: [d(167, 1.6), s(172, 3)], h: 5.1, dado: [1.4, RED], lite: true },
];
