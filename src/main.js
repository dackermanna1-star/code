import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import FLIP from '../assets/flipbook.webp';
import { Pipeline } from './render/pipeline.js';
import { buildLayers, noise3D, concrete, flipbook, tick } from './render/textures.js';
import { Particles } from './render/particles.js';
import { buildWorld } from './world/scene.js';
import { Doors } from './world/doors.js';
import { Impacts } from './world/impacts.js';
import { Fire } from './sim/fire.js';
import { Fluid } from './sim/fluid.js';
import { Player } from './player.js';
import { Tools, TOOLS } from './tools.js';
import { Audio3D } from './audio.js';
import { UI } from './ui.js';
import { clamp, lerp } from './util.js';

const qs = new URLSearchParams(location.search),
  DEBUG = qs.has('debug');
const SPAWN = [-1, 21.5, 0]; // x, z, yaw
const H = 1 / 60;

class Game {
  constructor(ui) {
    this.ui = ui;
    this.state = 'loading';
    this.keys = new Set();
    this.time = 0;
    this.acc = 0;
    this.power = true;
    this.powerT = 9;
    this.slowT = 0;
    this.fps = 60;
    this.flash = false;
    this.shT = 0;
  }

  async load() {
    const ui = this.ui,
      S = ui.settings,
      t0 = (this.t00 = performance.now()),
      log = (this.log = []),
      mark = (s) => log.push(s + ' ' + ((performance.now() - t0) | 0));
    const auto = S.quality === 'auto',
      q = qs.get('q') || (auto ? 'medium' : S.quality);
    ui.progress(0.04, 'Opening the doors');
    await tick();
    const pipe = (this.pipe = new Pipeline(document.getElementById('gl'), q));
    pipe.locked = DEBUG || !auto;
    await RAPIER.init();
    mark('rapier');
    ui.progress(0.12, 'Stocking 72,000 items');
    await tick();
    const world = buildWorld(pipe),
      items = (this.items = world.items);
    this.store = world.store;
    mark('world');
    ui.progress(0.3, 'Pouring the floor');
    await tick();
    pipe.u.uNoise.value = noise3D();
    pipe.u.uConc.value = concrete();
    const scorch = new THREE.DataTexture(new Uint8Array(768 * 576 * 4), 768, 576);
    scorch.minFilter = scorch.magFilter = THREE.LinearFilter;
    scorch.needsUpdate = true;
    pipe.u.uScorch.value = scorch;
    mark('floor');
    pipe.u.uTex.value = await buildLayers(+(qs.get('ts') || (q === 'low' ? 256 : 512)), q === 'low' ? 2 : 8, (f) =>
      ui.progress(0.36 + f * 0.4, 'Printing packaging'),
    );
    mark('packaging');
    ui.progress(0.8, 'Checking the sprinklers');
    const parts = (this.parts = new Particles(pipe, await flipbook(FLIP), q));
    mark('flames');
    const phys = (this.phys = new RAPIER.World({ x: 0, y: -9.81, z: 0 }));
    phys.timestep = H;
    this.trimRapier(phys);
    this.events = new RAPIER.EventQueue(true);
    phys.createCollider(RAPIER.ColliderDesc.cuboid(60, 1, 60).setTranslation(0, -1, 0).setFriction(0.7));
    items.bindPhysics(RAPIER, phys);
    items.maxAwake = pipe.q.awake;
    const audio = (this.audio = new Audio3D());
    const snd = (n, x, y, z, v) => audio.play(n, x, y, z, v);
    const fire = (this.fire = new Fire(items, this.store, pipe, parts, scorch));
    fire.sound = snd;
    ui.statsRef = fire.stats;
    this.doors = new Doors(pipe, this.store, items, snd);
    this.doors.bind(RAPIER, phys);
    this.player = new Player(RAPIER, phys, items, pipe.cam, SPAWN);
    this.player.sound = audio;
    this.player.wetFloor = (x, z) => scorch.image.data[(Math.floor((x + 48) * 8) + 768 * Math.floor((z + 36) * 8)) * 4 + 2] > 90;
    this.tools = new Tools({ pipe, items, fire, parts, doors: this.doors, player: this.player, audio, onNote: (m) => ui.toast(m) });
    this.impacts = new Impacts(items, fire, parts, audio);
    this.fluid = new Fluid(pipe, fire);
    mark('systems');
    ui.progress(0.9, 'Warming up the lights');
    await tick();
    this.resize();
    for (let c = 0; c < +(qs.get('gi') || 6); c++) {
      pipe.giSlices(16);
      if (c % 2) await tick();
    }
    mark('light');
    this.applySettings();
    pipe.cam.position.set(24, 5.8, 31);
    // draw every effect once so its shader compiles behind the loading screen instead of on first use
    const hidden = [parts.smesh, parts.emesh, parts.wmesh, ...this.tools.jet].filter((m) => !m.visible);
    for (const m of hidden) m.visible = true;
    pipe.smokeActive = 1;
    pipe.render(0.016, 0);
    for (const m of hidden) m.visible = false;
    pipe.smokeActive = 0;
    ui.progress(1);
    mark('ready');
  }

