// Spatial audio: sample playback with per-room convolution reverb, wall occlusion, an ambience bed, reactive tension layers and the mall's own muzak.
import * as A from './assets.js';
import { rng, clamp, damp } from './math.js';

// decay seconds, brightness (0..1), pre-delay, early density, wet level
const VERBS = {
  hall: [3.4, 0.5, 0.03, 0.5, 0.62],
  room: [0.95, 0.55, 0.01, 0.8, 0.34],
  tile: [1.7, 0.85, 0.007, 1, 0.5],
  tight: [0.75, 0.5, 0.004, 1, 0.36],
  soft: [0.55, 0.25, 0.008, 0.5, 0.2],
  out: [1.6, 0.2, 0.06, 0.1, 0.14],
};

export class Audio {
  constructor() {
    this.ctx = null;
    this.buf = {};
    this.voices = new Set();
    this.vol = { master: 0.9, sfx: 1, music: 0.7, amb: 0.8 };
    this.pos = { x: 0, y: 0, z: 0 };
    this.room = 0;
    this.muted = false;
    this.stats = { played: 0 };
    this.last = {};
  }
  async load() {
    const [j, b] = await Promise.all([A.json('audio/sfx.json'), A.get('audio/sfx.bin')]);
    this.meta = j;
    this.raw = b;
  }
  // must be called from a user gesture
  async start(world, view) {
    if (this.ctx) {
      this.ctx.resume?.();
      return;
    }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C || !this.meta) return;
    this.world = world;
    this.view = view;
    try {
      this.ctx = new C({ latencyHint: 'interactive' });
    } catch {
      return;
    }
    const c = this.ctx;
    c.resume?.();
    this.master = c.createGain();
    this.master.gain.value = this.vol.master;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 5;
    comp.attack.value = 0.003;
    comp.release.value = 0.22;
    this.duck = c.createBiquadFilter();
    this.duck.type = 'lowpass';
    this.duck.frequency.value = 20000;
    this.master.connect(this.duck).connect(comp).connect(c.destination);
    const bus = v => {
      const g = c.createGain();
      g.gain.value = v;
      g.connect(this.master);
      return g;
    };
    this.sfx = bus(this.vol.sfx);
    this.amb = bus(this.vol.amb);
    this.music = bus(this.vol.music);
    this.send = c.createGain();
    this.verb = {};
    for (const k in VERBS) {
      const v = c.createConvolver(),
        g = c.createGain();
      v.normalize = true;
      v.buffer = this.impulse(...VERBS[k]);
      g.gain.value = 0;
      this.send.connect(v).connect(g).connect(this.master);
      this.verb[k] = g;
    }
    const jobs = [];
    for (const n in this.meta)
      this.meta[n].forEach(([o, l], i) =>
        jobs.push(
          c.decodeAudioData(this.raw.slice(o, o + l)).then(
            b => {
              (this.buf[n] ||= [])[i] = b;
            },
            () => {},
          ),
        ),
      );
    Promise.all(jobs).then(() => {
      this.raw = null;
      this.ready = true;
      this.startBeds();
    });
  }
  impulse(sec, bright, pre, early) {
    const c = this.ctx,
      sr = c.sampleRate,
      n = Math.floor(sr * (sec * 1.15 + pre)),
      b = c.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let lp = 0;
      const st = Math.floor(pre * sr);
      for (let i = st; i < n; i++) {
        const t = (i - st) / sr,
          e = Math.exp((-6.9 * t) / sec),
          k = 0.08 + 0.85 * bright * Math.exp((-t * 2.2) / sec);
        lp += (Math.random() * 2 - 1 - lp) * k;
        d[i] = lp * e * (1 - Math.exp(-t * 90));
      }
      for (let q = 0; q < 14; q++) {
        const i = st + Math.floor(sr * (0.004 + Math.random() * 0.07));
        if (i < n) d[i] += (Math.random() * 2 - 1) * 0.5 * early;
      }
    }
    return b;
  }
  // o: {x,y,z,vol,rate,ref,max,bus,wet,delay,i}
  play(name, o = {}) {
    if (!this.ready) return null;
    const L = this.buf[name];
    if (!L?.length) return null;
    let i = o.i ?? rng.int(L.length);
    if (L.length > 1 && i === this.last[name] && o.i === undefined) i = (i + 1) % L.length;
    this.last[name] = i;
    const b = L[i % L.length];
    if (!b) return null;
    if (this.voices.size > 40 && !o.loop && (o.vol ?? 1) < 0.5) return null;
    const c = this.ctx,
      s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = b;
    s.playbackRate.value = (o.rate || 1) * (o.loop ? 1 : 0.95 + rng.next() * 0.1);
    g.gain.value = o.vol ?? 1;
    s.loop = !!o.loop;
    s.connect(g);
    const v = { s, g, name, o, vol: o.vol ?? 1 };

    const spatial = o.x !== undefined;
    if (spatial) {
      v.lp = c.createBiquadFilter();
      v.lp.type = 'lowpass';
      v.lp.frequency.value = 20000;
      v.lp.Q.value = 0.3;
      const p = (v.p = c.createPanner());
      p.panningModel = o.loop || (o.vol ?? 1) > 0.4 ? 'HRTF' : 'equalpower';
      p.distanceModel = 'inverse';
      p.refDistance = o.ref || 1.6;
      p.rolloffFactor = o.roll || 1.25;
      p.maxDistance = 90;
      this.place(v, o.x, o.y, o.z, true);
      g.connect(v.lp).connect(p).connect(this.sfx);
      const wet = c.createGain();
      const d = Math.hypot(o.x - this.pos.x, o.z - this.pos.z);
      wet.gain.value = ((o.wet ?? 1) * 0.55) / (1 + d * 0.06);
      v.lp.connect(wet).connect(this.send);
      v.wet = wet;
    } else {
      g.connect(o.bus ? this[o.bus] : this.sfx);
      if (o.wet) {
        const w = c.createGain();
        w.gain.value = o.wet * 0.5;
        g.connect(w).connect(this.send);
      }
    }
    s.start(c.currentTime + (o.delay || 0), o.off || 0);
    this.stats.played++;
    this.voices.add(v);
    s.onended = () => {
      this.voices.delete(v);
      try {
        g.disconnect();
        v.p?.disconnect();
        v.lp?.disconnect();
        v.wet?.disconnect();
      } catch {
        /* already gone */
      }
    };
    return v;
  }
  place(v, x, y, z, first) {
    const p = v.p,
      t = this.ctx.currentTime;
    if (p.positionX) {
      if (first) {
        p.positionX.value = x;
        p.positionY.value = y;
        p.positionZ.value = z;
      } else {
        p.positionX.setTargetAtTime(x, t, 0.03);
        p.positionY.setTargetAtTime(y, t, 0.03);
        p.positionZ.setTargetAtTime(z, t, 0.03);
      }
    } else p.setPosition(x, y, z);
    const L = this.pos,
      clear = !this.world || Math.hypot(x - L.x, y - L.y, z - L.z) < 1 || this.world.los(L.x, L.y, L.z, x, y + 0.1, z);
    const f = clear ? 20000 : 1050,
      k = clear ? 1 : 0.62;
    if (first) {
      v.lp.frequency.value = f;
      v.g.gain.value = v.vol * k;
    } else {
      v.lp.frequency.setTargetAtTime(f, t, 0.12);
      v.g.gain.setTargetAtTime(v.vol * k, t, 0.12);
    }
  }
  move(v, x, y, z) {
    if (v && this.voices.has(v)) this.place(v, x, y, z, false);
  }
  setVol(v, k, tc = 0.1) {
    if (v && this.voices.has(v)) {
      v.vol = k;
      v.g.gain.setTargetAtTime(k, this.ctx.currentTime, tc);
    }
  }
  stop(v, fade = 0.15) {
    if (!v || !this.voices.has(v)) return;
    const t = this.ctx.currentTime;
    v.g.gain.setTargetAtTime(0, t, fade / 3);
    try {
      v.s.stop(t + fade + 0.05);
    } catch {
      /* not started */
    }
  }
  startBeds() {
    this.beds = {
      wind: this.play('wind_loop', { loop: 1, vol: 0, bus: 'amb' }),
      hum: this.play('hum_loop', { loop: 1, vol: 0, bus: 'amb' }),
      low: this.play('drone_loop', { loop: 1, vol: 0, bus: 'music', i: 0 }),
      high: this.play('drone_loop', { loop: 1, vol: 0, bus: 'music', i: 1 }),
    };
    this.creakT = 14;
    const c = this.ctx;
    this.pulseG = c.createGain();
    this.pulseG.gain.value = 0;
    this.pulseG.connect(this.music);
    this.nextPulse = 0;
  }
  // s: {x,y,z,fx,fy,fz,verb,tension 0..1,danger 0..1,power,night,health,outside}
  update(dt, s) {
    const c = this.ctx;
    if (!c) return;
    Object.assign(this.pos, { x: s.x, y: s.y, z: s.z });
    const l = c.listener,
      t = c.currentTime;
    if (l.positionX) {
      l.positionX.value = s.x;
      l.positionY.value = s.y;
      l.positionZ.value = s.z;
      l.forwardX.value = s.fx;
      l.forwardY.value = s.fy;
      l.forwardZ.value = s.fz;
      l.upY.value = 1;
      l.upX.value = l.upZ.value = 0;
    } else {
      l.setPosition(s.x, s.y, s.z);
      l.setOrientation(s.fx, s.fy, s.fz, 0, 1, 0);
    }
    if (s.verb !== this.curVerb) {
      this.curVerb = s.verb;
      for (const k in this.verb) this.verb[k].gain.setTargetAtTime(k === s.verb ? VERBS[k][4] : 0, t, 0.35);
    }
    this.occT = (this.occT || 0) - dt;
    if (this.occT <= 0) {
      this.occT = 0.18;
      for (const v of this.voices) if (v.p && v.o.loop) this.place(v, v.o.x, v.o.y, v.o.z, false);
    }
    if (!this.beds) return;
    const B = this.beds;
    this.ten = (this.ten || 0) + (s.tension - (this.ten || 0)) * damp(s.tension > (this.ten || 0) ? 0.8 : 5, dt);
    this.dan = (this.dan || 0) + (s.danger - (this.dan || 0)) * damp(s.danger > (this.dan || 0) ? 0.5 : 4, dt);
    const near = s.verb === 'hall' ? 1 : s.verb === 'out' ? 1.6 : 0.35;
    this.setVol(B.wind, 0.16 * near * (s.night ? 1.35 : 1), 0.8);
    this.setVol(B.hum, s.power ? 0.1 : 0.015, 0.8);
    this.setVol(B.low, 0.05 + 0.3 * this.ten, 0.4);
    this.setVol(B.high, 0.22 * this.dan * this.dan, 0.4);
    this.duck.frequency.setTargetAtTime(s.health < 0.3 ? 1400 + 12000 * s.health : 20000, t, 0.3);
    if (this.dan > 0.25 && t > this.nextPulse) {
      const bpm = 74 + 62 * this.dan;
      this.nextPulse = t + 60 / bpm;
      this.thump(t, 0.3 * this.dan);
    }
    if (s.health < 0.35 && t > (this.nextHeart || 0)) {
      this.nextHeart = t + 0.62 + s.health;
      this.play('heart', { vol: 0.9 - s.health, bus: 'sfx' });
    }
    this.creakT -= dt;
    if (this.creakT < 0) {
      this.creakT = 9 + rng.next() * 22;
      const a = rng.next() * 6.28,
        d = 9 + rng.next() * 12,
        n = rng.pick(['creak', 'creak', 'groan', 'metalfall', 'far_scream', 'thud', 'glassbits']);
      if (n !== 'far_scream' || rng.chance(0.4))
        this.play(n, { x: s.x + Math.cos(a) * d, y: s.y + 2, z: s.z + Math.sin(a) * d, vol: n === 'far_scream' ? 0.5 : 0.28, rate: 0.8, wet: 1.8 });
    }
    if (s.power && !this.carol) this.startCarol();
    if (!s.power && this.carol) this.stopCarol();
    this.updateCarol(t);
  }
  thump(t, k) {
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(72, t);
    o.frequency.exponentialRampToValueAtTime(34, t + 0.16);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(k, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    o.connect(g).connect(this.music);
    o.start(t);
    o.stop(t + 0.45);
  }
  sting(k = 1) {
    if (!this.ready) return;
    const c = this.ctx,
      t = c.currentTime;
    for (const [f, d] of [
      [92, 0],
      [97.4, 0.01],
      [185.6, 0.02],
      [277.2, 0.03],
    ]) {
      const o = c.createOscillator(),
        g = c.createGain(),
        q = c.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.linearRampToValueAtTime(f * 1.03, t + 1.6);
      q.type = 'lowpass';
      q.frequency.setValueAtTime(300, t);
      q.frequency.linearRampToValueAtTime(1700, t + 0.12);
      q.frequency.exponentialRampToValueAtTime(160, t + 1.7);
      g.gain.setValueAtTime(0, t + d);
      g.gain.linearRampToValueAtTime(0.1 * k, t + d + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 1.9);
      o.connect(q).connect(g).connect(this.music);
      g.connect(this.send);
      o.start(t);
      o.stop(t + 2);
    }
  }
  // "God Rest Ye Merry, Gentlemen" on a failing tape loop, once the mall has power again
  startCarol() {
    const c = this.ctx,
      sp = this.view?.rooms
        ? [
            [0, 4.5, 6],
            [0, 4.5, -8],
            [-25, 3.4, 0],
            [8, 3, -21],
            [0, 9, -22],
            [0, 9, 9],
          ]
        : [[0, 3, 0]];
    const g = c.createGain(),
      h = c.createBiquadFilter(),
      l = c.createBiquadFilter();
    g.gain.value = 0.0;
    g.gain.setTargetAtTime(0.5, c.currentTime + 3, 2);
    h.type = 'highpass';
    h.frequency.value = 420;
    l.type = 'lowpass';
    l.frequency.value = 2300;
    g.connect(h).connect(l);
    this.carol = {
      g,
      i: 0,
      t: c.currentTime + 3.5,
      p: sp.map(([x, y, z]) => {
        const p = c.createPanner();
        p.panningModel = 'equalpower';
        p.refDistance = 2.4;
        p.rolloffFactor = 1.1;
        p.setPosition(x, y, z);
        l.connect(p).connect(this.amb);
        return p;
      }),
    };
    l.connect(this.send);
  }
  stopCarol() {
    const k = this.carol;
    this.carol = null;
    k.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.5);
  }
  updateCarol(t) {
    const K = this.carol;
    if (!K || t < K.t - 0.3) return;
    const [n, d] = CAROL[K.i % CAROL.length],
      beat = 0.52,
      c = this.ctx,
      wow = 1 + Math.sin(t * 0.7) * 0.006 + Math.sin(t * 3.1) * 0.003 - (K.i % 53 > 48 ? 0.03 : 0);
    for (const [m, a, dl] of [
      [1, 0.16, 0],
      [2.001, 0.06, 0],
      [3.99, 0.018, 0],
      [0.5, K.i % 2 ? 0 : 0.09, 0],
      [1.5, K.i % 4 ? 0 : 0.05, 0.02],
    ]) {
      if (!a) continue;
      const o = c.createOscillator(),
        g = c.createGain(),
        f = 329.63 * 2 ** (n / 12) * m * wow;
      o.frequency.setValueAtTime(f, K.t);
      o.frequency.linearRampToValueAtTime(f * (1 + rng.gauss() * 0.008), K.t + d * beat);
      g.gain.setValueAtTime(0, K.t + dl);
      g.gain.linearRampToValueAtTime(a, K.t + dl + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0006, K.t + dl + d * beat * 1.8 + 0.5);
      o.connect(g).connect(K.g);
      o.start(K.t);
      o.stop(K.t + d * beat * 1.8 + 0.6);
    }
    K.t += d * beat;
    K.i++;
  }
  setMaster(v) {
    this.vol.master = v;
    if (this.master) this.master.gain.setTargetAtTime(clamp(v, 0, 1), this.ctx.currentTime, 0.05);
  }
  suspend(p) {
    if (!this.ctx) return;
    if (p) this.ctx.suspend?.();
    else this.ctx.resume?.();
  }
}
// semitones from E4, beats
const CAROL = [
  [0, 1],
  [0, 1],
  [7, 1],
  [7, 1],
  [5, 1],
  [3, 1],
  [2, 1],
  [0, 1],
  [-2, 1],
  [0, 1],
  [2, 1],
  [3, 1],
  [5, 1],
  [7, 3],
  [0, 1],
  [0, 1],
  [7, 1],
  [7, 1],
  [5, 1],
  [3, 1],
  [2, 1],
  [0, 1],
  [-2, 1],
  [0, 1],
  [2, 1],
  [3, 1],
  [5, 1],
  [7, 3],
  [7, 1],
  [8, 1],
  [5, 1],
  [7, 1],
  [8, 1],
  [10, 1],
  [12, 1],
  [7, 1],
  [5, 1],
  [3, 1],
  [0, 1],
  [2, 1],
  [3, 1],
  [5, 2],
  [3, 1],
  [5, 1],
  [7, 2],
  [8, 1],
  [7, 1],
  [7, 1],
  [5, 1],
  [3, 1],
  [2, 1],
  [0, 2],
  [3, 0.5],
  [2, 0.5],
  [0, 1],
  [5, 2],
  [3, 1],
  [5, 1],
  [7, 1],
  [8, 1],
  [10, 1],
  [12, 1],
  [7, 1],
  [5, 1],
  [3, 1],
  [2, 1],
  [0, 4],
];
