// How often does anyone fall over just by walking and dodging? node ... tests/wander.probe.ts <part> <of> [runs] [trace]
import { Match } from '../src/sim/match.ts'; import { emptyPad, type Pad } from '../src/sim/fighter.ts'; import { Rng, qrot } from '../src/core/math.ts';
const part = +process.argv[2], of = +process.argv[3], runs = +(process.argv[4] ?? 48), trace = process.argv[5] === 'trace'; let falls = 0, n = 0; const by: Record<string, number> = {};
for (let r = 0; r < runs; r++) if (r % of === part) {
  const m = new Match({ a: r % 4, b: (r + 1 + (r >> 2) % 3) % 4, arena: 'cistern', practice: true, seed: r }), R = [new Rng(r * 7 + 1), new Rng(r * 11 + 5)], mv = [{ f: 0, l: 0, t: 0 }, { f: 0, l: 0, t: 0 }], last = ['', '']; const log: string[] = [];
  for (let i = 0; i < 12 * 120; i++) {
    const pads = m.f.map((f, k): Pad => { const p = emptyPad(), v = mv[k], q = R[k]; if ((v.t -= 1 / 120) < 0) { v.t = q.range(.15, .8); v.f = q.pick([-1, 0, 1, 1]); v.l = q.pick([-1, 0, 0, 1]); if (q.chance(.35)) p.press.push('dodge'); } p.fwd = v.f; p.lat = v.l; return p; }) as [Pad, Pad]; m.step(pads);
    for (const k of [0, 1]) { const f = m.f[k]; if (f.dodge) last[k] = f.dodge.type + ' ' + (i / 120).toFixed(2); }
    if (trace && i % 3 === 0) log.push(m.f.map(f => `[${f.dodge?.type ?? '-'} gap ${f.gap.toFixed(2)} hips ${(f.b[0].p[1] / f.k).toFixed(2)} up ${qrot(f.b[0].q, [0, 1, 0])[1].toFixed(2)}/${qrot(f.b[2].q, [0, 1, 0])[1].toFixed(2)} bal ${f.bal.toFixed(2)} stg ${f.stagger.toFixed(2)} v ${f.vc[0].toFixed(1)},${f.vc[2].toFixed(1)} L ${f.feet[0].planted ? 'P' : '-'}${f.feet[0].grounded ? 'G' : '-'}${f.b[13].p[1].toFixed(2)} R ${f.feet[1].planted ? 'P' : '-'}${f.feet[1].grounded ? 'G' : '-'}${f.b[16].p[1].toFixed(2)}]`).join(' '));
    const d = m.f.findIndex(f => f.mode !== 'stand'); if (d >= 0) { falls++; const k = `last ${last[d].split(' ')[0] || 'none'}`; by[k] = (by[k] ?? 0) + 1; console.log(`FALL run ${r} fighter ${m.f[d].build.name} at ${(i / 120).toFixed(2)} s, gap ${m.f[d].gap.toFixed(2)}, last dodge ${last[d] || 'none'}`); if (trace) console.log(log.slice(-14).join('\n')); break; }
  } n++;
}
console.log(`${falls} falls in ${n} runs of 12 s`);
