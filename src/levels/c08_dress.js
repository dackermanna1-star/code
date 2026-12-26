// The Station, what is seen of it.
export const WAG = 10.1, SLOPE = 3.4 / 24, roofY = x => 9 - (x - 164) * SLOPE;
export function shutter(k, h) { k.mat('corrD').bx(-.05, .05, -h / 2, h / 2, -1.7, 1.4); }
export function trunk(k) { k.mat('wood').bx(-.55, .55, -.31, .31, -.3, .3); }
export function build(L, S) { }
export function light(L, S) { L.env(0, { ambLo: [.03, .034, .036], ambHi: [.05, .058, .064] }); L.cam(0, {}); }
