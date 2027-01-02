// The forest you hear. Nothing here is a loop: beds are random overlapping stretches of long field recordings, and every
// bird, frog, cicada, drip and branch is a separate recording placed somewhere in the world and heard from where you stand.
import { creek, creekHalf, ground, gap } from './terrain.js';
import { clamp, lerp, smooth, TAU } from './util.js';
const R = Math.random, range = (a, b) => a + R() * (b - a), dB = d => Math.pow(10, d / 20), pick = a => a[Math.floor(R() * a.length)];
const bell = (h, a, b, c, d) => smooth(a, b, h) * (1 - smooth(c, d, h)), night = h => Math.max(smooth(18.1, 19, h), 1 - smooth(4.9, 5.9, h));
const BUDGET = 150e6;                                                    // bytes of decoded audio to keep around

/** Who lives here. when(h, e): how likely to be calling; n: most at once; far: distance; up: height; gap: pause between calls;
 *  db: level at 10 m; shy: falls silent when you come close. e: {rain, wet, water (0..1 near creek), moon, gust} */
const CAST = [
  { g: 'piha', when: (h, e) => bell(h, 5.9, 6.6, 16.5, 17.8) * (1 - e.rain), n: 2, far: [35, 110], up: [12, 20], gap: [7, 26], db: 2 },
  { g: 'toucan', when: (h, e) => Math.max(bell(h, 5.8, 6.3, 9, 10.5), bell(h, 14.5, 16, 17.6, 18.2)) * (1 - e.rain), n: 1, far: [45, 130], up: [22, 32], gap: [14, 50], db: 2 },
  { g: 'oropendola', when: (h, e) => bell(h, 5.8, 6.4, 16.8, 17.9) * (1 - e.rain * .8), n: 1, far: [25, 80], up: [18, 30], gap: [9, 34], db: -2 },
  { g: 'parrot', when: (h, e) => Math.max(bell(h, 5.7, 6.2, 8.5, 10), bell(h, 15.5, 16.5, 18, 18.5)) * (1 - e.rain * .7), n: 1, far: [40, 110], up: [20, 34], gap: [12, 45], db: 0 },
  { g: 'antbird', when: (h, e) => bell(h, 5.7, 6.2, 17, 18) * (1 - e.rain * .8), n: 2, far: [9, 38], up: [.5, 4], gap: [10, 40], db: -8, shy: 7 },
  { g: 'wren', when: (h, e) => bell(h, 5.6, 6.1, 10.5, 16) * (1 - e.rain * .7), n: 1, far: [10, 34], up: [.3, 2.5], gap: [12, 42], db: -8, shy: 7 },
  { g: 'songbird', when: (h, e) => bell(h, 5.5, 6.1, 17.4, 18.3) * (1 - e.rain * .8), n: 3, far: [12, 60], up: [6, 24], gap: [8, 38], db: -6 },
  { g: 'trogon', when: (h, e) => bell(h, 6, 7, 16, 17.5) * (1 - e.rain), n: 1, far: [25, 70], up: [9, 18], gap: [16, 60], db: -7 },
  { g: 'woodpecker', when: (h, e) => bell(h, 6.2, 7, 15.5, 17) * (1 - e.rain), n: 1, far: [30, 100], up: [10, 24], gap: [20, 80], db: -5 },
  { g: 'tinamou', when: (h, e) => Math.max(bell(h, 4.8, 5.2, 6.6, 8), bell(h, 16.6, 17.5, 19, 20.5)) * (1 - e.rain * .9), n: 2, far: [25, 95], up: [.2, .5], gap: [14, 48], db: -6, shy: 14 },
  { g: 'howler', when: (h, e) => Math.max(bell(h, 4.3, 4.9, 6.6, 8), .18 * bell(h, 15, 16, 17.8, 18.6), .25 * e.coming) * (1 - e.rain), n: 2, far: [150, 420], up: [22, 30], gap: [6, 34], db: 15, life: [60, 190] },
  { g: 'monkey', when: (h, e) => .6 * bell(h, 5.9, 6.6, 16.5, 17.8) * (1 - e.rain), n: 1, far: [25, 90], up: [14, 24], gap: [14, 70], db: -4 },
  { g: 'cicada', when: (h, e) => Math.max(.75 * bell(h, 9.5, 11, 15, 16.5), bell(h, 17.3, 17.8, 18.5, 19)) * (1 - e.rain * .95), n: 3, far: [9, 45], up: [5, 18], gap: [3, 22], db: -9, shy: 5 },
  { g: 'katydid', when: (h, e) => night(h) * (1 - e.rain * .8), n: 6, far: [3.5, 26], up: [.6, 7], gap: [.6, 5], db: -17, shy: 3.2, life: [40, 220] },
  { g: 'frog', when: (h, e) => Math.max(night(h), .5 * e.rain, .12) * (.35 + .65 * Math.max(e.wet, e.rain)) * (1 - .35 * smooth(.6, 1, e.rain)), n: 8, far: [4, 48], up: [.05, 2.2], gap: [.9, 7], db: -10, shy: 5, wet: 1, life: [50, 260] },
  { g: 'potoo', when: (h, e) => .55 * night(h) * (.3 + .7 * e.moon) * (1 - e.rain), n: 1, far: [35, 120], up: [14, 26], gap: [18, 70], db: -3 },
  { g: 'owl', when: (h, e) => .8 * night(h) * (1 - e.rain), n: 2, far: [25, 110], up: [9, 22], gap: [14, 60], db: -6 },
  { g: 'nightjar', when: (h, e) => Math.max(bell(h, 18, 18.6, 21, 23), bell(h, 3.5, 4.3, 5.4, 6)) * (1 - e.rain), n: 2, far: [14, 60], up: [.1, 3], gap: [3, 18], db: -8, shy: 8 },
];
/** Rare things. per: average seconds between them when when() is 1. */
const EVENTS = [
  { g: 'rustle', per: 34, when: h => .5 + .8 * night(h), far: [5, 17], up: [0, .3], db: -15 }, { g: 'crack', per: 150, when: (h, e) => .5 + 2.5 * e.gust, far: [18, 70], up: [2, 22], db: -4 }, { g: 'creak', per: 42, when: (h, e) => smooth(.28, .9, e.gust) * 1.6 + .08, far: [7, 30], up: [6, 18], db: -10 },
  { g: 'treefall', per: 1100, when: (h, e) => .4 + 2.4 * e.gust + e.rain, far: [90, 260], up: [6, 12], db: 12 }, { g: 'nightmammal', per: 190, when: night, far: [16, 60], up: [8, 20], db: -6 }, { g: 'bigcat', per: 720, when: (h, e) => night(h) * (1 - e.rain), far: [120, 300], up: [.5, 1], db: 9 }, { g: 'wing', per: 130, when: h => 1.1 - .6 * night(h), far: [5, 16], up: [3, 9], db: -12 },
  { g: 'macaw', per: 210, when: (h, e) => Math.max(bell(h, 5.9, 6.3, 9, 11), bell(h, 15, 16.2, 17.8, 18.3)) * (1 - e.rain), far: [50, 110], up: [30, 42], db: 4, fly: 1 },
];

