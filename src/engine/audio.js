// Every sound is synthesised: ambient beds per universe, positioned loops, footsteps per surface, one-shots.
import { V3, clamp, damp, rng } from './core.js';
const R = Math.random;
const LEVEL = { house: 2, garden: 2.2, beach: 1.9, snow: 1.9, rainforest: 4.5, desert: 2, space: 1.6, ocean: 1.8, inverted: 1.8, flowers: 4, city: 1.5 };
export class Audio {
  constructor() {
    this.ctx = null;
    this.vol = 0.8;
    this.beds = {};
    this.loops = new Map();
    this.voice = 0;
  }
  start() {
    if (this.ctx) {
      this.ctx.resume?.();
      return;
    }
    try {
      const C = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
      this.master = C.createGain();
      this.master.gain.value = this.vol;
      const cp = C.createDynamicsCompressor();
      cp.threshold.value = -16;
      cp.ratio.value = 3;
      this.master.connect(cp).connect(C.destination);
      this.dry = C.createGain();
      this.dry.connect(this.master);
      this.rev = C.createConvolver();
      this.revG = C.createGain();
      this.revG.gain.value = 0.25;
      this.rev.connect(this.revG).connect(this.master);
      this.setRoom(1.2, 0.3);
      this.under = C.createBiquadFilter();
      this.white = this.noise(4, 0);
      this.pink = this.noise(6, 1);
      this.brown = this.noise(6, 2);
      C.resume?.();
    } catch (e) {
      this.ctx = null;
    }
  }
  setVolume(v) {
    this.vol = v;
    if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }
  noise(sec, kind) {
    const C = this.ctx,
      n = (sec * C.sampleRate) | 0,
      b = C.createBuffer(2, n, C.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let b0 = 0,
        b1 = 0,
        b2 = 0,
        br = 0;
      for (let i = 0; i < n; i++) {
        const w = R() * 2 - 1;
        if (kind === 0) d[i] = w * 0.5;
        else if (kind === 1) {
          b0 = 0.99765 * b0 + w * 0.099;
          b1 = 0.963 * b1 + w * 0.2965;
          b2 = 0.57 * b2 + w * 1.0527;
          d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.12;
        } else {
          br = (br + 0.02 * w) / 1.02;
          d[i] = br * 3;
        }
      }
      const f = 4000;
      for (let i = 0; i < f; i++) {
        const t = i / f;
        d[i] = d[i] * t + d[n - f + i] * (1 - t);
      }
    }
    b._loop = sec - 4000 / C.sampleRate;
    return b;
  }
  setRoom(sec, wet) {
    const C = this.ctx;
    if (!C) return;
    const k = sec.toFixed(1);
    if (this.rk !== k) {
      this.rk = k;
      const n = (sec * C.sampleRate) | 0,
        b = C.createBuffer(2, Math.max(1, n), C.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c);
        for (let i = 0; i < n; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / n, 3.2);
      }
      this.rev.buffer = b;
    }
    this.revG.gain.setTargetAtTime(wet, C.currentTime, 0.4);
  }
  src(buf, loop = true) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    s.loop = loop;
    if (loop) s.loopEnd = buf._loop || buf.duration;
    s.playbackRate.value = 0.94 + R() * 0.12;
    return s;
  }
  filt(type, f, q = 0.7) {
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  }
  gain(v) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    return g;
  }
  lfo(param, rate, depth) {
    const o = this.ctx.createOscillator(),
      g = this.gain(depth);
    o.frequency.value = rate;
    o.connect(g).connect(param);
    o.start();
    return o;
  }
  layer(out, buf, type, f, q, vol, mod) {
    const s = this.src(buf),
      b = this.filt(type, f, q),
      g = this.gain(vol);
    s.connect(b).connect(g).connect(out);
    s.start(0, R() * 3);
    const st = [s];
    if (mod) for (const [p, r, d] of mod) st.push(this.lfo(p === 'g' ? g.gain : b.frequency, r, d));
    return st;
  }
  // ---- ambient beds: each returns {out, stop, tick(dt)} -------------------------------------------------
  bed(name) {
    if (this.beds[name] || !this.ctx) return this.beds[name];
    const C = this.ctx,
      out = this.gain(0),
      lp = this.filt('lowpass', 20000, 0.3),
      pan = C.createStereoPanner(),
      st = [];
    // Laptop speakers give up below about 150 Hz: trade rumble for level where it can be heard.
    const shelf = this.filt('lowshelf', 170);
    shelf.gain.value = -11;
    out.connect(shelf).connect(this.gain(LEVEL[name] || 1.5)).connect(lp).connect(pan).connect(this.dry);
    const L = (...a) => st.push(...this.layer(out, ...a)),
      ev = [];
    const every = (a, b, f) => ev.push({ t: a + R() * (b - a), a, b, f });
    const chirp = (f0, f1, n, dur, gap, vol, type = 'sine', wob = 0) => {
      const p = C.createStereoPanner();
      p.pan.value = R() * 1.6 - 0.8;
      const g0 = this.gain(vol * (0.4 + R() * 0.6));
      g0.connect(p).connect(out);
      const rv = this.gain(0.35);
      g0.connect(rv).connect(this.rev);
      let t = C.currentTime + 0.02;
      for (let i = 0; i < n; i++) {
        const o = C.createOscillator(),
          g = this.gain(0);
        o.type = type;
        o.frequency.setValueAtTime(f0 * (1 + R() * 0.06), t);
        o.frequency.exponentialRampToValueAtTime(f1 * (1 + R() * 0.06), t + dur);
        if (wob) {
          const w = C.createOscillator(),
            wg = this.gain(f0 * 0.12);
          w.frequency.value = wob;
          w.connect(wg).connect(o.frequency);
          w.start(t);
          w.stop(t + dur + 0.05);
        }
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(1, t + dur * 0.2);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g).connect(g0);
        o.start(t);
        o.stop(t + dur + 0.05);
        t += dur + gap * (0.7 + R() * 0.6);
      }
    };
    const hum = (f, v, type = 'sine') => {
      const o = C.createOscillator(),
        g = this.gain(v);
      o.type = type;
      o.frequency.value = f;
      o.connect(g).connect(out);
      o.start();
      st.push(o);
      return [o, g];
    };
    const W = this.white,
      P = this.pink,
      B = this.brown;
    switch (name) {
      case 'house':
        L(B, 'lowpass', 180, 0.5, 0.05);
        L(P, 'highpass', 2500, 0.5, 0.004);
        hum(59.8, 0.0025);
        every(14, 40, () => this.creak(out));
        break;
      case 'garden':
        L(P, 'bandpass', 700, 0.4, 0.1, [['g', 0.07, 0.04]]);
        every(3, 9, () => chirp(3200 + R() * 1800, 2600 + R() * 1500, (2 + R() * 5) | 0, 0.07, 0.07, 0.03));
        every(8, 20, () => chirp(2100, 2500, 3, 0.16, 0.12, 0.025));
        L(W, 'bandpass', 5200, 5, 0.006, [['g', 9, 0.005]]);
        break;
      case 'beach':
        L(P, 'lowpass', 900, 0.3, 0.16, [
          ['g', 0.09, 0.09],
          ['f', 0.09, 350],
        ]);
        L(W, 'bandpass', 2600, 0.4, 0.05, [['g', 0.09, 0.045]]);
        L(B, 'lowpass', 140, 0.5, 0.5, [['g', 0.06, 0.25]]);
        L(P, 'highpass', 3000, 0.4, 0.02, [['g', 0.13, 0.015]]);
        every(6, 16, () => {
          const f = 1500 + R() * 500;
          chirp(f, f * 0.62, (3 + R() * 4) | 0, 0.26, 0.11, 0.022, 'sawtooth', 24);
        });
        L(P, 'bandpass', 420, 0.5, 0.06, [['g', 0.05, 0.04]]);
        break;
      case 'snow':
        L(P, 'bandpass', 520, 1.6, 0.2, [
          ['g', 0.06, 0.12],
          ['f', 0.045, 240],
        ]);
        L(P, 'bandpass', 1150, 5, 0.045, [
          ['g', 0.11, 0.04],
          ['f', 0.07, 320],
        ]);
        L(B, 'lowpass', 120, 0.5, 0.7, [['g', 0.04, 0.4]]);
        every(25, 60, () => this.crack(out));
        break;
      case 'rainforest':
        L(P, 'bandpass', 900, 0.4, 0.07, [['g', 0.05, 0.03]]);
        L(W, 'bandpass', 4300, 9, 0.05, [['g', 13, 0.03]]);
        L(W, 'bandpass', 6100, 14, 0.05, [['g', 27, 0.035]]);
        L(W, 'bandpass', 3100, 12, 0.03, [['g', 0.3, 0.02]]);
        L(P, 'lowpass', 1400, 0.5, 0.05);
        every(2, 6, () => {
          const k = R();
          if (k < 0.35) chirp(2400 + R() * 1500, 3300 + R() * 900, (3 + R() * 5) | 0, 0.09, 0.05, 0.035);
          else if (k < 0.6) chirp(900 + R() * 300, 1500, 2, 0.35, 0.2, 0.03, 'sine', 6);
          else if (k < 0.85) chirp(420, 360, 5, 0.09, 0.05, 0.035, 'triangle', 30);
          else chirp(1700, 700, 1, 0.8, 0, 0.02, 'sawtooth', 14);
        });
        every(1.5, 5, () => chirp(620 + R() * 200, 540, (1 + R() * 3) | 0, 0.05, 0.12, 0.02, 'square'));
        break;
      case 'desert':
        L(P, 'bandpass', 330, 0.8, 0.22, [
          ['g', 0.05, 0.15],
          ['f', 0.06, 160],
        ]);
        L(W, 'highpass', 5200, 0.4, 0.009, [['g', 0.11, 0.008]]);
        L(B, 'lowpass', 90, 0.5, 0.9, [['g', 0.035, 0.5]]);
        L(P, 'bandpass', 840, 7, 0.02, [
          ['f', 0.05, 220],
          ['g', 0.08, 0.018],
        ]);
        L(P, 'highpass', 2800, 0.4, 0.03, [['g', 0.08, 0.025]]); // sand running over sand
        break;
      case 'space':
        L(B, 'lowpass', 110, 0.8, 0.8);
        hum(55, 0.035);
        hum(110.6, 0.015);
        hum(220.4, 0.004, 'triangle');
        L(P, 'bandpass', 1500, 0.5, 0.018);
        L(W, 'bandpass', 3600, 1, 0.004);
        every(7, 18, () => chirp(1320, 1320, 2, 0.05, 0.08, 0.01));
        every(18, 40, () => this.thud(out, 70, 0.12));
        break;
      case 'ocean':
        L(B, 'lowpass', 160, 0.8, 1.3, [['g', 0.05, 0.5]]);
        L(P, 'lowpass', 380, 0.6, 0.12, [['g', 0.08, 0.05]]);
        hum(47, 0.03);
        every(14, 34, () => {
          const f = 180 + R() * 160;
          const o = C.createOscillator(),
            g = this.gain(0),
            t = C.currentTime,
            d = 2.5 + R() * 2.5;
          o.frequency.setValueAtTime(f, t);
          o.frequency.linearRampToValueAtTime(f * (R() > 0.5 ? 1.7 : 0.6), t + d * 0.6);
          o.frequency.linearRampToValueAtTime(f * 0.9, t + d);
          g.gain.linearRampToValueAtTime(0.045, t + d * 0.3);
          g.gain.linearRampToValueAtTime(0, t + d);
          o.connect(g);
          g.connect(out);
          g.connect(this.rev);
          o.start();
          o.stop(t + d);
        });
        every(3, 9, () => this.bubbles(out));
        every(1.2, 4, () => {
          for (let i = 0; i < 4; i++) setTimeout(() => this.tick(out, 2200 + R() * 2600, 0.006), R() * 500);
        });
        break;
      case 'inverted':
        L(P, 'bandpass', 420, 0.7, 0.2, [
          ['g', 0.07, 0.12],
          ['f', 0.05, 200],
        ]);
        L(P, 'lowpass', 1600, 0.4, 0.07);
        L(B, 'lowpass', 100, 0.5, 0.7, [['g', 0.05, 0.3]]);
        every(9, 22, () => {
          const f = 1400 + R() * 400;
          chirp(f * 0.7, f, 3, 0.22, 0.12, 0.016, 'sawtooth', 20);
        });
        every(16, 40, () => this.bell(out));
        L(P, 'bandpass', 900, 0.5, 0.05, [['g', 0.07, 0.03]]);
        break;
      case 'flowers':
        L(P, 'bandpass', 640, 0.4, 0.1, [['g', 0.07, 0.05]]);
        L(P, 'lowpass', 1700, 0.5, 0.035);
        every(1.2, 4, () => {
          const o = C.createOscillator(),
            g = this.gain(0),
            p = C.createStereoPanner(),
            t = C.currentTime,
            d = 1.4 + R() * 2.2,
            f = 118 + R() * 90;
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(f, t);
          o.frequency.linearRampToValueAtTime(f * 1.12, t + d * 0.5);
          o.frequency.linearRampToValueAtTime(f * 0.92, t + d);
          p.pan.setValueAtTime(-0.9 + R() * 0.4, t);
          p.pan.linearRampToValueAtTime(0.9 - R() * 0.4, t + d);
          g.gain.linearRampToValueAtTime(0.022, t + d * 0.5);
          g.gain.linearRampToValueAtTime(0, t + d);
          const l = this.filt('lowpass', 1100);
          o.connect(l).connect(g).connect(p).connect(out);
          o.start();
          o.stop(t + d);
        });
        every(3, 8, () => chirp(3000 + R() * 1600, 3600, (2 + R() * 4) | 0, 0.08, 0.06, 0.02));
        break;
      case 'city':
        L(B, 'lowpass', 220, 0.5, 1.1, [['g', 0.06, 0.35]]);
        L(P, 'bandpass', 480, 0.4, 0.16, [['g', 0.09, 0.07]]);
        L(P, 'bandpass', 1500, 0.5, 0.03);
        every(5, 15, () => {
          const f = [349, 392, 311, 440][(R() * 4) | 0],
            t = C.currentTime,
            d = 0.18 + R() * 0.5,
            g = this.gain(0),
            l = this.filt('lowpass', 1300);
          for (const k of [1, 1.26]) {
            const o = C.createOscillator();
            o.type = 'sawtooth';
            o.frequency.value = f * k;
            o.connect(l);
            o.start(t);
            o.stop(t + d + 0.05);
          }
          l.connect(g);
          g.gain.linearRampToValueAtTime(0.01, t + 0.02);
          g.gain.setValueAtTime(0.01, t + d);
          g.gain.linearRampToValueAtTime(0, t + d + 0.05);
          g.connect(out);
          g.connect(this.rev);
        });
        every(2, 6, () => this.pass(out));
        every(0.6, 2, () => this.murmur(out));
        every(40, 90, () => {
          const o = C.createOscillator(),
            g = this.gain(0),
            t = C.currentTime;
          o.frequency.value = 700;
          for (let i = 0; i < 9; i++) {
            o.frequency.linearRampToValueAtTime(1150, t + i * 1.2 + 0.6);
            o.frequency.linearRampToValueAtTime(650, t + i * 1.2 + 1.2);
          }
          g.gain.linearRampToValueAtTime(0.007, t + 4);
          g.gain.linearRampToValueAtTime(0, t + 10.8);
          o.connect(g);
          g.connect(this.rev);
          g.connect(out);
          o.start();
          o.stop(t + 11);
        });
        break;
    }
    return (this.beds[name] = { out, lp, pan, st, ev, v: 0, cut: 20000 });
  }
  tick(out, f, v) {
    const C = this.ctx,
      o = C.createOscillator(),
      g = this.gain(v),
      t = C.currentTime;
    o.frequency.value = f;
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.02);
    o.connect(g).connect(out);
    o.start();
    o.stop(t + 0.03);
  }
  thud(out, f, v, d = 0.3) {
    const C = this.ctx,
      o = C.createOscillator(),
      g = this.gain(v),
      t = C.currentTime;
    o.frequency.setValueAtTime(f * 1.6, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.7, t + d);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g);
    g.connect(out);
    g.connect(this.rev);
    o.start();
    o.stop(t + d);
  }
  burst(out, buf, type, f, q, v, a, d, f2) {
    const C = this.ctx,
      s = this.src(buf, false),
      b = this.filt(type, f, q),
      g = this.gain(0),
      t = C.currentTime;
    if (f2) {
      b.frequency.setValueAtTime(f, t);
      b.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    }
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    s.connect(b).connect(g).connect(out);
    s.start(0, R() * 2, a + d + 0.1);
    return g;
  }
  creak(out) {
    this.burst(out, this.pink, 'bandpass', 260 + R() * 200, 14, 0.06, 0.05, 0.3 + R() * 0.4, 180 + R() * 200);
  }
  crack(out) {
    this.burst(out, this.pink, 'bandpass', 900, 3, 0.09, 0.003, 0.5, 160);
    this.thud(out, 60, 0.1, 0.8);
  }
  bell(out) {
    const C = this.ctx,
      t = C.currentTime;
    for (const [k, a] of [
      [1, 0.02],
      [2.76, 0.01],
      [5.4, 0.005],
      [0.5, 0.012],
    ]) {
      const o = C.createOscillator(),
        g = this.gain(a);
      o.frequency.value = 262 * k;
      g.gain.exponentialRampToValueAtTime(0.00005, t + 5 / Math.sqrt(k));
      o.connect(g);
      g.connect(out);
      g.connect(this.rev);
      o.start();
      o.stop(t + 6);
    }
  }
  bubbles(out) {
    const C = this.ctx;
    for (let i = 0; i < 7; i++) {
      const t = C.currentTime + R() * 0.8,
        o = C.createOscillator(),
        g = this.gain(0),
        f = 300 + R() * 700;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.8, t + 0.09);
      g.gain.setValueAtTime(0.02, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.12);
    }
  }
  pass(out) {
    const C = this.ctx,
      s = this.src(this.pink, false),
      b = this.filt('bandpass', 380, 0.6),
      g = this.gain(0),
      p = C.createStereoPanner(),
      t = C.currentTime,
      d = 3 + R() * 2.5,
      a = R() > 0.5 ? 1 : -1;
    p.pan.setValueAtTime(-a, t);
    p.pan.linearRampToValueAtTime(a, t + d);
    b.frequency.setValueAtTime(320, t);
    b.frequency.linearRampToValueAtTime(820, t + d * 0.5);
    b.frequency.linearRampToValueAtTime(260, t + d);
    g.gain.linearRampToValueAtTime(0.12, t + d * 0.5);
    g.gain.linearRampToValueAtTime(0, t + d);
    s.connect(b).connect(g).connect(p).connect(out);
    s.start(0, 0, d);
  }
  murmur(out) {
    const C = this.ctx,
      t0 = C.currentTime,
      p = C.createStereoPanner(),
      G = this.gain(0.01 + R() * 0.008);
    p.pan.value = R() * 1.8 - 0.9;
    G.connect(p).connect(out);
    G.connect(this.rev);
    const base = R() > 0.5 ? 110 + R() * 40 : 190 + R() * 50;
    let t = t0;
    for (let i = 0; i < 3 + R() * 6; i++) {
      const d = 0.08 + R() * 0.13,
        o = C.createOscillator(),
        g = this.gain(0);
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(base * (0.9 + R() * 0.3), t);
      o.frequency.linearRampToValueAtTime(base * (0.85 + R() * 0.25), t + d);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1, t + 0.03);
      g.gain.linearRampToValueAtTime(0, t + d);
      for (const f of [[500, 800, 300][(R() * 3) | 0], 1100 + R() * 900]) {
        const b = this.filt('bandpass', f, 6);
        o.connect(b).connect(g);
      }
      g.connect(G);
      o.start(t);
      o.stop(t + d + 0.02);
      t += d + R() * 0.07;
    }
  }
  // ---- positioned sounds ------------------------------------------------------------------------------------
  at(pos, world) {
    const C = this.ctx,
      p = C.createPanner();
    p.panningModel = 'equalpower';
    p.distanceModel = 'inverse';
    p.refDistance = 1.2;
    p.rolloffFactor = 1.3;
    if (p.positionX) {
      p.positionX.value = pos.x;
      p.positionY.value = pos.y;
      p.positionZ.value = pos.z;
    }
    p.connect(this.dry);
    const s = this.gain(0.5);
    p.connect(s).connect(this.rev);
    return p;
  }
  play(n, pos, world, k = 1) {
    if (!this.ctx || (world && this.world && world !== this.world && !world.hear)) return;
    const C = this.ctx,
      o = pos ? this.at(pos) : this.dry,
      W = this.white,
      P = this.pink;
    switch (n) {
      case 'latch':
        this.burst(o, W, 'bandpass', 2600, 3, 0.3, 0.001, 0.03);
        setTimeout(() => this.burst(o, W, 'bandpass', 1500, 4, 0.35, 0.001, 0.05), 70);
        break;
      case 'creak':
        this.burst(o, P, 'bandpass', 420, 18, 0.1, 0.12, 0.55, 300);
        break;
      case 'doorclose':
        this.thud(o, 78, 0.5, 0.22);
        this.burst(o, P, 'lowpass', 900, 0.7, 0.5, 0.001, 0.1);
        setTimeout(() => this.burst(o, W, 'bandpass', 2300, 4, 0.25, 0.001, 0.03), 40);
        break;
      case 'switch':
        this.burst(o, W, 'bandpass', 3200, 2, 0.35, 0.001, 0.02);
        setTimeout(() => this.tick(o, 1900, 0.05), 14);
        break;
      case 'drawer':
        this.burst(o, P, 'bandpass', 900, 0.8, 0.22, 0.1, 0.3, 600);
        setTimeout(() => this.thud(o, 130, 0.15, 0.1), 380);
        break;
      case 'cabinet':
        this.burst(o, P, 'bandpass', 700, 1, 0.1, 0.08, 0.2);
        setTimeout(() => this.thud(o, 170, 0.1, 0.09), 260);
        break;
      case 'fridge':
        this.burst(o, P, 'lowpass', 500, 0.7, 0.4, 0.01, 0.14);
        this.thud(o, 90, 0.2, 0.12);
        break;
      case 'oven':
        this.burst(o, P, 'bandpass', 500, 2, 0.2, 0.03, 0.25);
        setTimeout(() => this.thud(o, 200, 0.15, 0.12), 330);
        break;
      case 'lid':
        this.thud(o, 240, 0.12, 0.06);
        break;
      case 'flush':
        this.burst(o, P, 'lowpass', 1300, 0.6, 0.9, 0.3, 3.4, 260);
        break;
      case 'coffee':
        this.burst(o, P, 'bandpass', 1900, 1, 0.16, 0.4, 7.5, 1300);
        {
          const h = C.createOscillator(),
            g = this.gain(0),
            t = C.currentTime;
          h.type = 'sawtooth';
          h.frequency.value = 98;
          g.gain.linearRampToValueAtTime(0.05, t + 0.4);
          g.gain.setValueAtTime(0.05, t + 7);
          g.gain.linearRampToValueAtTime(0, t + 7.6);
          const l = this.filt('lowpass', 420);
          h.connect(l).connect(g).connect(o);
          h.start();
          h.stop(t + 8);
        }
        break;
      case 'pick':
        this.burst(o, P, 'bandpass', 1300, 1, 0.12, 0.005, 0.06);
        break;
      case 'knock':
        this.thud(o, 210 + R() * 90, 0.18 * k, 0.07);
        this.burst(o, W, 'bandpass', 1800, 1.5, 0.1 * k, 0.001, 0.03);
        break;
      case 'splash':
        this.burst(o, W, 'bandpass', 1200, 0.5, 0.45 * k, 0.02, 0.7, 380);
        if (this.ctx) this.bubbles(o);
        break;
      case 'jump':
        this.burst(o, P, 'lowpass', 500, 0.7, 0.06, 0.02, 0.1);
        break;
      case 'shell':
        this.burst(o, P, 'bandpass', 620, 5, 0.12, 0.4, 2.6, 520);
        break;
      case 'airlock':
        this.burst(o, W, 'bandpass', 2400, 0.5, 0.35, 0.05, 1.6, 700);
        this.thud(o, 55, 0.5, 0.6);
        break;
      case 'beep':
        this.tick(o, 1500, 0.1);
        setTimeout(() => this.tick(o, 2000, 0.1), 80);
        break;
      case 'metal':
        this.thud(o, 140, 0.3, 0.25);
        this.burst(o, W, 'bandpass', 3000, 8, 0.12, 0.001, 0.25);
        break;
      case 'glassice':
        this.crack(o);
        break;
      case 'rustle':
        this.burst(o, W, 'bandpass', 3600, 0.7, 0.12, 0.04, 0.25, 2400);
        break;
      case 'carstart':
        this.burst(o, P, 'lowpass', 300, 1, 0.8, 0.1, 0.9, 120);
        break;
      case 'horn': {
        const t = C.currentTime;
        for (const f of [370, 466]) {
          const q = C.createOscillator(),
            g = this.gain(0.05);
          q.type = 'sawtooth';
          q.frequency.value = f;
          g.gain.setValueAtTime(0.05, t + 0.3);
          g.gain.linearRampToValueAtTime(0, t + 0.36);
          q.connect(this.filt('lowpass', 1500)).connect(g).connect(o);
          q.start();
          q.stop(t + 0.4);
        }
        break;
      }
      case 'chime':
        for (const [i, f] of [523, 659, 784].entries()) setTimeout(() => this.tick2(o, f), i * 160);
        break;
    }
  }
  tick2(o, f) {
    const C = this.ctx,
      q = C.createOscillator(),
      g = this.gain(0.06),
      t = C.currentTime;
    q.frequency.value = f;
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    q.connect(g);
    g.connect(o);
    g.connect(this.rev);
    q.start();
    q.stop(t + 0.9);
  }
  step(surf, k, foot) {
    if (!this.ctx) return;
    const o = this.ctx.createStereoPanner();
    o.pan.value = foot ? 0.12 : -0.12;
    o.connect(this.dry);
    const r = this.gain(0.5);
    o.connect(r).connect(this.rev);
    const P = this.pink,
      W = this.white,
      v = 0.32 * k + 0.06;
    switch (surf) {
      case 'stone':
        this.burst(o, P, 'bandpass', 1500 + R() * 400, 1.2, v * 0.5, 0.002, 0.05);
        this.thud(o, 120, v * 0.35, 0.06);
        break;
      case 'wood':
        this.burst(o, P, 'bandpass', 650, 1.4, v * 0.5, 0.003, 0.07);
        this.thud(o, 105, v * 0.6, 0.09);
        break;
      case 'carpet':
        this.burst(o, P, 'lowpass', 420, 0.7, v * 0.5, 0.012, 0.08);
        break;
      case 'grass':
        this.burst(o, W, 'bandpass', 2700, 0.6, v * 0.28, 0.02, 0.12, 1600);
        this.burst(o, P, 'lowpass', 400, 0.7, v * 0.4, 0.01, 0.08);
        break;
      case 'leaves':
        this.burst(o, W, 'bandpass', 3400, 0.8, v * 0.4, 0.015, 0.14, 1800);
        this.burst(o, P, 'lowpass', 350, 0.7, v * 0.5, 0.01, 0.08);
        break;
      case 'sand':
        this.burst(o, P, 'bandpass', 1100, 0.5, v * 0.5, 0.03, 0.16, 600);
        break;
      case 'wetsand':
        this.burst(o, P, 'lowpass', 700, 0.8, v * 0.7, 0.015, 0.1);
        this.burst(o, W, 'bandpass', 2000, 1, v * 0.1, 0.03, 0.12);
        break;
      case 'snow':
        for (let i = 0; i < 5; i++)
          setTimeout(() => this.ctx && this.burst(o, W, 'bandpass', 1500 + R() * 1400, 3, v * 0.28, 0.004, 0.045), i * 26 + R() * 12);
        this.burst(o, P, 'lowpass', 500, 0.7, v * 0.5, 0.03, 0.14);
        break;
      case 'ice':
        this.burst(o, W, 'bandpass', 3300, 3, v * 0.25, 0.001, 0.05);
        this.thud(o, 190, v * 0.3, 0.1);
        break;
      case 'water':
        this.burst(o, W, 'bandpass', 1000, 0.6, v * 0.7, 0.03, 0.32, 420);
        break;
      case 'metal':
        this.thud(o, 160, v * 0.5, 0.16);
        this.burst(o, W, 'bandpass', 2400, 7, v * 0.25, 0.001, 0.13);
        break;
      case 'asphalt':
        this.burst(o, P, 'bandpass', 1000, 0.8, v * 0.55, 0.004, 0.06);
        this.thud(o, 90, v * 0.3, 0.06);
        break;
      default:
        this.burst(o, P, 'lowpass', 800, 0.7, v * 0.5, 0.005, 0.08);
    }
  }
  loop(id, type, pos, world, vol = 1) {
    const e = this.loops.get(id);
    if (e) {
      e.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
      setTimeout(
        () =>
          e.st.forEach(s => {
            try {
              s.stop();
            } catch {}
          }),
        700
      );
      this.loops.delete(id);
    }
    if (!type || !this.ctx) return null;
    const p = this.at(pos),
      g = this.gain(0),
      st = [];
    g.connect(p);
    g.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.15);
    const L = (...a) => st.push(...this.layer(g, ...a));
    switch (type) {
      case 'water':
        L(this.white, 'bandpass', 1700, 0.5, 0.16);
        L(this.pink, 'lowpass', 800, 0.5, 0.15);
        break;
      case 'shower':
        L(this.white, 'bandpass', 2600, 0.4, 0.32);
        L(this.pink, 'lowpass', 900, 0.5, 0.2);
        break;
      case 'fire':
        L(this.brown, 'lowpass', 240, 0.6, 0.9, [['g', 2.3, 0.3]]);
        L(this.white, 'bandpass', 1800, 2, 0.05, [['g', 7.3, 0.05]]);
        break;
      case 'washer':
        L(this.brown, 'lowpass', 130, 2, 1.1, [['g', 0.7, 0.5]]);
        L(this.pink, 'bandpass', 600, 0.7, 0.1, [['g', 0.7, 0.08]]);
        break;
      case 'tv':
        L(this.pink, 'bandpass', 1200, 0.8, 0.05, [['g', 0.4, 0.04]]);
        break;
      case 'fall':
        L(this.pink, 'lowpass', 1500, 0.4, 0.8);
        L(this.white, 'bandpass', 3200, 0.4, 0.18);
        L(this.brown, 'lowpass', 160, 0.5, 1.6);
        break;
      case 'stream':
        L(this.pink, 'bandpass', 900, 0.5, 0.35, [['g', 1.7, 0.1]]);
        L(this.white, 'bandpass', 2600, 0.8, 0.07, [['g', 3.1, 0.04]]);
        break;
      case 'engine': {
        const o = this.ctx.createOscillator(),
          o2 = this.ctx.createOscillator(),
          f = this.filt('lowpass', 420, 1);
        o.type = 'sawtooth';
        o2.type = 'square';
        o.frequency.value = 46;
        o2.frequency.value = 23;
        const a = this.gain(0.18),
          b = this.gain(0.08);
        o.connect(a).connect(f);
        o2.connect(b).connect(f);
        f.connect(g);
        o.start();
        o2.start();
        st.push(o, o2);
        L(this.brown, 'lowpass', 300, 0.5, 0.5);
        const r = { st, g, p, osc: [o, o2], f };
        this.loops.set(id, r);
        return r;
      }
      case 'thrust':
        L(this.brown, 'lowpass', 220, 0.7, 1.4);
        L(this.pink, 'bandpass', 700, 0.5, 0.12);
        break;
      case 'machine':
        L(this.brown, 'lowpass', 150, 3, 0.9, [['g', 3.1, 0.3]]);
        L(this.pink, 'bandpass', 950, 3, 0.06, [['g', 1.4, 0.04]]);
        break;
    }
    const r = { st, g, p, world };
    this.loops.set(id, r);
    return r;
  }
  // ---- mix: current universe at full level, its neighbours leaking through open doorways ------------------------
  update(dt, eye, dir, up, world, leaks, room) {
    const C = this.ctx;
    if (!C) return;
    this.world = world;
    const l = C.listener,
      t = C.currentTime;
    if (l.positionX) {
      l.positionX.setTargetAtTime(eye.x, t, 0.02);
      l.positionY.setTargetAtTime(eye.y, t, 0.02);
      l.positionZ.setTargetAtTime(eye.z, t, 0.02);
      l.forwardX.setTargetAtTime(dir.x, t, 0.02);
      l.forwardY.setTargetAtTime(dir.y, t, 0.02);
      l.forwardZ.setTargetAtTime(dir.z, t, 0.02);
      l.upX.setTargetAtTime(up.x, t, 0.02);
      l.upY.setTargetAtTime(up.y, t, 0.02);
      l.upZ.setTargetAtTime(up.z, t, 0.02);
    } else {
      l.setPosition(eye.x, eye.y, eye.z);
      l.setOrientation(dir.x, dir.y, dir.z, up.x, up.y, up.z);
    }
    const want = {};
    for (const [n, v, cut, pan] of leaks) if (!want[n] || want[n][0] < v) want[n] = [v, cut, pan];
    for (const n in want) this.bed(n);
    for (const n in this.beds) {
      const b = this.beds[n];
      if (!b) continue;
      const w = want[n] || [0, 800, 0];
      b.v = damp(b.v, w[0], 3, dt);
      b.cut = damp(b.cut, w[1], 5, dt);
      b.out.gain.setTargetAtTime(b.v, t, 0.04);
      b.lp.frequency.setTargetAtTime(b.cut, t, 0.04);
      b.pan.pan.setTargetAtTime(w[2] || 0, t, 0.05);
      if (b.v > 0.05)
        for (const e of b.ev) {
          e.t -= dt;
          if (e.t < 0) {
            e.t = e.a + R() * (e.b - e.a);
            e.f();
          }
        }
      else if (b.v < 0.001 && !want[n]) {
        b.st.forEach(s => {
          try {
            s.stop();
          } catch {}
        });
        b.out.disconnect();
        delete this.beds[n];
      }
    }
    this.setRoom(room[0], room[1]);
  }
}
