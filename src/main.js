// The simulation shell: boot, worlds and the doors between them, main loop, input, light state, notes.
import * as THREE from 'three';
import { Engine, Portal, quadFrame, link } from './engine.js';
import { TexLib, G } from './materials.js';
import { World } from './world.js';
import { Phys, initPhysics } from './physics.js';
import { Player } from './player.js';
import { Hands } from './interact.js';
import { loadSkies } from './sky.js';
import { UI } from './ui.js';
import { buildApartment } from './worlds/apartment.js';
const $ = s => document.querySelector(s), Q = new URLSearchParams(location.search);
class Sim {
  constructor() { this.G = G; this.base = new URL('.', document.baseURI).href; this.time = 0; this.set = { quality: 'auto', bob: 1, vol: .8, sens: 1, fov: 68 }; this.on = {}; this.worlds = {}; this.physW = new Map(); this.held = null; this.fx = { time: 0, key: .16, base: 1, power: .72 }; this.scaleT = 0; this.ft = 16; }
  listen(ev, f) { (this.on[ev] ||= []).push(f); } emit(ev, ...a) { for (const f of this.on[ev] || []) f(...a); this.world?.on?.[ev]?.(...a); }
  async boot() {
    this.ui = new UI(this); const e = this.engine = new Engine($('#view')); this.tex = await new TexLib(e.r, this.base).init(); await Promise.all([loadSkies(this.base), initPhysics()]); this.player = new Player(this); this.hands = new Hands(this); this.resize(); addEventListener('resize', () => this.resize());
    this.quality(Q.get('q') || 'auto'); const ap = this.worlds.apartment = await buildApartment(this); const only = Q.get('only'); this.ap = ap; const m = ap.marks.spawn; this.player.place(ap, new THREE.Vector3(...m.pos), 0, 'foyer'); ap.shadow(this.shSize); this.input(); this.manual = Q.has('manual'); this.ready = true;
    const wait = async () => { let n = -1; for (; ;) { this.ui.progress(this.tex.done / Math.max(1, this.tex.total)); if (this.tex.done >= this.tex.total && this.tex.total === n) break; n = this.tex.total; await new Promise(r => setTimeout(r, 120)); } }; this.last = performance.now(); this.engine.r.setAnimationLoop(t => this.loop(t)); await wait(); this.reprobe(ap, true); this.ui.ready(); this.loaded = true;
    if (Q.get('worlds') !== '0') this.loadRest(only);
  }
  async loadRest(only) { const { WORLDS } = await import('./worlds/index.js'); for (const [n, f] of Object.entries(WORLDS)) { if (only && !only.split(',').includes(n)) continue; try { const w = this.worlds[n] = await f(this); if (w) { w.ready = true; await this.settle(); this.reprobe(w, true); w.shadowBox && w.shadow(w.shSize || this.shSize); w.link?.(); } } catch (x) { console.error('world ' + n, x); } } this.allLoaded = true; }
  async settle() { while (this.tex.done < this.tex.total) await new Promise(r => setTimeout(r, 60)); }
  physOf(w) { let p = this.physW.get(w); if (!p && w.wantPhys !== false) { p = new Phys(w); this.physW.set(w, p); } return p; }
  enter(w, first, portal, from) { this.phys = this.physOf(w); this.scene = w; if (w.shadowDirty) w.shadowDirty = 2; this.fx.snap = first; this.emit('enter', w, from, portal); w.onEnter?.(from, portal); this.probeDue = .2; }
  carryThrough(p, from) { const n = this.held, w = this.world, m = new THREE.Matrix4().multiplyMatrices(p.M, n.g.matrixWorld); const pf = this.physOf(from); if (from !== w) { pf.removeNode(n); if (n.w !== w) from.setRoom(n, w.rooms[p.dst.room] || w.roomAt(this.player.head), w); } const q = new THREE.Quaternion(), s = new THREE.Vector3(), t = new THREE.Vector3(); if (p.flip) t.setFromMatrixPosition(m); else { m.decompose(t, q, s); n.g.quaternion.copy(q); } n.g.position.copy(t); w.sync(n); if (from !== w) { n.awake = true; this.phys.addNode(n); this.phys.held(n, true); n.body.setGravityScale(0, true); } }
  mayOpen(n) { const k = n.ia.portal; if (!k) return true; const p = this.world.portals.find(p => p.doorKey === k); if (p && p.dst?.world?.ready !== false) return true; this.pendingDoor = n; return false; }
  reprobe(w, all) { for (const p of w.probes || []) if (all || p.dirty) { w.applyLight(); w.probe(p); p.dirty = false; } }
  resize() { const w = innerWidth, h = innerHeight; const cap = this.q?.dpr ?? 1.5; this.engine.resize(w, h, Math.min(devicePixelRatio || 1, cap)); this.engine.cam.fov = this.set.fov; this.engine.cam.updateProjectionMatrix(); }
  quality(q) { const P = { low: { dpr: 1, s: 2, sh: 1536, port: 1, lod: 1.8 }, medium: { dpr: 1.25, s: 4, sh: 2048, port: 2, lod: 1.25 }, high: { dpr: 1.75, s: 4, sh: 3072, port: 3, lod: 1 } }; this.q = P[q] || { ...P.medium, dpr: 1.4, port: 3, lod: 1.1, auto: true }; this.set.quality = q; this.shSize = this.q.sh; this.engine.samples = this.q.s; this.engine.maxPortals = this.q.port; for (const w of Object.values(this.worlds)) w.lodK = this.q.lod; this.lodK = this.q.lod; this.engine.scale = 1; this.resize(); }
  auto(dt) { if (!this.q.auto || document.hidden || !this.loaded) return; this.ft += (Math.min(dt, .1) * 1000 - this.ft) * .06; this.scaleT += dt; if (this.scaleT < 1.2) return; const s = this.engine.scale; let n = s; if (this.ft > 20.5) n = Math.max(.55, s * .9); else if (this.ft < 17.4 && s < 1) n = Math.min(1, s * 1.05); if (Math.abs(n - s) > .02) { this.engine.setScale(n); this.scaleT = 0; } else this.scaleT = .6; }
  step(dt) {
    this.time += dt; G.uT.value = this.time; this.fx.time = this.time; const P = this.player, w0 = this.world; P.update(dt); this.phys?.step(dt); const w = this.world; w.update(dt); for (const x of Object.values(this.worlds)) if (x !== w && x.background) x.background(dt); this.hands.update(dt); this.hands.find(); this.ui.prompt(this.hands); this.audio?.update(dt);
    const r = w.roomAt(P.head); if (r && (!P.room || r.name !== P.room)) { P.room = r.name; this.emit('room', r.name, w); }
    if (this.probeDue !== undefined) { this.probeDue -= dt; if (this.probeDue < 0) { this.probeDue = undefined; const d = (w.probes || []).find(p => p.dirty); if (d) { this.reprobeOne(w, d); if (w.probes.some(p => p.dirty)) this.probeDue = .05; } } }
  }
  reprobeOne(w, d) { w.applyLight(); w.probe(d); d.dirty = false; }
  dirtyProbe(w, room) { for (const p of w.probes || []) if (!room || p.rooms.includes(room)) p.dirty = true; this.probeDue = .12; }
  draw(dt) { const w = this.world; if (w.shadowDirty && w.shadowBox) { w.shadow(this.shSize); w.shadowDirty = w.shadowDirty > 1 ? 1 : 0; } w.spillFrom(this.player.head); w.applyLight(); const f = this.fx; f.key = w.key; f.base = w.base; f.expo = w.expo; this.engine.frame(w, this.player.room, dt, f); f.snap = false; }
  loop(t) { const dt = Math.min(.05, Math.max(0, (t - this.last) / 1000)); const raw = (t - this.last) / 1000; this.last = t; if (this.paused || this.manual) return; this.auto(raw); this.step(this.active ? dt : dt * .0001 + (this.ui.gate ? 0 : 0)); this.draw(dt); this.ui.stat(raw); }
  input() {
    const c = $('#view'), P = this.player, H = this.hands; let drag = null; const lock = () => { try { const r = c.requestPointerLock?.({ unadjustedMovement: false }); r?.catch?.(() => { this.noLock = true; }); } catch { this.noLock = true; } }; this.lock = lock;
    addEventListener('keydown', e => { if (e.target.closest?.('input,select')) return; if (e.code === 'Tab') { e.preventDefault(); if (this.active || this.ui.open) this.ui.toggle(); return; } if (!this.active) return; P.keys[e.code] = true; if (/^(Space|Arrow)/.test(e.code)) e.preventDefault(); if (e.repeat) return; if (e.code === 'KeyE') H.use(); if (e.code === 'KeyQ') { H.drag ? H.release() : H.toss(); } if (e.code === 'KeyF') this.emit('torch'); if (e.code === 'KeyP') this.ui.fps(); }); addEventListener('keyup', e => { P.keys[e.code] = false; }); addEventListener('blur', () => { P.keys = {}; });
    addEventListener('mousemove', e => { if (!this.active) return; if (document.pointerLockElement === c) { if (Math.abs(e.movementX) < 400) P.look(e.movementX * this.set.sens, e.movementY * this.set.sens); } });
    c.addEventListener('pointerdown', e => { if (!this.active) return; if (document.pointerLockElement === c) { if (e.button === 2) { H.drag ? H.release() : H.toss(); } else if (e.button === 0) H.use(); return; } drag = { x: e.clientX, y: e.clientY, m: 0 }; c.setPointerCapture?.(e.pointerId); if (!this.noLock && e.pointerType === 'mouse') lock(); }); c.addEventListener('pointermove', e => { if (!drag || document.pointerLockElement) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy); P.look(-dx * 1.8, -dy * 1.8); }); c.addEventListener('pointerup', () => { if (drag && drag.m < 5 && (this.noLock || !document.pointerLockElement) && this.noLock) H.use(); drag = null; }); c.addEventListener('contextmenu', e => e.preventDefault()); c.addEventListener('wheel', e => { H.spin += e.deltaY * .002; e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) P.keys = {}; });
  }
  start() { this.active = true; this.lock(); this.audio?.start?.(); this.emit('start'); }
  // for tests and curious people
  teleport(world, x, y, z, yaw = 0, pitch = 0) { const w = this.worlds[world] || this.world; this.player.place(w, new THREE.Vector3(x, y, z), yaw); this.player.pitch = pitch * Math.PI / 180; this.player._cam(0); this.player.room = w.roomAt(this.player.head)?.name; w.shadowDirty = 2; }
  node(n) { return this.world.nodes[n]; }
}
const sim = window.__sim = new Sim(); Object.assign(sim, { THREE, Portal, quadFrame, link }); sim.boot().catch(e => { console.error(e); sim.ui.fail(e); });
