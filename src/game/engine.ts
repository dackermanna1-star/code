import * as THREE from 'three';
import { Air } from '../fx/air';
import { loadBooks } from '../fx/books';
import { Effects } from '../fx/effects';
import { castleLamps } from '../gi/scene';
import { ClothRenderer } from '../render/cloth';
import { glassTexture } from '../render/designs';
import { ElementRenderer } from '../render/elements';
import { noiseVolume } from '../render/noise';
import { Sight } from '../render/sight';
import { createGfx, dataTexture, U, type Gfx, type UniformMap } from '../render/gfx';
import { Gi } from '../render/gi';
import { Grass } from '../render/grass';
import { LightGrid } from '../render/lights';
import { Pipeline } from '../render/pipeline';
import { Sky } from '../render/sky';
import { SunShadows } from '../render/sun';
import { Terrain } from '../render/terrain';
import { loadMaterials } from '../render/textures';
import { TIMES, type TimeOfDay } from '../shared/atmosphere';
import { Flag } from '../shared/elements';
import { MATERIALS } from '../shared/materials';
import { clamp, damp, smoothstep, type Vec3 } from '../shared/vec';
import type { MoveInput, SimEvent, StepMsg } from '../sim/protocol';
import type { Controls, Motion } from '../weapons/arsenal';
import { Armoury, type CueSink } from '../weapons/armoury';
import { buildCastle } from '../world/castle';
import type { WorldDef } from '../world/types';
import { CameraRig } from './camera';
import { Lamps } from './lamps';
import type { Preset } from './settings';
import { SimClient } from './simclient';
import { Soot } from './soot';

export const SEED = 1291;
export type Progress = (share: number, what: string) => void;
/** What the player has done to the castle. */
export interface Tally {
  stones: number;
  total: number;
  mass: number;
  burnt: number;
  booms: number;
}

export const STILL: MoveInput = {
  x: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  jump: false,
  crouch: false,
  sprint: false,
  fly: false,
  up: 0,
};
export const IDLE: Controls = { fire: false, firePressed: false, aim: false, aimPressed: false, reload: false };
const REST: Motion = { speed: 0, vy: 0, grounded: true, crouch: 0, sprint: false, dyaw: 0, dpitch: 0, side: 0 };

export interface FrameInput {
  move: MoveInput;
  controls: Controls;
  motion: Motion;
  /** Draw without weapon and hands. */
  hidden: boolean;
  /** Camera placed by someone else: photo mode and the title sequence. */
  free: boolean;
}
export const IDLE_FRAME: FrameInput = { move: STILL, controls: IDLE, motion: REST, hidden: true, free: true };

/** The world and everything that simulates, lights, draws and sounds it. Knows nothing about menus. */
/** Colour of the glare of blasts that are not fire. */
const TINT: Partial<Record<string, Vec3>> = {
  purple: [0.75, 0.45, 1],
  beam: [0.5, 0.82, 1],
  blue: [0.4, 0.65, 1],
  red: [1, 0.42, 0.32],
};

export class Engine {
  readonly tally: Tally = { stones: 0, total: 1, mass: 0, burnt: 0, booms: 0 };
  time: TimeOfDay = TIMES[0]!;
  private busy: Promise<unknown> = Promise.resolve();
  private wounded = false;
  private readonly counted: Uint8Array;
  /** Stunned by a near blast, and pain of the last injury; both 0..1 and fading. */
  private daze = 0;
  private pain = 0;
  private glare = 0;
  private readonly glow = new THREE.Vector3(1, 0.9, 0.72);

  private constructor(
    readonly g: Gfx,
    readonly preset: Preset,
    readonly world: WorldDef,
    readonly el: ElementRenderer,
    readonly sun: SunShadows,
    readonly lights: LightGrid,
    readonly gi: Gi,
    readonly sky: Sky,
    readonly shared: UniformMap,
    readonly soot: Soot,
    readonly sim: SimClient,
    readonly lamps: Lamps,
    readonly air: Air,
    readonly vision: Sight,
    readonly terrain: Terrain,
    readonly pipe: Pipeline,
    readonly cloth: ClothRenderer,
    readonly fx: Effects,
    readonly rig: CameraRig,
    readonly arms: Armoury,
    private readonly base: string,
  ) {
    this.counted = new Uint8Array(world.store.cap);
    this.count();
    sim.beforeLoss = (ids) => {
      this.tallyUp(ids);
      vision.open(world.store, ids);
      air.lose(ids);
    };
    sim.listeners.push(lamps, fx, arms, arms.shots, { step: (m) => this.step(m), event: (e) => this.event(e) });
  }

