// All audio is synthesised on demand with Web Audio — there are no samples. The context sleeps when idle.
import { store } from './store.js';
import { bus } from './bus.js';
import { rnd } from './dom.js';

let ctx = null, master, ui, music, amb, noiseBuf, idle = 0, holds = 0;
const cfg = () => store.get('sound', { vol: 0.6, mute: false, ui: true, typing: true, ambience: false, pageMusic: true });
export const soundCfg = cfg;
export function setSound(p) { store.set('sound', { ...cfg(), ...p }); apply(); bus.emit('sound', cfg()); }
function apply() {
  if (!ctx) return; const c = cfg(), t = ctx.currentTime;
  master.gain.setTargetAtTime(c.mute ? 0 : c.vol * c.vol * 1.3, t, .02);
  ui.gain.value = c.ui ? 1 : 0;
  c.ambience && !c.mute ? ambience(true) : ambience(false);
}
export function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ctx.destination);
    master = ctx.createGain(); master.connect(comp);
    ui = ctx.createGain(); ui.connect(master); music = ctx.createGain(); music.connect(master); amb = ctx.createGain(); amb.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    apply();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  clearTimeout(idle); idle = setTimeout(sleepIfIdle, 9000);
  return ctx;
}
function sleepIfIdle() { if (ctx && !holds && ctx.state === 'running') ctx.suspend(); else idle = setTimeout(sleepIfIdle, 9000); }
/** Keep the context awake (music playing). Returns a release function. */
export function hold() { holds++; let done = false; audio(); return () => { if (!done) { done = true; holds--; } }; }
export const buses = () => ({ ctx: audio(), master, ui, music, noise: noiseBuf });

function tone(f, t, d, { type = 'sine', vol = .2, a = .005, to, out = ui, pan, q, lp } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  let n = o; if (lp) { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = lp; b.Q.value = q || .7; n.connect(b); n = b; }
  n.connect(g); if (pan != null && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(out); } else g.connect(out);
  o.start(t); o.stop(t + d + .02); return o;
}
function noise(t, d, { vol = .2, f = 2000, q = .8, type = 'bandpass', a = .001, to, out = ui } = {}) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const b = ctx.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); b.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + d + .02); return s;
}
const bell = (f, t, v = .12, d = 1.6, pan) => { tone(f, t, d, { vol: v, pan }); tone(f * 2.01, t, d * .6, { vol: v * .35, pan }); tone(f * 3.9, t, d * .25, { vol: v * .15, pan }); };
const pad = (f, t, d, v = .06, pan = 0) => { for (const k of [-4, 3]) { const o = ctx.createOscillator(), g = ctx.createGain(), b = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = k; b.type = 'lowpass'; b.frequency.setValueAtTime(300, t); b.frequency.linearRampToValueAtTime(2200, t + d * .45); b.frequency.linearRampToValueAtTime(400, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .35); g.gain.linearRampToValueAtTime(0, t + d); const p = ctx.createStereoPanner(); p.pan.value = pan + k / 12; o.connect(b).connect(g).connect(p).connect(ui); o.start(t); o.stop(t + d); } };

