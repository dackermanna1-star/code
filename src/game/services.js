// What still works down here: telephones that ring for you, the machine that sells the only thing
// worth drinking, and coolers.
import * as THREE from 'three';
import { rand, randInt, chance, pick } from '../core/math.js';

const PRICE = 40, STOCK = 5, _c = new THREE.Vector3(), _f = new THREE.Vector3(), _q = new THREE.Quaternion();
const CALLS = {
  mark: ['I can hear every step from here. They are on your map now.', 'You are not alone on this floor. Look.', 'Security desk. I count more of them than of you.'],
  gift: ['Look down. We left you something.', 'There is a parcel by the phone. It has your name on it.'],
  wire: ['Payroll. Your overtime has been transferred. All of it.', 'This is accounting. We still owe you for last year. And the next.'],
  odd: ['...', 'You sound just like the last one.', 'Is it still humming where you are?', 'This extension belongs to somebody in the walls.', 'The exit has moved again. We are very sorry.', 'Please do not hang up. It gets so quiet.', 'Your call is important to it.'],
  curse: ['Found you.', 'Thank you for holding. Somebody is on the way.', 'Stay where you are. Good. Now turn around.'],
};
const draw = (w) => { let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0); for (const k in w) if ((r -= w[k]) <= 0) return k; return Object.keys(w)[0]; };

