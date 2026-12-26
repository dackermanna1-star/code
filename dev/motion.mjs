// The animation, watched while the bot plays the real chapters: reports every frame where a hand, foot, the head or the hips
// jumps away from where its own speed was taking it, relative to her body.   node dev/motion.mjs [from] [to] [-v]   (0-based)
import fs from 'fs'; import { Game, Kit } from '../src/game.js'; import { buildWorld, CH } from '../src/levels/index.js'; import * as routes from './routes.mjs'; import { decodeChar, decodeClips } from '../src/rig.js';
Kit.dry = true; const a = process.argv.slice(2), v = a.includes('-v'), nn = a.filter(x => /^\d+$/.test(x)).map(Number), from = nn[0] ?? 0, to = nn[1] ?? CH.length - 1, D = 1 / 60, LIM = 20; let R0 = 7; Math.random = () => (R0 = (R0 * 16807) % 2147483647) / 2147483647;
const read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8'), J = f => JSON.parse(read('../assets/char/' + f)), g = new Game({ girl: decodeChar(J('girl.json')), clips: decodeClips(J('anim.json')) }); await buildWorld(g); g.finish();
const src = read('bot.mjs'), Bot = new Function('g', 'CH', 'D', 'process', src.slice(src.indexOf('class Bot'), src.indexOf('let ok = 1')) + ';return Bot')(g, CH, D, process), JN = ['hips', 'head', 'handL', 'handR', 'footL', 'footR']; let bad = 0;
for (let c = from; c <= to; c++) {
  g.respawn(g.checks.findIndex(k => k.ch === c)); const b = new Bot(c), it = routes['ch' + (c + 1)](b); b.t0 = g.time; let p1 = null, p2 = null, t = 0, n = 0, imp = 9, was = ''; const ev = {};
  for (;;) {
    const s = it.next(); if (s.done) break; g.update(D, { x: 0, y: 0, ...s.value }); g.ev.length = 0; t += D; n++; const P = g.player, h = g.hero, r = h.r; imp = was !== P.st && P.st === 'ground' ? 0 : imp + D; const now = JN.map(k => { const q = r.gp[r.ix[k]]; return [q[0] - P.x, q[1] - P.y, q[2]]; });
    if (p1 && p2 && Math.hypot(P.x - p1.x, P.y - p1.y) < 1) JN.forEach((k, i) => { const d = Math.hypot(...[0, 1, 2].map(j => now[i][j] - 2 * p1.q[i][j] + p2.q[i][j])) * 100; if (d > LIM && imp > .04 && g.fade[3] < .98) { const key = `${was}>${P.st} x${(P.x - CH[c][1]).toFixed(1)}`; if (!ev[key] || ev[key][0] < d) ev[key] = [d, k, t]; } });
    if (process.env.TR && c === to) { const [a, z] = process.env.TR.split(',').map(Number); if (t > a && t < z) { const G = h.gait, F = s => G.f[s]; console.log(t.toFixed(3), 'x', (P.x - CH[c][1]).toFixed(2), 'mv', P.mv.toFixed(2), 'pan', P.panic.toFixed(2), 'L', now[4].map(v => v.toFixed(2)).join(' '), F('L').on ? 'on' : F('L').st ? 'step' : 'swing', 'R', now[5].map(v => v.toFixed(2)).join(' '), F('R').on ? 'on' : F('R').st ? 'step' : 'swing', 'ph', G.ph.toFixed(3), 'mode', G.mode, 'tk', F('L').tk?.toFixed(2), P.st, 'crawl', P.crawl || 0, 'slide', P.sliding || 0, 'cr', P.crouch ? 1 : 0, 'key', h.key || h.lastKey || ''); } }
    p2 = p1; p1 = { x: P.x, y: P.y, q: now }; was = P.st;
  }
  const L = Object.entries(ev).sort((x, y) => y[1][0] - x[1][0]); bad += L.length; console.log(`ch${c + 1}: ${n} frames, ${L.length} snaps` + (L.length ? ', worst ' + L[0][1][0].toFixed(0) + ' cm' : '')); if (v) for (const [k, e] of L.slice(0, 12)) console.log(`   ${k} ${e[1]} ${e[0].toFixed(0)}cm at ${e[2].toFixed(2)}s`);
}
console.log(bad ? bad + ' snaps' : 'motion clean'); process.exit(bad ? 1 : 0);
