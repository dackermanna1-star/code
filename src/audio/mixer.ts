import { clamp, type Vec3 } from '../shared/vec';
import type { BankOut } from './worker';

export type Bus = 'world' | 'hand' | 'air' | 'ui';
export interface Play {
  /** Where it sounds; without it the sound is at the player's head. */
  at?: Vec3;
  gain?: number;
  rate?: number;
  delay?: number;
  /** Distance in metres up to which the sound keeps its full level. */
  ref?: number;
  /** Share that reaches the reverberation. */
  wet?: number;
  bus?: Bus;
  variant?: number;
  /** Not blocked by walls: wind and other sounds that are everywhere. */
  free?: boolean;
  /** Higher values survive when voices run out. */
  rank?: number;
}
/** How a path through air and walls changes a sound. */
export interface Path {
  gain: number;
  cutoff: number;
}
export type PathFinder = (at: Vec3, out: Path) => void;

const OPEN = 20000;
/** One channel strip: low-pass, dry level into a panner, wet level into the reverberation. */
class Strip {
  readonly lp: BiquadFilterNode;
  readonly dry: GainNode;
  readonly wet: GainNode;
  readonly pan: PannerNode;
  src: AudioBufferSourceNode | null = null;
  private env: GainNode | null = null;
  at: Vec3 | null = null;
  gain = 0;
  ref = 1;
  share = 0;
  rate = 1;
  rank = 0;
  ends = 0;
  checked = 0;
  loop = false;
  private open = false;
  private path = '';
  private shown = 0;
  private cut = OPEN;
  loud = 0;
  constructor(
    private readonly c: AudioContext,
    private readonly m: Mixer,
    readonly hrtf: boolean,
  ) {
    this.lp = new BiquadFilterNode(c, { type: 'lowpass', frequency: OPEN, Q: 0.3 });
    this.dry = new GainNode(c, { gain: 0 });
    this.wet = new GainNode(c, { gain: 0 });
    this.pan = new PannerNode(c, {
      panningModel: hrtf ? 'HRTF' : 'equalpower',
      distanceModel: 'linear',
      rolloffFactor: 0,
      refDistance: 1,
      maxDistance: 10000,
    });
    this.lp.connect(this.dry);
    this.lp.connect(this.wet);
    this.wet.connect(m.send);
  }
  start(buffer: AudioBuffer, o: Play, loop: boolean, when: number): void {
    this.halt();
    const c = this.c,
      src = new AudioBufferSourceNode(c, { buffer, loop }),
      env = new GainNode(c, { gain: 1 });
    src.connect(env).connect(this.lp);
    this.src = src;
    this.env = env;
    this.loop = loop;
    this.at = o.at ?? null;
    this.gain = o.gain ?? 1;
    this.ref = o.ref ?? 2;
    this.share = o.wet ?? 0.5;
    this.rate = o.rate ?? 1;
    this.rank = o.rank ?? 1;
    this.open = o.free ?? false;
    this.route(o.bus ?? 'world');
    src.playbackRate.value = this.rate * this.m.pace;
    this.shown = 0;
    this.refresh(0);
    if (this.at) this.place(this.at);
    if (loop) src.start(when, Math.random() * buffer.duration);
    else src.start(when);
    this.ends = loop ? Infinity : when + buffer.duration / Math.max(0.05, src.playbackRate.value) + 0.05;
  }
  /** Sounds at the head bypass the panner. */
  private route(bus: Bus): void {
    const path = bus + (this.at ? '@' : '');
    if (path === this.path) return;
    this.path = path;
    this.dry.disconnect();
    this.pan.disconnect();
    const to = this.m.bus[bus];
    if (this.at) {
      this.dry.connect(this.pan);
      this.pan.connect(to);
    } else this.dry.connect(to);
  }
  private place(p: Vec3): void {
    const { positionX: x, positionY: y, positionZ: z } = this.pan;
    x.value = p[0];
    y.value = p[1];
    z.value = p[2];
  }
  /** New level and colour for where source and listener are now. `glide`: seconds. */
  refresh(glide: number): void {
    let g = this.gain,
      cut = OPEN,
      w = this.gain * this.share;
    const m = this.m;
    if (this.at) {
      const e = m.ear,
        d = Math.hypot(this.at[0] - e[0], this.at[1] - e[1], this.at[2] - e[2]),
        a = this.ref / Math.max(this.ref, d);
      PATH.gain = 1;
      PATH.cutoff = OPEN;
      if (!this.open) m.path(this.at, PATH);
      cut = Math.max(500, OPEN * Math.exp(-d / 62));
      cut = Math.min(cut, PATH.cutoff);
      g *= a * PATH.gain;
      w *= Math.sqrt(a) * a ** 0.25 * (0.35 + 0.65 * PATH.gain);
    }
    this.loud = g;
    w *= m.wetness;
    const t = this.c.currentTime;
    if (glide <= 0) {
      this.dry.gain.cancelScheduledValues(t);
      this.dry.gain.value = g;
      this.wet.gain.cancelScheduledValues(t);
      this.wet.gain.value = w;
      this.lp.frequency.cancelScheduledValues(t);
      this.lp.frequency.value = cut;
    } else {
      if (Math.abs(g - this.shown) > this.shown * 0.02 + 1e-4) {
        this.dry.gain.setTargetAtTime(g, t, glide);
        this.wet.gain.setTargetAtTime(w, t, glide);
      }
      if (Math.abs(cut - this.cut) > this.cut * 0.03) this.lp.frequency.setTargetAtTime(cut, t, glide);
    }
    this.shown = g;
    this.cut = cut;
  }
  move(p: Vec3): void {
    this.at = p;
    const t = this.c.currentTime,
      { positionX: x, positionY: y, positionZ: z } = this.pan;
    x.setTargetAtTime(p[0], t, 0.02);
    y.setTargetAtTime(p[1], t, 0.02);
    z.setTargetAtTime(p[2], t, 0.02);
  }
  pitch(): void {
    this.src?.playbackRate.setTargetAtTime(Math.max(0.02, this.rate * this.m.pace), this.c.currentTime, 0.03);
  }
  halt(fade = 0.006): void {
    const s = this.src;
    if (!s) return;
    const t = this.c.currentTime;
    this.env!.gain.setTargetAtTime(0, t, fade / 3);
    s.stop(t + fade * 2);
    const env = this.env!;
    s.onended = () => {
      s.disconnect();
      env.disconnect();
    };
    this.src = null;
    this.env = null;
    this.ends = 0;
    this.loop = false;
    this.loud = 0;
  }
  done(): void {
    if (this.src) {
      this.src.disconnect();
      this.env!.disconnect();
      this.src = null;
      this.env = null;
      this.loop = false;
      this.loud = 0;
    }
  }
}
const PATH: Path = { gain: 1, cutoff: OPEN };

