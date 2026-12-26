// Sound. Whatever is meant to be a thing is a recording; only the rooms and the one low note are computed.
// Two buses: `fx` for what somebody does, `bed` for the air around her (that one goes quiet for silence and after a scare).
// Everything is told by distance, walls, the room she is in, the weather and the state she is in.
import { clamp, sat, damp, lerp } from './math.js';
import { Music } from './music.js';
const R = Math.random, tick = () => new Promise(r => setTimeout(r, 0));

// Rooms. rt: seconds to -60 dB below 260 Hz, to 1.1 kHz, to 4.2 kHz, above. bal: how loud each band starts. pre: first delay. er: early echoes
// [first s, gap s, how many, fall, share of the energy]. dens: echoes a second where the tail is not dense (trees). atk: how slowly it fills.
// wet: how much of it. out: how far open to the sky. wind, rain, tone: what the air does there by itself; far: what goes on a long way off.
export const SPACE = {
  street: { rt: [1.0, 1.2, .95, .45], bal: [.8, 1, .8, .4], pre: .022, er: [.031, .038, 6, .66, .45], wet: .34, out: 1, wind: 'windcity', rain: 'rain', tone: ['traffic', .10], far: 'city' },
  alley: { rt: [1.3, 1.5, 1.2, .55], bal: [.8, 1, .9, .5], pre: .008, er: [.009, .0125, 12, .80, .50], wet: .46, out: .8, wind: 'windcity', rain: 'rain', tone: ['traffic', .06, 1400], far: 'city' },
  room: { rt: [.60, .50, .42, .28], bal: [.9, 1, .8, .5], pre: .003, er: [.004, .0043, 9, .80, .50], wet: .34, out: 0, wind: 'howl', rain: 'rainin', tone: ['room', .05] },
  stairs: { rt: [2.4, 2.5, 2.0, .85], bal: [.7, 1, .9, .5], pre: .006, er: [.007, .0092, 14, .84, .42], wet: .55, out: .1, wind: 'howl', rain: 'rainin', tone: ['room', .05] },
  bath: { rt: [3.4, 4.3, 3.6, 1.3], bal: [.6, 1, 1, .7], pre: .016, er: [.018, .017, 10, .82, .30], wet: .66, out: .15, wind: 'howl', rain: 'rainin', tone: ['hall', .07] },
  warehouse: { rt: [3.2, 3.0, 2.1, .8], bal: [1, 1, .7, .35], pre: .018, er: [.021, .023, 8, .75, .30], wet: .50, out: .1, wind: 'howl', rain: 'rainin', tone: ['hall', .08] },
  station: { rt: [5.4, 5.6, 3.6, 1.2], bal: [.8, 1, .8, .4], pre: .030, er: [.034, .036, 8, .76, .20], wet: .62, out: .3, wind: 'howl', rain: 'rainin', tone: ['hall', .10], far: 'city' },
  cistern: { rt: [7.6, 7.2, 4.4, 1.3], bal: [.9, 1, .7, .3], pre: .014, er: [.015, .021, 12, .85, .20], wet: .72, out: 0, tone: ['hall', .06, 700] },
  forest: { rt: [.60, .95, .95, .50], bal: [.4, 1, 1, .5], pre: .018, er: [.024, .031, 9, .82, .35], dens: 700, atk: .02, wet: .20, out: 1, wind: 'leaves', rain: 'rain', far: 'forest' },
  field: { rt: [.30, .28, .24, .18], bal: [.7, 1, .7, .4], pre: .006, er: [.007, .021, 2, .4, .60], wet: .07, out: 1, wind: 'wind', rain: 'rain', far: 'forest' },
  hole: { rt: [9.6, 9.0, 4.0, 1.0], bal: [1.3, 1, .45, .12], pre: .085, er: [.110, .140, 7, .80, .08], atk: .30, wet: .54, out: .4, wind: 'hush', tone: ['hush', .14] },
  wagon: { rt: [.42, .34, .28, .18], bal: [1, 1, .8, .5], pre: .002, er: [.003, .0052, 12, .84, .55], wet: .36, out: .1, wind: 'howl', rain: 'rainin' },
  under: { rt: [1.4, 1.0, .35, .15], bal: [1.2, 1, .3, .05], pre: .002, er: [.003, .004, 6, .7, .40], wet: .5, out: 0 },
};
const KIN = { shelter: 'bath', pool: 'bath', baths: 'bath', corridor: 'stairs', stairwell: 'stairs', shaft: 'stairs', lift: 'wagon', car: 'wagon', van: 'wagon', train: 'wagon', flat: 'room', small: 'room', hall: 'warehouse', store: 'warehouse', factory: 'warehouse', tunnel: 'cistern', cave: 'cistern', overpass: 'street', road: 'field', verge: 'field', roof: 'field', camp: 'field', market: 'alley', yard: 'alley', clearing: 'forest', open: 'street', city: 'street' };
export const spaceName = n => n && (SPACE[n] ? n : KIN[n]);

