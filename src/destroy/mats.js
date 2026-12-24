// What things are made of: density, how much energy a square metre of joint or fresh crack takes, how much steady stress it carries, how it sounds, burns and crumbles.
// rho kg/m3 | gc J/m2 of broken joint | st Pa steady strength | fr friction | re restitution | ig ignition C (0 = never) | fuel seconds a 2 cm thick piece burns | dust 0..1 | bit = kind of small debris
export const MT = {
  wood: { rho: 520, gc: 1500, st: 2.6e6, fr: 0.55, re: 0.18, ig: 300, fuel: 150, dust: 0.12, bit: 'splinter', snd: 'wood', frag: 'grain' },
  ply: { rho: 560, gc: 900, st: 1.6e6, fr: 0.55, re: 0.16, ig: 290, fuel: 110, dust: 0.2, bit: 'splinter', snd: 'wood', frag: 'panel' },
  stucco: { rho: 1500, gc: 240, st: 0.55e6, fr: 0.7, re: 0.06, ig: 0, fuel: 0, dust: 1, bit: 'crumb', snd: 'plaster', frag: 'panel' },
  drywall: { rho: 720, gc: 75, st: 0.25e6, fr: 0.65, re: 0.05, ig: 420, fuel: 22, dust: 1, bit: 'crumb', snd: 'plaster', frag: 'panel' },
  brick: { rho: 1900, gc: 300, st: 0.6e6, fr: 0.7, re: 0.1, ig: 0, fuel: 0, dust: 0.9, bit: 'brick', snd: 'stone', frag: 'solid' },
  concrete: { rho: 2300, gc: 620, st: 1.4e6, fr: 0.7, re: 0.08, ig: 0, fuel: 0, dust: 0.8, bit: 'crumb', snd: 'stone', frag: 'solid' },
  cmu: { rho: 1500, gc: 340, st: 0.7e6, fr: 0.7, re: 0.08, ig: 0, fuel: 0, dust: 0.9, bit: 'crumb', snd: 'stone', frag: 'solid' },
  tile: { rho: 1900, gc: 60, st: 0.3e6, fr: 0.5, re: 0.12, ig: 0, fuel: 0, dust: 0.35, bit: 'tile', snd: 'tile', frag: 'panel' },
  roof: { rho: 760, gc: 700, st: 1.3e6, fr: 0.75, re: 0.08, ig: 330, fuel: 130, dust: 0.45, bit: 'shingle', snd: 'wood', frag: 'panel' },
  glass: { rho: 2500, gc: 14, st: 0.5e6, fr: 0.3, re: 0.2, ig: 0, fuel: 0, dust: 0.03, bit: 'glass', snd: 'glass', frag: 'glass' },
  metal: { rho: 2700, gc: 9000, st: 2.4e7, fr: 0.4, re: 0.28, ig: 0, fuel: 0, dust: 0, bit: 'none', snd: 'metal', frag: 'bend' },
  iron: { rho: 7000, gc: 15000, st: 6e7, fr: 0.45, re: 0.22, ig: 0, fuel: 0, dust: 0, bit: 'none', snd: 'metal', frag: 'bend' },
  plastic: { rho: 950, gc: 1600, st: 5e6, fr: 0.4, re: 0.35, ig: 360, fuel: 90, dust: 0, bit: 'plastic', snd: 'plastic', frag: 'panel' },
  fabric: { rho: 90, gc: 700, st: 1e6, fr: 0.8, re: 0.03, ig: 260, fuel: 70, dust: 0.15, bit: 'fluff', snd: 'soft', frag: 'none' },
  insul: { rho: 16, gc: 25, st: 4e4, fr: 0.9, re: 0, ig: 0, fuel: 0, dust: 0.1, bit: 'fluff', snd: 'soft', frag: 'none' },
  ceramic: { rho: 2200, gc: 110, st: 0.8e6, fr: 0.4, re: 0.12, ig: 0, fuel: 0, dust: 0.15, bit: 'chip', snd: 'tile', frag: 'solid' },
  paper: { rho: 420, gc: 60, st: 2e5, fr: 0.7, re: 0.03, ig: 230, fuel: 60, dust: 0.05, bit: 'paper', snd: 'soft', frag: 'none' },
  green: { rho: 880, gc: 3000, st: 4e7, fr: 0.8, re: 0.04, ig: 420, fuel: 120, dust: 0.03, bit: 'splinter', snd: 'tree', frag: 'none' }, // living trunk
  limb: { rho: 880, gc: 2400, st: 4e7, fr: 0.85, re: 0.03, ig: 330, fuel: 95, dust: 0.02, bit: 'leaf', snd: 'leaves', frag: 'none' }, // branch with its leaves
  frond: { rho: 300, gc: 1200, st: 9e6, fr: 0.85, re: 0.02, ig: 270, fuel: 60, dust: 0.03, bit: 'leaf', snd: 'leaves', frag: 'none' },
  soil: { rho: 1400, gc: 30, st: 5e4, fr: 0.9, re: 0, ig: 0, fuel: 0, dust: 0.8, bit: 'soil', snd: 'soft', frag: 'none' },
};
for (const [k, m] of Object.entries(MT)) m.k = k;
export const MK = Object.keys(MT);
