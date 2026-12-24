const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// Every sound is a recording; nothing is synthesised. s_ files are the living forest, wind and fire; e_ files are real cannon,
// mortar and quarry blasts, volcanic explosions, thunder, landslides and falling trees, cut and layered by tools/pack_events.py.
const LIFE = ['chorus'], BEDS = ['wind', 'fire', 'roar'], CALLS = ['raven', 'robin', 'grouse'], LOOPS = ['l_breath', 'l_quake', 'l_slide'];
const SHOTS = ['blast', 'gale', 'steps', 'fall0', 'fall1', 'heavy0', 'heavy1', 'heavy2', 'heavy3', 'small0', 'small1', 'small2', 'small3', 'far0', 'far1', 'far2', 'far3', 'rocks0', 'rocks1', 'rocks2', 'dirt0', 'dirt1', 'tree0', 'tree1', 'tree2'];
const FILES = [...[...LIFE, ...BEDS, ...CALLS].map(k => 's_' + k), ...[...LOOPS, ...SHOTS].map(k => 'e_' + k)];

// Sound obeys distance: the ground wave is heard first, then the air blast, and every strike arrives late by its range.
export class Audio {
  constructor(base) { this.base = base; this.vol = 1; this.ready = false; this.next = 4; this.lastT = null; this.B = {}; this.live = 0; this.stepN = 0; }
  // fetched and decoded while the page loads, at 32 kHz to halve the memory
  prefetch(onBytes) {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; let dec = null; try { dec = new OC(1, 1, 32000); } catch { try { dec = new OC(1, 1, 44100); } catch { } }
    return this.pre = Promise.all(FILES.map(async f => { try { const r = await fetch(`${this.base}${f}.mp3`), a = await r.arrayBuffer(); onBytes?.(a.byteLength); if (r.ok && dec) this.B[f.slice(2)] = await dec.decodeAudioData(a); } catch { onBytes?.(0); } }));
  }
  async start() { // must be called from a user gesture
    if (this.ctx) { this.ctx.resume?.(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; let c; try { c = this.ctx = new AC({ latencyHint: 'playback' }); c.resume?.(); } catch { return; }
    const G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }; this.G = G;
    // master: gentle compression with an attack slow enough to let each crack through, then a soft ceiling just below full scale
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -9; comp.knee.value = 8; comp.ratio.value = 2.5; comp.attack.value = .02; comp.release.value = .16;
    const lim = this.lim = c.createWaveShaper(), cv = new Float32Array(4097); for (let i = 0; i < 4097; i++) cv[i] = Math.tanh((i / 2048 - 1) * 3.4) * .97; lim.curve = cv; lim.oversample = '2x'; const pre = G(.34, lim); comp.connect(pre); lim.connect(c.destination);
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 42; hp.Q.value = .6; const pk = c.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 750; pk.Q.value = .45; pk.gain.value = 6; hp.connect(pk); pk.connect(comp); this.master = G(this.vol, hp); /* sub-bass that no small speaker can play only eats headroom */ this.ears = c.createBiquadFilter(); this.ears.type = 'lowpass'; this.ears.frequency.value = 20000; this.ears.Q.value = .3; this.ears.connect(this.master); this.life = G(0, this.ears); this.duck = G(1, this.ears); this.ev = G(.5, this.duck); this.hit = G(1, this.ears); this.body = G(1, this.master);
    const loop = (buf, to, v = 0) => { const s = c.createBufferSource(), g = G(v, to); s.buffer = buf; s.loop = true; s.loopStart = buf.from || 0; s.loopEnd = buf.duration; s.connect(g); s.start(0, (buf.from || 0) + Math.random() * (buf.duration - (buf.from || 0))); return { s, g: g.gain, r: s.playbackRate }; }; const flt = (type, f, to, Q = .5) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; b.connect(to); return b; }; this.flt = flt;
    this.fQuake = flt('lowpass', 400, this.ev); this.fSlide = flt('lowpass', 900, this.ev); this.L = {}; this.ready = true; await this.pre;
    for (const k of [...LIFE, ...BEDS]) { const b = this.B[k]; if (!b) continue; for (let i = 0; i < b.numberOfChannels; i++) b.from = this.seam(b.getChannelData(i), Math.min(b.length * .2, 1.5 * b.sampleRate) | 0, b.sampleRate); this.L[k] = loop(b, LIFE.includes(k) ? this.life : this.ev); }
    for (const [k, to] of [['l_breath', this.body], ['l_quake', this.fQuake], ['l_slide', this.fSlide]]) if (this.B[k]) this.L[k.slice(2)] = loop(this.B[k], to);
  }
  seam(d, m, sr) { const n = d.length; for (let i = 0; i < m; i++) { const t = i / m, a = Math.cos(t * 1.5708), b = Math.sin(t * 1.5708); d[n - m + i] = d[n - m + i] * a + d[i] * b; } return m / sr; }
  // one rendered sound: gain, pitch, position, air absorption
  play(name, { g = 1, rate = 1, pan = 0, lp = 0, t = 0, to } = {}) {
    const b = this.B[name]; if (!b || this.live > 40) return; const c = this.ctx, n = c.currentTime + t, s = c.createBufferSource(), a = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.playbackRate.value = rate * (this.pr || 1); a.gain.value = g; p.pan.value = cl(pan, -1, 1); let last = s; if (lp && lp < 15000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; s.connect(f); last = f; } last.connect(a).connect(p).connect(to || this.hit); s.start(n); this.live++; s.onended = () => { this.live--; p.disconnect(); };
  }
  // the beds give way for a moment, which is what makes a bang feel like one
  dip(k, t = 0, back = .5) { const p = this.duck.gain, n = this.ctx.currentTime + t; p.setTargetAtTime(1 - cl(k, 0, .9), n, .012); p.setTargetAtTime(1, n + .10 + .25 * k, back); }
  // stop everything still ringing after a jump in time
  flush() { if (!this.ready) return; const c = this.ctx, h = this.hit; h.gain.setTargetAtTime(0, c.currentTime, .03); setTimeout(() => h.disconnect(), 250); this.hit = this.G(1, this.ears); this.duck.gain.cancelScheduledValues(c.currentTime); this.duck.gain.setTargetAtTime(1, c.currentTime, .05); this.lastT = null; }
  foot(run, burnt) { const b = this.B.steps; if (!this.ready || this.off || !b) return; const c = this.ctx, s = c.createBufferSource(), f = this.flt('lowpass', burnt ? 1800 : 5200, this.ears), g = this.G((run ? .26 : .15) * (.8 + .4 * Math.random()), f); s.buffer = b; s.playbackRate.value = (run ? 1.08 : .96) + Math.random() * .1; s.connect(g); this.stepN = (this.stepN + 1 + (Math.random() * 3 | 0)) % 8; s.start(0, .02 + this.stepN * .5, .43); s.onended = () => f.disconnect(); }
  // the player's own body meeting the ground
  fall(k = 1) { if (!this.ready || this.off) return; this.play(k > .7 ? 'fall1' : 'fall0', { g: 1.3 * k, rate: .88 + Math.random() * .1, to: this.body }); }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, .05); }
  suspend(on) { this.off = on; if (this.ctx) (on ? this.ctx.suspend() : this.ctx.resume())?.catch?.(() => { }); }

  update(dt, sim, cam, yaw, forest, daze = 0) {
    if (!this.ready || this.off) return; const c = this.ctx, n = c.currentTime, set = (p, v, k = .12) => p.setTargetAtTime(v, n, k), run = sim.running, t = run ? sim.t : -1e9, age = run ? sim.age : -1e9, L = this.L, rate = run ? sim.p.rate : 1, pr = this.pr = rate < 1 ? Math.pow(rate, .5) : 1;
    // the living forest: falls silent while the light in the sky grows, and never comes back
    const calm = run ? ss(-6, -34, t) : 1, wind = 1 - .55 * ss(-30, -4, t) * (t < 0 ? 1 : 0); set(this.life.gain, .9 * calm, .8); if (L.chorus) set(L.chorus.g, .24 + .18 * forest, .5);
    if (L.wind) { set(L.wind.g, age > 0 ? .13 + 1.5 * Math.exp(-age / 6) : (.22 + .14 * forest) * wind, age > 0 ? .1 : .4); set(L.wind.r, (age > 0 ? .7 : 1) * pr); }
    if (calm > .5 && this.B.raven) { this.next -= dt; if (this.next < 0) { this.next = 5 + Math.random() * 13; const b = this.B[CALLS[Math.random() * 3 | 0]]; if (!b) return; const s = c.createBufferSource(), p = c.createPanner(), a = Math.random() * 6.28, f = this.flt('lowpass', 2500 + 5000 * Math.random(), p); s.buffer = b; p.panningModel = 'equalpower'; p.positionX.value = Math.sin(a) * 3; p.positionZ.value = -Math.cos(a) * 3; p.refDistance = 3; const g = this.G(.08 + .3 * Math.random() ** 2, f); s.connect(g); p.connect(this.life); s.start(); s.onended = () => { p.disconnect(); f.disconnect(); }; } }
    // A shock front outruns its own noise, so the air goes still just before it lands. Then everything at once.
    const post = run && t > 0, burn = post ? sim.burn : 0, dust = ss(0, .25, age), hush = age < 0 && age > -3 ? 1 - .93 * ss(-1.5, -.25, age) : 1, fire = burn * (age > 0 ? .5 + .5 * Math.exp(-age / 60) : .85) * hush; if (L.fire) { set(L.fire.g, fire * 1.0, .2); set(L.fire.r, pr); }
    const seis = post ? ss(-.3, .5, t - .29 * sim.Tb) * (age > 0 ? Math.exp(-age / 9) : .8 + .2 * Math.sin(t * 2.3)) * hush : 0, bl = age > 0 ? 1.35 * Math.exp(-age / 2.2) + .42 * Math.exp(-age / 8) + .10 * Math.exp(-age / 40) + .03 : 0, re = post ? sim.v.re : 0;
    if (L.quake) { set(L.quake.g, .62 * seis + .30 * bl + .02 * re + (t < 0 && t > -5 ? .12 * ss(-5, 0, t) : 0), age > 0 && age < .4 ? .01 : .06); set(this.fQuake.frequency, 320 + 900 * bl + 300 * seis); set(L.quake.r, pr); }
    if (L.slide) { set(L.slide.g, .62 * seis + .55 * bl + .02 * re, age > 0 && age < .3 ? .008 : .07); set(this.fSlide.frequency, 500 + 1500 * seis + 3500 * bl + 500 * re, .05); set(L.slide.r, (age > 0 ? .85 : .75) * pr); } if (L.roar) { set(L.roar.g, .8 * bl + .02 * re, .05); set(L.roar.r, .7 * pr); }
    // hearing: dulled after the overpressure, recovered in time for the ejecta. The player's own breath is heard from inside
    const deaf = age > 1.3 && age < 60 ? Math.exp(-(age - 1.3) / 6) : 0; this.ring = Math.max(0, (this.ring || 0) - dt / 3.5); set(this.ears.frequency, 20000 * Math.pow(.05, Math.max(deaf, .55 * this.ring)), .12); if (L.breath) set(L.breath.g, .30 * daze * ss(.8, 2.2, age > 0 && age < 30 ? age : 9), .3);
    // one-shots fire when event time crosses them, not when the user scrubs over them
    const p = this.lastT; if (p !== null && t > p && t - p < .6 * Math.max(1, rate)) {
      const x = q => p < q && t >= q, V = Math.random, pick = (k, n) => k + (V() * n | 0), far = () => pick('far', 4), heavy = () => pick('heavy', 4), small = () => pick('small', 4);
      if (x(.29 * sim.Tb)) { this.dip(.5); this.play('heavy1', { g: 1.2, rate: .62 }); this.play('far1', { g: 1.2, rate: .8, t: .12 }); this.play('rocks0', { g: .8, t: .4 }); this.play('tree2', { g: .6, t: 1.6, pan: .4 }); this.play('tree0', { g: .6, rate: .85, t: 3.2, pan: -.4 }); }
      if (x(sim.Tb)) { this.play('blast', { g: 3.2 }); this.play('heavy2', { g: 2.6, rate: .9 }); this.play('small0', { g: 2.2, rate: .85 }); this.play('heavy1', { g: 1.6, rate: .6, t: .16 }); this.play('gale', { g: .6, t: .1 }); this.play('tree0', { g: 1, rate: .9, t: .1 }); this.play('tree2', { g: 1, t: .9, pan: .5 }); this.play('tree1', { g: 1.1, rate: .85, t: 1.9, pan: -.5 }); this.play('rocks1', { g: .5, t: 1.4 }); for (let i = 0; i < 4; i++) this.play(pick('tree', 3), { g: .5 + .5 * V(), rate: .75 + V() * .3, pan: V() * 2 - 1, t: 2 + V() * 5 }); }
      for (const h of sim.hits) {
        const d = Math.hypot(h.x - cam.x, h.z - cam.z), at = h.t + d / 343, near = d < 260; if (at < p - 2 || at > t + 3) continue; const pan = Math.sin(Math.atan2(h.x - cam.x, -(h.z - cam.z)) + yaw) * .85;
        if (h.small) { const k = 1 / (1 + d / 26); if (x(at)) { this.dip(.35 * k, 0, .2); this.play(small(), { g: 1.7 * k, rate: .8 + V() * .45, pan, lp: 14000 * Math.exp(-d / 60) }); if (d < 34) this.play(pick('dirt', 2), { g: .5 * k, rate: .9 + V() * .25, t: .10 + d / 200, pan: pan * .6 }); } continue; }
        if (!x(at)) continue; const k = cl(h.r * 16 / (d + 14), 0, 1.8);
        if (near) { this.dip(.6 + .35 * k, 0, .7); this.play(heavy(), { g: 1.8 + 1.1 * k, rate: .78 + .3 * V() - .012 * h.r, pan: pan * .6, lp: 16000 * Math.exp(-d / 220) }); this.play(far(), { g: .55, rate: .9 + V() * .2, t: .06, pan: pan * .3 }); this.play(pick('rocks', 3), { g: .25 + .5 * k, rate: .85 + V() * .2, t: .3 + d / 200 }); if (k > .6) this.play(pick('dirt', 2), { g: .7 * k, rate: .8, t: .12, pan: -pan * .4 }); if (k > .8) this.ring = Math.max(this.ring, Math.min(1, k * .6)); }
        else { const q = cl(.62 * Math.sqrt(300 / d) * (.55 + h.r / 40), .08, .75); this.dip(.25 * q, 0, .35); this.play(far(), { g: q, rate: .85 + V() * .4, pan: pan * .8, lp: cl(5200 * Math.exp(-d / 1300), 500, 6000) }); if (d < 900) this.play(heavy(), { g: .8 * q, rate: .7, pan: pan * .8, lp: 1800 }); }
      }
    } this.lastT = run ? t : null;
  }
}