/** Long stretches of one or more recordings, overlapped with equal-power fades so no seam or repeat is audible. */
class Bed {
  constructor(S, names, out, o = {}) { this.S = S; this.names = names; this.o = { seg: [15, 34], fade: 5, db: 0, ...o }; this.g = S.ctx.createGain(); this.g.gain.value = 0; this.g.connect(out); this.level = 0; this.end = 0; this.busy = false; this.last = -99; this.live = new Set(); }
  set(v) { const c = this.S.ctx.currentTime; if (v < .018) v = 0; if (Math.abs(v - this.level) > .002 * (1 + this.level * 6) || (!v && this.level)) { this.level = v; this.g.gain.setTargetAtTime(v, c, .45); } if (v && !this.busy && c > this.end - this.o.fade) this.next(); }
  async next() {
    this.busy = true; try { const S = this.S, n = pick(this.names.length > 1 ? this.names.filter(x => x !== this.was || R() < .25) : this.names), m = S.man.beds[n]; if (!m) return; const b = await S.clip(m.file, 32000), c = S.ctx, rate = range(.965, 1.035), F = this.o.fade; if (!this.level) return; this.was = n;
      const len = Math.min(range(...this.o.seg), b.duration * .8), max = b.duration - len - .05; let off = R() * max; for (let i = 0; i < 4 && Math.abs(off - this.last) < len * .5; i++) off = R() * max; this.last = off; const t = Math.max(c.currentTime + .03, this.end - F), first = this.end < c.currentTime, T = len / rate; const s = c.createBufferSource(), g = c.createGain(), eq = c.createBiquadFilter(); s.buffer = b; s.playbackRate.value = rate; eq.type = 'peaking'; eq.frequency.value = range(700, 5200); eq.Q.value = .5; eq.gain.value = range(-2.4, 2.4); const k = dB(-26 - (m.lufs ?? -26) + this.o.db), f = first ? Math.min(F, 2.2) : F;
      g.gain.setValueAtTime(0, 0); g.gain.setValueCurveAtTime(S.up.map(x => x * k), t, f); g.gain.setValueCurveAtTime(S.down.map(x => x * k), t + T - F, F - .02); s.connect(eq).connect(g).connect(this.g); s.start(t, off, len); s.onended = () => { g.disconnect(); this.live.delete(s); }; this.live.add(s); this.end = t + T;
    } catch (e) { this.end = this.S.ctx.currentTime + 20; } finally { this.busy = false; } }
}

