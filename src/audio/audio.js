// Plays the recorded sound bank (see tools/sounds.py). Every collision of a frame is collected first, grouped, and turned into
// a few layered voices picked by material, size and energy; what is left over feeds a rockslide bed that follows the collapse.
// Around that: wall-aware occlusion, air absorption, speed-of-sound delay and measured reverbs that follow the listener.
import BANK from './bank.json';
import hitFile from '../../assets/sounds/hit.mp3';
import nearFile from '../../assets/sounds/near.mp3';
import bigFile from '../../assets/sounds/big.mp3';
import loopFile from '../../assets/sounds/loop.mp3';
import irFile from '../../assets/sounds/ir.mp3';
import { W, trace, roomAt } from '../world/world.js';
import { Rng, clamp, lerp } from '../engine/math.js';

const r = new Rng(88), FILES = { near: nearFile, hit: hitFile, ir: irFile, loop: loopFile, big: bigFile };
const takes = {}, bags = {}, rooms = {}, loops = {}, voices = [];
const SPACES = ['small', 'room', 'bare', 'stair', 'out'], conv = {}, send = {}, mix = { small: 0, room: 0, bare: 0, stair: 0, out: 1 };
let ctx = null, started = false, loaded = 0, bus, out, analyser, samples, L = [0, 0, 0], right = [1, 0, 0], muffle = 0, envAt = 0, clock = 0;

export const Au = {
  vol: .8, on: false, max: 46, open: 1, played: 0, skipped: 0, log: null,
  ready: () => loaded, get ctx() { return ctx; }, get voices() { return voices.length; }, get loops() { return Object.fromEntries(Object.entries(loops).filter(e => e[1].v > .002).map(([k, l]) => [k, +l.v.toFixed(3)])); },
  /** Peak and RMS of what reaches the speakers right now. */
  connectRec(n) { out.master.connect(n); },
  tap() {
    if (!ctx) return [0, 0];
    if (!analyser) { analyser = ctx.createAnalyser(); analyser.fftSize = 2048; out.master.connect(analyser); samples = new Float32Array(2048); }
    analyser.getFloatTimeDomainData(samples); let p = 0, q = 0; for (const v of samples) { p = Math.max(p, Math.abs(v)); q += v * v; } return [p, Math.sqrt(q / 2048)];
  },
};

// ---- loading --------------------------------------------------------------------------------------------------------------
const bytes = s => { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < a.length; i++) a[i] = t.charCodeAt(i); return a.buffer; };
// A short tick sits at 0.103 s of every file: decoders add different delays, this shows how much.
function shiftOf(b) { const x = b.getChannelData(0), n = Math.min(x.length, b.sampleRate * .25 | 0); let k = 0, m = 0; for (let i = 0; i < n; i++) { const v = Math.abs(x[i]); if (v > m) { m = v; k = i; } } return m > .3 ? k / b.sampleRate - .103 : 0; }
function cut(b, start, len) { const a = Math.max(0, Math.round(start * b.sampleRate)), n = Math.min(Math.round(len * b.sampleRate), b.length - a), o = new AudioBuffer({ length: n, numberOfChannels: b.numberOfChannels, sampleRate: b.sampleRate }); for (let c = 0; c < b.numberOfChannels; c++) o.copyToChannel(b.getChannelData(c).subarray(a, a + n), c); return o; }
/** Decoding runs while the building loads; an offline context needs no click. */
export async function prepareAudio() {
  if (started) return; started = true; const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!Off) return;
  const dec = new Off(1, 1, 44100), names = Object.keys(FILES); let i = 0;
  for (const f of names) {
    try {
      const b = await dec.decodeAudioData(bytes(FILES[f])), d = shiftOf(b);
      if (f === 'ir') for (const k in BANK['@']) rooms[k] = cut(b, BANK['@'][k][1] + d, BANK['@'][k][2]);
      else for (const k in BANK) if (k !== '@' && BANK[k][0][0] === f) takes[k] = BANK[k].map(t => cut(b, t[1] + d, t[2]));
      if (ctx && f === 'ir') setRooms();
    } catch (e) { console.error(`audio ${f}: ${e?.message || e}`); }
    loaded = ++i / names.length; await new Promise(q => setTimeout(q));
  }
}
// A convolver only accepts impulse responses at the device's own sample rate.
function resample(b) { const R = ctx.sampleRate; if (b.sampleRate === R) return b; const n = Math.ceil(b.length * R / b.sampleRate), o = new AudioBuffer({ length: n, numberOfChannels: b.numberOfChannels, sampleRate: R }); for (let c = 0; c < b.numberOfChannels; c++) { const a = b.getChannelData(c), d = new Float32Array(n), k = (a.length - 1) / (n - 1); for (let i = 0; i < n; i++) { const x = i * k, j = x | 0; d[i] = a[j] + ((a[j + 1] ?? 0) - a[j]) * (x - j); } o.copyToChannel(d, c); } return o; }
const setRooms = () => { for (const k of SPACES) if (rooms[k] && !conv[k].buffer) conv[k].buffer = resample(rooms[k]); };

