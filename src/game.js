// The game object: owns every system, the main loop, and starting, saving and ending a run.
import * as THREE from 'three';
import * as A from './core/assets.js';
import { clamp, damp, lerp, rng, RNG } from './core/math.js';
import { Audio } from './core/audio.js';
import { Input } from './core/input.js';
import { U } from './render/materials.js';
import { Pipeline, EnvProbes } from './render/pipeline.js';
import { Decals, Particles, Glass, Motes, PointLights } from './render/effects.js';
import { DynKit } from './render/dynmesh.js';
import { Fx } from './render/fx.js';
import { noiseTexture } from './render/noise.js';
import { Quality } from './render/quality.js';
import { LevelView } from './world/level.js';
import { World } from './world/collide.js';
import { Nav } from './world/nav.js';
import { Physics } from './world/physics.js';
import { Doors } from './world/doors.js';
import { ClipLib, MotionDB } from './anim/clips.js';
import { CharLib } from './chars/charmesh.js';
import { Player } from './chars/player.js';
import { ShoulderCam } from './chars/camera.js';
import { Combat } from './combat/combat.js';
import { Throwing } from './combat/throw.js';
import { Zombies } from './systems/horde.js';
import { Inventory } from './systems/inventory.js';
import { Interact } from './systems/interact.js';
import { Director, DIFFS } from './systems/director.js';
import { Hud } from './ui/hud.js';
import { Menus } from './ui/menus.js';

const CAST = ['player', 'survivor', 'z_tee', 'z_red', 'z_argyle', 'z_pink', 'z_f5', 'z_f8', 'z_suit', 'z_guard', 'z_soldier', 'z_scrubs', 'z_fire'];
const SAVE = 'motd.save.1',
  OPTIONS = 'motd.options.1';
