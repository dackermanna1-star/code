// What the halls give back: supply caches, ammunition, kits, and whatever the dead were holding.
import * as THREE from 'three';
import { rand, chance, pick, clamp } from '../core/math.js';
import { fragModel } from '../player/throwables.js';
import { wireMoving, rollMoving } from '../render/skin.js';
import { WorldGun, gunReady } from '../actors/guns.js';
import { EGUNS } from '../actors/types.js';
import { LAYER } from '../physics/jolt.js';
import { GUNS } from '../player/arsenal.js';

const KEY = { p9: 'pistol', kv9: 'smg', mp5: 'mp5', m870: 'shotgun', ak74: 'rifle', saiga: 'saiga', acr: 'carbine', rpk: 'lmg', sr10: 'sniper', whisper: 'sniper' }, T = {}, _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1);
const SUP = { cache: 1, ammo: 1, med: 1 }, KIND = { med: 'medbox', water: 'almond' };
export class Loot {
  constructor(G) { this.g = G; G.loot = this; G.systems.push(this); this.items = []; this.held = new Map(); this.t = 0; G.on('kill', (e) => this.onKill(e)); }
  get scav() { return 1 + 0.4 * this.g.perk('scavenger'); }
  say(text, kind = 'loot') { this.g.emit('feed', { text, kind }); }
  ui(n) { this.g.emit('ui', n); }
  onLevel(L) { for (const i of this.items) this.free(i); this.items.length = 0; this.held.clear(); for (const p of L.props) if (p.ref && SUP[p.use]) this.supply(p.ref, p.use); }
  // ---- standing supplies ----
  supply(p, use) {
    const c = p.center(new THREE.Vector3()), I = this.g.use; const o = { x: c.x, y: c.y, z: c.z, r: 2, prop: p, kind: use, when: () => p.alive, hold: use === 'cache' ? 0.9 : 0.25, label: use === 'cache' ? 'OPEN SUPPLY CACHE' : use === 'ammo' ? 'TAKE AMMUNITION' : 'TAKE MEDICAL KIT', on: () => { I.remove(o); if (use === 'cache') this.cache(); else if (use === 'ammo') { this.ammo(1); this.g.world.props.destroy(p); } else { if (!this.kit()) { I.add(o); return; } this.g.world.props.destroy(p); } o.done = true; } }; I.add(o); return o;
  }
  cache() { const G = this.g, W = G.weapons, P = G.player, n = G.run ? G.run.depth : 1; this.ui(['pick', 0.9]); if (G.run) G.run.pay(60 + 30 * n + 10 * Math.floor(rand(0, 6)), 'CACHE'); this.ammo(0.7); if (W.frags < W.maxFrags && chance(0.75)) { W.frags++; this.say('+1 FRAG'); } const a = Math.min(P.maxArmor, P.armor + 35); if (a > P.armor) { P.armor = a; this.say('+35 ARMOR'); } else if (W.kits < W.maxKits) { W.kits++; this.say('+1 MEDKIT'); } }
  ammo(k) { const W = this.g.weapons; this.ui(['pickammo', 0.8]); for (const g of W.guns) { const n = Math.max(1, Math.round((g.def.shells ? 8 : g.def.mag * (g.def.mag < 10 ? 2 : g.def.mag > 60 ? 0.6 : 1.2)) * k * this.scav)), b = g.reserve; g.reserve = Math.min(g.maxReserve, b + n); if (g.reserve > b) this.say(`+${g.reserve - b} ${g.def.short}`); } }
  kit() { const W = this.g.weapons, P = this.g.player; if (W.kits < W.maxKits) { W.kits++; this.say('+1 MEDKIT'); this.ui(['pick', 0.8]); return true; } if (P.hp < P.maxHp - 1) { P.heal(60); this.say('+60 HEALTH'); this.ui(['heart', 0.6]); return true; } this.say('MEDKITS FULL', 'no'); this.ui('ui_no'); return false; }
  // ---- what falls out of pockets ----
  onKill(e) { if (e.a.team === 'hollow' ? chance(0.09) : chance(0.2)) this.g.later(0.4, () => this.drop(this.g.weapons.kits === 0 && this.g.player.hp < 50 ? 'med' : pick(['frag', 'frag', 'med', 'ammo']), e.a.x, 0.7, e.a.z)); }
  drop(kind, x, y, z, v = null) {
    const G = this.g, ph = G.world.phys, J = ph.J; let it = { kind, x, y, z, t: 0 }; if (kind === 'frag') { const [g, m] = fragModel(); it.body = ph.body(ph.shape('frag', () => new J.SphereShape(0.034)), { layer: LAYER.DEBRIS, mass: 0.42, feel: 'metal', x, y, z, q: [0, 0, 0, 1], obj: { snd: 'frag', debris: true }, damp: 0.3, adamp: 2.4 }); if (!it.body) return null; ph.setVel(it.body, rand(-1, 1), 1, rand(-1, 1), 3, 2, 1); it.mesh = new THREE.Mesh(g, m); it.mesh.matrixAutoUpdate = it.mesh.matrixWorldAutoUpdate = false; wireMoving(it.mesh); G.R.scene.add(it.mesh); }
    else { it.prop = G.world.props.spawn(KIND[kind] || 'ammobox', x, y, z, rand(0, 6.28), { wake: true }); if (!it.prop) return null; if (v && it.prop.body) ph.setVel(it.prop.body, v[0], v[1], v[2], rand(-5, 5), rand(-3, 3), rand(-5, 5)); } if (this.items.length > 16) this.gone(this.items[0]); this.items.push(it); return it;
  }
  free(i) { if (i.mesh) { this.g.R.scene.remove(i.mesh); this.g.world.phys.remove(i.body); } }
  gone(i) { const k = this.items.indexOf(i); if (k >= 0) this.items.splice(k, 1); this.free(i); if (i.prop) this.g.world.props.destroy(i.prop); }
  // ---- weapons on the floor ----
  strip(d) {
    const W = this.g.weapons, id = d.def.give; let g = W.guns.find((q) => q.id === id) || W.guns.find((q) => q.def.cal === GUNS[id].cal); let n = d.n; if (!g) { g = W.cur.def.slot === 'main' ? W.cur : W.mains[0] || W.cur; n = Math.ceil((n / GUNS[id].mag) * g.def.mag * 0.4); } n = Math.max(1, Math.round(n * this.scav)); const b = g.reserve; if (b >= g.maxReserve) return; g.reserve = Math.min(g.maxReserve, b + n); d.n = 0; this.say(`+${g.reserve - b} ${g.def.short}`); this.ui(['pickammo', 0.65]);
  }
  async take(d) {
    const G = this.g, W = G.weapons, id = d.def.give, x = G.player.x, z = G.player.z; if (d.taken || W.state === 'heal' || W.state === 'throw') return; d.taken = true; const own = d.own; G.actors.undrop(d); W.dropped = null; let g; if (own) { if (own.def.slot === 'main' && W.mains.length >= 2) { const i = W.guns.indexOf(W.cur.def.slot === 'main' ? W.cur : W.mains[0]); W.dropped = W.guns[i]; W.guns[i] = own; } else W.guns.unshift(own); W.select(own); g = own; } else { g = W.give(id); g.ammo = Math.min(g.magSize, Math.max(d.n, Math.ceil(g.def.mag * 0.4))); g.reserve = Math.round(g.def.mag * (g.def.mag < 10 ? 2 : 1)); } this.ui(['gear', 0.8]); G.emit('feed', { text: g.def.name.toUpperCase(), kind: 'gun' }); if (W.dropped) { const o = W.dropped; W.dropped = null; await this.lay(o, x, z); }
  }
  // the player's old gun goes to the floor and keeps its attachments
  async lay(gun, x, z) {
    const G = this.g, key = KEY[gun.id], rig = EGUNS[key].rig; await gunReady(rig); const w = new WorldGun(G.R, rig), ph = G.world.phys, P = G.player, f = [-Math.sin(P.yaw), -Math.cos(P.yaw)]; const body = ph.body(ph.shape('wg' + rig, () => ph.boxesShape(w.boxes())), { layer: LAYER.DEBRIS, mass: 3, feel: 'metal', x: x + f[0] * 0.4, y: 1.05, z: z + f[1] * 0.4, q: [0.5, 0.5, 0.5, 0.5], damp: 0.2, adamp: 0.8, obj: { snd: 'gun', debris: true } }); if (!body) { w.dispose(); return; } ph.setVel(body, f[0] * 1.6, 0.6, f[1] * 1.6, rand(-2, 2), rand(-2, 2), rand(-2, 2)); G.actors.drops.push({ gun: w, body, key, def: EGUNS[key], n: 0, own: gun, t: G.time, x, y: 1, z });
  }
  step(dt) {
    const G = this.g, P = G.player; if (!P.alive || !G.actors) return; this.t -= dt; const I = G.use; for (const i of this.items) { i.t += dt; if (i.prop) { i.x = i.prop.x; i.y = i.prop.y; i.z = i.prop.z; if (!i.prop.alive) i.dead = true; } else { G.world.phys.read(i.body, T); i.x = T.x; i.y = T.y; i.z = T.z; i.q = [T.qx, T.qy, T.qz, T.qw]; } }
    for (let k = this.items.length - 1; k >= 0; k--) { const i = this.items[k]; if (i.dead) { this.items.splice(k, 1); continue; } if (i.t < 0.5 || Math.hypot(i.x - P.x, i.z - P.z) > 0.85 || Math.abs(i.y - P.y) > 1.2) continue; const W = G.weapons; if (i.kind === 'frag') { if (W.frags >= W.maxFrags) continue; W.frags++; this.say('+1 FRAG'); this.ui(['pick', 0.8]); } else if (i.kind === 'med') { if (W.kits >= W.maxKits && P.hp > P.maxHp - 1) continue; this.kit(); } else if (i.kind === 'water') { if (P.hp > P.maxHp - 3) continue; P.heal(35); this.say('+35 HEALTH'); this.ui(['heart', 0.6]); G.audio.play('p_plastic', { g: 0.3, r: 1.2 }); } else this.ammo(0.5); this.gone(i); }
    for (const d of G.actors.drops) { if (d.n > 0 && Math.hypot(d.x - P.x, d.z - P.z) < 0.95) this.strip(d); let o = this.held.get(d); if (!o) { o = { r: 2.1, label: () => `TAKE ${(d.own ? d.own.def : GUNS[d.def.give]).name.toUpperCase()}`, when: () => d.set && (d.own || !G.weapons.guns.some((q) => q.id === d.def.give)), on: () => this.take(d) }; this.held.set(d, o); I.add(o); } o.x = d.x; o.y = d.y + 0.05; o.z = d.z; }
    if (this.t <= 0) { this.t = 0.5; for (const [d, o] of this.held) if (!G.actors.drops.includes(d)) { I.remove(o); this.held.delete(d); } }
  }
  frame() { for (const i of this.items) if (i.mesh && i.q) { rollMoving(i.mesh); i.mesh.matrixWorld.compose(_p.set(i.x, i.y, i.z), _q.set(...i.q), _s); } }
}
void clamp;
