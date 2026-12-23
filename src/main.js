// The game object: builds every system, steps them in order, draws the frame, and moves between title, shift and endings.
import * as THREE from 'three';
import { assets, loadCore, character, vehicle } from './core/assets.js';
import { settings, gfx } from './core/settings.js';
import { bus, clamp, damp, smooth, rand } from './core/events.js';
import { input } from './core/input.js';
import { Co } from './core/co.js';
import { Clock } from './core/clock.js';
import { View } from './render/view.js';
import { U } from './render/uniforms.js';
import { World } from './world/world.js';
import { Sky } from './world/sky.js';
import { Forest } from './world/forest.js';
import { Weather } from './world/weather.js';
import { Stock } from './world/products.js';
import { Vehicle, Traffic } from './world/vehicles.js';
import { Player } from './player/player.js';
import { Nav } from './npc/nav.js';
import { Customers } from './npc/customers.js';
import { PlayerBody } from './npc/body.js';
import { GameAudio } from './audio/audio.js';
import { Emitters } from './audio/emitters.js';
import { Interaction } from './systems/interaction.js';
import { Inventory } from './systems/inventory.js';
import { Tasks } from './systems/tasks.js';
import { Chores } from './systems/chores.js';
import { Checkout } from './systems/checkout.js';
import { Pumps } from './systems/pumps.js';
import { Phones } from './systems/phones.js';
import { Radio } from './systems/radio.js';
import { Cameras } from './systems/cameras.js';
import { Horror } from './systems/horror.js';
import { Docs } from './systems/docs.js';
import { Talk } from './systems/talk.js';
import { Save } from './systems/save.js';
import { Story } from './story/story.js';
import { Endings } from './story/endings.js';
import { UI } from './ui/ui.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Game {
  constructor(canvas) { this.canvas = canvas; this.npcs = new Set(); this.vehicles = new Set(); this.flags = {}; this.stats = this.newStats(); this.title = true; this.playing = false; this.busy = true; this.paused = false; this.t = 0; this.Vehicle = Vehicle; this.co = new Co(); this.clock = new Clock(); this.lastE = 0; }
  newStats() { return { sales: 0, served: 0, slow: 0, tasks: 0, gas: 0 }; }
  async load(progress) {
    const v = this.view = new View(this.canvas); this.scene = v.scene; await loadCore(p => progress(p * .8), gfx.tex); const w = this.world = new World(this.scene).build(); this.sky = new Sky(this.scene); this.sky.buildEnvs(v.r); this.forest = new Forest(this.scene, w).build(); this.weather = new Weather(this.scene, w, this.sky).build(); w.weather = this.weather; this.stock = new Stock(w).build(); v.lights.cookie(); progress(.86);
    this.audio = new GameAudio(this); this.player = new Player(v.camera, w, this.forest, v.lights); this.nav = new Nav(w); this.save = new Save(this); this.tasks = new Tasks(this); this.ui = new UI(this); this.inter = new Interaction(this); this.inv = new Inventory(this); this.docs = new Docs(this); this.talk = new Talk(this); this.traffic = new Traffic(this); this.customers = new Customers(this); this.chores = new Chores(this).build(); this.checkout = new Checkout(this).build(); this.pumps = new Pumps(this).build(); this.phones = new Phones(this).build(); this.radio = new Radio(this); this.cams = new Cameras(this).build(); this.horror = new Horror(this); this.story = new Story(this).build(); this.endings = new Endings(this); this.emitters = new Emitters(this); input.init(this.canvas);
    this.playerBody = new PlayerBody(this); await Promise.all([this.playerBody.load(), character('frank'), character('kyle'), vehicle('old'), vehicle('truck')]); this.mycar = new Vehicle(this, 'sedan'); await this.mycar.ready; const m = w.anchors.mycar; this.mycar.place(m.x, m.z, m.r); this.vehicles.delete(this.mycar); w.nodes.flyer_boone.visible = false; progress(.94);
    bus.on('footstep', e => this.audio.step(e)); bus.on('thunder', close => this.audio.play(close ? 'thunder_close' : 'thunder' + (1 + (Math.random() * 4 | 0)), { pos: V(rand(-60, 60), 40, rand(-60, 30)), ref: 60, gain: close ? 1 : .7, clear: close })); bus.on('key', k => { if (k === 'KeyF' && this.playing && !this.busy && !this.paused) { this.player.flash = !this.player.flash; this.audio.play('switch', { gain: .4, rate: 1.5 }); } }); bus.on('setting', ({ k }) => { if (k === 'quality') { v.lights.flash.shadow.mapSize.setScalar(gfx.shadows); v.lights.flash.shadow.map?.dispose(); v.lights.flash.shadow.map = null; } if (k === 'quality') v.resize(); }); await this.warm(); progress(1);
  }
  /** draw once from a few places so shaders and textures are ready before the player needs them */
  async warm() { if (new URLSearchParams(location.search).has('test')) return; const v = this.view, c = v.camera; for (const [p, y] of [[[0, 1.6, -3], .6], [[-6, 1.6, -13], 2], [[0, 1.6, 24], 0], [[20, 1.6, 20], 1.2]]) { c.position.set(...p); c.rotation.set(0, y, 0); c.updateMatrixWorld(); this.forest.update(c.position); this.weather.update(.001, 1, c.position, false, null); this.world.update(.016, 1); try { await v.r.compileAsync(this.scene, c); } catch { /* older drivers */ } await new Promise(r => setTimeout(r)); } }
  // ---- things the story leaves in the world
  receiptHook() { this.regHook = { label: 'Take the receipt', use: () => { this.regHook = null; this.docs.find('receipt'); } }; }
  dropWallet() { const m = new THREE.Mesh(new THREE.BoxGeometry(.1, .018, .08), this.chores.M.wood); m.position.set(-4.4, -.1, 15.9); this.scene.add(m); const it = this.inter.add({ pos: V(-4.4, 0, 15.9), half: [.16, .14, .16], range: 2.5, label: 'Pick up the wallet', use: () => { this.inter.remove(it); m.removeFromParent(); this.docs.find('wallet'); } }); (this.temp ??= []).push({ it, m }); }
  truckSpot(x, z) { const it = this.inter.add({ pos: V(x, 1.4, z), half: [.8, 1, .7], range: 3.2, label: () => (this.evidence.has('logbook') ? 'Empty cab' : 'Look in the cab'), use: () => { if (this.evidence.has('logbook')) return this.ui.think('The engine\u2019s warm. The seat isn\u2019t.'); this.audio.play('car_door', { pos: it.pos, gain: .8, rate: .85 }); this.docs.find('logbook'); } }); (this.temp ??= []).push({ it }); }
  preload(id) { character(id); }
  /** move the camera from one framing to another: [position, lookAt, fov] */
  cine(a, b, secs) { const c = this.view.camera; a ??= this.shot?.b || [c.position.toArray(), c.position.clone().add(this.player.dir()).toArray(), c.fov]; const e = this.co.promise(); this.shot = { a, b, d: secs, t: 0, e }; return e.p; }
  sees(p, d) { return this.horror.sees(p, d); }
  // ---- between nights
  reset() {
    this.co.abort(); this.ending = null; this.failing = false; this.shot = null; this.flags = {}; this.stats = this.newStats(); this.canLeave = this.powerOut = this.doorHook = this.holdDoor = this.doorStuck = this.regHook = this.quietRoad = this.quietWoods = this.crowd = null; this.hideHands = false; for (const c of [...this.npcs]) c.remove(); for (const v of [...this.vehicles]) v.remove(); for (const t of this.temp || []) { this.inter.remove(t.it); t.m?.removeFromParent(); } this.temp = []; this.phones.reset(); this.checkout.cancel(); this.checkout.till = { sales: 0, n: 0, over: 0, short: 0 }; this.pumps.cancel(); this.radio.reset(); this.cams.reset(); this.horror.reset(); this.horror.enabled = true; this.horror.used = {}; this.endings.reset(); this.inv.reset(); this.tasks.list = []; this.evidence.clear(); this.docs.read.clear(); for (const s of this.chores.smears) s.dispose(); this.chores.smears = []; for (const l of this.chores.litter) { this.inter.remove(l.it); l.m.removeFromParent(); } this.chores.litter = []; for (const c of this.chores.cans) { c.full = false; c.bag.visible = false; } Object.assign(this.coffee, { cups: 0, stale: 0, brewing: 0, grounds: 3 }); this.stock.slots.forEach(s => this.stock.setCount(s, s.n)); this.stock.relabel(null); const w = this.world; w.power('all', 1, true); w.power(8, 1, true); w.extTarget = 1; for (const k in w.doors) { const d = w.doors[k]; d.t = d.to = 0; d.locked = k === 'hiddenshelf' || k === 'deskdrawer'; } w.doors.hiddenshelf.speed = .35; w.nodes.bwsign.visible = w.nodes.motelwin.visible = w.nodes.flyer_boone.visible = false; w.nodes.barrier.visible = true; for (const c of w.cols) c.off = false; this.weather.dawn = 0; this.weather.set('calm', true); this.weather.wet = 0; U.uTintA.value.setRGB(1, 1, 1); this.clock.min = 0; this.clock.running = false; this.clock.limit = Infinity; this.clock.frozenAt = null; Object.assign(this.player, { frozen: false, flash: false, lookAt: null, bounds: null, fov: undefined, stamina: 1, pitch: 0 }); this.story.i = 0; this.story.scene = null; this.story.quiet = false; this.story.inHidden = false; this.story.thoughts = []; this.ui.choosing = null; this.ui.drawChoices(); this.ui.subEl.replaceChildren(); this.ui.close(true); this.nav.build(); this.paused = false; if (this.chores.tv) this.chores.setTV(false);
  }
  toTitle() { this.reset(); this.title = true; this.playing = false; this.busy = true; input.enabled = false; input.unlock(); this.ui.hud(false); this.ui.cardText(); this.ui.fadeEl.style.opacity = 0; this.ui.fadeK = null; this.weather.set('heavy', true); this.weather.now.rain = .8; this.clock.min = 78; this.titleT = 0; this.player.teleport(0, 30, 0); this.ui.menus.title(true); if (this.audio.ready) this.audio.themeMusic(true, false); this.co.run(async () => { for (;;) { await this.co.wait(9); await this.traffic.pass('truck', 1, { speed: 17 }); await this.co.wait(rand(14, 30)); await this.traffic.pass('sedan', -1); await this.co.wait(rand(6, 20)); } }); }
  begin(cont) { const s = cont && this.save.peek(); this.audio.start(); this.audio.themeMusic(false); this.reset(); this.title = false; this.ui.menus.title(false); this.ui.fadeEl.style.opacity = 1; this.playing = true; this.busy = false; input.enabled = true; input.lock(); this.co.run(async () => { this.player.frozen = true; if (s) { this.save.apply(s); this.player.teleport(-5.3, -3, -Math.PI / 2); await this.story.restore(); this.ui.cardText(s.time); await this.co.wait(1.6); this.ui.cardText(); this.player.frozen = false; this.ui.hud(true); this.co.run(() => this.ui.fade(0, 2)); } await this.story.start(); }); }
  /** caught, or worse: back to the last checkpoint */
  fail(why) { if (this.failing || this.ending) return; this.co.abort(); this.failing = true; this.story.scene = 'fail'; this.cams.close(); this.co.run(async () => { const g = this; g.player.frozen = true; g.audio.play('sting', { gain: .55 }); g.audio.play('sub_drop', { gain: .8 }); g.view.post.fx.hurt = 1; g.player.shake = 1.2; await g.co.wait(.5); await g.ui.fade(1, .5); g.ui.hud(false); g.view.post.fx.hurt = 0; await g.co.wait(1.2); g.ui.cardText('Position available', `Nights, cash, no experience. ${why || ''}`); await g.co.wait(6.5); g.ui.cardText(); await g.co.wait(1.2); const s = g.save.peek(); g.failing = false; if (s) this.begin(true); else this.toTitle(); }); }
  // ---- frame
  step(dt) {
    if (this.paused) { this.ui.update(0); return; } this.t += dt; const t = this.t, c = this.view.camera, w = this.world; U.uTime.value = t % 3600; this.co.step(dt); this.clock.step(dt, !this.story.scene && !this.tasks.pending.length && !this.phones.live && !this.busy); if (this.title) this.titleCam(dt); else { this.player.update(dt, t); if (this.shot) this.runShot(dt); } c.updateMatrixWorld(); this.inter.update(dt); this.inv.update(dt); this.chores.update(dt, t); this.checkout.update(dt); this.pumps.update(dt); this.traffic.update(dt); for (const v of this.vehicles) v.update(dt, t); this.customers.update(dt, t); this.horror.update(dt, t); this.endings.update(dt); this.radio.update(dt); w.update(dt, t); const inside = this.shot || this.title ? w.roomAt(c.position.x, c.position.z) > 0 : this.player.inside; this.lit = this.view.lights.update(dt, t, c, this.player.flash && !this.title, inside, this.npcs); this.view.lights.lamp(this.world.ext, t); this.weather.update(dt, t, c.position, inside, this.lit); this.emitters.update(dt); this.audio.update(dt); this.ui.update(dt); const fx = this.view.post.fx; this.horror.look(fx, dt); const want = (inside ? [1.12, 1.12, 1.75, 1.9, 1.35, 1.6, 1.25, 1.2, 1.7, 1.3][this.world.roomAt(c.position.x, c.position.z)] ?? 1.12 : 4.1) * (1 - this.weather.dawn * .45) * (this.powerOut && inside ? 1.6 : 1) * (this.ending === 'road' && this.playing ? 1.55 : 1); if (!this.endings.glow) fx.exposure = damp(fx.exposure, want, inside ? 2.4 : 1.1, dt); this.inside = inside;
  }
  runShot(dt) { const s = this.shot, c = this.view.camera; s.t += dt; const k = smooth(0, 1, clamp(s.t / s.d)), p = i => V(...s.a[i]).lerp(V(...s.b[i]), k); c.position.copy(p(0)); c.up.set(0, 1, 0); c.lookAt(p(1)); const f = s.a[2] + (s.b[2] - s.a[2]) * k; if (Math.abs(f - c.fov) > .01) { c.fov = f; c.updateProjectionMatrix(); } if (s.t >= s.d && s.e) { const e = s.e; s.e = null; e.res(); } }
  titleCam(dt) { this.titleT = (this.titleT || 0) + dt; const c = this.view.camera, q = Math.sin(this.titleT * .045); c.position.set(9.5 + q * 1.6, 1.55, 27.4 - q * .8); c.lookAt(-5.4 + q * .8, 3.1, 2); if (c.fov !== 47) { c.fov = 47; c.updateProjectionMatrix(); } }
  draw(dt) { const v = this.view, c = v.camera; if (this.cams.active) { this.cams.render(dt); this.forest.update(c.position); return; } this.cams.tick(dt); this.forest.update(c.position); 
    // a blurred floor or puddle never shows single bottles, and the shop floor never shows the woods: leave them out of the mirror pass
    this.mirror ??= { in: [...this.world.noReflect, this.stock.group, this.forest.root, ...this.world.root.children.filter(o => /^(far|ext|terrain)/.test(o.name))], out: [...this.world.noReflect, this.stock.group] };
    v.render(this.inside ? 0 : -.12, this.inside ? this.mirror.in : this.mirror.out);
  }
}
