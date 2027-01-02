/** Animals, sounds underfoot and the remaining information points. Behaviour is calm and generic: postures are known, habits are not (C). */
import type { Stage, Shot } from '../../core/Stage.ts';
import type { SoundSpec } from '../../audio/types.ts';
import { rng } from '../../kit/noise.ts';
import { at } from './deadwood.ts';
import { REX_PATH } from './plants.ts';
import { sweep } from './shapes.ts';
import { height, LAYERS, offset, OXBOW_Y, paint, PUDDLE_Y, RIVER_Y, TRACK } from './site.ts';

const N = Math.PI, E = Math.PI / 2;
export function buildLife(s: Stage) {
  const A = s.actors;
  /* T. rex crosses the far bank, mostly behind trunks, stops once in the gap to test the air, and goes on */
  const path = REX_PATH.map(([x, z], i) => i === 3 ? [x, z, 15, 'sniff'] : i === 0 || i === REX_PATH.length - 1 ? [x, z, 26, 'idle'] : [x, z]) as (number | string)[][];
  s.point('tyrannosaurus', [10, height(10, -158.5) + 3, -158.5], 4, 122); const rp = s.interact.find(i => i.id === 'p:tyrannosaurus'); void A.add('trex', { x: REX_PATH[0][0], z: REX_PATH[0][1], path, range: 260, radius: 2.4, phase: 1, evidence: 'B' }).then(a => { if (a && rp) s.onUpdate.push(() => rp.pos.set(a.pos.x, a.pos.y + 3, a.pos.z)); });
  /* five adult Edmontosaurus at the water */
  ([[40, -79.5, N + 0.12, 'drink', 1, 2], [49.5, -75.6, N - 0.35, 'drink', 0.95, 6.5], [32.5, -77, N + 0.3, 'idle', 1.04, 1], [34.5, -65.5, E + 0.5, 'idle', 0.97, 4], [45.5, -68.2, N + 0.55, 'graze', 1, 3]] as const).forEach(([x, z, ry, clip, k, ph], i) => void A.add('edmontosaurus', { x, z, ry, clip, s: k, phase: ph, range: 190, radius: 2.3, evidence: 'B', tint: ['#ffffff', '#f2ead9', '#e6dccb', '#fff6e8', '#efe6dc'][i] })); s.point('edmontosaurus', [41, height(41, -74) + 2.3, -74], 6, 20);
  /* two Triceratops browse in a clearing of the ridge wood */
  void A.add('triceratops', { x: -49, z: 12.5, ry: 0.95, clip: 'graze', phase: 1, range: 90, radius: 2.6, evidence: 'B' }); void A.add('triceratops', { x: -56.5, z: 19.5, ry: 2.3, clip: 'idle', s: 0.94, phase: 5, range: 90, radius: 2.5, evidence: 'B', tint: '#efe4d4' }); s.point('triceratops', at(-49, 12.5, 1.9), 4, 14);
  void A.add('borealosuchus', { x: -46, z: -72.4, ry: 2.5, phase: 2, range: 80, radius: 0.7, evidence: 'B' }); void A.add('borealosuchus', { x: -43.2, z: -73.9, ry: 3.5, s: 0.88, phase: 6, range: 80, radius: 0.7, evidence: 'B', tint: '#ece4d2' }); s.point('borealosuchus', at(-45, -73, 0.4), 2.4, 11);
  /* stalking and gliding azhdarchids */
  void A.add('azhdarchid', { x: 74, z: -71, path: [[74, -71, 9, 'idle'], [80, -69.5, 12, 'feed'], [85, -66, 8, 'idle'], [78, -70.5, 6, 'idle']], loop: true, range: 150, radius: 0.8, evidence: 'B' }); const ring = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * 6.283; return [34 + Math.cos(a) * 105, -96 + Math.sin(a) * 62]; }); void A.add('azhdarchid_flight', { x: ring[0][0], z: ring[0][1], path: ring, loop: true, fly: 41, range: 260, speed: 11, radius: 0, evidence: 'B' }); s.point('azhdarchid', [77, height(77, -70.5) + 1.8, -70.5], 4, 34);
  /* baenid turtles in the morning sun on the sunken log */
  ([[-16.3, 72.85, 1.9], [-15.25, 72.5, 1.2], [-14.1, 72.1, 2.0], [-13.2, 71.85, -1.1], [-11.9, 71.5, 1.5]] as const).forEach(([x, z, ry], i) => { const t = (x + 17.4) / 6.8; const y = OXBOW_Y + (t < 0.27 ? -0.06 + t / 0.27 * 0.11 : t < 0.6 ? 0.05 + (t - 0.27) * 0.06 : 0.07 - (t - 0.6) / 0.4 * 0.21) + 0.262 - t * 0.05; void A.add('baenid_turtle', { x, y, z, ry, s: 0.9 + (i * 0.37 % 1) * 0.25, phase: i * 1.7, range: 42, radius: 0, evidence: 'B' }); }); s.point('baenid-turtles', [-14, OXBOW_Y + 0.35, 72.1], 3, 11);
  gars(s);

  /* ---- points on plants and places */
  s.point('river-bend', at(-8, -59.5, 1), 1.4, 5); s.point('trackway', [(TRACK[1].x + TRACK[2].x) / 2, height(TRACK[1].x + 1, TRACK[1].z) + 0.1, (TRACK[1].z + TRACK[2].z) / 2], 3.4); s.point('crevasse-splay', at(104, 2, 0.5), 4); s.point('platanoid', at(15.3, -15.2, 1.7), 1.2); s.point('laurel-canopy', at(-14.3, 9.3, 1.8), 1.2); s.point('palm', at(20.5, 17, 1.8), 1.2); s.point('swamp-conifers', at(-9.4, 55.8, 1.7), 1.2); s.point('floating-plants', [-3.5, OXBOW_Y + 0.05, 67], 1.6); s.point('ground-layer', at(4, 20, 0.3), 1.6); s.point('eleven-metres', at(66, -45.5, 1.2), 1.2); s.point('ginger-leaf', at(-28, 56, 0.8), 0.7, 3.4);

  /* ---- footsteps follow the ground that is painted there */
  const top = (x: number, z: number) => { const w = paint(x, z, height(x, z), 0).w; return LAYERS[w.indexOf(Math.max(...w))]; }; const M: Record<string, string> = { litter: 'leaves', needles: 'leaves', humus: 'dirt', mud: 'mud', cracked: 'dirt', sand: 'sand', ripple: 'sand', bank: 'dirt' }; s.defaultSurface = 'leaves'; for (const k of ['leaves', 'dirt', 'mud', 'sand']) s.footing(k, (x, _y, z) => M[top(x, z)] === k); s.footing('water', (x, _y, z) => { const y = height(x, z); return y < (offset(x, z) < 50 ? RIVER_Y : z > 46 ? OXBOW_Y : PUDDLE_Y) - 0.02; });
}