// ---- signal path ------------------------------------------------------------------------------------------------------------
const curve = f => { const a = new Float32Array(2049); for (let i = 0; i < a.length; i++) a[i] = f(i / 1024 - 1); return a; };
const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
const filter = (type, f, to, q = .7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
const squash = (to, th, knee, ratio, at, rel) => { const c = ctx.createDynamicsCompressor(); c.threshold.value = th; c.knee.value = knee; c.ratio.value = ratio; c.attack.value = at; c.release.value = rel; c.connect(to); return c; };
export function startAudio() {
  if (ctx) { ctx.resume?.().catch(() => { }); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { ctx = new C({ latencyHint: 'interactive' }); } catch { ctx = null; return; } Au.on = true;
  const master = gain(Au.vol, ctx.destination), clip = ctx.createWaveShaper(); clip.curve = curve(x => Math.abs(x) < .8 ? x : Math.sign(x) * (.8 + .19 * Math.tanh((Math.abs(x) - .8) / .19))); clip.connect(master);
  const limit = squash(clip, -4, 3, 18, .002, .09), glue = squash(limit, -13, 10, 2.2, .014, .2), tone = filter('lowpass', 20000, glue, .5);
  // Small speakers cannot move enough air below 100 Hz: the lowest octaves also drive a soft clipper, whose overtones carry the weight.
  const warm = gain(.26, glue), body = filter('highpass', 95, warm), drive = ctx.createWaveShaper(); drive.curve = curve(x => Math.tanh(x * 3.2)); drive.connect(body); const low = filter('lowpass', 120, drive); tone.connect(low);
  bus = { big: gain(1.15, tone), hit: gain(.72, tone), bed: gain(.8, tone) }; for (const k in bus) bus[k].base = bus[k].gain.value; out = { master, tone, glue };
  for (const k of SPACES) { conv[k] = ctx.createConvolver(); conv[k].normalize = true; conv[k].connect(gain({ small: 1.3, room: 1, bare: 1.35, stair: 1.7, out: 1.2 }[k], tone)); send[k] = gain(0, conv[k]); }
  setRooms(); ctx.resume?.().catch(() => { });
}
export const setVolume = v => { Au.vol = v; if (ctx) out.master.gain.setTargetAtTime(v, ctx.currentTime, .05); };
export const pauseAudio = p => { if (ctx) (p ? ctx.suspend() : ctx.resume()).catch(() => { }); };
/** Something very loud just happened: everything else dips for a moment, so it reads as loud without being louder. */
function duck(depth, rec) { const t = ctx.currentTime; for (const [b, k] of [[bus.hit, .7], [bus.bed, 1]]) { b.gain.cancelScheduledValues(t); b.gain.setTargetAtTime(b.base * (1 - depth * k), t, .012); b.gain.setTargetAtTime(b.base, t + .09 + rec * .3, rec * .45); } }

// ---- one shots --------------------------------------------------------------------------------------------------------------
// Each key is a shuffled bag of takes, so nothing repeats until every take was heard.
function pick(k) { const a = takes[k]; if (!a?.length) return null; let b = bags[k]; if (!b) b = bags[k] = { q: [], last: -1 }; if (!b.q.length) { b.q = a.map((_, i) => i); for (let i = b.q.length - 1; i > 0; i--) { const j = r.i(0, i);[b.q[i], b.q[j]] = [b.q[j], b.q[i]]; } if (b.q.length > 1 && b.q.at(-1) === b.last) b.q.reverse(); } b.last = b.q.pop(); return a[b.last]; }
const reach = (d, ref) => ref / (ref + Math.max(0, d - .4));
/** opt: rate, vis (skip tracing), flat (at the listener), lp (Hz), hp (Hz), rev, delay (s), ref (m), bus, dur (s) */
export function play(key, x, y, z, g = 1, o = {}) {
  if (!ctx || ctx.state !== 'running') return null; const dx = x - L[0], dy = y - L[1], dz = z - L[2], d = o.flat ? 0 : Math.hypot(dx, dy, dz), ref = o.ref || 1.8, at = o.flat ? 1 : reach(d, ref), pr = g * at; if (pr < .012) return null; const vis = o.flat ? 1 : o.vis ?? (d < .6 ? 1 : openness(x, y, z)); if (pr * (.1 + .9 * vis) < .012) return null; // behind walls the small stuff is gone
  if (voices.length >= Au.max) { let q = null; for (const v of voices) if (!q || v.pr < q.pr) q = v; if (q.pr > pr * .8) { Au.skipped++; return null; } stop(q); }
  const buf = pick(key); if (!buf) return null; const t = ctx.currentTime + (o.delay || 0) + (d > 6 ? d / 343 : 0);
  const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = (o.rate || 1) * r.r(.95, 1.055);
  const lp = filter('lowpass', Math.min(o.lp || 20000, 380 + 19600 * vis ** 1.7 / (1 + d * .03)), null, .4), a = gain(pr * (.26 + .74 * vis) * r.r(.9, 1.06)); let n = s; if (o.hp) { const h = filter('highpass', o.hp, lp); s.connect(h); } else s.connect(lp); lp.connect(a); let end = a;
  if (!o.flat && d > .5) { let p; if (pr > .14 && voices.length < 14) { p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0; if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); } else { p = ctx.createStereoPanner(); p.pan.value = clamp((dx * right[0] + dz * right[2]) / (d + .01), -.9, .9); } a.connect(p); end = p; }
  end.connect(bus[o.bus || 'hit']);
  // Reverberation falls off more slowly than the direct sound, which is what makes distance audible.
  const w = gain(g * Math.sqrt(at) * (o.rev ?? 1) * (.16 + .42 * clamp(d / 12, 0, 1) + .2 * (1 - vis)) * (.35 + .65 * vis)); lp.connect(w); for (const q of SPACES) if (mix[q] > .02) w.connect(send[q]);
  const v = { s, a, w, end, pr: pr * (o.keep || 1), key }; voices.push(v); s.onended = () => { const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); end.disconnect(); w.disconnect(); }; if (o.dur) { a.gain.setTargetAtTime(0, t + o.dur, .06); s.start(t); s.stop(t + o.dur + .4); } else s.start(t);
  Au.played++; Au.log?.push([key, +d.toFixed(1), +pr.toFixed(3), +vis.toFixed(2)]); return v;
}
function stop(v) { const t = ctx.currentTime; v.a.gain.cancelScheduledValues(t); v.a.gain.setTargetAtTime(0, t, .012); v.w.gain.setTargetAtTime(0, t, .03); try { v.s.stop(t + .12); } catch { } const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); }
export const ui = (k, g = .5, o = {}) => play(k, 0, 0, 0, g, { flat: true, rev: .35, ...o });
/** How freely sound reaches the listener: the straight line, or a detour through the nearest openings. */
function openness(x, y, z) { let v = trace(x, y, z, ...L, true); if (v > .5) return v; for (const [a, b] of [[1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]]) { const mx = (x + L[0]) / 2 + a, my = (y + L[1]) / 2, mz = (z + L[2]) / 2 + b; v = Math.max(v, .62 * trace(x, y, z, mx, my, mz, true) * trace(mx, my, mz, ...L, true)); } return v; }

