// What the player carries: counts, weight, the loaded magazine, melee condition, crafting and upgrades.
import { ITEMS, RECIPES, UPGRADES, LOOT } from '../data/items.js';
import { MELEE } from '../combat/arms.js';
import { rng } from '../core/math.js';

export class Inventory {
  constructor(g) {
    this.g = g;
    this.items = {};
    this.chits = 0;
    this.mag = 0;
    this.up = {};
    this.supHp = 0;
    this.meleeState = null;
    this.stash = {};
  }
  reset() {
    Object.assign(this, { items: {}, chits: 0, mag: 0, up: {}, supHp: 0, meleeState: null, stash: {} });
  }
  count(id) {
    return this.items[id] || 0;
  }
  has(id) {
    return this.count(id) > 0;
  }
  cap() {
    return 18 + (this.up.pack ? 10 : 0);
  }
  weight() {
    let w = 0;
    for (const k in this.items) w += (ITEMS[k]?.w || 0) * this.items[k];
    if (this.meleeState) w += 1.4;
    return w;
  }
  magSize() {
    return this.up.extmag ? 20 : 15;
  }
  // returns how many were actually taken
  add(id, n = 1, quiet) {
    if (id === 'chits') {
      this.chits += n;
      if (!quiet) this.g.hud?.gain('Relief chits', n);
      return n;
    }
    const d = ITEMS[id];
    if (!d) return 0;
    const room = Math.max(0, d.max - this.count(id)),
      fit = d.w > 0 && d.k !== 'key' ? Math.floor((this.cap() - this.weight()) / d.w + 1e-6) : n;
    const k = Math.max(0, Math.min(n, room, fit));
    if (k > 0) {
      this.items[id] = this.count(id) + k;
      if (!quiet) this.g.hud?.gain(d.n, k);
    }
    if (this.g.hud) this.g.hud.dirty = true;
    return k;
  }
  take(id, n = 1) {
    const k = Math.min(n, this.count(id));
    this.items[id] = this.count(id) - k;
    if (!this.items[id]) delete this.items[id];
    if (this.g.hud) this.g.hud.dirty = true;
    return k;
  }
  giveMelee(id, hp) {
    const old = this.meleeState;
    this.meleeState = { id, hp: hp ?? MELEE[id].dur };
    this.g.player.setMelee(id);
    this.g.hud?.gain(MELEE[id].name, 1);
    return old;
  }
  breakMelee() {
    this.meleeState = null;
    this.g.player.setMelee(null);
    this.g.hud.dirty = true;
  }
  can(need, extra = {}) {
    for (const k in need) if (this.count(k) + (extra[k] || 0) < need[k]) return false;
    return true;
  }
  craft(r) {
    if (!this.can(r.need)) return false;
    if (r.repair) {
      const m = this.meleeState;
      if (!m || m.hp >= MELEE[m.id].dur) return false;
      for (const k in r.need) this.take(k, r.need[k]);
      m.hp = Math.min(MELEE[m.id].dur, m.hp + Math.ceil(MELEE[m.id].dur * 0.5));
      return true;
    }
    if (this.count(r.out) >= ITEMS[r.out].max) return false;
    for (const k in r.need) this.take(k, r.need[k]);
    this.add(r.out, r.n);
    return true;
  }
  upgrade(u, buy) {
    if (this.up[u.id] && !u.again) return false;
    if (u.again && this.supHp > 0) return false;
    if (buy) {
      if (this.chits < u.price) return false;
      this.chits -= u.price;
    } else {
      if (!this.can(u.need)) return false;
      for (const k in u.need) this.take(k, u.need[k]);
    }
    this.up[u.id] = 1;
    if (u.id === 'suppressor') this.supHp = 24;
    this.g.hud.gain(u.n, 1);
    return true;
  }
  use(id) {
    const p = this.g.player;
    if (id === 'food' && p.hp < 100) {
      this.take(id);
      p.hp = Math.min(100, p.hp + 20);
      p.exert = 0;
      this.g.fed = 180;
      return true;
    }
    if (id === 'water') {
      this.take(id);
      p.stam = 100;
      p.exert = 0;
      return true;
    }
    if (['bandage', 'medkit', 'pills'].includes(id)) {
      p.heal();
      return true;
    }
    return false;
  }
  save() {
    return { items: this.items, chits: this.chits, mag: this.mag, up: this.up, supHp: this.supHp, melee: this.meleeState, stash: this.stash };
  }
  load(s) {
    Object.assign(this, { items: { ...s.items }, chits: s.chits, mag: s.mag, up: { ...s.up }, supHp: s.supHp, stash: { ...s.stash } });
    this.meleeState = s.melee;
    this.g.player.setMelee(s.melee?.id || null);
  }
}
// scarcity adapts a little to what the player already has, so a bad run is hard but never hopeless
export function rollLoot(g, table, tier = 0) {
  const L = LOOT[table] || LOOT.drawer,
    inv = g.inv,
    n = L.rolls[0] + rng.int(L.rolls[1] - L.rolls[0] + 1),
    out = {};
  const need = id =>
    id === 'ammo'
      ? inv.count('ammo') + inv.mag < 10
        ? 1.9
        : inv.count('ammo') > 45
          ? 0.45
          : 1
      : ['bandage', 'medkit', 'pills'].includes(id)
        ? g.player.hp < 45 && !inv.has('bandage') && !inv.has('medkit')
          ? 1.9
          : inv.count(id) > 2
            ? 0.6
            : 1
        : 1;
  for (let i = 0; i < n; i++) {
    const w = L.t.map(e => e[1] * (e[0] ? need(e[0]) : 1)),
      s = w.reduce((a, b) => a + b, 0);
    let r = rng.next() * s,
      k = 0;
    while (r > w[k] && k < w.length - 1) r -= w[k++];
    const e = L.t[k];
    if (!e[0]) continue;
    out[e[0]] = (out[e[0]] || 0) + Math.max(1, Math.round((e[2] + rng.next() * (e[3] - e[2])) * (1 + tier * 0.3) * (g.diff?.loot ?? 1)));
  }
  return out;
}
export { RECIPES, UPGRADES, ITEMS };