export class Soundscape {
  constructor(base) { this.base = base; this.cache = new Map(); this.bytes = 0; this.ctx = null; this.vol = .9; this.callers = []; this.recent = {}; this.voices = 0; this.tick = 0; this.slow = 0; this.p = { x: 0, y: 1.7, z: 0 }; this.man = null; this.manP = fetch(base + 'manifest.json').then(r => r.ok ? r.json() : null).then(m => this.man = m).catch(() => null); this.hush = 0; this.tip = [0, 0, 0]; }

  async start() {
    if (this.ctx) { this.ctx.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C({ latencyHint: 'interactive' }); c.resume(); this.up = new Float32Array(48).map((_, i) => Math.sin(i / 47 * Math.PI / 2)); this.down = this.up.slice().reverse();
    this.master = c.createGain(); this.master.gain.value = 0; const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 9; lim.ratio.value = 9; lim.attack.value = .004; lim.release.value = .22; this.master.connect(lim).connect(c.destination); this.out = lim; this.master.gain.setTargetAtTime(this.vol ** 1.6, c.currentTime, 1.3);
    // air between the trunks: dense, dark, quickly dying reflections
    this.verb = c.createConvolver(); this.verb.buffer = this.impulse(); const vg = c.createGain(); vg.gain.value = .9; this.verb.connect(vg).connect(this.master); this.dry = c.createGain(); this.dry.connect(this.master);
    await this.manP; if (!this.man) return; const has = n => this.man.beds[n], B = (ns, az, o) => new Bed(this, ns.filter(has), this.around(az), o); this.spin = [];
    this.groups = Object.keys(this.man.shots); this.frogs = this.groups.filter(g => g.startsWith('frog'));
    this.beds = { day: B(['bed_day_1', 'bed_day_2'], .3), day2: B(['bed_day_2', 'bed_day_1'], 2), dawn: B(['bed_dawn'], 1.2), dusk: B(['bed_dusk'], .8), nA: B(['bed_night_1', 'bed_night_2', 'bed_night_3'], .2), nB: B(['bed_night_2', 'bed_night_3', 'bed_night_1'], 2.2), frogs: B(['bed_night_frogs'], 1.4) };
    const lp = (o) => { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 18000; f.Q.value = .2; f.connect(o); return f; }; this.rainLP = lp(this.around(.5)); this.windLP = lp(this.around(2.6)); const rb = (n, o) => new Bed(this, [n].filter(has), this.rainLP, o), wb = n => new Bed(this, [n].filter(has), this.windLP, { fade: 6 }); this.rb = { l: rb('bed_rain_light'), m: rb('bed_rain_medium'), h: rb('bed_rain_heavy'), g: rb('bed_rain_ground') }; this.wb = { l: wb('bed_wind_light'), s: wb('bed_wind_strong') };
    // the creek is three sources strung along its nearest bend
    this.brook = [-1, 0, 1].map(k => { const p = this.panner(), f = lp(p); p.connect(this.dry); return { k, p, f, s: new Bed(this, ['bed_stream'].filter(has), f, { seg: [12, 26] }), r: k ? null : new Bed(this, ['bed_river'].filter(has), f), w: k ? new Bed(this, ['bed_rain_water'].filter(has), f) : null }; });
    const fp = this.fireP = this.panner(); fp.connect(this.dry); this.fireF = lp(fp); this.fire = new Bed(this, ['bed_fire'].filter(has), this.fireF, { seg: [8, 20], fade: 2 });
    for (const g of ['step_leaf', 'step_mud', 'step_water', 'step_soil', 'step_twig', 'brush', 'flash_click', 'torch_ignite', 'drip_leaf']) for (const s of this.man.shots[g] || []) this.clip(s.file).catch(() => { });
    document.addEventListener('visibilitychange', () => { if (!this.held) document.hidden ? c.suspend() : c.resume(); }); this.ready = true;
  }
  setVolume(v) { this.vol = v; if (this.ctx) this.master.gain.setTargetAtTime(v ** 1.6, this.ctx.currentTime, .08); }
  pause(b) { const c = this.ctx; if (!c) return; this.held = b; clearTimeout(this.pt); if (b) { this.master.gain.setTargetAtTime(0, c.currentTime, .09); this.pt = setTimeout(() => c.suspend(), 500); } else { c.resume(); this.master.gain.cancelScheduledValues(c.currentTime); this.master.gain.setTargetAtTime(this.vol ** 1.6, c.currentTime, .5); } }

  impulse() { const c = this.ctx, sr = c.sampleRate, n = Math.floor(sr * 2.3), b = c.createBuffer(2, n, sr); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let y = 0, z = 0; for (let i = 0; i < n; i++) { const t = i / sr, a = .55 * Math.exp(-t * 7) + .05; y += ((R() * 2 - 1) - y) * a; z += (y - z) * .012; const e = Math.exp(-t * 3.1) * smooth(.004, .05, t) * (t < .14 && R() < .004 ? 5 : 1); d[i] = (y - z) * e; } let s = 0; for (let i = 0; i < n; i++) s += d[i] * d[i]; s = 1 / Math.sqrt(s); for (let i = 0; i < n; i++) d[i] *= s; } this.verbNorm = 1; return b; }
  panner() { const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0; p.refDistance = 1; p.maxDistance = 1e5; return p; }
  place(p, x, y, z, t) { if (p.positionX) { if (t) { p.positionX.setTargetAtTime(x, t, .06); p.positionY.setTargetAtTime(y, t, .06); p.positionZ.setTargetAtTime(z, t, .06); } else { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } } else p.setPosition(x, y, z); }
  /** A stereo bed pinned to compass directions: turn your head and the forest stays where it is. */
  around(az) { const c = this.ctx, i = c.createGain(), d = c.createGain(), s = c.createChannelSplitter(2); d.gain.value = .5; i.connect(d).connect(this.dry); i.connect(s); for (let k = 0; k < 2; k++) { const p = this.panner(), g = c.createGain(); g.gain.value = .95; s.connect(g, k); g.connect(p); p.connect(this.dry); (this.spin ||= []).push({ p, a: az + k * Math.PI * .86 }); } return i; }