  static async create(
    canvas: HTMLCanvasElement,
    base: string,
    preset: Preset,
    time: TimeOfDay,
    sound: CueSink,
    progress: Progress,
  ): Promise<Engine> {
    const g = createGfx(canvas);
    g.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    const file = async (name: string): Promise<ArrayBuffer> => {
        const r = await fetch(base + name);
        if (!r.ok) throw new Error(`${name}: ${r.status}`);
        return r.arrayBuffer();
      },
      breathe = (): Promise<void> => new Promise((ok) => setTimeout(ok));
    progress(0.02, 'Quarrying stone');
    const gi = new Gi(preset.giWorkers, SEED),
      { hero, detail, aniso } = preset.textures,
      books = loadBooks(g.renderer, base, hero >= 1024 ? 1024 : 512);
    const [mats, props, structure, hands] = await Promise.all([
      loadMaterials(g, base, { heroSize: hero, detailSize: detail, aniso }, (f) =>
        progress(0.02 + f * 0.36, 'Quarrying stone'),
      ),
      file('props.bin'),
      file('structure.bin'),
      file('hands.bin'),
    ]);
    progress(0.4, 'Raising walls');
    await breathe();
    const world = buildCastle(SEED),
      soot = new Soot(),
      sky = new Sky(),
      shared: UniformMap = {
        ...gi.uniforms,
        ...sky.uniforms,
        uNoise: { value: noiseVolume() },
        uSoot: { value: soot.texture },
        uGlass: { value: glassTexture() },
        uSmoke: { value: dataTexture(new Uint8Array(4), 1, 1, 'rgba8') },
        uSmokeOn: { value: 0 },
        uFog: { value: new THREE.Vector4(time.fog, 0.12, 0.0065, 0.72) },
        uFogTint: { value: new THREE.Vector3(...time.fogTint) },
      };
    await breathe();
    const el = new ElementRenderer(world.store, mats, props, shared);
    el.lodDist = preset.lod;
    progress(0.5, 'Lighting the torches');
    const sun = new SunShadows(g, preset.shadows),
      lights = new LightGrid();
    await Promise.all([sky.load(time, base), gi.ready]);
    const start = castleLamps(world, time.torch),
      sim = new SimClient(world.store, el),
      lamps = new Lamps(world.lights, lights, gi, sim, start);
    await gi.light(sky.atm, `${base}gi/${time.id}.bin`, start);
    progress(0.6, 'Lighting the torches');
    await lamps.warm();
    progress(0.68, 'Setting the keystones');
    await sim.init(SEED, props.slice(0), structure, preset.sim);
    progress(0.82, 'Weaving tapestries');
    const air = new Air(world.store);
    await breathe();
    const terrain = new Terrain(el.uniforms, el.shadowVP, (x, y, z) => air.outdoors(x, y, z));
    const others = new THREE.Scene(),
      sight = new Sight(air.vox, world.holes);
    others.add(terrain.shadow);
    const pipe = new Pipeline(g, el, sun, sight, lights, shared, { ...preset.pipe, ...bounds(preset) });
    pipe.gExtra.add(terrain.main);
    const cloth = new ClothRenderer(world.cloths, sim.layout, el.uniforms, el.shadowVP);
    cloth.step(sim.last!.cloth);
    cloth.snap();
    pipe.gExtra.add(cloth.main);
    others.add(cloth.shadow);
    sun.others = { scene: others, strip: (a, b) => terrain.strip(a, b), stirred: () => cloth.stirred() };
    pipe.gExtra.add(
      new Grass({ ...el.uniforms, ...pipe.shared }, terrain.heightMap, terrain.maskMap, preset.grass, 0.2).mesh,
    );
    progress(0.88, 'Filling the powder kegs');
    const fx = new Effects(g.renderer, pipe, await books, air, lamps, soot, terrain, sim, preset.fx),
      rig = new CameraRig(16 / 9),
      arms = new Armoury(pipe, el.uniforms, hands, sim, fx, lamps, rig, sound),
      e = new Engine(
        g,
        preset,
        world,
        el,
        sun,
        lights,
        gi,
        sky,
        shared,
        soot,
        sim,
        lamps,
        air,
        sight,
        terrain,
        pipe,
        cloth,
        fx,
        rig,
        arms,
        base,
      );
    e.mood(time);
    rig.yaw = world.spawn.yaw;
    rig.reset(sim.player);
    return e;
  }

