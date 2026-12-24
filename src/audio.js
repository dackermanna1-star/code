const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const FILES = ['chorus', 'marsh', 'wind', 'fire', 'roar', 'raven', 'robin', 'solitaire', 'grouse'];
const SR = 32000; // explosions are rendered at this rate; the browser resamples them

// ---------------------------------------------------------------- synthesis, done once while the page loads
let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, N = () => R() * 2 - 1;
// Low notes alone vanish on laptop speakers. Every bang therefore has a crack (1-10 kHz), a body driven into saturation
// so that its harmonics fill 100-1500 Hz, a falling sub-bass note, crackle, and echoes from the terrain.
function boom({ dur, f0, f1, tf, d1, d2, body = 1, drive = 3, sub = .8, s0 = 110, s1 = 30, ds = .5, crack = 1, crackle = .5, dc = .6, atk = .001, echo = [] }) {
  const n = dur * SR | 0, out = [];
  for (let ch = 0; ch < 2; ch++) {
    const d = new Float32Array(n); let l1 = 0, l2 = 0, ph = 0, c = 0, a = 0, k = 0, env = 0, fs = 0, se = 0, cp = 0, hf = 0, fade = 1;
    for (let i = 0; i < n; i++) {
      if (!(i & 15)) { const t = i / SR; a = 1 - Math.exp(-6.2832 * (f1 + (f0 - f1) * Math.exp(-t / tf)) / SR); k = 1.5 / Math.sqrt(a); env = (1 - Math.exp(-(t + 1e-4) / atk)) * (.72 * Math.exp(-t / d1) + .28 * Math.exp(-t / d2)) * body; fs = s1 + (s0 - s1) * Math.exp(-t / .16); se = Math.exp(-t / ds) * sub; cp = 900 * Math.exp(-t / dc) / SR; hf = crack * Math.exp(-t / .022); fade = Math.min(1, (dur - t) / (dur * .25)); }
      const w = N(); l1 += a * (w - l1); l2 += a * (l1 - l2); ph += 6.2832 * fs / SR; if (R() < cp) c += (.35 + .65 * R()) * (R() < .8 ? 1 : -1); c *= .982; const t = i / SR, nw = t < .005 ? (1 - 2 * t / .005) * crack * 1.6 : 0;
      d[i] = (Math.tanh((l2 * k * env + Math.sin(ph) * se + c * crackle * env * 1.6) * drive) + nw + w * hf * .8) * fade;
    }
    const dry = d.slice(); for (const [s, g, lp] of echo) { const o = (s * (1 + (ch ? .07 : -.05))) * SR | 0, q = 1 - Math.exp(-6.2832 * lp / SR); let y = 0; for (let i = o; i < n; i++) { y += q * (dry[i - o] - y); d[i] += y * g; } }
    out.push(d);
  }
  return norm(out);
}
function norm(ch, peak = .98) { let m = 1e-6; for (const d of ch) for (const x of d) m = Math.max(m, Math.abs(x)); for (const d of ch) for (let i = 0; i < d.length; i++) d[i] *= peak / m; return ch; }
// many small sounds scattered in time: falling soil, splintering wood
function scatter(dur, count, one, bias = 1) { const n = dur * SR | 0, out = [new Float32Array(n), new Float32Array(n)]; for (let k = 0; k < count; k++) { const at = (R() ** bias * (dur - .25)) * SR | 0, pan = R(), v = one(k / count); for (let i = 0; i < v.length && at + i < n; i++) { out[0][at + i] += v[i] * Math.sqrt(1 - pan); out[1][at + i] += v[i] * Math.sqrt(pan); } } return norm(out); }
const grain = (len, f, dec, tone = 0) => { const n = len * SR | 0, d = new Float32Array(n), a = 1 - Math.exp(-6.2832 * f / SR); let y = 0, z = 0; for (let i = 0; i < n; i++) { const w = N(); y += a * (w - y); z += .25 * a * (y - z); d[i] = ((y - z) / Math.sqrt(a) + tone * Math.sin(i / SR * 6.2832 * f * (1 - .35 * i / n))) * Math.exp(-i / SR / dec) * Math.min(1, i / 12); } return d; };
// something heavy and hot arriving: a falling howl that swells and stops dead when it lands
function incoming(dur, f0, f1, noise) { const n = dur * SR | 0, d = new Float32Array(n), e = new Float32Array(n); let ph = 0, b1 = 0, b2 = 0; for (let i = 0; i < n; i++) { const u = i / n, f = f1 + (f0 - f1) * (1 - u) ** .7, w = 2 * Math.sin(Math.PI * f / SR); b1 += w * (N() - b1 * .16 - b2); b2 += w * b1; ph += 6.2832 * f / SR; const env = u ** 2.6 * Math.min(1, (1 - u) * 60), x = Math.tanh((b1 * noise * .5 + Math.sin(ph + .6 * Math.sin(ph * .503)) * (1 - noise) * (.7 + .3 * Math.sin(u * dur * 170))) * 1.8) * env; d[i] = x; e[i] = x * .9; } return norm([d, e]); }
// a fragment going past the head
function whizz(dur, f) { const n = dur * SR | 0, L = new Float32Array(n), Q = new Float32Array(n); let b1 = 0, b2 = 0; for (let i = 0; i < n; i++) { const u = i / n - .45, dop = f * (1 - .55 * Math.tanh(u * 9)), w = 2 * Math.sin(Math.PI * Math.min(dop, 7000) / SR); b1 += w * (N() - b1 * .10 - b2); b2 += w * b1; const e = Math.exp(-((u * 6.5) ** 2)) * (.65 + .35 * Math.sin(i / SR * 240)), p = .5 + .5 * Math.tanh(u * 7); L[i] = b1 * e * Math.sqrt(1 - p); Q[i] = b1 * e * Math.sqrt(p); } return norm([L, Q]); }
function heart() { const n = 1.02 * SR | 0, d = new Float32Array(n); for (const [at, g] of [[0, 1], [.27, .7]]) for (let i = 0, o = at * SR | 0; i < .22 * SR; i++) { const t = i / SR; d[o + i] += Math.tanh(Math.sin(6.2832 * (52 * t - 60 * t * t)) * 2.2) * g * Math.exp(-t / .055) * Math.min(1, i / 90); } return norm([d, d.slice()]); }
function breath() { const dur = 2.7, n = dur * SR | 0, d = new Float32Array(n); let a1 = 0, a2 = 0, c1 = 0, c2 = 0; for (let i = 0; i < n; i++) { const t = i / SR, inh = t < 1.05, u = inh ? t / 1.05 : (t - 1.2) / 1.25, e = u > 0 && u < 1 ? Math.sin(Math.PI * u ** (inh ? 1.25 : .6)) ** 1.5 * (1 + .25 * Math.sin(t * 61) * Math.sin(t * 7)) : 0, w = N(), f = 2 * Math.sin(Math.PI * (inh ? 1750 : 880) / SR), g = 2 * Math.sin(Math.PI * (inh ? 3100 : 2100) / SR); a1 += f * (w - a1 * .5 - a2); a2 += f * a1; c1 += g * (w - c1 * .6 - c2); c2 += g * c1; d[i] = (a1 + c1 * .5) * e * (inh ? .8 : 1); } return norm([d, d.slice()]); }