const FX = {
  startup(t) { [[155.56, 0], [233.08, .05], [311.13, .1], [466.16, .5]].forEach(([f, d]) => pad(f, t + d, 3.6, .035)); [622.25, 932.33, 830.61, 1244.5].forEach((f, i) => bell(f, t + .25 + i * .34, .09, 2.4, (i - 1.5) / 3)); bell(1864.66, t + 1.75, .035, 2.6, .4); },
  shutdown(t) { [830.61, 622.25, 466.16, 311.13].forEach((f, i) => bell(f, t + i * .26, .09, 1.8, (1.5 - i) / 3)); [155.56, 207.65, 311.13].forEach(f => pad(f, t, 2.5, .03)); },
  logon(t) { bell(587.33, t, .08, 1.2); bell(880, t + .13, .08, 1.4); },
  error(t) { tone(196, t, .5, { type: 'triangle', vol: .26 }); tone(293.66, t, .42, { type: 'triangle', vol: .14 }); tone(415.3, t, .3, { vol: .08 }); },
  exclaim(t) { bell(523.25, t, .13, .7); bell(392, t + .1, .1, .9); },
  question(t) { bell(659.25, t, .1, .6); bell(783.99, t + .09, .09, .8); },
  info(t) { bell(783.99, t, .1, .8); bell(587.33, t + .07, .07, .9); },
  ding(t) { bell(880, t, .12, .8); },
  balloon(t) { tone(700, t, .09, { to: 1150, vol: .1 }); tone(1150, t + .07, .25, { vol: .08 }); },
  nav(t) { noise(t, .022, { vol: .16, f: 2400, q: 1.5 }); tone(1900, t, .014, { type: 'square', vol: .035 }); noise(t + .045, .016, { vol: .07, f: 3600, q: 2 }); },
  click(t) { noise(t, .012, { vol: .07, f: 3200, q: 1 }); },
  minimize(t) { tone(900, t, .1, { to: 380, vol: .045, type: 'triangle' }); }, restore(t) { tone(400, t, .1, { to: 920, vol: .045, type: 'triangle' }); }, maximize(t) { tone(480, t, .09, { to: 1000, vol: .045, type: 'triangle' }); },
  menu(t) { noise(t, .009, { vol: .04, f: 4200 }); },
  recycle(t) { for (let i = 0; i < 9; i++) noise(t + i * .037 + rnd(0, .02), rnd(.03, .09), { vol: rnd(.05, .15), f: rnd(1500, 5200), q: .9 }); noise(t + .33, .2, { vol: .1, f: 900, to: 300 }); },
  msgin(t) { tone(1046.5, t, .12, { vol: .13, type: 'triangle' }); tone(1318.5, t + .085, .12, { vol: .13, type: 'triangle' }); tone(1568, t + .17, .34, { vol: .12, type: 'triangle' }); },
  msgout(t) { tone(880, t, .06, { to: 1320, vol: .05, type: 'triangle' }); },
  signin(t) { [[196, .0], [174, .13], [220, .26]].forEach(([f, d]) => { tone(f, t + d, .09, { vol: .24, to: f * .6, type: 'sine' }); noise(t + d, .035, { vol: .15, f: 750, q: 1.2 }); }); },
  signout(t) { noise(t, .1, { vol: .14, f: 420, q: 1.4 }); tone(110, t + .02, .16, { vol: .24, to: 65 }); },
  nudge(t) { for (let i = 0; i < 7; i++) { tone(i % 2 ? 82 : 98, t + i * .07, .075, { type: 'sawtooth', vol: .14, lp: 700 }); } },
  mail(t) { bell(1174.7, t, .1, .9); bell(1174.7, t + .18, .09, .9); bell(1568, t + .36, .1, 1.3); },
  done(t) { bell(783.99, t, .09, .7); bell(987.77, t + .1, .09, .7); bell(1174.7, t + .2, .1, 1.2); },
  tada(t) { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { tone(f, t, .18, { type: 'sawtooth', vol: .05, lp: 2600 }); tone(f, t + .2, 1.1, { type: 'sawtooth', vol: .055, lp: 3200, a: .02 }); }); },
  key(t) { const f = rnd(1700, 3200); noise(t, .016, { vol: rnd(.05, .09), f, q: 1.1 }); noise(t + .012, .03, { vol: .03, f: 420, q: .8 }); },
  space(t) { noise(t, .025, { vol: .09, f: 1100, q: .9 }); tone(150, t, .035, { vol: .05 }); },
  power(t) { noise(t, .035, { vol: .4, f: 1300, q: .7 }); tone(70, t, .12, { vol: .3, to: 45 }); },
  beep(t) { tone(988, t, .13, { type: 'square', vol: .06 }); },
  degauss(t) { tone(50, t, 1.1, { type: 'sawtooth', vol: .32, lp: 260 }); tone(100, t, .8, { type: 'square', vol: .07, lp: 400 }); noise(t, .5, { vol: .06, f: 6000, type: 'highpass' }); },
  hdd(t) { const n = 3 + Math.random() * 9 | 0; let u = t; for (let i = 0; i < n; i++) { u += rnd(.018, .11); noise(u, .012, { vol: rnd(.02, .07), f: rnd(700, 1500), q: 3 }); } },
  card(t) { noise(t, .05, { vol: .11, f: 2600, q: .6, to: 900 }); },
  boom(t) { noise(t, .7, { vol: .5, f: 420, type: 'lowpass', to: 50, q: .6 }); tone(90, t, .5, { vol: .4, to: 30 }); },
  coin(t) { tone(988, t, .07, { type: 'square', vol: .06 }); tone(1319, t + .07, .28, { type: 'square', vol: .06 }); },
  hit(t) { tone(220, t, .08, { type: 'square', vol: .07, to: 110 }); }, bounce(t) { tone(440, t, .05, { type: 'square', vol: .045, to: 660 }); },
  shoot(t) { tone(1400, t, .12, { type: 'square', vol: .045, to: 200 }); }, hurt(t) { tone(300, t, .3, { type: 'sawtooth', vol: .09, to: 60 }); },
  jump(t) { tone(280, t, .16, { type: 'square', vol: .05, to: 760 }); }, lose(t) { [392, 370, 349, 262].forEach((f, i) => tone(f, t + i * .17, .2, { type: 'square', vol: .06 })); }, win(t) { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, t + i * .1, .14, { type: 'square', vol: .055 })); },
};
export const sound = {
  play(n) { const c = cfg(); if (c.mute || !FX[n]) return; if (!c.ui && !['msgin', 'mail'].includes(n)) return; if (!ctx && !navigator.userActivation?.hasBeenActive) return; if (!audio()) return; FX[n](ctx.currentTime + .005); },
  typing(e) { if (!cfg().typing || e.repeat || e.metaKey || e.ctrlKey || e.key.length > 1 && !['Backspace', 'Enter'].includes(e.key)) return; this.play(e.key === ' ' || e.key === 'Enter' ? 'space' : 'key'); },
};

