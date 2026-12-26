// Builds the picture of one chapter. The world itself (ground, doors, people) is made once, without geometry, when the game starts;
// what it looks like is made here, on the side, when she comes near, and thrown away when she has left.
import { Game, Kit } from './game.js';
import { CH } from './levels/index.js';
export function picture(i, list = CH) {
  const dry = Kit.dry, still = Kit.still; Kit.dry = false; Kit.still = true;
  try { const g = new Game({}); g.ghost = true; for (let j = 0; j < i; j++) { g.chap.push({ x0: list[j][1] }); g.kits.push(null); } g.slot = list[i][3]; list[i][0](g, list[i][1], list[i][2]); return g.kits[i].geos(); } finally { Kit.dry = dry; Kit.still = still; }
}