export class Services {
  constructor(G) { this.g = G; G.services = this; G.systems.push(this); this.phones = []; this.vends = new Map(); this.ringing = null; this.ringT = 40; this.markT = 0; this.darkT = 0; }
  onLevel(L) { this.hang(); this.phones.length = 0; this.vends.clear(); this.markT = this.darkT = 0; this.ringT = rand(28, 55); for (const q of L.props) { const p = q.ref; if (!p) continue; if (q.use === 'phone') this.phone(p, q.type === 'payphone'); else if (q.type === 'vending') this.vend(p); else if (q.type === 'cooler') this.cooler(p); } }
  // ---- telephones ----
  phone(p, bell) { const o = { p, bell, r: 1.8, used: 0, label: () => (this.ringing === o ? 'ANSWER THE PHONE' : 'PICK UP THE PHONE'), when: () => p.alive && (this.ringing === o || !o.used), on: () => this.answer(o) }; this.at(o); this.g.use.add(o); this.phones.push(o); return o; }
  at(o) { o.p.center(_c); o.x = _c.x; o.y = _c.y; o.z = _c.z; }
  ring(o) { this.hang(); this.at(o); this.ringing = o; this.left = 24; this.v = this.g.audio.loop(o.bell ? 'a_ring1' : 'a_ring0', { x: o.x, y: o.y, z: o.z, g: o.bell ? 0.7 : 0.5, d0: 2.6, max: 46, keep: true, wet: 1.3 }); }
  hang() { if (this.v) this.g.audio.stop(this.v, 0.03); this.v = null; this.ringing = null; }
  answer(o) {
    const G = this.g, rung = this.ringing === o, A = G.audio, foes = G.actors.enemies.length; this.hang(); o.used++; this.ringT = rand(55, 110); A.at('p_plastic', o, { g: 0.5, d0: 1.5 }); const k = rung ? draw({ mark: foes ? 3.2 : 0, gift: 2.6, wire: 2.2, curse: G.run && G.run.wave > 1 ? 2 : 0.6 }) : draw({ odd: 7, mark: foes ? 1.2 : 0, wire: 0.8, curse: 0.8 });
    A.play(k === 'curse' ? 'breath' : 'whisper', { g: 0.9, lp: 2600, wet: 0.05, t: 0.35 }); G.later(0.7, () => G.emit('sub', { who: 'TELEPHONE', text: pick(CALLS[k]), t: 5 })); G.later(k === 'curse' ? 3 : 2, () => this.deal(k, o)); return k;
  }
  deal(k, o) {
    const G = this.g, P = G.player; if (!P.alive) return; if (k === 'mark') { this.markT = 22; G.emit('note', 'MOVEMENT MARKED ON THE MAP'); } else if (k === 'wire') G.run && G.run.pay(60 + randInt(1, 8) * 10 + 15 * G.run.depth, 'PAYROLL');
    else if (k === 'gift') { const x = o.x + (P.x - o.x) * 0.45, z = o.z + (P.z - o.z) * 0.45; G.loot.drop('med', x + rand(-0.15, 0.15), 0.5, z); G.later(0.15, () => G.loot.drop(chance(0.5) ? 'frag' : 'ammo', x, 0.55, z)); }
    else if (k === 'curse') { G.audio.score.sting('scare'); if (!(G.run && G.run.darkT)) { this.darkT = 9; G.run && G.run.dark(true, 0.12); } for (let i = 0; i < (G.run && G.run.wave > 3 ? 2 : 1); i++) { const q = G.actors.place(7, 16); if (q) G.actors.spawn('hollow', q.x, q.z, undefined, { extra: true }); } }
  }
  // ---- almond water ----
  front(p) { return _f.set(0, 0, 1).applyQuaternion(_q.set(p.qx, p.qy, p.qz, p.qw)); }
  vend(p) {
    const G = this.g, f = this.front(p), o = { p, n: STOCK, r: 1.9, x: p.x + f.x * 0.42, y: p.y + 1.15, z: p.z + f.z * 0.42, label: () => (o.n ? `ALMOND WATER  $${PRICE}` : 'SOLD OUT'), when: () => p.alive, on: () => { const R = G.run; if (!o.n || !R || R.cash < PRICE) { G.emit('ui', 'ui_no'); return; } R.cash -= PRICE; R.changed(); o.n--; G.emit('ui', 'coin'); G.audio.at('mdoor', o, { g: 0.35, r: 1.3, t: 0.35 }); G.later(0.75, () => { if (!p.alive) return; G.audio.at('p_metal', { x: o.x, y: 0.4, z: o.z }, { g: 0.55, d0: 1.6 }); this.bottle(p, 0.36, 0.7); }); } };
    G.use.add(o); this.vends.set(p, o); return o;
  }
  bottle(p, y, v) { const f = this.front(p); this.g.loot.drop('water', p.x + f.x * 0.52, p.y + y, p.z + f.z * 0.52, [f.x * v + rand(-0.3, 0.3), 0.6, f.z * v + rand(-0.3, 0.3)]); }
  // smashed open: whatever was left inside rolls out
  broke(p) { const o = this.vends.get(p); if (!o) return; this.vends.delete(p); this.g.use.remove(o); for (let i = 0; i < Math.min(4, o.n); i++) this.g.later(0.05 * i, () => this.bottle(p, 0.5 + i * 0.25, rand(1.2, 2.4))); }
  cooler(p) { const G = this.g, o = { r: 1.7, x: p.x, y: p.y + 0.95, z: p.z, hold: 0.7, label: 'DRINK', when: () => p.alive && !o.done && G.player.hp < G.player.maxHp - 1, on: () => { o.done = true; G.player.heal(15); G.loot.say('+15 HEALTH'); G.audio.at('st_wade', o, { g: 0.35, r: 1.3 }); G.emit('ui', ['heart', 0.5]); G.use.remove(o); } }; G.use.add(o); return o; }
  step(dt) {
    const G = this.g, P = G.player, R = G.run; if (!P.alive) { if (this.ringing) this.hang(); return; } if (this.darkT > 0) { this.darkT -= dt; if (this.darkT <= 0 && R && !(R.spec && R.spec.mod === 'blackout')) R.dark(false); }
    if (this.markT > 0) { this.markT -= dt; this.pt = (this.pt || 0) - dt; if (this.pt <= 0) { this.pt = 0.4; if (G.hud) for (const a of G.actors.enemies) if (a.alive) G.hud.map.ping(a, 0.9); } }
    if (this.ringing) { this.left -= dt; if (this.left <= 0 || !this.ringing.p.alive) { this.hang(); this.ringT = rand(45, 90); } return; } if (!this.phones.length || !R || (R.state !== 'wave' && R.state !== 'rest')) return; this.ringT -= dt; if (this.ringT > 0) return; const near = this.phones.filter((o) => o.p.alive && Math.hypot(o.x - P.x, o.z - P.z) < 24 && Math.hypot(o.x - P.x, o.z - P.z) > 4); if (near.length) this.ring(pick(near)); else this.ringT = 6;
  }
}
