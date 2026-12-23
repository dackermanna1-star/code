// What a wave asks for. Each one is won in its own way, and ends when the floor is quiet.
import { rand, chance, clamp, pick } from '../core/math.js';
import { TYPES } from '../actors/types.js';

const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// a clear piece of wall to hang something on, or a clear piece of floor, at a walking distance
export function wallSpot(G, min, max, width = 0.6, avoid = [], y = 1.35) {
  const W = G.world, L = W.level, N = W.nav, P = G.player, q = {}; let best = null, bs = -1e9; G.actors.flow(); for (let i = 0; i < 500; i++) { const c = (Math.random() * N.n) | 0; if (!N.open(c)) continue; const x = N.x(c), z = N.z(c), d = Math.hypot(x - P.x, z - P.z); if (d < min || d > max * 1.5 || (G.actors.flowOk && N.flow[c] > 60000)) continue; if (avoid.some((a) => Math.hypot(a.x - x, a.z - z) < 9)) continue; const [dx, dz] = pick(D4); if (!L.raycast(x, y, z, dx, 0, dz, 1.1, q) || !q.box || q.box.kind === 'pillar') continue; const t = q.t; let ok = true; for (const s of [-1, 1]) for (const h of [y - 0.45, y + 0.4]) { const ox = x - dz * s * width * 0.5, oz = z + dx * s * width * 0.5; if (!L.raycast(ox, h, oz, dx, 0, dz, 1.4, q) || Math.abs(q.t - t) > 0.02) ok = false; } if (!ok) continue; const hx = x + dx * t, hz = z + dz * t; let busy = false; W.props.near(hx, hz, 0.7, (p) => { busy = true; void p; }); if (busy) continue; const s = -Math.abs(d - (min + max) / 2) + rand(0, 4); if (s > bs) { bs = s; best = { x: hx - dx * 0.004, z: hz - dz * 0.004, y, yaw: Math.atan2(-dx, -dz), sx: x, sz: z }; } } return best;
}
export function floorSpot(G, min, max, avoid = [], room = 3) { const N = G.world.nav, P = G.player; let best = null, bs = -1e9; G.actors.flow(); for (let i = 0; i < 400; i++) { const c = (Math.random() * N.n) | 0; if (!N.open(c) || N.cost[c] > room) continue; const x = N.x(c), z = N.z(c), d = Math.hypot(x - P.x, z - P.z); if (d < min || d > max * 1.5 || (G.actors.flowOk && N.flow[c] > 60000) || avoid.some((a) => Math.hypot(a.x - x, a.z - z) < 8)) continue; const s = -Math.abs(d - (min + max) / 2) - N.cost[c] * 0.4 + rand(0, 4); if (s > bs) { bs = s; best = { x, z }; } } return best; }

