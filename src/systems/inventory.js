// One thing in your hands, small things in your pockets.
import * as THREE from 'three';
import { bus, damp } from '../core/events.js';
export class Inventory {
  constructor(g) { this.g = g; this.held = null; this.pocket = new Map(); this.root = new THREE.Group(); g.view.camera.add(this.root); this.sw = new THREE.Vector2(); this.k = 0; this.dropped = []; }
  has(id) { return this.pocket.has(id); }
  give(id, name, desc, o = {}) { this.pocket.set(id, { id, name, desc, ...o }); if (!o.silent) this.g.ui.note(`${name}`, 'Pocketed'); bus.emit('inventory'); }
  lose(id) { this.pocket.delete(id); bus.emit('inventory'); }
  /** item: { id, kind, name, mesh, at:[x,y,z], rot:[x,y,z], hint, lmb(dt), onDrop, heavy } */
  hold(item) { if (this.held) this.drop(); this.held = item; if (item.mesh) { this.root.add(item.mesh); item.mesh.position.set(...(item.at || [.3, -.28, -.55])); item.mesh.rotation.set(...(item.rot || [0, .3, 0])); item.mesh.traverse(m => { m.layers.set(0); m.castShadow = false; }); } this.k = 0; this.g.player.heavy = !!item.heavy; this.g.audio.play('put_down', { gain: .25, rate: 1.3 }); return item; }
  /** take the held item away without placing it */
  clear() { const h = this.held; if (!h) return null; h.mesh?.removeFromParent(); this.held = null; this.g.player.heavy = false; return h; }
  drop() {
    const h = this.held; if (!h || h.nodrop) return; this.clear(); if (h.onDrop) return h.onDrop(h); if (!h.mesh) return; const g = this.g, p = g.player, f = new THREE.Vector3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)), q = p.pos.clone().addScaledVector(f, .62); p.collide(q); q.y = g.world.heightAt(q.x, q.z); const o = h.mesh; g.scene.add(o); o.rotation.set(0, p.yaw, 0); o.position.copy(q); o.traverse(m => { m.castShadow = true; }); if (h.floorY) o.position.y += h.floorY; g.audio.play(h.kind === 'box' ? 'thud' : 'put_down', { gain: .4, pos: q }); const it = g.inter.add({ pos: q.clone().setY(q.y + .2), half: [.22, .25, .22], label: () => (this.held ? null : `Pick up ${h.name}`), any: false, use: () => { g.inter.remove(it); this.dropped = this.dropped.filter(d => d.it !== it); o.removeFromParent(); this.hold(h); } }); this.dropped.push({ it, o });
  }
  update(dt) { const p = this.g.player, b = p.amp || 0; this.k = damp(this.k, 1, 9, dt); this.sw.x = damp(this.sw.x, p.sway.x, 10, dt); this.sw.y = damp(this.sw.y, p.sway.y, 10, dt); const ph = (p.stepT + (p.foot ? 1 : 0)) * Math.PI; this.root.position.set(this.sw.x * .8 + Math.cos(ph) * .008 * b, -.25 * (1 - this.k) + this.sw.y * .8 - Math.abs(Math.sin(ph)) * .012 * b, 0); this.root.rotation.set(this.sw.y * .6, this.sw.x * .8, 0); this.root.visible = !this.g.hideHands; }
  reset(ids = []) { this.clear(); for (const d of this.dropped) { this.g.inter.remove(d.it); d.o.removeFromParent(); } this.dropped = []; this.pocket.clear(); }
}
