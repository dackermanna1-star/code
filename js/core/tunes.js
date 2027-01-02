// The music box. Songs are note data (js/data/songs.js) played by small synthesised instruments:
// plucked strings are Karplus–Strong, drums are shaped noise, reeds and pianos are additive waves.
// Notes are scheduled a fraction of a second ahead, so playback costs almost nothing between ticks.
import { buses, hold, soundCfg } from './sound.js';
let B = null; const buf = new Map(), waves = {};
const N = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export const midi = s => { const m = /^([a-g])([#b]?)(-?\d)$/.exec(s); return m ? N[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12 : null; };
const hz = n => 440 * 2 ** ((n - 69) / 12);

function pluck(n, bright = .5, len = 2.4) {
  const k = `${n}|${bright}`; if (buf.has(k)) return buf.get(k); const sr = B.ctx.sampleRate, f = hz(n), L = Math.floor(sr * len), b = B.ctx.createBuffer(1, L, sr), d = b.getChannelData(0), P = sr / f, p = Math.floor(P - .5), q = new Float32Array(p); let s = 0, seed = n * 7919; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
  for (let i = 0; i < p; i++) { s = s * (1 - bright) + r() * bright; q[i] = s; } let m = 0; for (const v of q) m += v; m /= p; let mx = 0; for (let i = 0; i < p; i++) { q[i] -= m; mx = Math.max(mx, Math.abs(q[i])); } for (let i = 0; i < p; i++) q[i] /= mx || 1;
  const fr = P - .5 - p, a = (1 - fr) / (1 + fr), g = Math.pow(.001, 1 / (f * (1.1 + 260 / f))); let prev = 0, ax = 0, ay = 0; for (let i = 0, j = 0; i < L; i++) { const x = q[j], lp = (x + prev) * .5 * g; prev = x; ay = a * lp + ax - a * ay; ax = lp; q[j] = ay; d[i] = x; if (++j >= p) j = 0; }
  for (let i = 0; i < 400; i++) d[L - 1 - i] *= i / 400; buf.set(k, b); return b;
}
function drum(k) {
  const key = 'd:' + k; if (buf.has(key)) return buf.get(key); const sr = B.ctx.sampleRate, T = { k: .34, s: .24, h: .05, o: .32, c: 1.5, t: .36, l: .42, r: .5, x: .09, p: .16, b: .2 }[k] || .2, L = Math.floor(sr * T), b = B.ctx.createBuffer(1, L, sr), d = b.getChannelData(0); let ph = 0, lp = 0, hp = 0, pv = 0;
  for (let i = 0; i < L; i++) { const t = i / sr, n = Math.random() * 2 - 1; let v = 0; if (k === 'k') { ph += (46 + 120 * Math.exp(-t * 34)) / sr; v = Math.sin(ph * 6.2832) * Math.exp(-t * 11) * 1.1 + n * Math.exp(-t * 400) * .4; } else if (k === 's') { ph += (185 + 60 * Math.exp(-t * 50)) / sr; v = Math.sin(ph * 6.2832) * Math.exp(-t * 24) * .55 + n * Math.exp(-t * 17) * .62; } else if (k === 't' || k === 'l') { ph += ((k === 't' ? 132 : 84) + 60 * Math.exp(-t * 20)) / sr; v = Math.sin(ph * 6.2832) * Math.exp(-t * 9) + n * Math.exp(-t * 60) * .2; } else if (k === 'x') { v = n * Math.exp(-t * 90) * .5 + Math.sin(t * 1750 * 6.28) * Math.exp(-t * 110) * .6; } else if (k === 'p') { v = n * (Math.exp(-t * 60) + .8 * Math.exp(-Math.abs(t - .018) * 260) + .6 * Math.exp(-Math.abs(t - .034) * 200)) * Math.exp(-t * 14) * .6; lp += (v - lp) * .5; v = v - lp * .4; } else if (k === 'b') { v = Math.sign(Math.sin(t * 810 * 6.28)) * Math.exp(-t * 20) * .3 + Math.sign(Math.sin(t * 540 * 6.28)) * Math.exp(-t * 20) * .3; } else { const e = { h: 90, o: 11, c: 3.2, r: 9 }[k]; const m = Math.sign(Math.sin(t * 3520 * 6.28)) * .3 + Math.sign(Math.sin(t * 5274 * 6.28)) * .25; v = (n * .8 + m * (k === 'r' ? .8 : .35)) * Math.exp(-t * e); hp = .86 * (hp + v - pv); pv = v; v = hp * (k === 'c' ? .75 : .6); } d[i] = v; }
  for (let i = 0; i < 200; i++) d[L - 1 - i] *= i / 200; buf.set(key, b); return b;
}
const WV = { reed: [0, 1, .62, .7, .36, .42, .25, .2, .22, .1, .12, .06], piano: [0, 1, .42, .2, .16, .08, .05, .03], organ: [0, 1, .8, .1, .55, 0, .2, 0, .3], vox: [0, 1, .8, .62, .5, .4, .33, .26, .2, .16, .13, .1, .08, .07, .05], box: [0, 1, 0, 0, .25, 0, 0, 0, 0, .12] };
const wave = k => (waves[k] ||= B.ctx.createPeriodicWave(new Float32Array(WV[k].length), new Float32Array(WV[k])));

/** One rig per playing song: shared buses so distortion and echo exist once, not per note. */
function rig(out, song) {
  const c = B.ctx, mk = (v = 1, to = out) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }; const R = { dry: mk() };
  const need = new Set(song.tracks.map(t => t.i)); if (need.has('dist') || need.has('trem')) { const pre = c.createGain(); pre.gain.value = song.drive || 7; const ws = c.createWaveShaper(), cv = new Float32Array(513); for (let i = 0; i < 513; i++) { const x = i / 256 - 1; cv[i] = Math.tanh(x * 2.2) * .9; } ws.curve = cv; const lo = c.createBiquadFilter(); lo.type = 'highpass'; lo.frequency.value = song.grim ? 320 : 95; const hi = c.createBiquadFilter(); hi.type = 'lowpass'; hi.frequency.value = song.grim ? 6200 : 3800; hi.Q.value = .8; const g = mk(song.grim ? .12 : .15); pre.connect(lo).connect(ws).connect(hi).connect(g); R.dist = pre; }
  if (song.echo) { const d = c.createDelay(1.5); d.delayTime.value = song.echo * 60 / song.bpm; const f = c.createGain(); f.gain.value = .34; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; const w = mk(.3); d.connect(lp).connect(f).connect(d); lp.connect(w); R.echo = d; }
  if (need.has('vox')) { R.vox = c.createGain(); for (const [f, q, v] of [[640, 7, 1], [1120, 9, .55], [2650, 10, .22]]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const g = mk(v * .9); R.vox.connect(b).connect(g); if (R.echo) b.connect(R.echo); } }
  if (song.wow) { const d = c.createDelay(.05), o = c.createOscillator(), g = c.createGain(); d.delayTime.value = .012; o.frequency.value = .55; g.gain.value = .0016; o.connect(g).connect(d.delayTime); o.start(); R.lfo = o; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = song.wow; R.dry = c.createGain(); R.dry.connect(d).connect(lp).connect(out); }
  return R;
}
function voice(R, inst, n, t, d, v, pan, live) {
  const c = B.ctx; let to = inst === 'dist' || inst === 'trem' ? R.dist : inst === 'vox' ? R.vox : R.dry; if (!to) return; if (pan && to === R.dry && c.createStereoPanner) { const p = (R['p' + pan] ||= (() => { const s = c.createStereoPanner(); s.pan.value = pan; s.connect(R.dry); return s; })()); to = p; }
  const g = c.createGain(); g.connect(to); if (R.echo && /^(lead|clean|box|vox|ep|bell|pluckz)$/.test(inst) && inst !== 'vox') g.connect(R.echo); const keep = s => { live.add(s); s.onended = () => { live.delete(s); g.disconnect(); }; };
  const env = (a, dc, s, r, pk) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + a); g.gain.setTargetAtTime(pk * s, t + a, dc); g.gain.setTargetAtTime(0, t + d, r); return t + d + r * 5; };
  const osc = (w, f, end, det = 0, dst = g) => { const o = c.createOscillator(); if (WV[w]) o.setPeriodicWave(wave(w)); else o.type = w; o.frequency.value = f; if (det) o.detune.value = det; o.connect(dst); o.start(t); o.stop(end); return o; };
  const f = hz(n);
  if (inst === 'dist' || inst === 'clean' || inst === 'trem' || inst === 'bassg' || inst === 'harp') { const s = c.createBufferSource(); s.buffer = pluck(n, { dist: .55, clean: .5, trem: .7, bassg: .22, harp: .35 }[inst]); const e = t + d + (inst === 'clean' || inst === 'harp' ? .5 : .05); const pk = v * { dist: .36, clean: .3, trem: .3, bassg: .62, harp: .34 }[inst]; g.gain.setValueAtTime(pk, t); g.gain.setTargetAtTime(0, t + d, inst === 'clean' || inst === 'harp' ? .16 : .025); s.connect(g); s.start(t); s.stop(Math.min(e, t + 2.35)); keep(s); return; }
  if (inst === 'piano') { const e = env(.004, .45 * (60 / n), .0, .09, v * .2); const o = osc('piano', f, e); keep(o); return; }
  if (inst === 'ep') { const e = env(.004, .6, .12, .12, v * .16); const o = osc('sine', f, e), m = c.createOscillator(), mg = c.createGain(); m.frequency.value = f * 14; mg.gain.setValueAtTime(f * 1.1 * v, t); mg.gain.exponentialRampToValueAtTime(1, t + .16); m.connect(mg).connect(o.frequency); m.start(t); m.stop(e); keep(o); return; }
  if (inst === 'box' || inst === 'bell') { const e = t + (inst === 'box' ? 1.5 : 2.2); g.gain.setValueAtTime(v * .17, t); g.gain.exponentialRampToValueAtTime(.0001, e); keep(osc('box', f, e)); return; }
  if (inst === 'reed') { const e = env(.03, .2, .85, .05, v * .085); osc('reed', f, e, 9); keep(osc('reed', f, e, -7)); return; }
  if (inst === 'organ') { const e = env(.01, .1, .9, .04, v * .09); keep(osc('organ', f, e)); return; }
  if (inst === 'strings' || inst === 'pad') { const e = env(inst === 'pad' ? .35 : .09, .4, .85, inst === 'pad' ? .45 : .16, v * .05); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = inst === 'pad' ? 1300 : 2300; lp.connect(g); osc('sawtooth', f, e, 7, lp); keep(osc('sawtooth', f, e, -8, lp)); return; }
  if (inst === 'bass' || inst === 'acid') { const e = env(.005, .18, .55, .04, v * .26); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = inst === 'acid' ? 9 : 2; lp.frequency.setValueAtTime(inst === 'acid' ? 1700 * v + 200 : 750, t); lp.frequency.exponentialRampToValueAtTime(inst === 'acid' ? 160 : 210, t + .2); lp.connect(g); keep(osc(inst === 'acid' ? 'sawtooth' : 'square', f, e, 0, lp)); return; }
  if (inst === 'sub') { const e = env(.01, .2, .7, .06, v * .34); keep(osc('triangle', f, e)); return; }
  if (inst === 'lead' || inst === 'chip') { const e = env(.008, .2, .6, .06, v * (inst === 'chip' ? .06 : .075)); const o = osc(inst === 'chip' ? 'square' : 'sawtooth', f, e); keep(o); return; }
  if (inst === 'whistle' || inst === 'theremin') { const e = env(.06, .2, .9, .09, v * .13); const o = osc('sine', f, e), l = c.createOscillator(), lg = c.createGain(); l.frequency.value = inst === 'theremin' ? 5.8 : 5; lg.gain.value = f * (inst === 'theremin' ? .014 : .006); l.connect(lg).connect(o.frequency); l.start(t); l.stop(e); keep(o); return; }
  if (inst === 'vox') { const e = env(.055, .25, .85, .09, v * .5); const o = osc('vox', f, e), o2 = osc('vox', f, e, 6), l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.3; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .009, t + Math.min(d, .5)); l.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency); o.frequency.setValueAtTime(f * .965, t); o.frequency.exponentialRampToValueAtTime(f, t + .06); l.start(t); l.stop(e); keep(o); return; }
  if (inst === 'scream') { const s = c.createBufferSource(); s.buffer = B.noise; s.loop = true; const b1 = c.createBiquadFilter(); b1.type = 'bandpass'; b1.frequency.setValueAtTime(900 + n * 9, t); b1.frequency.linearRampToValueAtTime(620 + n * 6, t + d); b1.Q.value = 2.2; const b2 = c.createBiquadFilter(); b2.type = 'peaking'; b2.frequency.value = 2500; b2.gain.value = 13; b2.Q.value = 2; const e = env(.03, .3, .7, .1, v * .34); const am = c.createOscillator(), ag = c.createGain(); am.type = 'sawtooth'; am.frequency.value = 62 + n; ag.gain.value = v * .2; am.connect(ag).connect(g.gain); am.start(t); am.stop(e); s.connect(b1).connect(b2).connect(g); s.start(t, Math.random()); s.stop(e); keep(s); return; }
}
function hit(R, k, t, v, live) { const s = B.ctx.createBufferSource(), g = B.ctx.createGain(); s.buffer = drum(k); g.gain.value = v * ({ k: .6, s: .42, h: .2, o: .2, c: .26, r: .2, t: .5, l: .55, x: .3, p: .4, b: .25 }[k] || .4); s.connect(g).connect(R.dry); s.start(t); live.add(s); s.onended = () => { live.delete(s); g.disconnect(); }; }

