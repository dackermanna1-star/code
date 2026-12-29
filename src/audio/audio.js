// Sound. Voices are recordings; music, weather, effects are synthesised here.
// The theme and the organ tune were written for this game.
const SR = 32000;
const hz = m => 440 * 2 ** ((m - 69) / 12);

export class Audio {
  constructor() { this.ready = false; this.packs = {}; this.buf = new Map(); this.voice = {}; this.muted = false; this.level = 0; }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); c.resume?.();
    this.master = c.createGain(); const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; this.master.connect(comp).connect(c.destination);
    this.meter = c.createAnalyser(); this.meter.fftSize = 512; this.meterBuf = new Float32Array(512);
    this.music = c.createGain(); this.music.gain.value = .0; this.musicLP = c.createBiquadFilter(); this.musicLP.type = 'lowpass'; this.musicLP.frequency.value = 5200; this.music.connect(this.musicLP); this.musicPan = this.#panner(3.9, 1.1, -.5, 1.6); this.musicLP.connect(this.musicPan).connect(this.master);
    this.room = c.createConvolver(); this.room.buffer = this.#impulse(); const rg = c.createGain(); rg.gain.value = .16; this.room.connect(rg).connect(this.master); this.musicLP.connect(this.room);
    this.sfxBus = c.createGain(); this.sfxBus.connect(this.master); this.sfxBus.connect(this.room);
    for (const w of ['nell', 'dez', 'ottoline', 'pruitt', 'maud']) { const g = c.createGain(), p = this.#panner(0, 1.5, 0, 1.5); g.connect(p).connect(this.master); g.connect(this.room); g.connect(this.meter); this.voice[w] = { g, p, src: null }; }
    this.voice.ottoline.p.positionX.value = 4; this.voice.ottoline.p.positionZ.value = -2.4;
    this.#weather(); this.ready = true; this.tunes = this.#compose();
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, .05); }
  #panner(x, y, z, ref) { const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = .7; p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; return p; }
  listener(pos, fwd) { if (!this.ctx) return; const l = this.ctx.listener; if (l.positionX) { const t = this.ctx.currentTime; l.positionX.setTargetAtTime(pos.x, t, .03); l.positionY.setTargetAtTime(pos.y, t, .03); l.positionZ.setTargetAtTime(pos.z, t, .03); l.forwardX.setTargetAtTime(fwd.x, t, .03); l.forwardY.setTargetAtTime(fwd.y, t, .03); l.forwardZ.setTargetAtTime(fwd.z, t, .03); } else { l.setPosition(pos.x, pos.y, pos.z); l.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0); } }
  place(w, pos) { const v = this.voice[w]; if (v) { v.p.positionX.value = pos.x; v.p.positionY.value = pos.y; v.p.positionZ.value = pos.z; } }

  // ---- voice packs ----
  async load(index, onProgress) {
    this.index = index; this.wanted = index.packs.map((n, i) => i).filter(i => !Object.entries(index.clips).some(([k, c]) => c.p === i && k.startsWith('name_')));
    const total = this.wanted.reduce((s, i) => s + index.packs[i], 0); let got = 0;
    await Promise.all(this.wanted.map(async i => { const b = await this.#fetch(i, n => { got += n; onProgress?.(got / total); }); this.packs[i] = b; }));
  }
  async #fetch(i, tick = () => {}) {
    const r = await fetch(`assets/voice/pack${i}.mp3`); if (!r.ok) throw new Error(`voice pack ${i}: ${r.status}`);
    if (!r.body?.getReader) { const b = await r.arrayBuffer(); tick(b.byteLength); return b; }
    const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; tick(value.length); }
    const u = new Uint8Array(n); let o = 0; for (const p of parts) { u.set(p, o); o += p.length; } return u.buffer;
  }
  async prepareName(name) { for (const w of ['dez', 'nell']) { const c = this.index?.clips[`name_${w}_${name.toLowerCase()}`]; if (c && !this.packs[c.p]) this.packs[c.p] = await this.#fetch(c.p); } }
  has(id) { return !!this.index?.clips[id]; }
  clip(id) { return this.index?.clips[id]; }
  async #decode(id) {
    if (this.buf.has(id)) return this.buf.get(id);
    const c = this.clip(id); if (!c || !this.packs[c.p]) return null;
    const b = await this.ctx.decodeAudioData(this.packs[c.p].slice(c.o, c.o + c.n)); this.buf.set(id, b); if (this.buf.size > 60) this.buf.delete(this.buf.keys().next().value); return b;
  }
  async speak(who, id, onAir) {
    const v = this.voice[who]; if (!this.ready || !v) return; const token = v.token = {};
    let b = null; try { b = await this.#decode(id); } catch { /* the subtitle still carries the line */ } if (!b || v.token !== token) return;
    this.hush(who, .03); v.token = token; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; g.gain.value = onAir ? 1.15 : 1.0; s.connect(g).connect(v.g); s.start(); v.src = { s, g };
  }
  hush(who, t = .07) { const v = this.voice[who]; if (!v) return; v.token = null; if (v.src) { const { s, g } = v.src, n = this.ctx.currentTime; g.gain.setTargetAtTime(0, n, t); try { s.stop(n + t * 6); } catch { /* already over */ } v.src = null; } }
  vu() { if (!this.ready) return 0; this.meter.getFloatTimeDomainData(this.meterBuf); let m = 0; for (const x of this.meterBuf) m = Math.max(m, Math.abs(x)); this.level += (m - this.level) * (m > this.level ? .5 : .12); return this.level; }

  // ---- instruments ----
  #noise(sec) { const b = this.ctx.createBuffer(1, SR * sec, SR), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  #impulse() { const n = this.ctx.sampleRate * .7 | 0, b = this.ctx.createBuffer(2, n, this.ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * .45; d[i] = lp * (1 - i / n) ** 3.4; } } return b; }
  #weather() {
    const c = this.ctx, nb = this.#noise(6), mk = (f, q, g, x, y, z, rate, depth) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const a = c.createGain(); a.gain.value = g; const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = rate; lg.gain.value = depth; l.connect(lg).connect(b.frequency); l.start(); const l2 = c.createOscillator(), g2 = c.createGain(); l2.frequency.value = rate * .61; g2.gain.value = g * .5; l2.connect(g2).connect(a.gain); l2.start(); s.connect(b).connect(a).connect(this.#panner(x, y, z, 2)).connect(this.master); s.start(0, Math.random() * 5); return a; };
    this.wind = mk(420, 1.8, .085, 0, 1.8, -5, .07, 190); mk(1100, 5, .020, 3, 2, -5, .11, 420); mk(120, 1, .05, -3.8, .4, -2.7, .3, 8);
    const h = c.createOscillator(), hg = c.createGain(); h.frequency.value = 100; h.type = 'triangle'; hg.gain.value = .006; h.connect(hg).connect(this.#panner(-3.8, .4, -2.7, 1.2)).connect(this.master); h.start();
  }
  #compose() {
    const make = async (sec, build) => { const o = new OfflineAudioContext(1, SR * sec, SR), out = o.createGain(); out.connect(o.destination); build(o, out); return o.startRendering(); };
    const note = (o, out, m, t, d, v, type) => {
      if (type === 'ep') { for (const [r, a, k] of [[1, 1, 1], [2, .22, .5], [3, .07, .35], [7.02, .06, .08]]) { const s = o.createOscillator(), g = o.createGain(); s.frequency.value = hz(m) * r; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .006); g.gain.exponentialRampToValueAtTime(.0004, t + Math.max(.08, d * 1.7 * k)); s.connect(g).connect(out); s.start(t); s.stop(t + d * 1.8 + .1); } }
      if (type === 'bass') { const s = o.createOscillator(), g = o.createGain(); s.type = 'triangle'; s.frequency.value = hz(m); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(g).connect(out); s.start(t); s.stop(t + d + .05); }
      if (type === 'organ') { const g = o.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.setValueAtTime(v, t + d * .8); g.gain.linearRampToValueAtTime(0, t + d); for (const [r, a] of [[1, 1], [2.006, .5], [3, .32], [4.03, .18]]) { const s = o.createOscillator(), q = o.createGain(); s.frequency.value = hz(m) * r; q.gain.value = a; const vib = o.createOscillator(), vg = o.createGain(); vib.frequency.value = 6.4; vg.gain.value = hz(m) * .006; vib.connect(vg).connect(s.frequency); vib.start(t); vib.stop(t + d); s.connect(q).connect(g); s.start(t); s.stop(t + d + .02); } g.connect(out); }
      if (type === 'reed') { const s = o.createOscillator(), f = o.createBiquadFilter(), g = o.createGain(); s.type = 'sawtooth'; s.frequency.value = hz(m); const vib = o.createOscillator(), vg = o.createGain(); vib.frequency.value = 4.9; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(hz(m) * .009, t + d * .6); vib.connect(vg).connect(s.frequency); vib.start(t); vib.stop(t + d + .1); f.type = 'lowpass'; f.frequency.value = 1150; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .07); g.gain.setTargetAtTime(0, t + d * .82, .07); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + d + .4); }
    };
    const hiss = (o, out, t, d, v, f) => { const n = o.createBufferSource(), b = o.createBuffer(1, SR * .3, SR), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; n.buffer = b; const q = o.createBiquadFilter(), g = o.createGain(); q.type = f > 3000 ? 'highpass' : 'bandpass'; q.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0006, t + d); n.connect(q).connect(g).connect(out); n.start(t); n.stop(t + d); };
    const crackle = (o, out, sec, v) => { const b = o.createBuffer(1, SR * sec, SR), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) { d[i] = (Math.random() - .5) * .006; if (Math.random() < .00022) { const a = Math.random() ** 3 * .5; for (let k = 0; k < 26 && i + k < d.length; k++) d[i + k] += (Math.random() - .5) * a * (1 - k / 26); } } const s = o.createBufferSource(), g = o.createGain(); s.buffer = b; g.gain.value = v; s.connect(g).connect(out); s.start(); };
    // "The Small Hours": a slow waltz in F, sixteen bars, twice.
    const chords = [[41, 57, 60, 64], [38, 57, 60, 65], [43, 58, 62, 65], [36, 58, 60, 64], [45, 55, 60, 64], [38, 54, 60, 64], [43, 58, 62, 65], [36, 55, 58, 64], [41, 57, 60, 64], [40, 55, 58, 61], [38, 57, 60, 65], [34, 57, 62, 65], [41, 57, 60, 65], [38, 54, 60, 62], [43, 58, 60, 64], [41, 57, 60, 65]];
    const tune = [[0, 72, 2], [2, 69, 1], [3, 74, 2.5], [5.5, 72, .5], [6, 70, 1.5], [7.5, 74, 1.5], [9, 67, 3], [12, 76, 2], [14, 72, 1], [15, 74, 1.5], [16.5, 66, 1.5], [18, 70, 1], [19, 72, 1], [20, 74, 1], [21, 67, 2.8], [24, 69, 1], [25, 72, 1], [26, 77, 1], [27, 76, 2], [29, 73, 1], [30, 74, 2.6], [33, 69, 1], [34, 70, 1], [35, 74, 1], [36, 72, 2.4], [39, 69, 1], [40, 66, 1], [41, 69, 1], [42, 67, 1.5], [43.5, 64, 1.5], [45, 65, 3]];
    const waltz = (beat, lead, soft) => make(96 * beat, (o, out) => { out.gain.value = soft ? .8 : .72; for (let r = 0; r < 2; r++) for (let b = 0; b < 16; b++) { const t0 = (r * 48 + b * 3) * beat, c = chords[b]; note(o, out, c[0], t0, beat * 2.6, .20, 'bass'); for (const k of [1, 2]) c.slice(1).forEach((m, i) => note(o, out, m, t0 + k * beat + i * .012, beat * .9, soft ? .035 : .045, 'ep')); if (!soft) { hiss(o, out, t0 + beat, .11, .030, 5200); hiss(o, out, t0 + 2 * beat, .09, .022, 5200); } } tune.forEach(([b, m, d]) => { note(o, out, m, b * beat, d * beat, soft ? .12 : .085, lead); if (!soft) note(o, out, m + (b % 2 ? 0 : 12), (48 + b) * beat + .01, d * beat, .075, 'ep'); else if (b % 3 < 1) note(o, out, m - 12, (48 + b) * beat, d * beat, .11, lead); }); crackle(o, out, 96 * beat, soft ? .5 : 1); });
    // Three kids and a broken organ.
    const organ = () => make(32 * 4 * .218 * 2, (o, out) => { out.gain.value = .60; const q = .218, roots = [45, 45, 50, 45, 43, 50, 45, 52]; const riff = [0, 7, 10, 12, 10, 7, 12, 14]; for (let b = 0; b < 32; b++) { const root = roots[b % 8], t0 = b * 8 * q; for (let i = 0; i < 8; i++) { const t = t0 + i * q + (i % 2 ? .020 : 0); note(o, out, root - (i === 7 ? 2 : 0), t, q * .85, .15, 'bass'); hiss(o, out, t, .04, i % 2 ? .02 : .034, 7000); if (i % 4 === 2) hiss(o, out, t, .13, .15, 1700); if (i % 4 === 0 || i === 5) { const s = o.createOscillator(), g = o.createGain(); s.frequency.setValueAtTime(130, t); s.frequency.exponentialRampToValueAtTime(42, t + .1); g.gain.setValueAtTime(.32, t); g.gain.exponentialRampToValueAtTime(.001, t + .16); s.connect(g).connect(out); s.start(t); s.stop(t + .2); } if (b >= 4 && !((b * 3 + i) % 5 === 1)) note(o, out, root + 24 + riff[(i + (b % 2) * 3) % 8] + (b === 13 && i === 4 ? 1 : 0), t, q * (i % 3 === 0 ? 1.7 : .8), .058, 'organ'); } if (b % 2 === 0) [0, 4, 7].forEach(k => note(o, out, root + 12 + k, t0, q * 7, .024, 'organ')); } crackle(o, out, 32 * 4 * q * 2, .6); });
    const rain = () => make(14, (o, out) => { const b = o.createBuffer(1, SR * 14, SR), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const n = Math.random() * 2 - 1; l += (n - l) * .22; d[i] = l * .20 + (Math.random() < .0011 ? (Math.random() - .5) * .8 : 0); } const s = o.createBufferSource(), f = o.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 480; s.buffer = b; s.connect(f).connect(out); s.start(); });
    const run = () => make(1.8, (o, out) => { crackle(o, out, 1.8, 2.2); hiss(o, out, .3, .05, .26, 900); hiss(o, out, .38, .03, .12, 1600); });
    const T = { theme: waltz(.46, 'ep', false), organ: organ(), sofly: waltz(.56, 'reed', true), rain: rain(), runout: run() }; for (const k of Object.keys(T)) T[k].catch(() => null); return T;
  }
  async tune(id, { vol = .5, fade = .8 } = {}) {
    if (!this.ready) return; const c = this.ctx, key = this.tuneKey = {}; this.#stopTune(fade); if (!id || !this.tunes[id]) return; const b = await this.tunes[id].catch(() => null); if (!b || this.tuneKey !== key) return;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; if (id === 'theme') s.playbackRate.value = .997; g.gain.value = 0; g.gain.setTargetAtTime(1, c.currentTime, fade / 3); s.connect(g).connect(this.music); s.start(); this.cur = { s, g, id }; this.base = vol; this.music.gain.setTargetAtTime(vol, c.currentTime, .3);
  }
  #stopTune(fade) { if (this.cur) { const { s, g } = this.cur, n = this.ctx.currentTime; g.gain.setTargetAtTime(0, n, fade / 3); s.stop(n + fade * 2 + .1); this.cur = null; } }
  duck(on) { if (this.ready) this.music.gain.setTargetAtTime(on ? (this.base || .4) * .12 : (this.base || .4), this.ctx.currentTime, on ? .25 : .7); }

  sfx(id, at = [0, 1.2, 0]) {
    if (!this.ready) return; const c = this.ctx, t = c.currentTime + .01, p = this.#panner(...at, 1.6); p.connect(this.sfxBus); setTimeout(() => p.disconnect(), 5000);
    const env = (v, a, d, when = t) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(v, when + a); g.gain.exponentialRampToValueAtTime(.0002, when + a + d); g.connect(p); return g; };
    const thump = (f, v, d, w = t) => { const o = c.createOscillator(); o.frequency.setValueAtTime(f, w); o.frequency.exponentialRampToValueAtTime(f * .4, w + d); o.connect(env(v, .003, d, w)); o.start(w); o.stop(w + d + .1); };
    const burst = (f, q, v, d, w = t) => { const s = c.createBufferSource(); s.buffer = (this.nb ||= this.#noise(1)); const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(env(v, .002, d, w)); s.start(w, Math.random() * .5); s.stop(w + d + .1); };
    const bell = (f, v, d, w) => { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(env(v, .003, d, w)); o.start(w); o.stop(w + d + .1); };
    const K = {
      switch: () => { burst(2300, 3, .5, .03); thump(190, .35, .06); }, step: () => { thump(95, .10, .07); burst(500, 1, .035, .05); }, clunk: () => { thump(120, .8, .16); burst(900, 4, .5, .22); bell(412, .10, .7, t + .02); },
      door: () => { burst(1500, 4, .20, .05); burst(420, 1.5, .5, .9, t + .1); thump(80, .5, .2, t + 1.0); burst(700, 2, .3, .06, t + 1.0); }, doorslam: () => { burst(500, 1.2, .5, .5); thump(70, 1.1, .4, t + .45); burst(300, 1, .8, .25, t + .45); },
      pickup: () => { burst(1700, 3, .3, .04); thump(260, .2, .05, t + .05); }, hangup: () => { thump(240, .4, .07); burst(1300, 3, .35, .06); bell(1250, .04, .6, t + .02); }, needle: () => { burst(1100, 2, .35, .05); burst(3200, 1, .10, .35, t + .05); },
      ring: () => { for (let k = 0; k < 2; k++) for (let i = 0; i < 16; i++) { bell(1180, .10, .09, t + k * .55 + i * .024); bell(1490, .07, .08, t + k * .55 + i * .024 + .012); } }, ringmany: () => { for (let k = 0; k < 7; k++) for (let i = 0; i < 14; i++) bell(1180 + k % 3 * 55, .06, .09, t + k * .42 + i * .024); },
      tape: () => { thump(170, .6, .08); burst(1200, 3, .4, .05); burst(3000, .7, .05, 2.4, t + .1); }, tapeend: () => { for (let i = 0; i < 9; i++) burst(1500, 2, .22, .03, t + i * .16); thump(170, .5, .08, t + 1.5); }, heateroff: () => { thump(150, .6, .1); for (const [i, d] of [.5, .95, 1.6, 2.6].entries()) bell(900 + i * 130, .05, .12, t + d); },
      cutover: () => { burst(2000, 6, .6, .02); bell(1000, .16, .35, t + .05); }, paper: () => { for (let i = 0; i < 5; i++) burst(3400 + Math.random() * 1500, 1.2, .10, .07, t + i * .06); }, pour: () => { burst(900, 1, .16, 1.5); for (let i = 0; i < 12; i++) bell(500 + i * 28, .02, .06, t + i * .11); },
      piano: () => { const n = [[65, 69, 72], [62, 65, 69], [60, 64, 70], [65, 72, 77]][(this.pk = (this.pk || 0) + 1) % 4]; n.forEach((m, i) => { for (const [r, a] of [[1, .22], [2.001, .09], [3.004, .04], [4.01, .02]]) bell(hz(m) * r, a, 2.4 / r + .4, t + i * .16); }); },
      type: () => { burst(2600 + Math.random() * 500, 5, .045, .018); }, send: () => { burst(1800, 2, .13, .03); thump(300, .08, .04); },
    }; K[id]?.();
  }
}
