// Plays the synthesised library. Each blow is mixed from physical layers using
// the measured impulse, closing speed, body region and how wet the skin is.
import { SR, type Buf, type Bank, type Voice, buildBank, makeVoice, impulse, ambience } from './dsp.ts';
import { type FightEvent, type Fighter, type Region } from '../sim/fighter.ts';
import { type Match } from '../sim/match.ts';
import { type Hit } from '../sim/injury.ts';
import { ROSTER, P } from '../sim/anatomy.ts';
import { clamp, sat, lerp, type V3 } from '../core/math.ts';

type Layer = [low: number, skin: number, bone: number, cav: string, cavity: number, tooth: number];
const L: Record<string, Layer> = {
  chin: [.7, .55, .85, '', 0, .9], jaw: [.7, .65, .8, '', 0, .7], mouth: [.6, .7, .55, '', 0, .8], nose: [.55, .7, .75, '', 0, .1], eye: [.6, .75, .75, '', 0, .1], cheek: [.65, .8, .75, '', 0, .3], temple: [.7, .5, 1, '', 0, .15], forehead: [.6, .4, 1.15, '', 0, 0], skull: [.7, .4, 1.1, '', 0, .1], neck: [.7, .8, .15, 'ribs', .3, 0],
  sternum: [.9, .6, .4, 'ribs', .9, 0], ribs: [.95, .65, .3, 'ribs', 1, 0], solar: [1, .5, 0, 'gut', 1, 0], liver: [1, .5, .1, 'gut', 1, 0], belly: [1, .6, 0, 'gut', .9, 0], groin: [.9, .4, .1, 'gut', .4, 0], back: [1, .7, .2, 'ribs', .8, 0], kidneys: [1, .6, .1, 'gut', .7, 0],
  arm: [.5, .75, .3, '', 0, 0], hand: [.35, .6, .5, '', 0, 0], thigh: [.95, 1.15, .1, 'gut', .3, 0], shin: [.7, .4, 1.25, '', 0, 0], foot: [.4, .5, .5, '', 0, 0] };
const vid = (f: Fighter) => ROSTER.findIndex(b => b.name === f.build.name);
const layer = (r: Region) => L[r.replace(/[LR]$/, '')] ?? L.arm, pick = <T>(a: T[]) => a[Math.random() * a.length | 0];
export interface Volumes { master: number; voice: number; ambience: number }

