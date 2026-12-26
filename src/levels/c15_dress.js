import * as N from '../nature.js';
export const stone = (k, w, h, i) => N.boulder(k, 0, 0, 0, w * 1.12, h * 1.12, w, { m: 'rock', seed: i, n: 11 });
export const slab = (k, w, h, i) => k.mat('rock').box(0, 0, 0, w, h, 1.6, { bev: .05 });
export const pillar = (k, l, h) => k.mat('rock').box(0, 0, 0, l, h, 1.8, { bev: .05 });
export const basket = (k, w) => k.mat('woodD').box(0, 0, 0, w, .14, 1.8, { bev: .01 });
export function hoist(L, x0, x1) { return () => { }; }
export function wall(L) { }
export function way(L) { }
export function lamps(L) { return []; }
export function water(L) { return () => { }; }
export function camp(L) { }
export function root9(L) { }
export function clearing(L) { }
export function light(L, S) { L.env(0, { ambLo: [.03, .034, .036], ambHi: [.05, .058, .064] }); L.cam(0, {}); }
export function bits(L) { return () => { }; }
