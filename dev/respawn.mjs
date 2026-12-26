// Wakes at every checkpoint and finishes the chapter from there: first in a world nobody has touched (a reload),
// then again after everything ahead has already been set off (a death). Both have to work.
// node dev/respawn.mjs [fromChapter] [toChapter]   (1-based)
import fs from 'fs'; import { Game, Kit } from '../src/game.js'; import { buildWorld, CH } from '../src/levels/index.js'; import { PARTS } from './routes.mjs'; Kit.dry = true; const D = 1 / 60, [from = 1, to = from > 1 ? from : CH.length] = process.argv.slice(2).map(Number);
const src = fs.readFileSync(new URL('bot.mjs', import.meta.url), 'utf8'), cls = src.slice(src.indexOf('class Bot'), src.indexOf('let ok = 1')); let bad = 0;
for (let n = from; n <= to; n++) {
  const P = PARTS[n - 1], g0 = new Game({}); await buildWorld(g0); g0.finish(); const cs = g0.checks.filter(k => k.ch === n - 1).map(k => k.x - CH[n - 1][1]); if (cs.length !== P.length || P.some((p, i) => Math.abs(p[0] - cs[i]) > .05)) { bad++; console.log(`ch${n}: checkpoints ${cs.map(v => v.toFixed(1))} but parts ${P.map(p => p[0])}`); continue; }
  for (let j = 0; j < P.length; j++) {
    let R0 = 7; Math.random = () => (R0 = (R0 * 16807) % 2147483647) / 2147483647; const g = new Game({}); await buildWorld(g); g.finish(); const Bot = new Function('g', 'CH', 'D', 'process', cls + ';return Bot')(g, CH, D, process), i = g.checks.findIndex(k => k.ch === n - 1) + j;
    for (const how of ['fresh', 'again']) { g.respawn(i); const b = new Bot(n - 1); b.t0 = 0; let t = 0; const it = (function* () { for (const p of P.slice(j)) yield* p[1](b); })(); try { for (;;) { const s = it.next(); if (s.done) break; g.update(D, { x: 0, y: 0, ...s.value }); g.ev.length = 0; t += D; if (g.player.dead) b.fail('died (' + g.player.dead + ')'); if (t > 600) b.fail('too long'); } } catch (e) { bad++; console.log(`ch${n} checkpoint ${j} (x ${P[j][0]}) ${how}: ${e.message.startsWith('ch') ? e.message : e.stack}`); } }
  }
}
console.log(bad ? bad + ' checkpoints fail' : `checkpoints ${from}-${to} fine`); process.exit(bad ? 1 : 0);