const DEFAULTS = { quality: 'auto', diff: 'hard', sens: 1, fov: 62, bright: 1, vol: 0.9, shake: 1, invert: false, subs: true, fps: false };
const SUN = [2.2, 1.95, 1.6];
const store = {
  get(k) {
    try {
      return JSON.parse(localStorage.getItem(k));
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {
      /* private window: play on without saving */
    }
  },
};
const everywhere = { intersectsBox: () => true, planes: Array.from({ length: 6 }, () => ({ normal: { x: 0, y: 0, z: 0 }, constant: 1e9 })) };

export class Game {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.mode = 'load';
    this.time = 0;
    this.frame = 0;
    this.flags = {};
    this.throwSel = 'bottle';
    this.stats = {};
    this.playerVis = 0.5;
    this.manual = false;
    this.options = { ...DEFAULTS, ...store.get(OPTIONS) };
    this.diff = DIFFS[this.options.diff] || DIFFS.hard;
    this.input = new Input(canvas);
    this.audio = new Audio();
    this.cam = new ShoulderCam();
    this.hud = new Hud(this, ui);
    this.menus = new Menus(this, ui);
    this.inv = new Inventory(this);
  }

  // ── loading ──
  async load() {
    this.menus.open('load');
    let done = 0;
    const total = 13 + 4,
      bar = () => {
        const b = A.stats.size ? A.stats.got / A.stats.size : 1;
        this.menus.progress(A.stats.size ? b * 0.72 + (0.28 * done) / (total + 6) : done / (total + 6));
      },
      tick = p =>
        p.then(v => {
          done++;
          bar();
          return v;
        });
    A.stats.onprogress = bar;
    const r = (this.r = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: this.manual,
    }));
    r.autoClear = false;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.setPixelRatio(1);
    r.info.autoReset = false;
    r.debug.checkShaderErrors = this.manual;
    this.scene = new THREE.Scene();
    this.trans = new THREE.Scene();
    this.shadow = new THREE.Scene();
    this.dynShadow = new THREE.Scene();
    for (const s of [this.scene, this.trans, this.shadow, this.dynShadow]) s.matrixWorldAutoUpdate = false;
    await A.initAssets();
    A.initTextures(r);
    this.pl = new Pipeline(r);
    U.tNoise.value = noiseTexture();
    this.view = new LevelView(r, this.scene, this.shadow);
    this.charLib = new CharLib();
    this.clips = new ClipLib();
    this.physics = new Physics();
    const [atlas, blood] = await Promise.all([
      A.tex('atlas/decals', { clamp: 1 }),
      A.tex('atlas/blood', { clamp: 1 }),
      tick(this.view.load()),
      tick(this.clips.load()),
      tick(this.audio.load().catch(e => console.warn('No sound:', e.message))),
      tick(this.physics.init()),
      ...CAST.map(id => tick(this.charLib.load([id]))),
    ]);
    await Promise.all(this.view.texJobs);
    done = total + 2;
    bar();

    // simulation
    const L = this.view.L;
    this.world = new World(this.view);
    this.nav = new Nav(this.view);
    this.physics.buildStatic(this.world, L.ramps);
    this.dyn = new DynKit(this.view, this.scene, this.dynShadow);
    const G = this.clips.groups;
    this.db = {
      player: new MotionDB(this.clips, G.player),
      crouch: new MotionDB(this.clips, G.crouch),
      crawl: new MotionDB(this.clips, [this.clips.by.crawl]),
    };
    for (const k of ['shambler', 'drunk', 'dragger', 'runner']) {
      this.db[k] = new MotionDB(this.clips, G[k]);
      await breathe();
    }
    // presentation
    this.decals = new Decals(this.trans, atlas, blood, this.view, this.world);
    this.decals.loadLevel(L.decals);
    this.decals.marks.freezeBase();
    this.decals.blood.freezeBase();
    this.particles = new Particles(this.trans, this.view);
    this.glass = new Glass(this.trans, this.view, this.world);
    this.motes = new Motes(this.trans, this.view);
    this.lights = new PointLights();
    this.fx = new Fx(this);
    this.glass.onBreak = (p, cols) => {
      for (const c of cols) if (!p.rail) this.physics.removeCollider(c);
      this.audio.play('glass', { x: p.x, y: p.y + p.h / 2, z: p.z, vol: 1, ref: 2.6 });
      this.audio.play('glassbits', { x: p.x, y: p.y, z: p.z, vol: 0.7, delay: 0.35 });
      this.noise(p.x, p.y, p.z, 24, 'glass', this.player);
    };
    // rules
    this.combat = new Combat(this);
    this.throwing = new Throwing(this);
    this.zombies = new Zombies(this);
    this.doors = new Doors(this);
    this.interact = new Interact(this);
    this.director = new Director(this);
    const s = L.pois.start;
    this.player = new Player(this, { x: s.x, y: s.y, z: s.z, yaw: s.yaw });
    this.buildMarsh();
    this.buildFixtures(L.dyn);
    await Promise.all(this.dyn.jobs);
    this.env = new EnvProbes(r, this.view.rooms.length);
    this.quality = new Quality(this);
    this.applyOptions();
    this.setLight(this.director.sky(), true);
    done = total + 4;
    bar();
    await breathe();
    this.resize();
    addEventListener('resize', () => this.resize());
    this.input.onunlock = () => {
      if (this.mode === 'play') this.menus.open('pause');
    };
    this.input.onblur = () => {
      if (this.mode === 'play' && !this.manual) this.menus.open('pause');
    };
    const cam = this.cam.cam;
    await this.pl.warm(
      [
        [this.scene, cam, this.pl.main],
        [this.trans, cam, this.pl.main],
        [this.shadow, this.pl.sunCam, this.pl.sunRT],
        [this.dynShadow, this.pl.sunCam, this.pl.sunDynRT],
      ],
      k => {
        done = total + 4 + k;
        bar();
      },
    );
    await this.captureProbes();
    A.stats.onprogress = null;
    A.freePacks();
    this.toTitle();
    await breathe();
    this.firstFrame();
  }
  // One unseen frame with the torch on, so the graphics driver has prepared everything before the player looks.
  firstFrame() {
    const p = this.player,
      t = this.title,
      w = p.lampW,
      at = p.lampPos,
      dir = p.lampDir;
    this.titleCam(0);
    this.title = null;
    p.lampW = 1;
    p.lampPos = [-6, 6.5, 8];
    p.lampDir = [0.6, -0.2, -0.77];
    this.present(1 / 60);
    this.title = t;
    p.lampW = w;
    p.lampPos = at;
    p.lampDir = dir;
    this.pl.fx.fade = 0;
    this.pl.reset = true;
  }
  async captureProbes() {
    const R = this.view.rooms;
    for (let i = 0; i < R.length; i++) {
      const p = this.view.envPos(R[i], i);
      this.view.cull({ x: p[0], y: p[1], z: p[2] }, everywhere, { lodK: 0.3 });
      this.env.capture(i, p, this.scene, this.pl, i === R.length - 1);
      if (i % 4 === 3) await breathe();
    }
    U.uEnvOn.value = 1;
    this.envPower = this.view.gain.power;
    this.envSky = this.view.gain.sky;
  }
  buildFixtures(list) {
    for (const d of list) {
      if (d.t === 'fire') this.fx.addFire(d.x, d.y, d.z, 9);
      else if (d.t === 'flick') {
        const s = rng.next() * 50;
        this.lights.add({
          x: d.x,
          y: d.y,
          z: d.z,
          r: d.r,
          c: d.c.map(v => v * d.k * 2),
          flick: t => {
            const n = Math.sin(t * 2.1 + s) + Math.sin(t * 5.3 + s * 2) + Math.sin(t * 23 + s);
            return n > 0.35 ? 1 : n > 0.1 ? 0.25 : 0.02;
          },
        });
      } else if (d.t === 'tv')
        this.lights.add({
          x: d.x,
          y: d.y,
          z: d.z,
          r: 6,
          c: [0.5, 0.75, 1.3],
          flick: t => (this.flags.power ? 0.7 + 0.3 * Math.sin(t * 11) * Math.sin(t * 3.7) : 0),
        });
      else
        this.lights.add({
          x: d.x,
          y: d.y + 0.2,
          z: d.z,
          r: d.t === 'candle' ? 4 : 6.5,
          c: d.t === 'candle' ? [1.5, 0.72, 0.22] : [2.6, 1.5, 0.62],
          flick: t => 0.9 + 0.06 * Math.sin(t * 7.3) + 0.04 * Math.sin(t * 13.1),
        });
    }
  }
  buildMarsh() {
    const p = this.view.L.pois.trader;
    this.marsh = new Npc(this, 'survivor', { x: p.x, y: p.y, z: p.z, yaw: p.yaw });
  }

  // ── options and display ──
  applyOptions() {
    const o = this.options;
    store.set(OPTIONS, o);
    this.diff = DIFFS[o.diff] || DIFFS.hard;
    this.input.sens = o.sens;
    this.input.invert = o.invert;
    this.cam.baseFov = o.fov * 0.86;
    this.cam.shakeK = o.shake;
    this.audio.setMaster(o.vol);
    if (this.pl) this.pl.opt.exposure = o.bright;
    this.quality?.set(o.quality);
    this.hud.subs.style.display = o.subs ? '' : 'none';
  }
  resize() {
    const w = innerWidth,
      h = innerHeight;
    if (!w || !h || !this.quality) return;
    const s = this.quality.scale,
      W = Math.round(w * s),
      H = Math.round(h * s);
    this.r.setSize(W, H, false);
    this.pl.resize(W, H);
    this.cam.cam.aspect = w / h;
  }
  // s: {gain, skyCol, sunCol, direct}. Work is spread over a few frames so a change of light never costs a hitch.
  setLight(s, now) {
    const v = this.view;
    Object.assign(v.gain, s.gain);
    v.skyCol = s.skyCol;
    v.sunCol = s.sunCol;
    this.sunK = s.direct;
    U.uSunCol.value.set(...SUN.map((c, i) => c * s.sunCol[i] * s.direct));
    U.uSunDir.value.set(-0.32, 0.8, 0.5).normalize();
    this.lightJob = 0;
    if (now) {
      v.compositeProbes();
      v.compositeLM(this.pl.quad);
      v.updateEmissive();
      this.lightJob = -1;
    }
  }
  tickLight() {
    if (this.lightJob === undefined || this.lightJob < 0) return;
    const v = this.view;
    if (this.lightJob < 3) v.compositeProbes(this.lightJob);
    else {
      v.compositeLM(this.pl.quad);
      v.updateEmissive();
      this.lightJob = -1;
      return;
    }
    this.lightJob++;
  }
  lightAt(x, y, z) {
    const l = this.view.light,
      [nx, ny, nz] = l.n,
      q = [x, y, z].map((c, i) => clamp(Math.round((c - l.p0[i]) / l.cs[i]), 0, l.n[i] - 1)),
      i = ((q[1] * nz + q[2]) * nx + q[0]) * 4;
    return this.view.sh.reduce((a, t, c) => a + THREE.DataUtils.fromHalfFloat(t.image.data[i]) * [0.21, 0.72, 0.07][c], 0);
  }

  // ── runs ──
  peekSave() {
    return store.get(SAVE);
  }
  toTitle() {
    this.mode = 'title';
    this.reset(null);
    this.title = { t: 0 };
    this.input.enabled = false;
    this.director.populate();
    this.hud.show(false);
    this.menus.back = [];
    this.menus.cur = null;
    this.menus.open('title');
    this.mode = 'title';
    this.pl.fx.fade = 0;
    this.pl.reset = true;
  }
  reset(save) {
    this.zombies.clear();
    this.throwing.clear();
    this.fx.clear();
    this.decals.clear();
    this.glass.reset(this.physics);
    this.doors.reset();
    this.interact.reset();
    this.flags = {};
    this.stats = { shots: 0, hits: 0, heads: 0, melee: 0, stealth: 0, looted: 0, nights: 0 };
    this.zombies.kills = 0;
    this.inv.reset();
    this.throwSel = 'bottle';
    const c = this.director.cache;
    if (c) {
      c.m.dispose();
      if (c.light) this.lights.remove(c.light);
    }
    this.director = new Director(this);
    this.hud.reset();
    const s = this.view.L.pois.start;
    this.player.respawn(s);
    this.cam.yaw = s.yaw;
    this.cam.pitch = -0.05;
    this.cam.py = undefined;
    Object.assign(this.pl.fx, { hurt: 0, low: 0, focus: 0, desat: 0 });
    if (save) {
      this.flags = structuredClone(save.flags);
      this.stats = { ...save.stats };
      this.zombies.kills = save.kills || 0;
    } else this.flags.seen = {};
  }
  start(save, diff) {
    this.audio.start(this.world, this.view);
    if (diff) this.options.diff = diff;
    else if (save?.diff) this.options.diff = save.diff;
    this.applyOptions();
    this.title = null;
    this.reset(save);
    const i = this.inv,
      p = this.player;
    if (save) {
      i.load(save.inv);
      this.director.load(save.dir);
      this.interact.load(save.world);
      this.doors.load(save.doors);
      p.hp = save.hp;
      this.interact.placeFuses(save.fuses.filter(f => !save.taken.includes(f)));
      this.fuses = save.fuses;
      this.taken = save.taken;
    } else {
      i.items = { pistol: 1, torch: 1, ammo: 12, bandage: 1 };
      i.mag = 8;
      i.chits = 6;
      const pick = new RNG(Date.now() & 0x7fffffff),
        F = [...this.view.L.pois.fuses.keys()];
      this.fuses = [];
      while (this.fuses.length < 5) this.fuses.push(F.splice(pick.int(F.length), 1)[0]);
      this.taken = [];
      this.interact.placeFuses(this.fuses);
    }
    this.director.populate();
    this.setLight(this.director.sky(), true);
    this.pl.sunDirty = true;
    this.pl.reset = true;
    this.menus.shut();
    this.mode = 'play';
    this.fadeTo = 1;
    this.pl.fx.fade = 0;
    this.hud.objective(this.director.obj);
    if (!save) {
      this.hud.banner('Day 1', 'Second Chance Pawn, upper level');
      this.hud.say('Marsh', 'You are awake. Good. Read the note before you touch my shutter.', 2.5, 5);
      this.save();
    }
  }
  save() {
    if (this.mode === 'title' || !this.player || this.player.hp <= 0) return;
    const taken = this.interact.list.filter(o => o.type === 'fuse' && o.taken).map(o => o.id);
    this.taken = [...new Set([...(this.taken || []), ...taken])];
    store.set(SAVE, {
      v: 1,
      diff: this.options.diff,
      hp: Math.max(25, this.player.hp),
      inv: this.inv.save(),
      dir: this.director.save(),
      world: this.interact.save(),
      doors: this.doors.save(),
      flags: this.flags,
      stats: this.stats,
      kills: this.zombies.kills,
      fuses: this.fuses,
      taken: this.taken,
    });
  }
  onPlayerDeath(by) {
    const why = by
      ? { runner: 'Run down.', soldier: 'Whoever wore that uniform, they were strong.', fire: 'The Chief found you.', guard: 'Closing time.' }[by.kind] ||
        'They got their hands on you.'
      : 'You bled out on the tile.';
    this.deathT = 3.6;
    this.why = why;
    this.hud.show(false);
    this.audio.sting(1);
  }
  ending() {
    this.fade(() => {
      this.save();
      this.menus.open('end');
    });
  }
  endless() {
    this.flags.truck = false;
    this.flags.called = true;
    this.flags.endless = true;
    this.director.setObj('endless');
    this.menus.shut();
    this.save();
  }
  fade(fn) {
    this.fadeTo = 0;
    this.fadeFn = fn;
  }
  openFront() {
    /* the entrance shutters lift when the truck arrives */ const e = this.view.L.pois.exit;
    for (const c of [
      [-2.2, 2.6],
      [1.8, 2.6],
    ])
      this.lights.add({ x: e.x + c[0], y: 1, z: e.z + c[1], r: 12, c: [14, 13, 11] });
  }

  // ── world queries used across systems ──
  noise(x, y, z, r, kind, src) {
    if (this.mode === 'title') return;
    this.zombies.onNoise(x, y, z, r, kind, src);
    if (src?.isPlayer || kind === 'power') this.director.noise(r);
  }
  fxHurt(d) {
    this.pl.fx.hurt = Math.min(1, this.pl.fx.hurt + 0.25 + d * 0.02);
    this.pl.fx.bloodSeed = rng.next() * 50;
  }
  throwItem(p, cam) {
    this.throwing.throw(p, cam);
  }
  clockText() {
    const h = this.director.hour(),
      H = Math.floor(h) % 24,
      M = Math.floor((h % 1) * 60);
    return `Day ${this.director.day}, ${H % 12 || 12}:${String(M).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`;
  }

  // ── one step of the world ──
  step(dt) {
    const p = this.player,
      inp = this.input,
      cam = this.cam;
    this.time += dt;
    this.frame++;
    inp.poll();
    if (this.mode === 'play') {
      const [lx, ly] = inp.look(dt),
        k = p.aiming ? 0.62 : 1;
      cam.look(lx * k, ly * k);
      if (inp.pressed('menu')) {
        this.menus.open('pause');
        inp.end();
        return;
      }
      if (inp.pressed('bag')) this.menus.open('bag');
      if (inp.pressed('map')) this.menus.open('map');
      if (inp.pressed('slot3')) this.throwing.cycle();
      if (inp.pressed('inspect')) p.inspect();
    }
    this.nav.flow(p.x, p.y, p.z);
    this.updateVisibility(dt);
    p.tickGrab(dt, inp);
    p.update(dt, inp, cam);
    this.doors.update(dt);
    this.interact.update(dt, inp);
    this.zombies.update(dt, this.frustum);
    this.marsh.update(dt);
    this.throwing.update(dt);
    this.physics.step(dt);
    this.physics.updateDebris(dt);
    if (this.mode !== 'title') this.director.update(dt);
    if (this.fed > 0) {
      this.fed -= dt;
      p.stam = Math.min(100, p.stam + dt * 3);
    }
    this.fx.update(dt, this.time);
    this.particles.update(dt, this.world, this.decals);
    this.glass.shards.update(dt);
    if (!this.title)
      cam.update(dt, p, this.world, {
        aim: p.aiming,
        sprint: p.sprinting && p.speed > 3.4,
        low: p.hp <= 0 ? 0.55 : undefined,
        zoom: p.inspectT > 0 ? 0.8 : undefined,
      });
    else this.titleCam(dt);
    if (p.hp <= 0 && this.deathT > 0 && (this.deathT -= dt) <= 0) this.menus.open('dead', this.why);
    if (this.flags.seen && this.mode === 'play') this.flags.seen[this.view.rooms[p.room].id] = 1;
    inp.end();
  }
  updateVisibility(dt) {
    const p = this.player;
    this.visT = (this.visT || 0) - dt;
    if (this.visT <= 0) {
      this.visT = 0.15;
      const l = this.lightAt(p.x, p.y + 1, p.z),
        amb = clamp(Math.pow(Math.max(0, l) * 2.2, 0.5), 0, 1);
      this.ambient = amb;
    }
    const want = clamp(
      (0.1 + 0.62 * (this.ambient || 0.3) + (p.lampW > 0.5 ? 0.28 : 0)) * (p.crouch ? 0.58 : 1) * (p.speed < 0.2 ? 0.78 : p.speed > 3.2 ? 1.2 : 1),
      0.06,
      1,
    );
    this.playerVis += (want - this.playerVis) * damp(0.15, dt);
  }
  titleCam(dt) {
    const T = this.title;
    T.t += dt;
    const a = T.t * 0.035,
      c = this.cam.cam;
    c.position.set(-11.8 + Math.sin(a) * 1.6, 7.1 + Math.sin(a * 0.7) * 0.12, 10.6 - Math.sin(a * 0.8) * 1.1);
    c.up.set(0, 1, 0);
    c.lookAt(1.5 + Math.sin(a * 1.3) * 2, 2.9, -5);
    c.fov = 52;
    c.updateMatrixWorld();
    c.updateProjectionMatrix();
  }

  present(dt) {
    const p = this.player,
      cam = this.cam.cam,
      fx = this.pl.fx;
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    this.frustum.setFromProjectionMatrix(PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    this.view.cull(cam.position, this.frustum);
    fx.hurt = Math.max(0, fx.hurt - dt * 0.8);
    const low = p.hp > 0 ? clamp(1 - p.hp / 38, 0, 1) : 0.85;
    fx.low += (low - fx.low) * damp(0.4, dt);
    const foc = this.mode === 'menu' || this.mode === 'paused' ? 1 : p.aimW * 0.35;
    fx.focus += ((this.title ? 0 : foc) - fx.focus) * damp(0.08, dt);
    const to = this.fadeTo ?? 1;
    fx.fade += clamp(to - fx.fade, -dt * 2.2, dt * 1.1);
    if (to === 0 && fx.fade < 0.01 && this.fadeFn) {
      const f = this.fadeFn;
      this.fadeFn = null;
      this.fadeTo = 1;
      f();
    }
    const L = U.uFlCol.value,
      k = this.title ? 0 : p.lampW;
    U.uFlOn.value = k > 0.02 ? 1 : 0;
    if (k > 0.02 && p.lampPos) {
      U.uFlPos.value.set(...p.lampPos);
      U.uFlDir.value.set(...p.lampDir).normalize();
      const s = 8.2 * k;
      L.set(s, s * 0.94, s * 0.82);
    }
    this.torchBounce(k);
    this.tickLight();
    this.lights.update(dt, cam.position);
    this.dyn.commit();
    this.charLib.live.dirty();
    this.motes.u.uSnowOn.value = 1;
    this.r.info.reset();
    this.pl.render({
      scene: this.scene,
      trans: this.trans,
      shadow: this.shadow,
      dynShadow: this.dynShadow,
      cam,
      time: this.time,
      dt,
      density: this.director.night ? 0.012 : 0.0085,
      sunOn: U.uSunCol.value.x > 0.02,
      sunStatic: fn => {
        this.view.cull({ x: 0, y: 7, z: 0 }, everywhere, { rooms: ALL(this.view) });
        fn();
        this.view.cull(cam.position, this.frustum);
      },
      hidePlayer: h => {
        for (const m of [p.mesh.sh, p.mesh.hsh]) if (m) m.visible = !h;
        for (const w of p.gearMeshes()) w.visible = !h;
      },
    });
    const v = this.view.rooms[this.view.camRoom],
      F = this.cam.f;
    if (!this.title)
      this.audio.update(dt, {
        x: cam.position.x,
        y: cam.position.y,
        z: cam.position.z,
        fx: F[0],
        fy: F[1],
        fz: F[2],
        verb: v.verb,
        tension: this.director.tension,
        danger: this.director.danger,
        power: !!this.flags.power,
        night: this.director.night,
        health: p.hp / 100,
      });
  }
  // The torch lights whatever it hits, and that surface lights the room around it. One soft light stands in for that bounce.
  torchBounce(k) {
    const p = this.player,
      b = (this.bounce ||= this.lights.add({ x: 0, y: -50, z: 0, r: 9, c: [1, 0.93, 0.8], k: 0 }));
    if (!this.lights.list.has(b)) this.lights.list.add(b);
    if (k < 0.02 || !p.lampPos) {
      b.k = 0;
      return;
    }
    const [x, y, z] = p.lampPos,
      [dx, dy, dz] = p.lampDir,
      h = this.world.ray(x, y, z, dx, dy, dz, 16),
      d = h ? h.t : 16,
      back = Math.min(1.1, d * 0.55),
      e = Math.max(0.2, d - back);
    b.x = x + dx * e;
    b.y = Math.max(p.y + 0.5, y + dy * e);
    b.z = z + dz * e;
    b.k = k * (h ? (2.1 * clamp(d / 3, 0.12, 1)) / (1 + d * d * 0.03) : 0.08);
    b.r = 6 + Math.min(6, d);
  }
  frameTick(now) {
    const raw = (now - (this.last || now)) / 1000;
    this.last = now;
    const dt = Math.min(raw, 1 / 20);
    if (this.mode === 'load') return;
    const live = this.mode !== 'paused' || this.title;
    if (live && dt > 0) {
      if (dt > 1 / 32) {
        this.step(dt / 2);
        if (this.mode !== 'paused') this.step(dt / 2);
      } else this.step(dt);
      if (this.mode === 'play' || this.mode === 'menu') this.hud.update(dt);
    }
    this.present(Math.max(dt, 1 / 240));
    this.quality.frame(raw);
  }
  run() {
    const loop = t => {
      requestAnimationFrame(loop);
      this.frameTick(t);
    };
    requestAnimationFrame(loop);
  }
  frustum = new THREE.Frustum();
}
const PM = new THREE.Matrix4();
let all;
const ALL = v => (all ||= new Set(v.rooms.map((_, i) => i)));
const breathe = () => new Promise(r => setTimeout(r, 0));