const RECIPES = {
  blast: () => boom({ dur: 9, f0: 7500, f1: 260, tf: .8, d1: 1.5, d2: 4.6, body: 1.15, drive: 4.2, sub: 1.1, s0: 120, s1: 24, ds: 2.2, crack: 1.3, crackle: .8, dc: 2.2, echo: [[.31, .5, 1400], [.74, .42, 900], [1.45, .38, 600], [2.5, .3, 420], [3.8, .22, 320]] }),
  heavy0: () => boom({ dur: 4.2, f0: 8000, f1: 270, tf: .22, d1: .42, d2: 1.5, drive: 4, sub: 1.1, s0: 135, s1: 28, ds: .8, crack: 1.3, crackle: .8, dc: .7, echo: [[.19, .45, 1800], [.47, .36, 1000], [.95, .3, 620], [1.7, .22, 400]] }),
  heavy1: () => boom({ dur: 4.4, f0: 6500, f1: 220, tf: .28, d1: .55, d2: 1.7, drive: 4.6, sub: 1.2, s0: 105, s1: 25, ds: 1.0, crack: 1.1, crackle: .6, dc: .9, echo: [[.26, .42, 1500], [.61, .36, 900], [1.2, .28, 520], [2.0, .2, 380]] }),
  heavy2: () => boom({ dur: 3.9, f0: 9500, f1: 330, tf: .17, d1: .34, d2: 1.3, drive: 3.6, sub: 1, s0: 150, s1: 33, ds: .65, crack: 1.6, crackle: 1, dc: .55, echo: [[.14, .5, 2400], [.39, .38, 1200], [.83, .3, 700], [1.5, .2, 450]] }),
  small0: () => boom({ dur: 1.5, f0: 9500, f1: 420, tf: .06, d1: .11, d2: .42, drive: 3.2, sub: .8, s0: 190, s1: 52, ds: .2, crack: 1.7, crackle: .6, dc: .2, echo: [[.11, .35, 2600], [.29, .24, 1300]] }),
  small1: () => boom({ dur: 1.4, f0: 11000, f1: 420, tf: .035, d1: .08, d2: .36, drive: 3, sub: .6, s0: 230, s1: 64, ds: .15, crack: 2, crackle: .8, dc: .16, echo: [[.08, .38, 3200], [.22, .26, 1700]] }),
  small2: () => boom({ dur: 1.6, f0: 7000, f1: 240, tf: .07, d1: .15, d2: .5, drive: 3.6, sub: 1, s0: 165, s1: 44, ds: .28, crack: 1.3, crackle: .5, dc: .25, echo: [[.15, .33, 2000], [.37, .22, 1000]] }),
  far0: () => boom({ dur: 6, f0: 2000, f1: 170, tf: .6, d1: 1.1, d2: 2.8, atk: .02, drive: 3.4, sub: .9, s0: 85, s1: 27, ds: 1.6, crack: 0, crackle: .5, dc: 1.6, echo: [[.4, .5, 600], [1.0, .42, 420], [1.9, .32, 300]] }),
  far1: () => boom({ dur: 6.5, f0: 1500, f1: 140, tf: .8, d1: 1.4, d2: 3, atk: .035, drive: 3.8, sub: 1, s0: 74, s1: 24, ds: 1.9, crack: 0, crackle: .35, dc: 2, echo: [[.55, .5, 500], [1.3, .4, 360], [2.3, .3, 260]] }),
  thud: () => boom({ dur: .9, f0: 1500, f1: 90, tf: .04, d1: .07, d2: .25, drive: 2.6, sub: 1.3, s0: 125, s1: 48, ds: .13, crack: .15, crackle: .2, dc: .1, atk: .002 }),
  soil: () => scatter(3.4, 330, () => { const b = R() ** 5; return grain(.05 + .12 * b, 600 + 3600 * R() * (1 - b), .006 + .035 * b, b * 1.5).map(x => x * (.12 + b)); }, .8),
  wood: () => scatter(3.2, 60, u => { const b = R() ** 2; return grain(.06 + .3 * b, 500 + 2600 * R(), .01 + .06 * b, .9).map(x => x * (.25 + b) * (1.2 - u * .6)); }, 1.5),
  in0: () => incoming(1.5, 1500, 420, .55), in1: () => incoming(1.1, 2900, 1050, .45), in2: () => incoming(1.9, 620, 170, .85),
  fly0: () => whizz(.75, 2300), fly1: () => whizz(.6, 3400), fly2: () => whizz(1, 1250), heart, breath,
};

