// A customer's whole errand: arrive, browse real shelves, queue, pay, leave. Scenes hook in through callbacks.
import * as THREE from 'three';
import { Character } from './character.js';
import { PEOPLE } from '../data/cast.js';
import { BY_ID } from '../data/products.js';
import { productMesh } from '../world/products.js';
import { bus, rand, pick, Aborted } from '../core/events.js';
import { LINES } from '../data/dialogue.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Customers {
  constructor(g) { this.g = g; this.bodies = []; g.world.bodies = this.bodies; }
  async make(id, x, z, yaw = 0) { const c = new Character(this.g, id); await this.g.co.of(c.ready); c.spawn(x, z, yaw); return c; }
  preload(...ids) { for (const i of ids) this.g.preload(i); }
  /** o: scene, buys[], need[], coffee, gas{pump,usd}, pay, method, foot, dest, quiet, before(c), chat(c), greet, afterPay(c, r), leaves:false */
  async visit(id, o = {}) {
    const g = this.g, co = g.co, P = PEOPLE[id], ref = `${id}/${o.scene || 'v1'}`, L = LINES[id][o.scene || 'v1'], S = (b, q) => g.talk.say(`${ref}.${b}`, { c, ...q }); let car = null, c;
    const need = [...(o.need || [])]; this.current = { id };
    if (P.car && !o.foot) { car = await g.traffic.arrive(P.car, o.dest || (P.car === 'truck' ? 'shoulder' : o.gas ? 'pump' + o.gas.pump : pick(['park1', 'park2'])), { from: o.from }); g.car = car; await co.wait(rand(.8, 1.6)); const [x, z] = car.door(1); g.audio.play('car_door', { pos: car.pos, gain: .8, ref: 2.2 }); c = await this.make(id, x, z, car.yaw + Math.PI / 2); await co.wait(.7); g.audio.play('car_door_close', { pos: car.pos, gain: .9, ref: 2.6 }); } else { const s = o.start || [-24, 27.5]; c = await this.make(id, s[0], s[1], 0); }
    this.current.c = c; c.car = car; try {
      if (id === 'emily') c.stepGain = .12; await c.go(1.6, 1.5, { speed: 1 }); await c.go(1.6, -1.1); bus.emit('enter', id); await co.wait(.5);
      if (o.before) await o.before(c); const got = []; for (const p of o.buys || []) { const r = await this.shop(c, p); if (r) got.push(p); }
      if (o.coffee) { await c.go(6.42, -3.05, { yaw: Math.PI / 2 }); await co.wait(1); const f = g.coffee; if (f.cups > 0 && f.stale < .85) { f.cups--; c.an.reachT.r = V(7.0, 1.12, -3.0); g.audio.play('pour', { pos: g.world.anchors.cups, gain: .6 }); await co.wait(2.2); c.an.reachT.r = null; got.push('coffee'); this.carry(c, 'coffee'); } else { need.push('coffee'); g.flags.noCoffee = (g.flags.noCoffee || 0) + 1; await co.wait(.6); } }
      await this.queue(c, o, got, need, S, L); if (o.after) await o.after(c, this.last); if (o.leaves === false) return c;
      await this.exit(c, car, o); return this.last;
    } finally { this.current = null; if (o.leaves !== false && c.alive && !o.keep) c.remove(); }
  }
  carry(c, id) { const m = productMesh(id); const s = c.carry?.r ? 'l' : 'r'; if (c.carry?.r && c.carry?.l) { (c.pocketed ??= []).push(id); return; } c.hold(m, s, [0, -.05 - BY_ID[id].size[1] / 2, .06]); }
  /** walk to the shelf holding `id`, take one down */
  async shop(c, id) {
    const g = this.g, co = g.co; const l = g.stock.slotsFor(id); if (!l.length) return false; const full = l.filter(s => s.count > 0), s = full.length ? full.reduce((a, b) => (Math.hypot(a.x - c.pos.x, a.z - c.pos.z) + (Math.abs(a.y - 1.1)) < Math.hypot(b.x - c.pos.x, b.z - c.pos.z) + Math.abs(b.y - 1.1) ? a : b)) : l[0], d = s.id && BY_ID[id].home === 'cooler' ? .82 : .62; const x = s.x + s.dx * d, z = s.z + s.dz * d;
    await c.go(x, z, { yaw: Math.atan2(-s.dx, -s.dz) }); await co.wait(rand(.6, 1.6)); c.an.look = V(s.x, s.y + .1, s.z); await co.wait(rand(.5, 1.3)); const m = /^K(\d)/.exec(s.shelf || ''), door = m && 'cooler' + m[1]; if (door) { g.world.setDoor(door, true); await co.wait(.7); } const has = s.count > 0; if (has) { c.an.reachT.r = V(s.x, s.y + .1, s.z); await co.wait(.8); g.stock.setCount(s, s.count - 1); this.carry(c, id); g.audio.play(BY_ID[id].shape === 'bag' ? 'bag2' : 'put_down', { pos: V(s.x, s.y, s.z), gain: .4 }); await co.wait(.35); c.an.reachT.r = null; } else await co.wait(1.2); if (door) g.world.setDoor(door, false); c.an.look = null; return has;
  }
  async queue(c, o, got, need, S, L) {
    const g = this.g, co = g.co; await c.go(-3.18, -2.05, { yaw: -Math.PI / 2 }); await co.wait(.4); c.look = true; const items = [...got]; for (const s of ['r', 'l']) { const q = c.drop?.(s); q?.removeFromParent(); } c.pocketed = null; for (const p of items) { g.checkout.put(p, o.price?.[p] !== undefined ? { price: o.price[p] } : {}); await co.wait(.3); }
    this.waiting = c; let waited = 0; if (!g.checkout.behind()) { g.ui.note('Customer at the register', ''); while (!g.checkout.behind()) { if (await co.until(() => g.checkout.behind(), 17)) break; waited++; if (waited < 4) await S('wait'); } } c.waited = waited;
    if (o.nosale) { if (o.greet !== false) await S('greet'); if (L.order && o.order !== false) await S('order'); if (o.chat) await o.chat(c, S); this.waiting = null; if (L.bye && o.bye !== false) await S('bye'); return; } const extra = o.gas ? [{ name: `Regular, pump ${o.gas.pump}`, price: o.gas.usd }] : []; if (!(o.greet === false)) await S('greet'); const sale = g.checkout.begin({ need, method: o.method || 'cash', pay: o.pay, extra, nobag: o.nobag }); if (!g.checkout.items.length && !need.length) g.checkout.ready(); else if (g.checkout.items.length && g.checkout.items.every(i => i.scanned) && !need.length) g.checkout.ready();
    const nag = co.run(async () => { let n = 0; while (g.checkout.cur && c.alive && n < 3) { await co.wait(34); if (g.checkout.cur && !c.talking && !g.ui.choosing && !g.busy) { n++; await S('wait'); g.stats.slow++; } } }); void nag; const talk = (async () => { if (L.order && o.order !== false) await S('order'); if (need.includes('coffee')) g.ui.think('They want coffee, and there isn\u2019t any made.'); if (o.chat) await o.chat(c, S); })(); talk.catch(() => {});
    const r = await sale; this.last = r; await talk; if (r.cancelled) { this.waiting = null; return; } this.waiting = null; if (r.bag) { r.bag.removeFromParent(); c.hold(r.bag, 'l', [.02, -.33, .02]); } if (o.paid) await o.paid(c, S, r); if (L.bye && o.bye !== false) await S('bye'); bus.emit('sale', { id: c.id, r }); g.stats.served++;
  }
  async exit(c, car, o = {}) {
    const g = this.g, co = g.co; c.look = false; await c.go(1.6, -1.2); await c.go(1.6, 1.6); bus.emit('left', c.id); if (car && !o.gas) { const [x, z] = car.door(1); await c.go(x, z); await co.wait(.2); g.audio.play('car_door', { pos: car.pos, gain: .7, ref: 2 }); c.remove(); await co.wait(.8); g.audio.play('car_door_close', { pos: car.pos, gain: .9, ref: 2.4 }); co.run(() => g.traffic.leave(car)); } else if (car) { const [x, z] = car.door(1); await c.go(x + .3, z + .9); c.faceTo(car.pos.x, car.pos.z); } else { const e = o.to || [-24, 27.5]; co.run(async () => { await c.go(...e, { speed: 1 }); c.remove(); }); }
  }
  /** get into the car and go (used after a fill-up) */
  async driveOff(c, car, to) { const g = this.g; const [x, z] = car.door(1); await c.go(x, z); g.audio.play('car_door', { pos: car.pos, gain: .7, ref: 2 }); c.remove(); await g.co.wait(.9); g.audio.play('car_door_close', { pos: car.pos, gain: .9, ref: 2.4 }); await g.traffic.leave(car, to); }
  update(dt, t) {
    const g = this.g, eye = g.view.camera.position; let i = 0; for (const c of g.npcs) { if (!c.an) continue; if (c.look) c.an.look = c.lookPos ??= new THREE.Vector3(); if (c.look && c.lookPos) c.lookPos.copy(c.glance > 0 ? c.glanceAt : eye); if (c.look) { c.glanceT = (c.glanceT ?? rand(3, 7)) - dt; if (c.glanceT < 0 && !c.stare) { c.glanceT = rand(4, 10); c.glance = rand(.7, 1.6); c.glanceAt = V(c.pos.x + rand(-2, 2), rand(.9, 1.6), c.pos.z + rand(-2, 2)); } c.glance = (c.glance || 0) - dt; } else if (c.lookPos && c.an.look === c.lookPos) c.an.look = null; c.an.talk = c.voice ? c.voice.level || 0 : 0; c.update(dt, t); if (!c.ghost) this.bodies[i++] = c.pos; } this.bodies.length = i;
  }
}
