// Everything you hear is synthesised: modal impacts, filtered-noise foley, layered fire, and a convolved warehouse tail.
import { clamp } from './util.js';
const R = Math.random;
export class Audio3D {
  constructor() {
    this.ready = false;
    this.vol = 0.8;
    this.last = {};
  }
  start() {
    if (this.ready) {
      this.ctx.resume();
      return;
    }
    const A = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.ready = true;
    const sr = A.sampleRate;
    this.master = A.createGain();
    this.master.gain.value = this.vol;
    const lim = A.createDynamicsCompressor();
    lim.threshold.value = -9;
    lim.ratio.value = 7;
    lim.attack.value = 0.004;
    lim.release.value = 0.2;
    this.muffle = A.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 20000;
    this.master.connect(this.muffle).connect(lim).connect(A.destination);
    // impulse response: sparse early slaps from walls/deck then a dark diffuse tail
    const ir = A.createBuffer(2, sr * 3.4, sr);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr,
          k = Math.exp(-t * 1.9) * 0.5 + Math.exp(-t * 6) * 0.8;
        const a = clamp(0.55 - t * 0.16, 0.06, 1);
        lp += (R() * 2 - 1 - lp) * a;
        d[i] = lp * k * clamp(t * 45);
      }
      for (let e = 0; e < 14; e++) {
        const p = Math.floor((0.018 + R() * 0.19) * sr);
        for (let q = 0; q < 60; q++) d[p + q] += (R() * 2 - 1) * 0.5 * (1 - q / 60) * (1 - e / 18);
      }
    }
    this.rev = A.createConvolver();
    this.rev.buffer = ir;
    const rg = A.createGain();
    rg.gain.value = 0.34;
    this.rev.connect(rg).connect(this.master);
    const noise = (sec, f) => {
      const b = A.createBuffer(1, sr * sec, sr),
        d = b.getChannelData(0);
      f(d, sr);
      return b;
    };
    this.white = noise(2, (d) => {
      for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    });
    this.brown = noise(6, (d) => {
      let l = 0;
      for (let i = 0; i < d.length; i++) {
        l = (l + 0.02 * (R() * 2 - 1)) / 1.02;
        d[i] = l * 3.4;
      }
      const n = 4000;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        d[d.length - n + i] = d[d.length - n + i] * (1 - k) + d[i] * k;
      }
    });
    this.crackle = [0.35, 1, 2.4].map((dens) =>
      noise(7, (d, s) => {
        const n = 90 * dens;
        for (let e = 0; e < n; e++) {
          const p = Math.floor(R() * (d.length - s * 0.06)),
            big = R() ** 5,
            amp = 0.06 + big * 0.95,
            len = Math.floor(s * (0.0012 + R() * 0.004 + big * 0.024)),
            f = 900 + R() * 5200 * (1 - big * 0.6),
            ph = R() * 6;
          for (let i = 0; i < len * 3; i++) {
            const t = i / s,
              env = Math.exp((-i / len) * 2.2);
            d[p + i] += ((R() * 2 - 1) * 0.6 + Math.sin(t * f * 6.28 + ph) * 0.5) * env * amp;
          }
        }
      }),
    );
    this.buildAmbience();
    this.fires = Array.from({ length: 4 }, () => this.fireVoice());
  }
  pan(x, y, z, ref = 2.2, roll = 1.15, model = 'HRTF') {
    const p = this.ctx.createPanner();
    p.panningModel = model;
    p.distanceModel = 'inverse';
    p.refDistance = ref;
    p.rolloffFactor = roll;
    p.maxDistance = 120;
    p.positionX.value = x;
    p.positionY.value = y;
    p.positionZ.value = z;
    return p;
  }
  loop(buf, rate = 1) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.playbackRate.value = rate;
    s.start(0, R() * buf.duration);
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
  buildAmbience() {
    // low room tone + slowly wandering air
    const g = (this.amb = this.gain(0.0));
    this.loop(this.brown, 0.55).connect(this.filt('lowpass', 190)).connect(g);
    const h = this.gain(0.1);
    this.loop(this.white, 0.7)
      .connect(this.filt('bandpass', 620, 0.35))
      .connect(h)
      .connect(g);
    g.connect(this.master);
    g.connect(this.rev);
    g.gain.linearRampToValueAtTime(0.3, this.ctx.currentTime + 4);
  }
  addHum(x, y, z) {
    const A = this.ctx,
      g = this.gain(0.055),
      p = this.pan(x, y, z, 1.1, 1.9, 'equalpower'),
      b = 59.6 + R() * 0.8;
    for (const [m, a] of [
      [1, 0.5],
      [2, 1],
      [3, 0.22],
      [4, 0.35],
      [6, 0.14],
    ]) {
      const o = A.createOscillator();
      o.frequency.value = b * m;
      const q = this.gain(a);
      o.connect(q).connect(g);
      o.start();
    }
    const n = this.gain(0.5);
    this.loop(this.white, 0.5)
      .connect(this.filt('bandpass', 380, 0.8))
      .connect(n)
      .connect(g);
    g.connect(p).connect(this.master);
    this.hums = this.hums || [];
    this.hums.push(g);
  }
  addVent(x, y, z) {
    const g = this.gain(0.26),
      p = this.pan(x, y, z, 2.6, 1.5, 'equalpower');
    this.loop(this.white, 0.8)
      .connect(this.filt('lowpass', 520, 0.4))
      .connect(g);
    this.loop(this.brown, 1.1).connect(this.gain(0.5)).connect(g);
    g.connect(p);
    p.connect(this.master);
    p.connect(this.rev);
    this.vents = this.vents || [];
    this.vents.push(g);
  }
  fireVoice() {
    const p = this.pan(0, -50, 0, 2.2, 1.05),
      out = this.gain(1);
    out.connect(p);
    p.connect(this.master);
    p.connect(this.rev);
    const roar = this.gain(0),
      rf = this.filt('lowpass', 240, 0.6),
      fl = this.gain(0),
      hiss = this.gain(0);
    this.loop(this.brown, 1.0 + R() * 0.15)
      .connect(rf)
      .connect(roar)
      .connect(out);
    this.loop(this.brown, 2.6)
      .connect(this.filt('bandpass', 520, 0.5))
      .connect(fl)
      .connect(out);
    this.loop(this.white, 1).connect(this.filt('highpass', 3600)).connect(hiss).connect(out);
    const cr = this.crackle.map((b) => {
      const g = this.gain(0);
      this.loop(b, 0.85 + R() * 0.3)
        .connect(g)
        .connect(out);
      return g;
    });
    return { p, roar, rf, fl, hiss, cr, ph: R() * 99 };
  }
  update(cam, fwd, lights, dt, st) {
    if (!this.ready) return;
    const A = this.ctx,
      t = A.currentTime,
      L = A.listener,
      k = 0.06;
    if (L.positionX) {
      L.positionX.setTargetAtTime(cam.x, t, 0.02);
      L.positionY.setTargetAtTime(cam.y, t, 0.02);
      L.positionZ.setTargetAtTime(cam.z, t, 0.02);
      L.forwardX.setTargetAtTime(fwd.x, t, 0.02);
      L.forwardY.setTargetAtTime(fwd.y, t, 0.02);
      L.forwardZ.setTargetAtTime(fwd.z, t, 0.02);
    } else {
      L.setPosition(cam.x, cam.y, cam.z);
      L.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0);
    }
    const near = (lights || []).map((c) => ({ c, w: c.p / ((c.x - cam.x) ** 2 + (c.z - cam.z) ** 2 + 6) })).sort((a, b) => b.w - a.w);
    this.fires.forEach((v, i) => {
      const c = near[i] && near[i].c,
        p = c ? c.p : 0;
      const s = Math.sqrt(p),
        T = t + v.ph;
      const fl = 0.75 + 0.25 * Math.sin(T * 5.3) * Math.sin(T * 3.1 + 1);
      if (c) {
        v.p.positionX.setTargetAtTime(c.x, t, 0.12);
        v.p.positionY.setTargetAtTime(c.y, t, 0.12);
        v.p.positionZ.setTargetAtTime(c.z, t, 0.12);
      }
      v.roar.gain.setTargetAtTime(clamp(s * 0.16, 0, 2.6) * fl, t, k);
      v.rf.frequency.setTargetAtTime(150 + Math.min(900, s * 62) * fl, t, k);
      v.fl.gain.setTargetAtTime(clamp(s * 0.2, 0, 1.0) * (fl * fl), t, k * 0.5);
      v.hiss.gain.setTargetAtTime(clamp(s * 0.01, 0, 0.06), t, k);
      v.cr[0].gain.setTargetAtTime(p > 0.01 ? clamp(0.9 - s * 0.06, 0.25, 0.9) : 0, t, 0.2);
      v.cr[1].gain.setTargetAtTime(clamp((s - 0.8) * 0.3, 0, 0.8), t, 0.2);
      v.cr[2].gain.setTargetAtTime(clamp((s - 3) * 0.12, 0, 0.7), t, 0.2);
    });
    const pw = st.power;
    if (this.hums) for (const g of this.hums) g.gain.setTargetAtTime(0.055 * pw, t, 0.6);
    if (this.vents) for (const g of this.vents) g.gain.setTargetAtTime(0.26 * pw, t, 1.2);
    this.muffle.frequency.setTargetAtTime(st.muffled ? 1400 : 20000, t, 0.4);
    this.creak = (this.creak || 20) - dt;
    if (this.creak < 0) {
      this.creak = 9 + R() * 26;
      const a = R() * 6.28,
        d = 14 + R() * 20;
      this.impact('metal', cam.x + Math.cos(a) * d, 7, cam.z + Math.sin(a) * d, 0.16 + R() * 0.2, 0.55);
    }
  }
  // short synthesised events ------------------------------------------------------------------------------------
  hit(o, x, y, z, vol) {
    const A = this.ctx,
      t = A.currentTime + 0.001,
      out = this.gain(vol),
      p = this.pan(x, y, z, o.ref || 2, 1.15, vol > 0.25 ? 'HRTF' : 'equalpower');
    out.connect(p);
    p.connect(this.master);
    p.connect(this.rev);
    if (o.n) {
      const [f, q, dec, type, amp = 1] = o.n,
        s = A.createBufferSource();
      s.buffer = this.white;
      s.playbackRate.value = 0.7 + R() * 0.6;
      const g = this.gain(0);
      g.gain.setValueAtTime(amp, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dec);
      s.connect(this.filt(type || 'bandpass', f * (0.85 + R() * 0.3), q))
        .connect(g)
        .connect(out);
      s.start(t, R());
      s.stop(t + dec + 0.02);
    }
    for (const [f, dec, amp, drop = 1] of o.m || []) {
      const q = A.createOscillator(),
        g = this.gain(0),
        F = f * (0.94 + R() * 0.12);
      q.frequency.setValueAtTime(F, t);
      if (drop !== 1) q.frequency.exponentialRampToValueAtTime(F * drop, t + dec);
      g.gain.setValueAtTime(amp, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dec);
      q.connect(g).connect(out);
      q.start(t);
      q.stop(t + dec + 0.02);
    }
    setTimeout(() => {
      out.disconnect();
      p.disconnect();
    }, 3500);
  }
  impact(kind, x, y, z, v, pitch = 1) {
    if (!this.ready) return;
    const now = performance.now();
    if (now - (this.last[kind] || 0) < 28) return;
    this.last[kind] = now;
    v = clamp(v);
    const p = pitch * (0.9 + R() * 0.2);
    const K = {
      card: {
        n: [420 * p, 0.8, 0.13, 'lowpass', 1.4],
        m: [
          [92 * p, 0.13, 0.9, 0.6],
          [168 * p, 0.07, 0.4],
        ],
      },
      soft: { n: [300 * p, 0.6, 0.1, 'lowpass', 1.2], m: [[70 * p, 0.09, 0.5, 0.7]] },
      bag: { n: [3000 * p, 0.5, 0.16, 'bandpass', 0.8], m: [[110 * p, 0.06, 0.4]] },
      plast: {
        n: [900 * p, 1.2, 0.07],
        m: [
          [240 * p, 0.1, 0.5],
          [410 * p, 0.07, 0.3],
        ],
      },
      jug: {
        n: [600 * p, 1, 0.09],
        m: [
          [130 * p, 0.16, 0.8, 0.75],
          [305 * p, 0.09, 0.3],
        ],
      },
      wood: {
        n: [800 * p, 1, 0.05],
        m: [
          [210 * p, 0.1, 0.8],
          [470 * p, 0.06, 0.5],
          [780 * p, 0.04, 0.25],
        ],
      },
      rubber: { m: [[78 * p, 0.2, 1, 0.7]], n: [240, 0.7, 0.08, 'lowpass', 0.8] },
      can: {
        n: [2600 * p, 1.4, 0.05],
        m: [
          [720 * p, 0.16, 0.3],
          [1710 * p, 0.11, 0.22],
          [2950 * p, 0.08, 0.14],
        ],
      },
      glass: {
        n: [5200, 0.8, 0.1, 'highpass', 0.4],
        m: [
          [2300 * p, 0.22, 0.26],
          [3870 * p, 0.16, 0.2],
          [5600 * p, 0.1, 0.12],
        ],
      },
      metal: {
        n: [1800 * p, 0.8, 0.07],
        m: [
          [196 * p, 1.1, 0.34],
          [433 * p, 0.8, 0.28],
          [871 * p, 0.55, 0.2],
          [1467 * p, 0.35, 0.14],
          [2333 * p, 0.2, 0.08],
        ],
      },
    };
    this.hit(K[kind] || K.card, x, y, z, v * 1.1);
  }
  play(name, x, y, z, v = 1) {
    if (!this.ready) return;
    const now = performance.now();
    if (now - (this.last['p' + name] || 0) < 60) return;
    this.last['p' + name] = now;
    const later = (ms, f) => setTimeout(f, ms);
    switch (name) {
      case 'steel':
        this.impact('metal', x, y, z, 0.9, 0.5);
        later(180, () => this.hit({ n: [300, 0.7, 0.9, 'lowpass', 1.6], m: [[52, 0.9, 1, 0.6]], ref: 5 }, x, y, z, 0.9));
        break;
      case 'glass':
        for (let i = 0; i < 7; i++)
          later(i * i * 9, () => {
            this.last.glass = 0;
            this.impact('glass', x, y, z, v * (0.8 - i * 0.08), 0.8 + R() * 0.7);
          });
        this.hit({ n: [3800, 0.5, 0.4, 'highpass', 0.7] }, x, y, z, v * 0.7);
        break;
      case 'steam':
        this.hit({ n: [4200, 0.4, 1.6, 'highpass', 0.5] }, x, y, z, v * 0.6);
        break;
      case 'pop':
        this.hit({ n: [1500, 0.6, 0.09, 'bandpass', 2.2], m: [[180, 0.1, 1, 0.4]] }, x, y, z, v);
        break;
      case 'fall':
        this.hit({ n: [340, 0.6, 0.35, 'lowpass', 1.4], m: [[64, 0.25, 0.8, 0.6]] }, x, y, z, v * 0.7);
        break;
      case 'dooropen':
        this.hit({ n: [900, 0.6, 0.12, 'bandpass', 0.8], m: [[140, 0.08, 0.5]] }, x, y, z, v * 0.5);
        later(40, () => this.hit({ n: [2400, 0.4, 0.35, 'bandpass', 0.3] }, x, y, z, v * 0.5));
        break;
      case 'doorclose':
        this.hit({ n: [1800, 0.5, 0.3, 'bandpass', 0.25] }, x, y, z, v * 0.5);
        break;
      case 'doorshut':
        this.hit(
          {
            n: [500, 0.7, 0.12, 'lowpass', 1.5],
            m: [
              [88, 0.18, 1, 0.7],
              [420, 0.1, 0.25],
              [1250, 0.16, 0.1],
            ],
          },
          x,
          y,
          z,
          v,
        );
        break;
      case 'sprinkler':
        this.hit({ n: [2600, 0.4, 0.5, 'bandpass', 1], m: [[1900, 0.14, 0.4]], ref: 5 }, x, y, z, v);
        break;
      case 'click':
        this.hit({ n: [3500, 1.5, 0.018, 'bandpass', 1] }, x, y, z, v * 0.5);
        break;
      case 'breaker':
        this.hit(
          {
            n: [700, 0.7, 0.1, 'lowpass', 2],
            m: [
              [74, 0.3, 1, 0.6],
              [610, 0.06, 0.3],
            ],
            ref: 6,
          },
          x,
          y,
          z,
          v,
        );
        break;
      case 'whoosh':
        this.hit({ n: [420, 0.5, 0.45, 'lowpass', 1.5], m: [[60, 0.35, 0.5, 0.6]] }, x, y, z, v);
        break;
      case 'throw':
        this.hit({ n: [900, 0.5, 0.18, 'bandpass', 0.5] }, x, y, z, v * 0.4);
        break;
    }
  }
  step(x, z, run, wet) {
    if (!this.ready) return;
    this.hit(
      {
        n: [wet ? 1900 : 1150, 0.7, wet ? 0.11 : 0.055, 'bandpass', wet ? 0.8 : 0.55],
        m: [
          [run ? 82 : 96, 0.07, 0.75, 0.7],
          [310, 0.03, 0.16],
        ],
      },
      x,
      0.05,
      z,
      run ? 0.42 : 0.26,
    );
    setTimeout(() => this.ready && this.hit({ n: [2400, 0.6, 0.035, 'bandpass', 0.3] }, x, 0.05, z, 0.13), 55 + R() * 20);
  }
  // sustained one-off voices (tools, carts, sprinklers)
  sustain(id, on, x, y, z, v) {
    if (!this.ready) return;
    this.sus = this.sus || {};
    let s = this.sus[id];
    if (!s) {
      if (!on) return;
      const p = this.pan(x, y, z, 1.4, 1),
        g = this.gain(0);
      g.connect(p);
      p.connect(this.master);
      p.connect(this.rev);
      if (id === 'torch') {
        this.loop(this.white, 1.1)
          .connect(this.filt('bandpass', 1500, 0.5))
          .connect(this.gain(0.55))
          .connect(g);
        this.loop(this.brown, 1.8).connect(this.gain(0.7)).connect(g);
      } else if (id === 'ext') {
        this.loop(this.white, 1)
          .connect(this.filt('bandpass', 2600, 0.35))
          .connect(this.gain(1.1))
          .connect(g);
        this.loop(this.brown, 1.5).connect(this.gain(0.8)).connect(g);
      } else if (id === 'cart') {
        this.loop(this.crackle[2], 1.7)
          .connect(this.filt('bandpass', 2300, 0.8))
          .connect(this.gain(1.5))
          .connect(g);
        this.loop(this.brown, 2.2)
          .connect(this.filt('bandpass', 240, 0.7))
          .connect(this.gain(0.9))
          .connect(g);
      } else {
        this.loop(this.white, 0.9)
          .connect(this.filt('bandpass', 1700, 0.3))
          .connect(this.gain(0.5))
          .connect(g);
      }
      s = this.sus[id] = { p, g };
    }
    const t = this.ctx.currentTime;
    s.p.positionX.setTargetAtTime(x, t, 0.03);
    s.p.positionY.setTargetAtTime(y, t, 0.03);
    s.p.positionZ.setTargetAtTime(z, t, 0.03);
    s.g.gain.setTargetAtTime(on ? v : 0, t, on ? 0.05 : 0.09);
  }
  setVolume(v) {
    this.vol = v;
    if (this.ready) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }
}
