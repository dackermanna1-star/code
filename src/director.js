// Keeps the place plausible for a while, then lets it slip, one thing at a time.
import { W } from './world/ctx.js'; import { STATES } from './sim/environment.js';
const E = () => W.env, keep = o => Object.assign(E().keep, o), tune = (o, d) => { keep(o); E().tune(o, d); };
export const BEATS = [ // [seconds after the previous beat, line, action(duration scale), natural duration]
  [0, 'Clear day', d => E().set('day', d), 1],
  [55, 'There is an ocean behind the dunes', d => tune({ sea: -27 }, d), 45],
  [70, 'The moon has come very close', d => tune({ dayMoon: 1 }, d), 50],
  [75, 'An island is hanging over the sand', d => tune({ island: 1 }, d), 40],
  [110, 'Golden hour', d => E().set('golden', d), 70],
  [100, 'The pool no longer ends', d => tune({ pool: 1 }, d), 40],
  [100, 'The sun has stopped setting', d => E().set('endless', d), 55],
  [150, 'Night', d => E().set('night', d), 80],
  [150, 'More moons than there should be', d => { E().set('impossible', d); }, 80],
  [90, 'The horizon is folding up around the house', d => tune({ curl: 1 }, d), 60],
  [130, 'Morning fog', d => { keep({ curl: 0, pool: 0, dayMoon: 0 }); E().set('fog', d); }, 80],
  [100, 'The sea is coming to the house', d => { keep({ sea: 2.2 }); E().set('day', Math.min(d, 60)); E().tune({ sea: 2.2 }, d); }, 110],
  [240, 'The sea is going back', d => tune({ sea: -27 }, d), 90],
  [105, 'A storm', d => E().set('storm', d), 60],
  [150, 'Soft rain', d => E().set('rain', d), 40],
  [70, 'Golden hour', d => E().set('golden', d), 60],
  [120, 'Clear day', d => { keep({ dayMoon: 1, pool: 0 }); E().set('day', d); }, 60],
];
export class Director {
  constructor(say) { this.say = say; this.i = 0; this.t = 0; this.auto = true; this.on = false; }
  begin() { this.on = true; }
  step(dt) { if (!this.on || !this.auto) return; this.t += dt; const n = (this.i + 1) % BEATS.length; if (this.t >= BEATS[n][0] || n === 0 && this.t > 120) this.go(n, 1); }
  go(i, k) { const b = BEATS[i]; this.i = i; this.t = 0; b[2](Math.max(1, b[3] * k)); this.say?.(b[1]); }
  next() { this.go((this.i + 1) % BEATS.length, .25); }
  nextName() { return BEATS[(this.i + 1) % BEATS.length][1].toLowerCase(); }
  // a choice made by hand holds the stage for a few minutes
  sky(k) { this.t = -150; E().set(k, 14); this.say?.(STATES[k].name); }
  set(o, d = 16) { this.t = -150; tune(o, d); }
}