  /** Decoded clip, fetched on first use, least recently used dropped. Beds decode at 32 kHz to spare memory. */
  clip(file, rate) {
    let e = this.cache.get(file); if (e) { e.t = performance.now(); return e.p; } e = { t: performance.now(), n: 0 }; this.cache.set(file, e);
    e.p = fetch(this.base + file).then(r => { if (!r.ok) throw Error(file + ' ' + r.status); return r.arrayBuffer(); }).then(a => { let d = this.ctx; if (rate) try { d = new OfflineAudioContext(2, 1, rate); } catch { } return new Promise((y, n) => { const q = d.decodeAudioData(a, y, n); q?.catch?.(() => { }); }); }).then(b => { e.b = b; e.n = b.length * b.numberOfChannels * 4; this.bytes += e.n; this.trim(); return b; }); e.p.catch(() => { setTimeout(() => this.cache.delete(file), 15000); }); return e.p;
  }
  trim() { if (this.bytes < BUDGET) return; const now = performance.now(), old = [...this.cache].filter(([, e]) => e.b && now - e.t > 20000).sort((a, b) => a[1].t - b[1].t); for (const [k, e] of old) { if (this.bytes < BUDGET * .85) break; this.cache.delete(k); this.bytes -= e.n; } }
  /** Next take from a group, never one of the last few heard. */
  take(g, own) { const a = own || this.man?.shots[g]; if (!a?.length) return null; const r = this.recent[g] ||= []; let s; for (let i = 0; i < 9; i++) { s = pick(a); if (!r.includes(s)) break; } r.push(s); if (r.length > Math.min(5, a.length >> 1)) r.shift(); return s; }

