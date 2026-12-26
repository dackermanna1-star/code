import { cover, H, cut, rock, fbm } from './c13_land.js';
export function dress(L, S, W) {
  const k = L.k; cover(k, 'moss', { c: [.05, .08, .05] }, 4, 216, -60, 12); L.env(0, { ambLo: [.03, .034, .036], ambHi: [.05, .058, .064] }); L.cam(0, { d: 14, h: 3 });
}