// ── room tone: case fan, CRT, and a hard disk that occasionally thinks about something ──
let ambNodes = null, hddT = 0;
function ambience(on) {
  if (!on) { if (ambNodes) { ambNodes.rel(); ambNodes.list.forEach(n => n.stop()); ambNodes = null; clearTimeout(hddT); } return; }
  if (ambNodes || !ctx) return;
  const mk = (type, f, q, v) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = ctx.createGain(); g.gain.value = v; s.connect(b).connect(g).connect(amb); s.start(); return s; };
  const hum = ctx.createOscillator(), hg = ctx.createGain(); hum.frequency.value = 118; hg.gain.value = .006; hum.connect(hg).connect(amb); hum.start();
  ambNodes = { rel: hold(), list: [mk('lowpass', 320, .5, .035), mk('bandpass', 860, 5, .006), hum] };
  const tick = () => { if (!document.hidden) { const o = ui; ui = amb; FX.hdd(ctx.currentTime); ui = o; } hddT = setTimeout(tick, rnd(5000, 26000)); }; hddT = setTimeout(tick, 4000);
}
export const startAmbience = () => { if (audio()) apply(); };

// ── the modem ──────────────────────────────────────────────────────────────
/** Plays a 56k handshake. Returns {stop, duration, marks:[seconds,…]} — dial, ring, answer, negotiate, done. */
export function modem(fast = false) {
  const marks = fast ? [0, 1.5, 2.1, 3.4, 5.6] : [0, 1.9, 4.2, 7.4, 13.2];
  const silent = cfg().mute || !audio(); if (silent) return { stop() {}, duration: marks[4], marks };
  const out = ctx.createGain(); out.gain.value = .5; const tel = ctx.createBiquadFilter(); tel.type = 'bandpass'; tel.frequency.value = 1700; tel.Q.value = .45; out.connect(tel).connect(master);
  const rel = hold(), t = ctx.currentTime + .05, O = { out }; const T = (f, a, d, v = .12, type = 'sine') => tone(f, t + a, d, { vol: v, type, out, a: .004 });
  const sus = (f, a, d, v = .1, type = 'sine', fm) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t + a); g.gain.linearRampToValueAtTime(v, t + a + .01); g.gain.setValueAtTime(v, t + a + d - .01); g.gain.linearRampToValueAtTime(0, t + a + d); o.connect(g).connect(out); if (fm) fm(o, t + a); o.start(t + a); o.stop(t + a + d); };
  const hiss = (a, d, v, f = 1800, q = .5) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const g = ctx.createGain(); g.gain.setValueAtTime(0, t + a); g.gain.linearRampToValueAtTime(v, t + a + .015); g.gain.setValueAtTime(v, t + a + d - .02); g.gain.linearRampToValueAtTime(0, t + a + d); s.connect(b).connect(g).connect(out); s.start(t + a, Math.random()); s.stop(t + a + d); };
  // off hook, dial tone, DTMF
  noise(t, .03, { vol: .3, f: 900, out }); sus(350, .05, marks[1] * .32, .08); sus(440, .05, marks[1] * .32, .08);
  const dt = { 1: [697, 1209], 2: [697, 1336], 3: [697, 1477], 4: [770, 1209], 5: [770, 1336], 6: [770, 1477], 7: [852, 1209], 8: [852, 1336], 9: [852, 1477], 0: [941, 1336] };
  [...'5550142'].forEach((c, i) => { const a = marks[1] * .38 + i * marks[1] * .085; for (const f of dt[c]) sus(f, a, marks[1] * .055, .11); });
  // ring
  const rg = marks[2] - marks[1]; for (const f of [440, 480]) sus(f, marks[1] + .15, Math.min(1.3, rg * .6), .07);
  // answer: 2100 Hz with phase reversals, then V.8 warble
  noise(t + marks[2], .05, { vol: .3, f: 1200, out }); const an = (marks[3] - marks[2]) * .62; sus(2100, marks[2] + .1, an, .12); for (let i = 1; i < 4; i++) noise(t + marks[2] + .1 + i * an / 4, .012, { vol: .2, f: 2100, out });
  for (let i = 0; i < 9; i++) { sus(i % 2 ? 980 : 1180, marks[2] + .2 + an + i * .045, .045, .12); sus(i % 3 ? 1650 : 1850, marks[2] + .2 + an + i * .045, .045, .07); }
  // probing tones, "bong", scrambled training
  const n = marks[4] - marks[3], s0 = marks[3]; hiss(s0 - .2, .25, .09, 1200, 1); [0.04, .1].forEach(k => { for (const f of [600, 1200, 2400, 1800]) sus(f, s0 + n * k, n * .04, .06); });
  sus(1200, s0 + n * .17, n * .1, .12, 'sine', (o, a) => { o.frequency.setValueAtTime(2400, a + n * .05); }); hiss(s0 + n * .28, n * .1, .24, 1500, .7); tone(520, t + s0 + n * .39, .32, { vol: .3, to: 300, out }); tone(1040, t + s0 + n * .39, .25, { vol: .18, to: 620, out }); tone(520, t + s0 + n * .46, .3, { vol: .26, to: 310, out });
  hiss(s0 + n * .52, n * .47, .3, 1900, .4); hiss(s0 + n * .52, n * .2, .2, 900, 2); sus(1800, s0 + n * .52, n * .06, .1);
  const id = setTimeout(rel, marks[4] * 1000 + 500);
  return { duration: marks[4], marks, stop() { clearTimeout(id); rel(); try { out.gain.setTargetAtTime(0, ctx.currentTime, .02); setTimeout(() => out.disconnect(), 200); } catch { /* gone */ } } };
}
addEventListener('visibilitychange', () => { if (document.hidden && ctx && !holds) ctx.suspend(); });