  // Rapier re-scans every body and collider from JS each step (and on each removal) to discover soft-body fragments.
  // Nothing here uses soft bodies or fracture, and ordinary removal already unmaps its own handles, so skip the scans.
  trimRapier(phys) {
    if (typeof phys.mapNewSoftBodies === 'function') phys.mapNewSoftBodies = () => {};
    if (typeof phys.colliders?.unmapRemovedColliders === 'function') phys.colliders.unmapRemovedColliders = () => {};
  }

  applySettings() {
    const S = this.ui.settings;
    this.fire.speed = S.speed;
    this.fire.autoSprinklers = S.sprinklers;
    this.audio.setVolume(S.volume);
    this.pipe.cam.fov = S.fov;
  }
  setting(k, v) {
    if (this.state === 'loading') return;
    if (k === 'quality') {
      this.pipe.locked = v !== 'auto';
      this.pipe.scale = 1;
      this.pipe.governor.reset();
      this.pipe.setQuality(v === 'auto' ? 'medium' : v);
      this.items.maxAwake = this.pipe.q.awake;
      this.resize();
    }
    if (k === 'sprinklers') this.ui.toast(v ? 'Sprinklers armed' : 'Sprinklers shut off');
    this.applySettings();
  }
  // Auto mode only: a machine that cannot hold 60 at the smallest scale gets the lighter effect set instead
  dropQuality() {
    this.pipe.governor.reset();
    this.pipe.scale = 1;
    this.pipe.setQuality('low');
    this.items.maxAwake = this.pipe.q.awake;
    this.resize();
    this.ui.toast('Graphics lowered to keep the frame rate smooth');
  }
  resize() {
    this.pipe.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2));
  }

  togglePower() {
    this.power = !this.power;
    this.powerT = 0;
    const p = this.player.pos;
    this.audio.play('breaker', p.x, 3, p.z - 6, 1);
    this.ui.toast(this.power ? 'Store lights on' : 'Store lights off. Press F for your flashlight.');
  }
  lights(dt) {
    this.powerT += dt;
    const t = this.powerT,
      p = this.pipe;
    let L;
    if (this.power) L = t < 0.25 ? 0 : clamp((t - 0.25) / 2.6) ** 0.8 * (t < 1.4 ? 0.75 + 0.25 * Math.sign(Math.sin(t * 41) + 0.4) : 1);
    else L = Math.max(0, 1 - t / 0.35);
    if (Math.abs(L - p.lampLevel) > 0.002) p.giRush = 40;
    p.lampLevel = L; // coolers and screens are on their own circuit, so they keep glowing
    p.u.uEmerg.value = lerp(p.u.uEmerg.value, this.power ? 0 : 1, 1 - Math.exp(-dt * 2));
    // eye adaptation from a cheap estimate of light at the camera
    const c = p.cam.position,
      F = p.u;
    let E = L * 0.9 * Math.exp(-(this.player.density || 0) * 0.9) + F.uEmerg.value * 0.03 + 0.035 + (this.flash ? 0.12 : 0);
    for (let i = 0; i < F.uNFL.value; i++) {
      const f = F.uFL.value[i],
        k = F.uFC.value[i];
      E += ((k.x * 0.5 + k.y * 0.5) / ((f.x - c.x) ** 2 + (f.y - c.y) ** 2 * 0.6 + (f.z - c.z) ** 2 + 9)) * 1.7;
    }
    const want = clamp(1.4 / E, 0.85, 5.2);
    p.exposure = lerp(p.exposure, want, 1 - Math.exp(-dt * (want < p.exposure ? 2.6 : 0.9)));
  }

  input() {
    const k = this.keys,
      d = (...a) => a.some((c) => k.has(c));
    return {
      x: (d('KeyD', 'ArrowRight') ? 1 : 0) - (d('KeyA', 'ArrowLeft') ? 1 : 0),
      z: (d('KeyS', 'ArrowDown') ? 1 : 0) - (d('KeyW', 'ArrowUp') ? 1 : 0),
      run: d('ShiftLeft', 'ShiftRight'),
      crouch: d('KeyC', 'ControlLeft'),
      jump: d('Space'),
    };
  }

  // game logic for one frame; returns without touching the GPU so tests can run it headless
  update(dt) {
    this.time += dt;
    const { items, player, tools, fire, phys, pipe } = this,
      inp = this.state === 'play' && !this.out ? this.input() : { x: 0, z: 0 };
    this.acc = Math.min(this.acc + dt, H * 4);
    let budget = { sounds: 5 };
    while (this.acc >= H) {
      this.acc -= H;
      player.step(H, inp, tools.ignore);
      tools.step(H);
      items.update(H, player.pos.x, player.pos.z);
      phys.step(this.events);
      this.events.drainContactForceEvents((e) => this.impacts.onForce(e, budget));
      items.sync(H);
      this.impacts.flush();
    }
    const down = player.update(dt, fire);
    if (!this.ui.settings.bob) {
      player.sway = 0;
    }
    pipe.cam.updateMatrixWorld();
    tools.update(dt);
    this.doors.update(dt, fire);
    fire.update(dt, pipe.cam.position.x, pipe.cam.position.y, pipe.cam.position.z);
    this.fluid.tick(dt);
    this.lights(dt);
    this.parts.update(dt, fire.flames, (x, y, z, k) => fire.windAt(x, y, z, k));
    items.flush();
    this.shT -= dt;
    if (this.shT <= 0 && (items.awake.length || items.changed)) {
      pipe.shadowDirty = true;
      this.shT = 0.1;
    }
    const u = pipe.u;
    u.uSpot.value.set(...Object.values(player.forward), this.flash ? 1 : 0);
    pipe.hurt = lerp(pipe.hurt, Math.max(player.heat, player.smoke * 0.85), 1 - Math.exp(-dt * 4));
    this.audio.update(pipe.cam.position, player.forward, fire.lit, dt, { power: pipe.lampLevel, muffled: player.smoke > 0.6 || this.out });
    const heads = (fire.activeHeads || [])[0];
    this.audio.sustain('water', !!heads, heads ? heads.x : 0, 3, heads ? heads.z : 0, Math.min(0.5, 0.2 + (fire.stats.heads || 0) * 0.02));
    if (down && this.state === 'play' && !this.out) this.passOut();
  }
  passOut() {
    this.out = true;
    const P = this.player,
      smoky = P.smoke >= P.heat;
    this.ui.blackout(
      true,
      smoky
        ? 'Smoke got you. It fills a room from the ceiling down, so stay low and leave early.'
        : 'Too much heat. Radiant heat hurts well before flames reach you, so keep your distance.',
    );
    if (this.tools.held >= 0) this.tools.release(0);
    this.tools.letGo();
    setTimeout(() => {
      P.respawn();
      this.ui.blackout(false);
      this.out = false;
    }, 4200);
  }

  titleCam(dt) {
    this.tt = (this.tt || 0) + dt;
    const t = this.tt * 0.035,
      c = this.pipe.cam;
    c.position.set(24 + Math.sin(t) * 3.2, 6.0 + Math.sin(t * 0.7) * 0.5, 31.5 + Math.cos(t) * 1.4);
    c.lookAt(-8 + Math.sin(t * 0.6) * 5, 1.0, 1);
    c.updateMatrixWorld();
  }

  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    const ms = now - (this.prev || now);
    this.prev = now;
    if (document.hidden || this.state === 'loading') return;
    const dt = clamp(ms / 1000, 0.001, 0.05);
    if (ms > 0 && ms < 2000) this.fps = lerp(this.fps, 1000 / ms, 0.05);
    if (this.state === 'play') {
      this.update(dt);
      this.tools.describeCache = this.tools.describe();
      this.ui.frame({ dt, tools: this.tools, player: this.player, items: this.items, desc: this.tools.describeCache });
      this.slowT -= dt;
      if (this.slowT <= 0) {
        this.slowT = 0.25;
        this.ui.slow({ fire: this.fire, pipe: this.pipe }, this.fps);
      }
      if (this.pipe.adapt(ms) === 'lower' && this.pipe.qname === 'medium') this.dropQuality();
      this.pipe.render(dt, this.time);
    } else if (this.state === 'title') {
      this.titleCam(dt);
      this.pipe.u.uSpot.value.w = 0;
      this.time += dt;
      this.pipe.render(dt, this.time);
    } else if (this.redraw) {
      this.redraw = false;
      this.pipe.render(dt, this.time);
    }
  }

  setState(s) {
    this.state = s;
    this.ui.show(s);
    this.keys.clear();
    this.tools.up?.();
    if (s === 'pause') {
      this.redraw = true;
      this.audio.ctx?.suspend();
    } else if (s === 'play') {
      this.pipe.cam.fov = this.ui.settings.fov;
      this.prev = 0;
    }
  }
  play() {
    this.audio.start();
    if (!this.wired) {
      this.wired = true;
      const near = (l, n) =>
        l
          .slice()
          .sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]))
          .filter((_, i) => i % Math.ceil(l.length / n) === 0)
          .slice(0, n);
      for (const h of near(this.store.hums, 9)) this.audio.addHum(...h);
      for (const v of near(this.store.vents, 5)) this.audio.addVent(...v);
    }
    this.lock();
    this.setState('play');
  }
  lock() {
    const c = this.pipe.r.domElement;
    this.dragLook = false;
    try {
      const p = c.requestPointerLock({ unadjustedMovement: true });
      p?.catch?.(() => {
        try {
          const q = c.requestPointerLock();
          q?.catch?.(() => (this.dragLook = true));
        } catch {
          this.dragLook = true;
        }
      });
    } catch {
      this.dragLook = true;
    }
  }

  wire() {
    const c = this.pipe.r.domElement,
      ui = this.ui,
      T = this.tools;
    ui.on.play = () => this.play();
    ui.on.reset = () => location.reload();
    ui.on.setting = (k, v) => {
      this.setting(k, v);
      if (this.state === 'pause') this.redraw = true;
    };
    addEventListener('resize', () => {
      this.resize();
      this.redraw = true;
    });
    document.addEventListener('pointerlockchange', () => {
      const on = document.pointerLockElement === c;
      if (on) this.wasLocked = true;
      else if (this.wasLocked && this.state === 'play') {
        this.wasLocked = false;
        this.setState('pause');
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'play' && !DEBUG) this.setState('pause');
    });
    addEventListener('mousemove', (e) => {
      if (this.state !== 'play') return;
      if (document.pointerLockElement !== c && !(this.dragLook && e.buttons)) return;
      const k = 0.0021 * ui.settings.sens;
      if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) this.player.look(e.movementX * k, e.movementY * k);
    });
    c.addEventListener('mousedown', (e) => {
      if (this.state !== 'play' || this.out) return;
      if (e.button === 0) T.down();
      else if (e.button === 2) T.alt();
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) T.up();
    });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener(
      'wheel',
      (e) => {
        if (this.state !== 'play') return;
        const s = Math.sign(e.deltaY);
        if (T.held >= 0) {
          T.holdDist = clamp(T.holdDist - s * 0.12, 0.8, 2.3);
          return;
        }
        const now = performance.now();
        if (now - (this.wheelT || 0) < 130) return;
        this.wheelT = now;
        T.select((T.tool + s + TOOLS.length) % TOOLS.length);
      },
      { passive: true },
    );
    addEventListener('keydown', (e) => {
      if (this.state === 'pause' && e.code === 'Escape' && !e.repeat && this.dragLook) return this.play();
      if (this.state !== 'play') return;
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Quote', 'Slash'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (e.metaKey) return;
      this.keys.add(e.code);
      if (this.out) return;
      if (/^Digit[1-4]$/.test(e.code)) T.select(+e.code[5] - 1);
      switch (e.code) {
        case 'KeyE':
          T.use();
          break;
        case 'KeyR':
          T.rotate(0);
          break;
        case 'KeyT':
          T.rotate(1);
          break;
        case 'KeyL':
          this.togglePower();
          break;
        case 'KeyK':
          ui.set('sprinklers', !ui.settings.sprinklers);
          break;
        case 'KeyF':
          this.flash = !this.flash;
          this.audio.play('click', ...T.at());
          break;
        case 'Tab':
          ui.set('panel', !ui.settings.panel);
          break;
        case 'Escape':
          if (this.dragLook) this.setState('pause');
          break;
      }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => {
      this.keys.clear();
      T.up();
    });
  }
}

const ui = new UI(document.getElementById('ui')),
  game = new Game(ui);
if (DEBUG) window.G = game;
try {
  if (!document.createElement('canvas').getContext('webgl2'))
    throw new Error('This browser has no WebGL 2, which the store needs. Try a current version of Chrome, Edge, Safari or Firefox.');
  await game.load();
  game.wire();
  game.setState('title');
  if (!DEBUG || qs.has('live')) requestAnimationFrame((t) => game.frame(t));
  if (DEBUG) (await import('./debug.js')).install(game, THREE);
} catch (e) {
  console.error(e);
  ui.fail('The store could not open', String(e.message || e));
  window.failed = true;
}