  // ---------------------------------------------------------------- events
  private step(m: StepMsg): void {
    this.cloth.step(m.cloth);
    const { lost, lostAt } = m;
    if (lost && lostAt) {
      this.wounded = true;
      this.sun.farDirty = true;
      for (let k = 0; k < lostAt.length; k += 4)
        this.gi.damage(k ? [] : lost, null, [lostAt[k]!, lostAt[k + 1]!, lostAt[k + 2]!], lostAt[k + 3]!);
    }
  }
  private event(e: SimEvent): void {
    const c = this.rig.cam.position;
    if (e.k === 'boom') {
      const d = Math.hypot(e.pos[0] - c.x, e.pos[1] - c.y, e.pos[2] - c.z),
        k = clamp((5.6 - d / Math.cbrt(e.kg)) / 4.6, 0, 1),
        walls = this.air.vox.thickness(c.x, c.y, c.z, ...e.pos);
      this.tally.booms++;
      this.rig.blast(e.kg, d);
      this.daze = Math.max(this.daze, k / (1 + walls * 2.5));
      if (walls < 0.4) {
        this.glare = Math.max(this.glare, k);
        this.glow.fromArray(TINT[e.kind] ?? [1, 0.9, 0.72]);
      }
      if (e.kind === 'purple' || e.kind === 'beam') this.sun.farDirty = true;
    } else if (e.k === 'hurt') this.pain = Math.min(1, this.pain + e.amount / 45);
    else if (e.k === 'collapse') {
      const d = Math.hypot(e.pos[0] - c.x, e.pos[1] - c.y, e.pos[2] - c.z);
      this.rig.tremor(Math.min(0.85, Math.cbrt(e.mass / 9000) * 0.75) / (1 + d * 0.045));
    } else if (e.k === 'crater') this.sun.farDirty = true;
    else if (e.k === 'bore') {
      const d = Math.hypot(e.pos[0] - c.x, e.pos[1] - c.y, e.pos[2] - c.z);
      this.rig.tremor((e.hot ? 0.24 : 0.42) / (1 + d * 0.05));
    }
  }
  /** Stones of the castle, and how many have come down. */
  private count(): void {
    const s = this.world.store;
    let n = 0;
    for (let i = 0; i < s.n; i++) if (s.body[i] === 0 && !s.group[i]) n++;
    Object.assign(this.tally, { stones: 0, total: n, mass: 0, burnt: 0, booms: 0 });
    this.counted.fill(0);
  }
  private tallyUp(ids: Int32Array): void {
    const s = this.world.store,
      t = this.tally;
    for (const i of ids) {
      if (s.body[i] !== 0 || this.counted[i] || s.group[i] || s.flags[i]! & Flag.Pane) continue;
      this.counted[i] = 1;
      t.stones++;
      t.mass += s.boxVolume(i) * MATERIALS[s.mat[i]!]!.density;
    }
  }

  // ---------------------------------------------------------------- frame
  /** Fit the picture to the window. `scale`: internal resolution relative to the output. */
  resize(w: number, h: number, scale: number): void {
    this.pipe.setSize(w, h, scale);
    this.rig.cam.aspect = w / h;
  }

  /** Advance by `dt` seconds of real time at `pace` (1 = real time, 0 = frozen) and draw. */
  frame(dt: number, tempo: number, f: FrameInput): void {
    const pace = tempo * this.arms.breath(dt),
      sdt = dt * pace,
      { sim, rig, arms, lamps, fx, gi, pipe } = this;
    U.uTime.value += sdt;
    if (pace > 0) sim.update(dt, pace, f.move);
    if (!f.free) rig.update(dt, sdt, sim.player, arms.arsenal.view, f.move.sprint && f.motion.speed > 4);
    rig.cam.updateMatrixWorld();
    arms.update(dt, sdt, f.controls, f.motion, sim.player.subarray(3, 6), f.hidden, this.dark);
    this.senses(sdt);
    lamps.update(sdt, dt);
    fx.update(sdt, dt);
    gi.update(performance.now(), rig.cam.position);
    pipe.shutter = this.blur ? 0.5 : 0;
    pipe.render(rig.cam, dt);
    arms.drawn();
  }
  /** Eyes after a blast, and the view of someone who is badly hurt. */
  private senses(dt: number): void {
    const { lens, flash } = this.pipe,
      p = this.sim.player,
      dead = p[10]! > 0,
      loss = clamp(1 - p[8]! / 100, 0, 1);
    this.daze *= Math.exp(-dt / 1.1);
    this.pain *= Math.exp(-dt / 0.7);
    this.glare *= Math.exp(-dt / 0.055);
    lens.y = 0.9 * smoothstep(0.02, 0.9, this.daze);
    lens.z += (clamp(0.65 * loss ** 1.5 + 0.5 * this.pain + (dead ? 0.6 : 0), 0, 1) - lens.z) * damp(9, dt);
    lens.x = 0.42 + 0.35 * lens.z;
    flash.copy(this.glow).multiplyScalar(this.glare * 1.6);
  }
  blur = true;
  /** 0 in daylight, 1 when sights need illumination. */
  get dark(): number {
    return this.time.id === 'night' ? 1 : this.time.id === 'dusk' ? 0.6 : 0;
  }

