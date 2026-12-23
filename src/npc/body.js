// Daniel, as the cameras see him: a body on the camera-only layer that follows the player.
import * as THREE from 'three';
import { Character } from './character.js';
export class PlayerBody {
  constructor(g) { this.g = g; this.c = new Character(g, 'daniel'); this.c.layer = 2; this.override = null; this.c.silent = true; }
  async load() { await this.c.ready; const g = this.g; g.scene.add(this.c.group); this.c.group.visible = false; this.last = 0; return this; }
  /** pose for one camera frame */
  sync(room) { const g = this.g, c = this.c, p = g.player; const o = this.override; if (o === 'hidden') { c.group.visible = false; return; } c.group.visible = true; const x = o?.x ?? p.pos.x, z = o?.z ?? p.pos.z, y = o?.yaw ?? p.yaw + Math.PI; c.pos.set(x, g.world.heightAt(x, z), z); c.yaw = y; c.group.rotation.y = y; const t = g.co.t, dt = Math.min(.15, Math.max(.001, t - this.last)); this.last = t; const a = c.an; a.look = o?.look || null; a.play(o?.anim || (p.v > .4 && !o ? 'walk' : 'stand'), .2); a.update(dt, t); c.group.updateMatrixWorld(true); }
}