/** A sound that goes on until it is told to stop. */
export class Loop {
  private strip: Strip | null = null;
  private level = 0;
  constructor(
    private readonly m: Mixer,
    private readonly name: string,
    private readonly o: Play,
  ) {}
  /** Set level, place and pitch. Starts and stops on its own around silence. */
  set(gain: number, at?: Vec3, rate = 1): void {
    this.level = gain;
    let s = this.strip;
    if (s && (!s.src || !s.loop)) s = this.strip = null;
    if (gain < 0.002) {
      if (s) {
        s.gain = 0;
        s.refresh(0.12);
        s.halt(0.5);
        this.strip = null;
      }
      return;
    }
    if (!s) {
      s = this.strip = this.m.loop(this.name, { ...this.o, gain: 0, ...(at ? { at } : {}) });
      if (!s) return;
    }
    s.gain = gain;
    if (at) s.move(at);
    if (Math.abs(rate - s.rate) > 0.004) {
      s.rate = rate;
      s.pitch();
    }
    s.refresh(0.08);
  }
  get on(): boolean {
    return this.level > 0.002;
  }
  stop(): void {
    this.strip?.halt(0.05);
    this.strip = null;
    this.level = 0;
  }
}

/**
 * Everything between a finished sound and the loudspeaker: voices with position, walls and
 * air in the way, convolution reverberation, hearing loss after blasts, and a limiter.
 */
