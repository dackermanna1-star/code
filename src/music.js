// The score. Recorded pieces (assets/mus, see CREDITS.md), one at a time, chosen by where she is and what is after her.
// It is not there all the time: a chapter says where a piece begins and where it stops, and what hunts her has its own. In the silences the world is all there is.
import { sat, damp } from './math.js';
// chapter: [from this x on, what (0: nothing), how loud]; `fly` starts when her feet leave the ground
const SCORE = [
  [[-99, 'dream', .95], [3, 0], [17, 'baths', .75], [106, 0], [139, 'baths', .6]],
  [[-9, 0], [13, 'estate', .85], [84, 0], [91, 'dread', .55], [122, 0], [146, 'dread', .5], [214, 0]],
  [[-9, 0], [9, 'block', .9], [57, 0], [66, 'block', .8], [92, 'dread', .6], [134, 'block', .5]],
  [[-9, 0], [12, 'queue', .85], [122, 0], [143, 'queue', .7]],
  [[-9, 0], [9, 'overpass', .85], [112, 0], [122, 'dread', .75], [252, 0]],
  [[-9, 0], [10, 'cistern', .9], [170, 0]],
  [[-9, 0], [14, 'lost', .85], [143, 0], [166, 'lost', .7]],
  [[-9, 0], [6, 'station', .85], [92, 0], [268, 'line', .6]],
  [[-9, 'line', .8], [170, 0]],
  [[-9, 0], [16, 'verge', .8], [130, 0], [150, 'verge', .7], [200, 0]],
  [[-9, 0], [6, 'forest', .85], [204, 0]],
  [[-9, 0], [16, 'camp', .75], [150, 0]],
  [[-9, 0], [22, 'hollow', .8], [82, 'dread', .6], [104, 'hollow', .8], [178, 0]],
  [[-9, 0], [78, 'hole', .95]],
  [[-9, 0], [12, 'climb', .85], [152, 0]],
  [[-9, 0], [16, 'cordon', .85], [222, 0]],
  [[-9, 0], [10, 'city', .95]],
  [[-9, 0], [4, 'home', .85], ['fly', 'flight', 2.4]],
], HUNT = { 1: 'run_dog', 2: 'run_thing', 3: 'run_crowd', 4: 'run_thing', 7: 'run_long', 12: 'dread' }, BED = .28, RUN = .44; // hardly there: one should miss it when it stops, not notice it
export class Music {
  constructor(a) { this.a = a; this.buf = {}; this.raw = {}; this.wait = {}; this.used = {}; this.pos = {}; this.v = []; this.now = 0; this.i = 0; this.ch = -1; this.h = 0; this.calm = 9; this.rest = 0; this.t = 0; this.level = 1; this.mute = 0; }
  async load(base) { try { this.base = base; this.meta = await (await fetch(base + 'index.json')).json(); } catch { this.meta = {}; } }
  start(C, out) { this.C = C; this.lp = C.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 19000; this.lp.Q.value = .3; this.bus = C.createGain(); this.lp.connect(this.bus); this.bus.connect(out); }
  // one file is some two minutes; unpacked it is forty megabytes, so only what is played or comes next is kept
  grab(n) { return this.wait[n] ||= fetch(this.base + n + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => { this.raw[n] = b; }).catch(() => { setTimeout(() => { delete this.wait[n]; }, 5000); }); }
  need(n) { if (!n || !this.meta || !this.meta[n]) return null; this.used[n] = this.t; if (this.buf[n]) return this.buf[n]; if (!this.raw[n]) { this.grab(n); return null; } if (!(this.busy ||= {})[n]) this.busy[n] = this.C.decodeAudioData(this.raw[n].slice(0)).then(b => { this.buf[n] = b; }).catch(() => { delete this.raw[n]; delete this.wait[n]; }).then(() => { delete this.busy[n]; }); return null; }
  // for the tools, whose clock runs faster than any download: everything a chapter can ask for, at hand and kept
  async ready(c) { this.keep = 1; for (const n of new Set([...(SCORE[c] || []).map(e => e[1]), HUNT[c]].filter(n => n && this.meta[n]))) { await this.grab(n); this.need(n); await this.busy?.[n]; } }
  voice(n, v, fade, off = 0) { const C = this.C, b = this.need(n); if (!b) return null; const s = C.createBufferSource(), g = C.createGain(), t = C.currentTime; s.buffer = b; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + fade); s.connect(g); g.connect(this.lp); s.start(t, off); const q = { n, s, g, t0: t - off, v, d: this.meta[n].d, xf: this.meta[n].xf, out: 0 }; s.onended = () => { g.disconnect(); this.v = this.v.filter(x => x !== q); }; this.v.push(q); return q; }
  drop(q, fade) { if (!q || q.out) return; const t = this.C.currentTime, at = t - q.t0; q.out = 1; this.pos[q.n] = q.n[0] === 'r' ? 0 : at < q.d - 20 ? at : 0; q.g.gain.cancelScheduledValues(t); q.g.gain.setValueAtTime(Math.max(q.g.gain.value, 1e-4), t); q.g.gain.setTargetAtTime(0, t, fade / 3.2); q.s.stop(t + fade * 1.6); }
  // what the place asks for. She may step back a little without the music changing its mind
  place(S) { const l = SCORE[S.ch]; if (!l) return [0, 0, 0]; if (S.ch !== this.ch) { this.ch = S.ch; this.i = 0; this.flew = 0; } if (S.st === 'fly') this.flew = 1; const on = (e, k) => e[0] === 'fly' ? this.flew : S.x >= e[0] - k; while (this.i < l.length - 1 && on(l[this.i + 1], 0)) this.i++; while (this.i > 0 && !on(l[this.i], 7)) this.i--; return l[this.i]; }
  update(dt, S, L) { // S: { ch, x, st, hunt, dead }
    if (!this.C || !this.meta || !S) return; this.t += dt; const e = this.place(S), l = SCORE[S.ch] || [], run = HUNT[S.ch] || 'run_dog'; this.h = S.hunt && !S.dead ? this.h + dt : 0; this.calm = this.h > .30 ? 0 : this.calm + dt; const chase = this.calm < 1.5 && !S.dead;
    // fetched before it is wanted: the next piece of this chapter, the first of the next, and what may hunt her here
    if ((this.ft = (this.ft || 0) - dt) < 0) { this.ft = 1; const nx = l.slice(this.i + 1).find(q => q[1]) || (SCORE[S.ch + 1] || []).find(q => q[1]); if (nx && this.meta[nx[1]]) { this.grab(nx[1]); if (typeof nx[0] === 'number' && l.includes(nx) && nx[0] - S.x < 22 || nx[0] === 'fly') this.need(nx[1]); } if (HUNT[S.ch]) this.need(run); if (e[1]) this.need(e[1]); if (!this.keep) for (const k in this.buf) if (this.t - (this.used[k] || 0) > 12 && !this.v.some(q => q.n === k)) delete this.buf[k]; }
    const cur = this.v.find(q => !q.out), want = S.dead ? 0 : chase ? run : e[1], v = chase ? RUN : BED * (e[2] || 0);
    if (S.dead) this.rest = 1.2; else this.rest = Math.max(0, this.rest - dt);
    if (cur && cur.n !== want) { this.drop(cur, S.dead ? 1.1 : want && want[0] === 'r' ? .7 : cur.n[0] === 'r' ? 3.4 : want ? 5 : 6); if (cur.n[0] === 'r') this.rest = 3.2; }
    else if (!cur && want && (this.rest <= 0 || chase)) this.voice(want, v, chase ? .12 : this.pos[want] ? 5 : 2.5, this.pos[want] || 0);
    else if (cur) { const at = this.C.currentTime - cur.t0; if (at > cur.d - cur.xf) { cur.out = 1; this.pos[cur.n] = 0; this.voice(want, v, .05); } }
    const f = L && L.under ? 420 : S.dead ? 500 : 19000; if (this.f !== f) { this.f = f; this.lp.frequency.setTargetAtTime(f, this.C.currentTime, f < 1000 ? .12 : .4); } this.dk = damp(this.dk ?? 0, sat(this.a.duck || 0), 4, dt); const b = this.mute ? 0 : this.level * (1 - .30 * this.dk); if (Math.abs((this.bv ?? -1) - b) > .004) { this.bv = b; this.bus.gain.setTargetAtTime(b, this.C.currentTime, .08); }
  }
  stats() { return this.v.map(q => q.n + (q.out ? ' out' : '')).join(', '); }
}