  /** Plays one recording at a place. Distance darkens it, leaves absorb the top end, and the forest answers. */
  async shot(s, pos, o = {}) {
    if (!s || !this.ready || this.voices > 46 || this.held) return 0; const t0 = this.ctx.currentTime, known = this.cache.get(s.file)?.b; const b = known || await this.clip(s.file).catch(() => null); if (!b || (!known && this.ctx.currentTime - t0 > (o.late ?? 3))) return 0; const c = this.ctx, src = c.createBufferSource(), g = c.createGain(); src.buffer = b; const rate = (o.rate || 1) * range(1 - (o.vary ?? .02), 1 + (o.vary ?? .02)); src.playbackRate.value = rate; let v = (s.gain ?? 1) * dB(o.db || 0), n = src, d = 0; const t = Math.max(c.currentTime, o.at || 0);
    if (pos) { d = Math.hypot(pos.x - this.p.x, pos.y - this.p.y, pos.z - this.p.z); v *= o.flat ? 1 : 10 / Math.max(d, 1.2); const cut = Math.min(19000, o.cut || 19000) * Math.exp(-d / (o.air || 95)); if (cut < 15000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(260, cut); f.Q.value = .1; n.connect(f); n = f; } } else if (o.cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.cut; n.connect(f); n = f; }
    g.gain.value = v; n.connect(g); let out = g; if (pos) { let p; if (d < 70 || o.fly) p = this.panner(); else { p = c.createPanner(); p.panningModel = 'equalpower'; p.rolloffFactor = 0; p.distanceModel = 'linear'; } this.place(p, pos.x, pos.y, pos.z); if (o.fly && p.positionX) { const T = b.duration / rate; p.positionX.setValueAtTime(pos.x, t); p.positionX.linearRampToValueAtTime(pos.x + o.fly[0] * T, t + T); p.positionZ.setValueAtTime(pos.z, t); p.positionZ.linearRampToValueAtTime(pos.z + o.fly[1] * T, t + T); } g.connect(p); p.connect(this.dry); out = p; } else { const p = c.createStereoPanner?.(); if (p) { p.pan.value = o.pan || 0; g.connect(p); p.connect(this.dry); out = p; } else g.connect(this.dry); }
    const w = o.verb ?? clamp(.10 + d / 70, .08, 1.15); if (w > .03) { const r = c.createGain(); r.gain.value = w; g.connect(r).connect(this.verb); } this.voices++; src.onended = () => { this.voices--; g.disconnect(); out.disconnect(); }; src.start(t); return b.duration / rate;
  }

  // ------------------------------------------------------------------------------------------------ the walker
  lamp(now, was) { if (!this.ready) return; if (was === 'torch' && now !== 'torch') this.shot(this.take('torch_out'), null, { db: -9, verb: .12 }); if (was === 'flashlight' || now === 'flashlight') this.shot(this.take('flash_click'), null, { db: -15, pan: .25, verb: .03, vary: .04 }); if (now === 'torch') this.shot(this.take('torch_ignite'), null, { db: -7, pan: .3, verb: .14 }); }
  step(s, atm) {
    if (!this.ready) return; const v = clamp(s.v / 3.3), run = smooth(1.9, 3, s.v), soft = s.v < .9 ? -7 : 0, pan = s.side * .13, wet = atm.wet, db = -15 + 7 * v + soft + 4 * (s.force - 1), o = (x, e = {}) => ({ db: db + x, pan, verb: .06, vary: .07, ...e });
    if (s.surface === 'water') { this.shot(this.take('step_water'), null, o(2 + 3 * clamp(s.depth * 2), { rate: lerp(1.08, .9, clamp(s.depth * 1.6)) })); if (s.depth < .18) this.shot(this.take('step_mud'), null, o(-8)); }
    else if (s.surface === 'mud') { this.shot(this.take('step_mud'), null, o(4 + 3 * wet)); if (R() < .35) this.shot(this.take('step_soil'), null, o(-5)); }
    else if (s.surface === 'soil') { this.shot(this.take('step_soil'), null, o(0)); this.shot(this.take(wet > .6 ? 'step_mud' : 'step_leaf'), null, o(-9)); }
    else { this.shot(this.take('step_leaf'), null, o(0, { cut: lerp(17000, 5200, smooth(.35, .95, wet)) })); if (wet > .55) this.shot(this.take('step_soil'), null, o(-6)); if (R() < .11 + .08 * run) this.shot(this.take('step_twig'), null, o(-3 - 6 * R(), { at: this.ctx.currentTime + R() * .09 })); }
    const n = this.leaves(s.x, s.z); if (n > 0 && R() < .35 + .25 * n) this.shot(this.take('brush'), null, { db: -21 + 6 * v + 2 * Math.min(n, 3) + soft, pan: range(-.7, .7), verb: .05, vary: .12, at: this.ctx.currentTime + R() * .12 }); if (run > .4 && R() < .5) this.shot(this.take('cloth'), null, { db: -24, pan: -pan * 2, verb: 0, vary: .1 });
    if (R() < .006 + .02 * run) { const a = R() * TAU, d = range(4, 9), q = { x: s.x + Math.cos(a) * d, y: s.y + .2, z: s.z + Math.sin(a) * d }; this.shot(this.take('rustle'), q, { db: -13 }); if (R() < .35) this.shot(this.take('wing'), { ...q, y: q.y + 2 }, { db: -11, at: this.ctx.currentTime + .25, fly: [Math.cos(a) * 4, Math.sin(a) * 4] }); this.hush = 1; }
  }
  /** How many plants the legs and shoulders are pushing through right now. */
  leaves(x, z) { const G = this.game; if (!G) return 0; const c = G.chunks.get(Math.floor(x / 16) + ',' + Math.floor(z / 16)); if (!c?.inst) return 0; let n = 0; for (const [id, a] of c.inst) { const s = G.species.list[id]; if (!s.near || s.h < .35 || s.h > 5) continue; for (let i = 0; i < a.length; i += 8) { const dx = a[i] - x, dz = a[i + 2] - z, r = Math.min(1.1, s.r * a[i + 3] * .55) + .25; if (dx * dx + dz * dz < r * r) n++; } } return n; }

