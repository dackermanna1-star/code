// Little synthesised sounds for the games, on top of the system sound bus (so volume and mute are respected).
import { buses, soundCfg, hold } from '../core/sound.js';
const allowed = () => { const c = soundCfg(); return !c.mute && c.ui && (!navigator.userActivation || navigator.userActivation.hasBeenActive); };

export function makeSfx(on) {
  const ok = () => on() && allowed();
  const loops = new Set();
  const S = {
    /** tone(440, .1, {type:'square', vol:.05, to:880, at:0, lp:2000}) */
    tone(f, d = .1, { type = 'square', vol = .05, to, at = 0, lp, a = .004, det = 0 } = {}) {
      if (!ok()) return; const { ctx, ui } = buses(); if (!ctx) return; const t = ctx.currentTime + .004 + at;
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.detune.value = det; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      let n = o; if (lp) { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = lp; n.connect(b); n = b; }
      n.connect(g).connect(ui); o.start(t); o.stop(t + d + .02);
    },
    noise(d = .1, { vol = .1, f = 2000, q = .8, type = 'bandpass', to, at = 0, a = .001 } = {}) {
      if (!ok()) return; const { ctx, ui, noise } = buses(); if (!ctx) return; const t = ctx.currentTime + .004 + at;
      const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; const b = ctx.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      s.connect(b).connect(g).connect(ui); s.start(t, Math.random()); s.stop(t + d + .02);
    },
    /** seq([[f, beats], …] | [f, f, …], secondsPerStep, opts) — f = 0 is a rest */
    seq(list, step = .1, o = {}) { let t = o.at || 0; for (const n of list) { const [f, b] = Array.isArray(n) ? n : [n, 1]; if (f) S.tone(f, step * b * (o.len || .95), { ...o, at: t }); t += step * b; } },
    /** A continuous sound (engine, thruster). {vol(v), freq(f), stop()} */
    loop({ type = 'sawtooth', f = 80, lp = 600, q = .7 } = {}) {
      let n = null; const L = {
        vol(v) {
          if (v <= 0.0001 && !n) return; if (!n) { if (!ok()) return; const { ctx, ui, noise } = buses(); if (!ctx) return; n = { ctx, rel: hold() }; n.g = ctx.createGain(); n.g.gain.value = 0; n.b = ctx.createBiquadFilter(); n.b.type = type === 'noise' ? 'bandpass' : 'lowpass'; n.b.frequency.value = lp; n.b.Q.value = q; if (type === 'noise') { n.o = ctx.createBufferSource(); n.o.buffer = noise; n.o.loop = true; } else { n.o = ctx.createOscillator(); n.o.type = type; n.o.frequency.value = f; } n.o.connect(n.b).connect(n.g).connect(ui); n.o.start(); }
          n.g.gain.setTargetAtTime(ok() ? v : 0, n.ctx.currentTime, .03);
        },
        freq(v, lp2) { if (!n) return; if (n.o.frequency) n.o.frequency.setTargetAtTime(v, n.ctx.currentTime, .04); else n.b.frequency.setTargetAtTime(v, n.ctx.currentTime, .05); if (lp2) n.b.frequency.setTargetAtTime(lp2, n.ctx.currentTime, .05); },
        stop() { if (!n) return; const m = n; n = null; m.g.gain.setTargetAtTime(0, m.ctx.currentTime, .03); setTimeout(() => { try { m.o.stop(); m.g.disconnect(); } catch { /* gone */ } m.rel(); }, 160); },
      };
      loops.add(L); return L;
    },
    hush() { loops.forEach(l => l.stop()); },
  };
  return S;
}
/** Note name → Hz: N('C4'), N('F#5') */
export const N = s => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); if (!m) return 0; return 440 * 2 ** (({ C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0)) / 12 + (+m[3] - 4)); };
export const tune = s => s.split(' ').map(x => { const [n, b] = x.split(':'); return [n === '-' ? 0 : N(n), +(b || 1)]; });