/** Three gars hang in the slack water: long jaws, fins far back, heavy scales. Modelled here, living gars as guide. */
function gars(s: Stage) {
  const b = s.b; const fish = b.proto(() => b.with({ s: 'hide', ev: 'B', tint: '#b9b58c' }, () => { sweep(b, { pts: [[0, 0, 0.62], [0, 0, 0.44], [0, 0.005, 0.34], [0, 0.01, 0.1], [0, 0.01, -0.2], [0, 0.008, -0.36], [0, 0.008, -0.45]], w: [0.012, 0.018, 0.045, 0.062, 0.058, 0.03, 0.018], h: [0.009, 0.014, 0.05, 0.072, 0.068, 0.04, 0.032], seg: 12, sub: 4, shade: (t, a) => 0.55 + 0.75 * Math.max(0, -Math.sin(a)) + (t > 0.6 ? 0.12 * Math.sin(t * 90) : 0) }); b.with({ ds: true, tint: '#8f8a66' }, () => { b.quad([0, 0.04, -0.44], [0, -0.035, -0.44], [0, -0.05, -0.56], [0, 0.07, -0.6]); b.quad([0, 0.06, -0.24], [0, 0.07, -0.32], [0, 0.13, -0.39], [0, 0.11, -0.3]); b.quad([0, -0.055, -0.22], [0, -0.05, -0.3], [0, -0.11, -0.36], [0, -0.1, -0.28]); for (const k of [-1, 1]) b.quad([k * 0.05, -0.02, 0.27], [k * 0.05, -0.03, 0.22], [k * 0.12, -0.06, 0.17], [k * 0.11, -0.05, 0.22]); }); }));
  const r = rng(12); ([[56, -82.2, 1.25], [57.4, -81.6, 1.0], [54.6, -83, 1.35]] as const).forEach(([x, z, k], i) => { const m = b.object(fish); m.matrixAutoUpdate = true; m.castShadow = false; m.scale.setScalar(k * 0.9); const y = Math.max(RIVER_Y - 0.15 - i * 0.03, height(x, z) + 0.12), ph = r() * 9, ry = -1.35 + i * 0.16; s.add(m, () => m.geometry.dispose()); s.onUpdate.push((_, t) => { m.position.set(x + Math.sin(t * 0.11 + ph) * 0.35, y + Math.sin(t * 0.23 + ph) * 0.02, z + Math.sin(t * 0.07 + ph) * 0.12); m.rotation.set(0, ry + Math.sin(t * 0.19 + ph) * 0.1, 0); }); });
  s.point('gar', [56, RIVER_Y - 0.05, -82.2], 1.2, 6.5);
}