// Feet. w, r: recorded walking and running steps. x: the scrape of the sole. lay: something loose on top. hard: rain makes it wet.
const SURF = {
  conc: { w: 'w_conc', r: 'r_conc', x: 'x_hard', g: 1, hard: 1 }, tile: { w: 'w_tile', r: 'r_tile', x: 'x_hard', g: .95, hard: 1 }, wood: { w: 'w_wood', r: 'r_wood', x: 'x_hard', g: 1 }, metal: { w: 'w_metal', r: 'r_metal', x: 'x_hard', g: .85, hard: 1 }, grate: { w: 'w_metal', r: 'r_metal', x: 'x_hard', g: .80, pr: 1.14, lay: ['x_grate', .5], hard: 1 },
  gravel: { w: 'w_gravel', r: 'r_gravel', x: 'x_loose', g: .95 }, dirt: { w: 'w_dirt', r: 'r_dirt', x: 'x_loose', g: .85 }, leaves: { w: 'w_leaves', r: 'r_leaves', x: 'x_leaf', g: 1.15 }, grass: { w: 'w_grass', r: 'r_grass', x: 'x_leaf', g: .95 }, mud: { w: 'w_mud', r: 'r_mud', g: .85 }, soft: { w: 'w_soft', r: 'r_soft', g: .75 },
  glass: { w: 'w_conc', r: 'r_conc', g: .8, lay: ['w_glass', .8], hard: 1 }, brick: { w: 'w_conc', r: 'r_conc', x: 'x_hard', g: .9, pr: .95, lay: ['w_gravel', .22], hard: 1 }, rock: { w: 'w_rock', r: 'r_rock', x: 'x_loose', g: .95, hard: 1 }, wade: { w: 'w_wade', r: 'r_wade', g: 1 },
}; SURF.carpet = SURF.cloth = SURF.soft; SURF.moss = SURF.grass; SURF.stone = SURF.rock; SURF.sand = SURF.dirt; SURF.rust = SURF.metal; SURF.plank = SURF.wood;
const GAIT = { walk: .30, run: .44, crouch: .14, jump: .30, land: .55 };

// logical name -> [file or set, gain, spread of pitch, reach in metres]
const MAP = {
  grab: ['sf', .30, .1, 12], cloth: ['cl', .30, .10, 10], rung: ['w_metal', .20, .12, 12], jump: ['cl', .34, .08, 10], thud: ['dirt', .9, .1, 20], splash: ['sp', .7, .12, 22], gasp: ['gasp', .42, .04, 10], breath: ['bi_r', .20, .05, 8], chain: ['ch', .5, .1, 18], notice: ['swell', .35, .1, 99], alarm: ['siren', .7, .02, 99], die_fall: ['dirt', .9, .1, 99], die_caught: ['hall1', .9, .02, 99], die_drown: ['bub', .6, .1, 99], die_hit: ['slam', .9, .05, 99],
  woodhit: ['wh', .8, .12, 26], metalhit: ['mh', .75, .14, 30], platehit: ['pl', .8, .12, 30], scrape: ['drag', .42, .14, 18], scrapeM: ['dragm', .40, .16, 24], squeal: ['squeal', .42, .16, 28], creak: ['creak', .5, .12, 30], gate: ['gate', .8, .06, 40], slam: ['slam', .9, .1, 46], hiss: ['hiss', .5, .12, 26], drip: ['dr', .35, .15, 16], glass: ['glassbreak', .8, .08, 34], bubble: ['bub', .25, .15, 12], light: ['breaker', .9, .06, 60], step_metal: ['metalhit', .5, .1, 30],
  huh: ['huh', .6, .05, 26], shout: ['shout', .9, .05, 70], bark: ['bark', .62, .05, 75], growl: ['growl', .7, .06, 22], whine: ['whine', .6, .06, 30], paw: ['paw', .30, .12, 16], twig: ['twig', .55, .14, 30], cough: ['cough', .5, .06, 26], plead: ['plead', .5, .05, 26], whistle: ['whistle', .5, .03, 80], radio: ['radio', .42, .03, 22], pigeons: ['pigeons', .7, .06, 40], flap: ['flap', .6, .06, 40], chainrun: ['chainrun', .8, .06, 40], shutter: ['shutter', .9, .04, 50], tannoy: ['tannoy', .55, 0, 120], trainby: ['trainby', .9, .02, 160], carAlarm: ['carAlarm', .6, 0, 90],
  step_far: ['w_boot', .22, .14, 34], relay: ['latch', .42, .08, 24], metal: ['mh', .4, .2, 24], glass_tick: ['x_hard', .5, .3, 18], stress: ['groan', .8, .1, 60],
  rock: ['rock', .85, .12, 40], stonegrind: ['stonegrind', .9, .08, 50], carcrush: ['carcrush', .95, .06, 70], glassrain: ['glassrain', .8, .06, 60], heartbeat: ['heart', .5, 0, 12], latch: ['latch', .5, .06, 20], keys: ['keys', .4, .06, 18], torch: ['torch', .35, .05, 14], tarp: ['tarp', .5, .08, 24], rope: ['rope', .4, .1, 18], brake: ['brake', .8, .03, 90], couple: ['couple', .9, .05, 80], crow: ['crow', .5, .06, 90], suitcase: ['suitcase', .5, .08, 20], match: ['match', .5, .05, 12],
  curtain: ['curtain', .5, .06, 16], knock: ['knock', .6, .06, 30], knocks: ['knocks', .7, .02, 34], groan: ['groan', .7, .06, 50], shuffle: ['shuffle', .7, .05, 34], collapse: ['collapse', .95, .05, 90], plunge: ['plunge', .9, .05, 40], wave: ['wave', .8, .08, 50], swim: ['swim', .4, .08, 16], whoosh: ['whoosh', .5, .12, 20], coo: ['coo', .4, .05, 24], owl: ['owl', .5, .03, 90], trainwhistle: ['trainwhistle', .6, .02, 200], horn: ['horn', .7, .02, 200], siren: ['siren', .6, .02, 200], airraid: ['airraid', .7, 0, 200], alarmbell: ['alarmbell', .5, .01, 60], liftdoor: ['liftdoor', .7, .02, 34], crash: ['crash', .95, .06, 80], crack: ['crack', .8, .08, 40], slamdoor: ['slamdoor', .9, .04, 60], door: ['door', .7, .04, 30], thunder: ['thunder', .8, .04, 200], boom: ['boom', .9, .04, 120], wrench: ['wrench', .4, .04, 24], car: ['car', .6, .02, 50],
};
const ALSO = { roll: 'trolley', generator: 'gen', trainhorn: 'horn', heartbeat: 'heart', dog: 'bark', beast: 'beastbreath', glass: 'glassbreak', wade: 'stream', hailer: 'tannoy', insects: 'crickets', kettle: 'steam', conveyor: 'rail', valve: 'crank', lamp: 'buzz', boots: 'w_boot', factory: 'industry', people: 'murmur', st_conc: 'w_conc', st_dirt: 'w_dirt', st_metal: 'w_metal', st_soft: 'w_soft', st_wood: 'w_wood', br: 'bo_f', cr: 'creak', gl: 'glassbreak', pass: 'trainby', train: 'trainroll', pad_low: 'hole', pad_end: 'hole', pad_air: 'howl', pad_metal: 'signwind' }; // old and other names for the same recording
export const names = [...Object.keys(MAP), ...Object.keys(ALSO)];
const SCARE = { shout: .7, bark: .5, notice: .4, alarm: 1, die_caught: 1, crash: 1, carcrush: 1, glassrain: .7, slamdoor: .8, thunder: .3 };
const KIND = { rain: 1, rainin: 1, rainroof: 1, storm: 1, wind: 2, windcity: 2, gust: 2, howl: 2, leaves: 2, traffic: 3, hall: 3, room: 3, industry: 3, machine: 3, vent: 3, crowd: 3, murmur: 3, trainroll: 3, trainclack: 3, train: 3, gen: 3, river: 3, torrent: 3, hush: 3, hole: 3, pad_low: 3 };
const FAR = { city: [['bark', .05], ['siren', .035], ['slamdoor', .05], ['horn', .05], ['couple', .05], ['shout', .03], ['mh', .05]], forest: [['twig', .10], ['creak', .07], ['crow', .05], ['owl', .06]] };

