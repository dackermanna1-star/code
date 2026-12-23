// The session: input, fixed-step simulation, interpolation, and everybody who takes part.
import * as THREE from 'three';
import { Input } from '../core/input.js';
import { settings } from '../core/settings.js';
import { clamp, damp } from '../core/math.js';
import { World } from '../world/world.js';
import { Player } from '../player/player.js';

export const DT = 1 / 60;
export class Game {
  constructor(renderer, canvas) { this.R = renderer; this.world = new World(renderer); this.input = new Input(canvas); this.player = new Player(this); this.time = 0; this.acc = 0; this.alphaT = 0; this.state = 'menu'; this.slow = 1; this.systems = []; this.fov = settings.fov; this.zoom = 1; this.look = [0, 0]; }
  *load(theme, seed) { yield* this.world.load(theme, seed); const s = this.world.level.start; this.player.spawn(s.x, s.z, s.yaw); this.acc = 0; for (const o of this.systems) o.onLevel && o.onLevel(this.world.level); this.placeCamera(0, 1); }
  controls() {
    const I = this.input, d = (...k) => I.down(...k), on = this.state === 'play' && I.locked; const { p, w } = I.take(); if (!on) return { mx: 0, mz: 0, lean: 0, ads: 0, pressed: [], wheel: 0, toggleCrouch: settings.toggleCrouch };
    return { mx: (d('KeyD', 'ArrowRight') ? 1 : 0) - (d('KeyA', 'ArrowLeft') ? 1 : 0), mz: (d('KeyS', 'ArrowDown') ? 1 : 0) - (d('KeyW', 'ArrowUp') ? 1 : 0), jump: p.includes('Space'), crouchHold: d('KeyC', 'ControlLeft'), crouchPress: p.includes('KeyC') || p.includes('ControlLeft'), toggleCrouch: settings.toggleCrouch, sprint: d('ShiftLeft', 'ShiftRight'), lean: (d('KeyE') ? 1 : 0) - (d('KeyQ') ? 1 : 0), fire: I.b0, aim: I.b2, pressed: p, wheel: w, ads: 0 };
  }
  // mouse look goes straight to the view, once per rendered frame
  turn() { const [x, y] = this.input.look(); if (this.state !== 'play' || !this.player.alive) return; const k = 0.0021 * settings.sens / this.zoom; this.player.yaw -= x * k; this.player.pitch = clamp(this.player.pitch - y * k * (settings.invert ? -1 : 1), -1.5, 1.5); this.look[0] += x * k; this.look[1] += y * k; }
  step(dt) {
    this.time += dt; const inp = this.inp || this.controls(); this.inp = null; for (const o of this.systems) o.pre && o.pre(dt, inp); this.player.step(dt, inp); const ev = this.world.step(dt); for (const o of this.systems) o.step && o.step(dt, inp, ev); this.player.events.length = 0;
  }
  placeCamera(a, dt) { const c = this.R.camera; this.player.camera(c, a, dt, { ads: this.adsK || 0, bob: settings.bob, shake: settings.shake }); const f = settings.fov / this.zoom; this.fov = damp(this.fov, f, 30, dt); c.fov = this.fov; c.updateMatrixWorld(true); }
  frame(real) {
    this.turn(); const dt = Math.min(real, 0.1) * this.slow; let n = 0; if (this.state !== 'pause' && this.state !== 'menu') { this.acc += dt; while (this.acc >= DT && n < 5) { this.step(DT); this.acc -= DT; n++; } if (this.acc > DT * 2) this.acc = 0; }
    const a = clamp(this.acc / DT); this.alphaT = this.acc; const fdt = this.state === 'pause' ? 0 : dt; this.placeCamera(a, Math.max(fdt, 1e-4)); this.world.props.frame(a); this.world.update(fdt); for (const o of this.systems) o.frame && o.frame(fdt, a); this.R.render(Math.max(fdt, 1e-4));
  }
}
export { THREE };
