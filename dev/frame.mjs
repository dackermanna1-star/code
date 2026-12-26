// Is she always in the picture? Projects her through the game camera while the bot plays, at the narrowest usual screen (16:9).
// node dev/frame.mjs [from] [to]   (0-based)
import fs from 'fs'; import { Game, Kit } from '../src/game.js'; import { buildWorld, CH } from '../src/levels/index.js'; import * as routes from './routes.mjs'; import { v3 } from '../src/math.js';
Kit.dry = true; let R0 = 7; Math.random = () => (R0 = (R0 * 16807) % 2147483647) / 2147483647; const nn = process.argv.slice(2).map(Number), D = 1 / 60, EDGE = .93, g = new Game({}); await buildWorld(g); g.finish(); let bad = 0;
const s = fs.readFileSync(new URL('bot.mjs', import.meta.url), 'utf8'), Bot = new Function('g', 'CH', 'D', 'process', s.slice(s.indexOf('class Bot'), s.indexOf('let ok = 1')) + ';return Bot')(g, CH, D, process);
for (let c = nn[0] ?? 0; c <= (nn[1] ?? CH.length - 1); c++) {
  g.respawn(g.checks.findIndex(k => k.ch === c)); const b = new Bot(c), it = routes['ch' + (c + 1)](b), out = []; b.t0 = g.time; let t = 0;
  for (;;) {
    const q = it.next(); if (q.done) break; g.update(D, { x: 0, y: 0, ...q.value }); g.ev.length = 0; t += D; const C = g.cam, P = g.player; if (!C || t < 1 || g.noHero || g.cine || g.fade[3] >= .98) continue;
    const f = v3.norm(v3.sub(C.at, C.eye)), r = v3.norm(v3.cross(f, [0, 1, 0])), u = v3.cross(r, f), d = v3.sub([P.x, P.y + .8, P.z || 0], C.eye), z = v3.dot(d, f), k = 1 / Math.tan(C.fov / 2), sx = v3.dot(d, r) / z * k / (16 / 9), sy = v3.dot(d, u) / z * k;
    if (z < 0 || Math.abs(sx) > EDGE || Math.abs(sy) > EDGE) { const l = out[out.length - 1], x = P.x - b.ox; if (l && t - l.t1 < .5) { l.t1 = t; l.x1 = x; l.m = Math.max(l.m, Math.abs(sx), Math.abs(sy)); } else out.push({ t0: t, t1: t, x0: x, x1: x, m: Math.max(Math.abs(sx), Math.abs(sy)) }); }
  }
  bad += out.length; console.log(`ch${c + 1}: ` + (out.length ? out.map(o => `x ${o.x0.toFixed(1)}-${o.x1.toFixed(1)} for ${(o.t1 - o.t0).toFixed(1)}s (${o.m.toFixed(2)})`).join(', ') : 'always in frame'));
}
console.log(bad ? bad + ' losses' : 'framing clean'); process.exit(bad ? 1 : 0);
