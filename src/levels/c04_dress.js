// The Queue: what it looks like.
export function dressing(L, S) {
  const k = L.k; k.mat('concDark').ground([[8, 0], [24.6, 0]], -8, 2, -.5); k.mat('asph').ground([[13, -9], [203.4, -9], [214.6, -3], [222, -3]], -22, 8, -12); k.mat('wood').bx(24.2, 57, -3.45, -3.2, -1.2, 1);
  L.env(0, { ambLo: [.03, .034, .036], ambHi: [.05, .058, .064] }); L.cam(0, { d: 9 }); for (let x = 20; x < 220; x += 9) L.spot([x, x < 57 ? -1 : -4.6, 1], [x, -9, -1], 14, 50, 160, [1, .78, .5], { shadow: 0 });
}