// one room as an impulse response: four bands of noise, each dying at its own rate, and the first echoes. Built between frames.
export async function impulse(C, S, seed = 7) {
  const sr = C.sampleRate, pre = Math.floor(S.pre * sr), n = Math.floor((S.pre + Math.max(...S.rt) * 1.05 + .05) * sr), B = C.createBuffer(2, n, sr), cut = [260, 1100, 4200], atk = 1 - Math.exp(-1 / ((S.atk || .004) * sr)); let q = seed * 2654435761 >>> 0; const rnd = () => (q = (q + 0x6D2B79F5) >>> 0, (((q ^ q >>> 15) * (q | 1) ^ (q >>> 7)) >>> 0) / 4294967296);
  const bq = (hp, f, Q) => { const w = 2 * Math.PI * Math.min(f, sr * .45) / sr, c = Math.cos(w), a = Math.sin(w) / (2 * Q), k = 1 + a, b1 = (hp ? -(1 + c) : 1 - c) / k, b0 = Math.abs(b1) / 2; return [b0, b1, b0, -2 * c / k, (1 - a) / k, 0, 0]; };
  for (let ch = 0; ch < 2; ch++) {
    const o = B.getChannelData(ch); let E = 0;
    for (let b = 0; b < 4; b++) {
      const m = Math.min(n, pre + Math.floor(S.rt[b] * 1.12 * sr)), k = Math.exp(-6.9078 / (S.rt[b] * sr)), F = [...(b ? [.541, 1.307].map(q => bq(1, cut[b - 1], q)) : []), ...(b < 3 ? [.51, .601, .9, 2.563].map(q => bq(0, cut[b], q)) : [])], // steep: what leaks from a slow band into a quick one is all that is left to hear at the end
        p = S.dens ? S.dens / sr : 0, up = p ? 1 / Math.sqrt(p) : 1; let e = S.bal[b] * [1.9, 1.2, .8, .5][b], u = 1;
      for (let i = pre; i < m; i++) { let x = p && rnd() > p ? 0 : (rnd() * 2 - 1) * up; for (const f of F) { const y = f[0] * x + f[5]; f[5] = f[1] * x - f[3] * y + f[6]; f[6] = f[2] * x - f[4] * y; x = y; } u *= 1 - atk; o[i] += x * e * (1 - u); e *= k; if ((i & 16383) === 16383) await tick(); }
    }
    for (let i = 0; i < n; i++) E += o[i] * o[i]; const [t0, gap, N, fall, sh] = S.er; let G = 0; for (let k = 0; k < N; k++) G += fall ** (2 * k); const s = Math.sqrt((1 - sh) / E), h = Math.sqrt(sh / G * 4); for (let i = 0; i < n; i++) o[i] *= s;
    for (let k = 0; k < N; k++) { const i = Math.floor((t0 + gap * k * (1 + (rnd() - .5) * .34) + (ch ? .0011 : 0) * rnd()) * sr), g = h * fall ** k * (rnd() < .4 ? -1 : 1) * (.8 + rnd() * .4); if (i + 2 < n) { o[i] += g * .22; o[i + 1] += g * .38; o[i + 2] += g * .22; } } // a wall is never a perfect mirror: each echo is a little blunt
    await tick();
  }
  return B;
}

