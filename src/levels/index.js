// The walk, in order. Every chapter is a fixed slot, so that they can be built separately and still join: it starts at its own (0, 0) and ends at (width, rise).
import { baths } from './c01.js';
import { estate } from './c02.js';
import { block } from './c03.js';
import { queue } from './c04.js';
import { overpass } from './c05.js';
import { cistern } from './c06.js';
import { property } from './c07.js';
import { station } from './c08.js';
import { line } from './c09.js';
import { verge } from './c10.js';
import { forest } from './c11.js';
import { camp } from './c12.js';
import { hollow } from './c13.js';
import { hole } from './c14.js';
import { climb } from './c15.js';
import { cordon } from './c16.js';
import { city } from './c17.js';
import { again } from './c18.js';
// [builder, width, rise, the passage she comes in by, the passage she leaves by]
const S = [
  [baths, 210, 3, 0, 'brick'],
  [estate, 240, 0, 'brick', 'hall'],
  [block, 190, 9, 'hall', 'tin'],
  [queue, 230, -3, 'tin', 'stair'],
  [overpass, 270, -16, 'stair', 'drain'],
  [cistern, 230, 5, 'drain', 'tiled'],
  [property, 220, 6, 'tiled', 'service'],
  [station, 290, 0, 'service', 'wagon'],
  [line, 240, 0, 'wagon', 'under'],
  [verge, 250, 6, 'under', 'thicket'],
  [forest, 280, -4, 'thicket', 'cleft'],
  [camp, 230, 2, 'cleft', 'culvert'],
  [hollow, 220, -6, 'culvert', 'roots'],
  [hole, 170, -60, 'roots', 'dark'],
  [climb, 190, 60, 'dark', 'cleft'],
  [cordon, 250, 0, 'cleft', 'under'],
  [city, 280, 0, 'under', 'brick'],
  [again, 160, 0, 'brick', 0],
];
// [builder, x origin, y origin, slot]. x runs either side of zero to keep numbers small
export const CH = []; { let x = -2000, y = 0; for (const [f, w, e, a, b] of S) { CH.push([f, x, y, { w, e, in: a, out: b }]); x += w; y += e; } }
export const slot = n => CH[n - 1][3];
export async function buildWorld(g, prog = async () => { }) { for (let i = 0; i < CH.length; i++) { const [f, x, y, s] = CH[i]; g.slot = s; f(g, x, y); await prog((i + 1) / CH.length); } g.finishWorld && g.finishWorld(); }