export class Mixer {
  readonly c: AudioContext;
  readonly bus: Record<Bus, GainNode>;
  readonly send: GainNode;
  private readonly rooms: { inp: GainNode; node: ConvolverNode; on: boolean; w: number }[] = [];
  private readonly strips: Strip[] = [];
  private readonly sounds = new Map<string, AudioBuffer[]>();
  private readonly turn = new Map<string, number>();
  private readonly ears: BiquadFilterNode;
  private readonly gate: GainNode;
  private readonly out: GainNode;
  private readonly body: GainNode;
  /** Listener position. */
  ear: Vec3 = [0, 0, 0];
  pace = 1;
  wetness = 0.4;
  path: PathFinder = (_, o) => {
    o.gain = 1;
    o.cutoff = OPEN;
  };

  constructor(voices: number, hrtf: number) {
    const c = (this.c = new AudioContext({ latencyHint: 'interactive' })),
      limit = new DynamicsCompressorNode(c, { threshold: -12, knee: 10, ratio: 5, attack: 0.005, release: 0.2 }),
      clip = new WaveShaperNode(c, {
        curve: Float32Array.from({ length: 1025 }, (_, i) => {
          const x = (i - 512) / 340;
          return Math.tanh(x) * 0.98;
        }),
      });
    this.out = new GainNode(c, { gain: 0 });
    this.gate = new GainNode(c, { gain: 1 });
    this.body = new GainNode(c, { gain: 1 });
    this.ears = new BiquadFilterNode(c, { type: 'lowpass', frequency: OPEN, Q: 0.2 });
    this.send = new GainNode(c, { gain: 1, channelCount: 1, channelCountMode: 'explicit' });
    this.body
      .connect(this.ears)
      .connect(this.gate)
      .connect(limit)
      .connect(clip)
      .connect(this.out)
      .connect(c.destination);
    const gain = (to: AudioNode): GainNode => {
      const g = new GainNode(c);
      g.connect(to);
      return g;
    };
    this.bus = { world: gain(this.body), hand: gain(this.body), air: gain(this.body), ui: gain(limit) };
    for (let i = 0; i < voices; i++) this.strips.push(new Strip(c, this, i < hrtf));
  }
  /** Take over a sound from the synthesis worker. */
  add(m: Extract<BankOut, { t: 'sound' }>): void {
    const b = new AudioBuffer({ length: m.data.length, sampleRate: m.rate, numberOfChannels: 1 });
    b.copyToChannel(m.data, 0);
    const l = this.sounds.get(m.name) ?? [];
    l[m.v] = b;
    this.sounds.set(m.name, l);
  }
  addRoom(m: Extract<BankOut, { t: 'room' }>): void {
    const c = this.c,
      b = new AudioBuffer({ length: m.l.length, sampleRate: m.rate, numberOfChannels: 2 });
    b.copyToChannel(m.l, 0);
    b.copyToChannel(m.r, 1);
    const fit = resample(c, b);
    void fit.then((buffer) => {
      const node = new ConvolverNode(c, { buffer, disableNormalization: true }),
        inp = new GainNode(c, { gain: 0 });
      inp.connect(node).connect(this.body);
      this.rooms[m.i] = { inp, node, on: false, w: 0 };
    });
  }
  get ready(): boolean {
    return this.sounds.size > 0;
  }

  // ---------------------------------------------------------------- playing
  private pick(name: string, v?: number): AudioBuffer | null {
    const l = this.sounds.get(name);
    if (!l?.length) return null;
    if (v !== undefined) return l[v % l.length] ?? null;
    const last = this.turn.get(name) ?? 0,
      n = l.length,
      k = n > 1 ? (last + 1 + Math.floor(Math.random() * (n - 1))) % n : 0;
    this.turn.set(name, k);
    return l[k] ?? null;
  }
  /** Best strip for a sound of this loudness, or null when everything playing matters more. */
  private free(loud: number, rank: number, spatial: boolean): Strip | null {
    const now = this.c.currentTime;
    let idle: Strip | null = null,
      weak: Strip | null = null,
      low = loud * rank;
    for (const s of this.strips) {
      if (!s.src || s.ends < now) {
        s.done();
        if (!idle || (s.hrtf === spatial && idle.hrtf !== spatial)) idle = s;
      } else if (!s.loop) {
        const k = s.loud * s.rank * clamp((s.ends - now) / 0.35, 0.05, 1);
        if (k < low) {
          low = k;
          weak = s;
        }
      }
    }
    return idle ?? weak;
  }
  play(name: string, o: Play = {}): void {
    if (this.c.state !== 'running') return;
    const b = this.pick(name, o.variant);
    if (!b) return;
    let loud = o.gain ?? 1,
      d = 0;
    if (o.at) {
      const e = this.ear;
      d = Math.hypot(o.at[0] - e[0], o.at[1] - e[1], o.at[2] - e[2]);
      loud *= (o.ref ?? 2) / Math.max(o.ref ?? 2, d);
    }
    if (loud < 0.0025) return;
    this.free(loud, o.rank ?? 1, !!o.at && loud > 0.04)?.start(b, o, false, this.c.currentTime + (o.delay ?? 0));
  }
  loop(name: string, o: Play): Strip | null {
    if (this.c.state !== 'running') return null;
    const b = this.pick(name, o.variant);
    if (!b) return null;
    const s = this.free(0.5, 2, !!o.at);
    s?.start(b, o, true, this.c.currentTime);
    return s;
  }