  // ------------------------------------------------------------------------------------------------ the sky
  thunder(km, az) { if (!this.ready) return; const g = km < 1.1 ? 'thunder_close' : km < 3 ? 'thunder_mid' : 'thunder_far', s = this.take(g) || this.take('thunder_far'); if (!s) return; this.clip(s.file).catch(() => { }); const at = this.ctx.currentTime + km / .343, r = Math.min(90, 25 + km * 12); setTimeout(() => this.shot(s, { x: this.p.x + Math.cos(az) * r, y: this.p.y + r * .5, z: this.p.z + Math.sin(az) * r }, { flat: 1, db: clamp(3 - km * 2.3, -15, 3), at, air: 1e6, cut: km < 1 ? 19000 : 15000 / km, verb: .8, vary: .08 }), Math.max(0, km / .343 - .4) * 1000); }

  // ------------------------------------------------------------------------------------------------ every frame
  update(dt, game, env) {
    this.game = game; if (!this.ready || this.held) return; const c = this.ctx, v = game.player.view, P = this.p, L = c.listener; P.x = v.pos.x; P.y = v.pos.y; P.z = v.pos.z; const cp = Math.cos(v.pitch), fx = -Math.sin(v.yaw) * cp, fy = Math.sin(v.pitch), fz = -Math.cos(v.yaw) * cp; if (L.positionX) { L.positionX.value = P.x; L.positionY.value = P.y; L.positionZ.value = P.z; L.forwardX.value = fx; L.forwardY.value = fy; L.forwardZ.value = fz; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; } else { L.setPosition(P.x, P.y, P.z); L.setOrientation(fx, fy, fz, 0, 1, 0); }
    for (const s of this.spin) this.place(s.p, P.x + Math.cos(s.a) * 9, P.y + 1.5, P.z + Math.sin(s.a) * 9); const tp = game.lamps.tip, burn = game.lamps.burn; if (burn > .01) { const q = Math.min(6, Math.hypot(tp.x - this.tip[0], tp.y - this.tip[1], tp.z - this.tip[2]) / Math.max(dt, .004)); this.whip = lerp(this.whip || 0, q, 1 - Math.exp(-dt * 9)); this.tip = [tp.x, tp.y, tp.z]; this.place(this.fireP, tp.x, tp.y, tp.z); }
    this.hush *= Math.exp(-dt / 7); this.drips(dt, env, game); if ((this.tick -= dt) > 0) return; this.tick = .2; this.mix(game, env); this.life(game);
  }
  mix(game, env) {
    const a = game.atm, h = a.hour, c = this.ctx, r = a.cur.rain, w = a.gust, N = night(h), t = a.time, B = this.beds, wob = (f, p) => .78 + .22 * Math.sin(t * f + p), op = gap(this.p.x, this.p.z), calm = 1 - .8 * smooth(.12, .9, r), hs = 1 - .35 * this.hush;
    const E = this.e = { rain: smooth(.03, .6, r), wet: a.wet, moon: env.moon, gust: w, coming: a.kind.match(/rain|storm|down/) && r < .05 ? 1 : 0 }; const day = bell(h, 5.7, 7, 17, 18.4);
    B.day.set(day * calm * wob(.021, 0) * 1.25); B.day2.set(day * calm * wob(.013, 2) * .6); B.dawn.set(bell(h, 4.7, 5.5, 7, 8.6) * calm * 1.15); B.dusk.set(bell(h, 16.9, 17.8, 19, 20.2) * calm * 1.9); B.nA.set(N * calm * hs * wob(.017, 1) * 2.3); B.nB.set(N * calm * hs * wob(.011, 4) * 1.8); B.frogs.set(Math.max(N, .15 * r) * (.25 + .75 * Math.max(a.wet * .9, r)) * (1 - .45 * smooth(.5, 1, r)) * hs * wob(.019, 3) * 1.6);
    // rain is heard coming through the canopy before the first drop lands
    const lead = E.coming ? .30 * smooth(.45, .95, a.cur.cloud) : 0, rr = Math.max(r, lead * .5); this.rainLP.frequency.setTargetAtTime(lerp(900, 18000, smooth(.01, .16, r)), c.currentTime, 1.2); const Q = this.rb; Q.l.set(bell(rr, .0, .10, .35, .7) * .62); Q.m.set(bell(rr, .14, .40, .7, .98) * 1.5); Q.h.set(smooth(.45, .95, r) * 3.1); Q.g.set(smooth(.05, .7, r) * (.35 + .65 * op) * 1.2); this.wb.l.set(.10 + .85 * smooth(.1, .7, w)); this.wb.s.set(smooth(.42, 1.1, w) * 1.7); this.windLP.frequency.setTargetAtTime(2600 + 12000 * smooth(.1, .8, w), c.currentTime, .8);
    // nearest bend of the creek
    let x = this.p.x, z = this.p.z, k = null; for (let i = 0; i < 3; i++) { k = creek(x, z); const A = [x + k.tz * k.d, z - k.tx * k.d], C = [x - k.tz * k.d, z + k.tx * k.d]; const q = Math.abs(creek(...A).d) < Math.abs(creek(...C).d) ? A : C; x = q[0]; z = q[1]; } const cd = Math.hypot(x - this.p.x, z - this.p.z), D = Math.max(0, cd - creekHalf(x, z) * .7); this.water = smooth(45, 6, cd); this.bend = [x, z, k]; for (const b of this.brook) { const bx = x + k.tx * b.k * (5 + D * .35), bz = z + k.tz * b.k * (5 + D * .35), j = Math.hypot(bx - this.p.x, bz - this.p.z); this.place(b.p, bx, 0, bz, c.currentTime); b.f.frequency.setTargetAtTime(700 + 15000 * Math.exp(-j / 17), c.currentTime, .3); const g = 1 / (1 + Math.pow(D / 3.2, 1.35)); b.s.set(g * (b.k ? .62 : .85) * (1 + .35 * a.puddle)); b.r?.set(.55 / (1 + Math.pow(D / 15, 1.6))); b.w?.set(smooth(.04, .7, r) * 1.3 / (1 + D / 5)); }
    const bu = game.lamps.burn; this.fire.set(bu * (.55 + .25 * w + .10 * (this.whip || 0))); this.fireF.frequency.setTargetAtTime(9000 + 1500 * (this.whip || 0), c.currentTime, .1);
  }
  /** Residents come and go; each keeps its own perch, pitch and rhythm, so you can walk towards it. */
  life(game) {
    const h = game.atm.hour, c = this.ctx.currentTime, e = this.e, sp = game.player.speed, px = this.p.x, pz = this.p.z; e.water = this.water;
    if ((this.slow -= .2) <= 0) { this.slow = 1.1; for (const s of CAST) { const gs = s.g === 'frog' ? this.frogs.filter(f => /allobates|adenomera/.test(f) ? night(h) < .5 || /adeno/.test(f) : night(h) > .3 || e.rain > .4) : this.man.shots[s.g] ? [s.g] : []; if (!gs.length) continue; const on = this.callers.filter(k => k.s === s), want = clamp(s.when(h, e)) * s.n * (s.wet ? .55 + .6 * e.water : 1); if (on.length < want && R() < .5 * (want - on.length) + .08) this.arrive(s, pick(gs), c); else if (on.length > want + 1) on[0].die = c; } }
    for (let i = this.callers.length - 1; i >= 0; i--) { const k = this.callers[i], d = Math.hypot(k.x - px, k.z - pz); if (c > k.die || d > k.s.far[1] * 1.5 + 20) { this.callers.splice(i, 1); continue; } if (k.who) { if (!k.who.fin || k.who.st === 'fly' || k.who.st === 'gone') { k.die = c; continue; } k.x = k.who.p[0]; k.y = k.who.p[1] + .15; k.z = k.who.p[2]; } if (!k.who && k.s.shy && d < k.s.shy && sp > .45) { k.t = Math.max(k.t, c + range(5, 15)); continue; } if (c < k.t || k.b) continue; k.b = 1; const s = this.take(k.g, k.own); if (!s) { k.b = 0; k.t = c + 9; continue; } this.shot(s, k, { db: k.db, rate: k.rate, vary: .012, air: k.s.far[1] > 140 ? 170 : 95 }).then(T => { k.b = 0; if (k.who && T) k.who.call = T; const bout = k.left-- > 0; if (!bout) k.left = Math.floor(R() * 5); k.t = this.ctx.currentTime + T + range(...k.s.gap) * (bout ? .45 : 1.5) * (T ? 1 : .5); }); }
    for (const v of EVENTS) { if (!this.man.shots[v.g] || R() > .2 / v.per * v.when(h, e)) continue; const a = R() * TAU, d = range(...v.far), x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d; const b = a + Math.PI / 2 * (R() < .5 ? 1 : -1); this.shot(this.take(v.g), { x, y: ground(x, z, {}).h + range(...v.up), z }, { db: v.db, late: 8, air: d > 110 ? 170 : 95, fly: v.fly ? [Math.cos(b) * 11, Math.sin(b) * 11] : null }); }
    // something small and winged finds a warm ear
    if (this.man.shots.buzz && sp < .3 && e.rain < .2 && R() < .2 / 26 * (.25 + night(h))) { const a = R() * TAU, q = range(.16, .5); this.shot(this.take('buzz'), { x: px + Math.cos(a) * q, y: this.p.y + range(-.05, .1), z: pz + Math.sin(a) * q }, { flat: 1, db: -19, verb: 0, vary: .1, fly: [-Math.cos(a) * q * .5, -Math.sin(a) * q * .5] }); }
  }
  arrive(s, g, c) {
    let best = null; for (let i = 0; i < (s.wet ? 7 : 2); i++) { const a = R() * TAU, d = lerp(s.far[0], s.far[1], Math.pow(R(), .8)), x = this.p.x + Math.cos(a) * d, z = this.p.z + Math.sin(a) * d, q = ground(x, z, {}), k = s.wet ? q.creek + range(0, 12) : 0; if (!best || k < best.k) best = { x, z, h: Math.max(0, q.h), k }; } const seen = R() < .8 ? this.game?.zoo?.singer(s.g) : null; if (seen) { const q = seen.p; best = { x: q[0], z: q[2], h: 0, y: q[1] + .15 }; } const all = this.man.shots[g], own = all.length > 2 && R() < .7 ? all.slice().sort(() => R() - .5).slice(0, 2) : all;
    this.callers.push({ s, g, own, who: seen, x: best.x, y: best.y ?? best.h + range(...s.up), z: best.z, rate: range(.95, 1.05), db: s.db + range(-3, 2), t: c + range(.3, s.gap[1] * .6), die: c + range(...(s.life || [70, 280])), left: Math.floor(R() * 5), b: 0 });
  }
  /** Single drops: pattering close by in rain, and the canopy letting go of its water long afterwards. */
  drips(dt, env, game) { const r = this.e?.rain || 0, d = env.drip; let n = dt * (d * 5.5 + r * 7); while (n > 0 && R() < n) { n -= 1; const a = R() * TAU, q = Math.pow(R(), .7) * 6 + .7, x = this.p.x + Math.cos(a) * q, z = this.p.z + Math.sin(a) * q, g = ground(x, z, {}), wet = g.h < 0 || g.hollow > .72 && game.atm.puddle > .35; this.shot(this.take(wet ? 'drip_water' : 'drip_leaf'), { x, y: wet ? Math.max(0, g.h) : g.h + R() * 2.2, z }, { db: range(-36, -24), vary: .16, verb: .08 }); } }
}