  // ---------------------------------------------------------------- world changes
  private mood(t: TimeOfDay): void {
    this.time = t;
    (this.shared.uFog!.value as THREE.Vector4).x = t.fog;
    (this.shared.uFogTint!.value as THREE.Vector3).set(...t.fogTint);
    this.sun.farDirty = true;
    this.pipe.reset();
  }
  /** One change of light or rebuild at a time. */
  private queue<T>(f: () => Promise<T>): Promise<T> {
    const p = this.busy.then(f, f);
    this.busy = p;
    return p;
  }
  setTime(t: TimeOfDay): Promise<void> {
    return this.queue(async () => {
      await this.sky.load(t, this.base);
      const lamps = this.lamps.retune(t.torch);
      this.mood(t);
      await this.gi.light(this.sky.atm, `${this.base}gi/${t.id}.bin`, lamps, !this.wounded);
      this.pipe.reset();
    });
  }
  /** Put the castle back together. */
  rebuild(): Promise<void> {
    return this.queue(async () => {
      this.wounded = false;
      this.daze = this.pain = this.glare = 0;
      const fresh = buildCastle(SEED).store,
        { world, el, air, terrain, lamps, fx, arms, gi, sim, cloth, sky, time, rig } = this;
      world.store.copy(fresh);
      this.count();
      fx.clear();
      arms.reset();
      const start = castleLamps(world, time.torch);
      lamps.reset(start);
      air.rebuild();
      this.vision.rebuild(air.vox);
      terrain.reset();
      el.reset();
      gi.reset(SEED);
      await Promise.all([
        sim.reset(),
        gi.light(sky.atm, `${this.base}gi/${time.id}.bin`, start).then(() => lamps.warm()),
      ]);
      cloth.snap();
      fx.clear();
      this.sun.farDirty = true;
      rig.yaw = world.spawn.yaw;
      rig.pitch = 0;
      rig.reset(sim.player);
      this.pipe.reset();
    });
  }

  /** Draw every kind of object once so that no shader is built in the middle of a fight. */
  warmUp(): void {
    const { rig, fx, el } = this,
      c = rig.cam,
      p: [number, number, number] = [0, 3, 6],
      undo = el.rehearse();
    c.position.set(0, 2.2, 14);
    c.lookAt(...p);
    c.updateMatrixWorld();
    fx.event({ k: 'boom', pos: p, kg: 3, kind: 'shell', normal: [0, 1, 0], mat: 0, confined: 0, ground: true });
    fx.launch('rocket', [0.4, 2, 12], [0.4, 2, 13], [0, 0, -1]);
    fx.hollow.merge([0, 2.2, 13]);
    fx.hollow.nova([0, 3, 4], 46);
    fx.gates.on = true;
    for (let i = 0; i < 3; i++) {
      fx.hollow.hold([{ tone: 0, p: [0, 2.2, 13], r: 0.1, power: 1 }], 0);
      fx.hollow.fly([{ id: 1, p: [0, 3, 9 - i], r: 1, age: 1 }]);
      const light = { id: 2, kind: 0, p: [0, 3, 7] as Vec3, d: [0, 0, -1] as Vec3, r: 1, age: 1, extra: 0 };
      fx.kame.draw([light], [0, 2.4, 13]);
      fx.limitless.draw([light], [light]);
      fx.gates.update(0.1, { eye: [0, 2.2, 14], dir: [0, 0, -1] });
      this.frame(1 / 60, 0.001, IDLE_FRAME);
    }
    undo();
    fx.clear();
    this.soot.clear();
    this.lamps.quiet();
    this.pipe.reset();
  }
  dispose(): void {
    this.sim.dispose();
    this.gi.dispose();
    this.pipe.dispose();
    const r = this.g.renderer;
    r.dispose();
    r.forceContextLoss();
  }
}

/** Largest internal picture a preset can ask for on this screen. */
export function bounds(p: Preset): { maxW: number; maxH: number } {
  const [w, h] = output(p, screen.width || innerWidth, screen.height || innerHeight),
    [a, b] = output(p, innerWidth, innerHeight);
  return {
    maxW: Math.max(256, Math.ceil(Math.max(w, a) * p.maxScale)),
    maxH: Math.max(160, Math.ceil(Math.max(h, b) * p.maxScale)),
  };
}
/** Output resolution for a window of this many CSS pixels. */
export function output(p: Preset, w: number, h: number): [number, number] {
  const d = Math.min(devicePixelRatio || 1, p.maxHeight / Math.max(1, h));
  return [Math.max(2, Math.round((w * d) / 2) * 2), Math.max(2, Math.round((h * d) / 2) * 2)];
}
