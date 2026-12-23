// Fixed sound sources around the station: compressors, coffee, neon, generator, dripping gutters, trains and far traffic.
import * as THREE from 'three';
import { rand, pick } from '../core/events.js';
export class Emitters {
  constructor(g) { this.g = g; const a = g.audio, A = g.world.anchors, v = (x, y, z) => new THREE.Vector3(x, y, z); this.l = { fridge: a.loop('fridge', { pos: v(.2, .6, -9.4), gain: .3, ref: 2.4 }), fridge2: a.loop('fridge', { pos: v(4.6, .4, -8.8), gain: .14, ref: 1.6, rate: 1.13 }), fan: a.loop('fan', { pos: v(-4, 2.6, -13), gain: .12, ref: 1.6 }), coffee: a.loop('coffee_bubble', { pos: A.coffee.clone(), gain: 0, ref: .9 }), neon: a.loop('neon', { pos: v(0, 5, 1.2), gain: .2, ref: 2 }), neon2: a.loop('neon', { pos: v(-4.2, 1.9, -.2), gain: .06, ref: .8, rate: 1.2 }), gen: a.loop('generator', { pos: A.generator.clone().setY(.7), gain: 0, ref: 3.4 }), flu: a.loop('fluoro', { pos: v(-1.05 + 2, 2.9, -10.8), gain: .08, ref: 1 }), pump: a.loop('fluoro', { pos: v(0, 4, 12.8), gain: .12, ref: 2.6, rate: .8 }) }; this.t = rand(25, 60); this.drip = 1; }
  update(dt) {
    const g = this.g, w = g.world, on = w.room[1] > .3 ? 1 : 0, e = w.ext > .3 ? 1 : 0; this.l.fridge.set(.3 * on); this.l.fridge2.set(.14 * on); this.l.fan.set(.12 * (w.room[2] > .3)); this.l.neon.set(.2 * e); this.l.neon2.set(.06 * e); this.l.flu.set(.08 * on); this.l.pump.set(.12 * e); this.l.coffee.set(g.coffee?.brewing > 0 ? .4 : 0); this.l.gen.set(g.generatorOn ? .8 : 0);
    if ((this.t -= dt) < 0) { this.t = rand(50, 130); if (g.quietRoad) { /* the far world has stopped */ } else if (Math.random() < .28) g.audio.play(pick(['train', 'train_rumble']), { pos: new THREE.Vector3(-90, 6, -70), gain: .8, ref: 22 }); else if (Math.random() < .3 && g.weather.now.rain < .2) g.audio.play('owl', { pos: new THREE.Vector3(rand(-30, 30), 9, -34), gain: .5, ref: 9 }); }
    if (g.weather.wet > .3 && (this.drip -= dt) < 0) { this.drip = rand(.25, 1.1) / g.weather.wet; if (Math.hypot(g.player.pos.x, g.player.pos.z - 1.7) < 12) g.audio.play('drip', { pos: new THREE.Vector3(rand(-7, 7), .1, 1.75), gain: rand(.08, .2), rate: rand(.8, 1.4), ref: 1 }); }
  }
}
