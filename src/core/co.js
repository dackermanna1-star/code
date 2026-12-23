// Cooperative scheduler for scripted scenes. Everything a scene awaits comes from here, runs on game time, and rejects when the night is reset.
import { Aborted } from './events.js';
export class Co {
  constructor() { this.t = 0; this.w = new Set(); }
  promise() { const e = {}; e.p = new Promise((res, rej) => { e.res = v => { if (this.w.delete(e)) res(v); }; e.rej = () => { if (this.w.delete(e)) rej(new Aborted()); }; }); e.p.catch(() => {}); this.w.add(e); return e; }
  wait(s) { const e = this.promise(); e.at = this.t + s; return e.p; }
  /** resolves true when fn() is truthy, or false after `timeout` seconds */
  until(fn, timeout = Infinity) { const e = this.promise(); e.fn = fn; e.end = this.t + timeout; return e.p; }
  /** adopt a foreign promise so that a reset still releases the awaiting scene */
  of(p) { const e = this.promise(); p.then(e.res, e.rej); return e.p; }
  /** run a scene in the background, swallowing only resets */
  run(fn) { return Promise.resolve().then(fn).catch(err => { if (!err?.aborted) console.error(err?.stack || err); }); }
  step(dt) { this.t += dt; for (const e of [...this.w]) { if (e.at !== undefined) { if (this.t >= e.at) e.res(); } else if (e.fn) { let v; try { v = e.fn(); } catch (x) { console.error(x); v = true; } if (v) e.res(v); else if (this.t >= e.end) e.res(false); } } }
  abort() { for (const e of [...this.w]) e.rej(); }
}