/** A ConvolverNode only takes a response at the device's own rate (44.1 or 48 kHz), unlike ordinary buffers, which the browser resamples. */
const toRate = (x: Buf, rate: number): Buf => { const q = SR / rate; if (q === 1) return x; const n = Math.ceil(x.length / q), o = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i * q, k = Math.floor(t), f = t - k, a = x[k] ?? 0; o[i] = (a + ((x[k + 1] ?? 0) - a) * f) * q; } return o; };
export class Sound {
  ctx: AudioContext | null = null; private raw: Bank | null = null; private rawVoice: Voice[] = []; private buf: Record<string, AudioBuffer[]> = {}; private vbuf: Record<string, AudioBuffer[]>[] = [];
  private out!: GainNode; private fx!: GainNode; private vox!: GainNode; private amb!: GainNode; private muffle!: BiquadFilterNode; private wet!: GainNode; private conv!: ConvolverNode; private ring!: GainNode; private master!: GainNode; private ambSrc: AudioBufferSourceNode | null = null; private clinch!: GainNode; private rate = 1;
  vol: Volumes = { master: .8, voice: .8, ambience: .6 }; private arena = ''; private floor = 'stone'; private irs = new Map<string, AudioBuffer>(); private right: V3 = [1, 0, 0]; private eye: V3 = [0, 1, 4]; private slideT = [0, 0]; private stepT = [0, 0]; private blow = [{ t: -1, J: 0 }, { t: -1, J: 0 }]; private talk = [0, 0]; private heartT = 0; private oneShot = 3; private lastVox: (AudioBufferSourceNode | null)[] = [null, null]; voices = 0;
  /** Synthesis happens before any gesture; only playback has to wait for one. */
  *prepare(): Generator<number> { const g = buildBank(); for (; ;) { const r = g.next(); if (r.done) { this.raw = r.value; break; } yield r.value * .6; } for (let i = 0; i < ROSTER.length; i++) { this.rawVoice.push(makeVoice(ROSTER[i].mass, ROSTER[i].height, i)); yield .6 + .4 * (i + 1) / ROSTER.length; } }
  private toBuf(c: BaseAudioContext, x: Buf) { const b = c.createBuffer(1, x.length, SR); b.copyToChannel(x as Float32Array<ArrayBuffer>, 0); return b; }
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => { }); return; } if (!this.raw) return; const C = (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ?? window.AudioContext; if (!C) return;
    try { this.wire(new C({ latencyHint: 'interactive' })); this.ctx!.resume().catch(() => { }); } catch (e) { console.warn('Rawbone: sound could not start', e); this.ctx = null; }
  }
  wire(c: AudioContext) {
    this.ctx = c; for (const k in this.raw!) this.buf[k] = this.raw![k].map(x => this.toBuf(c, x)); this.vbuf = this.rawVoice.map(v => Object.fromEntries(Object.entries(v).map(([k, l]) => [k, (l as Buf[]).map(x => this.toBuf(c, x))])));
    const G = (g: number, to: AudioNode) => { const n = c.createGain(); n.gain.value = g; n.connect(to); return n; }; this.master = c.createGain(); const comp = c.createDynamicsCompressor(); comp.threshold.value = -9; comp.ratio.value = 6; comp.attack.value = .004; comp.release.value = .12; comp.knee.value = 6; const lim = c.createDynamicsCompressor(); lim.threshold.value = -2.5; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .05; lim.knee.value = 0; this.master.connect(comp); comp.connect(lim); lim.connect(c.destination);
    this.muffle = c.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 18000; this.muffle.Q.value = .4; this.muffle.connect(this.master); this.out = G(1, this.muffle); this.conv = c.createConvolver(); this.wet = G(.3, this.out); const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 130; hp.connect(this.conv); this.conv.connect(this.wet);
    this.fx = G(1, this.out); this.vox = G(this.vol.voice, this.out); this.amb = G(this.vol.ambience, this.out); this.fx.connect(hp); this.vox.connect(hp); this.ring = G(0, this.master); for (const [f, g] of [[4180, .5], [6270, .3], [4196, .35]]) { const o = c.createOscillator(); o.frequency.value = f; const q = G(g, this.ring); o.connect(q); o.start(); }
    this.clinch = G(0, this.fx); const s = c.createBufferSource(); s.buffer = this.buf.cloth[0]; s.loop = true; s.playbackRate.value = .7; s.connect(this.clinch); s.start(); this.setVolume(this.vol); if (this.arena) this.enter(this.arena, this.floor, this.rv);
  }
  setVolume(v: Volumes) { this.vol = v; if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(v.master * v.master * 1.15, t, .03); this.vox.gain.setTargetAtTime(v.voice, t, .03); this.amb.gain.setTargetAtTime(v.ambience, t, .05); }
  private rv = { time: 1, wet: .2, damp: .5, pre: .01 };
  enter(id: string, floor: string, rv: { time: number; wet: number; damp: number; pre: number }) {
    this.arena = id; this.floor = floor; this.rv = rv; const c = this.ctx; if (!c) return; let ir = this.irs.get(id); if (!ir) { const [l, r] = impulse(rv.time, rv.damp, rv.pre, id).map(x => toRate(x, c.sampleRate)); ir = c.createBuffer(2, l.length, c.sampleRate); ir.copyToChannel(l as Float32Array<ArrayBuffer>, 0); ir.copyToChannel(r as Float32Array<ArrayBuffer>, 1); this.irs.set(id, ir); } try { this.conv.normalize = false; this.conv.buffer = ir; } catch (e) { console.warn('Rawbone: no room echo', e); } this.wet.gain.value = rv.wet * .5;
    if (this.ambSrc) { try { this.ambSrc.stop(); } catch { /* already stopped */ } } const s = c.createBufferSource(); s.buffer = this.toBuf(c, ambience(id)); s.loop = true; const g = c.createGain(); g.gain.value = id === 'drydock' ? .13 : .075; s.connect(g); g.connect(this.amb); s.start(); this.ambSrc = s;
  }
  listener(right: V3, eye: V3) { this.right = right; this.eye = eye; }
  /** Slow motion drags the pitch of everything down with it. */
  timeScale(s: number) { this.rate = lerp(.42, 1, sat((s - .12) / .88)); }
  play(name: string, p: V3 | null, gain: number, rate = 1, cut = 0, bus: 'fx' | 'vox' | 'amb' = 'fx', set?: Record<string, AudioBuffer[]>, delay = 0) {
    const c = this.ctx, l = (set ?? this.buf)[name]; if (!c || !l || gain < .004 || this.voices > 72 || c.state !== 'running' && !(c instanceof OfflineAudioContext)) return null; const s = c.createBufferSource(); s.buffer = pick(l); s.playbackRate.value = clamp(rate * this.rate * (.965 + Math.random() * .07), .2, 4); let n: AudioNode = s;
    if (cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = clamp(cut, 80, 15000); f.Q.value = .5; n.connect(f); n = f; } const g = c.createGain(); let q = gain; if (p) { const d = [p[0] - this.eye[0], p[1] - this.eye[1], p[2] - this.eye[2]], D = Math.hypot(d[0], d[1], d[2]); q *= clamp(3.6 / (1.2 + D * .75), .25, 1.5); const pn = c.createStereoPanner(); pn.pan.value = clamp((d[0] * this.right[0] + d[2] * this.right[2]) / 2.6, -.75, .75); n.connect(pn); n = pn; }
    g.gain.value = q; n.connect(g); g.connect(bus === 'vox' ? this.vox : bus === 'amb' ? this.amb : this.fx); s.start(c.currentTime + delay); this.voices++; s.onended = () => { this.voices--; g.disconnect(); }; return s;
  }
  private say(who: number, f: Fighter, kind: string, gain: number, prio: number, rate = 1) { const now = this.ctx?.currentTime ?? 0; if (now < this.talk[who] && prio < 2) return; const old = this.lastVox[who]; if (old && prio >= 2) try { old.stop(now + .02); } catch { /* finished */ } const s = this.play(kind, f.head.p, gain, rate, 0, 'vox', this.vbuf[vid(f)]); this.lastVox[who] = s; if (s?.buffer) this.talk[who] = now + s.buffer.duration * (prio >= 2 ? .8 : .55); }

  /** One solid contact between two people. */
  hit(h: Hit, m: Match) {
    // one strike often touches several body parts within a few milliseconds: the ear hears a single blow
    const now = this.ctx?.currentTime ?? 0, last = this.blow[h.by & 1]; if (h.J < 3 || now - last.t < .14 && h.J < last.J * 1.4) return; this.blow[h.by & 1] = { t: now, J: h.J };
    const a = layer(h.region), J = h.J, k = sat(J / 34), kick = /round|high|low|calf|teep|knee/.test(h.move), v = sat(h.v / 10), to = m.f[h.to], by = m.f[h.by], g = 1.15 * Math.pow(k, 1.05) * (h.blocked ? .7 : 1), wet = sat(to.sweat * .7 + (to.hurt[h.region] ?? 0) / 70), p = h.p, elbow = /elbow/.test(h.move);
    this.play('thump', p, 1.25 * a[0] * g * (kick ? 1.25 : 1), lerp(1.3, .82, k) * (kick ? .85 : 1), lerp(500, 3000, k)); this.play('slap', p, .95 * a[1] * 1.1 * Math.pow(k, .85) * (.35 + .65 * v) * (kick ? 1.2 : 1), lerp(.8, 1.2, v) * (kick ? .82 : 1), lerp(1500, 13000, Math.max(k, v * .8)));
    this.play('knock', p, .8 * a[2] * g * (.3 + .7 * v) * (elbow ? 1.5 : 1), (elbow ? 1.35 : kick ? .72 : 1) * lerp(1.12, .94, k), lerp(1500, 9000, k)); if (a[4]) this.play(a[3], p, 1.0 * a[4] * g, lerp(1.12, .9, to.build.mass / 100), lerp(400, 2600, k)); if (a[5] && J > 6) this.play('teeth', p, .55 * a[5] * k * (.4 + .6 * to.jaw + .3), 1, 0);
    if (wet > .25 && J > 5) this.play('squish', p, .4 * wet * k, .9 + .3 * v, 5000); if (J > 11 && !h.blocked) this.play('crack', p, .34 * a[2] * k, lerp(1.35, 1.05, k), 6500); void by;
    // the voice answers the body, not the script
    const at = h.ko ? 0 : J * (layer(h.region)[3] === 'gut' ? 1.5 : 1) * (h.blocked ? .35 : 1); if (h.ko) this.say(h.to, to, 'ko', .75, 3, .95); else if (/liver|solar|belly/.test(h.region) && at > 16) this.say(h.to, to, 'wind', .55 + .45 * k, 2); else if (at > 23) this.say(h.to, to, 'heavy', .5 + .4 * k, 2); else if (at > 8 && Math.random() < .75) this.say(h.to, to, 'pain', .3 + .5 * k, 1, 1 + .1 * Math.random());
  }
  event(e: FightEvent, m: Match) {
    const p = e.p ?? null, k = e.k, f = e.who === 0 || e.who === 1 ? m.f[e.who] : null, wood = this.floor === 'wood', wetFloor = this.arena !== 'barn';
    switch (e.type) {
      case 'step': { const now = this.ctx?.currentTime ?? 0; if (now < this.stepT[e.who] || k < .12) break; this.stepT[e.who] = now + .13; this.play('step_' + this.floor, p, .34 * Math.pow(k, 1.2), 1.12 - .22 * (f!.build.mass - 76) / 21, 2500 + 6000 * k); if (wetFloor && k > .5) this.play('splash', p, .1 * k, 1.1); break; }
      case 'whoosh': { const foot = f!.attack?.m.limb === 'foot'; this.play(foot ? 'swing' : 'whoosh', p, (foot ? .5 : .34) * k, .8 + .4 * k); if (Math.random() < .8) this.say(e.who, f!, foot || k > .8 ? 'effort' : 'hiss', .2 + .28 * k, .5, foot ? .95 : 1.05); break; }
      case 'dodge': this.play('cloth', p, .22, 1.3); this.play('scuff_' + (wood ? 'wood' : 'stone'), [p![0], 0, p![2]], .3, 1.1); this.say(e.who, f!, 'hiss', .16, .3); break;
      case 'evade': this.play('whoosh', p, .4, 1.35); this.play('cloth', p, .25, 1.4); break;
      case 'effort': this.say(e.who, f!, 'effort', .35, .8); this.play('cloth', p, .3, 1); break; case 'grunt': this.say(e.who, f!, 'strain', .75, 2); break;
      case 'grab': this.play('slap', p, .45, .8, 3500); this.play('thump', p, .4, 1.2, 700); this.say(e.who, f!, 'strain', .35, 1); break;
      case 'release': this.play('cloth', p, .4, 1.2); break; case 'throw': this.play('swing', p, .6, .75); break;
      case 'topple': this.say(e.who, f!, 'pain', .35, 1); this.play('cloth', p, .3, .9); break;
      case 'inhale': case 'exhale': if ((this.ctx?.currentTime ?? 0) < this.talk[e.who] || f!.mode === 'out' && k < .3) break; { const bad = f!.broken.nose || f!.bloodLoss > .45, r = clamp(f!.breathRate * 1.55, .75, 1.7); this.play(e.type === 'inhale' ? (bad ? 'wetIn' : 'inhale') : bad ? 'wetOut' : 'exhale', f!.head.p, .06 + .5 * k * k, r, 0, 'vox', this.vbuf[vid(f!)]); } break;
      case 'bump': this.play('thump', p, .35 * k, 1.35, 600); this.play('slap', p, .25 * k, .8, 2500); break;
      case 'parry': this.play('slap', p, .7, 1.35); this.play('knock', p, .4, 1.2); this.play('cloth', p, .3, 1.6); break;
      case 'cut': this.play('squish', p, .35 * k, 1.25); this.play('slap', p, .35 * k, 1.5); break; case 'spray': this.play('squish', p, .2 * k, 1.5); break;
      case 'break': this.play(e.name === 'nose' ? 'crunch' : 'crack', p, 1.0 * k, e.name === 'rib' ? .75 : e.name === 'jaw' ? .85 : 1.1); this.say(e.who, f!, 'heavy', .9, 3); break;
      case 'wobble': this.play('scuff_' + (wood ? 'wood' : 'stone'), [p![0], 0, p![2]], .5, .8); break;
      case 'slam': this.slam(e, m); break; case 'prop': this.prop(p, k, m); break;
      case 'bell': for (let i = 0; i < k; i++) this.play('bell', null, .5, 1, 0, 'fx', undefined, i * .34); break; case 'count': this.play('clack', f!.com, .8, 1); break;
      case 'ko': this.play('thump', p, 1.2, .55, 900); break;
    }
  }
  private slam(e: FightEvent, m: Match) {
    const p = e.p!, k = e.k, torso = (e.part ?? 9) <= 2, head = e.part === P.head, f = m.f[e.who], g = Math.pow(k, .7); if (e.mat === 3) { this.prop(p, k, m); this.play('thump', p, .6 * g, 1); return; }
    if (e.mat === 0) { if (torso && k > .25) { this.play('fall', p, 1.15 * g, lerp(1.15, .85, k)); if (f.mode !== 'out' && Math.random() < .7) this.say(e.who, f, 'wind', .5 * g, 1.5); } else { this.play('thump', p, .6 * g, 1.2, 900); this.play('slap', p, .45 * g, .7, 3200); } if (head) { this.play('knock', p, .9 * g, .62, 3000); this.play('thump', p, .7 * g, 1.1); } if (this.floor === 'wood') this.play('plank', p, .8 * g, torso ? .8 : 1.2); else this.play('splash', p, .5 * g, .85); }
    else { this.play('thump', p, .9 * g, .9, 1400); this.play('slap', p, .5 * g, .7, 3000); if (this.arena === 'drydock') this.play('metal', p, .85 * g, .7); else if (this.arena === 'barn') this.play('plank', p, .9 * g, .95); if (head) this.play('knock', p, .8 * g, .7); }
  }
  private prop(p: V3 | null, k: number, m: Match) { if (!p) return; let best = 9, kind = 'crate'; for (const o of m.arena.props) { const d = Math.hypot(o.body.p[0] - p[0], o.body.p[1] - p[1], o.body.p[2] - p[2]); if (d < best) { best = d; kind = o.kind; } } const g = .9 * Math.pow(k, .7), r = lerp(1.2, .85, k); if (kind === 'bale') this.play('straw', p, g, r); else if (kind === 'bucket') this.play('tin', p, g * .8, r); else if (kind === 'barrel' && this.arena === 'drydock') this.play('metal', p, g, r); else this.play('wood', p, g, r); }
  /** Continuous sound: sliding soles, straining in the clinch, a ringing head, the room itself. */
  update(m: Match, dt: number, listener: number) {
    const c = this.ctx; if (!c) return; const t = c.currentTime, wood = this.floor === 'wood';
    for (const i of [0, 1]) { const f = m.f[i], s = Math.max(f.feet[0].slide, f.feet[1].slide); if ((this.slideT[i] -= dt) < 0 && s > .55 && f.mode === 'stand') { const q = f.feet[0].slide > f.feet[1].slide ? 0 : 1; this.play('scuff_' + (wood ? 'wood' : 'stone'), f.b[P.ftL + q * 3].p, clamp((s - .4) * .12, .03, .26), clamp(.75 + s * .16, .7, 1.5)); this.slideT[i] = .26; } if (f.clinch && Math.random() < dt * (.5 + f.struggle * 2.2)) this.say(i, f, 'strain', .3 + .3 * sat(f.struggle), .9); if (f.mode === 'down' && Math.random() < dt * .5) this.say(i, f, 'groan', .45, .9); }
    const grip = m.f[0].clinch ? .12 + .2 * sat(m.f[0].struggle + m.f[1].struggle) : 0; this.clinch.gain.setTargetAtTime(grip, t, .08); const me = listener >= 0 ? m.f[listener] : null, z = me ? sat(me.stun * 1.15 + (me.mode === 'out' ? .8 : 0)) : 0; this.muffle.frequency.setTargetAtTime(18000 * Math.pow(.028, z), t, z > .1 ? .03 : .35); this.ring.gain.setTargetAtTime(.035 * z * z, t, z > .3 ? .02 : .9);
    if (me && me.vital < 30 && me.vital > 0) { if ((this.heartT -= dt) < 0) { this.heartT = lerp(.5, .85, me.vital / 30); this.play('heart', null, .5 * (1 - me.vital / 34)); } }
    if ((this.oneShot -= dt) < 0) { this.oneShot = 2.5 + Math.random() * 6; const q: V3 = [(Math.random() - .5) * 8, 2, -5]; if (this.arena === 'cistern') this.play('drip', q, .5, .8 + Math.random() * .5, 0, 'fx'); else if (this.arena === 'barn') this.play('creak', q, .22, .8 + Math.random() * .4, 2500, 'amb'); else if (Math.random() < .3) this.play('horn', q, .35, .9 + Math.random() * .2, 500, 'amb'); else this.play('metal', q, .12, .5, 700, 'amb'); }
  }
  ui(kind: 'move' | 'ok') { this.play(kind === 'ok' ? 'knock' : 'cloth', null, kind === 'ok' ? .3 : .12, kind === 'ok' ? .8 : 1.8); }
}
