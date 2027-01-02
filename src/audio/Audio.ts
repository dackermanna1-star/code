/**
 * Sound stage: world ambience, positioned sources, footsteps, weather and rooms.
 * Everything is synthesised by synth.ts (no recordings, no music). Sources behind walls are muffled, interiors reverberate.
 */
import * as THREE from 'three';
import { render, isLoop, SR, KINDS } from './synth.ts';
import type { SoundSpec } from './types.ts';
import type { Settings } from '../core/settings.ts';
import type { Physics } from '../core/Physics.ts';

interface Source { spec: SoundSpec; gain: GainNode; lp: BiquadFilterNode; pan: PannerNode | null; nodes: AudioBufferSourceNode[]; on: boolean; next: number; vol: number; muffle: number; checked: number; pos: THREE.Vector3 | null }
const EVERY: Partial<Record<SoundSpec['kind'], [number, number]>> = { birds: [3, 11], songbirds: [6, 20], sparrows: [2, 8], doves: [7, 24], crows: [18, 60], swifts: [6, 22], gulls: [14, 45], ducks: [14, 50], rooster: [35, 120], sheep: [8, 30], goats: [9, 34], cattle: [22, 80], donkey: [60, 180], dog: [30, 110], pigs: [6, 22], hammer: [5, 16], chisel: [3.5, 9], loom: [2.6, 4], grind: [3.2, 6], bell: [2.6, 3.4], creak: [14, 50], flies: [5, 18], dripping: [1.2, 6], frogs: [2, 9], rumble: [50, 160] };
const GAIN: Partial<Record<SoundSpec['kind'], number>> = { wind: 0.5, leaves: 0.55, hall: 0.9, hvac: 0.5, insects: 0.7, cicadas: 0.8, crickets: 0.8, murmur: 0.8, waves: 0.8 };
const STEP_GAIN: Record<string, number> = { carpet: 0.5, sand: 0.75, grass: 0.7, marble: 0.9, water: 1.1, snow: 0.9 };

/** what the sound stage needs to know about the visitor each frame */
export interface Ear { cam: THREE.Camera; indoor: number; phys: Physics | null; hour: number; wind: number; rain: number; paused: boolean }

