// Wakes at every mid-chapter checkpoint and finishes the chapter from there: first in a world nobody has touched (a reload),
// then again after everything ahead has already been set off (a death). Both have to work.
// node dev/respawn.mjs [fromChapter] [toChapter]   (1-based)
import fs from 'fs'; import { Game, Kit } from '../src/game.js'; import { buildWorld, CH } from '../src/levels/index.js'; Kit.dry = true; const D = 1 / 60, [from = 1, to = 10] = process.argv.slice(2).map(Number);
const read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8'), src = read('bot.mjs'), cls = src.slice(src.indexOf('class Bot'), src.indexOf('let ok = 1')), rt = read('routes.mjs');
const body = n => { const h = 'function* ch' + n + '(b) {', a = rt.indexOf(h); return rt.slice(a + h.length, rt.indexOf('\n}', a)); }, cut = (n, mark) => { const b = body(n), i = b.indexOf(mark); if (i < 0) throw new Error(n + ' ' + mark); return b.slice(i); };
// chapter, checkpoint x, where its route picks up, anything the route needs first
const J=[[2,56.2,'yield* b.push(b.g.flags.dump','yield* b.go(57,{stop:1});'],[2,76.2,'yield* b.go(84.1)'],[2,89,'yield* b.go(97.5)'],
[3,13,'yield* b.wait(.6)'],[3,19,"const l = b.g.lights"],[3,39.6,'yield* b.go(45.7'],[3,58.2,'yield* b.go(61.5'],[4,51.2,'yield* b.go(62.8'],[4,66.2,'yield* b.go(67.4)'],[4,89,'yield* b.go(111)'],
[5,36,'yield* b.go(40.4'],[5,57.4,'yield* b.go(59.9)'],[6,59.4,'yield* b.go(65.5)','const P=b.P, sw=(x,y,o={})=>b.until(()=>Math.abs(b.x-x)<.35&&(o.any||Math.abs(b.y-y)<.4),()=>({x:Math.abs(x-b.x)>.15?Math.sign(x-b.x):0,y:Math.abs(y-b.y)>.15?Math.sign(y-b.y):0}),o.T||30,"swim "+x);'],[6,121.5,'yield* b.go(140.8)'],
[7,22.6,"yield* b.go(23,","const P = b.P, W = b.g.flags.works, behind = () => { let q = null; for (const e of W.slabs) { const p = e.b.getPosition(), x = p.x - b.ox, y = p.y - b.oy - 1.575; if (y < 1.7 && x > b.x - .5 && (q === null || x < q)) q = x; } return q; };"],[7,56.6,'yield* b.go(59.2)','const P=b.P;'],[7,79.6,'yield* b.go(80.5)','const P=b.P;'],[7,92.6,'yield* b.go(114)'],
[8,20.2,'yield* b.go(22.2','const P = b.P, G = b.g.flags.guard8, gx = () => G.n.x - b.ox;'],[8,51,'yield* b.go(60.9','const P=b.P;'],[8,61.2,'yield* b.go(68.6','const P=b.P;'],[8,98,'yield* b.go(100.2'],[9,24,'yield* b.go(40)','const P = b.P, S = b.g.flags.crowd;'],[9,64,'yield* b.go(65.6','const P = b.P, S = b.g.flags.crowd;'],[10,14.4,'yield* b.go(27.4','const P = b.P, S = b.g.flags.stage;'],[10,39.8,'yield* b.go(43.8'],[10,48.5,'yield* b.go(66.8)']];

let bad = 0;
for (const [n, x, mark, pre = ''] of J) {
  if (n < from || n > to) continue; let R0 = 7; Math.random = () => (R0 = (R0 * 16807) % 2147483647) / 2147483647; const g = new Game({}); await buildWorld(g); g.finish();
  const Bot = new Function('g', 'CH', 'D', 'process', cls + ';return Bot')(g, CH, D, process), f = new Function('b', 'return (function*(){' + pre + cut(n, mark) + '})()'), i = g.checks.findIndex(k => k.ch === n - 1 && Math.abs(k.x - CH[n - 1][1] - x) < .05); if (i < 0) { bad++; console.log('FAIL no checkpoint', n, x); continue; }
  for (const how of ['fresh', 'again']) { g.respawn(i); const b = new Bot(n - 1); b.t0 = 0; const it = f(b); let t = 0; try { for (;;) { const s = it.next(); if (s.done) break; g.update(D, { x: 0, y: 0, ...s.value }); g.ev.length = 0; t += D; if (g.player.dead) b.fail('died'); if (t > 300) b.fail('too long'); } } catch (e) { bad++; console.log('FAIL ch' + n, x, how, String(e.message).slice(0, 170), 't', t.toFixed(1)); } }
}
console.log(bad ? bad + ' checkpoints fail' : `checkpoints ${from}-${to} fine`); process.exit(bad ? 1 : 0);