// A living person who stands behind the counter and watches whoever comes in.
import { Character } from './chars/character.js';
class Npc extends Character {
  constructor(g, id, o) {
    super(g, id, g.db.player, { ...o, anim: { every: 0.5 } });
    this.home = { ...o };
    this.tr = new Float32Array(12);
    for (let k = 0; k < 3; k++) this.tr[7 + k * 2] = 1;
  }
  update(dt) {
    const g = this.g,
      p = g.player,
      d = Math.hypot(p.x - this.x, p.z - this.z),
      vis = g.view.vis?.[this.room];
    for (const m of this.mesh.parts) m.visible = !!vis;
    if (!vis && d > 8) return;
    this.anim.update(dt, this.tr);
    this.x += (this.home.x - this.x) * damp(0.4, dt);
    this.z += (this.home.z - this.z) * damp(0.4, dt);
    this.yaw = lerp(this.yaw, this.home.yaw, damp(0.4, dt));
    this.pose(dt, {
      upper: () => {
        if (d < 7) {
          const h = p.joint(5);
          this.lookAt(h.x, h.y, h.z, 0.9);
        }
      },
      fingers: () => {
        this.rig.curl('l', 0.4);
        this.rig.curl('r', 0.4);
      },
    });
    this.mesh.room(this.room);
  }
}