export class AudioEngine {
  ctx: AudioContext = null; private master: GainNode; private amb: GainNode; private fx: GainNode; private ambLp: BiquadFilterNode; private room: GainNode; private hall: GainNode; private open: GainNode; private cache = new Map<string, AudioBuffer>(); private sources: Source[] = []; private wind: Source; private rain: Source; private roof: Source; private leaf: Source; private s: Settings; private hallness = 0; private outdoors = true; private t = 0; private lastStep = -1; private thunder = 60; private dir = new THREE.Vector3(); private up = new THREE.Vector3(); private tmp = new THREE.Vector3();
  constructor(s: Settings) { this.s = s; }
  get running() { return this.ctx?.state === 'running'; }
  /** Call from a click or key press. */
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try { this.ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; } const c = this.ctx; c.resume().catch(() => {});
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 3; comp.attack.value = 0.005; comp.release.value = 0.2; comp.connect(c.destination);
    this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(comp); this.amb = c.createGain(); this.ambLp = c.createBiquadFilter(); this.ambLp.type = 'lowpass'; this.ambLp.frequency.value = 18000; this.ambLp.connect(this.amb); this.amb.connect(this.master); this.fx = c.createGain(); this.fx.connect(this.master);
    const verb = (rt: number, hf: number, pre: number, len: number) => { const g = c.createGain(); g.gain.value = 0; const k = c.createConvolver(); k.buffer = this.impulse(rt, hf, pre, len); g.connect(k); k.connect(this.master); this.fx.connect(g); this.amb.connect(g); return g; };
    this.room = verb(0.42, 3600, 0.004, 0.6); this.hall = verb(2.7, 2600, 0.022, 3); this.open = verb(0.9, 1800, 0.06, 1);
    const bed = (kind: SoundSpec['kind'] | 'rain' | 'roof', toFx = false) => { const src = this.make({ kind: kind as SoundSpec['kind'] }, toFx); src.vol = 0; return src; }; this.wind = bed('wind'); this.leaf = bed('leaves'); this.rain = bed('rain'); this.roof = bed('roof', true); this.apply(this.s); this.master.gain.linearRampToValueAtTime(this.s.volume, c.currentTime + 1.5); for (const q of this.pending) this.add(q);
  }
  private pending: SoundSpec[] = [];
  apply(s: Settings) { this.s = s; if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(s.volume, t, 0.1); this.amb.gain.setTargetAtTime(s.ambience * 0.9, t, 0.1); this.fx.gain.setTargetAtTime(s.effects, t, 0.1); }
  /** synthetic room response: decaying noise whose highs die first, with a few early reflections */
  private impulse(rt: number, hf: number, pre: number, len: number) { const c = this.ctx, n = Math.floor(len * c.sampleRate), b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let l = 0, seed = 12345 + ch * 777; const r = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1; const p = Math.floor(pre * c.sampleRate); for (let i = p; i < n; i++) { const t = (i - p) / c.sampleRate; const f = hf * Math.exp(-t / rt * 1.6) + 250; const a = 1 - Math.exp(-6.283 * f / c.sampleRate); l += a * (r() - l); d[i] = l * Math.exp(-6.9 * t / rt) * 1.7; } for (let k = 0; k < 7; k++) { const i = p + Math.floor((0.003 + k * 0.0071 + 0.002 * ch) * c.sampleRate * (rt > 1 ? 2.3 : 1)); if (i < n) d[i] += 0.4 * Math.pow(0.72, k) * (k % 2 ? -1 : 1); } } return b; }
  private buffer(kind: string, v = 0) { const k = kind + ':' + v; let b = this.cache.get(k); if (!b) { const x = render(kind, v); b = this.ctx.createBuffer(1, x.length, SR); b.copyToChannel(x as Float32Array<ArrayBuffer>, 0); this.cache.set(k, b); } return b; }
  /** Render what a world needs while its loading screen is up, so that nothing hitches later. */
  async prepare(specs: SoundSpec[], steps: string[]) { if (!this.ctx) return; for (const s of specs) { const n = isLoop(s.kind) ? 1 : 3; for (let i = 0; i < n; i++) { this.buffer(s.kind, i); await new Promise(r => setTimeout(r)); } } for (const s of steps) for (let i = 0; i < 6; i++) this.buffer('step:' + s, i); }

  /* -------------------------------------------------- worlds */
  setWorld(specs: SoundSpec[], o: { hall?: number; outdoors?: boolean } = {}) { this.hallness = o.hall ?? 0; this.outdoors = o.outdoors ?? true; for (const s of this.sources) this.drop(s); this.sources = []; this.pending = specs; if (this.ctx) for (const q of specs) this.add(q); }
  private add(q: SoundSpec) { if (KINDS.loops.includes(q.kind) || KINDS.events.includes(q.kind)) this.sources.push(this.make(q)); }
  private make(spec: SoundSpec, toFx = false): Source {
    const c = this.ctx; const gain = c.createGain(); gain.gain.value = 0; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000; lp.Q.value = 0.4; lp.connect(gain); let pan: PannerNode = null; if (spec.at) { pan = c.createPanner(); pan.panningModel = 'HRTF'; pan.distanceModel = 'inverse'; const R = spec.range ?? 40; pan.refDistance = Math.max(1.5, R * 0.09); pan.maxDistance = R * 1.5; pan.rolloffFactor = 1.1; pan.positionX.value = spec.at[0]; pan.positionY.value = spec.at[1]; pan.positionZ.value = spec.at[2]; gain.connect(pan); pan.connect(toFx ? this.fx : this.amb); } else gain.connect(toFx ? this.fx : this.ambLp);
    return { spec, gain, lp, pan, nodes: [], on: false, next: this.t + Math.random() * 8, vol: 1, muffle: 0, checked: Math.random(), pos: spec.at ? new THREE.Vector3(...spec.at) : null };
  }
  private drop(s: Source) { const t = this.ctx?.currentTime ?? 0; s.gain.gain.setTargetAtTime(0, t, 0.25); setTimeout(() => { s.nodes.forEach(n => { try { n.stop(); } catch { /* ended */ } }); s.gain.disconnect(); s.pan?.disconnect(); s.lp.disconnect(); }, 1400); }
  private loopOn(s: Source) { s.on = true; const c = this.ctx, b = this.buffer(s.spec.kind); const go = (pan: number, off: number, g: number) => { const n = c.createBufferSource(); n.buffer = b; n.loop = true; n.playbackRate.value = 0.96 + Math.random() * 0.08; if (pan) { const p = c.createStereoPanner(); p.pan.value = pan; const q = c.createGain(); q.gain.value = g; n.connect(q); q.connect(p); p.connect(s.lp); } else n.connect(s.lp); n.start(0, off % b.duration); s.nodes.push(n); }; if (s.pan) go(0, Math.random() * b.duration, 1); else { go(-0.75, Math.random() * b.duration, 0.72); go(0.75, Math.random() * b.duration, 0.72); } }
  private loopOff(s: Source) { s.on = false; const n = s.nodes; s.nodes = []; setTimeout(() => n.forEach(x => { try { x.stop(); } catch { /* ended */ } }), 1500); }

  /* -------------------------------------------------- per frame */
  update(dt: number, e: Ear) {
    if (!this.ctx || this.ctx.state !== 'running') return; this.t += dt; const c = this.ctx, now = c.currentTime, L = c.listener, p = e.cam.position; e.cam.getWorldDirection(this.dir); this.up.set(0, 1, 0).applyQuaternion(e.cam.quaternion);
    if (L.positionX) { const k = 0.03; L.positionX.setTargetAtTime(p.x, now, k); L.positionY.setTargetAtTime(p.y, now, k); L.positionZ.setTargetAtTime(p.z, now, k); L.forwardX.setTargetAtTime(this.dir.x, now, k); L.forwardY.setTargetAtTime(this.dir.y, now, k); L.forwardZ.setTargetAtTime(this.dir.z, now, k); L.upX.setTargetAtTime(this.up.x, now, k); L.upY.setTargetAtTime(this.up.y, now, k); L.upZ.setTargetAtTime(this.up.z, now, k); } else { (L as any).setPosition(p.x, p.y, p.z); (L as any).setOrientation(this.dir.x, this.dir.y, this.dir.z, this.up.x, this.up.y, this.up.z); }
    const inn = this.outdoors ? e.indoor : 0; const quiet = e.paused ? 0.35 : 1; this.ambLp.frequency.setTargetAtTime(18000 * Math.pow(0.045, inn), now, 0.15);
    this.room.gain.setTargetAtTime(this.outdoors ? 0.55 * inn : 0, now, 0.2); this.hall.gain.setTargetAtTime(this.hallness * 0.5, now, 0.2); this.open.gain.setTargetAtTime(this.outdoors ? 0.1 * (1 - inn) : 0, now, 0.2);
    const bed = (s: Source, g: number) => { if (g > 0.004 && !s.on) this.loopOn(s); else if (g <= 0.002 && s.on) this.loopOff(s); s.gain.gain.setTargetAtTime(g * quiet, now, 0.5); }; const W = this.outdoors ? e.wind : 0; bed(this.wind, (0.05 + W * W * 0.75) * (W ? 1 : 0) * (1 - inn * 0.6)); bed(this.leaf, this.hasLeaves ? W * 0.5 * (1 - inn * 0.7) : 0); bed(this.rain, e.rain * 0.55 * (1 - inn * 0.75)); bed(this.roof, e.rain * inn * 0.5);
    if (e.rain > 0.7 && (this.thunder -= dt) < 0) { this.thunder = 50 + Math.random() * 120; this.play('thunder', undefined, 0.5 + Math.random() * 0.4); }
    for (const s of this.sources) {
      const q = s.spec, R = q.range ?? 40; const d = s.pos ? s.pos.distanceTo(p) : 0; let on = d < R; if (q.hours) { const [a, b] = q.hours; on &&= a <= b ? e.hour >= a && e.hour <= b : e.hour >= a || e.hour <= b; }
      let g = (q.gain ?? 1) * (GAIN[q.kind] ?? 1) * quiet; if (s.pos) g *= 1.6 * Math.min(1, Math.max(0, (R - d) / (R * 0.35)));
      if (s.pos && on && e.phys && this.t > s.checked) { s.checked = this.t + 0.45; this.tmp.copy(s.pos).sub(p); const L2 = this.tmp.length(); s.muffle = L2 > 1 && e.phys.cast(p, this.tmp.normalize(), L2 - 0.6) < L2 - 0.6 ? 1 : 0; s.lp.frequency.setTargetAtTime(s.muffle ? 950 : 16000, now, 0.25); } if (s.muffle) g *= 0.5;
      if (isLoop(q.kind)) { if (on && !s.on) this.loopOn(s); else if (!on && s.on) this.loopOff(s); s.gain.gain.setTargetAtTime(on ? g : 0, now, 0.4); }
      else { s.gain.gain.setTargetAtTime(on ? g : 0, now, 0.15); if (on && this.t > s.next && !e.paused) { const [a, b] = q.every ?? EVERY[q.kind] ?? [6, 20]; s.next = this.t + a + Math.random() * (b - a); this.event(s); } }
    }
  }
  /** set by the app when the world has trees */
  hasLeaves = false;
  private event(s: Source) { const c = this.ctx, n = c.createBufferSource(); n.buffer = this.buffer(s.spec.kind, Math.floor(Math.random() * 5)); n.playbackRate.value = 0.94 + Math.random() * 0.12; if (s.pan) { n.connect(s.lp); } else { const a = Math.random() * 6.283, r = 9 + Math.random() * 26; const p = c.createPanner(); p.panningModel = 'equalpower'; p.refDistance = 9; p.rolloffFactor = 0.9; const L = c.listener, x = L.positionX?.value ?? 0, y = L.positionY?.value ?? 0, z = L.positionZ?.value ?? 0; p.positionX.value = x + Math.cos(a) * r; p.positionY.value = y + 3 + Math.random() * 6; p.positionZ.value = z + Math.sin(a) * r; n.connect(p); p.connect(s.lp); n.onended = () => p.disconnect(); } n.start(); }
  /** One-shot. Names: door curtain ladder page tick discover passage thunder, or any event kind. */
  play(name: string, at?: THREE.Vector3, gain = 1, rate = 1) { if (!this.ctx || this.ctx.state !== 'running') return; const c = this.ctx; let b: AudioBuffer; try { b = this.buffer(name, name === 'discover' ? 0 : Math.floor(Math.random() * 3)); } catch { return; } const n = c.createBufferSource(); n.buffer = b; n.playbackRate.value = rate; const g = c.createGain(); g.gain.value = gain; n.connect(g); if (at) { const p = c.createPanner(); p.panningModel = 'HRTF'; p.refDistance = 2; p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z; g.connect(p); p.connect(this.fx); } else g.connect(this.fx); n.start(); }
  step(surface: string, running: boolean) { if (!this.ctx || this.ctx.state !== 'running') return; let v = Math.floor(Math.random() * 6); if (v === this.lastStep) v = (v + 1) % 6; this.lastStep = v; const c = this.ctx, n = c.createBufferSource(); n.buffer = this.buffer('step:' + surface, v); n.playbackRate.value = (running ? 1.06 : 0.97) + Math.random() * 0.08; const g = c.createGain(); g.gain.value = (running ? 0.85 : 0.5) * (STEP_GAIN[surface] ?? 1) * (0.85 + Math.random() * 0.3); const p = c.createStereoPanner(); p.pan.value = (v % 2 ? 1 : -1) * 0.08; n.connect(g); g.connect(p); p.connect(this.fx); n.start(); }
  get stats() { return { active: this.sources.filter(s => s.on).length, sources: this.sources.length, buffers: this.cache.size, state: this.ctx?.state }; }
}