export const SOUNDS: SoundSpec[] = [
  { kind: 'river', at: [10, -3, -98], range: 130, gain: 0.5 }, { kind: 'water', at: [-62, -2.6, -62], range: 26, gain: 0.35 }, { kind: 'leaves', gain: 0.32 }, { kind: 'wind', gain: 0.12 },
  { kind: 'insects', at: [0, 3, 24], range: 95, gain: 0.34, hours: [8.3, 18.8] }, { kind: 'insects', at: [95, 2, 20], range: 70, gain: 0.28, hours: [8.3, 18.8] }, { kind: 'frogs', at: [-8, -1.5, 84], range: 105, gain: 0.5, hours: [3, 8.7] }, { kind: 'frogs', at: [34, -1.5, 82], range: 100, gain: 0.5, hours: [18.3, 23.9] },
  { kind: 'dripping', at: [-12, 4, 10], range: 46, gain: 0.3, hours: [4, 9.6] }, { kind: 'dripping', at: [-8, 3, 54], range: 40, gain: 0.3, hours: [4, 9.6] }, { kind: 'flies', at: [98, 0.6, 14.2], range: 13, gain: 0.5 }, { kind: 'flies', at: [-83, 0.2, -21.5], range: 9, gain: 0.3 }, { kind: 'creak', at: [-12, 8, 6], range: 55, gain: 0.3, every: [24, 75] },
  { kind: 'rumble', at: [20, 2, -158], range: 240, gain: 0.34, every: [180, 280], hours: [16.5, 20] },
];
export const INTRO: Shot[] = [
  { from: [-78, 33, 58], to: [-38, 27, 30], look: [-10, 2, -60], look2: [22, -2, -112], t: 6.5 },
  { from: [4, 1.1, -60.5], to: [13, 0.9, -63.5], look: [38, -0.4, -78], look2: [42, -0.6, -78], t: 6 },
  { from: [2.2, 3.4, 13], to: [0, 2.32, 1.6], look: [-1, 1.5, -30], look2: [-1, 1.4, -40], t: 5 },
];
