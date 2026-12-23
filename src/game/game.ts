import { AudioWorld } from '../audio/world';
import { TIMES } from '../shared/atmosphere';
import type { SimEvent } from '../sim/protocol';
import { ORDER } from '../weapons/arsenal';
import { $ } from '../ui/dom';
import { Hud } from '../ui/hud';
import { Menu } from '../ui/menu';
import { Engine, IDLE, IDLE_FRAME, output, STILL, type FrameInput } from './engine';
import { Governor, GpuTimer } from './governor';
import { Input, type Action } from './input';
import { DEFAULTS, loadSettings, preset, saveSettings, suggestPreset, type Settings } from './settings';
import { PLACES, type Place } from './places';
import { Tour } from './tour';

type Mode = 'load' | 'title' | 'play' | 'pause' | 'photo';
const SLOW = 0.2,
  nextFrame = (): Promise<number> => new Promise((ok) => requestAnimationFrame(ok));

/** Menus, input and pacing around the engine. */
export class Game {
  engine: Engine | null = null;
  mode: Mode = 'load';
  settings: Settings;
  private readonly input: Input;
  private readonly hud = new Hud();
  private readonly menu: Menu;
  private readonly audio = new AudioWorld();
  private readonly tour = new Tour();
  private readonly fadeEl = $('fade');
  private governor!: Governor;
  private timer!: GpuTimer;
  private size = '';
  private last = 0;
  private running = false;
  private pace = 1;
  private slow = false;
  private fly = false;
  private started = false;
  private hudOff = false;
  private black = 0;
  private working = false;
  private crosshair = 0;
  private statsAt = 0;
  private photoFov = 62;
  private frames = 0;
  private readonly graph: number[] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    private readonly base: string,
    gpu: string,
  ) {
    const saved = loadSettings();
    this.settings = saved ?? { ...DEFAULTS, preset: suggestPreset(gpu) };
    this.input = new Input(document.body);
    this.audio.volume = this.settings.volume;
    this.menu = new Menu(
      this.settings,
      {
        play: () => void this.play(),
        rebuild: () => {
          void this.rebuild().then(() => this.play());
        },
        photo: () => this.photo(true),
        fullscreen: () => {
          const d = document;
          if (d.fullscreenElement) void d.exitFullscreen();
          else
            void d.documentElement
              .requestFullscreen?.()
              .catch(() => this.hud.note('Full screen is not available here'));
        },
        change: (s, k) => this.change(s, k),
      },
      short(gpu),
    );
    this.input.onAction = (a) => this.act(a);
    this.input.onLock = (on) => {
      if (!on && this.mode === 'play' && !this.input.free) this.pause();
    };
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Escape') return;
      if (this.mode === 'photo') this.photo(false);
      else if (this.mode === 'play' && !this.input.locked) this.pause();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.mode === 'play') this.pause();
        this.audio.suspend();
      } else {
        this.governor?.forgive();
        if (this.mode !== 'load') this.audio.resume();
      }
    });
    document.body.addEventListener('mousedown', () => {
      if (this.mode === 'play' && !this.input.locked && !this.input.free) void this.grab();
    });
  }

  // ---------------------------------------------------------------- loading
  /** Build the engine for the current preset behind the loading screen. */
  async load(): Promise<void> {
    this.mode = 'load';
    this.running = false;
    const load = $('load'),
      bar = $('bar').firstElementChild as HTMLElement,
      what = $('what'),
      p = preset(this.settings.preset);
    this.dress();
    load.classList.remove('done');
    this.menu.close();
    this.hud.show(false);
    if (this.engine) {
      this.engine.dispose();
      this.engine = null;
      const fresh = this.canvas.cloneNode() as HTMLCanvasElement;
      this.canvas.replaceWith(fresh);
      this.canvas = fresh;
    }
    const e = (this.engine = await Engine.create(
      this.canvas,
      this.base,
      p,
      this.settings.map,
      this.settings.time,
      (name, at) => this.audio.cue(name, at),
      (f, t) => {
        bar.style.transform = `scaleX(${f})`;
        what.textContent = t;
      },
    ));
    this.governor = new Governor(p);
    this.timer = new GpuTimer(e.g.gl);
    this.size = '';
    this.audio.attach(e);
    e.sim.listeners.push({ step: () => {}, event: (x) => this.event(x) });
    this.apply();
    this.fit();
    bar.style.transform = 'scaleX(.93)';
    what.textContent = 'Priming the charges';
    await nextFrame();
    e.warmUp();
    bar.style.transform = 'scaleX(1)';
    await nextFrame();
    this.slow = this.fly = this.started = false;
    this.pace = 1;
    this.mode = 'title';
    this.tour.restart(this.place.tour);
    this.menu.adopt(this.settings);
    this.menu.open(false, null, null);
    load.classList.add('done');
    this.governor.forgive(60);
    this.start();
  }
  private get place(): Place {
    return PLACES[this.settings.map];
  }
  /** Words and colours of the chosen map. */
  private dress(): void {
    document.documentElement.dataset.map = this.settings.map;
    this.menu.place = this.place;
  }
  private apply(): void {
    const e = this.engine,
      s = this.settings;
    this.audio.volume = s.volume;
    if (!e) return;
    e.rig.fov = s.fov;
    e.rig.shake = s.shake;
    e.blur = s.motionBlur;
    this.governor.enabled = s.adaptive;
    e.sim.send({ t: 'godmode', on: !s.hurt });
  }
  private change(s: Settings, k: keyof Settings): void {
    this.settings = s;
    saveSettings(s);
    this.apply();
    const e = this.engine;
    if (!e) return;
    if (k === 'preset' || k === 'map') void this.load();
    else if (k === 'time') void this.setTime(s.time);
    else if (k === 'volume') this.audio.preview();
  }
  private async setTime(id: string): Promise<void> {
    const t = TIMES.find((x) => x.id === id);
    if (!t || !this.engine) return;
    await this.dim(async () => {
      await this.engine!.setTime(id);
    });
    this.audio.time(t.id);
  }

  // ---------------------------------------------------------------- modes
  private async grab(): Promise<void> {
    if (this.input.locked) return;
    if (!(await this.input.lock()) && this.mode === 'play') {
      this.input.free = true;
      this.hud.note('Move the pointer to look, push it to an edge to turn', 5);
    }
  }
  async play(): Promise<void> {
    const e = this.engine;
    if (!e || this.working || this.mode === 'load') return;
    const first = !this.started;
    this.audio.resume();
    if (this.mode === 'title') {
      e.rig.reset(e.sim.player);
      e.pipe.reset();
    }
    this.started = true;
    this.mode = 'play';
    this.menu.close();
    this.hud.show(!this.hudOff);
    this.input.active = true;
    this.input.flush();
    this.input.release();
    this.governor.forgive();
    this.start();
    this.canvas.focus({ preventScroll: true });
    if (first) {
      e.arms.arsenal.lowered = false;
      this.hud.showBelt();
    }
    await this.grab();
  }
  pause(): void {
    if (this.mode !== 'play') return;
    this.mode = 'pause';
    this.input.active = false;
    this.input.free = false;
    this.input.release();
    this.input.unlock();
    this.hud.show(false);
    this.audio.duck(true);
    this.menu.adopt(this.settings);
    this.menu.open(true, this.engine!.tally, this.engine!.arms.fired);
  }
  private photo(on: boolean): void {
    const e = this.engine;
    if (!e || !this.started) return;
    if (on) {
      this.mode = 'photo';
      this.photoFov = this.settings.fov;
      this.menu.close();
      this.hud.show(true);
      $('hud').classList.add('photo');
      this.input.active = true;
      this.input.flush();
      this.hud.note('Photo mode: move freely, scroll to zoom, P to leave', 3.5);
      this.audio.duck(true);
      void this.grab();
      this.start();
    } else {
      this.mode = 'play';
      this.audio.duck(false);
      $('hud').classList.remove('photo');
      this.hud.show(!this.hudOff);
      e.pipe.reset();
      this.governor.forgive();
    }
  }
  async rebuild(): Promise<void> {
    const e = this.engine;
    if (!e || this.working) return;
    this.menu.busy(true);
    await this.dim(async () => {
      await e.rebuild();
    });
    this.menu.busy(false);
    this.slow = false;
    this.audio.reset();
    this.governor.forgive();
    this.hud.note(this.place.rebuilt);
  }
  /** Do something behind a black screen. */
  private async dim(f: () => Promise<void>): Promise<void> {
    if (this.working) return;
    this.working = true;
    try {
      for (let i = 0; i < 14; i++) {
        this.black = Math.min(1, this.black + 0.09);
        this.fadeEl.style.opacity = String(this.black);
        await nextFrame();
      }
      this.black = 1;
      await f();
    } finally {
      this.working = false;
      this.governor?.forgive(20);
    }
  }

  private act(a: Action): void {
    const e = this.engine;
    if (!e) return;
    if (this.mode === 'photo') {
      if (a === 'photo') this.photo(false);
      else if (a === 'next' || a === 'prev')
        this.photoFov = Math.min(90, Math.max(12, this.photoFov * (a === 'next' ? 1.12 : 0.89)));
      else if (a === 'time') this.nextTime();
      return;
    }
    if (this.mode !== 'play') return;
    const s = e.arms.arsenal,
      d = e.rig.dir,
      pick = (f: () => void): void => {
        f();
        this.hud.showBelt();
      };
    switch (a) {
      case 'weapon1':
      case 'weapon2':
      case 'weapon3':
      case 'weapon4':
      case 'weapon5':
      case 'weapon6':
      case 'weapon7':
      case 'weapon8':
        pick(() => s.select(ORDER[Number(a.slice(6)) - 1]!));
        break;
      case 'next':
        pick(() => s.cycle(1));
        break;
      case 'prev':
        pick(() => s.cycle(-1));
        break;
      case 'use':
        e.sim.send({ t: 'use', pos: e.arms.eye, dir: d });
        break;
      case 'slow':
        this.slow = !this.slow;
        this.audio.cue(this.slow ? 'slow.in' : 'slow.out');
        break;
      case 'fly':
        this.fly = !this.fly;
        this.hud.note(this.fly ? 'Flying: Space rises, C sinks, Shift is fast' : 'Back on your feet');
        break;
      case 'photo':
        this.photo(true);
        break;
      case 'time':
        this.nextTime();
        break;
      case 'rebuild':
        void this.rebuild();
        break;
      case 'stats':
        this.settings = { ...this.settings, stats: !this.settings.stats };
        saveSettings(this.settings);
        break;
      case 'hud':
        this.hudOff = !this.hudOff;
        this.hud.show(!this.hudOff);
        break;
      case 'mute':
        this.audio.muted = !this.audio.muted;
        this.hud.note(this.audio.muted ? 'Sound off' : 'Sound on', 1.2);
        break;
      default:
        break;
    }
  }
  private nextTime(): void {
    if (this.working) return;
    const i = TIMES.findIndex((t) => t.id === this.settings.time),
      t = TIMES[(i + 1) % TIMES.length]!;
    this.settings = { ...this.settings, time: t.id };
    saveSettings(this.settings);
    this.hud.note(t.name);
    void this.setTime(t.id);
  }
  private event(x: SimEvent): void {
    const e = this.engine!,
      r = e.rig;
    if (x.k === 'hurt' && x.amount > 0.5) {
      const p = r.cam.position,
        a = Math.atan2(x.from[0] - p.x, -(x.from[2] - p.z));
      this.hud.hit(x.amount, a + r.yaw);
    } else if (x.k === 'dead') this.hud.note(this.place.dead, 2.4);
  }

  // ---------------------------------------------------------------- loop
  private start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.loop);
  }
  private readonly loop = (now: number): void => {
    if (!this.running) return;
    const e = this.engine;
    if (!e || this.mode === 'load') {
      this.running = false;
      return;
    }
    requestAnimationFrame(this.loop);
    if (this.working && this.black >= 1) {
      this.last = now;
      return;
    }
    const gap = now - this.last;
    this.last = now;
    if (this.mode === 'pause' && !this.working && this.black <= 0 && this.frames > 2) {
      this.audio.update(gap / 1000, 0);
      if (this.size === this.want()) return;
    }
    const t0 = performance.now();
    this.fit();
    const dt = Math.min(0.1, Math.max(0.001, gap / 1000));
    this.timer.begin();
    this.advance(dt);
    this.timer.end();
    this.frames = this.mode === 'pause' ? this.frames + 1 : 0;
    const cpu = performance.now() - t0;
    if (this.governor.update(gap, cpu, this.timer.ms)) this.size = '';
    e.fx.scale = this.governor.fx * (e.sim.backlog > 2 ? 0.6 : 1);
    this.stats(now, gap, cpu);
    if (this.black > 0 && !this.working) this.black = Math.max(0, this.black - dt * 1.8);
    this.fadeEl.style.opacity = String(Math.max(this.black, this.mode === 'title' ? this.tour.fade : 0));
  };
  private want(): string {
    return `${innerWidth}x${innerHeight}x${devicePixelRatio}x${this.governor.scale.toFixed(4)}`;
  }
  private fit(): void {
    const w = this.want();
    if (w === this.size) return;
    this.size = w;
    const e = this.engine!,
      [ow, oh] = output(e.preset, innerWidth, innerHeight);
    e.resize(ow, oh, this.governor.scale);
  }

  private advance(dt: number): void {
    const e = this.engine!,
      { input, rig } = { input: this.input, rig: this.engine!.rig };
    if (this.mode === 'title' || this.mode === 'pause') {
      if (this.mode === 'title' && this.tour.update(rig.cam, dt, 50)) e.pipe.reset();
      e.frame(dt, this.mode === 'title' ? 1 : 0, IDLE_FRAME);
      this.audio.update(dt, 1);
      return;
    }
    input.poll();
    const [lx, ly] = input.look(dt),
      sens = (this.settings.sensitivity * rig.cam.fov) / this.settings.fov,
      dx = lx * sens,
      dy = ly * sens * (this.settings.invertY ? -1 : 1);
    rig.turn(dx, dy);
    const mv = input.move(),
      P = e.sim.player;
    if (this.mode === 'photo') {
      this.fly3(dt, mv, input.sprint);
      e.frame(dt, 0, IDLE_FRAME);
      this.audio.update(dt, 0);
      this.hud.update(dt, e.arms.arsenal, P, e.arms.shots.charges, 0);
      input.flush();
      return;
    }
    this.pace += ((this.slow ? SLOW : 1) - this.pace) * Math.min(1, dt * 7);
    if (Math.abs(this.pace - 1) < 0.004 && !this.slow) this.pace = 1;
    const sp = Math.hypot(P[3]!, P[5]!),
      f = this.frameInput;
    f.move = {
      x: mv.x,
      z: mv.z,
      yaw: rig.yaw,
      pitch: rig.pitch,
      jump: input.jump,
      crouch: input.crouch && !this.fly,
      sprint: input.sprint,
      fly: this.fly,
      up: mv.up,
    };
    f.controls =
      P[10]! > 0
        ? IDLE
        : {
            fire: input.fire,
            firePressed: input.firePressed,
            aim: input.aim,
            aimPressed: input.aimPressed,
            reload: input.pressed.has('reload'),
          };
    f.motion = {
      speed: sp,
      vy: P[4]!,
      grounded: P[7]! > 0.5,
      crouch: P[11]!,
      sprint: input.sprint && mv.z < 0,
      dyaw: dx,
      dpitch: -dy,
      side: mv.x,
    };
    e.arms.arsenal.lowered = P[10]! > 0 || P[9]! > 2.5;
    e.frame(dt, this.pace, f);
    this.crosshair +=
      (Math.min(1, sp / 7 + (P[7]! > 0.5 ? 0 : 0.5) + rig.jolt * 1.5) - this.crosshair) * Math.min(1, dt * 12);
    this.hud.update(dt, e.arms.arsenal, P, e.arms.shots.charges, this.crosshair);
    this.audio.update(dt, this.pace);
    input.flush();
  }
  private readonly frameInput: FrameInput = { ...IDLE_FRAME, move: STILL, hidden: false, free: false };
  private fly3(dt: number, m: { x: number; z: number; up: number }, fast: boolean): void {
    const { cam, yaw, pitch } = this.engine!.rig,
      s = (fast ? 14 : 4) * dt,
      c = Math.cos(pitch);
    cam.position.x += (m.x * Math.cos(yaw) + m.z * Math.sin(yaw) * c) * s;
    cam.position.y += (m.up - m.z * Math.sin(pitch)) * s;
    cam.position.z += (-m.x * Math.sin(yaw) + m.z * Math.cos(yaw) * c) * s;
    cam.rotation.set(pitch, yaw, 0);
    cam.fov += (this.photoFov - cam.fov) * Math.min(1, dt * 10);
  }

  private stats(now: number, gap: number, cpu: number): void {
    if (!this.settings.stats || this.mode !== 'play') {
      this.hud.stats(null);
      return;
    }
    this.graph.push(gap);
    if (this.graph.length > 120) this.graph.shift();
    if (now - this.statsAt < 250) return;
    this.statsAt = now;
    const e = this.engine!,
      g = this.governor,
      m = e.sim.last,
      sorted = [...this.graph].sort((a, b) => a - b),
      r = e.g.renderer.info.render,
      avg = sorted.reduce((a, b) => a + b, 0) / sorted.length;
    this.hud.stats(
      [
        `${(1000 / avg).toFixed(0)} fps   ${avg.toFixed(1)} ms, slowest 1% ${sorted[Math.floor(sorted.length * 0.99)]?.toFixed(1)} ms`,
        `main ${cpu.toFixed(1)} ms   gpu ${this.timer.ms === null ? 'not measured' : `${this.timer.ms.toFixed(1)} ms`}   physics ${m?.ms.toFixed(1)} ms`,
        `${e.pipe.width}x${e.pipe.height} to ${e.g.renderer.domElement.width}x${e.g.renderer.domElement.height}   effects ${(g.fx * 100).toFixed(0)}%`,
        `${r.calls} draws   ${(r.triangles / 1e6).toFixed(2)} M triangles`,
        `${m?.active} moving of ${m?.total} bodies   ${e.lights.visible} lights   ${this.audio.info.voices} voices`,
      ].join('\n'),
    );
  }
}
/** Readable part of a WebGL renderer string. */
function short(n: string): string {
  const m = /ANGLE \([^,]*, (?:ANGLE Metal Renderer: )?([^,(]*)/.exec(n);
  return (m?.[1] ?? n).trim().slice(0, 40);
}