/** Expand a song into a flat, time-sorted event list (once). */
function compile(S) {
  if (S._ev) return S; const st = 60 / S.bpm / 4, ev = []; let end = 0; const sw = S.swing || 0, at = s => (s + (sw && Math.floor(s) % 2 ? sw : 0)) * st;
  for (const tr of S.tracks) for (const [s, n, d, v] of tr.n) { ev.push(tr.i === 'drum' ? { t: at(s), k: n, v } : { t: at(s), i: tr.i, n, d: Math.max(.03, d * st * (tr.leg || .97)), v: v * (tr.v ?? 1), p: tr.p || 0 }); end = Math.max(end, s + (tr.i === 'drum' ? 1 : d)); }
  ev.sort((a, b) => a.t - b.t); S._ev = ev; S.len = Math.ceil(end / 16) * 16 * st; return S;
}
let songs = null; export const loadSongs = async () => songs || (songs = (await import('../data/songs.js')).SONGS);
export const songInfo = id => (songs && songs[id] ? { title: songs[id].title, artist: songs[id].artist, len: compile(songs[id]).len } : null);

/**
 * A playable deck. → {play, pause, stop, seek(sec), pos(), len, playing, analyser, setVol}
 */
export const EQ_HZ = [60, 170, 310, 600, 1000, 3000, 6000, 12000];
export async function deck(id, { loop = false, vol = 1, onend, analyse, eq } = {}) {
  if (/^fx:/.test(id)) { const { sound } = await import('./sound.js'); return { len: 2.5, playing: false, t0: 0, play() { this.playing = true; this.t0 = Date.now(); sound.play(id.slice(3)); this.to = setTimeout(() => { this.playing = false; onend && onend(); }, 2500); }, pause() { clearTimeout(this.to); this.playing = false; }, stop() { this.pause(); }, seek() {}, pos() { return this.playing ? (Date.now() - this.t0) / 1000 : 0; }, setVol() {}, analyser: null }; }
  await loadSongs(); const S = songs[id]; if (!S) return null; B = buses(); if (!B.ctx) return null; compile(S); const c = B.ctx, out = c.createGain(); out.gain.value = vol; let tail = out, an = null, pre = null; const bands = eq ? EQ_HZ.map((f, i) => { const b = c.createBiquadFilter(); b.type = i === 0 ? 'lowshelf' : i === EQ_HZ.length - 1 ? 'highshelf' : 'peaking'; b.frequency.value = f; b.Q.value = 1.1; b.gain.value = eq[i] || 0; tail.connect(b); tail = b; return b; }) : []; if (eq) { pre = c.createGain(); tail.connect(pre); tail = pre; } tail.connect(B.music); if (analyse) { an = c.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = .72; tail.connect(an); }
  let R = null, live = new Set(), idx = 0, base = 0, at = 0, tm = 0, rel = null; const D = { len: S.len, playing: false, analyser: an, song: S,
    pos: () => (D.playing ? Math.max(0, Math.min(S.len, c.currentTime - base)) : at),
    play() { if (D.playing) return; buses(); rel = hold(); R = rig(out, S); base = c.currentTime + .08 - at; idx = S._ev.findIndex(e => e.t >= at - .001); if (idx < 0) idx = S._ev.length; D.playing = true; out.gain.cancelScheduledValues(0); out.gain.value = vol; if (S.special) D.sp = S.special(c, out, base, at, B); tick(); },
    halt() { clearTimeout(tm); D.playing = false; for (const s of live) try { s.stop(); } catch { /* not started */ } live.clear(); if (R) { const r = R; R = null; if (r.lfo) r.lfo.stop(); setTimeout(() => Object.values(r).forEach(x => { try { x.disconnect(); } catch { /* gone */ } }), 60); } D.sp && D.sp(); D.sp = null; rel && rel(); rel = null; },
    pause() { if (!D.playing) return; at = D.pos(); D.halt(); }, stop() { D.halt(); at = 0; }, seek(s) { const p = D.playing; if (p) D.halt(); at = Math.max(0, Math.min(S.len - .05, s)); if (p) D.play(); }, setVol(v) { vol = v; out.gain.setTargetAtTime(v, c.currentTime, .02); }, setEq(g) { bands.forEach((b, i) => b.gain.setTargetAtTime(g[i] || 0, c.currentTime, .03)); if (pre) pre.gain.setTargetAtTime(10 ** (-Math.max(0, ...g) * .6 / 20), c.currentTime, .03); }, close() { D.halt(); setTimeout(() => { out.disconnect(); tail.disconnect(); }, 80); } }; if (eq) D.setEq(eq);
  function tick() {
    if (!D.playing) return; const now = c.currentTime, lim = now - base + (document.hidden ? 1.6 : .42); for (; idx < S._ev.length && S._ev[idx].t < lim; idx++) { const e = S._ev[idx], t = Math.max(now + .002, base + e.t); if (e.k) hit(R, e.k, t, e.v, live); else voice(R, e.i, e.n, t, e.d, e.v, e.p, live); }
    if (now - base >= S.len) { if (loop) { base += S.len; idx = 0; } else { D.stop(); onend && onend(); return; } } tm = setTimeout(tick, document.hidden ? 900 : 170);
  }
  return D;
}
/** Fire and forget (background music on web pages). Returns a stop function immediately. */
export function playTune(id, { loop = true, vol = .6, onend } = {}) {
  if (soundCfg().mute) return null; let dead = false, d = null; deck(id, { loop, vol, onend }).then(x => { if (!x) return; if (dead) return x.close && x.close(); d = x; x.play(); }); return () => { dead = true; d && d.close(); };
}