// ---- impacts ------------------------------------------------------------------------------------------------------------------
// hit / brk: takes for small, medium, large. at: size limits between them. tail: what trickles down after a big break.
const MAT = {
  concrete: { hit: ['stone_s', 'stone_m', 'stone_l'], brk: ['stone_m', 'stone_l', 'slab'], at: [.2, .85], rate: .97, tail: 'rubble', slide: 'stone', w: 1 },
  brick: { hit: ['stone_s', 'stone_m', 'stone_l'], brk: ['stone_m', 'stone_l', 'slab'], at: [.2, .95], rate: 1.07, tail: 'rubble', slide: 'stone', w: 1 },
  plaster: { hit: ['plaster', 'plaster', 'plaster_b'], brk: ['plaster_b', 'plaster_b', 'plaster_b'], at: [.2, .8], rate: 1, tail: 'dustfall', slide: 'stone', w: .6 },
  wood: { hit: ['wood_s', 'wood_m', 'wood_l'], brk: ['wbreak_s', 'wbreak_l', 'wbreak_l'], at: [.24, .9], rate: 1, slide: 'wood', w: .45 },
  glass: { hit: ['glass_s', 'glass_s', 'glass_s'], brk: ['glass_s', 'glass_b', 'glass_l'], at: [.14, .9], rate: 1, w: .15 },
  ceramic: { hit: ['ceram_s', 'ceram_s', 'ceram_s'], brk: ['ceram_s', 'ceram_b', 'ceram_b'], at: [.1, .7], rate: 1, w: .2 },
  metal: { hit: ['metal_s', 'metal_m', 'metal_l'], brk: ['metal_m', 'metal_l', 'metal_l'], at: [.25, .85], rate: 1, slide: 'metal', w: .5 },
  tin: { hit: ['tin', 'tin', 'metal_l'], brk: ['tin', 'metal_m', 'metal_l'], at: [.3, 1], rate: 1.06, slide: 'metal', w: .35 },
  plastic: { hit: ['plastic', 'plastic', 'plastic'], brk: ['plastic', 'plastic', 'plastic'], at: [.3, 1], rate: 1, w: .1 },
  cloth: { hit: ['cloth', 'cloth', 'cloth'], brk: ['cloth', 'cloth', 'cloth'], at: [.5, 1.5], rate: .95, w: .1 },
  paper: { hit: ['paper', 'paper', 'paper'], brk: ['paper', 'paper', 'paper'], at: [.5, 1.5], rate: 1, w: .05 },
  earth: { hit: ['earth', 'earth', 'earth'], brk: ['earth', 'earth', 'earth'], at: [.3, 1], rate: .9, w: .3 },
};
const pending = [], tokens = {}, bed = { e: 0, slow: 0, x: 0, y: 0, z: 0 }, drag = {};
/** Entry point for the destruction code. kind: a material, or boom / crack / rumble / groan / spark / ignite. size in metres. */
export function impact(kind, x, y, z, g, size = .3, brk = 0) {
  if (!ctx) return; if (kind === 'boom') return blast(x, y, z, g); const d = Math.hypot(x - L[0], y - L[1], z - L[2]); pending.push({ kind, x, y, z, g, size, brk, d, l: g * reach(d, 2 + size) * (1 + Math.min(size, 3) * .25) }); const m = MAT[kind]; if (m) feed(x, y, z, g * g * Math.min(size, 4) * m.w * (brk ? 1.3 : .7));
}
function feed(x, y, z, e) { const k = e / (bed.e * .5 + e + 1e-6); bed.x += (x - bed.x) * k; bed.y += (y - bed.y) * k; bed.z += (z - bed.z) * k; bed.e = Math.min(14, bed.e + e); bed.slow = Math.min(9, bed.slow + e * .4); }
/** Something heavy is sliding or grinding along. Called every step; the loudest one per material is heard. */
export function slide(kind, x, y, z, g) { const k = MAT[kind]?.slide; if (!ctx || !k) return; const l = g * reach(Math.hypot(x - L[0], y - L[1], z - L[2]), 1.8), q = drag[k] ||= { l: 0, g: 0 }; if (l > q.l) { q.l = l; q.g = g; q.x = x; q.y = y; q.z = z; } }
function special(e) {
  const { kind: k, x, y, z, g, size } = e;
  if (k === 'crack') play('crack', x, y, z, .9 * g, { ref: 3.4, rate: clamp(1.18 - size * .07, .72, 1.15), keep: 1.4 });
  else if (k === 'rumble') { play('slab', x, y, z, .75 * g, { ref: 5, rate: clamp(1.02 - size * .03, .78, 1), keep: 1.3 }); feed(x, y, z, 2 * g); if (g > .7) play('groan', x, y, z, .7 * g, { ref: 6, rate: r.r(.75, 1), delay: r.r(0, .3) }); }
  else if (k === 'groan') play('groan', x, y, z, .8 * g, { ref: 6, rate: r.r(.7, 1.05), rev: 1.4 });
  else if (k === 'spark') play('spark', x, y, z, .5 * g, { ref: 1.8 }); else if (k === 'ignite') play('ignite', x, y, z, .7 * g, { ref: 3 }); else play(k, x, y, z, g, { ref: 2 });
}
function voice(e) {
  const m = MAT[e.kind], w = e.size * (.55 + .6 * Math.min(1.3, e.g)), c = w < m.at[0] ? 0 : w < m.at[1] ? 1 : 2, key = (e.brk ? m.brk : m.hit)[c], mid = [m.at[0] * .6, Math.sqrt(m.at[0] * m.at[1]), m.at[1] * 1.9][c], amp = Math.min(1.5, e.g) ** .85, delay = r.f() * .014;
  // small things sound high, big things low; a soft touch is duller than a hard one
  play(key, e.x, e.y, e.z, amp * (e.brk ? 1.05 : .9), { ref: [1.5, 2.2, 3.6][c] * (e.brk ? 1.2 : 1), rate: m.rate * clamp(1.03 - .2 * Math.log2(w / mid), .74, 1.32), lp: 1500 + 19000 * Math.min(1, e.g * 1.5), delay });
  if (e.brk && c && m.tail && e.g > .45) play(m.tail, e.x, e.y, e.z, amp * (.4 + .2 * c), { ref: 2.4, delay: delay + r.r(.04, .16), rate: r.r(.9, 1.1) });
}
const SPECIAL = /^(crack|rumble|groan|spark|ignite|boom_far|pellet|ping)$/;
function flush(dt) {
  for (const k in MAT) tokens[k] = Math.min(6, (tokens[k] ?? 6) + dt * 20); if (!pending.length) return; pending.sort((a, b) => b.l - a.l); const room = voices.length > 34 ? 3 : voices.length > 22 ? 5 : 8, done = [];
  for (const e of pending) {
    if (done.length >= room || e.l < .012) break; if (SPECIAL.test(e.kind) || !MAT[e.kind]) { if (done.some(q => q.kind === e.kind && Math.abs(q.x - e.x) + Math.abs(q.z - e.z) < 2.5)) continue; special(e); done.push(e); continue; }
    const near = done.find(q => q.kind === e.kind && q.brk === e.brk && Math.abs(q.x - e.x) + Math.abs(q.y - e.y) + Math.abs(q.z - e.z) < 1.8); if (near) continue; if (tokens[e.kind] < 1) continue; tokens[e.kind]--; voice(e); done.push(e);
  }
  pending.length = 0;
}
function blast(x, y, z, g) {
  const d = Math.hypot(x - L[0], y - L[1], z - L[2]), t = ctx.currentTime; play('boom', x, y, z, 1.25 * g, { ref: 9, bus: 'big', rev: 1.5, keep: 3, rate: clamp(1.08 - g * .06, .86, 1.06) }); play('boom_deb', x, y, z, .9 * g, { ref: 5, bus: 'big', delay: .16 + r.f() * .12, rev: 1.1, keep: 1.6 }); if (d > 12 || Au.open > .6) play('boom_far', x, y, z, .7 * g, { ref: 26, bus: 'big', delay: .05, keep: 1.5, vis: 1 });
  feed(x, y, z, 2.2 * g); duck(clamp(1.1 - d / 26, 0, .8), 1.1); if (d < 10) { muffle = Math.max(muffle, (1 - d / 10) * Math.min(1, g)); const f = out.tone.frequency; f.cancelScheduledValues(t); f.setValueAtTime(20000, t); f.setValueAtTime(20000, t + .16); f.exponentialRampToValueAtTime(lerp(9000, 1100, muffle), t + .5); f.exponentialRampToValueAtTime(20000, t + 1.2 + 2.6 * muffle); }
}
export function shot() { if (!ctx) return; duck(.6, .5); ui('shot', 1.15, { bus: 'big', rev: 1.9, keep: 3 }); if (Au.open > .5) ui('boom_far', .22, { bus: 'big', delay: .09, hp: 90 }); }

