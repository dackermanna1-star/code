// Fairness. She wakes at every checkpoint and stands still for sixteen seconds: nothing may find her there, unless the checkpoint says `chase: 1`.
// Then what each chapter exports as `safe` ([[x, y, seconds, input, what], ...]) is tried: places where she must not be found.   node dev/stealth.mjs [from] [to]   (1-based)
import { Game } from '../src/game.js'; import { Kit } from '../src/kit.js'; import { buildWorld, CH } from '../src/levels/index.js';
Kit.dry = true; const g = new Game({}); await buildWorld(g); g.finish(); const D = 1 / 60, [from = 1, to = from > 1 ? from : CH.length] = process.argv.slice(2).map(Number); let bad = 0, n = 0;
const hold = (m, secs, I) => { n++; for (let t = 0; t < secs; t += D) { g.update(D, { x: 0, y: 0, ...I }); g.ev.length = 0; if (g.player.dead) { bad++; console.log(`${m}: ${g.player.dead} after ${t.toFixed(1)}s`); return false; } } return true; };
for (let c = from; c <= to; c++) {
  g.checks.forEach((k, i) => { if (k.ch !== c - 1 || k.chase) return; g.respawn(i); hold(`ch${c} stand at checkpoint x ${(k.x - CH[c - 1][1]).toFixed(1)}`, 16, {}); });
  const S = (await import(`./routes/c${String(c).padStart(2, 0)}.mjs`)).safe || []; for (const [x, y, secs, I, what] of S) { const X = x + CH[c - 1][1], Y = y + CH[c - 1][2]; let i = 0; g.checks.forEach((k, j) => { if (k.ch === c - 1 && k.x <= X + .1) i = j; }); for (const wait of [0, 2.7, 6.1]) { g.respawn(i); g.god = 1; for (let t = 0; t < wait; t += D) { g.update(D, { x: 0, y: 0 }); g.ev.length = 0; } g.god = 0; g.player.reset(X, Y + .02, 1); if (!hold(`ch${c} ${what || 'safe place'} at x ${x} after ${wait}s`, secs, I || {})) break; } }
}
console.log(bad ? `${bad} unfair` : `fair (${n} waits)`); process.exit(bad ? 1 : 0);