export class Audio {
  constructor() { this.buf = {}; this.raw = {}; this.wait = {}; this.sets = {}; this.last = {}; this.used = {}; this.em = new Map(); this.air = {}; this.ir = {}; this.on = false; this.vol = 1; this.live = 0; this.t = 0; this.duck = 0; this.duckT = 0; this.rays = 0; this.cell = new Map(); this.br = { ph: 0, n: 0, ex: 0 }; this.farT = 14; this.hb = 0; this.music = new Music(this); }
  // what the first minute needs comes before the title; the rest follows behind it
  async load(base, prog) {
    const j = await (await fetch(base + 'index.json')).json(); this.base = base; this.scored = this.music.load(base.replace(/snd\/$/, 'mus/')); this.loops = j.loops; this.long = new Set(j.long || []); this.meta = j; this.files = new Set(j.all); for (const n of j.all) { const m = /^(.*?\D)\d+$/.exec(n); if (m && !j.loops[n]) (this.sets[m[1]] ||= []).push(n); }
    const first = (j.first || j.all).filter(n => this.files.has(n)), f1 = new Set(first), late = j.all.filter(n => !f1.has(n)).sort((a, b) => !!j.loops[a] - !!j.loops[b]); let k = 0; this.first = first; await this.pull(first, 8, () => prog && prog(++k / first.length)); this.late = this.pull(late, 3);
  }
  async pull(list, n, done) { const q = list.slice(), w = async () => { while (q.length) { await this.grab(q.shift()); done && done(); } }; await Promise.all(Array.from({ length: n }, w)); }
  grab(n) { return this.wait[n] ||= (async () => { try { this.raw[n] = await this.bytes(n); if (this.on && !this.big(n)) await this.thaw(n); } catch (e) { setTimeout(() => { delete this.wait[n]; }, 5000); } })(); }
  // published, the recordings travel together in a few large files (dev/ship.mjs); here each is a file of its own
  async file(u) { const r = await fetch(this.base + u + '.mp3'); if (!r.ok) throw 0; return r.arrayBuffer(); }
  async bytes(n) { const a = this.meta.at && this.meta.at[n]; if (!a) return this.file(n); const [k, o, l] = a, P = this.packs ||= {}; try { return (await (P[k] ||= this.file('pack' + k))).slice(o, o + l); } catch (e) { delete P[k]; throw e; } }
  // loops and long sounds stay packed until somebody is near them, and are let go when nobody has been for a while: unpacked they are ten times the size
  big(n) { return !!this.loops[n] || this.long.has(n); }
  thaw(n) { return this.buf[n] || !this.raw[n] ? Promise.resolve() : (this.busy ||= {})[n] ||= (async () => { try { const l = this.big(n); this.buf[n] = await this.C.decodeAudioData(l ? this.raw[n].slice(0) : this.raw[n]); if (!l) this.raw[n] = null; this.used[n] = this.t; } catch (e) { this.raw[n] = null; } delete this.busy[n]; })(); }
  need(n) { if (!this.files || !this.files.has(n)) return; this.used[n] = this.t; if (this.buf[n]) return this.buf[n]; (this.raw[n] ? this.thaw(n) : this.grab(n).then(() => this.thaw(n))); }
  async start(ctx) { // must be called from a user gesture
    if (this.on) return; const C = this.C = ctx || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); if (!ctx && C.state === 'suspended') C.resume(); const g = (v, d) => { const n = C.createGain(); n.gain.value = v; n.connect(d); return n; }, comp = (t, r, k, a, rl, d) => { const n = C.createDynamicsCompressor(); n.threshold.value = t; n.ratio.value = r; n.knee.value = k; n.attack.value = a; n.release.value = rl; n.connect(d); return n; };
    this.lim = comp(-4, 14, 3, .002, .12, C.destination); this.cp = comp(-20, 1.9, 18, .012, .30, this.lim); this.master = g(0, this.cp); this.lp = C.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 19000; this.lp.Q.value = .4; this.lp.connect(this.master); this.fx = g(1, this.lp); this.bed = g(1, this.lp); this.mus = g(1, this.master); this.music.start(C, this.mus); this.send = C.createGain(); this.slot = [0, 1].map(() => { const c = C.createConvolver(), o = g(0, this.lp), i = C.createGain(); c.normalize = false; i.gain.value = 1; i.connect(c); c.connect(o); return { c, i, o, n: null, wired: false }; }); this.act = 0; this.swap = 0;
    this.on = true; this.master.gain.setValueAtTime(0, C.currentTime); this.master.gain.linearRampToValueAtTime(this.vol, C.currentTime + 1.5);
    this.ready = (async () => { const all = [...this.first, ...Object.keys(this.raw)].filter((n, i, a) => a.indexOf(n) === i && !this.big(n)); for (let i = 0; i < all.length; i += 6) await Promise.all(all.slice(i, i + 6).map(n => this.thaw(n))); for (const n in SPACE) await this.cook(n); })(); await this.ready;
  }
  cook(n) { return this.ir[n] ||= (async () => { const b = await impulse(this.C, SPACE[n], 11 + n.length * 7); this.ir[n] = b; return b; })(); }
  // two rooms at most: the one she leaves fades while the next one opens, then its convolver is cut off from the signal and costs nothing
  space(n, wet, dt) {
    const b = this.ir[n], A = this.slot[this.act], X = this.slot[1 - this.act], now = this.C.currentTime; if (!b) { this.cook(n); } if (this.swap > 0 && (this.swap -= dt) <= 0) { if (X.wired) { this.send.disconnect(X.i); X.wired = false; } }
    if (A.n !== n && b && b.getChannelData && this.swap <= 0) { X.c.buffer = b; X.n = n; if (!X.wired) { this.send.connect(X.i); X.wired = true; } this.act = 1 - this.act; this.swap = A.n ? 1.9 : .01; const t = A.n ? .33 : .05; X.o.gain.cancelScheduledValues(now); X.o.gain.setTargetAtTime(wet, now, t); X.o.w = wet; A.o.gain.setTargetAtTime(0, now, .36); A.o.w = 0; return; }
    if (A.n && this.swap <= 0) this.set(A.o.gain, wet, .4);
  }
  // only when it is worth saying: a parameter that is told the same thing sixty times a second is a list that never ends
  set(p, v, t = .12) { if (p._v !== undefined && Math.abs(p._v - v) <= Math.abs(v) * .012 + 1e-5) return; p._v = v; p.setTargetAtTime(v, this.C.currentTime, t); }
  // never the same one twice running, nor the one before it
  as(n) { return ALSO[n] || ALSO[n.replace(/\d+$/, '')] || n; }
  known(n) { const f = MAP[n] ? MAP[n][0] : n, a = this.as(f); return n === 'step' || n === 'land' || !!(this.sets[f] || this.files.has(f) || this.sets[a] || this.files.has(a)); }
  pick(n) { n = this.sets[n] || this.files?.has(n) ? n : this.as(n); const s = this.sets[n]; if (!s) return n; const l = this.last[n] ||= [], c = s.length > 2 ? s.filter(x => !l.includes(x)) : s.length > 1 ? s.filter(x => x !== l[0]) : s, f = c[Math.floor(R() * c.length)]; l.unshift(f); l.length = Math.min(l.length, 2); return f; }
  play(f, o = {}) {
    const { v = 1, r = 1, pan = 0, wet = .3, lp = 2e4, oc = 0, at = 0, len = 0, bus = this.fx } = o, b = this.need(f); if (!b && !o.late && v >= .002 && this.files?.has(f)) { const t0 = this.C.currentTime, m = this.big(f) ? 1.2 : .15; this.grab(f).then(() => this.thaw(f)).then(() => this.buf[f] && this.C.currentTime - t0 < m && this.play(f, { ...o, late: 1 })); return; } // still packed: a moment late is better than never, but not for a foot
    if (!b || v < .002 || this.live > 56 || (this.live > 34 && v < .06)) return; const C = this.C, t = C.currentTime + at, s = C.createBufferSource(), g = C.createGain(), p = C.createStereoPanner(), w = C.createGain(), N = [s, g, p, w]; s.buffer = b; s.playbackRate.value = r; p.pan.value = clamp(pan, -.85, .85); w.gain.value = v * wet; g.gain.value = v * (1 - .62 * oc); if (len) { const e = t + len; for (const n of [g, w]) { n.gain.setValueAtTime(n.gain.value, Math.max(t, e - .14)); n.gain.linearRampToValueAtTime(0, e); } }
    const f1 = Math.min(lp, 2e4); let n = s; if (f1 < 16000 || oc > .05) { const q = C.createBiquadFilter(); q.type = 'lowpass'; q.Q.value = .5; q.frequency.value = f1; s.connect(q); N.push(q); n = q; if (oc > .05) { const o = C.createBiquadFilter(); o.type = 'lowpass'; o.Q.value = .3; o.frequency.value = lerp(f1, 750, Math.sqrt(oc)); q.connect(o); N.push(o); o.connect(g); } else q.connect(g); } else s.connect(g); n.connect(w); w.connect(this.send); g.connect(p); p.connect(bus); this.live++; s.onended = () => { this.live--; for (const x of N) x.disconnect(); }; s.start(t); if (len) s.stop(t + len + .02); return s;
  }
  // distance: falls off faster close by, and the air takes the top first. Near her the picture is narrow, far away it is wide
  att(e, L, reach) { const dx = e.x - L.x, dy = (e.y ?? L.y) - L.y, dz = (e.z || 0) * .7, d = Math.hypot(dx, dy, dz), u = sat(1 - d / reach); return { d, g: reach > 90 ? 1 / (1 + d / 260) : u ** 1.35 / (1 + 2.2 * d / reach), p: dx / (6 + Math.abs(dz) + d * .35), lp: 900 + 18600 * Math.exp(-d / 34) }; }
  // is there a wall between? two rays, at her head and over it; answers are kept for a quarter of a second, a few new ones a frame
  wall(e, L, d) { const G = this.G; if (!G || !G.los || Math.abs(e.z || 0) > 3 || d < 2.4 || d > 70 || e.occ === 0) return 0; const y = e.y ?? L.y, k = `${Math.round(e.x)},${Math.round(y)}`; let c = this.cell.get(k); if (c && (this.t - c.t < .25 || this.rays <= 0)) return c.v; if (this.rays <= 0) return 0; this.rays--; if (this.cell.size > 200) this.cell.clear(); const f = .5 / d, x = e.x + (L.x - e.x) * f, Y = y + (L.y - y) * f; this.cell.set(k, c = { t: this.t, v: (G.los(x, Y, L.x, L.y + .2) ? 0 : .5) + (G.los(x, Y + .6, L.x, L.y + 1.5) ? 0 : .5) }); return c.v; }
  event(e, L) {
    if (!this.on) return; if (e.n === 'step') return this.step(e, L); const G = this.G || {}, B = G.body; if (e.n === 'land') { if (e.v > .3) this.play(this.pick('sf'), { v: e.v * .42, r: .9 + R() * .12, wet: .35 }); return; } if (e.n === 'breath' && B) return;
    const [n, g, sp, reach] = MAP[e.n] || [e.n, .8, .04, 40], d = this.att(e, L, e.r || reach), oc = this.wall(e, L, d.d), v = g * (e.v ?? 1); this.play(this.pick(n), { v: v * d.g, r: (e.pr || 1) * (1 + (R() - .5) * 2 * sp), pan: d.p, wet: this.wetOf(d.g), lp: d.lp, oc });
    if (e.n === 'grab') { const m = SURF[e.surf]; if (e.surf === 'metal' || e.surf === 'grate') this.play(this.pick('w_metal'), { v: .10 * (e.v ?? 1), r: 1.25, wet: .4, lp: 3800 }); else if (m && m.hard) this.play(this.pick('x_hard'), { v: .10, r: 1.2, wet: .3 }); this.play(this.pick('cl'), { v: .10, r: 1.1, wet: .1 }); }
    if (SCARE[e.n] && d.g > .15) { this.duck = Math.max(this.duck, SCARE[e.n]); this.duckT = 1; }
  }
  wetOf(g) { return .85 / Math.sqrt(Math.max(.02, g)); } // the echo of a thing hardly falls with distance; its own sound does
  // A foot: the recorded step (heel and ball together, as they were), and what the sole does after it. Running: ball first, push-off late.
  step(e, L) {
    const G = this.G || {}, B = G.body, E = G.env || {}, own = e.me ?? (!B || (Math.abs(e.x - B.x) < .06 && Math.abs(e.y - B.y) < 1.3)), k = GAIT[e.k] ? e.k : 'walk', soft = k === 'crouch', run = k === 'run' || k === 'land' || k === 'jump', W = e.surf === 'water', deep = W && (B ? B.depth > .12 : 1), S = deep ? SURF.wade : SURF[W ? e.on || 'conc' : e.surf] || SURF.conc, d = this.att(e, L, own ? 16 : 26), oc = own ? 0 : this.wall(e, L, d.d), man = !own;
    const v = GAIT[k] * (.7 + (e.v ?? .5) * .5) * S.g * d.g * (man ? 1.15 : 1), pr = (S.pr || 1) * (man ? .84 : 1), o = { pan: d.p, wet: this.wetOf(d.g) * .5, oc }, j = s => 1 + (R() - .5) * s, set = man && S.hard ? (run ? 'r_boot' : 'w_boot') : run ? S.r : S.w;
    this.play(this.pick(set), { ...o, v: v * j(.3), r: pr * j(.09), lp: soft ? 2600 : Math.min(d.lp, k === 'walk' && own ? 9000 : 2e4) }); if (k === 'land') this.play(this.pick(set), { ...o, v: v * .8, r: pr * j(.12) * .95, at: .018 + R() * .03, lp: d.lp });
    if (S.x && !man) { const c = soft ? .55 : run ? .22 : .16; if (soft || R() < (run ? .7 : .4)) this.play(this.pick(S.x), { ...o, v: v * c * j(.6), r: j(.16), at: k === 'run' ? .07 + R() * .05 : k === 'walk' ? .16 + R() * .08 : .02, lp: soft ? 5200 : 9000 }); }
    if (S.lay) this.play(this.pick(S.lay[0]), { ...o, v: v * S.lay[1] * j(.6), r: j(.2), at: R() * .03, lp: d.lp });
    const wet = deep ? 0 : W ? .75 : S.hard ? sat(((E.wet || 0) - .25) * 1.4) * (E.rain > .05 ? 1 : .6) : 0; if (wet > .05) this.play(this.pick(run ? 'r_wet' : 'w_wet'), { ...o, v: v * wet * (soft ? .5 : .8) * j(.4), r: (man ? .85 : 1) * j(.16), at: R() * .02, lp: soft ? 3500 : d.lp });
    if (own) this.play(this.pick('clo'), { v: (run ? .28 : soft ? .13 : .10) * j(.7), r: j(.2), at: run ? .05 + R() * .06 : .1, wet: .12, lp: 8000 });
  }
  // Her own body: cloth when she moves suddenly, breath that follows work and fear, a heart when there is nothing else to hear
  body(dt, G) {
    const B = G.body, b = this.br; if (!B) return; const sp = Math.abs(B.mv || 0), pn = sat(B.panic || 0), hush = B.hush ?? 1; b.ex = damp(b.ex, sat((sp - 1.8) / 2.8), sp > 1.8 ? .16 : .11, dt); const ex = sat(Math.max(b.ex, B.ex !== undefined ? B.ex * .8 : 0)), dv = Math.hypot((B.vx || 0) - (b.vx || 0), (B.vy || 0) - (b.vy || 0)); b.vx = B.vx || 0; b.vy = B.vy || 0; b.jolt = (b.jolt || 0) * Math.exp(-dt * 9) + dv; b.cd = (b.cd || 0) - dt; if (b.jolt > 2.4 && b.cd < 0 && !B.dead) { b.cd = .45; this.play(this.pick('cl'), { v: .12 + sat((b.jolt - 2.4) / 7) * .35, r: 1 + (R() - .5) * .16, wet: .12 }); }
    const dead = B.dead || G.L?.under || B.st === 'swim' && B.under; let ph = B.ph; if (ph === undefined) { b.ph += dt * (.29 + ex * .42 + pn * .22); ph = b.ph; } const n = Math.floor((ph - .25) * 2), dp = ph - (b.lp ?? ph); b.lp = ph; b.rate = damp(b.rate || .3, dt > 0 ? clamp(dp / dt, .2, 1.4) : .3, 4, dt); if (n !== b.n) { const jump = Math.abs(n - b.n) > 1; b.n = n; // breathing in while the chest rises, out while it falls
      const out = n & 1 ? 0 : 1, half = .5 / b.rate, hide = (B.crouch || 0) && sp < .3 && pn > .15, v = (.09 + .50 * Math.max(0, ex - .12) + .40 * pn * (1 - ex * .8)) * (hide ? .55 : 1) * (out ? .85 : 1) * hush; if (!dead && !jump && v > .012) { const set = (ex > .42 ? 'r' : pn > .25 ? 'f' : 'c'), f = this.pick((out ? 'bo_' : 'bi_') + set), d = this.buf[f]?.duration || half; this.play(f, { v: v * (.85 + R() * .3), r: clamp(d / half, .88, 1.14) * (1 + (R() - .5) * .04), len: Math.min(half * 1.05, d * 1.1), wet: .16, lp: hide ? 5000 : 11000 }); } }
    // the heart: only when she is still and afraid, or running out of air
    const need = dead && !B.dead ? sat((.55 - (B.breath ?? 1)) * 2.4) : pn > .3 && sp < .4 ? pn * .55 : 0; this.hb -= dt; if (need > .08 && this.hb < 0 && !B.dead) { this.hb = lerp(.95, .52, need); this.play(this.pick('heart'), { v: need * .30, wet: .05, lp: 900 }); }
  }
  // the weather and the tone of a place, unless the chapter has put its own there
  weather(dt, S, E, known, z) {
    const A = this.air; for (const n in A) A[n].v = 0; const put = (n, v, lp = 2e4) => { if (!n || !this.files.has(n)) return; const a = A[n] ||= { n, air: 1, wet: .1 }; if (v > a.v) { a.v = v; a.lp = lp; } }; if (known) { const k = this.kin || {}, wind = E.wind || 0, rain = E.rain || 0; if (!k[1] && rain > .02 && S.rain) put(S.rain, .30 * Math.sqrt(rain) * (S.out > .5 ? 1 : .7), S.out > .5 ? 2e4 : 2600); if (!k[2] && S.wind && wind > .02) { const w = sat(wind) * (.72 + .28 * Math.sin(this.t * .37) * Math.sin(this.t * .083 + 1)); put(S.wind, w * (S.out > .5 ? .34 : .16), S.out > .5 ? 900 + 9000 * w : 700); } const T = z && z.tone !== undefined ? z.tone && [].concat(z.tone) : S.tone; if (!k[3] && T) put(T[0], T[1] ?? .08, T[2]); }
    // once in a while, a long way off, somebody else's night
    const F = known && FAR[z?.far === 0 ? '' : z?.far || E.far || S.far]; if (F && (this.farT -= dt) < 0) { this.farT = 20 + R() * 38; if (!(E.quiet > .3) && this.duck < .05 && !(G_panic(this.G) > .1)) { const [n, v] = F[Math.floor(R() * F.length)]; this.play(this.pick(n), { v: v * (.6 + R() * .6), r: .94 + R() * .08, pan: (R() < .5 ? -1 : 1) * (.35 + R() * .45), wet: 1.1, lp: 900 + R() * 900, bus: this.bed }); } }
  }
  emit(e, L, G, dt) {
    const near = e.air || (Math.abs(e.ch - G.ch) < 2 && !e.off && (G.solo === undefined || e.ch === G.solo)), n = this.files.has(e.n) ? e.n : this.sets[e.n] ? this.sets[e.n][0] : this.as(e.n); if (!near && !this.em.has(e)) return; const d = !near ? { g: 0, d: 1e9 } : e.air ? { g: 1, p: 0, d: 0, lp: 2e4 } : this.att(e, L, e.r), v = d.g * e.v * (e.k ?? 1) * (e.nb = e.air ? 1 : damp(e.nb ?? (e.ch === G.ch ? 1 : .15), e.ch === G.ch || e.r < 45 ? 1 : .15, 1.1, dt)); /* what fills one whole chapter is only a rumour in the next */ let s = this.em.get(e); if (near && !e.air && d.d < e.r * 1.4) { this.need(n); if (v > .012 && KIND[n] && d.g > .1) this.kinN[KIND[n]] = 1; }
    if (v > .003 && !s && this.em.size < 26 && this.need(n)) { const C = this.C, b = C.createBufferSource(), a = this.loops[n], q = C.createBiquadFilter(), o = C.createBiquadFilter(), g = C.createGain(), p = C.createStereoPanner(), w = C.createGain(); b.buffer = this.buf[n]; b.loop = true; b.loopStart = a ? .1 : 0; b.loopEnd = a ? .1 + a : b.buffer.duration; b.playbackRate.value = e.rate || 1; for (const f of [q, o]) { f.type = 'lowpass'; f.Q.value = .4; f.frequency.value = 2e4; } g.gain.value = w.gain.value = 0; b.connect(q); q.connect(o); o.connect(g); g.connect(p); p.connect(this.bed); q.connect(w); w.connect(this.send); b.start(0, a ? .1 + R() * a : 0); this.em.set(e, s = { b, q, o, g, p, w, oc: this.wall(e, L, d.d), ot: R() * .3 }); }
    if (!s) return; if (v > .003) { this.used[n] = this.t; s.z = 0; if ((s.ot -= dt) < 0 && !e.air) { s.ot = .3; s.ow = this.wall(e, L, d.d); } s.oc = damp(s.oc, s.ow || 0, 5, dt); const f = Math.min(d.lp, e.lp || 2e4); this.set(s.g.gain, v * (1 - .62 * s.oc), .18); this.set(s.w.gain, v * (e.wet ?? .25) * Math.min(3, .7 / Math.sqrt(Math.max(.05, d.g))) * this.bk, .18); this.set(s.p.pan, clamp(d.p, -.8, .8)); this.set(s.q.frequency, f); this.set(s.o.frequency, s.oc > .02 ? lerp(Math.min(f, 12000), 750, Math.sqrt(s.oc)) : 2e4); if (e.rk) this.set(s.b.playbackRate, e.rk, .2); }
    else { this.set(s.g.gain, 0, .18); this.set(s.w.gain, 0, .18); if ((s.z = (s.z || 0) + dt) > 2) { s.b.stop(); for (const k of ['b', 'q', 'o', 'g', 'p', 'w']) s[k].disconnect(); this.em.delete(e); } }
  }
  update(dt, L, G) { // L: listener {x, y, under}, G: {emit, env, ch} and, where known, {zones, los, body: {x, y, mv, vx, vy, panic, ex, ph, st, crouch, breath, depth, dead, hush}, thin}
    if (!this.on) return; this.t += dt; this.G = G; G.L = L; this.rays = 8; const E = G.env, B = G.body, px = B ? B.x : L.x, py = B ? B.y + .5 : L.y - .5; let z = null; if (G.zones) for (const q of G.zones) if (q.kind === 'space' && px > q.x0 && px < q.x1 && py > q.y0 && py < q.y1 && (!z || q.x1 - q.x0 < z.x1 - z.x0)) z = q;
    const rv = E.rev ?? .3, own = spaceName(z && z.n) || spaceName(E.space), n = own || (rv < .12 ? 'field' : rv < .28 ? 'alley' : rv < .48 ? 'stairs' : rv < .68 ? 'warehouse' : 'cistern'), S = SPACE[n], U = L.under ? 'under' : n; this.where = n; this.space(U, L.under ? .5 : own ? (z && z.wet) ?? S.wet : S.wet * lerp(.5, 1.1, rv), dt);
    this.duckT -= dt; if (this.duckT < 0) this.duck = damp(this.duck, 0, 1.3, dt); const thin = sat(G.thin || 0); this.bk = (1 - sat(E.quiet || 0)) * (1 - .65 * thin) * (1 - .62 * this.duck); this.set(this.bed.gain, this.bk, this.duckT > .8 ? .05 : .35); this.set(this.lp.frequency, L.under ? 420 : 19000 * (E.lp ?? 1) * (1 - .45 * thin), L.under ? .08 : .25);
    this.kin = this.kinN || {}; this.kinN = {}; for (const e of G.emit) this.emit(e, L, G, dt); this.music.update(dt, G.score, L); this.weather(dt, S, E, !!own, z); for (const k in this.air) this.emit(this.air[k], L, G, dt); this.body(dt, G);
    if ((this.gc = (this.gc || 0) + dt) > 6) { this.gc = 0; for (const k in this.buf) if (this.big(k) && this.t - (this.used[k] || 0) > 75) delete this.buf[k]; }
  }
  stats() { return { voices: this.live, loops: this.em.size, rooms: this.slot ? this.slot.filter(s => s.wired).length : 0, space: this.where }; }
  suspend(p) { if (this.C) p ? this.C.suspend() : this.C.resume(); }
  setVol(v) { this.vol = v; if (this.on) this.master.gain.setTargetAtTime(v, this.C.currentTime, .05); }
}
const G_panic = G => G && G.body ? G.body.panic || 0 : 0;

// what the game tells the ears: where she listens from, and what there is to hear
export const ears = g => { const P = g.player, H = g.hero; return [{ x: g.cam.at[0] * .4 + P.x * .6, y: P.y + 1, under: P.under && P.st === 'swim' }, { emit: g.emit, env: g.env, ch: g.ci, solo: g.solo, score: { ch: g.ci, x: P.x - (g.kits[g.ci] ? g.kits[g.ci].xf.p[0] : 0), st: P.st, hunt: g.huntT > 0, dead: P.dead }, zones: g.zones, los: (a, b, c, d) => g.los(a, b, c, d), body: { x: P.x, y: P.y, mv: P.mv, vx: P.vx, vy: P.vy, panic: P.panic, ex: H?.ex, ph: H ? H.br * .32 : undefined, st: P.st, crouch: P.crouch || P.crawl, breath: P.breath, under: P.under, depth: P.water ? P.water.y - P.y : 0, dead: P.dead } }]; };
