// node tools/sim.mjs [runs]            endings by temperament
// node tools/sim.mjs show kind 3       print one night as a transcript
import { run, PLAYERS } from './simlib.mjs';
const [a, b, c] = process.argv.slice(2);
if (a === 'show') { const r = run(b || 'kind', +(c || 1), { verbose: true }); console.log('\nENDING', r.end, `${(r.t / 60).toFixed(1)} min`, 'beats:', r.beats.join(' '), 'insight', r.state.insight, 'bond', r.state.bond, 'tension', r.state.tension); }
else {
  const n = +(a || 40), all = {};
  for (const k of Object.keys(PLAYERS)) {
    const ends = {}; let time = 0, idle = 0, where = '', inn = 0, idd = 0, ten = 0;
    for (let i = 0; i < n; i++) { const r = run(k, i * 7 + 1); ends[r.end] = (ends[r.end] || 0) + 1; all[r.end] = (all[r.end] || 0) + 1; time += r.t; inn += r.state.insight.nell; idd += r.state.insight.dez; ten += r.state.tension; if (r.longest > idle) { idle = r.longest; where = r.stallAt; } }
    console.log(k.padEnd(9), `${(time / n / 60).toFixed(1)}min`.padEnd(8), `idle<=${idle.toFixed(1)}s(${where})`.padEnd(24), `n${(inn / n).toFixed(1)} d${(idd / n).toFixed(1)} t${(ten / n).toFixed(0)}`.padEnd(18), JSON.stringify(ends));
  }
  console.log('all', JSON.stringify(all));
}
