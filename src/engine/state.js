// Everything the drama remembers.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export class DramaState {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.t = 0;
    this.bond = { nell: 0, dez: 0 };       // -6..6, how each feels about the player
    this.tension = 14;                     // 0..100
    this.know = { letters: 0, sale: 0, tape: 0 }; // 0 hidden, 1 hinted, 2 player knows, 3 out in the open
    this.hints = { letters: 0, sale: 0, tape: 0 };
    this.insight = { nell: 0, dez: 0 };    // how much each has faced up to
    this.flags = new Set();
    this.onAir = false;
    this.absent = new Set();
    this.strikes = 0;
    this.reason = null;                    // why the player says they left
    this.sided = [];                       // who they backed, in order
    this.memory = [];                      // everything the player said
    this.depth = {};                       // how far each side-topic has gone
    this.usedAlts = {};
    this.log = [];                         // the transcript
    this.clock = 22;                       // minutes past midnight
    this.airtime = [];                     // things the player broadcast
  }
  test(cond) {
    if (!cond) return true;
    return cond.split('&').every(raw => {
      let c = raw.trim(), neg = false;
      if (c[0] === '!') { neg = true; c = c.slice(1); }
      const m = /^([\w.]+)\s*(>=|<=|>|<|=)\s*(-?\d+)$/.exec(c);
      let v;
      if (m) {
        const x = this.value(m[1]), y = +m[3];
        v = { '>': x > y, '<': x < y, '>=': x >= y, '<=': x <= y, '=': x === y }[m[2]];
      } else if (c.startsWith('knows.')) v = this.know[c.slice(6)] >= 2;
      else if (c.startsWith('out.')) v = this.know[c.slice(4)] >= 3;
      else v = this.flags.has(c);
      return neg ? !v : v;
    });
  }
  value(k) { return { bn: this.bond.nell, bd: this.bond.dez, ten: this.tension, in: this.insight.nell, id: this.insight.dez }[k] ?? 0; }
  // State-changing directives from the script. Returns true if handled here.
  apply(verb, args) {
    const both = (o, who, n, lo, hi) => { for (const w of who === 'both' ? ['nell', 'dez'] : [who]) o[w] = clamp(o[w] + n, lo, hi); };
    switch (verb) {
      case 'tension': this.tension = clamp(this.tension + +args[0], 0, 100); return true;
      case 'bond': both(this.bond, args[0], +args[1], -6, 6); return true;
      case 'insight': both(this.insight, args[0], +args[1], 0, 20); return true;
      case 'side': {
        const o = args[0] === 'nell' ? 'dez' : 'nell', n = +args[1];
        both(this.bond, args[0], n, -6, 6); both(this.bond, o, -n / 2, -6, 6); this.sided.push(args[0]); return true;
      }
      case 'hint': this.hints[args[0]]++; this.know[args[0]] = Math.max(this.know[args[0]], 1); return true;
      case 'know': this.know[args[0]] = Math.max(this.know[args[0]], 2); return true;
      case 'out': this.know[args[0]] = 3; return true;
      case 'set': this.flags.add(args[0]); return true;
    }
    return false;
  }
  pick(alts, key) {
    if (alts.length === 1) return alts[0];
    const used = (this.usedAlts[key] ||= []);
    if (used.length >= alts.length) used.length = 0;
    const free = alts.map((_, i) => i).filter(i => !used.includes(i));
    const i = free[Math.floor(this.rng() * free.length)];
    used.push(i); return alts[i];
  }
}
