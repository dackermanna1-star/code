// Rain as a crowd of single drops. Every surface gets its own short loop, built from thousands of impacts, and the mix follows where the listener stands.
const rnd = (a, b) => a + Math.random() * (b - a), SEC = 6;
function drops(C, rate, make, sec, done) { // seamless stereo loop: every drop wraps around the end. Built a few milliseconds at a time so that walking stays smooth
  const n = Math.floor(C.sampleRate * sec), B = C.createBuffer(2, n, C.sampleRate), L = B.getChannelData(0), R = B.getChannelData(1), sr = C.sampleRate, k = Math.floor(rate * sec); let i = 0, last = performance.now(); const some = () => { const t = performance.now(), max = t - last > 60 ? 40 : 5; /* when frames are slow anyway, a longer slice goes unnoticed */ while (i < k) { if ((i++ & 15) === 15 && performance.now() - t > max) { last = performance.now(); return void setTimeout(some, 12); } const p = Math.random(), gl = Math.cos(p * 1.571), gr = Math.sin(p * 1.571), d = make(sr); let j = (Math.random() * n) | 0; for (let q = 0; q < d.length; q++) { L[j] += d[q] * gl; R[j] += d[q] * gr; if (++j >= n) j = 0; } }
  setTimeout(finish, 12); }, finish = () => { let e = 0; for (let i = 0; i < n; i += 7) e += L[i] * L[i] + R[i] * R[i]; e = 0.12 / Math.max(1e-6, Math.sqrt((e / n) * 3.5)); for (let i = 0; i < n; i++) { L[i] = Math.tanh(L[i] * e * 1.6) / 1.6; R[i] = Math.tanh(R[i] * e * 1.6) / 1.6; } done(B); }; some();
}
// one impact: a click of filtered noise, then sometimes the ring of a trapped air bubble, whose pitch climbs as it nears the surface
const hit = (o) => (sr) => {
  const amp = 0.15 + Math.random() ** 5 * 2.2, dur = rnd(...o.d), bub = Math.random() < o.b, bt = bub ? rnd(...o.bd) : 0, n = Math.floor(sr * Math.max(dur * 4, bt * 4.5)), out = new Float32Array(n), c = Math.exp((-6.283 * rnd(...o.f)) / sr), dk = Math.exp(-1 / (sr * dur)); let lp = 0, hp = 0, e = amp * o.n; const f0 = bub ? rnd(...o.bf) : 0, bd = bub ? Math.exp(-1 / (sr * bt)) : 0, up = 1 + rnd(0, 0.9) / (n || 1); let ph = 0, w = (6.283 * f0) / sr, be = amp * (o.bg ?? 0.5);
  for (let i = 0; i < n; i++) { const x = Math.random() * 2 - 1; lp = lp * c + x * (1 - c); hp += (lp - hp) * (o.hp || 0.02); out[i] = (lp - hp) * e * 3; e *= dk; if (bub) { out[i] += Math.sin(ph) * be * Math.min(1, i / 24); ph += w; w *= up; be *= bd; } } const fade = Math.min(64, n >> 1); for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade; return out;
};
const KIND = {
  far:   [1700, hit({ d: [0.0008, 0.0030], f: [3500, 11000], n: 1, b: 0.10, bf: [2500, 7000], bd: [0.002, 0.005], bg: 0.25, hp: 0.10 })], // the whole street at once
  near:  [70, hit({ d: [0.0010, 0.0035], f: [2500, 9000], n: 1.1, b: 0.55, bf: [1500, 6500], bd: [0.004, 0.014], bg: 0.45, hp: 0.06 })], // drops into the film on asphalt a step away
  leaf:  [260, hit({ d: [0.0025, 0.0080], f: [700, 3200], n: 1.5, b: 0.0, bf: [0, 0], bd: [0.01, 0.01], hp: 0.03 })],
  roof:  [230, hit({ d: [0.0040, 0.0140], f: [260, 1500], n: 1.7, b: 0.30, bf: [180, 620], bd: [0.008, 0.024], bg: 0.45, hp: 0.012 })],
  metal: [90, hit({ d: [0.0020, 0.0060], f: [900, 4200], n: 1.0, b: 0.85, bf: [320, 1900], bd: [0.012, 0.045], bg: 0.40, hp: 0.03 })],
  gut:   [150, hit({ d: [0.0020, 0.0060], f: [900, 3500], n: 0.35, b: 1.0, bf: [380, 1700], bd: [0.012, 0.050], bg: 0.75, hp: 0.05 })], // water running along the kerb: nothing but bubbles
  drip:  [5, hit({ d: [0.0015, 0.0040], f: [1500, 5000], n: 0.6, b: 1.0, bf: [700, 2600], bd: [0.015, 0.050], bg: 0.9, hp: 0.05 })],
};
export class RainSound {
  constructor(snd) { // open air passes through a low-pass that closes under a roof
    const C = (this.c = snd.c); this.snd = snd; this.out = C.createGain(); this.lp = C.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 17000; this.lp.Q.value = 0.3; this.out.connect(this.lp); this.lp.connect(snd.m); this.g = {}; this.todo = Object.keys(KIND); this.build();
    this.bed = snd.loop('highpass', 1100, 0.2, 0, this.out); this.low = snd.loop('lowpass', 420, 0.3, 0, this.out); this.tyre = snd.loop('bandpass', 1500, 0.6, 0, this.out);
  }
  build() { const k = this.todo.shift(); if (!k) return; const C = this.c, [rate, make] = KIND[k]; drops(C, rate, make, k === 'drip' ? 9 : SEC, (B) => { const s = C.createBufferSource(), G = C.createGain(); s.buffer = B; s.loop = true; s.playbackRate.value = rnd(0.94, 1.06); G.gain.value = 0; s.connect(G); G.connect(k === 'roof' ? this.snd.m : this.out); s.start(0, rnd(0, 4)); this.g[k] = G.gain; this.build(); }); }
  // {rain, wet, pud, roof, tree, gutter (m), car (m), gust}
  update(o) {
    const now = this.c.currentTime, S = (a, v, k = 0.7) => a && a.setTargetAtTime(v, now, k), r = o.rain, r2 = r ** 0.8, open = 1 - o.roof, g = this.g, sw = 0.86 + 0.14 * o.gust; S(this.lp.frequency, 1700 + 15300 * open ** 1.5, 0.35); S(this.out.gain, 0.62 + 0.38 * open, 0.35);
    S(this.bed.G.gain, 0.26 * r2 * sw); S(this.low.G.gain, 0.22 * r * r * sw); S(g.far, 1.75 * r2 * sw); S(g.near, 1.05 * Math.min(1, r * 2.2) * open * (1 - 0.6 * o.tree)); S(g.leaf, (0.25 + 1.25 * o.tree) * r2); S(g.roof, 2.3 * r2 * o.roof + 0.12 * r2, 0.35); S(g.metal, (1.3 * r2) / (1 + (o.car / 2.2) ** 2)); S(g.gut, ((1.25 * o.pud * (0.12 + 0.88 * r)) / (1 + (o.gutter / 2.4) ** 2)) * open); S(g.drip, 0.55 * o.wet * (0.35 + 0.65 * Math.max(o.roof, o.tree)) * (1 - 0.5 * r)); S(this.tyre.G.gain, 0.035 * o.wet, 1.5);
  }
  thunder(km) { // arrives when sound would; close strikes crack, distant ones only roll
    const C = this.c, sr = C.sampleRate, near = Math.max(0, 1 - km / 1.5), len = 4.5 + Math.random() * 4 + km, n = Math.floor(sr * len), B = C.createBuffer(2, n, sr), t0 = C.currentTime + (km * 1000) / 343, claps = Array.from({ length: 6 + ((Math.random() * 7) | 0) }, (_, i) => [i ? Math.random() ** 1.5 * (len - 2.5) : 0.02, i ? 0.25 + Math.random() * 0.75 : 1, rnd(0.25, 1.1)]); const rise = sr * (0.004 + 0.10 * (1 - near)), H = claps.map(([t, a, d]) => ({ s: Math.floor(t * sr), g: a, k: Math.exp(-1 / (sr * d)) }));
    const D = [B.getChannelData(0), B.getChannelData(1)], A = [0, 0], L = [0, 0]; let i = 0;
    const some = () => { // in slices while the sound is still on its way, so that the picture does not hitch at the flash
      const T = performance.now(); while (i < n) { i = this.mix(i, n, sr, H, rise, near, D, A, L); if (performance.now() - T > 4) return void setTimeout(some, 8); } play();
    };
    const play = () => {
      const s = C.createBufferSource(), F = C.createBiquadFilter(), G = C.createGain(), P = C.createStereoPanner(); s.buffer = B; F.type = 'lowpass'; F.frequency.setValueAtTime(260 + 5200 * near ** 1.5, t0); F.frequency.exponentialRampToValueAtTime(130 + 200 * near, t0 + len * 0.7); G.gain.value = 0.86 / (1 + km * 0.45); P.pan.value = rnd(-0.5, 0.5); s.connect(F); F.connect(G); G.connect(P); P.connect(this.lp); const at = Math.max(t0, C.currentTime); s.start(at); if (near > 0.3) for (let i = 0; i < 5; i++) this.snd.burst(at + i * rnd(0.008, 0.05), rnd(1800, 5200), 0.5, 0.10, 0.9 * near, rnd(-0.6, 0.6));
    }; some();
  }
  mix(i, n, sr, H, rise, near, D, A, L) { // 2048 samples of overlapping claps
    const e = Math.min(n, i + 2048); for (; i < e; i++) { let E = 0; for (const h of H) if (i >= h.s && h.g > 1e-5) { E += h.g * Math.min(1, (i - h.s) / rise); h.g *= h.k; } E *= Math.min(1, (n - i) / (sr * 1.2)); for (let c = 0; c < 2; c++) { const w = Math.random() * 2 - 1; A[c] = 0.9965 * A[c] + 0.052 * w; L[c] = 0.93 * L[c] + 0.07 * w; D[c][i] = (A[c] * 1.5 + L[c] * near * 0.8) * E; } } return i;
  }
  step(t, g, p, soft, pud) { // wet soles: a slap and a spray, a squelch on grass, a real splash in standing water
    const S = this.snd, w = this.wet || 0; if (soft) { S.burst(t + 0.01, rnd(520, 820), 1.1, 0.13, 0.22 * g * w, p); S.burst(t + 0.09, rnd(1300, 2100), 1.4, 0.10, 0.10 * g * w, p); } else { S.burst(t + 0.003, rnd(2600, 4200), 0.7, 0.085, 0.24 * g * w, p); S.burst(t + 0.055, rnd(4200, 6500), 0.6, 0.10, 0.09 * g * w, p); }
    if (pud > 0.05) { S.burst(t + 0.006, rnd(700, 1100), 0.6, 0.20, 0.42 * g * pud, p); S.burst(t + 0.03, rnd(2400, 3600), 0.5, 0.26, 0.26 * g * pud, p); for (let i = 0; i < 5; i++) { const f = rnd(420, 1500); S.tone(t + 0.05 + Math.random() * 0.2, f, f * rnd(1.2, 1.7), rnd(0.02, 0.05), 0.045 * g * pud, p); } }
  }
}