// Field recordings for the living forest and the fire; the event itself is synthesised, because nobody has recorded one.
// Sound obeys distance: the ground wave is heard first, then the air blast, and every strike arrives late by its range.
export class Audio {
  constructor(base) { this.base = base; this.vol = 1; this.ready = false; this.next = 4; this.lastT = null; this.raw = {}; this.pcm = {}; this.B = {}; this.live = 0; }
  prefetch(onBytes) {
    const net = FILES.map(async f => { try { const r = await fetch(`${this.base}s_${f}.mp3`); this.raw[f] = await r.arrayBuffer(); onBytes?.(this.raw[f].byteLength); } catch { onBytes?.(0); } });
    const syn = (async () => { for (const k in RECIPES) { this.pcm[k] = RECIPES[k](); await new Promise(f => setTimeout(f, 0)); } })(); return this.pre = Promise.all([...net, syn]);
  }
  async start() { // must be called from a user gesture
    if (this.ctx) { this.ctx.resume?.(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; let c; try { c = this.ctx = new AC({ latencyHint: 'playback' }); c.resume?.(); } catch { return; }
    const G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }; this.G = G;
    // master: gentle compression with an attack slow enough to let each crack through, then a soft ceiling just below full scale
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -13; comp.knee.value = 8; comp.ratio.value = 3.5; comp.attack.value = .014; comp.release.value = .2;
    const lim = this.lim = c.createWaveShaper(), cv = new Float32Array(4097); for (let i = 0; i < 4097; i++) cv[i] = Math.tanh((i / 2048 - 1) * 3.4) * .97; lim.curve = cv; lim.oversample = '2x'; const pre = G(.40, lim); comp.connect(pre); lim.connect(c.destination);
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 42; hp.Q.value = .6; const pk = c.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 750; pk.Q.value = .45; pk.gain.value = 6; hp.connect(pk); pk.connect(comp); this.master = G(this.vol, hp); /* sub-bass that no small speaker can play only eats headroom */ this.ears = c.createBiquadFilter(); this.ears.type = 'lowpass'; this.ears.frequency.value = 20000; this.ears.Q.value = .3; this.ears.connect(this.master); this.life = G(0, this.ears); this.duck = G(1, this.ears); this.ev = G(.5, this.duck); this.hit = G(1, this.ears); this.body = G(1, this.master);
    const sr = c.sampleRate, noise = (sec, brown) => { const n = Math.floor(sec * sr), b = c.createBuffer(2, n, sr); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brown) { y = y * .996 + w * .06; d[i] = y * 1.9; } else d[i] = w; } b.from = this.seam(d, sr * .4 | 0); } return b; };
    const loop = (buf, to, v = 0) => { const s = c.createBufferSource(), g = G(v, to); s.buffer = buf; s.loop = true; s.loopStart = buf.from || 0; s.loopEnd = buf.duration; s.connect(g); s.start(0, Math.random() * buf.duration); return { s, g: g.gain, r: s.playbackRate }; }; this.white = noise(4, false); this.brown = noise(9, true); const flt = (type, f, to, Q = .5) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; b.connect(to); return b; }; this.flt = flt;
    const sat = c.createWaveShaper(), sv = new Float32Array(1025); for (let i = 0; i < 1025; i++) sv[i] = Math.tanh((i / 512 - 1) * 5) * .8; sat.curve = sv; sat.connect(this.ev); // the rumble is overdriven for the same reason as the bangs
    this.fRum = flt('lowpass', 70, sat, .8); this.rumble = loop(this.brown, this.fRum); this.fRoar = flt('lowpass', 300, this.ev, .4); this.roarN = loop(this.brown, this.fRoar); this.fHiss = flt('bandpass', 1500, this.ev, .5); this.hiss = loop(this.white, this.fHiss); this.L = {};
    const tin = c.createOscillator(); tin.frequency.value = 3350; this.tin = G(0, this.master); tin.connect(this.tin); tin.start(); this.ready = true;
    await this.pre; for (const k in this.pcm) { const [l, r] = this.pcm[k], b = c.createBuffer(2, l.length, SR); b.copyToChannel(l, 0); b.copyToChannel(r, 1); this.B[k] = b; } this.pcm = {}; this.heart = loop(this.B.heart, this.body); this.breath = loop(this.B.breath, this.body);
    await Promise.all(Object.entries(this.raw).map(async ([k, a]) => { try { const b = await c.decodeAudioData(a); for (let i = 0; i < b.numberOfChannels; i++) if (['chorus', 'marsh', 'wind', 'fire', 'roar'].includes(k)) b.from = this.seam(b.getChannelData(i), Math.min(b.length * .2, 1.5 * b.sampleRate) | 0); this.raw[k] = null; if (['chorus', 'marsh'].includes(k)) this.L[k] = loop(b, this.life); else if (['wind', 'fire', 'roar'].includes(k)) this.L[k] = loop(b, this.ev); else (this.calls ??= {})[k] = b; } catch { } }));
  }
  seam(d, m) { const n = d.length; for (let i = 0; i < m; i++) { const t = i / m, a = Math.cos(t * 1.5708), b = Math.sin(t * 1.5708); d[n - m + i] = d[n - m + i] * a + d[i] * b; } return m / this.ctx.sampleRate; }
  // one rendered sound: gain, pitch, position, air absorption
  play(name, { g = 1, rate = 1, pan = 0, lp = 0, t = 0, to } = {}) {
    const b = this.B[name]; if (!b || this.live > 40) return; const c = this.ctx, n = c.currentTime + t, s = c.createBufferSource(), a = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.playbackRate.value = rate * (this.pr || 1); a.gain.value = g; p.pan.value = cl(pan, -1, 1); let last = s; if (lp && lp < 15000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; s.connect(f); last = f; } last.connect(a).connect(p).connect(to || this.hit); s.start(n); this.live++; s.onended = () => { this.live--; p.disconnect(); };
  }
  // the beds give way for a moment, which is what makes a bang feel like one
  dip(k, t = 0, back = .5) { const p = this.duck.gain, n = this.ctx.currentTime + t; p.setTargetAtTime(1 - cl(k, 0, .9), n, .012); p.setTargetAtTime(1, n + .10 + .25 * k, back); }
  // stop everything still ringing after a jump in time
  flush() { if (!this.ready) return; const c = this.ctx, h = this.hit; h.gain.setTargetAtTime(0, c.currentTime, .03); setTimeout(() => h.disconnect(), 250); this.hit = this.G(1, this.ears); this.duck.gain.cancelScheduledValues(c.currentTime); this.duck.gain.setTargetAtTime(1, c.currentTime, .05); this.lastT = null; }
  foot(run, burnt) { if (!this.ready || this.off || !this.B.soil) return; const c = this.ctx, n = c.currentTime, s = c.createBufferSource(), f = this.flt('lowpass', burnt ? 1500 : 2600 + Math.random() * 1500, this.ears), g = this.G(0, f), d = run ? .13 : .17; s.buffer = this.white; s.connect(g); s.playbackRate.value = .8 + Math.random() * .4; g.gain.setValueAtTime(.0001, n); g.gain.exponentialRampToValueAtTime(run ? .055 : .034, n + .02); g.gain.exponentialRampToValueAtTime(.0001, n + d); s.start(n, Math.random() * 3); s.stop(n + d + .02); s.onended = () => f.disconnect(); }
  // the player's own body meeting the ground
  fall(k = 1) { if (!this.ready || this.off) return; this.play('thud', { g: 1.5 * k, rate: .9 + Math.random() * .2, to: this.body }); this.play('soil', { g: .7 * k, rate: 1.1 }); }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, .05); }
  suspend(on) { this.off = on; if (this.ctx) (on ? this.ctx.suspend() : this.ctx.resume())?.catch?.(() => { }); }

  update(dt, sim, cam, yaw, forest, daze = 0) {
    if (!this.ready || this.off) return; const c = this.ctx, n = c.currentTime, set = (p, v, k = .12) => p.setTargetAtTime(v, n, k), run = sim.running, t = run ? sim.t : -1e9, age = run ? sim.age : -1e9, L = this.L, rate = run ? sim.p.rate : 1, pr = this.pr = rate < 1 ? Math.pow(rate, .5) : 1;
    // the living forest: falls silent while the light in the sky grows, and never comes back
    const calm = run ? ss(-6, -34, t) : 1, wind = 1 - .55 * ss(-30, -4, t) * (t < 0 ? 1 : 0); set(this.life.gain, .38 * calm, .8); if (L.chorus) set(L.chorus.g, .24 + .18 * forest, .5); if (L.marsh) set(L.marsh.g, .08 * (1 - forest), .5);
    if (L.wind) { set(L.wind.g, age > 0 ? .22 + 1.8 * Math.exp(-age / 9) : (.13 + .10 * forest) * wind, age > 0 ? .1 : .4); set(L.wind.r, (age > 0 ? .7 : 1) * pr); }
    if (this.calls && calm > .5) { this.next -= dt; if (this.next < 0) { this.next = 5 + Math.random() * 13; const k = Object.keys(this.calls), b = this.calls[k[(Math.random() * k.length) | 0]], s = c.createBufferSource(), p = c.createPanner(), a = Math.random() * 6.28, f = this.flt('lowpass', 2500 + 5000 * Math.random(), p); s.buffer = b; p.panningModel = 'equalpower'; p.positionX.value = Math.sin(a) * 3; p.positionZ.value = -Math.cos(a) * 3; p.refDistance = 3; const g = this.G(.08 + .3 * Math.random() ** 2, f); s.connect(g); p.connect(this.life); s.start(); s.onended = () => { p.disconnect(); f.disconnect(); }; } }
    // A shock front outruns its own noise, so the air goes still just before it lands. Then everything at once.
    const post = run && t > 0, burn = post ? sim.burn : 0, dust = ss(0, .25, age), hush = age < 0 && age > -3 ? 1 - .93 * ss(-1.5, -.25, age) : 1, fire = burn * (age > 0 ? .5 + .5 * Math.exp(-age / 60) : .85) * hush; if (L.fire) { set(L.fire.g, fire * 1.0, .2); set(L.fire.r, pr); }
    const seis = post ? ss(-.3, .5, t - .29 * sim.Tb) * (age > 0 ? Math.exp(-age / 9) : .8 + .2 * Math.sin(t * 2.3)) * hush : 0, bl = age > 0 ? 1.25 * Math.exp(-age / 3) + .62 * Math.exp(-age / 14) + .14 * Math.exp(-age / 60) + .05 : 0, re = post ? sim.v.re : 0;
    set(this.rumble.g, 1.5 * seis + 1.1 * bl + .22 * re + (t < 0 && t > -5 ? .2 * ss(-5, 0, t) : 0), age > 0 && age < .4 ? .01 : .06); set(this.fRum.frequency, 78 + 70 * bl + 50 * seis); set(this.rumble.r, pr); set(this.roarN.g, 3.4 * bl + 1.3 * seis + .20 * re, age > 0 && age < .3 ? .008 : .07); set(this.fRoar.frequency, 240 + 260 * seis + 3200 * bl + 300 * re, .05); set(this.roarN.r, pr); set(this.hiss.g, 1.5 * bl * bl + .035 * burn * (age < 0 ? hush : 0) + .03 * re, .05); set(this.fHiss.frequency, 700 + 2600 * bl, .1); if (L.roar) { set(L.roar.g, 2.0 * bl + .18 * re, .05); set(L.roar.r, .7 * pr); }
    // hearing: threshold shift after the overpressure, ringing, then recovery in time for the ejecta; pulse and breath are heard from inside
    const deaf = age > 1.3 && age < 60 ? Math.exp(-(age - 1.3) / 6) : 0; this.ring = Math.max(0, (this.ring || 0) - dt / 3.5); const df = Math.max(deaf, .55 * this.ring); set(this.ears.frequency, 20000 * Math.pow(.05, df), .12); set(this.tin.gain, .022 * df, .3);
    if (this.heart) { set(this.heart.g, .85 * daze * (1 - dust * .0), .3); set(this.heart.r, 1.15 + .35 * daze, .5); set(this.breath.g, .34 * daze, .3); }
    // one-shots fire when event time crosses them, not when the user scrubs over them
    const p = this.lastT; if (p !== null && t > p && t - p < .6 * Math.max(1, rate)) {
      const x = q => p < q && t >= q, V = Math.random, far = () => V() < .5 ? 'far0' : 'far1', heavy = () => 'heavy' + (V() * 3 | 0), small = () => 'small' + (V() * 3 | 0);
      if (x(.02)) this.play('wood', { g: .22, rate: 2.2, lp: 9000 }); // leaves flash to steam: heard with the light, not after it
      if (x(.29 * sim.Tb)) { this.dip(.6); this.play('heavy1', { g: 1.25, rate: .62 }); this.play('far1', { g: 1.2, rate: .8, t: .12 }); this.play('wood', { g: .8, t: .5 }); this.play('wood', { g: .6, rate: .8, t: 2.6, pan: -.4 }); }
      if (x(sim.Tb)) { this.play('blast', { g: 4.2 }); this.play('heavy2', { g: 3.4 }); this.play('small1', { g: 3, rate: .8 }); this.play('heavy1', { g: 1.5, rate: .55, t: .16 }); this.play('wood', { g: 1.5, rate: .8, t: .05 }); this.play('wood', { g: 1.2, rate: 1.1, t: .7, pan: .5 }); this.play('wood', { g: 1.0, rate: .65, t: 1.9, pan: -.5 }); for (let i = 0; i < 9; i++) this.play('fly' + (i % 3), { g: .9, rate: .7 + V() * .7, pan: V() * 1.4 - .7, t: .1 + V() * 3.6 }); for (let i = 0; i < 6; i++) this.play(small(), { g: .5 + .5 * V(), rate: .7 + V() * .5, pan: V() * 2 - 1, t: .5 + V() * 4.5 }); this.play('soil', { g: 1, t: 2.2 }); }
      for (const h of sim.hits) {
        const d = Math.hypot(h.x - cam.x, h.z - cam.z), at = h.t + d / 343, near = d < 260; if (at < p - 2 || at > t + 3) continue; const pan = Math.sin(Math.atan2(h.x - cam.x, -(h.z - cam.z)) + yaw) * .85;
        if (h.small) { const k = 1 / (1 + d / 26); if (d < 45 && h.az > -.1 && x(at - 1.1 / pr)) this.play('in1', { g: .75 * k, rate: .85 + V() * .5, pan }); if (x(at)) { this.dip(.35 * k, 0, .2); this.play(small(), { g: 1.7 * k, rate: .8 + V() * .45, pan, lp: 14000 * Math.exp(-d / 60) }); if (d < 30) { this.play('fly' + (V() * 3 | 0), { g: 1.1 * k, rate: .8 + V() * .6, t: .02 + V() * .15, pan: -pan * .4 }); this.play('soil', { g: .6 * k, rate: 1.3, t: .35, pan: pan * .6 }); } } continue; }
        if (near && x(at - 1.6 / pr)) this.play(d < 110 ? 'in0' : 'in2', { g: d < 60 ? 1.25 : .9, rate: .94 + V() * .12, pan });
        if (!x(at)) continue; const k = cl(h.r * 16 / (d + 14), 0, 1.8);
        if (near) { this.dip(.6 + .35 * k, 0, .7); this.play(heavy(), { g: 1.7 + 1.1 * k, rate: .78 + .3 * V() - .012 * h.r, pan: pan * .6, lp: 16000 * Math.exp(-d / 220) }); this.play(far(), { g: 1.3, rate: .9 + V() * .2, t: .06, pan: pan * .3 }); this.play('soil', { g: .5 + .9 * k, rate: .9 + V() * .2, t: .7 + d / 140 }); for (let i = 0; i < 3 + 3 * k; i++) this.play('fly' + (V() * 3 | 0), { g: .35 + .6 * k, rate: .65 + V() * .8, pan: V() * 1.6 - .8, t: .05 + V() * .8 }); if (k > .8) this.ring = Math.max(this.ring, Math.min(1, k * .6)); }
        else { const q = cl(1.0 * Math.sqrt(300 / d) * (.55 + h.r / 40), .15, 1.2); this.dip(.25 * q, 0, .35); this.play(far(), { g: q, rate: .85 + V() * .4, pan: pan * .8, lp: cl(5200 * Math.exp(-d / 1300), 500, 6000) }); if (d < 900) this.play(heavy(), { g: .8 * q, rate: .7, pan: pan * .8, lp: 1800 }); }
      }
    } this.lastT = run ? t : null;
  }
}