  // ---------------------------------------------------------------- once per frame
  listen(p: Vec3, f: Vec3, u: Vec3): void {
    this.ear = p;
    const l = this.c.listener;
    if (l.positionX) {
      l.positionX.value = p[0];
      l.positionY.value = p[1];
      l.positionZ.value = p[2];
      l.forwardX.value = f[0];
      l.forwardY.value = f[1];
      l.forwardZ.value = f[2];
      l.upX.value = u[0];
      l.upY.value = u[1];
      l.upZ.value = u[2];
    } else {
      l.setPosition(...p);
      l.setOrientation(...f, ...u);
    }
  }
  /** Follow the listener with every voice; walls are looked at again a few times per second. */
  update(pace: number): void {
    const now = this.c.currentTime,
      turned = Math.abs(pace - this.pace) > 0.004;
    if (turned) this.pace = pace;
    let n = 0;
    for (const s of this.strips) {
      if (!s.src) continue;
      if (s.ends < now) {
        s.done();
        continue;
      }
      if (turned) s.pitch();
      if (s.at && !s.loop && now - s.checked > 0.18 && n < 5) {
        s.checked = now;
        n++;
        s.refresh(0.06);
      }
    }
  }
  /** Share of every room in the reverberation. Rooms without a share are taken out of the graph. */
  room(w: ArrayLike<number>, level: number): void {
    this.wetness = level;
    const t = this.c.currentTime;
    for (let i = 0; i < this.rooms.length; i++) {
      const r = this.rooms[i],
        x = w[i]!;
      if (!r || (Math.abs(x - r.w) < 0.01 && x > 0.01 === r.on)) continue;
      r.w = x;
      if (x > 0.01 && !r.on) {
        r.on = true;
        this.send.connect(r.inp);
      } else if (x <= 0.01 && r.on) {
        r.on = false;
        this.send.disconnect(r.inp);
      }
      r.inp.gain.setTargetAtTime(x, t, 0.12);
    }
  }
  /** `muffle` 0..1 closes the ears, `volume` is the player's setting. */
  hearing(muffle: number, volume: number): void {
    const t = this.c.currentTime;
    this.ears.frequency.setTargetAtTime(OPEN * (330 / OPEN) ** clamp(muffle, 0, 1), t, 0.02);
    this.out.gain.setTargetAtTime(volume * volume, t, 0.05);
  }
  duck(b: Bus, g: number, time = 0.05): void {
    this.bus[b].gain.setTargetAtTime(g, this.c.currentTime, time);
  }
  /** Fade the world out for a pause, without touching interface sounds. */
  hush(on: boolean): void {
    this.gate.gain.setTargetAtTime(on ? 0 : 1, this.c.currentTime, on ? 0.07 : 0.05);
  }
  silence(): void {
    for (const s of this.strips) s.halt();
  }
  get voices(): number {
    let n = 0;
    for (const s of this.strips) if (s.src) n++;
    return n;
  }
}
/** Impulse responses must have the sample rate of the context. */
async function resample(c: AudioContext, b: AudioBuffer): Promise<AudioBuffer> {
  if (b.sampleRate === c.sampleRate) return b;
  const o = new OfflineAudioContext(2, Math.ceil(b.duration * c.sampleRate), c.sampleRate),
    s = new AudioBufferSourceNode(o, { buffer: b });
  s.connect(o.destination);
  s.start();
  return o.startRendering();
}