// ---- loops -------------------------------------------------------------------------------------------------------------------
// Beds without a position run twice at different offsets, left and right, which makes a wide field out of one recording.
function startLoop(k, wide) { const b = takes[k]?.[0]; if (!b) return null; const a = gain(0), f = filter('lowpass', 18000, a, .4), src = [], pans = []; for (let i = 0; i < (wide ? 2 : 1); i++) { const s = ctx.createBufferSource(), p = ctx.createStereoPanner(); s.buffer = b; s.loop = true; s.loopStart = .06; s.loopEnd = b.duration - .06; p.pan.value = wide ? (i ? .75 : -.75) : 0; s.connect(p); p.connect(f); s.start(ctx.currentTime, .06 + ((i ? .47 : 0) + r.f() * .4) * (b.duration - .12)); src.push(s); pans.push(p); } a.connect(bus.bed); const w = gain(.35); a.connect(w); for (const q of SPACES) w.connect(send[q]); return loops[k] = { src, f, a, pans, wide, v: 0, idle: 0 }; }
/** Continuous source with smooth parameters. pos null = all around the listener. opt: rate, lp, ref, tc, dry */
export function setLoop(k, g, pos, o = {}) {
  if (!ctx || ctx.state !== 'running') return; let l = loops[k]; if (!l) { if (g < .004) return; l = startLoop(k, !pos && !o.mono); if (!l) return; } const t = ctx.currentTime; let v = g, pan = 0, cut = o.lp || 18000;
  if (pos && g > .002) { const dx = pos[0] - L[0], dz = pos[2] - L[2], d = Math.hypot(dx, pos[1] - L[1], dz), vis = openness(...pos); v *= reach(d, o.ref || 2) * (.25 + .75 * vis); cut = Math.min(cut, 450 + 16000 * vis ** 1.4 / (1 + d * .04)); pan = clamp((dx * right[0] + dz * right[2]) / (d + .6), -.8, .8); }
  l.a.gain.setTargetAtTime(v, t, o.tc || .07); l.f.frequency.setTargetAtTime(cut, t, .08); if (!l.wide) l.pans[0].pan.setTargetAtTime(pan, t, .08); if (o.rate) for (const s of l.src) s.playbackRate.setTargetAtTime(o.rate, t, .06); l.v = v;
  if (v < .002) { if (++l.idle > 300) { for (const s of l.src) s.stop(); l.a.disconnect(); delete loops[k]; } } else l.idle = 0;
}
function spaces(now) {
  const id = roomAt(...L), rm = W.rooms[id]; let open = 0; for (let i = 0; i < 10; i++) { const a = i * .628 + now, q = i % 3 === 2 ? 3.5 : .2; open += trace(...L, L[0] + Math.cos(a) * 7, L[1] + q, L[2] + Math.sin(a) * 7, true); } open = rm ? open / 10 : 1; Au.open = open; const w = { small: 0, room: 0, bare: 0, stair: 0, out: open * open };
  if (rm) { const k = 1 - open * open, type = rm.type; if (type === 'stair' || type === 'bcorr') w.stair = k * (type === 'stair' ? 1 : .55); else if (rm.area < 4.5) w.small = k; else if (!rm.apt || /abandoned|renovation|squat|burnt/.test(rm.apt.theme) || type === 'kitchen') w.bare = k * (type === 'kitchen' ? .6 : .9); else w.room = k; if (type === 'kitchen') w.small = k * .4; }
  for (const k of SPACES) { mix[k] = w[k]; send[k].gain.setTargetAtTime(w[k], ctx.currentTime, .18); }
}
export function updateAudio(dt, cam, now, st) {
  if (!ctx) return; clock = now; L = cam.p; const f = cam.f, u = cam.u, l = ctx.listener, m = Math.hypot(f[0], f[2]) || 1; right = [-f[2] / m, 0, f[0] / m]; if (l.positionX) { l.positionX.value = L[0]; l.positionY.value = L[1]; l.positionZ.value = L[2]; l.forwardX.value = f[0]; l.forwardY.value = f[1]; l.forwardZ.value = f[2]; l.upX.value = u[0]; l.upY.value = u[1]; l.upZ.value = u[2]; } else { l.setPosition(...L); l.setOrientation(...f, ...u); }
  muffle = Math.max(0, muffle - dt * .3); if (now - envAt > .22 || now < envAt) { envAt = now; spaces(now); } flush(dt); const open = Au.open;
  // collapse bed: stones rolling over stones, plus the low shaking of the structure
  bed.e *= Math.exp(-dt * 2.6); bed.slow *= Math.exp(-dt * 1.3); const at = [bed.x, bed.y, bed.z]; setLoop('~avalanche', Math.min(.85, .28 * Math.sqrt(Math.max(0, bed.e - .12))), at, { ref: 4.5, tc: .09 }); setLoop('~rumble', Math.min(.6, .2 * Math.sqrt(Math.max(0, bed.slow - .4))), at, { ref: 9, tc: .2 });
  for (const k of ['stone', 'wood', 'metal']) { const q = drag[k]; setLoop('~drag_' + k, q ? Math.min(.8, q.g) : 0, q?.l > .004 ? [q.x, q.y, q.z] : null, { mono: 1, ref: 1.8, tc: .05, rate: q ? .8 + .3 * Math.min(1, q.g) : 1 }); if (q) q.l = q.g = 0; }
  const high = clamp((L[1] - 8) / 8, 0, 1); setLoop('~wind', (.01 + .10 * open + .10 * high * open), null, { lp: 500 + 8000 * open, tc: .5 }); setLoop('~draft', .06 * (1 - open) * (.4 + .6 * high) + .008, null, { lp: 2200, tc: .6 }); setLoop('~night', .02 + .22 * open, null, { lp: 600 + 12000 * open, tc: .5 });
  const fire = st.fire[3], on = fire > .004 ? st.fire : null; setLoop('~fire', clamp(fire * 3, 0, 1.1), on, { mono: 1, ref: 2.5, tc: .2 }); setLoop('~blaze', clamp(fire * 2.2 - .35, 0, 1.2), on, { mono: 1, ref: 4.5, tc: .3 }); setLoop('~hum', st.hum * .07 * (1 - open), null, { tc: .6 });
}