class Mission {
  constructor(R) { this.r = R; this.g = R.g; this.done = false; this.markers = []; this.items = []; this.bonus = 0; }
  title() { return ['WAVE ' + this.r.wave, 'Clear the floor.']; }
  goal() { return 'ELIMINATE HOSTILES'; }
  count() { return this.g.actors.count() + this.r.queue.length + this.r.pending; }
  start() { this.done = true; }
  step() {}
  end() { for (const i of this.items) this.g.use.remove(i); }
  note(s) { this.g.emit('note', s); }
  // objectives keep the halls awake: a trickle while the work is not done
  feed(dt, types, every, cap) { this.ft = (this.ft ?? every) - dt; if (this.ft > 0 || this.r.queue.length || this.g.actors.count() + this.r.pending >= cap) return; this.ft = every * rand(0.8, 1.25); this.r.queue.push(pick(types)); if (chance(0.4)) this.r.queue.push(pick(types)); }
}
class Clear extends Mission { step() { if (this.r.lowT > 14) this.markers = this.g.actors.enemies.map((a) => ({ x: a.x, y: 1.9, z: a.z, label: '', kind: 'foe', a })); } }
class Swarm extends Clear { title() { return ['THE HOLLOWED', 'They were like you, once. Do not let them surround you.']; } goal() { return 'SURVIVE THE HORDE'; } }
class Boss extends Clear {
  title() { return ['JUGGERNAUT', 'Plates head to toe. The visor is glass.']; } goal() { return 'KILL THE JUGGERNAUT'; } spawned(a, t) { if (t === 'juggernaut') { (this.b || (this.b = [])).push(a); this.g.emit('boss', a); } }
}
class Hunt extends Mission {
  title() { return ['MARKED TARGET', 'One of them carries a floor plan. Take it.']; } goal() { return this.t && !this.t.alive ? 'CLEAR THE FLOOR' : 'KILL THE MARKED TARGET'; }
  start() { this.bonus = 250; } spawned(a, t) { if (!this.t && (t === 'elite' || t === 'soldier')) { this.t = a; a.marked = true; a.hp = a.max = Math.round(a.max * 1.8); } }
  step() { const t = this.t; if (t && !t.alive && !this.done) { this.done = true; this.markers = []; this.note('TARGET DOWN'); this.r.queue.length = Math.min(this.r.queue.length, 2); } else if (t && t.alive) this.markers = [{ x: t.x, y: t.eye + 0.45, z: t.z, label: 'TARGET', kind: 'foe' }]; else if (!t && !this.r.queue.length && !this.r.pending) this.done = true; }
}
class Cases extends Mission {
  title() { return ['LOST CASES', 'Three M.E.G. survey cases were left on this floor. Bring them home.']; } goal() { return this.n < 3 ? `RECOVER CASES ${this.n}/3` : 'CLEAR THE FLOOR'; }
  start() { this.n = 0; const G = this.g, av = []; for (let i = 0; i < 3; i++) { const p = floorSpot(G, 9 + i * 3, 26, av, 9) || floorSpot(G, 5, 40, av, 12); if (!p) continue; av.push(p); const q = G.world.props.spawn('suitcase', p.x, 0.01, p.z, rand(0, 6.28), {}); if (!q) continue; const it = G.use.add({ x: p.x, y: 0.35, z: p.z, r: 2.1, hold: 0.35, label: 'TAKE THE CASE', on: () => { G.use.remove(it); G.world.props.destroy(q); it.got = true; this.n++; this.r.pay(150 + 15 * this.r.wave, 'SURVEY CASE'); G.emit('ui', ['pick', 1]); if (this.n === this.items.length) { this.done = true; this.note('ALL CASES RECOVERED'); } } }); it.q = q; this.items.push(it); } if (!this.items.length) this.done = true; }
  step(dt) { this.markers = []; for (const i of this.items) if (!i.got) { i.x = i.q.x; i.y = i.q.y + 0.3; i.z = i.q.z; if (!i.q.alive) { i.got = true; this.n++; if (this.n >= this.items.length) this.done = true; } this.markers.push({ x: i.x, y: i.y + 0.5, z: i.z, label: 'CASE', kind: 'goal' }); } if (!this.done) this.feed(dt, this.r.spec.kinds, 9, 3); }
}
class Power extends Mission {
  title() { return ['WHEN THE HUM STOPS', 'The lights are gone. Three breakers will bring them back. You are not alone.']; } goal() { return this.n < 3 ? `RESTORE POWER ${this.n}/${this.items.length || 3}` : 'CLEAR THE FLOOR'; }
  start() {
    this.n = 0; const G = this.g, av = []; this.r.dark(true, 0); for (let i = 0; i < 3; i++) { const p = wallSpot(G, 9 + i * 3, 27, 0.62, av) || wallSpot(G, 5, 45, 0.62, av); if (!p) continue; av.push(p); const q = G.world.props.spawn('powerbox', p.x, 1.05, p.z, p.yaw, { fix: true }); const out = [Math.sin(p.yaw), Math.cos(p.yaw)]; const it = G.use.add({ x: p.x + out[0] * 0.12, y: 1.4, z: p.z + out[1] * 0.12, r: 2, hold: 1.7, label: 'THROW THE BREAKER', out, begin: () => G.audio.at('breaker', it, { g: 0.7 }), tick: (k) => { if (chance(0.10)) G.fx.sparks(it.x, it.y, it.z, out[0], 0.2, out[1], 3, 2); void k; }, on: () => this.throw(it) }); it.q = q; this.items.push(it); } if (!this.items.length) { this.done = true; this.r.dark(false); }
    this.sm = 4;
  }
  throw(it) { const G = this.g; G.use.remove(it); it.got = true; this.n++; G.audio.at('breaker_on', it, { g: 1.2, d0: 4, wet: 2 }); G.fx.sparks(it.x, it.y, it.z, it.out[0], 0.3, it.out[1], 26, 4); G.fx.flash(1, it.x + it.out[0] * 0.3, it.y, it.z + it.out[1] * 0.3, 5, 9, 0.14, [0.7, 0.85, 1]); this.r.pay(120, 'BREAKER'); for (const l of G.world.lights.list) if (!l.exit && Math.hypot(l.x - it.x, l.z - it.z) < 10) G.later(rand(0.1, 0.9), () => { l.emergency = true; }); G.actors.noise(it.x, it.z, 30, 'bang'); if (this.n >= this.items.length) { this.done = true; this.note('POWER RESTORED'); G.later(1, () => this.r.dark(false)); } }
  step(dt) { this.markers = this.items.filter((i) => !i.got).map((i) => ({ x: i.x, y: i.y + 0.3, z: i.z, label: 'BREAKER', kind: 'goal' })); for (const i of this.items) if (!i.got && chance(dt * 0.5)) { this.g.fx.sparks(i.x, i.y, i.z, i.out[0], -0.2, i.out[1], 7, 2.4); this.g.emit('arc', i); } if (!this.done) { this.feed(dt, ['hollow', 'hollow', 'crawler'], 11, 3); this.sm -= dt; if (this.sm <= 0) { this.sm = rand(9, 16); this.g.actors.smile && this.g.actors.smile(); } } }
}
class Uplink extends Mission {
  title() { return ['UPLINK', 'A M.E.G. radio still works. Hold it until the signal gets through.']; } goal() { return this.done ? 'CLEAR THE FLOOR' : !this.on ? 'REACH THE RADIO' : this.inside ? `TRANSMITTING ${Math.round(this.p * 100)} %` : 'RETURN TO THE RADIO'; } hold() { return !this.on; }
  start() { const G = this.g, p = floorSpot(G, 12, 24, [], 1) || floorSpot(G, 6, 40, [], 4); this.p = 0; this.bonus = 200; if (!p) { this.done = true; return; } this.c = p; G.world.props.spawn('milcrate', p.x, 0.01, p.z, rand(0, 6.28), {}); const h = 0.45; this.radio = G.world.props.spawn('radio', p.x, h, p.z, rand(0, 6.28), {}); const it = G.use.add({ x: p.x, y: 0.6, z: p.z, r: 2.2, hold: 1, label: 'START TRANSMISSION', on: () => { G.use.remove(it); this.on = true; this.r.spawnT = 0.5; G.actors.noise(p.x, p.z, 60, 'bang'); this.v = G.audio.loop('a_static', { x: p.x, y: 0.6, z: p.z, g: 0.5, d0: 1.6, max: 26 }); this.note('HOLD THE POSITION'); } }); this.items.push(it); }
  step(dt) { const G = this.g, P = G.player, c = this.c; if (!c) return; this.markers = this.done ? [] : [{ x: c.x, y: 1.5, z: c.z, label: this.on ? 'HOLD' : 'RADIO', kind: 'goal', prog: this.on ? this.p : undefined }]; if (this.on && !this.done) { this.inside = Math.hypot(P.x - c.x, P.z - c.z) < 7; this.p = clamp(this.p + (this.inside ? dt / 48 : -dt / 160)); this.feed(dt, this.r.spec.kinds.filter((k) => !TYPES[k].boss), 5, 4); if (this.p >= 1) { this.done = true; this.note('SIGNAL SENT'); G.audio.stop(this.v, 1); this.r.pay(300, 'UPLINK'); this.r.queue.length = Math.min(3, this.r.queue.length); } } }
  end() { super.end(); this.g.audio.stop(this.v, 0.5); }
}
export const MISSIONS = { clear: Clear, swarm: Swarm, boss: Boss, hunt: Hunt, cases: Cases, power: Power, uplink: Uplink };
